<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class StudentAnnouncement extends Model
{
    use SoftDeletes;

    protected $table = 'student_announcements';

    protected $fillable = [
        'title',
        'slug',
        'content',
        'attachment_path',
        'attachment_name',
        'category',
        'target_audience',
        'program_id',
        'is_pinned',
        'is_active',
        'published_at',
        'expires_at',
    ];

    protected $casts = [
        'is_pinned' => 'boolean',
        'is_active' => 'boolean',
        'published_at' => 'datetime',
        'expires_at' => 'datetime',
    ];

    public function program(): BelongsTo
    {
        return $this->belongsTo(ProgramPendaftaran::class, 'program_id');
    }
}
