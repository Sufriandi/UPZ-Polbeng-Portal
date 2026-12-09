<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\BeasiswaDisbursement;
use App\Models\Penyaluran;
use App\Models\StudentBankAccount;
use App\Services\ImageCompressionService;
use App\Support\AdminNotifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class DisbursementController extends Controller
{
    private function isAwardee($user): bool
    {
        $status = $user?->pendaftaran?->status;
        return in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos']);
    }

    private function resolveSchemeMeta(?string $code): array
    {
        return match ($code) {
            'reimbursement_ukt' => [
                'code' => 'reimbursement_ukt',
                'label' => 'Reimbursement UKT ke Rekening Mahasiswa',
                'description' => 'Bantuan biaya UKT disalurkan melalui transfer penggantian (reimbursement) ke rekening bank milik mahasiswa yang telah diverifikasi UPZ. Program ini tidak mencakup uang saku tunai tambahan.',
                'requires_student_bank' => true,
            ],
            'ukt_dan_uang_saku' => [
                'code' => 'ukt_dan_uang_saku',
                'label' => 'Bantuan UKT & Uang Saku Mahasiswa',
                'description' => 'Program ini mencakup pembiayaan UKT serta bantuan uang saku mahasiswa yang disalurkan ke rekening bank terdaftar dan terverifikasi UPZ.',
                'requires_student_bank' => true,
            ],
            'uang_saku' => [
                'code' => 'uang_saku',
                'label' => 'Uang Saku / Biaya Hidup Mahasiswa',
                'description' => 'Bantuan berupa uang saku / biaya hidup bulanan atau per tahap yang ditransfer langsung ke rekening bank mahasiswa terverifikasi.',
                'requires_student_bank' => true,
            ],
            default => [
                'code' => 'ukt_langsung',
                'label' => 'Bantuan UKT Langsung ke Kampus',
                'description' => 'Bantuan biaya pendidikan (UKT) dibayarkan secara langsung oleh UPZ ke rekening resmi Politeknik Negeri Bengkalis atas nama mahasiswa penerima. Skema ini tidak mencakup uang saku ke rekening pribadi.',
                'requires_student_bank' => false,
            ],
        };
    }

    /**
     * Ambil informasi rekening bank & skema pencairan mahasiswa yang sedang login.
     */
    public function getBankInfo(Request $request)
    {
        $user = $request->user()->load('program');

        if (!$this->isAwardee($user)) {
            return response()->json([
                'success' => false,
                'message' => 'Fitur data rekening & penyaluran hanya tersedia untuk mahasiswa yang telah ditetapkan Lulus/Diterima.',
            ], 403);
        }

        $bankAccount = StudentBankAccount::where('pendaftar_id', $user->id)->first();
        $bankAccount?->makeHidden(['verified_by']);
        $schemeMeta = $this->resolveSchemeMeta($user->program?->skema_penyaluran);

        return response()->json([
            'success' => true,
            'data' => [
                'bank_account' => $bankAccount,
                'is_locked' => (bool) ($bankAccount && $bankAccount->is_verified),
                'disbursement_scheme' => $schemeMeta,
            ],
        ]);
    }

    /**
     * Simpan / perbarui data rekening bank mahasiswa (terkunci jika sudah diverifikasi Keuangan).
     */
    public function updateBankInfo(Request $request)
    {
        $user = $request->user();

        if (!$this->isAwardee($user)) {
            return response()->json([
                'success' => false,
                'message' => 'Fitur data rekening & penyaluran hanya tersedia untuk mahasiswa yang telah ditetapkan Lulus/Diterima.',
            ], 403);
        }

        $bankAccount = StudentBankAccount::where('pendaftar_id', $user->id)->first();

        if ($bankAccount && $bankAccount->is_verified) {
            return response()->json([
                'success' => false,
                'message' => 'Data rekening bank Anda sudah diverifikasi dan dikunci oleh Bidang Keuangan UPZ Polbeng. Hubungi pengelola keuangan apabila perlu mengajukan perubahan rekening.',
            ], 422);
        }

        $validated = $request->validate([
            'bank_name' => 'required|string|max:100',
            'account_number' => ['required', 'string', 'max:50', 'regex:/^[0-9]+$/'],
            'passbook_file' => 'nullable|file|mimes:pdf,jpg,jpeg,png|max:5120',
        ], [
            'bank_name.required' => 'Nama bank wajib dipilih.',
            'account_number.required' => 'Nomor rekening wajib diisi.',
            'account_number.regex' => 'Nomor rekening hanya boleh berisi angka.',
            'passbook_file.mimes' => 'Berkas buku tabungan harus berformat PDF, JPG, atau PNG.',
            'passbook_file.max' => 'Ukuran berkas buku tabungan maksimal 5 MB.',
        ]);

        $path = $bankAccount ? $bankAccount->passbook_file_path : null;

        if ($request->hasFile('passbook_file')) {
            if ($path && Storage::disk('public')->exists($path)) {
                Storage::disk('public')->delete($path);
            }
            $file = $request->file('passbook_file');
            $path = ImageCompressionService::storeAndCompress($file, 'student_passbooks');
        }

        $accountHolderName = trim((string) ($user->nama ?? ''));

        $bankAccount = StudentBankAccount::updateOrCreate(
            ['pendaftar_id' => $user->id],
            [
                'bank_name' => $validated['bank_name'],
                'account_number' => $validated['account_number'],
                'account_holder_name' => $accountHolderName,
                'passbook_file_path' => $path,
                'is_verified' => false,
                'verified_by' => null,
                'verified_at' => null,
            ]
        );

        AdminNotifier::sendToRoles(
            ['Super Admin', 'Admin Utama', 'Admin Keuangan'],
            'Data Rekening Penerima Perlu Verifikasi',
            "{$user->nama} mengirimkan data rekening ({$bankAccount->bank_name} - {$bankAccount->account_number}) untuk diverifikasi.",
            'info',
            '/admin/student-bank-accounts',
            'Verifikasi Rekening'
        );

        return response()->json([
            'success' => true,
            'message' => 'Data rekening bank berhasil disimpan dan menunggu verifikasi Bidang Keuangan UPZ!',
            'data' => $bankAccount,
        ]);
    }

    /**
     * Ambil riwayat penyaluran dana beasiswa mahasiswa secara akurat dari beasiswa_disbursements & penyalurans.
     */
    public function getDisbursements(Request $request)
    {
        $user = $request->user()->load(['program', 'penerimaBeasiswa']);

        if (!$this->isAwardee($user)) {
            return response()->json([
                'success' => false,
                'message' => 'Fitur riwayat penyaluran hanya tersedia untuk mahasiswa yang telah ditetapkan Lulus/Diterima.',
            ], 403);
        }

        $schemeMeta = $this->resolveSchemeMeta($user->program?->skema_penyaluran);

        $beasiswaDisbursements = BeasiswaDisbursement::with('program')
            ->where('pendaftar_id', $user->id)
            ->orderByDesc('tanggal_penyaluran')
            ->orderByDesc('semester_ke')
            ->get();

        if ($beasiswaDisbursements->isNotEmpty()) {
            $mapped = $beasiswaDisbursements->map(fn ($item) => [
                'id' => $item->id,
                'semester_ke' => $item->semester_ke,
                'jenis_bantuan' => $item->jenis_bantuan,
                'skema_penyaluran' => $item->skema_penyaluran,
                'kegiatan' => ($item->jenis_bantuan ?: 'Bantuan Beasiswa') . " Tahap {$item->semester_ke} - " . ($item->program?->nama_program ?? $user->program?->nama_program ?? 'UPZ Polbeng'),
                'jumlah' => (int) $item->nominal,
                'tanggal' => $item->tanggal_penyaluran?->format('Y-m-d'),
                'status' => $item->status ?: 'Disalurkan',
                'metode_penyaluran' => $item->bank_name ? "Transfer ({$item->bank_name})" : $schemeMeta['label'],
                'bank_name' => $item->bank_name,
                'nomor_rekening' => $item->nomor_rekening,
                'catatan' => $item->catatan,
            ]);
            $totalReceived = $beasiswaDisbursements->where('status', 'Disalurkan')->sum('nominal');
        } else {
            $legacy = Penyaluran::where('email', $user->email)
                ->where('kategori', 'Pendidikan')
                ->orderBy('tanggal', 'desc')
                ->get();

            $mapped = $legacy->map(fn ($item) => [
                'id' => $item->id,
                'semester_ke' => null,
                'jenis_bantuan' => 'Pendidikan',
                'skema_penyaluran' => $schemeMeta['label'],
                'kegiatan' => $item->kegiatan,
                'jumlah' => (int) $item->jumlah,
                'tanggal' => $item->tanggal?->format('Y-m-d'),
                'status' => 'Disalurkan',
                'metode_penyaluran' => $item->metode_penyaluran ?: 'Transfer',
                'catatan' => null,
            ]);
            $totalReceived = $legacy->sum('jumlah');
        }

        return response()->json([
            'success' => true,
            'data' => [
                'disbursements' => $mapped->values(),
                'total_received' => (int) $totalReceived,
                'disbursement_scheme' => $schemeMeta,
                'contract' => $user->penerimaBeasiswa ? [
                    'status_beasiswa' => $user->penerimaBeasiswa->status_beasiswa,
                    'durasi_semester' => $user->penerimaBeasiswa->durasi_semester,
                    'nominal_per_semester' => $user->penerimaBeasiswa->nominal_per_semester,
                    'total_bantuan' => $user->penerimaBeasiswa->total_bantuan,
                ] : null,
            ],
        ]);
    }
}
