import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import { AlertCircle, ArrowLeft, Calendar, Download, ExternalLink, FileText, Megaphone, Paperclip, Pin } from 'lucide-react';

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

const PengumumanDetail = () => {
    const { slug } = useParams();
    const navigate = useNavigate();
    const [announcement, setAnnouncement] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setNotFound(false);

        api.get(`/announcements/${encodeURIComponent(slug)}`)
            .then((res) => {
                if (!active) return;
                if (res.data.success && res.data.data) {
                    setAnnouncement(res.data.data);
                } else {
                    setNotFound(true);
                }
            })
            .catch(() => {
                if (!active) return;
                setNotFound(true);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [slug]);

    return (
        <div className="space-y-3.5 sm:space-y-5">
            {/* Navigasi Kembali Natural & Sejajar Kiri */}
            <div>
                <button
                    type="button"
                    onClick={() => navigate('/notifications')}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-600 hover:text-[#1f5d40] transition cursor-pointer"
                >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali ke Pusat Notifikasi</span>
                </button>
            </div>

            {loading ? (
                <div className="bg-white rounded-2xl p-5 sm:p-7 border border-slate-200/90 animate-pulse space-y-4">
                    <div className="flex gap-2">
                        <div className="h-5 w-20 bg-slate-200 rounded-full" />
                        <div className="h-5 w-36 bg-slate-100 rounded-full" />
                    </div>
                    <div className="h-7 w-4/5 bg-slate-200 rounded" />
                    <div className="space-y-2 pt-2">
                        <div className="h-4 w-full bg-slate-100 rounded" />
                        <div className="h-4 w-full bg-slate-100 rounded" />
                        <div className="h-4 w-2/3 bg-slate-100 rounded" />
                    </div>
                </div>
            ) : notFound || !announcement ? (
                <div className="bg-white rounded-2xl p-8 sm:p-10 border border-slate-200/90 text-center space-y-3 shadow-2xs">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                        <AlertCircle className="w-6 h-6" />
                    </div>
                    <h1 className="text-base font-extrabold text-slate-900">
                        Pengumuman Tidak Tersedia
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                        Pengumuman ini sudah tidak tersedia atau telah dihapus oleh pengurus UPZ Polbeng.
                    </p>
                    <div className="pt-2">
                        <Link
                            to="/notifications"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1f5d40] hover:bg-[#164730] text-white text-xs font-bold transition"
                        >
                            <span>Kembali ke Pusat Notifikasi</span>
                        </Link>
                    </div>
                </div>
            ) : (
                <article className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 sm:p-7 space-y-4">
                    {/* Meta Header */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#1f5d40] border border-emerald-200/80">
                                <Megaphone className="w-3 h-3" />
                                Pengumuman Resmi
                            </span>
                            <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${getCategoryBadge(
                                    announcement.category
                                )}`}
                            >
                                {announcement.category}
                            </span>
                            {announcement.is_pinned && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                                    <Pin className="w-3 h-3" />
                                    Disematkan
                                </span>
                            )}
                            {announcement.program_name && (
                                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                                    {announcement.program_name}
                                </span>
                            )}
                        </div>

                        {announcement.published_label && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                <span>{announcement.published_label}</span>
                            </span>
                        )}
                    </div>

                    {/* Judul Pengumuman */}
                    <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 leading-snug">
                        {announcement.title}
                    </h1>

                    {/* Isi Pengumuman */}
                    <div className="pt-4 border-t border-slate-100 text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-line">
                        {announcement.content}
                    </div>

                    {/* Lampiran Gambar / Berkas */}
                    {announcement.attachment_url && (
                        <div className="pt-4 border-t border-slate-100 space-y-3">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                                    <Paperclip className="w-4 h-4 text-[#1f5d40]" />
                                    <span>Lampiran Pengumuman</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <a
                                        href={announcement.attachment_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                                    >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                        <span>Buka</span>
                                    </a>
                                    <a
                                        href={`${announcement.attachment_url}?download=1`}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1f5d40] hover:bg-[#164730] text-white text-xs font-bold transition"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>Unduh Berkas</span>
                                    </a>
                                </div>
                            </div>

                            {announcement.attachment_is_image ? (
                                <a
                                    href={announcement.attachment_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                                >
                                    <img
                                        src={announcement.attachment_url}
                                        alt={announcement.attachment_name || announcement.title}
                                        className="w-full max-h-[460px] object-contain mx-auto"
                                    />
                                </a>
                            ) : (
                                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/80">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="p-2 rounded-lg bg-emerald-50 text-[#1f5d40] shrink-0">
                                            <FileText className="w-5 h-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                                                {announcement.attachment_name || 'Lampiran Dokumen'}
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                Dokumen lampiran pengumuman resmi UPZ Polbeng
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </article>
            )}
        </div>
    );
};

export default PengumumanDetail;
