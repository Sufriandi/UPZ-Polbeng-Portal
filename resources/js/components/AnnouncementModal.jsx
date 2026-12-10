import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Award,
    Calendar,
    Clock,
    Compass,
    HeartHandshake,
    Info,
    Sparkles,
    Trophy,
    CheckCircle2,
    Lock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export const getAnnouncementStorageKey = (pendaftaran, programLifecycle) => {
    if (!pendaftaran?.id || !programLifecycle?.announcement_at) return null;
    return `upz_announcement_seen_${pendaftaran.id}_${programLifecycle.announcement_at}`;
};

export const getAnnouncementOverlayState = ({ pendaftaran, programLifecycle, serverOffsetMs = 0 }) => {
    if (!pendaftaran || !programLifecycle?.is_eligible_for_announcement_modal || !programLifecycle?.announcement_at) {
        return { active: false, mode: null, remainingMs: 0, progressPct: 0, seenKey: null };
    }

    const announcementMs = Date.parse(programLifecycle.announcement_at);
    if (Number.isNaN(announcementMs)) {
        return { active: false, mode: null, remainingMs: 0, progressPct: 0, seenKey: null };
    }

    const countdownStartMs = programLifecycle.countdown_start_at
        ? Date.parse(programLifecycle.countdown_start_at)
        : announcementMs - 3600 * 1000;

    const syncedNowMs = Date.now() + serverOffsetMs;
    const seenKey = getAnnouncementStorageKey(pendaftaran, programLifecycle);

    if (syncedNowMs >= countdownStartMs && syncedNowMs < announcementMs) {
        const remainingMs = Math.max(0, announcementMs - syncedNowMs);
        const totalWindowMs = Math.max(1, announcementMs - countdownStartMs);
        const elapsedMs = Math.max(0, syncedNowMs - countdownStartMs);
        const progressPct = Math.min(100, Math.max(0, Math.round((elapsedMs / totalWindowMs) * 100)));
        return { active: true, mode: 'countdown', remainingMs, progressPct, seenKey };
    }

    if (syncedNowMs >= announcementMs) {
        if (pendaftaran.announcement_seen_at) {
            return { active: false, mode: null, remainingMs: 0, progressPct: 100, seenKey };
        }
        const alreadySeen = seenKey ? localStorage.getItem(seenKey) === '1' : false;
        if (!alreadySeen) {
            return { active: true, mode: 'reveal', remainingMs: 0, progressPct: 100, seenKey };
        }
    }

    return { active: false, mode: null, remainingMs: 0, progressPct: 0, seenKey };
};

const WAIT_MESSAGES = [
    {
        tag: 'Persiapan Pengumuman',
        text: 'Hasil seleksi akan terbuka secara serentak tepat pada waktu pengumuman tanpa perlu memuat ulang halaman.',
    },
    {
        tag: 'Integritas Seleksi',
        text: 'Setiap tahapan penilaian dievaluasi secara objektif oleh tim pewawancara dan panitia UPZ Politeknik Negeri Bengkalis.',
    },
    {
        tag: 'Tetap Tenang & Berdoa',
        text: 'Gunakan waktu hitung mundur ini untuk berdoa agar diberikan hasil terbaik dan keberkahan dalam studi Anda.',
    },
    {
        tag: 'Informasi Otomatis',
        text: 'Setelah hitungan mencapai 00:00:00, sistem akan otomatis mengambil keputusan resmi dan menampilkannya di layar.',
    },
];

const formatCountdown = (ms) => {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (val) => String(val).padStart(2, '0');
    return {
        hours: pad(hours),
        minutes: pad(minutes),
        seconds: pad(seconds),
    };
};

const InteractiveCanvasBackdrop = ({ variant }) => {
    const canvasRef = useRef(null);
    const mouseRef = useRef({ x: -9999, y: -9999, active: false });

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let animId = null;
        let width = (canvas.width = canvas.offsetWidth || window.innerWidth);
        let height = (canvas.height = canvas.offsetHeight || window.innerHeight);

        const handleResize = () => {
            if (!canvas) return;
            width = canvas.width = canvas.offsetWidth || window.innerWidth;
            height = canvas.height = canvas.offsetHeight || window.innerHeight;
        };

        const handleMove = (e) => {
            const rect = canvas.getBoundingClientRect();
            mouseRef.current = {
                x: e.clientX - rect.left,
                y: e.clientY - rect.top,
                active: true,
            };
        };

        const handleLeave = () => {
            mouseRef.current.active = false;
        };

        window.addEventListener('resize', handleResize);
        window.addEventListener('mousemove', handleMove, { passive: true });
        window.addEventListener('mouseleave', handleLeave);

        if (variant === 'confetti') {
            const palette = ['#10B981', '#F59E0B', '#34D399', '#FBBF24', '#38BDF8', '#FFFFFF'];
            const pieces = Array.from({ length: 110 }, (_, idx) => {
                const fromLeft = idx % 2 === 0;
                return {
                    x: fromLeft ? Math.random() * width * 0.25 : width - Math.random() * width * 0.25,
                    y: height * (0.55 + Math.random() * 0.35),
                    vx: (fromLeft ? 1 : -1) * (2 + Math.random() * 5.5),
                    vy: -(6 + Math.random() * 8),
                    w: 6 + Math.random() * 6,
                    h: 9 + Math.random() * 8,
                    rot: Math.random() * Math.PI * 2,
                    vRot: (Math.random() - 0.5) * 0.22,
                    color: palette[idx % palette.length],
                    alpha: 0.95,
                };
            });

            const drawConfetti = () => {
                ctx.clearRect(0, 0, width, height);
                pieces.forEach((p) => {
                    p.x += p.vx;
                    p.y += p.vy;
                    p.vy += 0.16;
                    p.vx *= 0.992;
                    p.rot += p.vRot;

                    if (p.y > height + 30) {
                        p.y = -20;
                        p.x = Math.random() * width;
                        p.vx = (Math.random() - 0.5) * 2.2;
                        p.vy = 1.8 + Math.random() * 2.6;
                    }

                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.rot);
                    ctx.globalAlpha = p.alpha;
                    ctx.fillStyle = p.color;
                    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
                    ctx.restore();
                });

                animId = requestAnimationFrame(drawConfetti);
            };

            drawConfetti();
        } else {
            const dotColors =
                variant === 'rose'
                    ? ['rgba(251,113,133,0.45)', 'rgba(251,191,36,0.3)', 'rgba(255,255,255,0.28)']
                    : ['rgba(52,211,153,0.55)', 'rgba(251,191,36,0.45)', 'rgba(255,255,255,0.35)'];

            const nodes = Array.from({ length: 46 }, (_, i) => ({
                x: Math.random() * width,
                y: Math.random() * height,
                vx: (Math.random() - 0.5) * 0.55,
                vy: (Math.random() - 0.5) * 0.55,
                r: 1.8 + Math.random() * 2.6,
                color: dotColors[i % dotColors.length],
            }));

            const drawNodes = () => {
                ctx.clearRect(0, 0, width, height);

                for (let i = 0; i < nodes.length; i++) {
                    const a = nodes[i];
                    if (mouseRef.current.active) {
                        const dx = mouseRef.current.x - a.x;
                        const dy = mouseRef.current.y - a.y;
                        const dist = Math.hypot(dx, dy);
                        if (dist > 0 && dist < 140) {
                            a.x -= (dx / dist) * 0.65;
                            a.y -= (dy / dist) * 0.65;
                        }
                    }

                    a.x += a.vx;
                    a.y += a.vy;
                    if (a.x < 0 || a.x > width) a.vx *= -1;
                    if (a.y < 0 || a.y > height) a.vy *= -1;

                    ctx.beginPath();
                    ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
                    ctx.fillStyle = a.color;
                    ctx.fill();

                    for (let j = i + 1; j < nodes.length; j++) {
                        const b = nodes[j];
                        const d = Math.hypot(a.x - b.x, a.y - b.y);
                        if (d < 120) {
                            ctx.beginPath();
                            ctx.moveTo(a.x, a.y);
                            ctx.lineTo(b.x, b.y);
                            ctx.strokeStyle =
                                variant === 'rose'
                                    ? `rgba(253, 164, 175, ${(1 - d / 120) * 0.16})`
                                    : `rgba(110, 231, 183, ${(1 - d / 120) * 0.22})`;
                            ctx.lineWidth = 1;
                            ctx.stroke();
                        }
                    }
                }

                animId = requestAnimationFrame(drawNodes);
            };

            drawNodes();
        }

        return () => {
            if (animId) cancelAnimationFrame(animId);
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseleave', handleLeave);
        };
    }, [variant]);

    return (
        <canvas
            ref={canvasRef}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
        />
    );
};

const AnnouncementModal = ({ serverOffsetMs, onSeenSaved }) => {
    const {
        pendaftar,
        profil,
        program,
        pendaftaran,
        penerimaBeasiswa,
        programLifecycle,
        status,
        isLulus,
        fetchUser,
    } = useAuth();
    const navigate = useNavigate();

    const [tick, setTick] = useState(0);
    const [tipIndex, setTipIndex] = useState(0);
    const [unlockDelayDone, setUnlockDelayDone] = useState(false);
    const [revealSecondsLeft, setRevealSecondsLeft] = useState(3);
    const [fetchingFinal, setFetchingFinal] = useState(false);
    const [hasFetchedOnDeadline, setHasFetchedOnDeadline] = useState(false);

    const overlayState = useMemo(
        () => getAnnouncementOverlayState({ pendaftaran, programLifecycle, serverOffsetMs }),
        [pendaftaran, programLifecycle, serverOffsetMs, tick]
    );

    useEffect(() => {
        setHasFetchedOnDeadline(false);
    }, [programLifecycle?.announcement_at]);

    useEffect(() => {
        if (!overlayState.active) return;

        const timer = setInterval(() => {
            setTick((prev) => prev + 1);
        }, 1000);

        return () => clearInterval(timer);
    }, [overlayState.active]);

    // Putar tips/quote otomatis saat countdown agar pengguna nyaman menunggu
    useEffect(() => {
        if (overlayState.mode !== 'countdown') return;
        const tipTimer = setInterval(() => {
            setTipIndex((prev) => (prev + 1) % WAIT_MESSAGES.length);
        }, 7000);
        return () => clearInterval(tipTimer);
    }, [overlayState.mode]);

    // Ambil status resmi terbaru dari server setiap kali memasuki Reveal Mode
    useEffect(() => {
        if (overlayState.mode !== 'reveal' || hasFetchedOnDeadline) return;

        setHasFetchedOnDeadline(true);
        setFetchingFinal(true);
        fetchUser()
            .catch(() => {})
            .finally(() => {
                setFetchingFinal(false);
            });
    }, [overlayState.mode, hasFetchedOnDeadline, fetchUser]);

    // Jeda wajib 3 detik sebelum tombol lanjut/tutup dapat diklik
    useEffect(() => {
        if (overlayState.mode !== 'reveal' || fetchingFinal) {
            setUnlockDelayDone(false);
            setRevealSecondsLeft(3);
            return;
        }

        setUnlockDelayDone(false);
        setRevealSecondsLeft(3);

        const countdownInterval = setInterval(() => {
            setRevealSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);

        const unlockTimer = setTimeout(() => {
            setUnlockDelayDone(true);
            setRevealSecondsLeft(0);
        }, 3000);

        return () => {
            clearInterval(countdownInterval);
            clearTimeout(unlockTimer);
        };
    }, [overlayState.mode, fetchingFinal]);

    if (!overlayState.active) return null;

    const isDitolak = ['Ditolak', 'Tidak Lolos', 'Tidak Lulus', 'Gugur'].includes(status);
    const digits = formatCountdown(overlayState.remainingMs);
    const activeTip = WAIT_MESSAGES[tipIndex];

    const ringRadius = 32;
    const ringCirc = 2 * Math.PI * ringRadius;
    const ringOffset = ringCirc - (overlayState.progressPct / 100) * ringCirc;

    const canvasVariant =
        overlayState.mode === 'reveal' && !fetchingFinal
            ? isLulus
                ? 'confetti'
                : isDitolak
                ? 'rose'
                : 'constellation'
            : 'constellation';

    const handleCloseAnnouncement = () => {
        if (!unlockDelayDone) return;
        if (overlayState.seenKey) {
            localStorage.setItem(overlayState.seenKey, '1');
        }
        api.post('/auth/announcement-seen').catch(() => {});
        onSeenSaved?.();
        if (isLulus) {
            navigate('/monitoring', { replace: true });
        } else {
            navigate('/selection-status', { replace: true });
        }
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Pengumuman Seleksi Beasiswa UPZ Polbeng"
            className="upz-announcement-overlay flex items-center justify-center p-3 sm:p-6 select-none"
        >
            {/* Latar Belakang Animasi Interaktif */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#071f14] via-[#0e3624] to-[#061810] pointer-events-none overflow-hidden">
                <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-emerald-400/15 blur-3xl animate-upz-float" />
                <div
                    className="absolute -bottom-28 -right-24 w-80 h-80 rounded-full bg-amber-400/15 blur-3xl animate-upz-float"
                    style={{ animationDelay: '1.8s' }}
                />
                {overlayState.mode === 'reveal' && !fetchingFinal && isLulus && (
                    <div
                        className="animate-upz-spin-slow"
                        style={{
                            position: 'absolute',
                            left: '50%',
                            top: '50%',
                            width: '900px',
                            height: '900px',
                            marginLeft: '-450px',
                            marginTop: '-450px',
                            background:
                                'conic-gradient(from 0deg, transparent 0deg, rgba(251,191,36,0.08) 20deg, transparent 40deg, transparent 90deg, rgba(52,211,153,0.08) 110deg, transparent 130deg, transparent 180deg, rgba(251,191,36,0.08) 200deg, transparent 220deg, transparent 270deg, rgba(52,211,153,0.08) 290deg, transparent 310deg)',
                        }}
                    />
                )}
                <InteractiveCanvasBackdrop variant={canvasVariant} />
            </div>

            {/* Kontainer Kartu Utama Tanpa Scroll */}
            <div className="relative z-10 w-full max-w-xl">
                {overlayState.mode === 'countdown' ? (
                    <div className="rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl px-5 py-5 sm:px-8 sm:py-7 text-center text-white space-y-4 animate-upz-pop-in relative overflow-hidden">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/35 text-amber-200 text-[11px] sm:text-xs font-bold tracking-wide">
                            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                            <span>Hitung Mundur Pengumuman Resmi</span>
                        </div>

                        {/* Ikon + Circular Progress Ring */}
                        <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
                            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                                <circle
                                    cx="40"
                                    cy="40"
                                    r={ringRadius}
                                    fill="none"
                                    stroke="rgba(255,255,255,0.14)"
                                    strokeWidth="5"
                                />
                                <circle
                                    cx="40"
                                    cy="40"
                                    r={ringRadius}
                                    fill="none"
                                    stroke="#34D399"
                                    strokeWidth="5"
                                    strokeLinecap="round"
                                    strokeDasharray={ringCirc}
                                    strokeDashoffset={ringOffset}
                                    style={{ transition: 'stroke-dashoffset 0.8s ease' }}
                                />
                            </svg>
                            <div className="absolute w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-lg flex items-center justify-center animate-upz-float">
                                <Clock className="w-6 h-6 text-white" />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <p className="text-[11px] sm:text-xs font-bold text-emerald-200 uppercase tracking-widest">
                                {program?.nama_program || 'Program Beasiswa UPZ Polbeng'}
                            </p>
                            <h2 className="text-xl sm:text-3xl font-black tracking-tight leading-tight">
                                Hasil Seleksi Segera Dibuka
                            </h2>
                        </div>

                        {/* Kotak Angka Hitung Mundur */}
                        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 max-w-sm mx-auto">
                            {[
                                { label: 'Jam', value: digits.hours, animKey: digits.hours },
                                { label: 'Menit', value: digits.minutes, animKey: digits.minutes },
                                { label: 'Detik', value: digits.seconds, animKey: `s-${digits.seconds}` },
                            ].map((unit) => (
                                <div
                                    key={unit.label}
                                    className="rounded-2xl bg-slate-950/50 border border-white/15 py-3 px-2 sm:py-4 shadow-inner relative overflow-hidden"
                                >
                                    <div
                                        key={unit.animKey}
                                        className="text-2xl sm:text-4xl font-black tracking-tight tabular-nums text-white animate-upz-tick"
                                    >
                                        {unit.value}
                                    </div>
                                    <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-200/80 mt-0.5">
                                        {unit.label}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Kartu Quote/Persiapan Interaktif */}
                        <div className="rounded-2xl bg-black/25 border border-white/10 px-4 py-3 text-left space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                                    {activeTip.tag}
                                </span>
                                <div className="flex items-center gap-1.5">
                                    {WAIT_MESSAGES.map((_, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => setTipIndex(idx)}
                                            aria-label={`Pesan ${idx + 1}`}
                                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                                idx === tipIndex ? 'w-5 bg-emerald-400' : 'w-1.5 bg-white/30 hover:bg-white/50'
                                            }`}
                                        />
                                    ))}
                                </div>
                            </div>
                            <p className="text-[11px] sm:text-xs text-emerald-50/90 leading-relaxed">
                                {activeTip.text}
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row items-center justify-between gap-1.5 pt-2 border-t border-white/15 text-[11px] text-emerald-100/85">
                            <span className="inline-flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                <span>{programLifecycle?.announcement_label}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 text-white/70">
                                <Lock className="w-3 h-3 text-amber-300 shrink-0" />
                                <span>Navigasi terkunci sementara</span>
                            </span>
                        </div>
                    </div>
                ) : fetchingFinal ? (
                    <div className="rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl p-7 sm:p-10 text-center text-white space-y-4 animate-upz-pop-in">
                        <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/30 border border-emerald-300/40 flex items-center justify-center">
                            <div className="w-8 h-8 border-4 border-white border-t-transparent rounded-full animate-spin" />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-lg sm:text-2xl font-extrabold">Membuka Hasil Pengumuman...</h2>
                            <p className="text-xs sm:text-sm text-emerald-100/80">
                                Menyinkronkan keputusan resmi seleksi Anda dari server UPZ Polbeng.
                            </p>
                        </div>
                    </div>
                ) : isLulus ? (
                    <div className="rounded-3xl bg-white text-slate-900 shadow-2xl border border-emerald-200 px-5 py-6 sm:px-8 sm:py-8 text-center space-y-4 animate-upz-pop-in relative overflow-hidden">
                        <div className="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-emerald-500 via-amber-400 to-emerald-600" />

                        <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
                            <span className="absolute inset-0 rounded-full bg-amber-400/25 animate-upz-pulse-ring" />
                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#1D6B48] to-emerald-500 shadow-xl shadow-emerald-600/30 flex items-center justify-center text-amber-300 animate-upz-float">
                                <Trophy className="w-9 h-9" />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <span className="relative overflow-hidden inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>PENGUMUMAN RESMI HASIL SELEKSI</span>
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
                                Selamat, Anda Dinyatakan LULUS!
                            </h2>
                            <p className="text-xs sm:text-sm font-bold text-[#1D6B48]">
                                {pendaftar?.nama} {profil?.nim ? `• ${profil.nim}` : ''}
                            </p>
                            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                                {pendaftaran?.catatan_admin ||
                                    `Selamat! Anda resmi ditetapkan sebagai penerima ${program?.nama_program || 'Beasiswa UPZ Politeknik Negeri Bengkalis'}.`}
                            </p>
                        </div>

                        {penerimaBeasiswa?.no_sk && (
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900 max-w-md mx-auto">
                                <p className="font-bold">Nomor SK: {penerimaBeasiswa.no_sk}</p>
                                {penerimaBeasiswa.tanggal_sk && (
                                    <p className="text-[11px] text-emerald-700 mt-0.5">
                                        Tanggal SK: {penerimaBeasiswa.tanggal_sk}
                                    </p>
                                )}
                            </div>
                        )}

                        <div className="pt-1">
                            {unlockDelayDone ? (
                                <button
                                    type="button"
                                    onClick={handleCloseAnnouncement}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl bg-[#1D6B48] hover:bg-[#145336] text-white text-sm font-extrabold shadow-lg shadow-emerald-700/25 transition cursor-pointer animate-upz-pop-in"
                                >
                                    <Award className="w-5 h-5" />
                                    <span>Masuk Dashboard Penerima Beasiswa</span>
                                </button>
                            ) : (
                                <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-slate-100 text-slate-500 text-xs font-bold">
                                    <Clock className="w-4 h-4 animate-spin" />
                                    <span>Tombol lanjut terbuka dalam {revealSecondsLeft} detik...</span>
                                </div>
                            )}
                        </div>
                    </div>
                ) : isDitolak ? (
                    <div className="rounded-3xl bg-white text-slate-900 shadow-2xl border border-rose-200 px-5 py-6 sm:px-8 sm:py-8 text-center space-y-4 animate-upz-pop-in relative overflow-hidden">
                        <div className="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-rose-500 via-amber-400 to-rose-500" />

                        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 animate-upz-float">
                            <HeartHandshake className="w-9 h-9" />
                        </div>

                        <div className="space-y-1.5">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-[11px] font-extrabold">
                                PENGUMUMAN RESMI HASIL SELEKSI
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
                                Terima Kasih Atas Partisipasi Anda
                            </h2>
                            <p className="text-xs sm:text-sm font-bold text-slate-700">
                                {pendaftar?.nama} {profil?.nim ? `• ${profil.nim}` : ''}
                            </p>
                            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                                {pendaftaran?.catatan_admin ||
                                    'Mohon maaf, pada periode seleksi ini Anda belum dapat ditetapkan sebagai penerima beasiswa. Tetap semangat untuk mengikuti seleksi periode berikutnya.'}
                            </p>
                        </div>

                        <div className="pt-1">
                            {unlockDelayDone ? (
                                <button
                                    type="button"
                                    onClick={handleCloseAnnouncement}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-extrabold shadow-lg transition cursor-pointer animate-upz-pop-in"
                                >
                                    <Compass className="w-5 h-5" />
                                    <span>Tutup & Lihat Status Seleksi</span>
                                </button>
                            ) : (
                                <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-slate-100 text-slate-500 text-xs font-bold">
                                    <Clock className="w-4 h-4 animate-spin" />
                                    <span>Tombol tutup tersedia dalam {revealSecondsLeft} detik...</span>
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="rounded-3xl bg-white text-slate-900 shadow-2xl border border-emerald-200 px-5 py-6 sm:px-8 sm:py-8 text-center space-y-4 animate-upz-pop-in">
                        <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#1D6B48]">
                            <Info className="w-8 h-8" />
                        </div>

                        <div className="space-y-1.5">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                                INFORMASI JADWAL PENGUMUMAN
                            </span>
                            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                                Pengumuman Sedang Diproses Panitia
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                                Waktu pengumuman telah tiba, namun penetapan hasil seleksi untuk akun Anda masih dalam tahap finalisasi oleh panitia UPZ. Silakan periksa kembali secara berkala.
                            </p>
                        </div>

                        <div className="pt-1">
                            {unlockDelayDone ? (
                                <button
                                    type="button"
                                    onClick={handleCloseAnnouncement}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-[#1D6B48] hover:bg-[#155438] text-white text-sm font-bold shadow-md transition cursor-pointer animate-upz-pop-in"
                                >
                                    <span>Saya Mengerti, Lanjut ke Dashboard</span>
                                </button>
                            ) : (
                                <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-slate-100 text-slate-500 text-xs font-bold">
                                    <Clock className="w-4 h-4 animate-spin" />
                                    <span>Tombol tutup tersedia dalam {revealSecondsLeft} detik...</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AnnouncementModal;
