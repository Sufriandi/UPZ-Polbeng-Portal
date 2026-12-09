<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\Attendance;
use App\Models\BoardMember;
use App\Models\WarningLetter;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class DocumentDownloadController extends Controller
{
    /**
     * Unduh dokumen SK Penetapan Penerima Beasiswa milik mahasiswa yang sedang login.
     */
    public function downloadSk(Request $request)
    {
        $pendaftar = $request->user();
        $pendaftaran = $pendaftar->pendaftaran;
        $penerima = $pendaftar->penerimaBeasiswa;

        $status = $pendaftaran?->status;
        if (!in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos'])) {
            return response()->json([
                'success' => false,
                'message' => 'Dokumen SK Penetapan hanya tersedia bagi mahasiswa yang telah dinyatakan Lulus/Diterima.',
            ], 403);
        }

        $relativePath = $penerima?->file_sk ?: $pendaftaran?->file_sk;
        if (!$relativePath) {
            return response()->json([
                'success' => false,
                'message' => 'Berkas SK Penetapan belum diunggah oleh pengurus UPZ Polbeng.',
            ], 404);
        }

        $clean = ltrim(str_replace(['\\', '..', "\0"], ['/', '', ''], (string) $relativePath), '/');
        if ($clean === '') {
            return response()->json([
                'success' => false,
                'message' => 'Path SK Penetapan tidak valid.',
            ], 403);
        }

        $fullPath = null;

        if (Storage::disk('public')->exists($clean)) {
            $fullPath = Storage::disk('public')->path($clean);
        } else {
            foreach (['../backend/storage/app/public/', '../UPZ-Polbeng/storage/app/public/'] as $prefix) {
                $candidate = base_path($prefix . $clean);
                if (is_file($candidate)) {
                    $fullPath = $candidate;
                    break;
                }
            }
        }

        if (!$fullPath || !is_file($fullPath)) {
            return response()->json([
                'success' => false,
                'message' => 'File SK Penetapan tidak ditemukan di penyimpanan server.',
            ], 404);
        }

        $realPath = realpath($fullPath);
        $allowedPortal = realpath(storage_path('app/public'));
        $allowedBackend = realpath(base_path('../backend/storage/app/public'));
        $allowedCpanelBackend = realpath(base_path('../UPZ-Polbeng/storage/app/public'));
        $isInsidePortal = $realPath && $allowedPortal && str_starts_with($realPath, $allowedPortal . DIRECTORY_SEPARATOR);
        $isInsideBackend = $realPath && (
            ($allowedBackend && str_starts_with($realPath, $allowedBackend . DIRECTORY_SEPARATOR))
            || ($allowedCpanelBackend && str_starts_with($realPath, $allowedCpanelBackend . DIRECTORY_SEPARATOR))
        );

        if (!$realPath || (!$isInsidePortal && !$isInsideBackend)) {
            return response()->json([
                'success' => false,
                'message' => 'Akses berkas SK Penetapan ditolak.',
            ], 403);
        }

        $safeNim = $pendaftar->profil?->nim ?: $pendaftar->id;
        $fileName = "SK_Penetapan_Beasiswa_UPZ_{$safeNim}.pdf";

        return response()->download($realPath, $fileName, [
            'Content-Type' => 'application/pdf',
        ]);
    }

    /**
     * Daftar Surat Peringatan (SP) milik mahasiswa.
     */
    public function warningLetters(Request $request)
    {
        $letters = WarningLetter::where('pendaftar_id', $request->user()->id)
            ->orderByDesc('issued_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn ($wl) => [
                'id' => $wl->id,
                'sp_level' => $wl->sp_level,
                'letter_number' => $wl->letter_number,
                'alfa_count' => $wl->alfa_count,
                'attendance_rate' => $wl->attendance_rate,
                'issued_date' => $wl->issued_date?->format('Y-m-d'),
                'issued_date_label' => $wl->issued_date?->translatedFormat('d F Y'),
                'status' => $wl->status,
                'delivered_at' => $wl->delivered_at?->toIso8601String(),
                'delivery_method' => $wl->delivery_method,
                'notes' => $wl->notes,
            ]);

        return response()->json([
            'success' => true,
            'data' => $letters,
        ]);
    }

    /**
     * Unduh salinan PDF resmi Surat Peringatan (SP) milik mahasiswa.
     */
    public function downloadWarningLetter(Request $request, $id)
    {
        $student = $request->user()->load(['profil', 'program']);

        $letter = WarningLetter::where('pendaftar_id', $student->id)
            ->where('id', $id)
            ->firstOrFail();

        $spLevel = strtoupper((string) $letter->sp_level);
        if ($spLevel === 'SP-3') {
            $judulSurat = 'SURAT PERINGATAN KETIGA (SP-3)';
            $perihal = 'Peringatan Ketiga (SP-3) dan Penangguhan Bantuan';
            $spColor = '#b91c1c';
            $sanksiDesc = 'Saudara/i diberikan Peringatan Keras Terakhir (SP-3) atas pelanggaran berat kewajiban kehadiran. Terhitung sejak surat ini diterbitkan, hak penyaluran bantuan beasiswa Saudara/i DITANGGUHKAN SEMENTARA. Saudara/i diberikan kesempatan terakhir selama 3 (tiga) hari kerja untuk menyampaikan klarifikasi resmi beserta bukti yang sah kepada Pengurus UPZ Politeknik Negeri Bengkalis.';
        } elseif ($spLevel === 'SP-2') {
            $judulSurat = 'SURAT PERINGATAN KEDUA (SP-2)';
            $perihal = 'Surat Peringatan Kedua (SP-2) Kedisiplinan Beasiswa';
            $spColor = '#ea580c';
            $sanksiDesc = 'Saudara/i diberikan Peringatan Kedua (SP-2) atas kelalaian kehadiran yang berulang. Saudara/i diwajibkan menghadiri sesi klarifikasi dan pembinaan resmi bersama Pengurus UPZ Politeknik Negeri Bengkalis paling lambat 3 x 24 jam sejak surat ini diterbitkan.';
        } else {
            $judulSurat = 'SURAT PERINGATAN PERTAMA (SP-1)';
            $perihal = 'Surat Peringatan Pertama (SP-1) Kedisiplinan Beasiswa';
            $spColor = '#d97706';
            $sanksiDesc = 'Saudara/i diberikan Teguran Tertulis Pertama (SP-1) atas ketidakhadiran tanpa keterangan yang sah pada kegiatan pembinaan wajib. Saudara/i diwajibkan memperbaiki tingkat kehadiran pada agenda pembinaan berikutnya.';
        }

        $targetProgramId = $letter->program_id ?: $student->program_id;
        $mandatoryActivities = Activity::where('is_active', true)
            ->where('is_mandatory', true)
            ->forProgram($targetProgramId)
            ->get();

        $attendances = Attendance::where('pendaftar_id', $student->id)
            ->whereIn('activity_id', $mandatoryActivities->pluck('id'))
            ->get();

        $totalMandatory = $mandatoryActivities->count();
        $hadirCount = $attendances->where('status', 'Hadir')->count();
        $izinCount = $attendances->where('status', 'Izin')->count();
        $sakitCount = $attendances->where('status', 'Sakit')->count();
        $alfaCount = (int) ($letter->alfa_count ?? $attendances->where('status', 'Alfa')->count());
        $attendanceRate = $letter->attendance_rate ?? ($totalMandatory > 0 ? round(($hadirCount / $totalMandatory) * 100, 1) : 100.0);

        $primaryId = $letter->primary_signer_id ?: DB::table('settings')->where('key', 'sp_primary_signer_id')->value('value');
        $secondaryId = $letter->secondary_signer_id ?: DB::table('settings')->where('key', 'sp_secondary_signer_id')->value('value');

        $coordinator = $primaryId ? BoardMember::find($primaryId) : BoardMember::orderBy('id')->first();
        $chairman = $secondaryId ? BoardMember::find($secondaryId) : null;

        $pdf = Pdf::loadView('pdf.surat-peringatan', [
            'student' => $student,
            'programName' => $letter->program?->nama_program ?? $student->program?->nama_program,
            'spLevel' => $spLevel,
            'nomorSurat' => $letter->letter_number ?: '-',
            'tanggalSurat' => ($letter->issued_date ?? now())->translatedFormat('d F Y'),
            'judulSurat' => $judulSurat,
            'perihal' => $perihal,
            'spColor' => $spColor,
            'sanksiDesc' => $sanksiDesc,
            'totalMandatory' => $totalMandatory,
            'hadirCount' => $hadirCount,
            'izinCount' => $izinCount,
            'sakitCount' => $sakitCount,
            'alfaCount' => $alfaCount,
            'attendanceRate' => $attendanceRate,
            'coordinator' => $coordinator,
            'chairman' => $chairman,
        ]);

        $safeNim = $student->profil?->nim ?: $student->id;
        $pdfFileName = "Surat_Peringatan_{$spLevel}_{$safeNim}.pdf";

        return $pdf->download($pdfFileName);
    }
}
