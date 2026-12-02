<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Pendaftaran extends Model
{
    use SoftDeletes;

    protected $table = 'pendaftarans';
    protected $guarded = [];

    protected $casts = [
        'submitted_at' => 'datetime',
        'tanggal_sk' => 'date',
    ];

    public function pendaftar(): BelongsTo
    {
        return $this->belongsTo(Pendaftar::class, 'pendaftar_id');
    }

    public function program(): BelongsTo
    {
        return $this->belongsTo(ProgramPendaftaran::class, 'program_id');
    }

    public function dokumen(): HasMany
    {
        return $this->hasMany(DokumenPendaftaran::class, 'pendaftaran_id');
    }

    protected static function booted(): void
    {
        static::saved(function (Pendaftaran $pendaftaran) {
            if ($pendaftaran->wasChanged('status')) {
                self::dispatchStatusNotification($pendaftaran);
            }
        });
    }

    public static function dispatchStatusNotification(Pendaftaran $pendaftaran): void
    {
        $status = $pendaftaran->status;
        $title = null;
        $message = null;
        $actionUrl = '/selection-status';

        // 1. Notifikasi Darurat: Perlu Revisi Dokumen (Langsung dikirim seketika)
        if (in_array($status, ['Perlu Revisi', 'Revisi'])) {
            $title = 'Perlu Revisi Dokumen Persyaratan';
            $catatan = $pendaftaran->catatan_admin ? " Catatan admin: {$pendaftaran->catatan_admin}" : "";
            $message = "Terdapat dokumen pendaftaran yang memerlukan perbaikan.{$catatan} Silakan unggah perbaikan berkas Anda melalui portal.";
            $actionUrl = '/documents';
        } 
        // 2. Notifikasi Hasil Akhir: Langsung dikirim saat keputusan kelulusan ditetapkan
        elseif (in_array($status, ['Lulus', 'Lulus/Diterima', 'Lulus Final', 'Lolos'])) {
            $title = 'Selamat! Anda Ditetapkan Sebagai Penerima Beasiswa';
            $catatan = $pendaftaran->catatan_admin ? " Catatan: {$pendaftaran->catatan_admin}" : "";
            $message = "Selamat, Anda resmi dinyatakan LULUS/DITERIMA sebagai penerima beasiswa UPZ Polbeng.{$catatan} Akses dashboard monitoring untuk melihat agenda dan presensi.";
            $actionUrl = '/monitoring';
        } 
        elseif (in_array($status, ['Ditolak', 'Tidak Lolos', 'Tidak Lulus', 'Gugur'])) {
            $title = 'Pembaruan Hasil Seleksi Beasiswa';
            $catatan = $pendaftaran->catatan_admin ? " Alasan / Catatan: {$pendaftaran->catatan_admin}" : "";
            $message = "Mohon maaf, Anda belum berhasil pada tahapan seleksi beasiswa kali ini.{$catatan} Terima kasih banyak atas partisipasi Anda.";
            $actionUrl = '/selection-status';
        }
        // Catatan: Status perantara seperti 'Lulus Seleksi Berkas' TIDAK dikirim ke notifikasi portal mahasiswa

        if ($title && $message && $pendaftaran->pendaftar_id) {
            $existingNotif = Notification::where('pendaftar_id', $pendaftaran->pendaftar_id)
                ->where('title', $title)
                ->where('created_at', '>=', now()->subMinutes(5))
                ->exists();

            if (!$existingNotif) {
                Notification::create([
                    'pendaftar_id' => $pendaftaran->pendaftar_id,
                    'title' => $title,
                    'message' => $message,
                    'type' => 'status_update',
                    'action_url' => $actionUrl,
                    'is_read' => false,
                    'read_at' => null,
                ]);
            }
        }
    }
}
