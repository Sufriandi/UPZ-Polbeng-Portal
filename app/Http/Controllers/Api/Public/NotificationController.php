<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Notification;
use App\Models\StudentAnnouncement;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    /**
     * Ambil daftar notifikasi pendaftar yang sedang login.
     */
    public function index(Request $request)
    {
        $pendaftarId = $request->user()->id;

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

        $notifications = Notification::where('pendaftar_id', $pendaftarId)
            ->orderBy('created_at', 'desc')
            ->orderBy('id', 'desc')
            ->take($limit)
            ->get();

        $unreadCount = Notification::where('pendaftar_id', $pendaftarId)
            ->where('is_read', false)
            ->count();

        return response()->json([
            'success' => true,
            'data' => [
                'notifications' => $notifications,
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
        $pendaftarId = $request->user()->id;

        Notification::where('pendaftar_id', $pendaftarId)
            ->where('is_read', false)
            ->update([
                'is_read' => true,
                'read_at' => now(),
            ]);

        return response()->json([
            'success' => true,
            'message' => 'Semua notifikasi ditandai telah dibaca.',
        ]);
    }
}
