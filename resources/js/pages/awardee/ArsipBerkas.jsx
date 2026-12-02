import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { Award, FileCheck, FileText, Eye, FileDown, AlertTriangle } from 'lucide-react';

const ArsipBerkas = () => {
    const { pendaftar, profil, program, pendaftaran, penerimaBeasiswa, warningLetters, isLulus } = useAuth();
    const [downloadingKey, setDownloadingKey] = useState(null);

    if (!isLulus) {
        return <Navigate to="/selection-status" replace />;
    }

    if (!pendaftar) return null;

    const triggerPdfDownload = async (endpoint, filename, key) => {
        setDownloadingKey(key);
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
            alert(err.response?.data?.message || 'Gagal mengunduh berkas PDF.');
        } finally {
            setDownloadingKey(null);
        }
    };

    return (
        <div className="space-y-3.5 sm:space-y-5">
            <div>
                <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
                    Arsip Berkas &amp; SK
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                    Surat Keputusan penetapan, Surat Peringatan, dan berkas seleksi
                </p>
            </div>

            {/* Card Status Penerima & SK Penetapan */}
            <div className="bg-white shadow-2xs border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-2 bg-emerald-50 text-[#3B996D] rounded-xl shrink-0">
                            <Award className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight truncate">
                                SK Penetapan Beasiswa
                            </h2>
                            <p className="text-[11px] text-slate-500 truncate">
                                Dokumen penetapan resmi UPZ Polbeng
                            </p>
                        </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        {penerimaBeasiswa?.status_beasiswa || 'Aktif'}
                    </span>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Nomor SK</p>
                        <p className="mt-0.5 font-bold text-slate-900 break-words">
                            {penerimaBeasiswa?.no_sk || 'Belum diterbitkan'}
                        </p>
                    </div>
                    <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tanggal SK</p>
                        <p className="mt-0.5 font-bold text-slate-900">
                            {penerimaBeasiswa?.tanggal_sk || '-'}
                        </p>
                    </div>
                    <div className="col-span-2 lg:col-span-1">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Program Beasiswa</p>
                        <p className="mt-0.5 font-bold text-slate-900 leading-snug">
                            {program?.nama_program || '-'}
                        </p>
                    </div>
                </div>

                {penerimaBeasiswa?.has_sk_file && (
                    <button
                        type="button"
                        disabled={downloadingKey === 'sk'}
                        onClick={() =>
                            triggerPdfDownload('/documents/sk', `SK_Penetapan_${profil?.nim || pendaftar.id}.pdf`, 'sk')
                        }
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#1f5d40] hover:bg-[#164730] text-white text-xs font-bold rounded-xl transition cursor-pointer disabled:opacity-60"
                    >
                        <FileDown className="w-4 h-4" />
                        <span>{downloadingKey === 'sk' ? 'Mengunduh...' : 'Unduh SK Penetapan (PDF)'}</span>
                    </button>
                )}
            </div>

            {/* Arsip Surat Peringatan (SP) Jika Ada */}
            {Array.isArray(warningLetters) && warningLetters.length > 0 && (
                <div className="bg-white shadow-2xs border border-rose-200 rounded-2xl overflow-hidden">
                    <div className="px-4 py-2.5 sm:px-5 sm:py-3.5 bg-rose-50 border-b border-rose-100 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                        <h3 className="text-xs sm:text-sm font-bold text-rose-900">
                            Arsip Surat Peringatan (SP)
                        </h3>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {warningLetters.map((wl) => (
                            <div
                                key={wl.id}
                                className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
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
                                        Alfa {wl.alfa_count}x • Kehadiran {wl.attendance_rate}%
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    disabled={downloadingKey === `sp-${wl.id}`}
                                    onClick={() =>
                                        triggerPdfDownload(
                                            `/warning-letters/${wl.id}/download`,
                                            `Surat_Peringatan_${wl.sp_level}_${profil?.nim || pendaftar.id}.pdf`,
                                            `sp-${wl.id}`
                                        )
                                    }
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition cursor-pointer disabled:opacity-60 shrink-0"
                                >
                                    <FileDown className="w-3.5 h-3.5" />
                                    <span>{downloadingKey === `sp-${wl.id}` ? 'Mengunduh...' : 'Unduh Surat SP (PDF)'}</span>
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* List Berkas Terunggah */}
            <div className="bg-white shadow-2xs border border-slate-200/90 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 sm:px-5 sm:py-3.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <FileCheck className="w-4 h-4 text-[#3B996D] shrink-0" />
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900">Dokumen Seleksi</h3>
                    </div>
                    <span className="text-[10px] sm:text-xs text-slate-500 font-semibold">Terverifikasi</span>
                </div>
                <div className="p-3 sm:p-4">
                    {program && program.jenis_dokumen && program.jenis_dokumen.length > 0 ? (
                        <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
                            {program.jenis_dokumen.map((dok) => {
                                const uploadedDok = pendaftaran?.dokumen?.find((d) => d.jenis_dokumen_id === dok.id);
                                return (
                                    <div
                                        key={dok.id}
                                        className="p-3 sm:p-3.5 flex items-center justify-between gap-2.5 hover:bg-slate-50/70 transition"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="w-8 h-8 bg-emerald-50 text-[#3B996D] rounded-lg flex items-center justify-center shrink-0">
                                                <FileText className="w-4 h-4" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                                                    {dok.nama_dokumen}
                                                </p>
                                                <p className="text-[10px] sm:text-[11px] text-emerald-700 font-semibold">
                                                    {uploadedDok ? '✓ Valid & Sesuai' : 'Tidak ada berkas'}
                                                </p>
                                            </div>
                                        </div>
                                        {uploadedDok && (
                                            <a
                                                href={`/storage/${uploadedDok.file_path}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="shrink-0 text-xs font-bold text-[#1f5d40] hover:text-[#164730] inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-lg transition"
                                            >
                                                <Eye className="w-3.5 h-3.5" />
                                                <span>Lihat</span>
                                            </a>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-center text-xs text-slate-500 py-4">Tidak ada data dokumen.</p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ArsipBerkas;
