import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { User, CheckCircle2, AlertCircle, Lock, GraduationCap, ShieldAlert, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Profile = () => {
    const { pendaftar, profil, isIdentityLocked, isProfileComplete, fetchUser, logout } = useAuth();
    const navigate = useNavigate();

    const [profilNama, setProfilNama] = useState(pendaftar?.nama || '');
    const [profilNoHp, setProfilNoHp] = useState(pendaftar?.no_hp || '');
    const [profilNim, setProfilNim] = useState(profil?.nim || '');
    const [profilProdi, setProfilProdi] = useState(profil?.program_studi || '');
    const [profilJurusan, setProfilJurusan] = useState(profil?.jurusan || '');
    const [profilAngkatan, setProfilAngkatan] = useState(profil?.angkatan || '');
    const [profilPassword, setProfilPassword] = useState('');
    const [profilPasswordConfirmation, setProfilPasswordConfirmation] = useState('');
    const [profilMsg, setProfilMsg] = useState(null);
    const [fieldErrors, setFieldErrors] = useState({});
    const [profilLoading, setProfilLoading] = useState(false);

    useEffect(() => {
        if (pendaftar) {
            setProfilNama(pendaftar.nama || '');
            setProfilNoHp(pendaftar.no_hp || '');
        }
        if (profil) {
            setProfilNim(profil.nim || '');
            setProfilProdi(profil.program_studi || '');
            setProfilJurusan(profil.jurusan || '');
            setProfilAngkatan(profil.angkatan || '');
        }
    }, [pendaftar, profil]);

    const handleProfileUpdate = async (e) => {
        e.preventDefault();
        setProfilLoading(true);
        setProfilMsg(null);
        setFieldErrors({});

        if (!/^[0-9]{9,15}$/.test(profilNoHp)) {
            setFieldErrors({ no_hp: ['Nomor HP / WhatsApp wajib berupa angka 9–15 digit.'] });
            setProfilMsg({ type: 'error', text: 'Mohon periksa kembali isian Nomor HP / WhatsApp.' });
            setProfilLoading(false);
            return;
        }

        try {
            const payload = isIdentityLocked
                ? { no_hp: profilNoHp }
                : {
                      nama: profilNama,
                      no_hp: profilNoHp,
                      nim: profilNim,
                      program_studi: profilProdi,
                      jurusan: profilJurusan,
                      angkatan: profilAngkatan,
                  };

            if (profilPassword) {
                payload.password = profilPassword;
                payload.password_confirmation = profilPasswordConfirmation;
            }

            const res = await api.put('/auth/profile', payload);
            if (res.data.success) {
                setProfilMsg({ type: 'success', text: res.data.message || 'Profil berhasil diperbarui!' });
                setProfilPassword('');
                setProfilPasswordConfirmation('');
                await fetchUser();
            }
        } catch (err) {
            if (err.response?.data?.errors) {
                setFieldErrors(err.response.data.errors);
            }
            setProfilMsg({
                type: 'error',
                text: err.response?.data?.message || 'Gagal memperbarui profil.',
            });
        } finally {
            setProfilLoading(false);
        }
    };

    if (!pendaftar) return null;

    const activeInputClass =
        'w-full py-2.5 px-3.5 rounded-xl bg-white border border-slate-300 text-xs sm:text-sm focus:border-[#3B996D] focus:ring-3 focus:ring-[#3B996D]/15 outline-none transition-all';

    return (
        <div className="space-y-3.5 sm:space-y-5">
            <div>
                <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
                    Profil Akun
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                    Data identitas akademik &amp; pengaturan kontak WhatsApp / kata sandi
                </p>
            </div>

            {!isProfileComplete && (
                <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                        <p className="font-bold">Lengkapi Identitas Akun &amp; Akademik Terlebih Dahulu</p>
                        <p className="text-[11px] leading-relaxed">
                            Isi NIM, Program Studi, Jurusan, Tahun Angkatan, dan No. HP sebelum mengunggah berkas persyaratan beasiswa. Setelah disimpan, data akademik dikunci otomatis.
                        </p>
                    </div>
                </div>
            )}

            {/* Locked Read-Only Identity Summary Card */}
            {isIdentityLocked && (
                <div className="bg-white shadow-2xs border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-emerald-100 text-[#1f5d40] flex items-center justify-center font-black text-sm shrink-0">
                                {pendaftar.nama ? pendaftar.nama.charAt(0).toUpperCase() : 'U'}
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                                    {pendaftar.nama}
                                </h2>
                                <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                                    {pendaftar.email}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">NIM</span>
                            <span className="font-bold text-slate-900 mt-0.5 block">{profil?.nim || '-'}</span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Angkatan</span>
                            <span className="font-bold text-slate-900 mt-0.5 block">{profil?.angkatan || '-'}</span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Program Studi</span>
                            <span className="font-bold text-slate-900 mt-0.5 block">{profil?.program_studi || '-'}</span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Jurusan</span>
                            <span className="font-bold text-slate-900 mt-0.5 block">{profil?.jurusan || '-'}</span>
                        </div>
                    </div>

                    <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 leading-relaxed">
                        Identitas akademik dikunci sesuai data seleksi &amp; SK. Hubungi pengurus UPZ apabila terdapat kesalahan penulisan.
                    </p>
                </div>
            )}

            {/* Editable Profile Card */}
            <div className="bg-white shadow-2xs border border-slate-200/90 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-slate-100 flex items-center gap-2.5">
                    <div className="p-2 bg-emerald-50 text-[#3B996D] rounded-xl shrink-0">
                        <User className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <div>
                        <h2 className="text-xs sm:text-sm font-bold text-slate-900">
                            {isIdentityLocked ? 'Kontak & Keamanan Akun' : 'Informasi Akun & Akademik'}
                        </h2>
                        <p className="text-[11px] text-slate-500">
                            {isIdentityLocked
                                ? 'Perbarui nomor WhatsApp aktif atau kata sandi akun Anda'
                                : 'Data resmi untuk proses seleksi dan penerbitan SK'}
                        </p>
                    </div>
                </div>

                {profilMsg && (
                    <div
                        className={`mx-4 mt-3.5 sm:mx-5 p-3 rounded-xl border text-xs flex items-center gap-2 ${
                            profilMsg.type === 'success'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-rose-50 border-rose-200 text-rose-700'
                        }`}
                    >
                        {profilMsg.type === 'success' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                        )}
                        <span>{profilMsg.text}</span>
                    </div>
                )}

                <form onSubmit={handleProfileUpdate} className="p-4 sm:p-5 space-y-4">
                    {!isIdentityLocked && (
                        <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1">
                                    <label className="block text-xs font-semibold text-slate-700">Nama Lengkap</label>
                                    <input
                                        type="text"
                                        required
                                        value={profilNama}
                                        onChange={(e) => setProfilNama(e.target.value)}
                                        className={activeInputClass}
                                    />
                                    {fieldErrors.nama && <p className="text-rose-600 text-[11px] font-medium">{fieldErrors.nama[0]}</p>}
                                </div>
                                <div className="space-y-1">
                                    <label className="block text-xs font-semibold text-slate-700">Alamat Email</label>
                                    <input
                                        type="email"
                                        disabled
                                        value={pendaftar?.email || ''}
                                        className="w-full py-2.5 px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs sm:text-sm text-slate-500 cursor-not-allowed outline-none"
                                    />
                                </div>
                            </div>

                            <div className="border-t border-slate-100 pt-3.5">
                                <div className="flex items-center gap-1.5 mb-3">
                                    <GraduationCap className="w-4 h-4 text-[#3B996D]" />
                                    <h3 className="text-xs font-bold text-slate-900">Identitas Akademik Mahasiswa</h3>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <label className="block text-xs font-semibold text-slate-700">
                                            NIM <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            maxLength={20}
                                            required
                                            value={profilNim}
                                            onChange={(e) => setProfilNim(e.target.value.replace(/[^0-9]/g, ''))}
                                            placeholder="Masukkan NIM"
                                            className={activeInputClass}
                                        />
                                        {fieldErrors.nim && <p className="text-rose-600 text-[11px] font-medium">{fieldErrors.nim[0]}</p>}
                                    </div>
                                    <div className="space-y-1">
                                        <label className="block text-xs font-semibold text-slate-700">
                                            Angkatan <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            maxLength={4}
                                            required
                                            value={profilAngkatan}
                                            onChange={(e) => setProfilAngkatan(e.target.value.replace(/[^0-9]/g, ''))}
                                            placeholder="Tahun masuk"
                                            className={activeInputClass}
                                        />
                                        {fieldErrors.angkatan && <p className="text-rose-600 text-[11px] font-medium">{fieldErrors.angkatan[0]}</p>}
                                    </div>
                                    <div className="col-span-2 sm:col-span-1 space-y-1">
                                        <label className="block text-xs font-semibold text-slate-700">
                                            Program Studi <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={profilProdi}
                                            onChange={(e) => setProfilProdi(e.target.value)}
                                            placeholder="Nama program studi"
                                            className={activeInputClass}
                                        />
                                        {fieldErrors.program_studi && <p className="text-rose-600 text-[11px] font-medium">{fieldErrors.program_studi[0]}</p>}
                                    </div>
                                    <div className="col-span-2 sm:col-span-1 space-y-1">
                                        <label className="block text-xs font-semibold text-slate-700">
                                            Jurusan <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={profilJurusan}
                                            onChange={(e) => setProfilJurusan(e.target.value)}
                                            placeholder="Nama jurusan"
                                            className={activeInputClass}
                                        />
                                        {fieldErrors.jurusan && <p className="text-rose-600 text-[11px] font-medium">{fieldErrors.jurusan[0]}</p>}
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    <div className="space-y-1">
                        <label className="block text-xs font-semibold text-slate-700">
                            Nomor HP / WhatsApp Aktif
                        </label>
                        <input
                            type="tel"
                            inputMode="numeric"
                            pattern="[0-9]{9,15}"
                            maxLength={15}
                            required
                            value={profilNoHp}
                            onChange={(e) => setProfilNoHp(e.target.value.replace(/[^0-9]/g, ''))}
                            placeholder="Masukkan nomor HP / WhatsApp"
                            className={activeInputClass}
                        />
                        {fieldErrors.no_hp && <p className="text-rose-600 text-[11px] font-medium">{fieldErrors.no_hp[0]}</p>}
                    </div>

                    <div className="border-t border-slate-100 pt-3.5 space-y-3">
                        <div className="flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-slate-500" />
                            <h3 className="text-xs font-bold text-slate-900">Ubah Kata Sandi (Opsional)</h3>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">Kata Sandi Baru</label>
                                <input
                                    type="password"
                                    placeholder="Kosongkan jika tidak diubah"
                                    value={profilPassword}
                                    onChange={(e) => setProfilPassword(e.target.value)}
                                    className={activeInputClass}
                                />
                                {fieldErrors.password && <p className="text-rose-600 text-[11px] font-medium">{fieldErrors.password[0]}</p>}
                            </div>
                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">Konfirmasi Kata Sandi</label>
                                <input
                                    type="password"
                                    placeholder="Ketik ulang kata sandi baru"
                                    value={profilPasswordConfirmation}
                                    onChange={(e) => setProfilPasswordConfirmation(e.target.value)}
                                    className={activeInputClass}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="pt-1 flex justify-end">
                        <button
                            type="submit"
                            disabled={profilLoading}
                            className="w-full sm:w-auto inline-flex justify-center items-center px-5 py-2.5 bg-[#1f5d40] hover:bg-[#164730] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors shadow-2xs disabled:opacity-60 cursor-pointer"
                        >
                            {profilLoading
                                ? 'Menyimpan...'
                                : isIdentityLocked
                                ? 'Simpan Perubahan'
                                : 'Simpan & Kunci Profil'}
                        </button>
                    </div>
                </form>
            </div>

            <div className="lg:hidden bg-white rounded-2xl border border-rose-200/80 p-4 flex items-center justify-between gap-3">
                <div>
                    <p className="text-xs font-bold text-slate-900">Keluar dari Akun</p>
                    <p className="text-[11px] text-slate-500">Akhiri sesi login Anda di perangkat ini.</p>
                </div>
                <button
                    type="button"
                    onClick={async () => {
                        await logout();
                        navigate('/login');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold rounded-xl transition-colors cursor-pointer shrink-0"
                >
                    <LogOut className="w-4 h-4" />
                    <span>Keluar</span>
                </button>
            </div>
        </div>
    );
};

export default Profile;
