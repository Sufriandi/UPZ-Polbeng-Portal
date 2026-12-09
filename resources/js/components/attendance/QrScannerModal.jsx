import React, { useState, useEffect, useRef } from 'react';
import jsQR from 'jsqr';
import api from '../../services/api';
import useBodyScrollLock from '../../hooks/useBodyScrollLock';
import { X, QrCode, CheckCircle2, AlertCircle, ZoomIn, ZoomOut } from 'lucide-react';

const QrScannerModal = ({ isOpen, activity, onClose, onSuccess }) => {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const streamRef = useRef(null);
    const rafRef = useRef(null);
    const scannedLockRef = useRef(false);
    const zoomRef = useRef(1);
    const hardwareZoomRef = useRef({ supported: false, min: 1, max: 3 });

    const [zoom, setZoom] = useState(1);
    const [maxZoom, setMaxZoom] = useState(3);
    const [hardwareZoomActive, setHardwareZoomActive] = useState(false);
    const [cameraError, setCameraError] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState(null);
    const [successMsg, setSuccessMsg] = useState(null);

    const stopCamera = () => {
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
        }
    };

    const parseQrPayload = (rawText) => {
        const trimmed = (rawText || '').trim();
        if (!trimmed) return null;

        // Format JSON dari QR Admin: {"type":"UPZ_PRESENSI","aid":12,"slot":...,"token":"..."}
        if (trimmed.startsWith('{')) {
            try {
                const obj = JSON.parse(trimmed);
                if (obj && obj.aid && obj.slot && obj.token) {
                    return {
                        activity_id: Number(obj.aid),
                        slot: Number(obj.slot),
                        token: String(obj.token),
                    };
                }
            } catch (e) {
                return null;
            }
        }

        // Format payload terstruktur: "<activity_id>-<slot>-<token>"
        const parts = trimmed.split('-');
        if (parts.length === 3 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
            return {
                activity_id: Number(parts[0]),
                slot: Number(parts[1]),
                token: parts[2].trim(),
            };
        }

        return null;
    };

    const submitQrData = async (parsed) => {
        if (!parsed) {
            setErrorMsg('Format Kode QR tidak dikenali. Pastikan memindai QR Presensi resmi UPZ Polbeng.');
            return;
        }

        if (activity && Number(parsed.activity_id) !== Number(activity.id)) {
            setErrorMsg('Kode QR tersebut bukan untuk kegiatan yang sedang Anda pilih.');
            return;
        }

        setSubmitting(true);
        setErrorMsg(null);
        try {
            const res = await api.post('/attendances/scan-qr', {
                activity_id: parsed.activity_id,
                slot: parsed.slot,
                token: parsed.token,
            });
            if (res.data.success) {
                setSuccessMsg(res.data.message || 'Presensi QR Code berhasil dicatat!');
                stopCamera();
                onSuccess?.();
            }
        } catch (err) {
            setErrorMsg(err.response?.data?.message || 'Gagal memverifikasi Kode QR.');
            scannedLockRef.current = false;
        } finally {
            setSubmitting(false);
        }
    };

    const applyZoomLevel = async (nextZoom) => {
        const clamped = Math.min(maxZoom, Math.max(1, Number(nextZoom.toFixed(2))));
        setZoom(clamped);
        zoomRef.current = clamped;

        if (hardwareZoomRef.current.supported && streamRef.current) {
            const track = streamRef.current.getVideoTracks()[0];
            if (track) {
                try {
                    const targetHw = Math.min(hardwareZoomRef.current.max, Math.max(hardwareZoomRef.current.min, clamped));
                    await track.applyConstraints({ advanced: [{ zoom: targetHw }] });
                } catch (e) {
                    // Fallback ke zoom digital bila perangkat menolak applyConstraints
                    hardwareZoomRef.current.supported = false;
                    setHardwareZoomActive(false);
                }
            }
        }
    };

    useEffect(() => {
        if (!isOpen) {
            stopCamera();
            return;
        }

        scannedLockRef.current = false;
        zoomRef.current = 1;
        hardwareZoomRef.current = { supported: false, min: 1, max: 3 };
        setZoom(1);
        setMaxZoom(3);
        setHardwareZoomActive(false);
        setErrorMsg(null);
        setSuccessMsg(null);
        setCameraError(null);

        let cancelled = false;

        const scanFrame = () => {
            if (cancelled || scannedLockRef.current) return;
            const video = videoRef.current;
            const canvas = canvasRef.current;

            if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
                const vw = video.videoWidth;
                const vh = video.videoHeight;
                const currentZoom = zoomRef.current;
                const useDigitalCrop = !hardwareZoomRef.current.supported && currentZoom > 1;

                const sw = useDigitalCrop ? vw / currentZoom : vw;
                const sh = useDigitalCrop ? vh / currentZoom : vh;
                const sx = (vw - sw) / 2;
                const sy = (vh - sh) / 2;

                canvas.width = vw;
                canvas.height = vh;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                ctx.drawImage(video, sx, sy, sw, sh, 0, 0, vw, vh);
                const imageData = ctx.getImageData(0, 0, vw, vh);
                const code = jsQR(imageData.data, imageData.width, imageData.height, {
                    inversionAttempts: 'dontInvert',
                });

                if (code && code.data) {
                    const parsed = parseQrPayload(code.data);
                    if (parsed) {
                        scannedLockRef.current = true;
                        submitQrData(parsed);
                        return;
                    }
                }
            }
            rafRef.current = requestAnimationFrame(scanFrame);
        };

        const startCamera = async () => {
            try {
                if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                    setCameraError('Perangkat atau browser ini tidak mendukung akses kamera langsung. Pastikan mengakses melalui browser modern yang mengizinkan kamera.');
                    return;
                }
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: 'environment' },
                    audio: false,
                });
                if (cancelled) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }
                streamRef.current = stream;

                const track = stream.getVideoTracks()[0];
                const caps = track?.getCapabilities?.();
                if (caps?.zoom && typeof caps.zoom.max === 'number' && caps.zoom.max > 1) {
                    const capMax = Math.min(4, caps.zoom.max);
                    hardwareZoomRef.current = {
                        supported: true,
                        min: caps.zoom.min ?? 1,
                        max: capMax,
                    };
                    setMaxZoom(capMax);
                    setHardwareZoomActive(true);
                }

                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play();
                    rafRef.current = requestAnimationFrame(scanFrame);
                }
            } catch (err) {
                setCameraError('Tidak dapat mengakses kamera. Pastikan izin kamera telah diaktifkan pada pengaturan browser Anda.');
            }
        };

        startCamera();

        return () => {
            cancelled = true;
            stopCamera();
        };
    }, [isOpen]);

    useBodyScrollLock(Boolean(isOpen && activity));

    if (!isOpen || !activity) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[92vh] overflow-y-auto overscroll-contain border border-slate-200">
                <div className="px-4 py-3.5 sm:px-5 sm:py-4 bg-slate-900 text-white flex items-center justify-between sticky top-0 z-10">
                    <div className="flex items-center gap-2 min-w-0">
                        <QrCode className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                        <div className="min-w-0">
                            <h3 className="text-sm font-bold truncate">Scan QR Presensi Kegiatan</h3>
                            <p className="text-[11px] text-slate-300 truncate">{activity.title}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            stopCamera();
                            onClose();
                        }}
                        className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                        aria-label="Tutup Scanner QR"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                    {errorMsg && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {successMsg ? (
                        <div className="py-8 px-4 flex flex-col items-center justify-center text-center space-y-4">
                            <div className="relative flex items-center justify-center">
                                <span className="absolute w-20 h-20 rounded-full bg-emerald-400/25 animate-ping" />
                                <div className="relative w-16 h-16 rounded-full bg-emerald-100 border-2 border-emerald-500 flex items-center justify-center shadow-sm">
                                    <CheckCircle2 className="w-9 h-9 text-emerald-600" />
                                </div>
                            </div>
                            <div className="space-y-1.5 max-w-xs">
                                <h4 className="text-base font-extrabold text-slate-900">Presensi Berhasil!</h4>
                                <p className="text-xs text-slate-600 leading-relaxed">{successMsg}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => onClose?.()}
                                className="w-full max-w-xs py-2.5 px-5 rounded-xl bg-[#1f5d40] hover:bg-[#164730] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer shadow-sm"
                            >
                                Selesai &amp; Kembali
                            </button>
                        </div>
                    ) : (
                        <>
                            {submitting && (
                                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold text-center">
                                    Memverifikasi QR Presensi...
                                </div>
                            )}

                            <div className="space-y-3">
                                {cameraError ? (
                                    <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs text-center space-y-2">
                                        <AlertCircle className="w-7 h-7 mx-auto text-amber-600" />
                                        <p className="font-semibold leading-relaxed">{cameraError}</p>
                                    </div>
                                ) : (
                                    <>
                                        <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-square max-h-72 mx-auto flex items-center justify-center border border-slate-200">
                                            <video
                                                ref={videoRef}
                                                playsInline
                                        muted
                                        className="w-full h-full object-cover transition-transform duration-150 origin-center"
                                        style={{
                                            transform: !hardwareZoomActive && zoom > 1 ? `scale(${zoom})` : 'none',
                                        }}
                                    />
                                    <canvas ref={canvasRef} className="hidden" />
                                    <div className="absolute inset-8 border-2 border-emerald-400/80 rounded-2xl pointer-events-none" />
                                </div>

                                {/* Kontrol Zoom Kamera */}
                                <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 flex items-center gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => applyZoomLevel(zoom - 0.25)}
                                        disabled={zoom <= 1}
                                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                                        title="Perkecil Zoom"
                                    >
                                        <ZoomOut className="w-4 h-4" />
                                    </button>
                                    <input
                                        type="range"
                                        min="1"
                                        max={maxZoom}
                                        step="0.25"
                                        value={zoom}
                                        onChange={(e) => applyZoomLevel(parseFloat(e.target.value))}
                                        className="flex-1 accent-emerald-600 cursor-pointer"
                                        aria-label="Zoom Kamera"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => applyZoomLevel(zoom + 0.25)}
                                        disabled={zoom >= maxZoom}
                                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                                        title="Perbesar Zoom"
                                    >
                                        <ZoomIn className="w-4 h-4" />
                                    </button>
                                    <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-1 rounded-md min-w-[44px] text-center">
                                        {zoom.toFixed(1)}x
                                    </span>
                                </div>
                            </>
                        )}
                        <p className="text-[11px] text-slate-500 text-center">
                            Posisikan Kode QR Presensi di dalam kotak pemindai. Gunakan penggeser zoom bila jarak layar cukup jauh.
                        </p>
                    </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default QrScannerModal;
