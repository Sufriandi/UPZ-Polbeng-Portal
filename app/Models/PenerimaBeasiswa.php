<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class PenerimaBeasiswa extends Model
{
    use SoftDeletes;

    protected $table = 'penerima_beasiswas';
    protected $guarded = [];

    protected $casts = [
        'tanggal_sk' => 'date',
        'durasi_semester' => 'integer',
        'nominal_per_semester' => 'integer',
        'total_bantuan' => 'integer',
    ];

    public function pendaftar(): BelongsTo
    {
        return $this->belongsTo(Pendaftar::class, 'pendaftar_id');
    }

    public function pendaftaran(): BelongsTo
    {
        return $this->belongsTo(Pendaftaran::class, 'pendaftaran_id');
    }

    public function program(): BelongsTo
    {
        return $this->belongsTo(ProgramPendaftaran::class, 'program_id');
    }
}
