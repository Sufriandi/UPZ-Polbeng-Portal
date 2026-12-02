import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import {
    CreditCard,
    CheckCircle2,
    AlertCircle,
    Clock,
    Building2,
    ArrowDownRight,
    Lock,
    Info,
    ShieldCheck,
    UserCheck
} from 'lucide-react';

const DataRekeningPenyaluran = () => {
    const { pendaftar, isLulus } = useAuth();

    const [bankAccount, setBankAccount] = useState({
        bank_name: '',
        account_number: '',
        account_holder_name: '',
        is_verified: false,
        verified_by: null,
        verified_at: null,
    });
    const [isLocked, setIsLocked] = useState(false);
    const [scheme, setScheme] = useState({
        code: 'ukt_langsung',
        label: 'Bantuan UKT Langsung ke Kampus',
        description: 'Bantuan biaya pendidikan (UKT) dibayarkan langsung oleh UPZ Polbeng ke rekening resmi Politeknik Negeri Bengkalis.',
        requires_student_bank: false,
    });
    const [contract, setContract] = useState(null);
    const [savingAccount, setSavingAccount] = useState(false);
    const [confirmSave, setConfirmSave] = useState(false);
    const [accountMsg, setAccountMsg] = useState({ type: '', text: '' });

    const [disbursements, setDisbursements] = useState([]);
    const [totalReceived, setTotalReceived] = useState(0);
    const [loading, setLoading] = useState(true);

    if (!isLulus) {
        return <Navigate to="/selection-status" replace />;
    }

    const fetchData = async () => {
        setLoading(true);
        try {
            const [bankRes, disbRes] = await Promise.all([
                api.get('/bank-account'),
                api.get('/disbursements'),
            ]);

            if (bankRes.data.success && bankRes.data.data) {
                const bData = bankRes.data.data;
                if (bData.bank_account) {
                    setBankAccount(bData.bank_account);
                }
                setIsLocked(Boolean(bData.is_locked));
                if (bData.disbursement_scheme) {
                    setScheme(bData.disbursement_scheme);
                }
            }

            if (disbRes.data.success && disbRes.data.data) {
                setDisbursements(disbRes.data.data.disbursements || []);
                setTotalReceived(disbRes.data.data.total_received || 0);
                if (disbRes.data.data.disbursement_scheme) {
                    setScheme(disbRes.data.data.disbursement_scheme);
                }
                if (disbRes.data.data.contract) {
                    setContract(disbRes.data.data.contract);
                }
            }
        } catch (err) {
            console.error('Gagal mengambil data rekening/penyaluran', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (isLocked) return;
        setAccountMsg({ type: '', text: '' });

        if (!bankAccount.bank_name) {
            setAccountMsg({ type: 'error', text: 'Silakan pilih nama bank terlebih dahulu.' });
            return;
        }
        if (!/^[0-9]{6,30}$/.test(bankAccount.account_number || '')) {
            setAccountMsg({ type: 'error', text: 'Nomor rekening wajib diisi dengan angka yang valid.' });
            return;
        }
        setConfirmSave(true);
    };

    const executeSaveAccount = async () => {
        if (isLocked) return;
        setSavingAccount(true);
        setConfirmSave(false);
        setAccountMsg({ type: '', text: '' });

        try {
            const res = await api.post('/bank-account', {
                bank_name: bankAccount.bank_name || '',
                account_number: bankAccount.account_number || '',
            });
            if (res.data.success) {
                setBankAccount(res.data.data);
                setAccountMsg({
                    type: 'success',
                    text: res.data.message || 'Data rekening berhasil disimpan dan dikirim ke Bidang Keuangan UPZ!',
                });
            }
        } catch (err) {
            const errors = err.response?.data?.errors;
            const firstErr = errors ? Object.values(errors)[0]?.[0] : null;
            setAccountMsg({
                type: 'error',
                text: firstErr || err.response?.data?.message || 'Gagal menyimpan data rekening bank.',
            });
        } finally {
            setSavingAccount(false);
        }
    };

    if (loading) {
        return (
            <div className="p-10 text-center text-slate-400 text-xs sm:text-sm">
                <div className="w-7 h-7 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                Memuat data rekening &amp; penyaluran...
            </div>
        );
    }

    const holderDisplayName = bankAccount.account_holder_name || pendaftar?.nama || '-';
    const lastDisbursementLabel =
        disbursements.length > 0 && disbursements[0].tanggal
            ? new Date(disbursements[0].tanggal).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
              })
            : 'Belum ada';

    return (
        <div className="space-y-3.5 sm:space-y-5">
            {/* Compact Inline Header */}
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
                        Rekening &amp; Penyaluran
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                        Metode pencairan, rekening terverifikasi, &amp; riwayat dana
                    </p>
                </div>
                {contract?.status_beasiswa && (
                    <span
                        className={`shrink-0 text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-full ${
                            contract.status_beasiswa === 'Aktif'
                                ? 'bg-emerald-100 text-emerald-800'
                                : contract.status_beasiswa === 'Ditangguhkan'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                        }`}
                    >
                        Kontrak: {contract.status_beasiswa}
                    </span>
                )}
            </div>

            {/* Unified Finance Summary Hero Card */}
            <div className="bg-gradient-to-br from-[#1f5d40] to-[#3B996D] text-white rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
                <div>
                    <span className="text-[11px] font-semibold text-emerald-100 block">
                        Total Bantuan Terealisasi
                    </span>
                    <div className="text-2xl sm:text-3xl font-black mt-0.5 tracking-tight">
                        Rp {Number(totalReceived || 0).toLocaleString('id-ID')}
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/15 text-xs">
                    <div>
                        <span className="text-[10px] text-emerald-100/80 block">Frekuensi Penyaluran</span>
                        <span className="font-bold">{disbursements.length} Kali Pencairan</span>
                    </div>
                    <div>
                        <span className="text-[10px] text-emerald-100/80 block">Penyaluran Terakhir</span>
                        <span className="font-bold">{lastDisbursementLabel}</span>
                    </div>
                </div>
            </div>

            {/* Compact Scheme Info Strip */}
            <div
                className={`rounded-2xl p-3.5 sm:p-4 border flex items-start gap-2.5 ${
                    scheme.requires_student_bank
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                        : 'bg-blue-50/80 border-blue-200 text-blue-950'
                }`}
            >
                <div
                    className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                        scheme.requires_student_bank ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'
                    }`}
                >
                    <Info className="w-4 h-4" />
                </div>
                <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-extrabold leading-snug">
                        Skema Pencairan: {scheme.label}
                    </div>
                    <p className="text-[11px] leading-relaxed opacity-90">
                        {scheme.description}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
                {/* Smart Bank Account Card (Col 5) */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-3.5">
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                        <div className="flex items-center gap-2 min-w-0">
                            <CreditCard className="w-4 h-4 text-emerald-600 shrink-0" />
                            <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {scheme.requires_student_bank ? 'Rekening Bank Pencairan' : 'Rekening Bank Penerima'}
                            </h2>
                        </div>
                        {isLocked ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1 shrink-0">
                                <Lock className="w-3 h-3" /> Terverifikasi
                            </span>
                        ) : bankAccount.account_number ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1 shrink-0">
                                <Clock className="w-3 h-3" /> Menunggu Verifikasi
                            </span>
                        ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                                Belum Diisi
                            </span>
                        )}
                    </div>

                    {accountMsg.text && (
                        <div
                            className={`p-3 rounded-xl text-xs font-medium flex items-start gap-2 ${
                                accountMsg.type === 'success'
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : 'bg-red-50 text-red-800 border border-red-200'
                            }`}
                        >
                            {accountMsg.type === 'success' ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                            )}
                            <span>{accountMsg.text}</span>
                        </div>
                    )}

                    {isLocked ? (
                        <div className="space-y-3">
                            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-slate-500">Bank</span>
                                    <span className="font-bold text-slate-900 text-right">{bankAccount.bank_name || '-'}</span>
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                                    <span className="text-slate-500">No. Rekening</span>
                                    <span className="font-black text-slate-900 tracking-wide">{bankAccount.account_number || '-'}</span>
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                                    <span className="text-slate-500">Atas Nama</span>
                                    <span className="font-bold text-slate-900 text-right">{holderDisplayName}</span>
                                </div>
                            </div>

                            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-[11px] flex items-start gap-2 leading-relaxed">
                                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                                <span>
                                    Rekening telah diverifikasi oleh{' '}
                                    <strong>{bankAccount.verified_by || 'Pengurus Keuangan UPZ'}</strong> dan dikunci demi keamanan penyaluran. Hubungi pengurus apabila perlu perubahan.
                                </span>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleFormSubmit} className="space-y-3 text-xs">
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-0.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                                    Atas Nama Rekening
                                </span>
                                <div className="text-xs sm:text-sm font-bold text-slate-900">
                                    {holderDisplayName}
                                </div>
                                <p className="text-[10px] text-slate-500">
                                    Wajib menggunakan rekening atas nama mahasiswa penerima sendiri.
                                </p>
                            </div>

                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Nama Bank</label>
                                <select
                                    value={bankAccount.bank_name || ''}
                                    onChange={(e) => setBankAccount({ ...bankAccount, bank_name: e.target.value })}
                                    required
                                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-medium"
                                >
                                    <option value="">-- Pilih Bank --</option>
                                    <option value="Bank Syariah Indonesia (BSI)">Bank Syariah Indonesia (BSI)</option>
                                    <option value="Bank Riau Kepri Syariah">Bank Riau Kepri Syariah (BRK Syariah)</option>
                                    <option value="Bank Rakyat Indonesia (BRI)">Bank Rakyat Indonesia (BRI)</option>
                                    <option value="Bank Mandiri">Bank Mandiri</option>
                                    <option value="Bank Central Asia (BCA)">Bank Central Asia (BCA)</option>
                                    <option value="Bank Negara Indonesia (BNI)">Bank Negara Indonesia (BNI)</option>
                                    <option value="Bank Tabungan Negara (BTN)">Bank Tabungan Negara (BTN)</option>
                                    <option value="Bank Lainnya">Bank Lainnya</option>
                                </select>
                            </div>

                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Nomor Rekening</label>
                                <input
                                    type="tel"
                                    inputMode="numeric"
                                    value={bankAccount.account_number || ''}
                                    onChange={(e) => setBankAccount({ ...bankAccount, account_number: e.target.value.replace(/[^0-9]/g, '') })}
                                    required
                                    placeholder="Masukkan nomor rekening (hanya angka)"
                                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-bold"
                                />
                            </div>

                            {confirmSave ? (
                                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                                    <p className="text-[11px] text-amber-900 font-semibold leading-relaxed">
                                        Pastikan Nomor Rekening (<strong>{bankAccount.account_number}</strong>) pada <strong>{bankAccount.bank_name}</strong> atas nama <strong>{holderDisplayName}</strong> sudah benar.
                                    </p>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setConfirmSave(false)}
                                            className="py-2 bg-white border border-slate-300 text-slate-700 rounded-lg font-bold hover:bg-slate-50 cursor-pointer"
                                        >
                                            Periksa Lagi
                                        </button>
                                        <button
                                            type="button"
                                            onClick={executeSaveAccount}
                                            disabled={savingAccount}
                                            className="py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold transition cursor-pointer disabled:opacity-50"
                                        >
                                            {savingAccount ? 'Menyimpan...' : 'Ya, Benar'}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <button
                                    type="submit"
                                    disabled={savingAccount}
                                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition shadow-2xs cursor-pointer disabled:opacity-50"
                                >
                                    Simpan Rekening Bank
                                </button>
                            )}
                        </form>
                    )}
                </div>

                {/* Riwayat Penyaluran (Col 7) */}
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-3.5">
                    <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                            <ArrowDownRight className="w-4 h-4 text-emerald-600" />
                            <h2 className="text-xs sm:text-sm font-bold text-slate-900">Riwayat Penyaluran Dana</h2>
                        </div>
                        <span className="text-[11px] text-slate-400 font-semibold">
                            {disbursements.length} Transaksi
                        </span>
                    </div>

                    {disbursements.length === 0 ? (
                        <div className="py-8 text-center text-slate-400 text-xs">
                            <Building2 className="w-8 h-8 mx-auto mb-2 text-slate-300 opacity-60" />
                            <p className="font-semibold text-slate-600">Belum Ada Catatan Penyaluran</p>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                                Riwayat pencairan dana beasiswa akan tampil di sini.
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* Mobile Card List (< sm) */}
                            <div className="space-y-2.5 sm:hidden">
                                {disbursements.map((item) => (
                                    <div key={item.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <span className="text-xs font-bold text-slate-900 leading-snug">
                                                {item.kegiatan || 'Penyaluran Bantuan Mahasiswa'}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200/80 text-slate-700 shrink-0">
                                                {item.skema_penyaluran || item.metode_penyaluran || 'Transfer'}
                                            </span>
                                        </div>
                                        {item.catatan && (
                                            <p className="text-[11px] text-slate-500">{item.catatan}</p>
                                        )}
                                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/70">
                                            <span className="text-[11px] text-slate-500">
                                                {item.tanggal
                                                    ? new Date(item.tanggal).toLocaleDateString('id-ID', {
                                                          day: 'numeric',
                                                          month: 'short',
                                                          year: 'numeric',
                                                      })
                                                    : '-'}
                                            </span>
                                            <span className="text-sm font-black text-emerald-600">
                                                Rp {parseFloat(item.jumlah || 0).toLocaleString('id-ID')}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop Table (>= sm) */}
                            <div className="hidden sm:block overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-100 text-slate-400 font-semibold text-[11px]">
                                            <th className="py-2.5 px-3">Tanggal</th>
                                            <th className="py-2.5 px-3">Tahap &amp; Keterangan</th>
                                            <th className="py-2.5 px-3">Skema</th>
                                            <th className="py-2.5 px-3 text-right">Nominal (Rp)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {disbursements.map((item) => (
                                            <tr key={item.id} className="hover:bg-slate-50 transition">
                                                <td className="py-3 px-3 font-semibold text-slate-700 whitespace-nowrap">
                                                    {item.tanggal
                                                        ? new Date(item.tanggal).toLocaleDateString('id-ID', {
                                                              day: 'numeric',
                                                              month: 'short',
                                                              year: 'numeric',
                                                          })
                                                        : '-'}
                                                </td>
                                                <td className="py-3 px-3 text-slate-800">
                                                    <div className="font-bold">{item.kegiatan || 'Penyaluran Bantuan Mahasiswa'}</div>
                                                    {item.catatan && (
                                                        <div className="text-[10px] text-slate-500 mt-0.5">{item.catatan}</div>
                                                    )}
                                                </td>
                                                <td className="py-3 px-3">
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                                        {item.skema_penyaluran || item.metode_penyaluran || 'Transfer'}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-3 text-right font-black text-emerald-600 whitespace-nowrap">
                                                    Rp {parseFloat(item.jumlah || 0).toLocaleString('id-ID')}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default DataRekeningPenyaluran;
