<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\StudentAnnouncement;
use Illuminate\Http\Request;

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

    private function formatAnnouncement(StudentAnnouncement $item): array
    {
        $refDate = $item->published_at ?? $item->created_at;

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
}
