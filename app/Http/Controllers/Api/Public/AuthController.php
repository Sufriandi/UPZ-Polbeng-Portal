<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Pendaftar;
use App\Models\Pendaftaran;
use App\Models\ProfilPendaftar;
use App\Models\ProgramPendaftaran;
use App\Models\StudentBankAccount;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    private const IDLE_TIMEOUT_MINUTES = 30;

    private function createTimedToken(Pendaftar $pendaftar): array
    {
        $expMinutes = max(15, (int) config('sanctum.expiration', 120));
        $expiresAt = now()->addMinutes($expMinutes);
        $token = $pendaftar->createToken('portal_auth_token', ['*'], $expiresAt)->plainTextToken;

        return [
            'token' => $token,
            'expires_at' => $expiresAt->toIso8601String(),
            'idle_timeout_minutes' => self::IDLE_TIMEOUT_MINUTES,
        ];
    }

    private function skFileExists(?string $relativePath): bool
    {
        if (!$relativePath) {
            return false;
        }

        $clean = ltrim(str_replace('\\', '/', $relativePath), '/');
        if (Storage::disk('public')->exists($clean)) {
            return true;
        }

        $backendStoragePath = base_path('../backend/storage/app/public/' . $clean);
        return is_file($backendStoragePath);
    }

    private function isProfileComplete(Pendaftar $pendaftar): bool
    {
        $profil = $pendaftar->profil;
        return filled($pendaftar->nama)
            && filled($pendaftar->no_hp)
            && filled($profil?->nim)
            && filled($profil?->program_studi)
            && filled($profil?->jurusan)
            && filled($profil?->angkatan);
    }

    private function isIdentityLocked(Pendaftar $pendaftar): bool
    {
        return (bool) $pendaftar->pendaftaran || $this->isProfileComplete($pendaftar);
    }

    private function computeLifecycle(Pendaftar $pendaftar): array
    {
        $program = $pendaftar->program;
        $pendaftaran = $pendaftar->pendaftaran;
        $penerima = $pendaftar->penerimaBeasiswa;
        $status = $pendaftaran ? $pendaftaran->status : 'Belum Submit';

        $tahapPendaftaran = $program?->tahap_pendaftaran;
        $deadlineDate = $tahapPendaftaran?->tanggal_selesai?->format('Y-m-d');
        $deadlineLabel = $tahapPendaftaran?->tanggal_selesai?->translatedFormat('d F Y');

        $isRegOpen = $program ? $program->isRegistrationOpen() : false;
        $isDeadlineMissed = !$pendaftaran && $program && ($program->isDeadlinePassed() || $program->isPurnaProgram());
        $isPurna = ($program ? $program->isPurnaProgram() : false)
            || ($penerima && in_array($penerima->status_beasiswa, ['Selesai', 'Dicabut']));
        $isRejected = in_array($status, ['Ditolak', 'Tidak Lolos', 'Tidak Lulus', 'Gugur']);

        $canReapply = $isRejected || $isPurna || !$pendaftaran;

        return [
            'is_registration_open' => $isRegOpen,
            'registration_deadline' => $deadlineDate,
            'registration_deadline_label' => $deadlineLabel,
            'is_deadline_missed' => $isDeadlineMissed,
            'is_purna' => $isPurna,
            'is_rejected' => $isRejected,
            'can_reapply' => $canReapply,
        ];
    }

    /**
     * Registrasi langsung untuk program beasiswa tertentu via slug.
     */
    public function registerForProgram(Request $request, $slug)
    {
        $regThrottleKey = 'register|' . $request->ip();
        if (RateLimiter::tooManyAttempts($regThrottleKey, 5)) {
            $seconds = RateLimiter::availableIn($regThrottleKey);
            return response()->json([
                'success' => false,
                'message' => "Terlalu banyak permintaan pendaftaran. Silakan tunggu {$seconds} detik lagi.",
            ], 429);
        }

        $program = ProgramPendaftaran::with('tahapan')
            ->where('slug', $slug)
            ->where('status_publikasi', 'published')
            ->where(function ($q) {
                $q->where('is_archived', false)->orWhereNull('is_archived');
            })
            ->firstOrFail();

        if (!$program->isRegistrationOpen()) {
            return response()->json([
                'success' => false,
                'message' => 'Periode pendaftaran untuk program ini belum dibuka atau sudah berakhir.',
            ], 422);
        }

        $validated = $request->validate([
            'nama' => 'required|string|max:255',
            'email' => 'required|email:rfc|max:255',
            'no_hp' => ['required', 'string', 'max:15', 'regex:/^[0-9]{9,15}$/'],
            'nim' => ['required', 'string', 'max:30', 'regex:/^[0-9]+$/'],
            'program_studi' => 'required|string|max:120',
            'jurusan' => 'required|string|max:120',
            'angkatan' => 'required|digits:4',
            'password' => 'required|string|min:8|confirmed',
        ], [
            'no_hp.regex' => 'Nomor HP / WhatsApp hanya boleh berisi angka (9–15 digit, diawali 08 atau 62).',
            'nim.regex' => 'NIM hanya boleh berisi angka.',
            'angkatan.digits' => 'Tahun Angkatan harus terdiri dari 4 digit angka.',
        ]);

        $cleanEmail = strtolower(trim($validated['email']));
        $cleanName = strip_tags(trim($validated['nama']));
        $cleanPhone = trim($validated['no_hp']);

        if (Pendaftar::where('email', $cleanEmail)->where('program_id', $program->id)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Email ini sudah terdaftar pada program ini. Silakan masuk terlebih dahulu.',
            ], 422);
        }

        if (Pendaftar::where('email', $cleanEmail)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Email ini sudah terdaftar pada akun portal sebelumnya. Silakan masuk terlebih dahulu dengan akun Anda untuk mendaftar program ini.',
            ], 422);
        }

        RateLimiter::hit($regThrottleKey, 60);

        $hashedPassword = Hash::make($validated['password']);

        $pendaftar = DB::transaction(function () use ($program, $cleanName, $cleanEmail, $cleanPhone, $hashedPassword, $validated) {
            $created = Pendaftar::create([
                'program_id' => $program->id,
                'nama' => $cleanName,
                'email' => $cleanEmail,
                'no_hp' => $cleanPhone,
                'password' => $hashedPassword,
            ]);

            ProfilPendaftar::updateOrCreate(
                ['pendaftar_id' => $created->id],
                [
                    'nim' => trim($validated['nim']),
                    'program_studi' => strip_tags(trim($validated['program_studi'])),
                    'jurusan' => !empty($validated['jurusan']) ? strip_tags(trim($validated['jurusan'])) : null,
                    'angkatan' => !empty($validated['angkatan']) ? trim($validated['angkatan']) : null,
                ]
            );

            return $created;
        });

        $pendaftar->tokens()->delete();
        $tokenMeta = $this->createTimedToken($pendaftar);

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran akun berhasil!',
            'data' => [
                'token' => $tokenMeta['token'],
                'expires_at' => $tokenMeta['expires_at'],
                'idle_timeout_minutes' => $tokenMeta['idle_timeout_minutes'],
                'pendaftar' => $pendaftar->load('profil'),
                'program' => $program,
            ],
        ], 201);
    }

    /**
     * Registrasi umum (fallback jika diakses tanpa slug).
     */
    public function register(Request $request)
    {
        $programs = ProgramPendaftaran::with('tahapan')
            ->where('status_publikasi', 'published')
            ->where(function ($q) {
                $q->where('is_archived', false)->orWhereNull('is_archived');
            })
            ->get();

        $openProgram = $programs->first(fn ($prog) => $prog->isRegistrationOpen());

        if (!$openProgram) {
            return response()->json([
                'success' => false,
                'message' => 'Saat ini belum ada program beasiswa yang membuka pendaftaran.',
            ], 422);
        }

        return $this->registerForProgram($request, $openProgram->slug);
    }

    /**
     * Pindahkan atau daftarkan akun yang sudah login ke program baru yang sedang dibuka.
     */
    public function switchProgram(Request $request, $slug)
    {
        /** @var Pendaftar $current */
        $current = $request->user();
        $current->load(['program', 'pendaftaran', 'penerimaBeasiswa', 'profil']);

        $targetProgram = ProgramPendaftaran::with('tahapan')
            ->where('slug', $slug)
            ->where('status_publikasi', 'published')
            ->where(function ($q) {
                $q->where('is_archived', false)->orWhereNull('is_archived');
            })
            ->firstOrFail();

        if (!$targetProgram->isRegistrationOpen()) {
            return response()->json([
                'success' => false,
                'message' => 'Periode pendaftaran untuk program tujuan belum dibuka atau sudah berakhir.',
            ], 422);
        }

        if ((int) $current->program_id === (int) $targetProgram->id) {
            return response()->json([
                'success' => false,
                'message' => 'Akun Anda saat ini sudah terdaftar pada program beasiswa tersebut.',
            ], 422);
        }

        $lifecycle = $this->computeLifecycle($current);
        if (!$lifecycle['can_reapply']) {
            return response()->json([
                'success' => false,
                'message' => 'Anda masih memiliki pendaftaran atau kepesertaan beasiswa yang sedang aktif pada program lain.',
            ], 422);
        }

        $result = DB::transaction(function () use ($current, $targetProgram) {
            // Jika belum pernah unggah/submit berkas pada program sebelumnya, cukup pindahkan program_id akun ini
            if (!$current->pendaftaran) {
                $current->update(['program_id' => $targetProgram->id]);
                return $current->fresh(['program', 'profil']);
            }

            // Jika sudah ada riwayat seleksi (Ditolak) atau beasiswa sebelumnya sudah Purna/Selesai,
            // gunakan/buat record pendaftar terpisah per program agar arsip lama tetap utuh
            $existingTarget = Pendaftar::where('email', $current->email)
                ->where('program_id', $targetProgram->id)
                ->first();

            if ($existingTarget) {
                return $existingTarget->load(['program', 'profil']);
            }

            $newPendaftar = Pendaftar::create([
                'program_id' => $targetProgram->id,
                'nama' => $current->nama,
                'email' => $current->email,
                'no_hp' => $current->no_hp,
                'password' => $current->password,
                'email_verified_at' => $current->email_verified_at,
            ]);

            if ($current->profil) {
                ProfilPendaftar::create([
                    'pendaftar_id' => $newPendaftar->id,
                    'nim' => $current->profil->nim,
                    'program_studi' => $current->profil->program_studi,
                    'jurusan' => $current->profil->jurusan,
                    'angkatan' => $current->profil->angkatan,
                    'semester' => $current->profil->semester,
                    'jenis_kelamin' => $current->profil->jenis_kelamin,
                    'tempat_lahir' => $current->profil->tempat_lahir,
                    'tanggal_lahir' => $current->profil->tanggal_lahir,
                    'alamat_domisili' => $current->profil->alamat_domisili,
                    'alamat_ktp' => $current->profil->alamat_ktp,
                    'biodata_extra' => $current->profil->biodata_extra,
                ]);
            }

            $oldBank = StudentBankAccount::where('pendaftar_id', $current->id)->first();
            if ($oldBank) {
                StudentBankAccount::create([
                    'pendaftar_id' => $newPendaftar->id,
                    'bank_name' => $oldBank->bank_name,
                    'account_number' => $oldBank->account_number,
                    'account_holder_name' => $oldBank->account_holder_name,
                    'passbook_file_path' => $oldBank->passbook_file_path,
                    'is_verified' => false,
                ]);
            }

            return $newPendaftar->load(['program', 'profil']);
        });

        $current->tokens()->delete();
        $result->tokens()->delete();
        $tokenMeta = $this->createTimedToken($result);

        return response()->json([
            'success' => true,
            'message' => "Akun Anda berhasil dialihkan ke program {$targetProgram->nama_program}. Silakan unggah dokumen persyaratan sebelum batas waktu.",
            'data' => [
                'token' => $tokenMeta['token'],
                'expires_at' => $tokenMeta['expires_at'],
                'idle_timeout_minutes' => $tokenMeta['idle_timeout_minutes'],
                'pendaftar' => $result,
                'program' => $targetProgram,
            ],
        ]);
    }

    /**
     * Login pendaftar dengan email dan kata sandi.
     */
    public function login(Request $request)
    {
        $validated = $request->validate([
            'email' => 'required|email:rfc',
            'password' => 'required|string',
        ]);

        $cleanEmail = strtolower(trim($validated['email']));

        $ipThrottleKey = 'login-ip|' . $request->ip();
        if (RateLimiter::tooManyAttempts($ipThrottleKey, 20)) {
            $seconds = RateLimiter::availableIn($ipThrottleKey);
            return response()->json([
                'success' => false,
                'message' => "Terlalu banyak percobaan dari perangkat ini. Silakan tunggu {$seconds} detik lagi.",
            ], 429);
        }

        $throttleKey = Str::transliterate($cleanEmail . '|' . $request->ip());

        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            $seconds = RateLimiter::availableIn($throttleKey);
            return response()->json([
                'success' => false,
                'message' => "Terlalu banyak percobaan masuk. Silakan tunggu {$seconds} detik lagi.",
            ], 429);
        }

        $candidates = Pendaftar::where('email', $cleanEmail)
            ->with(['program', 'pendaftaran', 'profil', 'penerimaBeasiswa'])
            ->orderByDesc('id')
            ->get();

        $matchedCandidates = $candidates->filter(fn ($candidate) => Hash::check($validated['password'], $candidate->password));

        $matchedPendaftar = $matchedCandidates->sortByDesc(function ($candidate) {
            $status = $candidate->pendaftaran?->status;
            $beasiswaStatus = $candidate->penerimaBeasiswa?->status_beasiswa;
            if (in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos']) && $beasiswaStatus !== 'Selesai') {
                return 3000000 + $candidate->id;
            }
            if ($status && $status !== 'Ditolak') {
                return 2000000 + $candidate->id;
            }
            return $candidate->id;
        })->first();

        if (!$matchedPendaftar) {
            Hash::check($validated['password'], '$2y$12$e0MYzXyjpJS7Pd0RVvHwHeFW9xT69L0w5v5B7Z8G/3N1eW7QxKp9.');
            RateLimiter::hit($throttleKey, 60);
            RateLimiter::hit($ipThrottleKey, 60);

            return response()->json([
                'success' => false,
                'message' => 'Email atau kata sandi yang Anda masukkan salah.',
            ], 401);
        }

        RateLimiter::clear($throttleKey);
        RateLimiter::clear($ipThrottleKey);

        $matchedPendaftar->tokens()->delete();
        $tokenMeta = $this->createTimedToken($matchedPendaftar);

        return response()->json([
            'success' => true,
            'message' => 'Login berhasil!',
            'data' => [
                'token' => $tokenMeta['token'],
                'expires_at' => $tokenMeta['expires_at'],
                'idle_timeout_minutes' => $tokenMeta['idle_timeout_minutes'],
                'pendaftar' => $matchedPendaftar,
                'program' => $matchedPendaftar->program,
            ],
        ]);
    }

    /**
     * Ambil data profil, status seleksi, SK, SP, & siklus program pendaftar yang sedang login.
     */
    public function me(Request $request)
    {
        /** @var Pendaftar $pendaftar */
        $pendaftar = $request->user();
        $pendaftar->load([
            'program.jenisDokumen',
            'program.tahapan',
            'profil',
            'pendaftaran.dokumen.jenisDokumen',
            'pendaftaran.dokumen.riwayat',
            'penerimaBeasiswa',
            'warningLetters',
        ]);

        $pendaftaran = $pendaftar->pendaftaran;
        $penerima = $pendaftar->penerimaBeasiswa;
        $status = $pendaftaran ? $pendaftaran->status : 'Belum Submit';

        $isLulus = in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos']);

        $skPath = $penerima?->file_sk ?: $pendaftaran?->file_sk;
        $hasSkFile = $this->skFileExists($skPath);

        $lifecycle = $this->computeLifecycle($pendaftar);
        $isProfileComplete = $this->isProfileComplete($pendaftar);
        $isIdentityLocked = $this->isIdentityLocked($pendaftar);

        $warningLetters = $pendaftar->warningLetters->map(fn ($wl) => [
            'id' => $wl->id,
            'sp_level' => $wl->sp_level,
            'letter_number' => $wl->letter_number,
            'alfa_count' => $wl->alfa_count,
            'attendance_rate' => $wl->attendance_rate,
            'issued_date' => $wl->issued_date?->format('Y-m-d'),
            'issued_date_label' => $wl->issued_date?->translatedFormat('d F Y'),
            'status' => $wl->status,
            'delivered_at' => $wl->delivered_at?->toIso8601String(),
            'delivered_by' => $wl->delivered_by,
            'delivery_method' => $wl->delivery_method,
            'notes' => $wl->notes,
        ])->values();

        return response()->json([
            'success' => true,
            'data' => [
                'pendaftar' => $pendaftar,
                'profil' => $pendaftar->profil,
                'program' => $pendaftar->program,
                'pendaftaran' => $pendaftaran,
                'penerima_beasiswa' => $penerima ? [
                    'id' => $penerima->id,
                    'status_beasiswa' => $penerima->status_beasiswa,
                    'durasi_semester' => $penerima->durasi_semester,
                    'nominal_per_semester' => $penerima->nominal_per_semester,
                    'total_bantuan' => $penerima->total_bantuan,
                    'no_sk' => $penerima->no_sk ?: $pendaftaran?->no_sk,
                    'tanggal_sk' => ($penerima->tanggal_sk ?: $pendaftaran?->tanggal_sk)?->translatedFormat('d F Y'),
                    'has_sk_file' => $hasSkFile,
                    'catatan' => $penerima->catatan,
                ] : ($isLulus ? [
                    'status_beasiswa' => 'Aktif',
                    'no_sk' => $pendaftaran?->no_sk,
                    'tanggal_sk' => $pendaftaran?->tanggal_sk?->translatedFormat('d F Y'),
                    'has_sk_file' => $hasSkFile,
                ] : null),
                'warning_letters' => $warningLetters,
                'program_lifecycle' => $lifecycle,
                'is_lulus' => $isLulus,
                'is_profile_complete' => $isProfileComplete,
                'is_identity_locked' => $isIdentityLocked,
                'status' => $status,
                'idle_timeout_minutes' => self::IDLE_TIMEOUT_MINUTES,
            ],
        ]);
    }

    /**
     * Perbarui data profil pendaftar (jika identitas akademik sudah terkunci, hanya No HP & Kata Sandi yang dapat diubah).
     */
    public function updateProfile(Request $request)
    {
        /** @var Pendaftar $pendaftar */
        $pendaftar = $request->user()->load(['profil', 'pendaftaran']);
        $locked = $this->isIdentityLocked($pendaftar);

        if ($locked) {
            $rules = [
                'no_hp' => ['required', 'string', 'max:15', 'regex:/^[0-9]{9,15}$/'],
            ];
        } else {
            $rules = [
                'nama' => 'required|string|max:255',
                'no_hp' => ['required', 'string', 'max:15', 'regex:/^[0-9]{9,15}$/'],
                'nim' => ['required', 'string', 'max:30', 'regex:/^[0-9]+$/'],
                'program_studi' => 'required|string|max:120',
                'jurusan' => 'required|string|max:120',
                'angkatan' => 'required|digits:4',
                'semester' => 'nullable|string|max:20',
            ];
        }

        if ($request->filled('password')) {
            $rules['password'] = 'required|string|min:8|confirmed';
        }

        $validated = $request->validate($rules, [
            'no_hp.regex' => 'Nomor HP / WhatsApp hanya boleh berisi angka (9–15 digit, diawali 08 atau 62).',
            'nim.regex' => 'NIM hanya boleh berisi angka.',
            'angkatan.digits' => 'Tahun Angkatan harus terdiri dari 4 digit angka.',
        ]);

        DB::transaction(function () use ($pendaftar, $validated, $locked) {
            if (!$locked && isset($validated['nama'])) {
                $pendaftar->nama = strip_tags(trim($validated['nama']));
            }
            $pendaftar->no_hp = trim($validated['no_hp']);

            if (!empty($validated['password'])) {
                $pendaftar->password = Hash::make($validated['password']);
                Pendaftar::where('email', $pendaftar->email)->update(['password' => $pendaftar->password]);
            }

            $pendaftar->save();

            if (!$locked) {
                $profileData = [];
                foreach (['nim', 'program_studi', 'jurusan', 'angkatan', 'semester'] as $field) {
                    if (array_key_exists($field, $validated)) {
                        $val = $validated[$field];
                        $profileData[$field] = $val !== null && $val !== '' ? strip_tags(trim((string) $val)) : null;
                    }
                }

                if (!empty($profileData)) {
                    ProfilPendaftar::updateOrCreate(
                        ['pendaftar_id' => $pendaftar->id],
                        $profileData
                    );
                }
            }
        });

        return response()->json([
            'success' => true,
            'message' => $locked
                ? 'Nomor HP / WhatsApp dan keamanan akun berhasil diperbarui. Identitas akademik tetap terkunci demi integritas data UPZ.'
                : 'Profil akun & identitas akademik berhasil disimpan dan dikunci.',
            'data' => $pendaftar->fresh('profil'),
        ]);
    }

    /**
     * Logout pendaftar.
     */
    public function logout(Request $request)
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json([
            'success' => true,
            'message' => 'Berhasil keluar dari sesi akun.',
        ]);
    }

    /**
     * Kirim tautan atur ulang kata sandi ke email pendaftar/penerima.
     */
    public function forgotPassword(Request $request)
    {
        $validated = $request->validate([
            'email' => 'required|email:rfc',
        ], [
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
        ]);

        $cleanEmail = strtolower(trim($validated['email']));
        $throttleKey = 'forgot-pw|' . $cleanEmail . '|' . $request->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, 3)) {
            $seconds = RateLimiter::availableIn($throttleKey);
            return response()->json([
                'success' => false,
                'message' => "Terlalu banyak permintaan atur ulang kata sandi. Silakan tunggu {$seconds} detik lagi.",
            ], 429);
        }

        RateLimiter::hit($throttleKey, 60);

        $pendaftar = Pendaftar::where('email', $cleanEmail)
            ->orderByDesc('id')
            ->first();

        if ($pendaftar) {
            $plainToken = Str::random(64);

            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $cleanEmail],
                [
                    'token' => Hash::make($plainToken),
                    'created_at' => now(),
                ]
            );

            $baseUrl = rtrim($request->getSchemeAndHttpHost() ?: config('app.url', 'http://localhost:8001'), '/');
            $resetUrl = $baseUrl . '/reset-password?token=' . urlencode($plainToken) . '&email=' . urlencode($cleanEmail);

            try {
                Mail::send('emails.reset-password', [
                    'nama' => $pendaftar->nama ?: 'Mahasiswa',
                    'resetUrl' => $resetUrl,
                ], function ($message) use ($cleanEmail, $pendaftar) {
                    $message->to($cleanEmail, $pendaftar->nama ?: null)
                        ->subject('Atur Ulang Kata Sandi - Portal UPZ Polbeng');
                });
            } catch (\Throwable $e) {
                Log::error('Gagal mengirim email reset password Portal: ' . $e->getMessage());
                return response()->json([
                    'success' => false,
                    'message' => 'Gagal mengirim email atur ulang kata sandi saat ini. Silakan coba beberapa saat lagi atau hubungi pengurus UPZ Polbeng.',
                ], 500);
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Jika email tersebut terdaftar di Portal UPZ Polbeng, tautan untuk mengatur ulang kata sandi telah dikirim ke kotak masuk email Anda. Tautan berlaku selama 30 menit.',
        ]);
    }

    /**
     * Atur ulang kata sandi menggunakan token yang dikirim melalui email.
     */
    public function resetPassword(Request $request)
    {
        $validated = $request->validate([
            'email' => 'required|email:rfc',
            'token' => 'required|string',
            'password' => 'required|string|min:8|confirmed',
        ], [
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
            'token.required' => 'Token atur ulang kata sandi tidak valid.',
            'password.required' => 'Kata sandi baru wajib diisi.',
            'password.min' => 'Kata sandi baru minimal harus terdiri dari 8 karakter.',
            'password.confirmed' => 'Konfirmasi kata sandi baru tidak cocok.',
        ]);

        $cleanEmail = strtolower(trim($validated['email']));
        $record = DB::table('password_reset_tokens')
            ->where('email', $cleanEmail)
            ->first();

        $isValidToken = $record
            && $record->created_at
            && Carbon::parse($record->created_at)->addMinutes(30)->isFuture()
            && Hash::check($validated['token'], $record->token);

        if (!$isValidToken) {
            return response()->json([
                'success' => false,
                'message' => 'Tautan atur ulang kata sandi tidak valid atau sudah kedaluwarsa. Silakan ajukan permintaan baru.',
            ], 422);
        }

        $accounts = Pendaftar::where('email', $cleanEmail)->get();
        if ($accounts->isEmpty()) {
            return response()->json([
                'success' => false,
                'message' => 'Akun dengan alamat email tersebut tidak ditemukan.',
            ], 404);
        }

        $newHashedPassword = Hash::make($validated['password']);

        DB::transaction(function () use ($accounts, $cleanEmail, $newHashedPassword) {
            foreach ($accounts as $account) {
                $account->password = $newHashedPassword;
                $account->save();
                $account->tokens()->delete();
            }

            DB::table('password_reset_tokens')
                ->where('email', $cleanEmail)
                ->delete();
        });

        return response()->json([
            'success' => true,
            'message' => 'Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru Anda.',
        ]);
    }
}
