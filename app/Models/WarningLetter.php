<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WarningLetter extends Model
{
    protected $table = 'warning_letters';
    protected $guarded = [];

    protected $casts = [
        'issued_date' => 'date',
        'delivered_at' => 'datetime',
        'attendance_rate' => 'float',
        'alfa_count' => 'integer',
    ];

    public function pendaftar(): BelongsTo
    {
        return $this->belongsTo(Pendaftar::class, 'pendaftar_id');
    }

    public function program(): BelongsTo
    {
        return $this->belongsTo(ProgramPendaftaran::class, 'program_id');
    }

    public function primarySigner(): BelongsTo
    {
        return $this->belongsTo(BoardMember::class, 'primary_signer_id');
    }

    public function secondarySigner(): BelongsTo
    {
        return $this->belongsTo(BoardMember::class, 'secondary_signer_id');
    }
}
