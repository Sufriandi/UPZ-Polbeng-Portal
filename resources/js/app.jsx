import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import Footer from './components/Footer';

// Layouts
import DashboardLayout from './layouts/DashboardLayout';

// Public & Auth Pages
import Programs from './pages/Programs';
import ProgramDetail from './pages/ProgramDetail';
import ProgramRegistration from './pages/ProgramRegistration';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';

// Modular Portal Pages
import DashboardRedirect from './pages/DashboardRedirect';
import StatusSeleksi from './pages/applicant/StatusSeleksi';
import BerkasPersyaratan from './pages/applicant/BerkasPersyaratan';
import MonitoringDashboard from './pages/awardee/MonitoringDashboard';
import KegiatanAbsensi from './pages/awardee/KegiatanAbsensi';
import ArsipBerkas from './pages/awardee/ArsipBerkas';
import DataRekeningPenyaluran from './pages/awardee/DataRekeningPenyaluran';
import Profile from './pages/Profile';
import PengumumanDetail from './pages/PengumumanDetail';
import NotifikasiList from './pages/NotifikasiList';

const LegacyRegisterRedirect = () => {
    const { slug } = useParams();
    return <Navigate to={`/${slug}/register`} replace />;
};

const AppLayout = ({ children }) => {
    return (
        <div className="flex flex-col min-h-screen">
            <Navbar />
            <main className="flex-1 pb-12">
                {children}
            </main>
            <Footer />
        </div>
    );
};

const App = () => {
    return (
        <AuthProvider>
            <ToastProvider>
                <BrowserRouter>
                    <Routes>
                    {/* Public Catalog Routes */}
                    <Route
                        path="/"
                        element={
                            <AppLayout>
                                <Programs />
                            </AppLayout>
                        }
                    />
                    <Route path="/portal" element={<Navigate to="/" replace />} />

                    {/* Auth & Registration Routes */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/portal/login" element={<Navigate to="/login" replace />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/lupa-sandi" element={<Navigate to="/forgot-password" replace />} />
                    <Route path="/reset-password" element={<ResetPassword />} />

                    {/* Program Detail & Direct Registration Routes */}
                    <Route
                        path="/:slug"
                        element={
                            <AppLayout>
                                <ProgramDetail />
                            </AppLayout>
                        }
                    />
                    <Route
                        path="/:slug/register"
                        element={
                            <AppLayout>
                                <ProgramRegistration />
                            </AppLayout>
                        }
                    />
                    {/* Redirect legacy Indonesian slug */}
                    <Route path="/:slug/daftar" element={<LegacyRegisterRedirect />} />
                    <Route path="/portal/:slug/daftar" element={<LegacyRegisterRedirect />} />
                    <Route path="/portal/:slug/register" element={<LegacyRegisterRedirect />} />

                    {/* Protected Portal Dashboard Routes (Nested inside DashboardLayout) */}
                    <Route
                        element={
                            <ProtectedRoute>
                                <DashboardLayout />
                            </ProtectedRoute>
                        }
                    >
                        {/* Smart Redirectors */}
                        <Route path="/dashboard" element={<DashboardRedirect />} />
                        <Route path="/portal/dashboard" element={<Navigate to="/dashboard" replace />} />

                        {/* Applicant Phase Routes (English Slugs) */}
                        <Route path="/selection-status" element={<StatusSeleksi />} />
                        <Route path="/documents" element={<BerkasPersyaratan />} />

                        {/* Awardee Phase Routes (English Slugs) */}
                        <Route path="/monitoring" element={<MonitoringDashboard />} />
                        <Route path="/attendance" element={<KegiatanAbsensi />} />
                        <Route path="/attendance-history" element={<Navigate to="/attendance?tab=history" replace />} />
                        <Route path="/document-archive" element={<ArsipBerkas />} />
                        <Route path="/bank-disbursement" element={<DataRekeningPenyaluran />} />

                        {/* Common Profile & Notifications Routes */}
                        <Route path="/profile" element={<Profile />} />
                        <Route path="/notifications" element={<NotifikasiList />} />
                        <Route path="/notifications/:slug" element={<PengumumanDetail />} />

                        {/* Legacy & Alias Redirects */}
                        <Route path="/announcements" element={<Navigate to="/notifications?tab=announcements" replace />} />
                        <Route path="/pengumuman" element={<Navigate to="/notifications?tab=announcements" replace />} />
                        <Route path="/notifikasi" element={<Navigate to="/notifications" replace />} />
                        <Route path="/status-seleksi" element={<Navigate to="/selection-status" replace />} />
                        <Route path="/portal/status-seleksi" element={<Navigate to="/selection-status" replace />} />
                        <Route path="/berkas" element={<Navigate to="/documents" replace />} />
                        <Route path="/portal/berkas" element={<Navigate to="/documents" replace />} />
                        <Route path="/portal/monitoring" element={<Navigate to="/monitoring" replace />} />
                        <Route path="/kehadiran" element={<Navigate to="/attendance" replace />} />
                        <Route path="/portal/kehadiran" element={<Navigate to="/attendance" replace />} />
                        <Route path="/riwayat-kehadiran" element={<Navigate to="/attendance?tab=history" replace />} />
                        <Route path="/portal/riwayat-kehadiran" element={<Navigate to="/attendance?tab=history" replace />} />
                        <Route path="/arsip-berkas" element={<Navigate to="/document-archive" replace />} />
                        <Route path="/portal/arsip-berkas" element={<Navigate to="/document-archive" replace />} />
                        <Route path="/rekening-bantuan" element={<Navigate to="/bank-disbursement" replace />} />
                        <Route path="/portal/rekening-bantuan" element={<Navigate to="/bank-disbursement" replace />} />
                        <Route path="/profil" element={<Navigate to="/profile" replace />} />
                        <Route path="/portal/profil" element={<Navigate to="/profile" replace />} />
                    </Route>

                {/* Catch all fallback */}
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </BrowserRouter>
            </ToastProvider>
        </AuthProvider>
    );
};

// Capture global PWA install prompt early before React mounts
window.__upzDeferredInstallPrompt = window.__upzDeferredInstallPrompt || null;
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.__upzDeferredInstallPrompt = e;
    window.dispatchEvent(new Event('upz:pwa-prompt-ready'));
});
window.addEventListener('appinstalled', () => {
    window.__upzDeferredInstallPrompt = null;
    window.dispatchEvent(new Event('upz:pwa-installed'));
});

const root = document.getElementById('root');
if (root) {
    createRoot(root).render(<App />);
}

// Register PWA Service Worker
if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch((err) => {
            console.warn('PWA service worker registration failed:', err);
        });
    });
}
