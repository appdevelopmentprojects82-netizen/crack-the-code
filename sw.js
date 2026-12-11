// Keeps the game working offline once it has been opened.
// Change VERSION whenever you change a file, so phones fetch the new one.
const VERSION = 'ctcm-38';
const FILES = [
  './', 'index.html', 'style.css?v=38', 'sounds.js?v=38', 'ads.js?v=38', 'account.js?v=38', 'shop.js?v=38', 'server.js?v=38', 'leaderboard.js?v=38', 'tour.js?v=38', 'quest.js?v=38', 'game.js?v=38', 'extras.js?v=38', 'style.js?v=38', 'app.js?v=38',
  'manifest.json', 'art/splash.jpg', 'art/wood.jpg', 'art/coin.svg', 'art/fog.png', 'music/cipher-clock.mp3',
  'art/ui/chest.png', 'art/ui/chest-open.png', 'art/ui/coin.png', 'art/ui/daily.png', 'art/ui/free.png', 'art/ui/friends.png', 'art/ui/goals.png', 'art/ui/heart.png', 'art/ui/help.png',
  'art/ui/hint.png', 'art/ui/home.png', 'art/ui/leaderboard.png', 'art/ui/race.png', 'art/ui/settings.png', 'art/ui/shop.png', 'art/ui/targets.png', 'art/ui/wand.png',
  'art/world/1a.jpg', 'art/world/2a.jpg', 'art/world/3a.jpg', 'art/world/4a.jpg', 'art/world/5a.jpg', 'art/world/6a.jpg', 'art/world/7a.jpg', 'art/world/8a.jpg',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'pictures/1.jpg', 'pictures/2.jpg', 'pictures/3.jpg', 'pictures/4.jpg', 'pictures/5.jpg'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;   // online data (leaderboard, prices) is never cached
  // the page itself: always try the newest copy first, so updates show up on the next open
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(function (r) {
      const copy = r.clone();
      caches.open(VERSION).then(function (c) { c.put('./', copy); });
      return r;
    }).catch(function () { return caches.match(e.request, { ignoreSearch: true }).then(function (hit) { return hit || caches.match('./'); }); }));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }).then(function (hit) {
    return hit || fetch(e.request);
  }));
});
// tapping a "lives are full" notification opens the game
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function (list) {
    if (list.length) return list[0].focus();
    return self.clients.openWindow('./');
  }));
});
