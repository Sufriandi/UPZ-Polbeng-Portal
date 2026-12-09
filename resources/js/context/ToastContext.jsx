import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

let nextToastId = 1;

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);

    const removeToast = useCallback((id) => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
    }, []);

    const showToast = useCallback(
        ({ type = 'info', title, message, duration = 4500 }) => {
            const id = nextToastId++;
            setToasts((prev) => [...prev, { id, type, title, message }]);

            if (duration > 0) {
                setTimeout(() => {
                    removeToast(id);
                }, duration);
            }
        },
        [removeToast]
    );

    const styleMap = {
        success: {
            wrapper: 'bg-white border-emerald-200 text-slate-900 shadow-lg shadow-emerald-950/10',
            iconWrap: 'bg-emerald-50 text-emerald-600',
            Icon: CheckCircle2,
        },
        error: {
            wrapper: 'bg-white border-rose-200 text-slate-900 shadow-lg shadow-rose-950/10',
            iconWrap: 'bg-rose-50 text-rose-600',
            Icon: AlertCircle,
        },
        warning: {
            wrapper: 'bg-white border-amber-200 text-slate-900 shadow-lg shadow-amber-950/10',
            iconWrap: 'bg-amber-50 text-amber-600',
            Icon: AlertTriangle,
        },
        info: {
            wrapper: 'bg-white border-slate-200 text-slate-900 shadow-lg shadow-slate-950/10',
            iconWrap: 'bg-slate-100 text-slate-600',
            Icon: Info,
        },
    };

    return (
        <ToastContext.Provider value={{ showToast, removeToast }}>
            {children}

            <div
                aria-live="polite"
                className="fixed top-4 right-4 z-[80] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
            >
                {toasts.map((item) => {
                    const palette = styleMap[item.type] || styleMap.info;
                    const Icon = palette.Icon;

                    return (
                        <div
                            key={item.id}
                            role="alert"
                            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl border animate-upz-pop-in ${palette.wrapper}`}
                        >
                            <div className={`p-1.5 rounded-xl shrink-0 ${palette.iconWrap}`}>
                                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                            </div>
                            <div className="flex-1 min-w-0 pt-0.5">
                                {item.title && (
                                    <p className="text-xs sm:text-sm font-extrabold leading-snug text-slate-900">
                                        {item.title}
                                    </p>
                                )}
                                {item.message && (
                                    <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 leading-relaxed">
                                        {item.message}
                                    </p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => removeToast(item.id)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg transition cursor-pointer shrink-0"
                                aria-label="Tutup notifikasi"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
};

export const useToast = () => {
    const ctx = useContext(ToastContext);
    if (!ctx) {
        throw new Error('useToast harus digunakan di dalam ToastProvider.');
    }
    return ctx;
};
