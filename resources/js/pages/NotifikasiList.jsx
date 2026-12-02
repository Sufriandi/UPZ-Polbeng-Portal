import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import {
    Award,
    Bell,
    Calendar,
    CheckCheck,
    ChevronDown,
    ChevronRight,
    Clock,
    Info,
    Megaphone,
} from 'lucide-react';

const getNotificationIcon = (type) => {
    switch (type) {
        case 'activity_new':
            return <Calendar className="w-4 h-4 text-emerald-600" />;
        case 'attendance_reminder':
            return <Clock className="w-4 h-4 text-amber-600" />;
        case 'status_update':
            return <Award className="w-4 h-4 text-blue-600" />;
        case 'announcement':
            return <Megaphone className="w-4 h-4 text-emerald-600" />;
        default:
            return <Info className="w-4 h-4 text-slate-600" />;
    }
};

const getTypeLabel = (type) => {
    switch (type) {
        case 'announcement':
            return 'Pengumuman';
        case 'activity_new':
            return 'Kegiatan';
        case 'attendance_reminder':
            return 'Presensi';
        case 'status_update':
            return 'Status';
        default:
            return 'Informasi';
    }
};

const formatDateTime = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return (
        date.toLocaleString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }) + ' WIB'
    );
};

const NotifikasiList = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const initialTab = searchParams.get('tab');
    const [filter, setFilter] = useState(
        ['unread', 'announcements'].includes(initialTab) ? initialTab : 'all'
    );
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [markingAll, setMarkingAll] = useState(false);
    const [expandedId, setExpandedId] = useState(null);
    const navigate = useNavigate();

    useEffect(() => {
        const tabParam = searchParams.get('tab');
        if (['unread', 'announcements', 'all'].includes(tabParam)) {
            setFilter(tabParam);
        }
    }, [searchParams]);

    const fetchNotifications = async () => {
        try {
            const res = await api.get('/notifications?limit=100');
            if (res.data.success) {
                setNotifications(res.data.data?.notifications || []);
                setUnreadCount(res.data.data?.unread_count || 0);
            }
        } catch (err) {
            // Abaikan bila jaringan bermasalah
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchNotifications();
        const handleRefresh = () => fetchNotifications();
        window.addEventListener('upz:announcement_updated', handleRefresh);
        return () => window.removeEventListener('upz:announcement_updated', handleRefresh);
    }, []);

    const announcementCount = useMemo(
        () => notifications.filter((item) => item.type === 'announcement').length,
        [notifications]
    );

    const filteredNotifications = useMemo(() => {
        if (filter === 'unread') {
            return notifications.filter((item) => !item.is_read);
        }
        if (filter === 'announcements') {
            return notifications.filter((item) => item.type === 'announcement');
        }
        return notifications;
    }, [notifications, filter]);

    const handleChangeFilter = (nextFilter) => {
        setFilter(nextFilter);
        if (nextFilter === 'all') {
            setSearchParams({}, { replace: true });
        } else {
            setSearchParams({ tab: nextFilter }, { replace: true });
        }
    };

    const resolveTargetUrl = (item) => {
        if (!item?.action_url) return null;
        if (item.type === 'announcement' && item.action_url === '/dashboard') {
            return null;
        }
        return item.action_url;
    };

    const handleOpenNotification = async (item) => {
        if (!item.is_read) {
            try {
                await api.put(`/notifications/${item.id}/read`);
                setNotifications((prev) =>
                    prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
                );
                setUnreadCount((prev) => Math.max(0, prev - 1));
            } catch (err) {
                // Tetap lanjut membuka notifikasi
            }
        }

        const targetUrl = resolveTargetUrl(item);
        if (targetUrl) {
            navigate(targetUrl);
        } else {
            setExpandedId((prev) => (prev === item.id ? null : item.id));
        }
    };

    const handleMarkAllAsRead = async () => {
        setMarkingAll(true);
        try {
            await api.put('/notifications/read-all');
            setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
            setUnreadCount(0);
        } catch (err) {
            // Abaikan error
        } finally {
            setMarkingAll(false);
        }
    };

    return (
        <div className="space-y-3.5 sm:space-y-5">
            {/* Page Heading (Sesuai pola ArsipBerkas / Halaman Portal lainnya) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
                            Pusat Notifikasi
                        </h1>
                        {unreadCount > 0 && (
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200/80">
                                {unreadCount} Belum Dibaca
                            </span>
                        )}
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                        Pemberitahuan pengumuman resmi, jadwal kegiatan, presensi, dan penyaluran bantuan
                    </p>
                </div>

                {unreadCount > 0 && (
                    <button
                        type="button"
                        onClick={handleMarkAllAsRead}
                        disabled={markingAll}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1f5d40] hover:bg-[#164730] text-white text-xs font-bold transition cursor-pointer disabled:opacity-50 self-start sm:self-auto shrink-0"
                    >
                        <CheckCheck className="w-4 h-4" />
                        <span>Tandai Semua Dibaca</span>
                    </button>
                )}
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                <button
                    type="button"
                    onClick={() => handleChangeFilter('all')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap transition cursor-pointer ${
                        filter === 'all'
                            ? 'bg-[#1f5d40] text-white border-[#1f5d40] shadow-xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                >
                    Semua ({notifications.length})
                </button>
                <button
                    type="button"
                    onClick={() => handleChangeFilter('unread')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap transition cursor-pointer ${
                        filter === 'unread'
                            ? 'bg-[#1f5d40] text-white border-[#1f5d40] shadow-xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                >
                    Belum Dibaca ({unreadCount})
                </button>
                <button
                    type="button"
                    onClick={() => handleChangeFilter('announcements')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap transition cursor-pointer ${
                        filter === 'announcements'
                            ? 'bg-[#1f5d40] text-white border-[#1f5d40] shadow-xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                >
                    Pengumuman ({announcementCount})
                </button>
            </div>

            {/* Notification List */}
            {loading ? (
                <div className="space-y-2.5">
                    {[1, 2, 3].map((idx) => (
                        <div
                            key={idx}
                            className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 animate-pulse space-y-2"
                        >
                            <div className="h-4 w-1/3 bg-slate-200 rounded" />
                            <div className="h-4 w-full bg-slate-100 rounded" />
                        </div>
                    ))}
                </div>
            ) : filteredNotifications.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 sm:p-10 border border-slate-200/90 text-center space-y-2 shadow-2xs">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                        <Bell className="w-6 h-6" />
                    </div>
                    <h2 className="text-sm font-bold text-slate-800">
                        {filter === 'unread'
                            ? 'Semua Notifikasi Sudah Dibaca'
                            : filter === 'announcements'
                            ? 'Belum Ada Pengumuman'
                            : 'Belum Ada Notifikasi'}
                    </h2>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                        {filter === 'unread'
                            ? 'Tidak ada pemberitahuan yang belum dibaca saat ini.'
                            : 'Pemberitahuan pengumuman, jadwal kegiatan, dan penyaluran akan tampil di sini.'}
                    </p>
                </div>
            ) : (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs divide-y divide-slate-100 overflow-hidden">
                    {filteredNotifications.map((item) => {
                        const targetUrl = resolveTargetUrl(item);
                        const isExpanded = expandedId === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => handleOpenNotification(item)}
                                className={`w-full text-left p-4 sm:p-5 hover:bg-slate-50/90 transition flex items-start gap-3.5 cursor-pointer ${
                                    !item.is_read ? 'bg-emerald-50/40' : ''
                                }`}
                            >
                                <div className="p-2.5 rounded-xl bg-slate-100 shrink-0 mt-0.5">
                                    {getNotificationIcon(item.type)}
                                </div>
                                <div className="flex-1 min-w-0 space-y-1">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 shrink-0">
                                                {getTypeLabel(item.type)}
                                            </span>
                                            <h2
                                                className={`text-xs sm:text-sm leading-snug ${
                                                    !item.is_read
                                                        ? 'font-extrabold text-slate-900'
                                                        : 'font-bold text-slate-700'
                                                }`}
                                            >
                                                {item.title}
                                            </h2>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                                            {!item.is_read && (
                                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                            )}
                                            {targetUrl ? (
                                                <ChevronRight className="w-4 h-4 text-slate-400" />
                                            ) : (
                                                <ChevronDown
                                                    className={`w-4 h-4 text-slate-400 transition-transform ${
                                                        isExpanded ? 'rotate-180' : ''
                                                    }`}
                                                />
                                            )}
                                        </div>
                                    </div>

                                    <p
                                        className={`text-xs text-slate-600 leading-relaxed whitespace-pre-line ${
                                            !targetUrl && !isExpanded ? 'line-clamp-2' : ''
                                        }`}
                                    >
                                        {item.message}
                                    </p>

                                    <p className="text-[11px] text-slate-400">
                                        {formatDateTime(item.created_at)}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default NotifikasiList;
