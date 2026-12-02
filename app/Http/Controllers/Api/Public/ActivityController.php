<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Models\Pendaftar;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ActivityController extends Controller
{
    /**
     * Tampilkan daftar kegiatan monitoring bagi mahasiswa yang telah LULUS seleksi.
     */
    public function index(Request $request)
    {
        /** @var Pendaftar $pendaftar */
        $pendaftar = $request->user();
        $pendaftaran = $pendaftar->pendaftaran;
        $status = $pendaftaran ? $pendaftaran->status : null;

        // Invariant: Hanya pendaftar yang LULUS yang dapat mengakses monitoring
        $isLulus = in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos']);

        if (!$isLulus) {
            return response()->json([
                'success' => false,
                'message' => 'Fitur monitoring kehadiran hanya dapat diakses oleh mahasiswa yang telah dinyatakan LULUS seleksi program beasiswa UPZ Polbeng.',
            ], 403);
        }

        $studentProgramId = $pendaftaran?->program_id ?? $pendaftar->program_id;

        $activities = Activity::where('is_active', true)
            ->forProgram($studentProgramId)
            ->orderBy('start_time', 'desc')
            ->get();

        $userAttendances = Attendance::where('pendaftar_id', $pendaftar->id)
            ->whereIn('activity_id', $activities->pluck('id'))
            ->get()
            ->keyBy('activity_id');

        $userLeaveRequests = LeaveRequest::where('pendaftar_id', $pendaftar->id)
            ->whereIn('activity_id', $activities->pluck('id'))
            ->get()
            ->keyBy('activity_id');

        $now = now();

        $windowBefore = min(15, max(0, (int) (DB::table('settings')->where('key', 'attendance_window_before')->value('value') ?? 15)));
        $defaultRadius = (float) (DB::table('settings')->where('key', 'attendance_geofence_radius')->value('value') ?? 100.0);

        $formattedActivities = $activities->map(function ($activity) use ($userAttendances, $userLeaveRequests, $now, $pendaftar, $windowBefore, $defaultRadius) {
            $att = $userAttendances->get($activity->id);
            $lr = $userLeaveRequests->get($activity->id);

            $openTime = $activity->start_time ? $activity->start_time->copy()->subMinutes($windowBefore) : null;
            $closeTime = $activity->end_time;
            $isActivityLocked = !is_null($activity->attendance_locked_at) || (bool) $activity->is_archived;

            $isOpenNow = !$isActivityLocked && $openTime && $closeTime && $now->between($openTime, $closeTime);
            $isEnded = $closeTime ? $now->greaterThan($closeTime) : false;

            // Jika belum ada record presensi fisik dan kegiatan sudah berakhir, bentuk representasi konsisten dengan Rekapitulasi Admin
            if (!$att && $isEnded && $activity->is_mandatory) {
                if ($lr && $lr->status === 'approved') {
                    $att = new Attendance([
                        'activity_id' => $activity->id,
                        'pendaftar_id' => $pendaftar->id,
                        'method' => 'digital',
                        'status' => 'Izin',
                        'server_timestamp' => $activity->end_time,
                        'note' => 'Izin disetujui: ' . $lr->reason,
                        'recorded_by' => 'Sistem UPZ',
                    ]);
                } elseif (!$lr || $lr->status === 'rejected' || $lr->status === 'pending') {
                    $note = ($lr && $lr->status === 'rejected')
                        ? 'Otomatis Alfa: Pengajuan izin ditolak dan tidak melakukan presensi hingga kegiatan selesai'
                        : 'Otomatis Alfa: Tidak melakukan presensi hingga waktu kegiatan berakhir';

                    $att = new Attendance([
                        'activity_id' => $activity->id,
                        'pendaftar_id' => $pendaftar->id,
                        'method' => 'system',
                        'status' => 'Alfa',
                        'server_timestamp' => $activity->end_time,
                        'note' => $note,
                        'recorded_by' => 'Sistem UPZ',
                    ]);
                }
            }

            $canAttend = $isOpenNow && !$att;

            $leaveOpenTime = $activity->start_time ? $activity->start_time->copy()->subDays(3) : null;
            $isBeforeEnd = !$closeTime || $now->lessThan($closeTime);
            $canRequestLeave = !$isActivityLocked && !$att && !$lr && $leaveOpenTime && $now->greaterThanOrEqualTo($leaveOpenTime) && $isBeforeEnd;
            $isLeaveWindowPending = !$isActivityLocked && !$att && !$lr && $leaveOpenTime && $now->lessThan($leaveOpenTime) && $isBeforeEnd;

            return [
                'id' => $activity->id,
                'title' => $activity->title,
                'description' => $activity->description,
                'location_name' => $activity->location_name,
                'latitude' => (float) $activity->latitude,
                'longitude' => (float) $activity->longitude,
                'radius_meters' => (float) ($activity->radius_meters ?: $defaultRadius),
                'start_time' => $activity->start_time?->toISOString(),
                'end_time' => $activity->end_time?->toISOString(),
                'leave_open_time' => $leaveOpenTime?->toISOString(),
                'is_mandatory' => (bool) $activity->is_mandatory,
                'is_locked' => $isActivityLocked,
                'is_open_now' => (bool) $isOpenNow,
                'is_ended' => (bool) $isEnded,
                'can_attend' => (bool) $canAttend,
                'can_request_leave' => (bool) $canRequestLeave,
                'is_leave_window_pending' => (bool) $isLeaveWindowPending,
                'attendance' => $att,
                'leave_request' => $lr,
            ];
        });

        // Hitung statistik selaras 100% dengan RekapitulasiKehadiran di Panel Admin
        $totalMandatory = $activities->where('is_mandatory', true)->count();
        $totalOptional = $activities->where('is_mandatory', false)->count();

        $mandatoryToCount = $activities->where('is_mandatory', true)->filter(function ($act) use ($now, $userAttendances) {
            return ($act->end_time && $act->end_time->lt($now)) || $userAttendances->has($act->id);
        })->count();

        $totalHadir = $formattedActivities->filter(fn ($a) => in_array($a['attendance']?->status, ['Hadir', 'Hadir-Mencurigakan'], true))->count();
        $totalIzin = $formattedActivities->filter(fn ($a) => $a['attendance']?->status === 'Izin')->count();
        $totalSakit = $formattedActivities->filter(fn ($a) => $a['attendance']?->status === 'Sakit')->count();
        $totalAlfa = $formattedActivities->filter(fn ($a) => $a['attendance']?->status === 'Alfa')->count();

        if ($mandatoryToCount > 0) {
            $percentage = round(($totalHadir / $mandatoryToCount) * 100, 1);
            if ($percentage > 100) {
                $percentage = 100.0;
            }
        } else {
            $percentage = 100.0;
        }

        return response()->json([
            'success' => true,
            'data' => [
                'activities' => $formattedActivities->values(),
                'summary' => [
                    'total_activities' => $activities->count(),
                    'total_mandatory' => $totalMandatory,
                    'total_optional' => $totalOptional,
                    'total_hadir' => $totalHadir,
                    'total_izin' => $totalIzin,
                    'total_sakit' => $totalSakit,
                    'total_alfa' => $totalAlfa,
                    'attendance_percentage' => $percentage,
                ],
            ],
        ]);
    }

    /**
     * Detail satu kegiatan.
     */
    public function show(Request $request, $id)
    {
        /** @var Pendaftar $pendaftar */
        $pendaftar = $request->user();
        $status = $pendaftar->pendaftaran ? $pendaftar->pendaftaran->status : null;
        if (!in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos'])) {
            return response()->json([
                'success' => false,
                'message' => 'Fitur monitoring kehadiran hanya dapat diakses oleh mahasiswa yang telah dinyatakan LULUS.',
            ], 403);
        }

        $activity = Activity::findOrFail($id);
        $attendance = Attendance::where('activity_id', $id)
            ->where('pendaftar_id', $pendaftar->id)
            ->first();

        return response()->json([
            'success' => true,
            'data' => [
                'activity' => $activity,
                'attendance' => $attendance,
            ],
        ]);
    }
}
