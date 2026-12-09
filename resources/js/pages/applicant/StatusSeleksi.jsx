import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import AnnouncementsCard from '../../components/AnnouncementsCard';
import {
    CheckCircle2,
    AlertTriangle,
    User,
    FileText,
    ArrowRight,
    Award,
    FileDown,
    XCircle,
    CalendarOff,
    Compass
} from 'lucide-react';

const downloadProtectedPdf = async (endpoint, fallbackFilename, setDownloading, setError) => {
    setDownloading(true);
    setError(null);
    try {
        const res = await api.get(endpoint, { responseType: 'blob' });
        const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', fallbackFilename);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
    } catch (err) {
        setError(err.response?.data?.message || 'Gagal mengunduh dokumen PDF.');
    } finally {
        setDownloading(false);
    }
};

const StatusSeleksi = () => {
    const { pendaftar, profil, program, pendaftaran, penerimaBeasiswa, programLifecycle, status, isLulus, isProfileComplete } = useAuth();
    const [downloadingSk, setDownloadingSk] = useState(false);
    const [downloadError, setDownloadError] = useState(null);

    if (!pendaftar) return null;

    const isDitolak = ['Ditolak', 'Tidak Lolos', 'Tidak Lulus', 'Gugur'].includes(status);
    const isLulusBerkas = status === 'Lulus Seleksi Berkas';
    const isRevisi = status === 'Revisi';
    const isSubmitted = Boolean(pendaftaran);
    const isDeadlineMissed = Boolean(!isSubmitted && programLifecycle?.is_deadline_missed);
    const hasSkFile = Boolean(penerimaBeasiswa?.has_sk_file);

    return (
        <div className="space-y-3.5 sm:space-y-5">
            <div>
                <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
                    Status Seleksi Beasiswa
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                    Pantau proses verifikasi berkas, jadwal pengumuman, dan penetapan hasil seleksi Anda.
                </p>
            </div>

            {downloadError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>{downloadError}</span>
                </div>
            )}

            {!isSubmitted && !isProfileComplete && !isDeadlineMissed && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <p className="font-bold">Langkah Awal Wajib: Lengkapi Identitas Akun &amp; Akademik</p>
                        <p className="text-xs mt-0.5">
                            Lengkapi NIM, Program Studi, Jurusan, Tahun Angkatan, dan No. HP sebelum mengunggah dokumen persyaratan.
                        </p>
                    </div>
                    <Link
                        to="/profile"
                        className="inline-flex items-center justify-center px-4 py-2 bg-[#1D6B48] hover:bg-[#155438] text-white text-xs font-bold rounded-lg transition flex-shrink-0"
                    >
                        Buka Profil Saya &rarr;
                    </Link>
                </div>
            )}

            <AnnouncementsCard />

            {/* Banner Hasil Seleksi / Status */}
            {isLulus ? (
                <div className="bg-gradient-to-r from-[#1D6B48] to-[#3B996D] text-white rounded-2xl p-5 sm:p-7 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-bold">
                                <Award className="w-4 h-4" />
                                Selamat! Lulus / Diterima
                            </span>
                            <h2 className="text-lg sm:text-2xl font-extrabold leading-tight">
                                Selamat, Anda Ditetapkan Sebagai Penerima Beasiswa!
                            </h2>
                            <p className="text-xs sm:text-sm text-emerald-50 max-w-2xl leading-relaxed">
                                {pendaftaran?.catatan_admin ||
                                    'Selamat, Anda dinyatakan lulus seleksi dan resmi ditetapkan sebagai penerima beasiswa UPZ Politeknik Negeri Bengkalis.'}
                            </p>
                            {penerimaBeasiswa?.no_sk && (
                                <p className="text-xs text-emerald-100 font-semibold">
                                    Nomor SK Penetapan: <span className="underline">{penerimaBeasiswa.no_sk}</span>
                                    {penerimaBeasiswa.tanggal_sk ? ` (${penerimaBeasiswa.tanggal_sk})` : ''}
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <Link
                            to="/monitoring"
                            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#1D6B48] hover:bg-emerald-50 font-bold text-xs sm:text-sm rounded-xl transition shadow-xs"
                        >
                            <span>Masuk Dashboard Penerima</span>
                            <ArrowRight className="w-4 h-4" />
                        </Link>
                        {hasSkFile && (
                            <button
                                type="button"
                                disabled={downloadingSk}
                                onClick={() =>
                                    downloadProtectedPdf(
                                        '/documents/sk',
                                        `SK_Penetapan_${profil?.nim || pendaftar.id}.pdf`,
                                        setDownloadingSk,
                                        setDownloadError
                                    )
                                }
                                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/30 font-bold text-xs sm:text-sm rounded-xl transition cursor-pointer disabled:opacity-60"
                            >
                                <FileDown className="w-4 h-4" />
                                <span>{downloadingSk ? 'Mengunduh...' : 'Unduh SK Penetapan (PDF)'}</span>
                            </button>
                        )}
                    </div>
                </div>
            ) : isDitolak ? (
                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 sm:p-6 space-y-3">
                    <div className="flex items-start gap-3">
                        <div className="p-2.5 bg-rose-100 text-rose-600 rounded-xl flex-shrink-0">
                            <XCircle className="w-6 h-6" />
                        </div>
                        <div className="space-y-1">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800">
                                Hasil Seleksi: Belum Lolos
                            </span>
                            <h2 className="text-base sm:text-lg font-extrabold text-rose-950">
                                Terima Kasih Atas Partisipasi Anda
                            </h2>
                            <p className="text-xs sm:text-sm text-rose-900/90 leading-relaxed">
                                {pendaftaran?.catatan_admin ||
                                    'Mohon maaf, Anda belum berhasil lolos pada tahapan seleksi program beasiswa ini. Tetap semangat dan Anda dapat mendaftar pada periode program berikutnya.'}
                            </p>
                        </div>
                    </div>
                    <div className="pt-1">
                        <Link
                            to="/"
                            className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold rounded-xl transition"
                        >
                            <Compass className="w-4 h-4" />
                            <span>Lihat Program Beasiswa Lainnya</span>
                        </Link>
                    </div>
                </div>
            ) : isDeadlineMissed ? (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 sm:p-6 space-y-3">
                    <div className="flex items-start gap-3">
                        <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl flex-shrink-0">
                            <CalendarOff className="w-6 h-6" />
                        </div>
                        <div className="space-y-1">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                                Batas Waktu Terlewat
                            </span>
                            <h2 className="text-base sm:text-lg font-extrabold text-amber-950">
                                Masa Pendaftaran & Unggah Berkas Telah Berakhir
                            </h2>
                            <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
                                Anda tercatat membuat akun pada program ini, namun belum mengunggah berkas persyaratan hingga batas waktu berakhir
                                {programLifecycle?.registration_deadline_label ? ` (${programLifecycle.registration_deadline_label})` : ''}.
                                Anda dapat memilih program beasiswa lain yang masih dibuka.
                            </p>
                        </div>
                    </div>
                    <div className="pt-1">
                        <Link
                            to="/"
                            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold rounded-xl transition"
                        >
                            <Compass className="w-4 h-4" />
                            <span>Cari Program Beasiswa yang Dibuka</span>
                        </Link>
                    </div>
                </div>
            ) : (
                <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
                        <span className="text-sm font-extrabold text-gray-900">
                            Status Saat Ini:{' '}
                            <span className={isRevisi ? 'text-rose-600' : 'text-[#1D6B48]'}>
                                {isSubmitted
                                    ? isLulusBerkas
                                        ? 'Lulus Seleksi Berkas (Tahap Wawancara)'
                                        : isRevisi
                                        ? 'Perlu Revisi'
                                        : status
                                    : 'Belum Mengunggah Berkas'}
                            </span>
                        </span>
                        {programLifecycle?.registration_deadline_label && !isSubmitted && (
                            <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg">
                                Batas Unggah: {programLifecycle.registration_deadline_label}
                            </span>
                        )}
                        {isLulusBerkas && programLifecycle?.announcement_label && (
                            <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                Pengumuman: {programLifecycle.announcement_label}
                            </span>
                        )}
                    </div>

                    {isRevisi && pendaftaran?.catatan_admin && (
                        <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                            <strong>Catatan Panitia (Perlu Revisi):</strong> {pendaftaran.catatan_admin}
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-4 text-xs">
                        <div className={`p-3 sm:p-4 rounded-xl border ${isSubmitted ? 'bg-green-50/70 border-green-200' : 'bg-gray-50 border-gray-200'}`}>
                            <p className="font-bold text-gray-800 flex items-center gap-1.5">
                                {isSubmitted ? <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" /> : <span className="w-4 h-4 rounded-full bg-gray-300 text-white text-[10px] flex items-center justify-center flex-shrink-0">1</span>}
                                Unggah Dokumen
                            </p>
                            <p className="text-[11px] sm:text-xs text-gray-500 mt-1">
                                {isSubmitted ? 'Berkas persyaratan telah masuk ke panitia UPZ.' : 'Segera lengkapi dokumen wajib sebelum periode tutup.'}
                            </p>
                        </div>

                        <div className={`p-3 sm:p-4 rounded-xl border ${isLulusBerkas ? 'bg-green-50/70 border-green-200' : 'bg-gray-50 border-gray-200'}`}>
                            <p className="font-bold text-gray-800 flex items-center gap-1.5">
                                {isLulusBerkas ? <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" /> : <span className="w-4 h-4 rounded-full bg-gray-300 text-white text-[10px] flex items-center justify-center flex-shrink-0">2</span>}
                                Verifikasi & Wawancara
                            </p>
                            <p className="text-[11px] sm:text-xs text-gray-500 mt-1">
                                {isLulusBerkas
                                    ? 'Berkas valid! Menunggu / menjalani tahap wawancara dan penetapan.'
                                    : isRevisi
                                    ? 'Terdapat dokumen yang perlu diperbaiki.'
                                    : 'Pemeriksaan kelengkapan administrasi oleh panitia.'}
                            </p>
                        </div>

                        <div className="p-3 sm:p-4 rounded-xl border bg-gray-50 border-gray-200">
                            <p className="font-bold text-gray-800 flex items-center gap-1.5">
                                <span className="w-4 h-4 rounded-full bg-gray-300 text-white text-[10px] flex items-center justify-center flex-shrink-0">3</span>
                                Pengumuman Hasil Seleksi
                            </p>
                            <p className="text-[11px] sm:text-xs text-gray-500 mt-1">
                                Pengumuman status hasil seleksi secara serentak sesuai jadwal yang ditetapkan.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* Profil Ringkas */}
            <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6">
                <div className="flex items-center justify-between gap-2 pb-3 sm:pb-4 border-b border-gray-100">
                    <div className="flex items-center gap-2 sm:gap-2.5">
                        <User className="w-4 h-4 sm:w-5 sm:h-5 text-[#3B996D]" />
                        <h3 className="font-bold text-gray-900 text-sm sm:text-base">Informasi Pendaftar</h3>
                    </div>
                    <Link to="/profile" className="text-xs font-bold text-[#3B996D] hover:underline">
                        Ubah Profil &rarr;
                    </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 pt-3.5 sm:pt-4">
                    <div>
                        <p className="text-[10px] sm:text-[11px] font-bold text-gray-400 uppercase tracking-wider">Nama Lengkap</p>
                        <p className="font-bold text-gray-900 mt-0.5 text-xs sm:text-sm">{pendaftar.nama}</p>
                    </div>
                    <div>
                        <p className="text-[10px] sm:text-[11px] font-bold text-gray-400 uppercase tracking-wider">NIM</p>
                        <p className="font-bold text-gray-900 mt-0.5 text-xs sm:text-sm">{profil?.nim || '-'}</p>
                    </div>
                    <div>
                        <p className="text-[10px] sm:text-[11px] font-bold text-gray-400 uppercase tracking-wider">Program Studi</p>
                        <p className="font-bold text-gray-900 mt-0.5 text-xs sm:text-sm">{profil?.program_studi || '-'}</p>
                    </div>
                    <div>
                        <p className="text-[10px] sm:text-[11px] font-bold text-gray-400 uppercase tracking-wider">Nomor HP / WhatsApp</p>
                        <p className="font-bold text-gray-900 mt-0.5 text-xs sm:text-sm">{pendaftar.no_hp || '-'}</p>
                    </div>
                    <div className="sm:col-span-2">
                        <p className="text-[10px] sm:text-[11px] font-bold text-gray-400 uppercase tracking-wider">Alamat Email</p>
                        <p className="font-bold text-gray-900 mt-0.5 text-xs sm:text-sm break-all">{pendaftar.email}</p>
                    </div>
                </div>
            </div>

            {/* Ringkasan Dokumen */}
            <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6">
                <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-gray-100">
                    <div className="flex items-center gap-2 sm:gap-2.5">
                        <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-[#3B996D]" />
                        <h3 className="font-bold text-gray-900 text-sm sm:text-base">Kelengkapan Dokumen</h3>
                    </div>
                    <Link
                        to={isLulus ? '/document-archive' : '/documents'}
                        className="text-xs font-bold text-[#3B996D] hover:text-[#2e7d58] flex items-center gap-1 cursor-pointer"
                    >
                        {isLulus ? 'Buka Arsip & SK' : 'Kelola Berkas'} <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                </div>
                {program && program.jenis_dokumen && program.jenis_dokumen.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3 pt-3.5 sm:pt-4">
                        {program.jenis_dokumen.map((dok) => {
                            const uploadedDok = pendaftaran?.dokumen?.find((d) => d.jenis_dokumen_id === dok.id);
                            return (
                                <div key={dok.id} className="p-2.5 sm:p-3 rounded-lg bg-gray-50 border border-gray-100 flex items-center justify-between gap-2">
                                    <span className="text-[11px] sm:text-xs font-semibold text-gray-700 truncate">
                                        {dok.nama_dokumen} {dok.wajib && <span className="text-red-500">*</span>}
                                    </span>
                                    {uploadedDok ? (
                                        uploadedDok.status_dokumen === 'Perlu Revisi' ? (
                                            <span className="text-[10px] sm:text-[11px] font-bold text-rose-600 flex items-center gap-1 flex-shrink-0">
                                                <AlertTriangle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                                Perlu Revisi
                                            </span>
                                        ) : (
                                            <span className="text-[10px] sm:text-[11px] font-bold text-green-600 flex items-center gap-1 flex-shrink-0">
                                                <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                                {uploadedDok.status_dokumen === 'Sesuai' ? 'Sesuai' : 'Terunggah'}
                                            </span>
                                        )
                                    ) : (
                                        <span className="text-[10px] sm:text-[11px] font-medium text-amber-600 flex-shrink-0">Belum</span>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <p className="text-xs sm:text-sm text-gray-400 pt-4 text-center">Tidak ada dokumen persyaratan khusus.</p>
                )}
            </div>
        </div>
    );
};

export default StatusSeleksi;
