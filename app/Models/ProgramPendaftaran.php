<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class ProgramPendaftaran extends Model
{
    use SoftDeletes;

    protected $table = 'program_pendaftarans';
    protected $guarded = [];

    protected $casts = [
        'konfigurasi_biodata' => 'array',
        'is_archived' => 'boolean',
        'is_purna' => 'boolean',
        'registration_closed_at' => 'datetime',
    ];

    public function scopeAktifKatalog($query)
    {
        return $query->where('status_publikasi', 'published')
            ->where(function ($q) {
                $q->where('is_archived', false)->orWhereNull('is_archived');
            });
    }

    public function jenisDokumen(): HasMany
    {
        return $this->hasMany(JenisDokumen::class, 'program_id');
    }

    public function tahapan(): HasMany
    {
        return $this->hasMany(TahapanProgram::class, 'program_id');
    }

    public function pendaftars(): HasMany
    {
        return $this->hasMany(Pendaftar::class, 'program_id');
    }

    public function pendaftarans(): HasMany
    {
        return $this->hasMany(Pendaftaran::class, 'program_id');
    }

    public function activities(): HasMany
    {
        return $this->hasMany(Activity::class, 'program_id');
    }

    public function getTahapPendaftaranAttribute(): ?TahapanProgram
    {
        return $this->tahapan()
            ->where('nama_tahap', 'like', '%Pendaftaran%')
            ->orderBy('urutan', 'asc')
            ->first();
    }

    public function isRegistrationOpen(): bool
    {
        if ($this->is_purna || $this->is_archived || ($this->status_publikasi !== 'published')) {
            return false;
        }

        if ($this->registration_closed_at !== null && $this->registration_closed_at->isPast()) {
            return false;
        }

        $tahap = $this->tahap_pendaftaran;
        if (!$tahap || !$tahap->tanggal_mulai || !$tahap->tanggal_selesai) {
            return true;
        }

        $today = \Carbon\Carbon::now('Asia/Jakarta')->format('Y-m-d');
        return $today >= $tahap->tanggal_mulai->format('Y-m-d') && $today <= $tahap->tanggal_selesai->format('Y-m-d');
    }

    public function isDeadlinePassed(): bool
    {
        if ($this->registration_closed_at !== null && $this->registration_closed_at->isPast()) {
            return true;
        }

        $tahap = $this->tahap_pendaftaran;
        if (!$tahap || !$tahap->tanggal_selesai) {
            return false;
        }

        $today = \Carbon\Carbon::now('Asia/Jakarta')->format('Y-m-d');
        return $today > $tahap->tanggal_selesai->format('Y-m-d');
    }

    public function isPurnaProgram(): bool
    {
        return (bool) $this->is_purna;
    }

    public function getTahapWawancaraAttribute(): ?TahapanProgram
    {
        if ($this->relationLoaded('tahapan')) {
            return $this->tahapan
                ->filter(fn ($t) => str_contains(strtolower((string) $t->nama_tahap), 'wawancara'))
                ->sortBy('urutan')
                ->first();
        }

        return $this->tahapan()
            ->where('nama_tahap', 'like', '%Wawancara%')
            ->orderBy('urutan', 'asc')
            ->first();
    }

    public function getTahapPengumumanAttribute(): ?TahapanProgram
    {
        if ($this->relationLoaded('tahapan')) {
            return $this->tahapan
                ->filter(function ($t) {
                    $name = strtolower((string) $t->nama_tahap);
                    return str_contains($name, 'pengumuman') || str_contains($name, 'hasil');
                })
                ->sortBy('urutan')
                ->first();
        }

        return $this->tahapan()
            ->where(function ($q) {
                $q->where('nama_tahap', 'like', '%Pengumuman%')
                  ->orWhere('nama_tahap', 'like', '%Hasil%');
            })
            ->first();
    }

    public function getScreeningReleaseDateTime(): ?\Carbon\Carbon
    {
        $tahap = $this->tahap_wawancara;
        if (!$tahap || !$tahap->tanggal_mulai) {
            return null;
        }

        return \Carbon\Carbon::createFromFormat('Y-m-d', $tahap->tanggal_mulai->format('Y-m-d'), 'Asia/Jakarta')
            ->subDay()
            ->startOfDay();
    }

    public function getAnnouncementDateTime(): ?\Carbon\Carbon
    {
        $tahap = $this->tahap_pengumuman;
        if (!$tahap || !$tahap->tanggal_mulai) {
            return null;
        }

        $rawTime = trim((string) ($tahap->waktu_pengumuman ?? '09:00'));
        if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $rawTime)) {
            $rawTime = '09:00';
        }

        return \Carbon\Carbon::createFromFormat(
            'Y-m-d H:i',
            $tahap->tanggal_mulai->format('Y-m-d') . ' ' . $rawTime,
            'Asia/Jakarta'
        );
    }

    public function isMasaPengumuman(): bool
    {
        $announcementAt = $this->getAnnouncementDateTime();
        if (!$announcementAt) {
            return true;
        }

        return \Carbon\Carbon::now('Asia/Jakarta')->greaterThanOrEqualTo($announcementAt);
    }

    /**
     * Sanitize HTML content to prevent XSS attacks while preserving formatting.
     */
    public static function cleanHtml(?string $html): string
    {
        if (empty($html)) {
            return '';
        }

        $allowedTags = ['p', 'br', 'b', 'strong', 'i', 'em', 'u', 'ul', 'ol', 'li', 'a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span', 'div'];
        $clean = strip_tags($html, $allowedTags);

        // Remove dangerous on* event attributes
        $clean = preg_replace('/\s*on\w+\s*=\s*(["\'][^"\']*["\']|[^\s>]+)/i', '', $clean);

        // Remove javascript: pseudo-protocol
        $clean = preg_replace('/href\s*=\s*["\']\s*javascript:[^"\']*["\']/i', 'href="#"', $clean);

        return $clean;
    }

    public function getCleanDeskripsiAttribute(): string
    {
        return self::cleanHtml($this->deskripsi);
    }

    public function getCleanKetentuanUmumAttribute(): string
    {
        return self::cleanHtml($this->ketentuan_umum);
    }
}
