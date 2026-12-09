<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Notification;
use App\Models\Pendaftar;
use App\Models\StudentAnnouncement;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class NotificationController extends Controller
{
    private function resolveScheduleFlags(Pendaftar $pendaftar): array
    {
        $pendaftar->loadMissing(['program.tahapan', 'pendaftaran']);

        $now = Carbon::now('Asia/Jakarta');
        $program = $pendaftar->program;
        $pendaftaran = $pendaftar->pendaftaran;

        $screeningReleaseAt = $program?->getScreeningReleaseDateTime();
        $isScreeningReleased = !$screeningReleaseAt || $now->greaterThanOrEqualTo($screeningReleaseAt);

        $announcementAt = $program?->getAnnouncementDateTime();
        $isAnnouncementReached = !$announcementAt || $now->greaterThanOrEqualTo($announcementAt);

        $hasInterviewScores = $pendaftaran
            ? DB::table('penilaians')->where('pendaftaran_id', $pendaftaran->id)->exists()
            : false;
        $adminNoteLower = strtolower((string) $pendaftaran?->catatan_admin);

        $isFinalStageRejection = (bool) (
            $pendaftaran?->decided_at !== null
            || $pendaftaran?->decided_by !== null
            || !empty($pendaftaran?->catatan_wawancara)
            || $hasInterviewScores
            || str_contains($adminNoteLower, 'wawancara')
            || str_contains($adminNoteLower, 'pleno')
        );

        return [
            'is_screening_released' => $isScreeningReleased,
            'is_announcement_reached' => $isAnnouncementReached,
            'is_final_stage_rejection' => $isFinalStageRejection,
        ];
    }

    private function isNotificationVisible(
        Notification $notif,
        bool $isScreeningReleased,
        bool $isAnnouncementReached,
        bool $isFinalStageRejection
    ): bool {
        $title = strtolower((string) $notif->title);
        $msg = strtolower((string) $notif->message);
        $actionUrl = (string) ($notif->action_url ?? '');

        if ($notif->type !== 'status_update') {
            if (!$isAnnouncementReached && ($actionUrl === '/monitoring' || str_contains($title, 'ditetapkan sebagai penerima'))) {
                return false;
            }
            return true;
        }

        if (str_contains($title, 'revisi') || str_contains($msg, 'revisi')) {
            return true;
        }

        if (
            str_contains($title, 'selamat')
            || str_contains($title, 'penerima beasiswa')
            || str_contains($msg, 'lulus/diterima')
            || str_contains($msg, 'dinyatakan lulus')
            || $actionUrl === '/monitoring'
        ) {
            return $isAnnouncementReached;
        }

        if (
            str_contains($title, 'hasil seleksi')
            || str_contains($msg, 'belum berhasil')
            || str_contains($msg, 'tidak lolos')
            || str_contains($msg, 'ditolak')
        ) {
            if ($isFinalStageRejection || str_contains($msg, 'wawancara') || str_contains($msg, 'pleno')) {
                return $isAnnouncementReached;
            }
            return $isScreeningReleased;
        }

        return true;
    }

    /**
     * Ambil daftar notifikasi pendaftar yang sedang login.
     */
    public function index(Request $request)
    {
        /** @var Pendaftar $pendaftar */
        $pendaftar = $request->user();
        $pendaftarId = $pendaftar->id;
        $flags = $this->resolveScheduleFlags($pendaftar);

        // Sinkronisasi defensif: bersihkan notifikasi pengumuman yang sudah dihapus di admin
        $announcementNotifs = Notification::where('pendaftar_id', $pendaftarId)
            ->where('type', 'announcement')
            ->get(['id', 'title', 'action_url']);

        if ($announcementNotifs->isNotEmpty()) {
            $activeAnnouncements = StudentAnnouncement::where('is_active', true)
                ->get(['id', 'slug', 'category', 'title']);

            $activeSlugs = $activeAnnouncements->pluck('slug')->filter()->flip()->all();
            $activeIdToSlug = [];
            $activeTitleToSlug = [];
            foreach ($activeAnnouncements as $ann) {
                if (!empty($ann->slug)) {
                    $activeIdToSlug[(int) $ann->id] = $ann->slug;
                    $activeTitleToSlug["[{$ann->category}] {$ann->title}"] = $ann->slug;
                }
            }

            $orphanIds = [];
            foreach ($announcementNotifs as $notif) {
                $url = (string) ($notif->action_url ?? '');
                if (preg_match('#^/notifications/([a-z0-9\-]+)$#', $url, $matches)) {
                    if (!isset($activeSlugs[$matches[1]])) {
                        $orphanIds[] = $notif->id;
                    }
                } elseif (preg_match('#^/announcements/(\d+)$#', $url, $matches)) {
                    $annId = (int) $matches[1];
                    if (isset($activeIdToSlug[$annId])) {
                        Notification::where('id', $notif->id)->update([
                            'action_url' => '/notifications/' . $activeIdToSlug[$annId],
                        ]);
                    } else {
                        $orphanIds[] = $notif->id;
                    }
                } else {
                    if (isset($activeTitleToSlug[$notif->title])) {
                        Notification::where('id', $notif->id)->update([
                            'action_url' => '/notifications/' . $activeTitleToSlug[$notif->title],
                        ]);
                    } else {
                        $orphanIds[] = $notif->id;
                    }
                }
            }

            if (!empty($orphanIds)) {
                Notification::whereIn('id', $orphanIds)->delete();
            }
        }

        $limit = max(1, min(100, (int) $request->integer('limit', 30)));

        $allNotifications = Notification::where('pendaftar_id', $pendaftarId)
            ->orderBy('created_at', 'desc')
            ->orderBy('id', 'desc')
            ->get();

        $visibleNotifications = $allNotifications
            ->filter(fn (Notification $notif) => $this->isNotificationVisible(
                $notif,
                $flags['is_screening_released'],
                $flags['is_announcement_reached'],
                $flags['is_final_stage_rejection']
            ))
            ->values();

        $unreadCount = $visibleNotifications
            ->where('is_read', false)
            ->count();

        return response()->json([
            'success' => true,
            'data' => [
                'notifications' => $visibleNotifications->take($limit)->values(),
                'unread_count' => $unreadCount,
            ],
        ]);
    }

    /**
     * Tandai satu notifikasi telah dibaca.
     */
    public function markAsRead(Request $request, $id)
    {
        $pendaftarId = $request->user()->id;

        $notification = Notification::where('pendaftar_id', $pendaftarId)
            ->where('id', $id)
            ->firstOrFail();

        $notification->update([
            'is_read' => true,
            'read_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Notifikasi ditandai telah dibaca.',
        ]);
    }

    /**
     * Tandai seluruh notifikasi telah dibaca.
     */
    public function markAllAsRead(Request $request)
    {
        /** @var Pendaftar $pendaftar */
        $pendaftar = $request->user();
        $pendaftarId = $pendaftar->id;
        $flags = $this->resolveScheduleFlags($pendaftar);

        $visibleUnreadIds = Notification::where('pendaftar_id', $pendaftarId)
            ->where('is_read', false)
            ->get()
            ->filter(fn (Notification $notif) => $this->isNotificationVisible(
                $notif,
                $flags['is_screening_released'],
                $flags['is_announcement_reached'],
                $flags['is_final_stage_rejection']
            ))
            ->pluck('id')
            ->all();

        if (!empty($visibleUnreadIds)) {
            Notification::whereIn('id', $visibleUnreadIds)->update([
                'is_read' => true,
                'read_at' => now(),
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Semua notifikasi ditandai telah dibaca.',
        ]);
    }
}
