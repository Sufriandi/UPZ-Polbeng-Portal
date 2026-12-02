import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';

const ResetPassword = () => {
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token') || '';
    const email = searchParams.get('email') || '';

    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    const isMissingParams = !token || !email;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (password.length < 8) {
            setError('Kata sandi baru minimal harus terdiri dari 8 karakter.');
            return;
        }
        if (password !== passwordConfirmation) {
            setError('Konfirmasi kata sandi baru tidak cocok.');
            return;
        }

        setLoading(true);
        try {
            const res = await api.post('/auth/reset-password', {
                email,
                token,
                password,
                password_confirmation: passwordConfirmation,
            });
            if (res.data.success) {
                setSuccessMsg(
                    res.data.message ||
                        'Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru Anda.'
                );
            }
        } catch (err) {
            const fieldErrors = err.response?.data?.errors;
            const firstFieldErr = fieldErrors
                ? Object.values(fieldErrors).flat()[0]
                : null;
            setError(
                firstFieldErr ||
                    err.response?.data?.message ||
                    'Tautan atur ulang kata sandi tidak valid atau sudah kedaluwarsa.'
            );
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
                        <h1 className="text-white text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight">
                            Buat Kata Sandi Baru
                        </h1>
                        <p className="text-white/80 text-xs sm:text-sm lg:text-[15px] leading-relaxed max-w-md">
                            Gunakan kata sandi baru minimal 8 karakter yang mudah Anda ingat namun tetap aman untuk menjaga kerahasiaan akun Anda.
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

                    {isMissingParams ? (
                        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 space-y-3">
                            <div className="flex items-start gap-3">
                                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                                <div className="space-y-1">
                                    <h2 className="text-sm font-extrabold text-rose-900">
                                        Tautan Tidak Valid
                                    </h2>
                                    <p className="text-xs sm:text-sm text-rose-800 leading-relaxed">
                                        Tautan atur ulang kata sandi tidak lengkap atau sudah tidak berlaku. Silakan ajukan permintaan tautan baru.
                                    </p>
                                </div>
                            </div>
                            <div>
                                <Link
                                    to="/forgot-password"
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1a5c3e] hover:bg-[#134a31] text-white text-xs font-bold transition"
                                >
                                    <span>Minta Tautan Baru</span>
                                </Link>
                            </div>
                        </div>
                    ) : successMsg ? (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
                            <div className="flex items-start gap-3">
                                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                                <div className="space-y-1.5">
                                    <h2 className="text-sm font-extrabold text-emerald-900">
                                        Kata Sandi Diperbarui
                                    </h2>
                                    <p className="text-xs sm:text-sm text-emerald-800 leading-relaxed">
                                        {successMsg}
                                    </p>
                                </div>
                            </div>
                            <div className="pt-1">
                                <Link
                                    to="/login"
                                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1a5c3e] hover:bg-[#134a31] text-white text-xs font-bold transition"
                                >
                                    <span>Masuk Sekarang</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="space-y-1.5">
                                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                                    Atur Ulang Kata Sandi
                                </h2>
                                <p className="text-slate-500 text-sm">
                                    Buat kata sandi baru untuk akun <span className="font-semibold text-slate-700">{email}</span>.
                                </p>
                            </div>

                            {error && (
                                <div className="bg-rose-50 text-rose-700 p-3.5 rounded-xl text-xs sm:text-sm font-medium border border-rose-200">
                                    {error}
                                </div>
                            )}

                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Kata Sandi Baru
                                    </label>
                                    <div className="relative">
                                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            required
                                            minLength={8}
                                            autoComplete="new-password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            className="w-full pl-10 pr-11 py-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1a5c3e] focus:bg-white focus:border-transparent transition"
                                            placeholder="Minimal 8 karakter"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Konfirmasi Kata Sandi Baru
                                    </label>
                                    <div className="relative">
                                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type={showConfirm ? 'text' : 'password'}
                                            required
                                            minLength={8}
                                            autoComplete="new-password"
                                            value={passwordConfirmation}
                                            onChange={(e) => setPasswordConfirmation(e.target.value)}
                                            className="w-full pl-10 pr-11 py-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1a5c3e] focus:bg-white focus:border-transparent transition"
                                            placeholder="Ulangi kata sandi baru"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirm(!showConfirm)}
                                            className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>

                                <div className="pt-2">
                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="w-full flex items-center justify-center gap-2 py-3.5 px-6 bg-[#1a5c3e] hover:bg-[#134a31] text-white text-sm sm:text-[15px] font-bold rounded-xl transition duration-200 shadow-sm hover:shadow-md cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                                    >
                                        <span>{loading ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}</span>
                                        {!loading && <ArrowRight className="w-4 h-4" />}
                                    </button>
                                </div>
                            </form>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ResetPassword;
