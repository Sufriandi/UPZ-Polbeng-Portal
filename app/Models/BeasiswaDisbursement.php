<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BeasiswaDisbursement extends Model
{
    protected $table = 'beasiswa_disbursements';
    protected $guarded = [];

    protected $casts = [
        'semester_ke' => 'integer',
        'nominal' => 'integer',
        'tanggal_penyaluran' => 'date',
    ];

    public function program(): BelongsTo
    {
        return $this->belongsTo(ProgramPendaftaran::class, 'program_id');
    }
}
