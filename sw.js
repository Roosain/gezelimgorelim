// Gezelim Görelim - Service Worker (PWA + bildirimler)
const CACHE = 'gg-v1';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });

// Ağ öncelikli: her zaman güncel sürüm, internet yoksa son kopya
self.addEventListener('fetch', e => {
    const r = e.request;
    if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(ch => ch.put(r, c)); return res; }).catch(() => caches.match(r)));
});

self.addEventListener('push', e => {
    let d = {}; try { d = e.data.json(); } catch (x) {}
    e.waitUntil((async () => {
        const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        if (wins.some(w => w.visibilityState === 'visible')) return; // uygulama açıkken uygulama içi bildirim yeter
        await self.registration.showNotification(d.title || 'Gezelim Görelim', {
            body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.game_id || 'gg', renotify: true, data: { url: self.registration.scope }
        });
    })());
});

self.addEventListener('notificationclick', e => {
    e.notification.close();
    const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
        const w = ws.find(x => x.url.startsWith(url));
        return w ? w.focus() : self.clients.openWindow(url);
    }));
});
