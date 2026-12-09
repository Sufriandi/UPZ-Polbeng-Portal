<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\StudentAnnouncement;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class AnnouncementController extends Controller
{
    private function buildEligibleQuery($user)
    {
        $user->loadMissing(['pendaftaran', 'penerimaBeasiswa']);
        $status = $user->pendaftaran?->status;
        $isAwardee = in_array($status, ['Lulus/Diterima', 'Lulus', 'Lulus Final', 'Lolos'], true);
        $studentProgramId = $user->pendaftaran?->program_id ?? $user->program_id;
        $now = now();

        $allowedAudiences = ['semua_mahasiswa'];
        if ($isAwardee) {
            $allowedAudiences[] = 'penerima_aktif';
        } else {
            $allowedAudiences[] = 'calon_pendaftar';
        }

        return StudentAnnouncement::with('program:id,nama_program')
            ->where('is_active', true)
            ->where(function ($q) use ($now) {
                $q->whereNull('published_at')->orWhere('published_at', '<=', $now);
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>=', $now);
            })
            ->where(function ($q) use ($allowedAudiences, $studentProgramId) {
                $q->whereIn('target_audience', $allowedAudiences);
                if ($studentProgramId) {
                    $q->orWhere(function ($sub) use ($studentProgramId) {
                        $sub->where('target_audience', 'program_tertentu')
                            ->where('program_id', $studentProgramId);
                    });
                }
            });
    }

    private function resolveAttachmentFullPath(?string $relativePath): ?string
    {
        if (!$relativePath) {
            return null;
        }

        $clean = ltrim(str_replace('\\', '/', $relativePath), '/');
        if ($clean === '' || str_contains($clean, '..')) {
            return null;
        }

        if (Storage::disk('public')->exists($clean)) {
            return Storage::disk('public')->path($clean);
        }

        $backendPath = base_path('../backend/storage/app/public/' . $clean);
        return is_file($backendPath) ? $backendPath : null;
    }

    private function formatAnnouncement(StudentAnnouncement $item): array
    {
        $refDate = $item->published_at ?? $item->created_at;
        $fullAttachment = $this->resolveAttachmentFullPath($item->attachment_path);
        $cleanRel = $item->attachment_path ? ltrim(str_replace('\\', '/', (string) $item->attachment_path), '/') : null;
        $ext = $cleanRel ? strtolower(pathinfo($cleanRel, PATHINFO_EXTENSION)) : '';
        $isImage = in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true);

        return [
            'id' => $item->id,
            'slug' => $item->slug,
            'title' => $item->title,
            'content' => $item->content,
            'category' => $item->category,
            'is_pinned' => (bool) $item->is_pinned,
            'is_recent' => $refDate ? $refDate->greaterThanOrEqualTo(now()->subDays(3)) : false,
            'program_name' => $item->program?->nama_program,
            'published_at' => $refDate?->toISOString(),
            'published_label' => $refDate
                ? $refDate->locale('id')->translatedFormat('d M Y, H:i') . ' WIB'
                : null,
            'attachment_url' => ($fullAttachment && $cleanRel) ? '/storage/' . $cleanRel : null,
            'attachment_name' => $item->attachment_name ?: ($cleanRel ? basename($cleanRel) : null),
            'attachment_is_image' => $fullAttachment ? $isImage : false,
        ];
    }

    /**
     * Ambil daftar pengumuman aktif yang ditujukan kepada mahasiswa yang sedang login.
     */
    public function index(Request $request)
    {
        $announcements = $this->buildEligibleQuery($request->user())
            ->orderByDesc('is_pinned')
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->limit(30)
            ->get()
            ->map(fn ($item) => $this->formatAnnouncement($item));

        return response()->json([
            'success' => true,
            'data' => $announcements->values(),
        ]);
    }

    /**
     * Ambil detail satu pengumuman aktif berdasarkan slug unik (bukan ID numerik).
     */
    public function show(Request $request, string $slug)
    {
        $cleanSlug = trim($slug);
        if ($cleanSlug === '' || ctype_digit($cleanSlug)) {
            return response()->json([
                'success' => false,
                'message' => 'Pengumuman tidak ditemukan atau sudah dihapus.',
            ], 404);
        }

        $item = $this->buildEligibleQuery($request->user())
            ->where('slug', $cleanSlug)
            ->first();

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Pengumuman tidak ditemukan atau sudah dihapus.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $this->formatAnnouncement($item),
        ]);
    }

    /**
     * Sajikan lampiran gambar atau berkas pengumuman melalui URL /storage/pengumuman-portal/{filename}.
     */
    public function storageFile(Request $request, string $filename)
    {
        $safe = basename($filename);
        if ($safe !== $filename || !preg_match('/^[A-Za-z0-9._-]+$/', $safe)) {
            abort(404);
        }

        $relPath = 'pengumuman-portal/' . $safe;
        $fullPath = $this->resolveAttachmentFullPath($relPath);
        if (!$fullPath || !is_file($fullPath)) {
            abort(404, 'Lampiran tidak ditemukan.');
        }

        $announcement = StudentAnnouncement::where('attachment_path', $relPath)->first(['attachment_name']);
        $downloadName = $announcement?->attachment_name ?: $safe;

        if ($request->boolean('download')) {
            return response()->download($fullPath, $downloadName);
        }

        return response()->file($fullPath);
    }
}
