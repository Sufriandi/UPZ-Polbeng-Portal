import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Footer from '../components/Footer';
import NotificationDropdown from '../components/NotificationDropdown';
import PwaInstallPrompt from '../components/PwaInstallPrompt';
import AnnouncementModal, { getAnnouncementOverlayState } from '../components/AnnouncementModal';
import {
    LayoutDashboard,
    Calendar,
    FileCheck,
    FileText,
    User,
    LogOut,
    Award,
    CreditCard
} from 'lucide-react';

const DashboardLayout = () => {
    const { pendaftar, program, pendaftaran, programLifecycle, isLulus, logout, fetchUser } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [overlayTick, setOverlayTick] = useState(0);

    const serverOffsetMs = useMemo(() => {
        if (!programLifecycle?.server_now) return 0;
        const parsed = Date.parse(programLifecycle.server_now);
        return Number.isNaN(parsed) ? 0 : parsed - Date.now();
    }, [programLifecycle?.server_now]);

    const overlayState = useMemo(
        () => getAnnouncementOverlayState({ pendaftaran, programLifecycle, serverOffsetMs }),
        [pendaftaran, programLifecycle, serverOffsetMs, overlayTick]
    );

    useEffect(() => {
        if (!programLifecycle?.announcement_at) return;
        const interval = setInterval(() => {
            setOverlayTick((v) => v + 1);
        }, 1000);
        return () => clearInterval(interval);
    }, [programLifecycle?.announcement_at]);

    // Sinkronkan status & jadwal dari server secara berkala tanpa perlu hard refresh
    useEffect(() => {
        if (!fetchUser || isLulus) return;

        const syncFromServer = () => {
            fetchUser().catch(() => {});
        };

        const pollInterval = setInterval(syncFromServer, 15000);
        const handleVisibility = () => {
            if (document.visibilityState === 'visible') {
                syncFromServer();
            }
        };

        window.addEventListener('focus', syncFromServer);
        document.addEventListener('visibilitychange', handleVisibility);

        return () => {
            clearInterval(pollInterval);
            window.removeEventListener('focus', syncFromServer);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [fetchUser, isLulus]);

    // Kunci scroll halaman di balik modal pengumuman/hitung mundur
    useEffect(() => {
        if (!overlayState.active) return;

        const prevHtmlOverflow = document.documentElement.style.overflow;
        const prevBodyOverflow = document.body.style.overflow;
        document.documentElement.style.overflow = 'hidden';
        document.body.style.overflow = 'hidden';

        return () => {
            document.documentElement.style.overflow = prevHtmlOverflow;
            document.body.style.overflow = prevBodyOverflow;
        };
    }, [overlayState.active]);

    const dashboardFallbackPath = isLulus && overlayState.mode === 'reveal' ? '/monitoring' : '/selection-status';

    useEffect(() => {
        if (overlayState.active && location.pathname !== dashboardFallbackPath) {
            navigate(dashboardFallbackPath, { replace: true });
        }
    }, [overlayState.active, location.pathname, dashboardFallbackPath, navigate]);

    useEffect(() => {
        const handleStatusUpdate = () => {
            if (fetchUser) fetchUser();
        };
        window.addEventListener('upz:status_updated', handleStatusUpdate);
        return () => window.removeEventListener('upz:status_updated', handleStatusUpdate);
    }, [fetchUser]);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const navItems = isLulus ? [
        {
            to: '/monitoring',
            label: 'Dashboard Monitoring',
            mobileLabel: 'Beranda',
            icon: LayoutDashboard,
        },
        {
            to: '/attendance',
            label: 'Kegiatan & Presensi',
            mobileLabel: 'Kegiatan',
            icon: Calendar,
        },
        {
            to: '/bank-disbursement',
            label: 'Rekening & Penyaluran',
            mobileLabel: 'Rekening',
            icon: CreditCard,
        },
        {
            to: '/document-archive',
            label: 'Arsip Berkas & SK',
            mobileLabel: 'Arsip',
            icon: FileCheck,
        },
        {
            to: '/profile',
            label: 'Profil Saya',
            mobileLabel: 'Profil',
            icon: User,
        },
    ] : [
        {
            to: '/selection-status',
            label: 'Status Seleksi',
            mobileLabel: 'Status',
            icon: LayoutDashboard,
        },
        {
            to: '/documents',
            label: 'Dokumen Persyaratan',
            mobileLabel: 'Berkas',
            icon: FileText,
        },
        {
            to: '/profile',
            label: 'Profil Saya',
            mobileLabel: 'Profil',
            icon: User,
        },
    ];

    if (!pendaftar) return null;

    return (
        <div className="bg-slate-50 min-h-screen flex flex-col">
            {/* Top Navbar */}
            <nav className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-14 sm:h-16 gap-2">
                        {/* Brand Header */}
                        <div className="flex items-center space-x-2.5 min-w-0 flex-1 pr-1">
                            <img src="/UPZ_polbeng.webp" alt="Logo UPZ" className="h-7 sm:h-8 w-auto shrink-0" />
                            <div className="flex flex-col justify-center min-w-0">
                                <span className="text-sm sm:text-lg font-extrabold text-[#1f5d40] leading-tight truncate">
                                    UPZ Polbeng
                                </span>
                                {program && (
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="text-[11px] sm:text-xs font-medium text-slate-500 truncate max-w-[200px] sm:max-w-[280px] md:max-w-none">
                                            {program.nama_program}
                                        </span>
                                        {isLulus && (
                                            <span className="hidden sm:inline-flex shrink-0 text-[10px] font-bold px-1.5 py-0.5 bg-emerald-100 text-emerald-800 rounded">
                                                Penerima Aktif
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Notification, User Identity & Logout */}
                        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
                            <div className={overlayState.active ? 'pointer-events-none opacity-60' : ''}>
                                <NotificationDropdown suppressToast={overlayState.active} />
                            </div>
                            <Link
                                to={overlayState.active ? '#' : '/profile'}
                                onClick={(e) => {
                                    if (overlayState.active) e.preventDefault();
                                }}
                                aria-disabled={overlayState.active}
                                className={`flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-3 pr-1 sm:pr-2 py-1 rounded-lg transition ${
                                    overlayState.active ? 'pointer-events-none opacity-60 cursor-default' : 'hover:bg-slate-50'
                                }`}
                                title="Profil Akun"
                            >
                                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-100 text-[#1f5d40] flex items-center justify-center font-extrabold text-xs sm:text-sm shrink-0">
                                    {pendaftar.nama ? pendaftar.nama.charAt(0).toUpperCase() : 'U'}
                                </div>
                                <div className="hidden sm:flex flex-col text-left">
                                    <span className="text-xs sm:text-sm font-semibold text-slate-900 leading-tight">
                                        {pendaftar.nama}
                                    </span>
                                    <span className="text-[10px] text-slate-500 leading-tight">{pendaftar.email}</span>
                                </div>
                            </Link>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="inline-flex items-center justify-center p-2 sm:px-3 sm:py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer gap-1.5"
                                title="Keluar Akun"
                                aria-label="Keluar Akun"
                            >
                                <LogOut className="w-4 h-4" />
                                <span className="hidden sm:inline">Keluar</span>
                            </button>
                        </div>
                    </div>
                </div>
            </nav>

            <AnnouncementModal
                serverOffsetMs={serverOffsetMs}
                onSeenSaved={() => setOverlayTick((v) => v + 1)}
            />

            {/* Main Wrapper: Desktop Sidebar + Content Column */}
            <div className="flex-1 flex max-w-7xl w-full mx-auto relative">
                {/* Desktop-Only Sidebar */}
                <aside className="hidden lg:flex lg:flex-col lg:justify-between lg:w-64 lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] bg-white border-r border-slate-200 flex-shrink-0">
                    <div className="p-5 flex-1 overflow-y-auto">
                        <nav className="space-y-1.5">
                            {navItems.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <NavLink
                                        key={item.to}
                                        to={item.to}
                                        className={({ isActive }) =>
                                            `w-full flex items-center px-3.5 py-2.5 rounded-xl font-bold text-sm transition-all duration-200 gap-3 cursor-pointer ${
                                                isActive
                                                    ? 'bg-[#3B996D] text-white shadow-xs'
                                                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                            }`
                                        }
                                    >
                                        {({ isActive }) => (
                                            <>
                                                <Icon
                                                    className={`w-5 h-5 transition-transform ${
                                                        isActive ? 'scale-105' : 'text-slate-400'
                                                    }`}
                                                />
                                                <span className="truncate">{item.label}</span>
                                            </>
                                        )}
                                    </NavLink>
                                );
                            })}
                        </nav>
                    </div>

                    <PwaInstallPrompt variant="sidebar" />

                    <div className="p-4 border-t border-slate-100 bg-slate-50/50">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <Award className="w-4 h-4 text-[#3B996D]" />
                            <span className="text-[11px] font-medium truncate">
                                {isLulus ? 'Penerima Beasiswa UPZ' : 'Calon Penerima Beasiswa'}
                            </span>
                        </div>
                    </div>
                </aside>

                {/* Right Content Column + Desktop Footer */}
                <div className="flex-1 min-w-0 flex flex-col justify-between pb-20 lg:pb-0">
                    <main className="px-3.5 pt-3.5 pb-4 sm:p-5 lg:p-8 flex-1">
                        <div className="lg:hidden mb-3.5">
                            <PwaInstallPrompt variant="mobile" />
                        </div>
                        <Outlet />
                    </main>
                    <div className="hidden lg:block">
                        <Footer />
                    </div>
                </div>
            </div>

            {/* Mobile Bottom Navigation Bar */}
            <nav
                aria-label="Navigasi Bawah Mobile"
                className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_18px_rgba(15,23,42,0.06)]"
            >
                <div className={`grid gap-1 ${navItems.length === 5 ? 'grid-cols-5' : 'grid-cols-3'}`}>
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        return (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                className={({ isActive }) =>
                                    `flex flex-col items-center justify-center py-0.5 rounded-xl transition-colors ${
                                        isActive
                                            ? 'text-[#1f5d40] font-bold'
                                            : 'text-slate-500 hover:text-slate-800 font-medium'
                                    }`
                                }
                            >
                                {({ isActive }) => (
                                    <>
                                        <span
                                            className={`px-3 py-1 rounded-full transition-colors ${
                                                isActive ? 'bg-emerald-100/90 text-[#1f5d40]' : 'bg-transparent'
                                            }`}
                                        >
                                            <Icon
                                                className={`w-[18px] h-[18px] ${
                                                    isActive ? 'stroke-[2.3]' : 'text-slate-400'
                                                }`}
                                            />
                                        </span>
                                        <span className="text-[10px] leading-tight truncate max-w-full mt-0.5">
                                            {item.mobileLabel}
                                        </span>
                                    </>
                                )}
                            </NavLink>
                        );
                    })}
                </div>
            </nav>
        </div>
    );
};

export default DashboardLayout;
