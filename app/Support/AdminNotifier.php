<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class AdminNotifier
{
    /**
     * Kirim notifikasi ke panel Admin UPZ (tabel admin_notifications) untuk role target tertentu.
     *
     * @param  array<int, string>  $roles
     */
    public static function sendToRoles(
        array $roles,
        string $title,
        string $body,
        string $status = 'info',
        ?string $actionUrl = null,
        string $actionLabel = 'Tinjau'
    ): void {
        try {
            if (!\Illuminate\Support\Facades\Schema::hasTable('admin_notifications')) {
                return;
            }

            $userIds = DB::table('model_has_roles')
                ->join('roles', 'roles.id', '=', 'model_has_roles.role_id')
                ->where('model_has_roles.model_type', 'App\\Models\\User')
                ->whereIn('roles.name', $roles)
                ->pluck('model_has_roles.model_id')
                ->unique()
                ->values();

            if ($userIds->isEmpty()) {
                $userIds = DB::table('model_has_roles')
                    ->join('roles', 'roles.id', '=', 'model_has_roles.role_id')
                    ->where('model_has_roles.model_type', 'App\\Models\\User')
                    ->where('roles.name', 'Super Admin')
                    ->pluck('model_has_roles.model_id')
                    ->unique()
                    ->values();
            }

            if ($userIds->isEmpty()) {
                return;
            }

            $iconColor = match ($status) {
                'success' => 'success',
                'warning' => 'warning',
                'danger' => 'danger',
                default => 'info',
            };

            $actions = [];
            if ($actionUrl) {
                $actions[] = [
                    'name' => 'open',
                    'color' => null,
                    'event' => null,
                    'eventData' => [],
                    'dispatchDirection' => false,
                    'dispatchToComponent' => null,
                    'extraAttributes' => [],
                    'icon' => null,
                    'iconPosition' => 'before',
                    'iconSize' => null,
                    'isOutlined' => false,
                    'isDisabled' => false,
                    'label' => $actionLabel,
                    'shouldClose' => false,
                    'shouldMarkAsRead' => true,
                    'shouldMarkAsUnread' => false,
                    'shouldOpenUrlInNewTab' => false,
                    'size' => 'sm',
                    'tooltip' => null,
                    'url' => $actionUrl,
                    'view' => 'filament-actions::link-action',
                ];
            }

            $payload = json_encode([
                'actions' => $actions,
                'body' => $body,
                'color' => null,
                'duration' => 'persistent',
                'icon' => 'heroicon-o-bell-alert',
                'iconColor' => $iconColor,
                'status' => $iconColor,
                'title' => $title,
                'view' => 'filament-notifications::notification',
                'viewData' => [],
                'format' => 'filament',
            ], JSON_UNESCAPED_UNICODE);

            $now = now();
            $rows = [];
            foreach ($userIds as $userId) {
                $rows[] = [
                    'id' => (string) Str::uuid(),
                    'type' => 'Filament\\Notifications\\DatabaseNotification',
                    'notifiable_type' => 'App\\Models\\User',
                    'notifiable_id' => $userId,
                    'data' => $payload,
                    'read_at' => null,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }

            DB::table('admin_notifications')->insert($rows);
        } catch (\Throwable $e) {
            Log::warning('Portal AdminNotifier gagal mengirim notifikasi: ' . $e->getMessage());
        }
    }
}
