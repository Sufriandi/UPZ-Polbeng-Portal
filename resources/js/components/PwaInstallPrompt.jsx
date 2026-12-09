import React, { useState, useEffect } from 'react';
import { Smartphone, Download, X, Share, MoreVertical, Monitor } from 'lucide-react';

const PwaInstallPrompt = ({ variant = 'sidebar' }) => {
    const [deferredPrompt, setDeferredPrompt] = useState(() => window.__upzDeferredInstallPrompt || null);
    const [isDismissed, setIsDismissed] = useState(false);
    const [isInstalled, setIsInstalled] = useState(false);
    const [showGuideModal, setShowGuideModal] = useState(false);

    useEffect(() => {
        const checkStandalone = () =>
            window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

        if (checkStandalone()) {
            setIsInstalled(true);
        }

        const handleBeforeInstallPrompt = (e) => {
            e.preventDefault();
            window.__upzDeferredInstallPrompt = e;
            setDeferredPrompt(e);
        };

        const handleReady = () => {
            if (window.__upzDeferredInstallPrompt) {
                setDeferredPrompt(window.__upzDeferredInstallPrompt);
            }
        };

        const handleAppInstalled = () => {
            setIsInstalled(true);
            setDeferredPrompt(null);
            window.__upzDeferredInstallPrompt = null;
            setShowGuideModal(false);
        };

        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.addEventListener('upz:pwa-prompt-ready', handleReady);
        window.addEventListener('upz:pwa-installed', handleAppInstalled);
        window.addEventListener('appinstalled', handleAppInstalled);

        return () => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
            window.removeEventListener('upz:pwa-prompt-ready', handleReady);
            window.removeEventListener('upz:pwa-installed', handleAppInstalled);
            window.removeEventListener('appinstalled', handleAppInstalled);
        };
    }, []);

    const handleInstallClick = async () => {
        const promptEvent = deferredPrompt || window.__upzDeferredInstallPrompt;
        if (promptEvent) {
            try {
                promptEvent.prompt();
                const { outcome } = await promptEvent.userChoice;
                if (outcome === 'accepted') {
                    setIsInstalled(true);
                }
                setDeferredPrompt(null);
                window.__upzDeferredInstallPrompt = null;
                return;
            } catch (err) {
                // Fallback ke modal panduan manual
            }
        }
        setShowGuideModal(true);
    };

    if (isInstalled || isDismissed) {
        return null;
    }

    const guideModal = showGuideModal && (
        <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
            onClick={() => setShowGuideModal(false)}
        >
            <div
                className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4 text-slate-800"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-emerald-50 text-[#1f5d40]">
                            <Smartphone className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                                Pasang Aplikasi Portal UPZ
                            </h3>
                            <p className="text-xs text-slate-500">
                                Tambahkan ke layar beranda untuk akses cepat seperti aplikasi.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowGuideModal(false)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                        aria-label="Tutup panduan"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-slate-800">
                            <MoreVertical className="w-3.5 h-3.5 text-[#1f5d40]" />
                            <span>Android (Chrome / Edge)</span>
                        </div>
                        <p>Ketuk ikon titik tiga di pojok kanan atas browser, lalu pilih <strong>Tambahkan ke layar utama</strong> atau <strong>Instal aplikasi</strong>.</p>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-slate-800">
                            <Share className="w-3.5 h-3.5 text-[#1f5d40]" />
                            <span>iPhone / iPad (Safari)</span>
                        </div>
                        <p>Ketuk ikon <strong>Bagikan (Share)</strong> di bilah bawah Safari, lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.</p>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-slate-800">
                            <Monitor className="w-3.5 h-3.5 text-[#1f5d40]" />
                            <span>Komputer / Laptop (Chrome / Edge)</span>
                        </div>
                        <p>Klik ikon <strong>Instal / Unduh Aplikasi</strong> di sisi kanan bilah alamat browser atau melalui menu browser.</p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => setShowGuideModal(false)}
                    className="w-full py-2.5 rounded-xl bg-[#1f5d40] hover:bg-[#164730] text-white text-xs sm:text-sm font-bold transition cursor-pointer"
                >
                    Mengerti
                </button>
            </div>
        </div>
    );

    if (variant === 'mobile') {
        return (
            <>
                <div className="p-3 rounded-2xl bg-gradient-to-r from-[#174b33] to-[#23754e] text-white shadow-sm border border-emerald-500/30 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-2 bg-white/15 rounded-xl shrink-0">
                            <Smartphone className="w-4 h-4 text-white" />
                        </div>
                        <div className="min-w-0">
                            <h4 className="text-xs font-extrabold leading-tight truncate">
                                Pasang Aplikasi Portal UPZ
                            </h4>
                            <p className="text-[11px] text-emerald-100 truncate">
                                Akses lebih cepat dari layar beranda HP.
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={handleInstallClick}
                            className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-[#174b33] text-xs font-extrabold inline-flex items-center gap-1 shadow-xs transition cursor-pointer"
                        >
                            <Download className="w-3.5 h-3.5" />
                            <span>Pasang</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsDismissed(true)}
                            className="p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-white/10 transition cursor-pointer"
                            title="Tutup"
                            aria-label="Tutup pesan pasang aplikasi"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
                {guideModal}
            </>
        );
    }

    return (
        <>
            <div className="mx-3 my-2 p-3 bg-gradient-to-r from-emerald-800 to-green-700 text-white rounded-xl shadow-md border border-emerald-600/40 relative animate-in fade-in duration-300">
                <button
                    type="button"
                    onClick={() => setIsDismissed(true)}
                    className="absolute top-2 right-2 text-emerald-200 hover:text-white p-1 rounded-md cursor-pointer"
                    title="Tutup pesan"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
                <div className="flex items-start gap-2.5 pr-5">
                    <div className="p-1.5 bg-white/20 backdrop-blur-sm rounded-lg flex-shrink-0 mt-0.5">
                        <Smartphone className="w-4 h-4 text-white" />
                    </div>
                    <div>
                        <h4 className="text-xs font-bold leading-tight">Pasang Aplikasi di Layar</h4>
                        <p className="text-[10px] text-emerald-100 mt-0.5 leading-relaxed">
                            Akses portal lebih cepat dan stabil langsung dari layar beranda.
                        </p>
                        <button
                            type="button"
                            onClick={handleInstallClick}
                            className="mt-2 w-full py-1.5 px-3 bg-white hover:bg-emerald-50 text-emerald-800 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                        >
                            <Download className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Pasang Sekarang</span>
                        </button>
                    </div>
                </div>
            </div>
            {guideModal}
        </>
    );
};

export default PwaInstallPrompt;
