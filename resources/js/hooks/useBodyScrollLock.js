import { useEffect } from 'react';

let lockCount = 0;
let savedStyles = null;

/**
 * Mengunci scroll halaman utama (html & body) selama overlay atau modal aktif,
 * mendukung pemakaian bertumpuk tanpa merusak pemulihan scroll asli.
 */
const useBodyScrollLock = (isLocked) => {
    useEffect(() => {
        if (!isLocked || typeof document === 'undefined') {
            return undefined;
        }

        const html = document.documentElement;
        const body = document.body;

        if (lockCount === 0) {
            savedStyles = {
                htmlOverflow: html.style.overflow,
                bodyOverflow: body.style.overflow,
                bodyOverscroll: body.style.overscrollBehavior,
            };
            html.style.overflow = 'hidden';
            body.style.overflow = 'hidden';
            body.style.overscrollBehavior = 'none';
        }

        lockCount += 1;

        return () => {
            lockCount = Math.max(0, lockCount - 1);
            if (lockCount === 0 && savedStyles) {
                html.style.overflow = savedStyles.htmlOverflow;
                body.style.overflow = savedStyles.bodyOverflow;
                body.style.overscrollBehavior = savedStyles.bodyOverscroll;
                savedStyles = null;
            }
        };
    }, [isLocked]);
};

export default useBodyScrollLock;
