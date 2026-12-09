<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Models\Pendaftar;
use App\Services\AttendanceVerificationService;
use App\Support\AdminNotifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Barryvdh\DomPDF\Facade\Pdf;

class AttendanceController extends Controller
{
    protected AttendanceVerificationService $verificationService;

    public function __construct(AttendanceVerificationService $verificationService)
    {
        $this->verificationService = $verificationService;
    }

    /**
     * Submit absensi digital anti-manipulasi (Live Camera Snapshot + GPS Geolocation + Server Timestamp).
     */
    public function store(Request $request)
    {
        /** @var Pendaftar $pendaftar */
        $pendaftar = $request->user();
        $status = $pendaftar->pendaftaran ? $pendaftar->pendaftaran->status : null;

        // Invariant: Hanya pendaftar yang LULUS yang dapat melakukan absensi
        if (!in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos'])) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya mahasiswa penerima beasiswa yang telah dinyatakan LULUS yang dapat melakukan absensi.',
            ], 403);
        }

        $validated = $request->validate([
            'activity_id' => 'required|exists:activities,id',
            'latitude' => 'required|numeric|between:-90,90',
            'longitude' => 'required|numeric|between:-180,180',
            'photo' => 'nullable|image|mimes:jpeg,png,jpg|max:6144',
            'photo_base64' => 'nullable|string|max:8500000',
        ]);

        $activity = Activity::findOrFail($validated['activity_id']);

        // Cek eligibilitas program (Multi-program support)
        $activityProgramIds = $activity->programs()->pluck('program_pendaftarans.id')->toArray();
        if (empty($activityProgramIds) && $activity->program_id) {
            $activityProgramIds = [$activity->program_id];
        }
        $studentProgramId = $pendaftar->pendaftaran?->program_id ?? $pendaftar->program_id;
        if (!empty($activityProgramIds) && !in_array($studentProgramId, $activityProgramIds)) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak terdaftar sebagai peserta program beasiswa untuk kegiatan ini.',
            ], 403);
        }

        // 1. Cek apakah sudah pernah absen untuk kegiatan ini
        $existing = Attendance::where('activity_id', $activity->id)
            ->where('pendaftar_id', $pendaftar->id)
            ->first();

        if ($existing) {
            return response()->json([
                'success' => false,
                'message' => 'Anda sudah melakukan absensi untuk kegiatan ini.',
                'data' => $existing,
            ], 422);
        }

        // 2. Cek waktu kegiatan (Maks 15 menit sebelum mulai, dan ditutup tepat saat kegiatan berakhir)
        $now = now();
        $windowBefore = (int) (\Illuminate\Support\Facades\DB::table('settings')->where('key', 'attendance_window_before')->value('value') ?? 15);
        $windowBefore = min(15, max(0, $windowBefore));

        $checkInOpen = $activity->start_time ? $activity->start_time->copy()->subMinutes($windowBefore) : $activity->start_time;
        $checkInClose = $activity->end_time;

        if ($checkInOpen && $now->lessThan($checkInOpen)) {
            return response()->json([
                'success' => false,
                'message' => "Sesi presensi belum dibuka. Presensi dibuka {$windowBefore} menit sebelum kegiatan dimulai.",
            ], 422);
        }

        if ($checkInClose && $now->greaterThan($checkInClose)) {
            return response()->json([
                'success' => false,
                'message' => 'Waktu kegiatan telah berakhir. Presensi selfie mandiri telah ditutup. Silakan hubungi pengurus kegiatan.',
            ], 422);
        }

        // 3. Verifikasi Geofencing Server-side (Haversine formula)
        $defaultRadius = (float) (\Illuminate\Support\Facades\DB::table('settings')->where('key', 'attendance_geofence_radius')->value('value') ?? 100.0);
        $radius = (float) ($activity->radius_meters ?: $defaultRadius);

        $distance = $this->verificationService->calculateDistance(
            (float) $validated['latitude'],
            (float) $validated['longitude'],
            (float) $activity->latitude,
            (float) $activity->longitude
        );

        $verification = $this->verificationService->verifyGeofence(
            $distance,
            $radius
        );

        // 4. Simpan foto snapshot kamera live (baik via file upload maupun base64 capture)
        $path = null;
        if ($request->hasFile('photo')) {
            $photo = $request->file('photo');
            $ext = $photo->extension() ?: 'jpg';
            $fileName = 'att_' . $activity->id . '_' . $pendaftar->id . '_' . time() . '.' . $ext;
            $path = $photo->storeAs("attendances/{$activity->id}", $fileName, 'public');
        } elseif (!empty($validated['photo_base64'])) {
            $base64Image = $validated['photo_base64'];
            if (preg_match('/^data:image\/(\w+);base64,/', $base64Image)) {
                $base64Payload = substr($base64Image, strpos($base64Image, ',') + 1);
                $imageData = base64_decode($base64Payload, true);
                $imageInfo = $imageData !== false ? @getimagesizefromstring($imageData) : false;
                $mimeToExt = [
                    'image/jpeg' => 'jpg',
                    'image/png' => 'png',
                ];
                if ($imageInfo === false || !isset($mimeToExt[$imageInfo['mime'] ?? ''])) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Format foto kamera tidak valid. Pastikan foto berformat JPG atau PNG.',
                    ], 422);
                }
                $type = $mimeToExt[$imageInfo['mime']];
                $fileName = 'att_' . $activity->id . '_' . $pendaftar->id . '_' . time() . '.' . $type;
                $path = "attendances/{$activity->id}/{$fileName}";
                Storage::disk('public')->put($path, $imageData);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => 'Format data foto kamera tidak valid.',
                ], 422);
            }
        }

        if (!$path) {
            return response()->json([
                'success' => false,
                'message' => 'Foto bukti kehadiran dari kamera live wajib disertakan.',
            ], 422);
        }

        // 5. Simpan record absensi dengan timestamp server
        $attendance = Attendance::create([
            'activity_id' => $activity->id,
            'pendaftar_id' => $pendaftar->id,
            'method' => 'digital',
            'status' => $verification['status'], // 'Hadir' atau 'Hadir-Mencurigakan'
            'photo_path' => $path,
            'latitude' => $validated['latitude'],
            'longitude' => $validated['longitude'],
            'distance_meters' => $distance,
            'server_timestamp' => $now,
            'note' => $verification['status'] === 'Hadir-Mencurigakan'
                ? "Absensi di luar radius toleransi ({$distance}m > {$activity->radius_meters}m)"
                : null,
        ]);

        if ($verification['status'] === 'Hadir-Mencurigakan') {
            AdminNotifier::sendToRoles(
                ['Super Admin', 'Admin Utama', 'Admin Kegiatan/Program'],
                'Presensi Digital di Luar Radius',
                "{$pendaftar->nama} melakukan absensi digital di luar radius toleransi pada kegiatan '{$activity->title}' ({$distance}m / maks {$activity->radius_meters}m).",
                'warning',
                "/admin/activities/{$activity->id}/attendance",
                'Tinjau Presensi'
            );
        }

        return response()->json([
            'success' => true,
            'message' => $verification['status'] === 'Hadir'
                ? 'Absensi berhasil diverifikasi dan dicatat!'
                : 'Absensi tercatat di luar radius toleransi lokasi dan ditandai untuk peninjauan panitia.',
            'data' => [
                'id' => $attendance->id,
                'status' => $attendance->status,
                'distance_meters' => $distance,
                'radius_meters' => $activity->radius_meters,
                'server_timestamp' => $attendance->server_timestamp->toISOString(),
            ],
        ], 201);
    }

    /**
     * Riwayat absensi dan rekap persentase kehadiran pendaftar login.
     */
    public function myAttendances(Request $request)
    {
        /** @var Pendaftar $pendaftar */
        $pendaftar = $request->user();
        $status = $pendaftar->pendaftaran ? $pendaftar->pendaftaran->status : null;

        if (!in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos'])) {
            return response()->json([
                'success' => false,
                'message' => 'Fitur monitoring hanya dapat diakses oleh mahasiswa yang telah LULUS.',
            ], 403);
        }

        $attendances = Attendance::with(['activity'])
            ->where('pendaftar_id', $pendaftar->id)
            ->orderBy('server_timestamp', 'desc')
            ->get();

        $studentProgramId = $pendaftar->pendaftaran?->program_id ?? $pendaftar->program_id;
        $mandatoryActivities = Activity::where('is_active', true)
            ->where('is_mandatory', true)
            ->forProgram($studentProgramId)
            ->get();

        $totalMandatory = $mandatoryActivities->count();
        $attendedActivityIds = $attendances->pluck('activity_id')->toArray();
        $now = now();

        $approvedLeaveActivityIds = LeaveRequest::where('pendaftar_id', $pendaftar->id)
            ->where('status', 'approved')
            ->pluck('activity_id')
            ->flip()
            ->all();

        $virtualAlfaCount = 0;
        foreach ($mandatoryActivities as $mAct) {
            if (!in_array($mAct->id, $attendedActivityIds, true) && $mAct->end_time && $now->greaterThan($mAct->end_time)) {
                if (!isset($approvedLeaveActivityIds[$mAct->id])) {
                    $virtualAlfaCount++;
                }
            }
        }

        $countHadir = $attendances->where('status', 'Hadir')->count();
        $countMencurigakan = $attendances->where('status', 'Hadir-Mencurigakan')->count();
        $countIzin = $attendances->where('status', 'Izin')->count();
        $countAlfa = $attendances->where('status', 'Alfa')->count() + $virtualAlfaCount;

        // Formula: (Total Hadir / Total Kegiatan Wajib) * 100%
        $attendancePercentage = $totalMandatory > 0
            ? round((($countHadir + $countMencurigakan) / $totalMandatory) * 100, 1)
            : 100.0;

        return response()->json([
            'success' => true,
            'data' => [
                'attendances' => $attendances,
                'statistics' => [
                    'total_mandatory_activities' => $totalMandatory,
                    'hadir' => $countHadir,
                    'mencurigakan' => $countMencurigakan,
                    'izin' => $countIzin,
                    'alfa' => $countAlfa,
                    'attendance_percentage' => $attendancePercentage,
                ],
            ],
        ]);
    }

    /**
     * Cetak Lembar Rekapitulasi Presensi Resmi (Export PDF).
     */
    public function exportPdf(Request $request)
    {
        /** @var Pendaftar $pendaftar */
        $pendaftar = $request->user();
        $status = $pendaftar->pendaftaran ? $pendaftar->pendaftaran->status : null;

        if (!in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos'])) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya mahasiswa penerima beasiswa yang telah dinyatakan LULUS yang dapat mencetak rekap presensi.',
            ], 403);
        }

        $attendances = Attendance::with(['activity'])
            ->where('pendaftar_id', $pendaftar->id)
            ->orderBy('server_timestamp', 'desc')
            ->get();

        $studentProgramId = $pendaftar->pendaftaran?->program_id ?? $pendaftar->program_id;
        $mandatoryActivities = Activity::where('is_active', true)
            ->where('is_mandatory', true)
            ->forProgram($studentProgramId)
            ->get();

        $now = now();
        $existingByActivity = $attendances->keyBy('activity_id');
        foreach ($mandatoryActivities as $mAct) {
            if (!$existingByActivity->has($mAct->id) && $mAct->end_time && $now->greaterThan($mAct->end_time)) {
                $lr = LeaveRequest::where('activity_id', $mAct->id)
                    ->where('pendaftar_id', $pendaftar->id)
                    ->first();

                if ($lr && $lr->status === 'approved') {
                    $virtualAtt = new Attendance([
                        'activity_id' => $mAct->id,
                        'pendaftar_id' => $pendaftar->id,
                        'method' => 'digital',
                        'status' => 'Izin',
                        'server_timestamp' => $mAct->end_time,
                        'note' => 'Izin disetujui: ' . $lr->reason,
                        'recorded_by' => 'Sistem UPZ',
                    ]);
                } else {
                    $virtualAtt = new Attendance([
                        'activity_id' => $mAct->id,
                        'pendaftar_id' => $pendaftar->id,
                        'method' => 'system',
                        'status' => 'Alfa',
                        'server_timestamp' => $mAct->end_time,
                        'note' => ($lr && $lr->status === 'rejected')
                            ? 'Otomatis Alfa: Pengajuan izin ditolak'
                            : 'Otomatis Alfa: Tidak melakukan presensi hingga kegiatan selesai',
                        'recorded_by' => 'Sistem UPZ',
                    ]);
                }
                $virtualAtt->setRelation('activity', $mAct);
                $attendances->push($virtualAtt);
            }
        }

        $totalMandatory = $mandatoryActivities->count();
        $countHadir = $attendances->where('status', 'Hadir')->count();
        $countMencurigakan = $attendances->where('status', 'Hadir-Mencurigakan')->count();
        $countIzin = $attendances->where('status', 'Izin')->count();
        $countAlfa = $attendances->where('status', 'Alfa')->count();

        $attendancePercentage = $totalMandatory > 0
            ? round((($countHadir + $countMencurigakan) / $totalMandatory) * 100, 1)
            : 100.0;

        $statistics = [
            'total_mandatory' => $totalMandatory,
            'total_hadir' => $countHadir + $countMencurigakan,
            'total_izin' => $countIzin,
            'total_alfa' => $countAlfa,
            'attendance_percentage' => $attendancePercentage,
        ];

        $logoPath = public_path('UPZ_polbeng.png');
        $logoBase64 = file_exists($logoPath)
            ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
            : null;

        $data = [
            'pendaftar' => $pendaftar,
            'program' => $pendaftar->program,
            'attendances' => $attendances,
            'statistics' => $statistics,
            'logoBase64' => $logoBase64,
        ];

        $pdf = Pdf::loadView('pdf.rekap-kehadiran', $data)
            ->setPaper('a4', 'portrait');

        $safeName = Str::slug($pendaftar->nama, '-');
        $fileName = 'Rekap-Presensi-' . ($safeName ?: 'Mahasiswa') . '-' . now()->format('Ymd') . '.pdf';

        return $pdf->download($fileName);
    }

    /**
     * Submit absensi via Dynamic Rolling QR Code.
     */
    public function scanQr(Request $request)
    {
        /** @var Pendaftar $pendaftar */
        $pendaftar = $request->user();
        $status = $pendaftar->pendaftaran ? $pendaftar->pendaftaran->status : null;

        if (!in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos'])) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya mahasiswa penerima beasiswa yang telah dinyatakan LULUS yang dapat melakukan absensi.',
            ], 403);
        }

        $validated = $request->validate([
            'activity_id' => 'required|exists:activities,id',
            'slot' => 'required|integer',
            'token' => 'required|string',
        ]);

        $activity = Activity::findOrFail($validated['activity_id']);

        if (!is_null($activity->attendance_locked_at) || $activity->is_archived) {
            return response()->json([
                'success' => false,
                'message' => 'Presensi untuk kegiatan ini telah dikunci atau diarsipkan oleh panitia.',
            ], 422);
        }

        $now = now();
        $windowBefore = min(15, max(0, (int) (DB::table('settings')->where('key', 'attendance_window_before')->value('value') ?? 15)));
        $checkInOpen = $activity->start_time ? $activity->start_time->copy()->subMinutes($windowBefore) : null;
        if ($checkInOpen && $now->lessThan($checkInOpen)) {
            return response()->json([
                'success' => false,
                'message' => "Sesi presensi belum dibuka. Presensi QR dibuka {$windowBefore} menit sebelum kegiatan dimulai.",
            ], 422);
        }
        if ($activity->end_time && $now->greaterThan($activity->end_time)) {
            return response()->json([
                'success' => false,
                'message' => 'Waktu kegiatan telah berakhir. Scan QR Code telah ditutup.',
            ], 422);
        }

        $activityProgramIds = $activity->programs()->pluck('program_pendaftarans.id')->toArray();
        if (empty($activityProgramIds) && $activity->program_id) {
            $activityProgramIds = [$activity->program_id];
        }
        $studentProgramId = $pendaftar->pendaftaran?->program_id ?? $pendaftar->program_id;
        if (!empty($activityProgramIds) && !in_array($studentProgramId, $activityProgramIds)) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak terdaftar sebagai peserta program beasiswa untuk kegiatan ini.',
            ], 403);
        }

        $currentSlot = (int) floor(time() / 8); // 8-second rolling window
        $submittedSlot = (int) $validated['slot'];

        if (abs($currentSlot - $submittedSlot) > 1) {
            return response()->json([
                'success' => false,
                'message' => 'Kode QR telah kedaluwarsa. Silakan pindai ulang kode QR terbaru yang tampil di layar.',
            ], 422);
        }

        $salt = (string) config('app.qr_secret', 'upz-polbeng-internal-secret-key-2026');
        $expectedToken = substr(hash_hmac('sha256', "UPZ_QR_{$activity->id}_{$submittedSlot}", $salt), 0, 16);

        if (!hash_equals($expectedToken, $validated['token'])) {
            return response()->json([
                'success' => false,
                'message' => 'Token QR Code tidak valid atau telah dimanipulasi.',
            ], 422);
        }

        $existing = Attendance::where('activity_id', $activity->id)
            ->where('pendaftar_id', $pendaftar->id)
            ->first();

        if ($existing && in_array($existing->status, ['Hadir', 'Izin', 'Sakit', 'Alfa'], true)) {
            return response()->json([
                'success' => false,
                'message' => "Status kehadiran Anda pada kegiatan ini sudah tercatat ({$existing->status}).",
            ], 422);
        }

        $attendance = Attendance::updateOrCreate(
            [
                'activity_id' => $activity->id,
                'pendaftar_id' => $pendaftar->id,
            ],
            [
                'method' => 'qrcode',
                'status' => 'Hadir',
                'server_timestamp' => now(),
                'recorded_by' => 'QR Scanner Mahasiswa',
                'note' => 'Hadir via Scan Rolling QR Code Proyektor',
            ]
        );

        return response()->json([
            'success' => true,
            'message' => 'Presensi kegiatan berhasil dicatat via QR Code!',
            'data' => $attendance,
        ]);
    }
}
