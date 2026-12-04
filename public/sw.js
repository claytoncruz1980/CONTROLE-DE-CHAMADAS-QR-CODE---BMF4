/* Service worker do BMF4.
 * Guarda SÓ a "casca" do app (HTML, JS, CSS, ícones) para abrir rápido e instalar.
 * NUNCA guarda dados: chamadas à API (/api) e ao Supabase passam direto pela rede,
 * assim nada de aula, aluno ou presença fica "congelado" no aparelho. */
const VERSAO = 'bmf4-v14';
const CASCA = [
  '/',
  '/manifest.webmanifest',
  '/favicon.ico',
  '/logo.png',
  '/assets/abertura-cabeca.webp',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/favicon.svg',
];

const HASHED_ASSET_RE = /^\/assets\/.+-[A-Za-z0-9_-]{6,}\./;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSAO).then((c) => Promise.allSettled(CASCA.map((u) => c.add(u)))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;      // Supabase, CDNs: direto na rede
  if (url.pathname.startsWith('/api/')) return;          // APIs: direto na rede

  // Páginas: rede primeiro (deploy novo vale na hora); sem rede, abre a casca guardada
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((r) => {
        const copia = r.clone();
        caches.open(VERSAO).then((c) => c.put('/', copia)).catch(() => {});
        return r;
      }).catch(() => caches.match('/').then((r) => r || Response.error()))
    );
    return;
  }

  // Arquivos com hash do Vite (/assets/index-abc123.js): guardados para sempre
  if (HASHED_ASSET_RE.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((r) => {
        if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then((c) => c.put(req, copia)); }
        return r;
      }))
    );
    return;
  }

  // Ícones, imagem da abertura e manifesto: usa o guardado e atualiza em segundo plano
  e.respondWith(
    caches.match(req).then((hit) => {
      const rede = fetch(req).then((r) => {
        if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then((c) => c.put(req, copia)); }
        return r;
      }).catch(() => hit);
      return hit || rede;
    })
  );
});
