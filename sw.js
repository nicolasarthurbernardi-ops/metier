/* metier — service worker
   Deixa o app abrir mesmo com a rede fraca. A vitrine e o login continuam
   vindo da rede quando ela está disponível; o que já foi visitado fica
   guardado como reserva. */

const VERSION = "metier-app-v10";
const CORE = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./auth.js",
  "./roles.js",
  "./lobby.js",
  "./cloud.js",
  "./estimate.js",
  "./studio.js",
  "./clients.js",
  "./ideas.js",
  "./members.js",
  "./pwa.js",
  "./manifest.webmanifest",
  "./assets/archivo-latin.woff2",
  "./assets/playfair-display-latin.woff2",
  "./assets/bebas-neue-latin.woff2",
  "./assets/space-mono-400-latin.woff2",
  "./assets/space-mono-700-latin.woff2",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/favicon-globe.svg",
  "./assets/hero-word-poster.jpg",
  "./assets/lobby-vorcaro-01.jpg",
  "./assets/lobby-vorcaro-02.jpg",
  "./assets/lobby-vorcaro-03.jpg",
  "./assets/lobby-vorcaro-04.jpg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) =>
        Promise.allSettled(
          CORE.map((url) =>
            cache.add(new Request(url, { cache: "reload" })).catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "metier:skip-waiting") self.skipWaiting();
});

const isAsset = (url) =>
  /\.(?:png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|mp4|webm)$/i.test(url.pathname);

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navegação: rede primeiro, app shell como reserva.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(VERSION).then((cache) => cache.put("./index.html", copy)).catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches.match("./index.html", { ignoreSearch: true }).then(
            (cached) =>
              cached ||
              new Response("metier está sem conexão. Abra novamente quando a rede voltar.", {
                status: 503,
                headers: { "content-type": "text/plain; charset=utf-8" }
              })
          )
        )
    );
    return;
  }

  // Imagens, fontes e vídeo: cache primeiro.
  if (isAsset(url)) {
    event.respondWith(
      caches.match(request, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(VERSION).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
      })
    );
    return;
  }

  // Código e CSS: rede primeiro para pegar a versão nova; cache como reserva.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: true }))
  );
});
