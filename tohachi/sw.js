// 東鉢ガイドの 控え（v726〜）。電波の 弱い ゲレンデでも 開けるように。
// 表電卓（../service-worker.js）とは 別の 名前（tohachi-）で 持つ。このフォルダ（scope）の 中だけを あつかう。
//  ・ページ本体（index.html・manifest）……… ネットワーク優先。つながれば いつも 新しく、電波が ないときだけ 控え
//  ・「?v=しるし」つきの 絵・CSS・JS（3D の 地形・写真、skins.css、3D の プログラム map3d.js）…… 控え優先。しるしは 中身で かわるので 古くならない。
//     新しい しるしを 取ったら、同じ ファイルの 古い しるしの 控えは 消す
//  ・しるしの ない 絵（ホームや 情報の 写真）……… 控えを すぐ 出して、裏で 新しく する
//  ・three.js（版が 決まって いる）・文字の データ（fonts.gstatic.com）…… 控え優先
//  ・天気などの API、動画（とびとびに 読む）、読みなおし（&r=）は さわらない（いつも ネットワーク）
const V = 'v1';
const PAGES = 'tohachi-pages-' + V, STATIC = 'tohachi-static-' + V, CDN = 'tohachi-cdn-' + V;
const KEEP = [PAGES, STATIC, CDN];
const SCOPE = new URL(self.registration.scope);
const SHELL = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
const CDN_HOSTS = ['cdn.jsdelivr.net', 'fonts.gstatic.com'];   // 文字の CSS（fonts.googleapis.com）は 中身の 見えない 返事なので 持たない（なければ 端末の 文字）

self.addEventListener('install', e => {
  e.waitUntil(caches.open(PAGES).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));   // ページは ネットワーク優先なので すぐ 入れかわって よい
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('tohachi-') && !KEEP.includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const inScope = u => u.origin === SCOPE.origin && u.pathname.startsWith(SCOPE.pathname);
const isPage = (req, u) => req.mode === 'navigate' || u.pathname === SCOPE.pathname || /\/index\.html$|\.webmanifest$/.test(u.pathname);
// ページの 控えは 1つの 名前で（#map や ?dbg3d が ついて いても 同じ ページ）
const pageKey = u => (u.pathname === SCOPE.pathname || u.pathname === SCOPE.pathname + 'index.html') ? SCOPE.href : u.origin + u.pathname;

async function networkFirst(req, u) {
  const key = pageKey(u), c = await caches.open(PAGES);
  try {
    const res = await fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' });
    if (res && res.ok) c.put(key, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    const hit = await c.match(key) || (req.mode === 'navigate' ? await c.match(SCOPE.href) : null);
    if (hit) return hit;
    throw err;
  }
}
async function cacheFirst(name, req, prune) {
  const c = await caches.open(name), hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) {
    await c.put(req, res.clone()).catch(() => {});
    if (prune) pruneOld(c, new URL(req.url)).catch(() => {});
  }
  return res;
}
async function pruneOld(c, u) {   // 同じ ファイルの 古い しるしを 消す
  for (const k of await c.keys()) { const ku = new URL(k.url); if (ku.pathname === u.pathname && ku.search !== u.search) await c.delete(k); }
}
async function staleWhileRevalidate(name, req, e) {
  const c = await caches.open(name), hit = await c.match(req);
  const net = fetch(req).then(res => { if (res && res.ok) return c.put(req, res.clone()).then(() => res); return res; });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  return net;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const u = new URL(req.url);
  if (inScope(u)) {
    if (isPage(req, u)) return e.respondWith(networkFirst(req, u));
    if (/\.(mp4|webm|mov)$/i.test(u.pathname) || u.searchParams.has('r') || u.pathname.endsWith('/sw.js')) return;
    if (u.searchParams.has('v')) return e.respondWith(cacheFirst(STATIC, req, true));
    return e.respondWith(staleWhileRevalidate(STATIC, req, e));
  }
  if (CDN_HOSTS.includes(u.hostname)) return e.respondWith(cacheFirst(CDN, req, false));
  // そのほか（天気の API・公式サイトなど）は さわらない
});

// ページから：見て いない タブの 写真も 先に 控えておく（電波の ある うちに）。{type:'warm', urls:[…]}
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'warm' && Array.isArray(d.urls)) e.waitUntil(warm(d.urls.slice(0, 300)));
});
async function warm(urls) {
  const c = await caches.open(STATIC);
  for (const s of urls) {
    try {
      const u = new URL(s, SCOPE.href);
      if (!inScope(u) || /\.(mp4|webm|mov)$/i.test(u.pathname) || await c.match(u.href)) continue;
      const res = await fetch(u.href, { credentials: 'same-origin' });
      if (res && res.ok) await c.put(u.href, res);
    } catch (err) { /* 電波が 切れたら つぎの 機会に */ }
  }
}
