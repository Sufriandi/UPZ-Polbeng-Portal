import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ChevronRight, Megaphone, Paperclip, Pin, X } from 'lucide-react';

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

const getCategoryBadge = (category) => {
    switch (category) {
        case 'Penting':
            return 'bg-rose-100 text-rose-800 border-rose-200';
        case 'Jadwal':
            return 'bg-amber-100 text-amber-800 border-amber-200';
        case 'Penyaluran':
            return 'bg-emerald-100 text-emerald-800 border-emerald-200';
        default:
            return 'bg-blue-100 text-blue-800 border-blue-200';
    }
};

const isRecentAnnouncement = (item) => {
    if (typeof item?.is_recent === 'boolean') {
        return item.is_recent;
    }
    if (!item?.published_at) return true;
    const publishedTime = new Date(item.published_at).getTime();
    if (Number.isNaN(publishedTime)) return false;
    return Date.now() - publishedTime <= THREE_DAYS_MS;
};

const AnnouncementsCard = () => {
    const { pendaftar } = useAuth();
    const navigate = useNavigate();
    const [announcements, setAnnouncements] = useState([]);
    const [loading, setLoading] = useState(true);
    const [dismissedIds, setDismissedIds] = useState([]);

    const storageKey = useMemo(
        () => `upz_dismissed_announcements_${pendaftar?.id || 'guest'}`,
        [pendaftar?.id]
    );

    useEffect(() => {
        try {
            const raw = localStorage.getItem(storageKey);
            const parsed = raw ? JSON.parse(raw) : [];
            setDismissedIds(Array.isArray(parsed) ? parsed.map(Number) : []);
        } catch (err) {
            setDismissedIds([]);
        }
    }, [storageKey]);

    const fetchAnnouncements = async () => {
        try {
            const res = await api.get('/announcements');
            if (res.data.success) {
                setAnnouncements(res.data.data || []);
            }
        } catch (err) {
            // Silently ignore on network failure
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAnnouncements();

        const handleRefresh = () => fetchAnnouncements();
        window.addEventListener('upz:announcement_updated', handleRefresh);
        return () => window.removeEventListener('upz:announcement_updated', handleRefresh);
    }, []);

    const recentHighlight = useMemo(() => {
        const candidates = announcements.filter(
            (item) => isRecentAnnouncement(item) && !dismissedIds.includes(Number(item.id))
        );
        return candidates.length > 0 ? candidates[0] : null;
    }, [announcements, dismissedIds]);

    const handleDismiss = (e, id) => {
        e.stopPropagation();
        const numericId = Number(id);
        const next = Array.from(new Set([...dismissedIds, numericId]));
        setDismissedIds(next);
        try {
            localStorage.setItem(storageKey, JSON.stringify(next));
        } catch (err) {
            // Ignore storage quota errors
        }
    };

    if (loading || !recentHighlight) {
        return null;
    }

    return (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-[#1f5d40] shrink-0">
                        <Megaphone className="w-4 h-4" />
                    </div>
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        Pengumuman Terbaru
                    </h2>
                </div>

                <Link
                    to="/notifications?tab=announcements"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1f5d40] hover:text-[#164730] shrink-0 transition"
                >
                    <span>Lihat Semua</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                </Link>
            </div>

            <div
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/notifications/${recentHighlight.slug || ''}`)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/notifications/${recentHighlight.slug || ''}`);
                    }
                }}
                className="relative p-3 sm:p-3.5 pr-9 rounded-xl bg-slate-50/80 hover:bg-emerald-50/40 border border-slate-200/80 hover:border-emerald-200 transition cursor-pointer"
            >
                <button
                    type="button"
                    onClick={(e) => handleDismiss(e, recentHighlight.id)}
                    aria-label="Sembunyikan dari beranda"
                    title="Sembunyikan dari beranda"
                    className="absolute top-2.5 right-2.5 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
                >
                    <X className="w-3.5 h-3.5" />
                </button>

                <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getCategoryBadge(
                                recentHighlight.category
                            )}`}
                        >
                            {recentHighlight.category}
                        </span>
                        {recentHighlight.is_pinned && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700">
                                <Pin className="w-3 h-3" />
                                Disematkan
                            </span>
                        )}
                        {recentHighlight.published_label && (
                            <span className="text-[10px] text-slate-400">
                                • {recentHighlight.published_label}
                            </span>
                        )}
                        {recentHighlight.attachment_url && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-50 text-[#1f5d40] border border-emerald-200/80">
                                <Paperclip className="w-2.5 h-2.5" />
                                Lampiran
                            </span>
                        )}
                    </div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug line-clamp-1">
                        {recentHighlight.title}
                    </h3>
                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                        {recentHighlight.content}
                    </p>
                </div>
            </div>
        </div>
    );
};

export default AnnouncementsCard;
