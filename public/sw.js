const CACHE_NAME = 'upz-portal-v2';
const PRECACHE_ASSETS = [
    '/UPZ_polbeng.webp',
    '/favicon.svg',
    '/favicon.ico'
];

// Install: Simpan aset ikon penting tanpa meng-cache HTML index lama
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(PRECACHE_ASSETS).catch((err) => {
                console.warn('Pre-caching assets failed:', err);
            });
        })
    );
    self.skipWaiting();
});

// Activate: Bersihkan seluruh cache versi lama (termasuk upz-portal-v1)
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// Fetch: Hindari cache HTML & bundle JS/CSS usang agar tidak terjadi layar putih setelah build baru
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    if (request.method !== 'GET' || url.pathname.startsWith('/api/')) {
        return;
    }

    // Navigasi HTML: selalu ambil dari network agar referensi hash Vite terbaru selalu dipakai
    if (request.mode === 'navigate') {
        event.respondWith(fetch(request));
        return;
    }

    // Aset build Vite (/build/...): Network First agar tidak pernah menyajikan bundle lama
    if (url.pathname.startsWith('/build/')) {
        event.respondWith(
            fetch(request)
                .then((networkResponse) => {
                    const contentType = networkResponse.headers.get('content-type') || '';
                    if (
                        networkResponse &&
                        networkResponse.status === 200 &&
                        networkResponse.type === 'basic' &&
                        !contentType.includes('text/html')
                    ) {
                        const responseToCache = networkResponse.clone();
                        caches.open(CACHE_NAME).then((cache) => {
                            cache.put(request, responseToCache);
                        });
                    }
                    return networkResponse;
                })
                .catch(() => caches.match(request))
        );
        return;
    }

    // Aset statis lain (gambar, ikon, font): Cache Fallback
    event.respondWith(
        caches.match(request).then((cachedResponse) => {
            const fetchPromise = fetch(request).then((networkResponse) => {
                if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
                    const responseToCache = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(request, responseToCache);
                    });
                }
                return networkResponse;
            }).catch(() => cachedResponse);

            return cachedResponse || fetchPromise;
        })
    );
});
