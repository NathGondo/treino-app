/* Treino Ativo: o app sempre tenta baixar a versão mais nova; sem internet, abre a cópia guardada.
   Este arquivo quase nunca muda. NÃO mexe nos dados do app (ficam no armazenamento do navegador). */
var CACHE = 'treino-app-v1';
var INDEX = './index.html';
var SHELL = ['./', INDEX, './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () {}); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function timeout(ms) { return new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); }); }

/* páginas: rede primeiro (versão nova); se a rede falhar ou demorar mais de 4 s, usa a cópia guardada */
function pageRequest(req) {
  return caches.open(CACHE).then(function (cache) {
    var net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
      if (res && res.ok) { cache.put(req.url, res.clone()); cache.put(INDEX, res.clone()); }
      return res;
    });
    return Promise.race([net, timeout(4000)]).catch(function () {
      return cache.match(req.url, { ignoreSearch: true }).then(function (hit) {
        return hit || cache.match(INDEX);
      }).then(function (hit) { return hit || net; });
    });
  });
}

/* ícones e manifesto: cópia guardada, atualizada em segundo plano */
function assetRequest(req) {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(function () { return hit; });
      return hit || net;
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(pageRequest(req)); return; }
  if (/\.(png|webmanifest|svg|ico)$/i.test(url.pathname)) { e.respondWith(assetRequest(req)); }
});
