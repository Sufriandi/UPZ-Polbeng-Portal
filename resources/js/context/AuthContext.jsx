import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

const DEFAULT_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 menit

export const AuthProvider = ({ children }) => {
    const [pendaftar, setPendaftar] = useState(null);
    const [profil, setProfil] = useState(null);
    const [program, setProgram] = useState(null);
    const [pendaftaran, setPendaftaran] = useState(null);
    const [penerimaBeasiswa, setPenerimaBeasiswa] = useState(null);
    const [warningLetters, setWarningLetters] = useState([]);
    const [programLifecycle, setProgramLifecycle] = useState(null);
    const [isLulus, setIsLulus] = useState(false);
    const [isProfileComplete, setIsProfileComplete] = useState(true);
    const [isIdentityLocked, setIsIdentityLocked] = useState(false);
    const [status, setStatus] = useState('Belum Mendaftar');
    const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState(30);
    const [token, setToken] = useState(localStorage.getItem('portal_token') || null);
    const [loading, setLoading] = useState(true);
    const lastActivityWriteRef = useRef(0);

    const clearSessionStorage = () => {
        localStorage.removeItem('portal_token');
        localStorage.removeItem('portal_pendaftar');
        localStorage.removeItem('portal_expires_at');
        localStorage.removeItem('portal_last_activity');
    };

    const forceExpireSession = useCallback(() => {
        clearSessionStorage();
        setToken(null);
        setPendaftar(null);
        setProfil(null);
        setProgram(null);
        setPendaftaran(null);
        setPenerimaBeasiswa(null);
        setWarningLetters([]);
        setProgramLifecycle(null);
        setIsLulus(false);
        if (!window.location.pathname.includes('/login')) {
            window.location.href = '/login';
        }
    }, []);

    const isSessionLocallyExpired = useCallback((timeoutMins = idleTimeoutMinutes) => {
        const storedToken = localStorage.getItem('portal_token');
        if (!storedToken) return false;

        const now = Date.now();
        const expiresAt = localStorage.getItem('portal_expires_at');
        if (expiresAt) {
            const expTime = Date.parse(expiresAt);
            if (!Number.isNaN(expTime) && now > expTime) {
                return true;
            }
        }

        const lastAct = Number(localStorage.getItem('portal_last_activity') || '0');
        const maxIdleMs = (timeoutMins || 30) * 60 * 1000 || DEFAULT_IDLE_TIMEOUT_MS;
        if (lastAct > 0 && now - lastAct > maxIdleMs) {
            return true;
        }

        return false;
    }, [idleTimeoutMinutes]);

    const saveAuthMeta = (data) => {
        if (data?.token) {
            localStorage.setItem('portal_token', data.token);
            setToken(data.token);
        }
        if (data?.expires_at) {
            localStorage.setItem('portal_expires_at', data.expires_at);
        }
        if (data?.idle_timeout_minutes) {
            setIdleTimeoutMinutes(data.idle_timeout_minutes);
        }
        localStorage.setItem('portal_last_activity', String(Date.now()));
    };

    const fetchUser = async () => {
        if (!localStorage.getItem('portal_token')) {
            setLoading(false);
            return;
        }

        if (isSessionLocallyExpired()) {
            forceExpireSession();
            setLoading(false);
            return;
        }

        try {
            const res = await api.get('/auth/me');
            if (res.data.success) {
                const data = res.data.data;
                setPendaftar(data.pendaftar);
                setProfil(data.profil || data.pendaftar?.profil || null);
                setProgram(data.program);
                setPendaftaran(data.pendaftaran);
                setPenerimaBeasiswa(data.penerima_beasiswa || null);
                setWarningLetters(data.warning_letters || []);
                setProgramLifecycle(data.program_lifecycle || null);
                setIsLulus(Boolean(data.is_lulus));
                setIsProfileComplete(Boolean(data.is_profile_complete));
                setIsIdentityLocked(Boolean(data.is_identity_locked));
                setStatus(data.status || 'Belum Submit');
                if (data.idle_timeout_minutes) {
                    setIdleTimeoutMinutes(data.idle_timeout_minutes);
                }
                localStorage.setItem('portal_pendaftar', JSON.stringify(data.pendaftar));
                if (!localStorage.getItem('portal_last_activity')) {
                    localStorage.setItem('portal_last_activity', String(Date.now()));
                }
            }
        } catch (err) {
            console.error('Gagal memuat profil pendaftar:', err);
            clearSessionStorage();
            setPendaftar(null);
            setProfil(null);
            setProgram(null);
            setPendaftaran(null);
            setPenerimaBeasiswa(null);
            setWarningLetters([]);
            setProgramLifecycle(null);
            setIsLulus(false);
            setToken(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUser();
    }, []);

    // Pantau aktivitas pengguna & batas waktu idle sesi login
    useEffect(() => {
        if (!token) return;

        if (!localStorage.getItem('portal_last_activity')) {
            localStorage.setItem('portal_last_activity', String(Date.now()));
        }

        const recordActivity = () => {
            const now = Date.now();
            if (now - lastActivityWriteRef.current > 15000) {
                lastActivityWriteRef.current = now;
                localStorage.setItem('portal_last_activity', String(now));
            }
        };

        const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
        events.forEach((evt) => window.addEventListener(evt, recordActivity, { passive: true }));

        const timer = setInterval(() => {
            if (isSessionLocallyExpired(idleTimeoutMinutes)) {
                api.post('/auth/logout').catch(() => {});
                forceExpireSession();
            }
        }, 30000);

        return () => {
            events.forEach((evt) => window.removeEventListener(evt, recordActivity));
            clearInterval(timer);
        };
    }, [token, idleTimeoutMinutes, isSessionLocallyExpired, forceExpireSession]);

    const login = async (email, password) => {
        try {
            const res = await api.post('/auth/login', { email, password });
            if (res.data.success) {
                saveAuthMeta(res.data.data);
                setPendaftar(res.data.data.pendaftar);
                setProgram(res.data.data.program);
                await fetchUser();
                return res.data;
            }
            throw new Error(res.data.message || 'Gagal masuk ke akun.');
        } catch (err) {
            throw new Error(err.response?.data?.message || err.message || 'Gagal masuk ke akun.');
        }
    };

    const register = async (payload) => {
        const res = await api.post('/auth/register', payload);
        if (res.data.success) {
            saveAuthMeta(res.data.data);
            setPendaftar(res.data.data.pendaftar);
            setProgram(res.data.data.program);
            await fetchUser();
            return res.data;
        }
        throw new Error(res.data.message || 'Pendaftaran akun gagal.');
    };

    const registerForProgram = async (slug, payload) => {
        const res = await api.post(`/auth/register/${slug}`, payload);
        if (res.data.success) {
            saveAuthMeta(res.data.data);
            setPendaftar(res.data.data.pendaftar);
            setProgram(res.data.data.program);
            await fetchUser();
            return res.data;
        }
        throw new Error(res.data.message || 'Pendaftaran akun gagal.');
    };

    const switchProgram = async (slug) => {
        const res = await api.post(`/auth/switch-program/${slug}`);
        if (res.data.success) {
            saveAuthMeta(res.data.data);
            setPendaftar(res.data.data.pendaftar);
            setProgram(res.data.data.program);
            await fetchUser();
            return res.data;
        }
        throw new Error(res.data.message || 'Gagal mendaftar ke program beasiswa.');
    };

    const logout = async () => {
        try {
            await api.post('/auth/logout');
        } catch (err) {
            // Abaikan error pada panggilan logout
        } finally {
            clearSessionStorage();
            setToken(null);
            setPendaftar(null);
            setProfil(null);
            setProgram(null);
            setPendaftaran(null);
            setPenerimaBeasiswa(null);
            setWarningLetters([]);
            setProgramLifecycle(null);
            setIsLulus(false);
            window.location.href = '/login';
        }
    };

    return (
        <AuthContext.Provider
            value={{
                user: pendaftar,
                pendaftar,
                profil,
                program,
                pendaftaran,
                penerimaBeasiswa,
                warningLetters,
                programLifecycle,
                isLulus,
                isProfileComplete,
                isIdentityLocked,
                status,
                hasFeatureAccess: () => true,
                token,
                loading,
                login,
                register,
                registerForProgram,
                switchProgram,
                logout,
                fetchUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
