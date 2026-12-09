import React, { useState } from 'react';
import { Navigate, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import {
    FileText,
    Eye,
    AlertCircle,
    CalendarOff,
    Compass,
    UserCheck,
    ShieldCheck,
    X,
    Send
} from 'lucide-react';

const formatFileSize = (bytes) => {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024 * 1024) {
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const BerkasPersyaratan = () => {
    const { pendaftar, program, pendaftaran, programLifecycle, isLulus, isProfileComplete, fetchUser } = useAuth();
    const { showToast } = useToast();
    const navigate = useNavigate();

    const [docsToUpload, setDocsToUpload] = useState({});
    const [submittingApp, setSubmittingApp] = useState(false);
    const [appError, setAppError] = useState(null);

    const [revisiFile, setRevisiFile] = useState({});
    const [revisiSubmitting, setRevisiSubmitting] = useState(false);
    const [confirmModal, setConfirmModal] = useState(null);
    const [fileErrors, setFileErrors] = useState({});

    const MAX_FILE_BYTES = 2 * 1024 * 1024;

    const handleSelectFile = (key, e, setter) => {
        const file = e.target.files?.[0];
        if (!file) {
            setter((prev) => {
                const next = { ...prev };
                delete next[key];
                return next;
            });
            setFileErrors((prev) => {
                const next = { ...prev };
                delete next[key];
                return next;
            });
            return;
        }

        if (file.size > MAX_FILE_BYTES) {
            e.target.value = '';
            setter((prev) => {
                const next = { ...prev };
                delete next[key];
                return next;
            });
            setFileErrors((prev) => ({
                ...prev,
                [key]: `Ukuran berkas (${formatFileSize(file.size)}) melebihi batas maksimal 2 MB.`,
            }));
            return;
        }

        setFileErrors((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
        });
        setter((prev) => ({ ...prev, [key]: file }));
    };

    // If awardee, redirect to archive page
    if (isLulus) {
        return <Navigate to="/document-archive" replace />;
    }

    if (!pendaftar) return null;

    const isDeadlineMissed = Boolean(!pendaftaran && programLifecycle?.is_deadline_missed);
    const mustCompleteProfile = Boolean(!pendaftaran && !isProfileComplete);

    // Validate and open Confirmation Modal before Initial Submission
    const handleAppSubmit = (e) => {
        e.preventDefault();
        setAppError(null);

        const docDefs = program?.jenis_dokumen || [];
        const missingRequired = docDefs.filter((dok) => dok.wajib && !docsToUpload[dok.id]);
        if (missingRequired.length > 0) {
            const msg = `Harap unggah dokumen wajib terlebih dahulu: ${missingRequired.map((d) => d.nama_dokumen).join(', ')}.`;
            setAppError(msg);
            showToast({
                type: 'error',
                title: 'Dokumen Persyaratan Belum Lengkap',
                message: msg,
            });
            return;
        }

        const selectedFiles = [];
        for (const dok of docDefs) {
            const file = docsToUpload[dok.id];
            if (!file) continue;

            const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
            if (!isPdf) {
                const msg = `Berkas "${dok.nama_dokumen}" wajib berformat PDF.`;
                setAppError(msg);
                showToast({ type: 'error', title: 'Format Berkas Tidak Sesuai', message: msg });
                return;
            }
            if (file.size > 2 * 1024 * 1024) {
                const msg = `Ukuran berkas "${dok.nama_dokumen}" melebihi batas maksimal 2 MB.`;
                setAppError(msg);
                showToast({ type: 'error', title: 'Ukuran Berkas Terlalu Besar', message: msg });
                return;
            }
            selectedFiles.push({
                label: dok.nama_dokumen,
                fileName: file.name,
                sizeLabel: formatFileSize(file.size),
            });
        }

        if (docDefs.length > 0 && selectedFiles.length === 0) {
            const msg = 'Pilih minimal satu berkas persyaratan sebelum mengirim pendaftaran.';
            setAppError(msg);
            showToast({ type: 'warning', title: 'Belum Ada Berkas Dipilih', message: msg });
            return;
        }

        setConfirmModal({
            mode: 'initial',
            files: selectedFiles,
        });
    };

    const executeAppSubmit = async () => {
        setSubmittingApp(true);
        setAppError(null);

        const formData = new FormData();
        Object.entries(docsToUpload).forEach(([jenisId, file]) => {
            if (file) {
                formData.append(`dokumen[${jenisId}]`, file);
            }
        });

        try {
            const res = await api.post('/applications', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            if (res.data.success) {
                setConfirmModal(null);
                showToast({
                    type: 'success',
                    title: 'Berkas Berhasil Dikirim',
                    message: 'Pendaftaran dan dokumen persyaratan Anda telah dikirim untuk diperiksa panitia UPZ.',
                });
                await fetchUser();
                navigate('/selection-status');
            }
        } catch (err) {
            const msg = err.response?.data?.message || 'Gagal mengirim berkas persyaratan.';
            setConfirmModal(null);
            setAppError(msg);
            showToast({
                type: 'error',
                title: 'Pengiriman Berkas Gagal',
                message: msg,
            });
        } finally {
            setSubmittingApp(false);
        }
    };

    // Open Confirmation Modal before Revised Document Submission
    const handleReviseSubmit = (docId, docName) => {
        const file = revisiFile[docId];
        if (!file) {
            showToast({
                type: 'warning',
                title: 'Berkas Belum Dipilih',
                message: 'Pilih file PDF perbaikan terlebih dahulu sebelum mengirim ulang.',
            });
            return;
        }

        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        if (!isPdf) {
            showToast({
                type: 'error',
                title: 'Format Berkas Tidak Sesuai',
                message: `Berkas perbaikan "${docName}" wajib berformat PDF.`,
            });
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            showToast({
                type: 'error',
                title: 'Ukuran Berkas Terlalu Besar',
                message: `Ukuran berkas "${docName}" melebihi batas maksimal 2 MB.`,
            });
            return;
        }

        setConfirmModal({
            mode: 'revise',
            docId,
            docName,
            files: [
                {
                    label: docName,
                    fileName: file.name,
                    sizeLabel: formatFileSize(file.size),
                },
            ],
        });
    };

    const executeReviseSubmit = async (docId) => {
        const file = revisiFile[docId];
        if (!file) return;

        setRevisiSubmitting(true);

        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await api.post(`/applications/documents/${docId}/revise`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            if (res.data.success) {
                setConfirmModal(null);
                setRevisiFile((prev) => ({ ...prev, [docId]: null }));
                showToast({
                    type: 'success',
                    title: 'Berkas Perbaikan Terkirim',
                    message: 'Dokumen perbaikan Anda berhasil dikirim dan menunggu pemeriksaan ulang.',
                });
                await fetchUser();
            }
        } catch (err) {
            setConfirmModal(null);
            showToast({
                type: 'error',
                title: 'Gagal Mengirim Perbaikan',
                message: err.response?.data?.message || 'Gagal mengunggah dokumen revisi.',
            });
        } finally {
            setRevisiSubmitting(false);
        }
    };

    return (
        <div className="space-y-3.5 sm:space-y-5">
            <div>
                <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
                    Dokumen Persyaratan Beasiswa
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                    Pastikan seluruh dokumen bertipe PDF dan berukuran maksimal 2MB per berkas.
                </p>
            </div>

            {isDeadlineMissed ? (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 space-y-3">
                    <div className="flex items-start gap-3">
                        <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl flex-shrink-0">
                            <CalendarOff className="w-6 h-6" />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-base sm:text-lg font-extrabold text-amber-950">
                                Batas Waktu Pengunggahan Berkas Telah Berakhir
                            </h2>
                            <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
                                Periode pendaftaran dan unggah berkas untuk program <strong>{program?.nama_program}</strong> telah ditutup
                                {programLifecycle?.registration_deadline_label ? ` pada ${programLifecycle.registration_deadline_label}` : ''}.
                                Anda tidak dapat lagi mengirim berkas baru untuk program ini, tetapi dapat mendaftar pada program lain yang masih dibuka.
                            </p>
                        </div>
                    </div>
                    <div>
                        <Link
                            to="/"
                            className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold rounded-xl transition"
                        >
                            <Compass className="w-4 h-4" />
                            <span>Lihat Program Beasiswa Dibuka</span>
                        </Link>
                    </div>
                </div>
            ) : mustCompleteProfile ? (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 space-y-3">
                    <div className="flex items-start gap-3">
                        <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl flex-shrink-0">
                            <UserCheck className="w-6 h-6" />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-base sm:text-lg font-extrabold text-amber-950">
                                Lengkapi Pengaturan Profil Akun Terlebih Dahulu
                            </h2>
                            <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
                                Sebelum mengunggah dokumen persyaratan beasiswa, Anda wajib melengkapi seluruh data identitas akademik (<strong>NIM, Program Studi, Jurusan, Tahun Angkatan</strong>) dan Nomor HP/WhatsApp di menu <strong>Profil Saya</strong>.
                            </p>
                        </div>
                    </div>
                    <div>
                        <Link
                            to="/profile"
                            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1D6B48] hover:bg-[#155438] text-white text-xs sm:text-sm font-bold rounded-xl transition"
                        >
                            <UserCheck className="w-4 h-4" />
                            <span>Lengkapi Profil Saya Sekarang</span>
                        </Link>
                    </div>
                </div>
            ) : (
            <form onSubmit={handleAppSubmit} noValidate>
                <div className="bg-white shadow-sm border border-gray-200 rounded-xl overflow-hidden transition-all duration-300 hover:shadow-md">
                    <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-gray-100 flex items-center space-x-3">
                        <div className="p-2 bg-green-50 text-[#3B996D] rounded-lg flex-shrink-0">
                            <FileText className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <div>
                            <h3 className="text-sm sm:text-base font-bold text-gray-900">
                                Berkas Persyaratan Administrasi
                            </h3>
                            <p className="text-[11px] sm:text-xs text-gray-500">
                                {program?.nama_program || 'Program Beasiswa'}
                            </p>
                        </div>
                    </div>

                    <div className="p-4 sm:p-6">
                        {appError && (
                            <div className="p-3 mb-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                                <span>{appError}</span>
                            </div>
                        )}

                        {program && program.jenis_dokumen && program.jenis_dokumen.length > 0 ? (
                            <div className="divide-y divide-gray-100 border border-gray-200 rounded-lg overflow-hidden">
                                {program.jenis_dokumen.map((dok) => {
                                    const uploadedDok = pendaftaran?.dokumen?.find((d) => d.jenis_dokumen_id === dok.id);
                                    return (
                                        <div
                                            key={dok.id}
                                            className="p-3.5 sm:p-5 bg-white transition-all duration-300 hover:bg-gray-50 group flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
                                        >
                                            <div className="flex-1 min-w-0 flex items-center space-x-3 sm:space-x-4">
                                                <div className="flex-shrink-0 w-8 h-8 sm:w-10 sm:h-10 bg-green-50 text-[#3B996D] rounded-lg flex items-center justify-center">
                                                    <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <p className="text-xs sm:text-sm font-semibold text-gray-800">
                                                            {dok.nama_dokumen}
                                                            {dok.wajib && (
                                                                <span className="text-red-500 font-bold ml-0.5">*</span>
                                                            )}
                                                        </p>
                                                    </div>
                                                    <p className="text-[10px] sm:text-[11px] text-gray-400 mt-0.5 group-hover:text-gray-500">
                                                        Format PDF, Maksimal 2MB
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex flex-col items-start sm:items-end space-y-2 w-full sm:w-auto">
                                                {pendaftaran ? (
                                                    uploadedDok ? (
                                                        uploadedDok.status_dokumen === 'Perlu Revisi' ? (
                                                            <>
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 mb-1">
                                                                    Perlu Direvisi
                                                                </span>
                                                                {uploadedDok.catatan_revisi && (
                                                                    <div className="text-[11px] text-left text-red-700 bg-red-50 p-2 border border-red-200 rounded-md w-full max-w-xs mb-2">
                                                                        <strong>Catatan:</strong> {uploadedDok.catatan_revisi}
                                                                    </div>
                                                                )}
                                                                <div className="w-full flex flex-col gap-2">
                                                                    <input
                                                                        type="file"
                                                                        accept=".pdf"
                                                                        onChange={(e) => handleSelectFile(`rev_${uploadedDok.id}`, e, setRevisiFile)}
                                                                        className="block w-full text-xs text-gray-500 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-[10px] file:font-semibold file:bg-red-600 file:text-white hover:file:bg-red-700 file:cursor-pointer transition-colors"
                                                                    />
                                                                    {fileErrors[`rev_${uploadedDok.id}`] && (
                                                                        <p className="text-[11px] font-medium text-rose-600">
                                                                            {fileErrors[`rev_${uploadedDok.id}`]}
                                                                        </p>
                                                                    )}
                                                                    {revisiFile[`rev_${uploadedDok.id}`] && (
                                                                        <p className="text-[11px] font-medium text-emerald-700">
                                                                            Ukuran: {formatFileSize(revisiFile[`rev_${uploadedDok.id}`].size)}
                                                                        </p>
                                                                    )}
                                                                    {revisiFile[`rev_${uploadedDok.id}`] && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleReviseSubmit(uploadedDok.id, dok.nama_dokumen)}
                                                                            disabled={revisiSubmitting}
                                                                            className="w-full inline-flex justify-center items-center px-3 py-1.5 bg-red-600 text-white text-xs font-bold rounded hover:bg-red-700 transition-colors shadow-xs cursor-pointer"
                                                                        >
                                                                            {revisiSubmitting ? 'Mengirim...' : 'Kirim Ulang File'}
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </>
                                                        ) : (
                                                            <div className="flex items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
                                                                <span
                                                                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold ${
                                                                        uploadedDok.status_dokumen === 'Sesuai'
                                                                            ? 'bg-green-100 text-green-800'
                                                                            : 'bg-blue-100 text-blue-800'
                                                                    }`}
                                                                >
                                                                    {uploadedDok.status_dokumen || 'Tersimpan'}
                                                                </span>
                                                                <a
                                                                    href={`/storage/${uploadedDok.file_path}`}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center bg-blue-50 px-2.5 py-1 rounded-md"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5 mr-1" />
                                                                    Lihat File
                                                                </a>
                                                            </div>
                                                        )
                                                    ) : (
                                                        <span className="text-xs text-gray-400 italic">Tidak ada file</span>
                                                    )
                                                ) : (
                                                    <div className="w-full sm:w-64 flex flex-col gap-1">
                                                        <input
                                                            type="file"
                                                            accept=".pdf"
                                                            onChange={(e) => handleSelectFile(dok.id, e, setDocsToUpload)}
                                                            className="block w-full text-xs text-gray-500 file:mr-3 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-[#3B996D] file:text-white hover:file:bg-[#2e7d58] file:cursor-pointer transition-colors"
                                                        />
                                                        {fileErrors[dok.id] && (
                                                            <p className="text-[11px] font-medium text-rose-600 leading-snug">
                                                                {fileErrors[dok.id]}
                                                            </p>
                                                        )}
                                                        {docsToUpload[dok.id] && (
                                                            <p className="text-[11px] font-medium text-emerald-700 leading-snug">
                                                                Ukuran: {formatFileSize(docsToUpload[dok.id].size)} (Siap diunggah)
                                                            </p>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <p className="text-center text-xs sm:text-sm text-gray-500 py-4">
                                Tidak ada dokumen persyaratan.
                            </p>
                        )}
                    </div>

                    {!pendaftaran && (
                        <div className="flex flex-col sm:flex-row justify-end px-4 py-3 sm:px-6 sm:py-4 bg-gray-50 border-t border-gray-100 gap-3 sm:gap-0">
                            <button
                                type="submit"
                                disabled={submittingApp}
                                className="w-full sm:w-auto inline-flex justify-center items-center px-6 py-2.5 bg-[#3B996D] text-white text-xs sm:text-sm font-bold rounded-lg hover:bg-[#2e7d58] transition-colors shadow-xs disabled:opacity-60 cursor-pointer"
                            >
                                {submittingApp ? 'Menyimpan...' : 'Kirim Pendaftaran'}
                            </button>
                        </div>
                    )}
                </div>
            </form>
            )}

            {/* Confirmation Modal Sebelum Mengirim Berkas */}
            {confirmModal && (
                <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-[70] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
                >
                    <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden animate-upz-pop-in">
                        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-emerald-50 text-[#1D6B48]">
                                    <ShieldCheck className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                                        {confirmModal.mode === 'revise'
                                            ? 'Konfirmasi Kirim Perbaikan Berkas'
                                            : 'Konfirmasi Pengiriman Berkas'}
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        Pastikan berkas yang dipilih sudah benar dan terbaca jelas
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={submittingApp || revisiSubmitting}
                                onClick={() => setConfirmModal(null)}
                                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg transition cursor-pointer disabled:opacity-40"
                                aria-label="Tutup konfirmasi"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 space-y-3">
                            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                {confirmModal.mode === 'revise'
                                    ? 'Anda akan mengirimkan berkas perbaikan berikut ke panitia UPZ Polbeng:'
                                    : 'Anda akan mengirimkan dokumen pendaftaran beasiswa berikut untuk diverifikasi oleh panitia UPZ Polbeng:'}
                            </p>

                            <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-slate-50/70">
                                {confirmModal.files.map((item, idx) => (
                                    <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                                        <div className="min-w-0">
                                            <p className="font-bold text-slate-800 truncate">{item.label}</p>
                                            <p className="text-[11px] text-slate-500 truncate">{item.fileName}</p>
                                        </div>
                                        <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                                            {item.sizeLabel}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                                Setelah dikirim, berkas hanya dapat diubah kembali apabila panitia memberikan status <strong>Perlu Revisi</strong>.
                            </p>
                        </div>

                        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
                            <button
                                type="button"
                                disabled={submittingApp || revisiSubmitting}
                                onClick={() => setConfirmModal(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                            >
                                Periksa Lagi
                            </button>
                            <button
                                type="button"
                                disabled={submittingApp || revisiSubmitting}
                                onClick={() =>
                                    confirmModal.mode === 'revise'
                                        ? executeReviseSubmit(confirmModal.docId)
                                        : executeAppSubmit()
                                }
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D6B48] hover:bg-[#155438] text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-60"
                            >
                                <Send className="w-3.5 h-3.5" />
                                <span>
                                    {submittingApp || revisiSubmitting
                                        ? 'Mengirim...'
                                        : confirmModal.mode === 'revise'
                                        ? 'Ya, Kirim Perbaikan'
                                        : 'Ya, Kirim Berkas'}
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BerkasPersyaratan;
