<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProfilPendaftar extends Model
{
    protected $table = 'profil_pendaftars';

    protected $fillable = [
        'pendaftar_id',
        'nim',
        'program_studi',
        'jurusan',
        'angkatan',
        'semester',
        'jenis_kelamin',
        'tempat_lahir',
        'tanggal_lahir',
        'alamat_domisili',
        'alamat_ktp',
        'biodata_extra',
    ];

    protected $casts = [
        'biodata_extra' => 'array',
    ];

    public function pendaftar(): BelongsTo
    {
        return $this->belongsTo(Pendaftar::class, 'pendaftar_id');
    }
}
