<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\LeaveRequest;
use App\Services\ImageCompressionService;
use App\Support\AdminNotifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class LeaveRequestController extends Controller
{
    /**
     * Ambil riwayat pengajuan izin kegiatan mahasiswa yang sedang login.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $status = $user->pendaftaran?->status;

        if (!in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos'])) {
            return response()->json([
                'success' => false,
                'message' => 'Fitur pengajuan izin hanya dapat diakses oleh mahasiswa penerima beasiswa yang telah dinyatakan LULUS.',
            ], 403);
        }

        $requests = LeaveRequest::with('activity')
            ->where('pendaftar_id', $user->id)
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $requests,
        ]);
    }

    /**
     * Ajukan izin / dispensasi ketidakhadiran kegiatan baru.
     */
    public function store(Request $request)
    {
        $user = $request->user();
        $status = $user->pendaftaran?->status;

        if (!in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos'])) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya mahasiswa penerima beasiswa yang telah dinyatakan LULUS yang dapat mengajukan izin kegiatan.',
            ], 403);
        }

        $validated = $request->validate([
            'activity_id' => 'required|integer|exists:activities,id',
            'category' => 'nullable|string|max:50',
            'reason' => 'required|string|min:5|max:1000',
            'proof_file' => 'required|file|mimes:pdf,jpg,jpeg,png|max:5120', // Maksimal 5MB
        ], [
            'activity_id.required' => 'Kegiatan wajib dipilih.',
            'reason.required' => 'Alasan permohonan izin wajib diisi.',
            'reason.min' => 'Alasan permohonan izin minimal 5 karakter agar dapat diverifikasi panitia.',
            'proof_file.required' => 'Berkas bukti pendukung wajib dilampirkan.',
            'proof_file.mimes' => 'Berkas bukti harus berformat PDF, JPG, atau PNG.',
            'proof_file.max' => 'Ukuran berkas bukti maksimal 5 MB.',
        ]);

        $activity = Activity::findOrFail($validated['activity_id']);

        // Ketentuan: Pengajuan izin baru dapat dilakukan mulai 3 hari (H-3) sebelum kegiatan dimulai
        if ($activity->start_time) {
            $leaveOpenTime = $activity->start_time->copy()->subDays(3);
            if (now()->lessThan($leaveOpenTime)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Pengajuan izin baru dapat dilakukan mulai 3 hari sebelum kegiatan dimulai (dibuka pada ' . $leaveOpenTime->locale('id')->translatedFormat('d M Y, H:i') . ' WIB).',
                ], 422);
            }
        }

        // Poin 7: Jika kegiatan sudah selesai / ditutup, tidak bisa mengajukan izin
        if ($activity->end_time && now()->greaterThanOrEqualTo($activity->end_time)) {
            return response()->json([
                'success' => false,
                'message' => 'Kegiatan ini telah selesai atau ditutup. Anda tidak dapat mengajukan permohonan izin.',
            ], 422);
        }

        // Cek apakah sudah pernah mengajukan untuk kegiatan ini (tidak ada pengajuan ulang)
        $existing = LeaveRequest::where('pendaftar_id', $user->id)
            ->where('activity_id', $activity->id)
            ->first();

        if ($existing) {
            $msg = match ($existing->status) {
                'approved' => 'Pengajuan izin Anda untuk kegiatan ini telah disetujui sebelumnya.',
                'pending' => 'Anda telah memiliki pengajuan izin yang sedang menunggu verifikasi admin untuk kegiatan ini.',
                'rejected' => 'Pengajuan izin Anda untuk kegiatan ini telah ditolak. Tidak diperkenankan melakukan pengajuan izin ulang.',
                default => 'Anda sudah pernah mengajukan permohonan izin untuk kegiatan ini.',
            };

            return response()->json([
                'success' => false,
                'message' => $msg,
            ], 422);
        }

        $file = $request->file('proof_file');
        $path = ImageCompressionService::storeAndCompress($file, 'leave_proofs');

        $leaveRequest = LeaveRequest::create([
            'pendaftar_id' => $user->id,
            'activity_id' => $activity->id,
            'category' => $validated['category'] ?? 'Lainnya',
            'reason' => $validated['reason'],
            'proof_file_path' => $path,
            'proof_file_name' => $file->getClientOriginalName(),
            'status' => 'pending',
        ]);

        AdminNotifier::sendToRoles(
            ['Super Admin', 'Admin Utama', 'Admin Kegiatan/Program'],
            'Pengajuan Izin Kegiatan Baru',
            "{$user->nama} mengajukan izin ({$leaveRequest->category}) pada kegiatan '{$activity->title}'.",
            'warning',
            '/admin/leave-requests',
            'Verifikasi Izin'
        );

        $leaveRequest->load('activity');

        return response()->json([
            'success' => true,
            'message' => 'Pengajuan izin kegiatan berhasil dikirim. Menunggu verifikasi admin UPZ.',
            'data' => $leaveRequest,
        ], 201);
    }
}
