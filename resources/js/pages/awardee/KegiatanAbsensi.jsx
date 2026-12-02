import React, { useState, useEffect } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import CameraCaptureModal from '../../components/attendance/CameraCaptureModal';
import QrScannerModal from '../../components/attendance/QrScannerModal';
import LeaveRequestModal from '../../components/attendance/LeaveRequestModal';
import {
    Calendar,
    MapPin,
    Clock,
    Camera,
    QrCode,
    RefreshCw,
    FileText,
    CheckCircle2,
    XCircle,
    AlertCircle,
    FileDown,
    History
} from 'lucide-react';

const formatMethodLabel = (method) => {
    const m = String(method || '').toLowerCase();
    if (m === 'manual') return 'Presensi Panitia';
    if (m === 'qr' || m === 'qr_code') return 'Scan QR';
    if (m === 'digital' || m === 'camera') return 'Absen Kamera';
    if (m === 'system') return 'Otomatis';
    return method || 'Presensi';
};

const formatDateTimeRange = (startIso, endIso) => {
    if (!startIso) return '-';
    const start = new Date(startIso);
    const datePart = start.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
    const startTime = start.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });
    const endTime = endIso
        ? new Date(endIso).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
          })
        : '';
    return endTime ? `${datePart} • ${startTime}–${endTime} WIB` : `${datePart} • ${startTime} WIB`;
};

const KegiatanAbsensi = () => {
    const { isLulus } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get('tab') === 'history' ? 'history' : 'agenda';

    const [activities, setActivities] = useState([]);
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [downloadingPdf, setDownloadingPdf] = useState(false);
    const [error, setError] = useState(null);

    // Modal Camera
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedActivity, setSelectedActivity] = useState(null);

    // Modal QR Scanner
    const [qrModalOpen, setQrModalOpen] = useState(false);
    const [selectedQrActivity, setSelectedQrActivity] = useState(null);

    // Modal Leave Request
    const [leaveRequestsMap, setLeaveRequestsMap] = useState({});
    const [leaveModalOpen, setLeaveModalOpen] = useState(false);
    const [selectedLeaveActivity, setSelectedLeaveActivity] = useState(null);

    if (!isLulus) {
        return <Navigate to="/selection-status" replace />;
    }

    const switchTab = (tab) => {
        if (tab === 'history') {
            setSearchParams({ tab: 'history' }, { replace: true });
        } else {
            setSearchParams({}, { replace: true });
        }
    };

    const loadActivities = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await api.get('/activities');
            if (res.data.success) {
                setActivities(res.data.data.activities || []);
                setSummary(res.data.data.summary || null);
            }

            try {
                const lrRes = await api.get('/leave-requests');
                if (lrRes.data.success) {
                    const map = {};
                    (lrRes.data.data || []).forEach((lr) => {
                        map[lr.activity_id] = lr;
                    });
                    setLeaveRequestsMap(map);
                }
            } catch (e) {
                // Ignore if unavailable
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Gagal memuat daftar kegiatan.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadActivities();

        const handleActivityUpdate = () => {
            loadActivities();
        };

        window.addEventListener('upz:activity_updated', handleActivityUpdate);
        return () => {
            window.removeEventListener('upz:activity_updated', handleActivityUpdate);
        };
    }, []);

    const handleDownloadPdf = async () => {
        setDownloadingPdf(true);
        try {
            const response = await api.get('/attendances/export-pdf', {
                responseType: 'blob',
            });
            const blob = new Blob([response.data], { type: 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `Rekap-Presensi-UPZ-${new Date().toISOString().slice(0, 10)}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            alert('Gagal mengunduh berkas PDF rekapitulasi. Pastikan koneksi stabil.');
        } finally {
            setDownloadingPdf(false);
        }
    };

    const openModal = (act) => {
        setSelectedActivity(act);
        setModalOpen(true);
    };

    const openQrModal = (act) => {
        setSelectedQrActivity(act);
        setQrModalOpen(true);
    };

    const openLeaveModal = (act) => {
        setSelectedLeaveActivity(act);
        setLeaveModalOpen(true);
    };

    const agendaActivities = activities.filter((act) => {
        const isEnded = act.is_ended || (act.end_time && new Date(act.end_time) <= new Date());
        return !isEnded || act.can_attend;
    });

    const historyActivities = activities.filter((act) => {
        const isEnded = act.is_ended || (act.end_time && new Date(act.end_time) <= new Date());
        return Boolean(act.attendance) || isEnded;
    });

    const renderAttendanceBadge = (status) => {
        if (status === 'Hadir') {
            return (
                <span className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Hadir
                </span>
            );
        }
        if (status === 'Hadir-Mencurigakan') {
            return (
                <span className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                    Di Luar Radius
                </span>
            );
        }
        if (status === 'Izin') {
            return (
                <span className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                    Izin
                </span>
            );
        }
        if (status === 'Sakit') {
            return (
                <span className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />
                    Sakit
                </span>
            );
        }
        return (
            <span className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                Alfa
            </span>
        );
    };

    const formatLeaveOpenLabel = (iso) => {
        if (!iso) return 'H-3 sebelum kegiatan';
        return new Date(iso).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    return (
        <div className="space-y-3.5 sm:space-y-4">
            {/* Compact Header Row */}
            <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                    <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
                        Kegiatan &amp; Presensi
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                        Agenda pembinaan, absensi, izin (H-3), &amp; riwayat
                    </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    {activeTab === 'history' && (
                        <button
                            type="button"
                            onClick={handleDownloadPdf}
                            disabled={downloadingPdf || historyActivities.length === 0}
                            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition flex items-center gap-1.5 text-xs font-bold cursor-pointer disabled:opacity-50 shadow-2xs"
                        >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>{downloadingPdf ? 'PDF...' : 'Unduh PDF'}</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={loadActivities}
                        className="w-9 h-9 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-xl transition flex items-center justify-center cursor-pointer"
                        title="Muat ulang data"
                        aria-label="Muat ulang data"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            {/* Ultra-Compact 1-Row Stats Strip */}
            {summary && (
                <div className="bg-white rounded-2xl border border-slate-200/90 p-2.5 sm:p-3.5 shadow-2xs grid grid-cols-5 divide-x divide-slate-100 text-center">
                    <div>
                        <div className="text-sm sm:text-lg font-black text-[#1f5d40]">{summary.attendance_percentage}%</div>
                        <div className="text-[10px] font-semibold text-slate-500">Hadir %</div>
                    </div>
                    <div>
                        <div className="text-sm sm:text-lg font-black text-emerald-600">{summary.total_hadir}</div>
                        <div className="text-[10px] font-semibold text-slate-500">Hadir</div>
                    </div>
                    <div>
                        <div className="text-sm sm:text-lg font-black text-blue-600">{summary.total_izin}</div>
                        <div className="text-[10px] font-semibold text-slate-500">Izin</div>
                    </div>
                    <div>
                        <div className="text-sm sm:text-lg font-black text-indigo-600">{summary.total_sakit}</div>
                        <div className="text-[10px] font-semibold text-slate-500">Sakit</div>
                    </div>
                    <div>
                        <div className="text-sm sm:text-lg font-black text-rose-600">{summary.total_alfa}</div>
                        <div className="text-[10px] font-semibold text-slate-500">Alfa</div>
                    </div>
                </div>
            )}

            {/* Segmented Tab Bar + List Card */}
            <div className="bg-white rounded-2xl shadow-2xs border border-slate-200/90 overflow-hidden p-3.5 sm:p-5 space-y-3.5">
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                    <button
                        type="button"
                        onClick={() => switchTab('agenda')}
                        className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                            activeTab === 'agenda'
                                ? 'bg-white text-[#1f5d40] shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>Agenda</span>
                        <span
                            className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                                activeTab === 'agenda' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                            }`}
                        >
                            {agendaActivities.length}
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={() => switchTab('history')}
                        className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                            activeTab === 'history'
                                ? 'bg-white text-[#1f5d40] shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <History className="w-3.5 h-3.5 shrink-0" />
                        <span>Riwayat</span>
                        <span
                            className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                                activeTab === 'history' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                            }`}
                        >
                            {historyActivities.length}
                        </span>
                    </button>
                </div>

                {error && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {loading ? (
                    <div className="p-8 text-center text-slate-400 text-xs">
                        <div className="w-7 h-7 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2.5"></div>
                        Memuat data kegiatan...
                    </div>
                ) : activeTab === 'agenda' ? (
                    agendaActivities.length === 0 ? (
                        <div className="text-center py-8 text-slate-500 text-xs border border-dashed border-slate-200 rounded-xl space-y-1.5 px-4">
                            <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
                            <p className="font-bold text-slate-700">Tidak Ada Agenda Aktif atau Mendatang</p>
                            <p className="text-[11px] text-slate-400">
                                Kegiatan yang sudah selesai dapat dilihat pada tab Riwayat.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {agendaActivities.map((act) => {
                                const lr = act.leave_request || leaveRequestsMap[act.id];
                                const att = act.attendance;
                                const isEnded = act.is_ended || (act.end_time && new Date(act.end_time) <= new Date());
                                const isUpcoming = act.start_time && new Date(act.start_time) > new Date();
                                const canAttend = act.can_attend;
                                const canRequestLeave = act.can_request_leave ?? false;
                                const isLeavePendingWindow = act.is_leave_window_pending ?? false;

                                return (
                                    <div
                                        key={act.id}
                                        className="p-3.5 sm:p-4 border border-slate-200/90 rounded-xl bg-slate-50/40 space-y-2.5 hover:border-slate-300 transition"
                                    >
                                        {/* Title & Badge */}
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0 space-y-1">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <h2 className="font-bold text-[13px] sm:text-sm text-slate-900 leading-snug">
                                                        {act.title}
                                                    </h2>
                                                    <span
                                                        className={`text-[10px] px-2 py-0.5 rounded-md font-bold shrink-0 ${
                                                            act.is_mandatory
                                                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                                                        }`}
                                                    >
                                                        {act.is_mandatory ? 'Wajib' : 'Opsional'}
                                                    </span>
                                                </div>
                                                {act.description && (
                                                    <p className="text-[11px] sm:text-xs text-slate-600 line-clamp-2 leading-relaxed">
                                                        {act.description}
                                                    </p>
                                                )}
                                            </div>
                                            {att && <div className="hidden sm:block">{renderAttendanceBadge(att.status)}</div>}
                                        </div>

                                        {/* Compact Date & Location */}
                                        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-1 sm:gap-4 text-[11px] sm:text-xs text-slate-500">
                                            <span className="flex items-center gap-1.5">
                                                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                {formatDateTimeRange(act.start_time, act.end_time)}
                                            </span>
                                            <span className="flex items-center gap-1.5">
                                                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                {act.location_name} (Area {act.radius_meters}m)
                                            </span>
                                        </div>

                                        {att?.note && (
                                            <div
                                                className={`p-2.5 rounded-lg border text-[11px] leading-relaxed ${
                                                    att.status === 'Alfa' || att.status === 'Hadir-Mencurigakan'
                                                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                                                        : 'bg-white border-slate-200 text-slate-700'
                                                }`}
                                            >
                                                <strong>Keterangan:</strong> {att.note}
                                            </div>
                                        )}

                                        {lr && lr.status === 'rejected' && (
                                            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-800 flex items-start gap-2">
                                                <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                                                <div>
                                                    <strong className="text-rose-900">Catatan Panitia:</strong>{' '}
                                                    {lr.rejection_note || 'Pengajuan izin belum memenuhi persyaratan.'}
                                                </div>
                                            </div>
                                        )}

                                        {/* Action Area */}
                                        <div className="pt-1 space-y-2">
                                            {att ? (
                                                <div className="sm:hidden">{renderAttendanceBadge(att.status)}</div>
                                            ) : lr && lr.status === 'pending' ? (
                                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                                                    Menunggu Verifikasi Izin
                                                </span>
                                            ) : lr && lr.status === 'approved' ? (
                                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                                                    Izin Disetujui
                                                </span>
                                            ) : (
                                                <div className="space-y-2">
                                                    {lr && lr.status === 'rejected' && (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                                            <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                                            {isEnded ? 'Alfa (Izin Ditolak)' : 'Izin Ditolak'}
                                                        </span>
                                                    )}

                                                    {canAttend ? (
                                                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => openModal(act)}
                                                                className="py-2.5 px-3 sm:px-4 bg-[#3B996D] hover:bg-[#2e7d58] text-white rounded-xl text-xs font-bold shadow-2xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                                                            >
                                                                <Camera className="w-4 h-4" />
                                                                <span>Absen Kamera</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => openQrModal(act)}
                                                                className="py-2.5 px-3 sm:px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-2xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                                                            >
                                                                <QrCode className="w-4 h-4 text-emerald-400" />
                                                                <span>Scan QR</span>
                                                            </button>
                                                            {!lr && canRequestLeave && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openLeaveModal(act)}
                                                                    className="col-span-2 sm:col-span-1 py-2 px-3.5 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                                                                >
                                                                    <FileText className="w-3.5 h-3.5 text-emerald-600" />
                                                                    <span>Ajukan Izin</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            {isUpcoming && (
                                                                <span className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-600">
                                                                    Presensi Belum Dibuka
                                                                </span>
                                                            )}
                                                            {!lr && canRequestLeave && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openLeaveModal(act)}
                                                                    className="py-2 px-3.5 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 rounded-xl text-xs font-bold transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                                                >
                                                                    <FileText className="w-3.5 h-3.5 text-emerald-600" />
                                                                    <span>Ajukan Izin</span>
                                                                </button>
                                                            )}
                                                            {!lr && isLeavePendingWindow && (
                                                                <span className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                                                    Izin dibuka {formatLeaveOpenLabel(act.leave_open_time)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )
                ) : historyActivities.length === 0 ? (
                    <div className="text-center py-8 text-slate-500 text-xs border border-dashed border-slate-200 rounded-xl space-y-1.5 px-4">
                        <History className="w-8 h-8 text-slate-300 mx-auto" />
                        <p className="font-bold text-slate-700">Belum Ada Riwayat Presensi</p>
                        <p className="text-[11px] text-slate-400">
                            Riwayat kehadiran Anda pada kegiatan UPZ Polbeng akan otomatis tercatat di sini.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {historyActivities.map((act) => {
                            const att = act.attendance;
                            const status = att?.status || 'Alfa';
                            return (
                                <div
                                    key={act.id}
                                    className="p-3.5 sm:p-4 border border-slate-200/90 rounded-xl bg-white space-y-2 hover:border-slate-300 transition"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0 space-y-1">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <h2 className="font-bold text-[13px] sm:text-sm text-slate-900 leading-snug">
                                                    {act.title}
                                                </h2>
                                                <span
                                                    className={`text-[10px] px-2 py-0.5 rounded-md font-bold shrink-0 ${
                                                        act.is_mandatory
                                                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                                                    }`}
                                                >
                                                    {act.is_mandatory ? 'Wajib' : 'Opsional'}
                                                </span>
                                            </div>
                                        </div>
                                        {renderAttendanceBadge(status)}
                                    </div>

                                    <div className="flex flex-col sm:flex-row sm:flex-wrap gap-1 sm:gap-4 text-[11px] sm:text-xs text-slate-500">
                                        <span className="flex items-center gap-1.5">
                                            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                            {formatDateTimeRange(act.start_time, act.end_time)}
                                        </span>
                                        <span className="flex items-center gap-1.5">
                                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                            {act.location_name}
                                            {att?.distance_meters !== null && att?.distance_meters !== undefined &&
                                                ` (~${Math.round(att.distance_meters)}m)`}
                                        </span>
                                    </div>

                                    {att && (
                                        <div className="text-[11px] text-slate-400">
                                            Tercatat:{' '}
                                            <strong className="text-slate-600">
                                                {new Date(att.server_timestamp || att.created_at).toLocaleString('id-ID', {
                                                    day: 'numeric',
                                                    month: 'short',
                                                    year: 'numeric',
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                })}{' '}
                                                WIB
                                            </strong>{' '}
                                            • {formatMethodLabel(att.method)}
                                        </div>
                                    )}

                                    {att?.note && (
                                        <div
                                            className={`px-2.5 py-2 rounded-lg border text-[11px] leading-relaxed ${
                                                status === 'Alfa' || status === 'Hadir-Mencurigakan'
                                                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                                                    : 'bg-slate-50 border-slate-200 text-slate-600'
                                            }`}
                                        >
                                            <strong>Catatan:</strong> {att.note}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Modal Kamera Presensi */}
            <CameraCaptureModal
                isOpen={modalOpen}
                activity={selectedActivity}
                onClose={() => setModalOpen(false)}
                onSuccess={loadActivities}
            />

            {/* Modal Scan QR */}
            <QrScannerModal
                isOpen={qrModalOpen}
                activity={selectedQrActivity}
                onClose={() => setQrModalOpen(false)}
                onSuccess={loadActivities}
            />

            {/* Modal Pengajuan Izin */}
            <LeaveRequestModal
                isOpen={leaveModalOpen}
                activity={selectedLeaveActivity}
                onClose={() => setLeaveModalOpen(false)}
                onSuccess={loadActivities}
            />
        </div>
    );
};

export default KegiatanAbsensi;
