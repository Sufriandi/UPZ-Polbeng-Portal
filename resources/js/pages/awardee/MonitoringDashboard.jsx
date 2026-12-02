import React, { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import CameraCaptureModal from '../../components/attendance/CameraCaptureModal';
import QrScannerModal from '../../components/attendance/QrScannerModal';
import AnnouncementsCard from '../../components/AnnouncementsCard';
import {
    Sparkles,
    Calendar,
    Clock,
    MapPin,
    Camera,
    QrCode,
    ChevronRight,
    CheckCircle2,
    ShieldCheck,
    FileDown,
    AlertTriangle,
    Compass,
    X
} from 'lucide-react';

const MonitoringDashboard = () => {
    const { pendaftar, profil, program, penerimaBeasiswa, warningLetters, programLifecycle, isLulus } = useAuth();

    const [activities, setActivities] = useState([]);
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [downloadingId, setDownloadingId] = useState(null);

    // Camera Modal
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedActivity, setSelectedActivity] = useState(null);

    const [dismissedSpIds, setDismissedSpIds] = useState([]);

    // Modal QR
    const [qrModalOpen, setQrModalOpen] = useState(false);
    const [selectedQrActivity, setSelectedQrActivity] = useState(null);

    const spStorageKey = pendaftar?.id ? `upz_dismissed_sp_ids_${pendaftar.id}` : null;

    useEffect(() => {
        if (!spStorageKey) return;
        try {
            const raw = localStorage.getItem(spStorageKey);
            const parsed = raw ? JSON.parse(raw) : [];
            setDismissedSpIds(Array.isArray(parsed) ? parsed : []);
        } catch (e) {
            setDismissedSpIds([]);
        }
    }, [spStorageKey]);

    const handleDismissAllSp = (idsToDismiss) => {
        const merged = Array.from(new Set([...dismissedSpIds, ...idsToDismiss]));
        setDismissedSpIds(merged);
        if (spStorageKey) {
            try {
                localStorage.setItem(spStorageKey, JSON.stringify(merged));
            } catch (e) {
                // Ignore storage quota issues
            }
        }
    };

    const visibleWarningLetters = (Array.isArray(warningLetters) ? warningLetters : []).filter((wl) => {
        if (dismissedSpIds.includes(wl.id)) {
            return false;
        }
        const level = String(wl.sp_level || '').toUpperCase().trim();
        if (level !== 'SP 3') {
            const issuedRaw = wl.issued_date || wl.created_at;
            if (issuedRaw) {
                const issuedMs = Date.parse(issuedRaw);
                if (!Number.isNaN(issuedMs)) {
                    const ageDays = (Date.now() - issuedMs) / (1000 * 60 * 60 * 24);
                    if (ageDays > 7) {
                        return false;
                    }
                }
            }
        }
        return true;
    });

    // Route Guard: If not awardee, redirect to applicant status
    if (!isLulus) {
        return <Navigate to="/selection-status" replace />;
    }

    const triggerPdfDownload = async (endpoint, filename, key) => {
        setDownloadingId(key);
        try {
            const res = await api.get(endpoint, { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            alert(err.response?.data?.message || 'Gagal mengunduh dokumen PDF.');
        } finally {
            setDownloadingId(null);
        }
    };

    const loadData = async () => {
        setLoading(true);
        try {
            const res = await api.get('/activities');
            if (res.data.success) {
                setActivities(res.data.data.activities || []);
                setSummary(res.data.data.summary || null);
            }
        } catch (err) {
            // Silently handle background load errors on dashboard
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();

        const handleRealtimeUpdate = () => {
            loadData();
        };

        window.addEventListener('upz:activity_updated', handleRealtimeUpdate);
        return () => {
            window.removeEventListener('upz:activity_updated', handleRealtimeUpdate);
        };
    }, []);

    const openModal = (act) => {
        setSelectedActivity(act);
        setModalOpen(true);
    };

    const openQrModal = (act) => {
        setSelectedQrActivity(act);
        setQrModalOpen(true);
    };

    if (!pendaftar) return null;

    const openActivity = activities.find((a) => a.can_attend);
    const upcomingActivity = activities.find((a) => !a.attendance && new Date(a.start_time) > new Date());
    const attendancePct = Number(summary?.attendance_percentage ?? 0);
    const isAttendanceSafe = attendancePct >= 80;

    return (
        <div className="space-y-3.5 sm:space-y-5">
            {/* 1. Compact Welcome Hero Card */}
            <div className="bg-gradient-to-br from-[#1f5d40] to-[#3B996D] rounded-2xl p-4 sm:p-6 text-white shadow-xs relative overflow-hidden">
                <div className="relative z-10 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">
                            <Sparkles className="w-3 h-3" />
                            {penerimaBeasiswa?.status_beasiswa === 'Selesai'
                                ? 'Alumni Beasiswa'
                                : penerimaBeasiswa?.status_beasiswa === 'Ditangguhkan'
                                ? 'Kontrak Ditangguhkan'
                                : 'Penerima Aktif'}
                        </span>
                        {penerimaBeasiswa?.no_sk && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-black/20 text-[10px] font-semibold text-emerald-50 truncate max-w-[210px] sm:max-w-none">
                                SK: {penerimaBeasiswa.no_sk}
                            </span>
                        )}
                    </div>

                    <div>
                        <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight leading-snug">
                            Halo, {pendaftar.nama}
                        </h1>
                        <p className="text-xs sm:text-sm text-emerald-100 mt-0.5 leading-snug">
                            {program?.nama_program || 'Beasiswa UPZ Polbeng'}
                            {profil?.nim ? ` • NIM ${profil.nim}` : ''}
                            {profil?.program_studi ? ` • ${profil.program_studi}` : ''}
                        </p>
                    </div>

                    {(penerimaBeasiswa?.has_sk_file || programLifecycle?.is_purna || penerimaBeasiswa?.status_beasiswa === 'Selesai') && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            {penerimaBeasiswa?.has_sk_file && (
                                <button
                                    type="button"
                                    disabled={downloadingId === 'sk'}
                                    onClick={() =>
                                        triggerPdfDownload('/documents/sk', `SK_Penetapan_${profil?.nim || pendaftar.id}.pdf`, 'sk')
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-[#1f5d40] hover:bg-emerald-50 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-60 shadow-2xs"
                                >
                                    <FileDown className="w-3.5 h-3.5" />
                                    <span>{downloadingId === 'sk' ? 'Mengunduh...' : 'Unduh SK (PDF)'}</span>
                                </button>
                            )}
                            {(programLifecycle?.is_purna || penerimaBeasiswa?.status_beasiswa === 'Selesai') && (
                                <Link
                                    to="/"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white border border-white/30 rounded-xl text-xs font-bold transition"
                                >
                                    <Compass className="w-3.5 h-3.5" />
                                    <span>Lihat Program Baru</span>
                                </Link>
                            )}
                        </div>
                    )}
                </div>
                <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/5 rounded-full pointer-events-none" />
            </div>

            {/* 2. Priority Activity Action Card */}
            {openActivity ? (
                <div className="bg-emerald-950 text-white rounded-2xl p-4 sm:p-5 shadow-sm border border-emerald-800/80 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-500/20 border border-emerald-400/30 rounded-full text-[10px] font-bold text-emerald-300">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                                PRESENSI DIBUKA
                            </div>
                            <h2 className="text-sm sm:text-base font-extrabold leading-snug">
                                {openActivity.title}
                            </h2>
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-emerald-100/80">
                                <span className="flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                    {new Date(openActivity.start_time).toLocaleTimeString('id-ID', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    })}{' '}
                                    -{' '}
                                    {new Date(openActivity.end_time).toLocaleTimeString('id-ID', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    })}{' '}
                                    WIB
                                </span>
                                <span className="flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                    {openActivity.location_name}
                                </span>
                            </div>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                        <button
                            type="button"
                            onClick={() => openModal(openActivity)}
                            className="py-2.5 px-3 bg-white text-emerald-950 hover:bg-emerald-50 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                            <Camera className="w-4 h-4 text-emerald-700" />
                            <span>Absen Kamera</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => openQrModal(openActivity)}
                            className="py-2.5 px-3 bg-emerald-600 text-white hover:bg-emerald-500 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                            <QrCode className="w-4 h-4" />
                            <span>Scan QR</span>
                        </button>
                    </div>
                </div>
            ) : upcomingActivity ? (
                <Link
                    to="/attendance"
                    className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs flex items-center justify-between gap-3 hover:border-emerald-300 transition"
                >
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                            <Calendar className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wide">
                                    Agenda Terdekat
                                </span>
                                {upcomingActivity.is_mandatory && (
                                    <span className="text-[9px] px-1.5 py-0.2 bg-rose-100 text-rose-700 rounded font-bold">
                                        Wajib
                                    </span>
                                )}
                            </div>
                            <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {upcomingActivity.title}
                            </h2>
                            <p className="text-[11px] text-slate-500 truncate">
                                {new Date(upcomingActivity.start_time).toLocaleDateString('id-ID', {
                                    day: 'numeric',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                })}{' '}
                                • {upcomingActivity.location_name}
                            </p>
                        </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                </Link>
            ) : !loading ? (
                <Link
                    to="/attendance"
                    className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/90 flex items-center justify-between gap-3 hover:border-slate-300 transition"
                >
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-slate-800">
                                Tidak ada kegiatan aktif hari ini
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                                Ketuk untuk melihat jadwal &amp; riwayat presensi
                            </p>
                        </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </Link>
            ) : null}

            {/* 3. Compact Dismissable SP Alert (When Active) */}
            {visibleWarningLetters.length > 0 && (
                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 sm:p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                            <div className="p-1.5 bg-rose-100 text-rose-700 rounded-lg shrink-0 mt-0.5">
                                <AlertTriangle className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-xs sm:text-sm font-extrabold text-rose-950">
                                    Surat Peringatan (SP) Diterima
                                </h2>
                                <p className="text-[11px] text-rose-800 leading-snug mt-0.5">
                                    Segera tingkatkan kehadiran Anda atau hubungi pembina UPZ. Arsip tersimpan di{' '}
                                    <Link to="/document-archive" className="underline font-bold">
                                        Arsip Berkas
                                    </Link>.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => handleDismissAllSp(visibleWarningLetters.map((w) => w.id))}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-[11px] font-bold transition cursor-pointer shrink-0"
                            title="Tutup pemberitahuan SP"
                        >
                            <X className="w-3.5 h-3.5" />
                            <span>Tutup</span>
                        </button>
                    </div>

                    <div className="space-y-2">
                        {visibleWarningLetters.map((wl) => (
                            <div
                                key={wl.id}
                                className="bg-white border border-rose-200/80 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                            >
                                <div className="space-y-0.5 min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800">
                                            {wl.sp_level}
                                        </span>
                                        <span className="text-xs font-bold text-slate-900 truncate">
                                            No. {wl.letter_number || '-'}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500">
                                        {wl.issued_date_label ? `${wl.issued_date_label} • ` : ''}
                                        Alfa <strong>{wl.alfa_count}x</strong> • Kehadiran <strong>{wl.attendance_rate}%</strong>
                                    </p>
                                    {wl.notes && (
                                        <p className="text-[11px] text-slate-500 italic line-clamp-2">
                                            Catatan: {wl.notes}
                                        </p>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    disabled={downloadingId === `sp-${wl.id}`}
                                    onClick={() =>
                                        triggerPdfDownload(
                                            `/warning-letters/${wl.id}/download`,
                                            `Surat_Peringatan_${wl.sp_level}_${profil?.nim || pendaftar.id}.pdf`,
                                            `sp-${wl.id}`
                                        )
                                    }
                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition cursor-pointer shrink-0 disabled:opacity-60"
                                >
                                    <FileDown className="w-3.5 h-3.5" />
                                    <span>{downloadingId === `sp-${wl.id}` ? 'Mengunduh...' : 'Unduh SP (PDF)'}</span>
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* 4. Official Announcements Card */}
            <AnnouncementsCard />

            {/* 5. Unified 4-in-1 Attendance Summary Card */}
            {summary && (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <div>
                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide block">
                                Ringkasan Kehadiran
                            </span>
                            <div className="flex items-baseline gap-2 mt-0.5">
                                <span className="text-2xl sm:text-3xl font-black text-slate-900">
                                    {attendancePct}%
                                </span>
                                <span className="text-[11px] text-slate-400 font-medium">
                                    dari {summary.total_mandatory} wajib • {summary.total_optional} opsional
                                </span>
                            </div>
                        </div>
                        <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                                isAttendanceSafe
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                        >
                            {isAttendanceSafe ? 'Aman' : 'Perlu Ditingkatkan'}
                        </span>
                    </div>

                    {/* Sleek Progress Bar */}
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                            className={`h-full rounded-full transition-all duration-500 ${
                                isAttendanceSafe ? 'bg-[#3B996D]' : 'bg-amber-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, attendancePct))}%` }}
                        />
                    </div>

                    {/* Clean 4-column Strip */}
                    <div className="grid grid-cols-4 divide-x divide-slate-100 pt-2 border-t border-slate-100 text-center">
                        <div>
                            <div className="text-base sm:text-lg font-black text-emerald-600">{summary.total_hadir}</div>
                            <div className="text-[10px] font-semibold text-slate-500">Hadir</div>
                        </div>
                        <div>
                            <div className="text-base sm:text-lg font-black text-blue-600">{summary.total_izin}</div>
                            <div className="text-[10px] font-semibold text-slate-500">Izin</div>
                        </div>
                        <div>
                            <div className="text-base sm:text-lg font-black text-indigo-600">{summary.total_sakit ?? 0}</div>
                            <div className="text-[10px] font-semibold text-slate-500">Sakit</div>
                        </div>
                        <div>
                            <div className="text-base sm:text-lg font-black text-rose-600">{summary.total_alfa}</div>
                            <div className="text-[10px] font-semibold text-slate-500">Alfa</div>
                        </div>
                    </div>
                </div>
            )}

            {/* 5. Compact Plain-Language Presensi Guide */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs">
                <h2 className="font-bold text-slate-900 text-xs sm:text-sm mb-3 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#3B996D]" />
                    <span>Panduan Singkat Presensi</span>
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-xs shrink-0">
                            1
                        </span>
                        <div className="min-w-0">
                            <h3 className="font-bold text-xs text-slate-800">Berada di Lokasi Kegiatan</h3>
                            <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                                Aktifkan izin lokasi (GPS) pada perangkat dan lakukan presensi saat berada di area kegiatan.
                            </p>
                        </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-xs shrink-0">
                            2
                        </span>
                        <div className="min-w-0">
                            <h3 className="font-bold text-xs text-slate-800">Foto Langsung dari Kamera</h3>
                            <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                                Ambil foto wajah secara langsung melalui kamera saat absensi. Foto dari galeri tidak diterima.
                            </p>
                        </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-xs shrink-0">
                            3
                        </span>
                        <div className="min-w-0">
                            <h3 className="font-bold text-xs text-slate-800">Tercatat Otomatis oleh Sistem</h3>
                            <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                                Waktu kehadiran tercatat otomatis sesuai sistem UPZ saat Anda mengirim presensi atau memindai QR.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal Kamera Presensi */}
            <CameraCaptureModal
                isOpen={modalOpen}
                activity={selectedActivity}
                onClose={() => setModalOpen(false)}
                onSuccess={loadData}
            />

            {/* Modal Scan QR */}
            <QrScannerModal
                isOpen={qrModalOpen}
                activity={selectedQrActivity}
                onClose={() => setQrModalOpen(false)}
                onSuccess={loadData}
            />
        </div>
    );
};

export default MonitoringDashboard;
