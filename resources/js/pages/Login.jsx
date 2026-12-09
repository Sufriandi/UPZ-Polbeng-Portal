import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowRight, Bell, CalendarCheck2, Eye, EyeOff, FileCheck2, Lock, Mail } from 'lucide-react';

const Login = () => {
    const { login } = useAuth();
    const navigate = useNavigate();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!email.trim()) {
            setError('Alamat email wajib diisi.');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            setError('Format alamat email tidak valid.');
            return;
        }
        if (!password) {
            setError('Kata sandi wajib diisi.');
            return;
        }

        setLoading(true);

        try {
            await login(email, password);
            navigate('/dashboard');
        } catch (err) {
            setError(err.message || 'Terjadi gangguan koneksi. Silakan coba beberapa saat lagi.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen lg:h-screen flex flex-col lg:flex-row lg:overflow-hidden bg-white lg:bg-slate-50">
            {/* Left Brand & Info Panel */}
            <div className="w-full lg:w-5/12 bg-gradient-to-br from-[#1a5c3e] via-[#175036] to-[#103b28] flex-shrink-0 flex flex-col justify-between p-7 sm:p-10 lg:p-14 relative overflow-hidden">
                <div className="absolute -top-24 -right-24 w-64 h-64 lg:w-80 lg:h-80 rounded-full bg-white/5 pointer-events-none" />
                <div className="absolute -bottom-32 -left-20 w-72 h-72 lg:w-96 lg:h-96 rounded-full bg-white/5 pointer-events-none" />

                <div className="relative z-10 space-y-6">
                    <Link to="/" className="inline-flex items-center gap-3 group">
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
                            Selamat Datang Kembali
                        </h1>
                        <p className="text-white/80 text-xs sm:text-sm lg:text-[15px] leading-relaxed max-w-md">
                            Masuk ke akun Anda untuk memantau pendaftaran bantuan, jadwal kegiatan pembinaan, presensi kehadiran, informasi penyaluran, serta pemberitahuan resmi UPZ Polbeng.
                        </p>
                    </div>

                    <div className="hidden sm:grid gap-3 pt-2 max-w-md">
                        <div className="flex items-start gap-3 p-3 rounded-xl bg-white/10 border border-white/10">
                            <div className="p-2 rounded-lg bg-white/15 text-emerald-200 shrink-0">
                                <FileCheck2 className="w-4 h-4" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-white">Seleksi &amp; Berkas Terpusat</p>
                                <p className="text-[11px] text-white/75 leading-relaxed">
                                    Pantau progres verifikasi dokumen, kelulusan, dan unduh SK resmi Anda.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3 p-3 rounded-xl bg-white/10 border border-white/10">
                            <div className="p-2 rounded-lg bg-white/15 text-emerald-200 shrink-0">
                                <CalendarCheck2 className="w-4 h-4" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-white">Kegiatan &amp; Presensi Digital</p>
                                <p className="text-[11px] text-white/75 leading-relaxed">
                                    Ikuti agenda pembinaan, catat kehadiran, dan ajukan izin secara tertib.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3 p-3 rounded-xl bg-white/10 border border-white/10">
                            <div className="p-2 rounded-lg bg-white/15 text-emerald-200 shrink-0">
                                <Bell className="w-4 h-4" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-white">Informasi Penyaluran &amp; Notifikasi</p>
                                <p className="text-[11px] text-white/75 leading-relaxed">
                                    Terima pengumuman terbaru dan pantau riwayat penyaluran bantuan per tahap.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="hidden lg:block relative z-10 pt-6 border-t border-white/15 text-xs text-white/65">
                    © {new Date().getFullYear()} Unit Pengumpul Zakat Politeknik Negeri Bengkalis
                </div>
            </div>

            {/* Right Form Panel */}
            <div className="flex-1 bg-white flex flex-col justify-center px-6 py-8 sm:p-12 lg:p-16 xl:p-20 lg:overflow-y-auto">
                <div className="w-full max-w-md mx-auto space-y-6">
                    <div className="space-y-1.5">
                        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                            Masuk ke Akun
                        </h2>
                        <p className="text-slate-500 text-sm">
                            Silakan masukkan email dan kata sandi Anda untuk melanjutkan.
                        </p>
                    </div>

                    {error && (
                        <div className="bg-rose-50 text-rose-700 p-3.5 rounded-xl text-xs sm:text-sm font-medium border border-rose-200">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} noValidate className="space-y-4">
                        {/* Email */}
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                Alamat Email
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

                        {/* Kata Sandi */}
                        <div>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                                <label className="block text-xs font-bold text-slate-700">
                                    Kata Sandi
                                </label>
                                <Link
                                    to="/forgot-password"
                                    className="text-xs font-bold text-[#1a5c3e] hover:text-[#134a31] hover:underline transition"
                                >
                                    Lupa kata sandi?
                                </Link>
                            </div>
                            <div className="relative">
                                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full pl-10 pr-11 py-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1a5c3e] focus:bg-white focus:border-transparent transition"
                                    placeholder="Masukkan kata sandi"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                                    className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>

                        {/* Submit */}
                        <div className="pt-2">
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full flex items-center justify-center gap-2 py-3.5 px-6 bg-[#1a5c3e] hover:bg-[#134a31] text-white text-sm sm:text-[15px] font-bold rounded-xl transition duration-200 shadow-sm hover:shadow-md cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                <span>{loading ? 'Memproses...' : 'Masuk Sekarang'}</span>
                                {!loading && <ArrowRight className="w-4 h-4" />}
                            </button>
                        </div>
                    </form>

                    <div className="pt-4 border-t border-slate-100 text-center text-xs sm:text-sm text-slate-500">
                        Belum memiliki akun portal?{' '}
                        <Link to="/" className="font-bold text-[#1a5c3e] hover:text-[#134a31] hover:underline">
                            Daftar melalui program yang tersedia
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
