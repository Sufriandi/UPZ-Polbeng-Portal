import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { ArrowLeft, ArrowRight, CheckCircle2, KeyRound, Mail } from 'lucide-react';

const ForgotPassword = () => {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccessMsg('');

        if (!email.trim()) {
            setError('Alamat email wajib diisi.');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            setError('Format alamat email tidak valid.');
            return;
        }

        setLoading(true);

        try {
            const res = await api.post('/auth/forgot-password', { email });
            if (res.data.success) {
                setSuccessMsg(
                    res.data.message ||
                        'Tautan atur ulang kata sandi telah dikirim ke email Anda apabila alamat tersebut terdaftar.'
                );
            }
        } catch (err) {
            const msg =
                err.response?.data?.message ||
                err.response?.data?.errors?.email?.[0] ||
                'Gagal memproses permintaan. Silakan coba kembali beberapa saat lagi.';
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen lg:h-screen flex flex-col lg:flex-row lg:overflow-hidden bg-white lg:bg-slate-50">
            {/* Left Brand Panel */}
            <div className="w-full lg:w-5/12 bg-gradient-to-br from-[#1a5c3e] via-[#175036] to-[#103b28] flex-shrink-0 flex flex-col justify-between p-7 sm:p-10 lg:p-14 relative overflow-hidden">
                <div className="absolute -top-24 -right-24 w-64 h-64 lg:w-80 lg:h-80 rounded-full bg-white/5 pointer-events-none" />
                <div className="absolute -bottom-32 -left-20 w-72 h-72 lg:w-96 lg:h-96 rounded-full bg-white/5 pointer-events-none" />

                <div className="relative z-10 space-y-6">
                    <Link to="/" className="inline-flex items-center gap-3">
                        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white p-1.5 shadow-sm flex items-center justify-center shrink-0">
                            <img src="/UPZ_polbeng.webp" alt="Logo UPZ Polbeng" className="w-full h-full object-contain" />
                        </div>
                        <div>
                            <p className="text-emerald-200/90 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em]">
                                Portal Mahasiswa
                            </p>
                            <p className="text-white text-sm sm:text-base font-extrabold leading-tight">
                                UPZ Politeknik Negeri Bengkalis
                            </p>
                        </div>
                    </Link>

                    <div className="space-y-3 pt-1">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-emerald-200 text-xs font-bold">
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Pemulihan Akses Akun</span>
                        </div>
                        <h1 className="text-white text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight">
                            Lupa Kata Sandi?
                        </h1>
                        <p className="text-white/80 text-xs sm:text-sm lg:text-[15px] leading-relaxed max-w-md">
                            Jangan khawatir. Masukkan alamat email yang Anda gunakan saat mendaftar untuk menerima tautan pembuatan kata sandi baru secara aman.
                        </p>
                    </div>
                </div>

                <div className="hidden lg:block relative z-10 pt-6 border-t border-white/15 text-xs text-white/65">
                    © {new Date().getFullYear()} Unit Pengumpul Zakat Politeknik Negeri Bengkalis
                </div>
            </div>

            {/* Right Form Panel */}
            <div className="flex-1 bg-white flex flex-col justify-center px-6 py-8 sm:p-12 lg:p-16 xl:p-20 lg:overflow-y-auto">
                <div className="w-full max-w-md mx-auto space-y-6">
                    <div>
                        <Link
                            to="/login"
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#1a5c3e] transition"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Kembali ke Halaman Masuk</span>
                        </Link>
                    </div>

                    <div className="space-y-1.5">
                        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                            Atur Ulang Kata Sandi
                        </h2>
                        <p className="text-slate-500 text-sm">
                            Masukkan alamat email akun Anda untuk menerima tautan pemulihan kata sandi.
                        </p>
                    </div>

                    {error && (
                        <div className="bg-rose-50 text-rose-700 p-3.5 rounded-xl text-xs sm:text-sm font-medium border border-rose-200">
                            {error}
                        </div>
                    )}

                    {successMsg ? (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
                            <div className="flex items-start gap-3">
                                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                                <div className="space-y-1.5">
                                    <h3 className="text-sm font-extrabold text-emerald-900">
                                        Permintaan Terkirim
                                    </h3>
                                    <p className="text-xs sm:text-sm text-emerald-800 leading-relaxed">
                                        {successMsg}
                                    </p>
                                    <p className="text-xs text-emerald-700">
                                        Jika email belum terlihat di kotak masuk utama, silakan periksa folder Spam atau Promosi.
                                    </p>
                                </div>
                            </div>
                            <div className="pt-2 flex flex-wrap gap-2">
                                <Link
                                    to="/login"
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1a5c3e] hover:bg-[#134a31] text-white text-xs font-bold transition"
                                >
                                    <span>Kembali Masuk</span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => setSuccessMsg('')}
                                    className="inline-flex items-center px-4 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-100/50 text-xs font-bold transition cursor-pointer"
                                >
                                    Kirim ke Email Lain
                                </button>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} noValidate className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    Alamat Email Terdaftar
                                </label>
                                <div className="relative">
                                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="email"
                                        autoComplete="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="w-full pl-10 pr-4 py-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1a5c3e] focus:bg-white focus:border-transparent transition"
                                        placeholder="Masukkan alamat email"
                                    />
                                </div>
                            </div>

                            <div className="pt-2">
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full flex items-center justify-center gap-2 py-3.5 px-6 bg-[#1a5c3e] hover:bg-[#134a31] text-white text-sm sm:text-[15px] font-bold rounded-xl transition duration-200 shadow-sm hover:shadow-md cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                                >
                                    <span>{loading ? 'Mengirim Tautan...' : 'Kirim Tautan Atur Ulang'}</span>
                                    {!loading && <ArrowRight className="w-4 h-4" />}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ForgotPassword;
