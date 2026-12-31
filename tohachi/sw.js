// 東鉢ガイドの 控え（v726〜）。電波の 弱い ゲレンデでも すぐ 開けるように。
// 表電卓（../service-worker.js）とは 別の 名前（tohachi-）で 持つ。このフォルダ（scope）の 中だけを あつかう。
//  ・ページ本体（index.html・manifest）……… ネットワーク優先。つながれば いつも 新しい もの。
//     v863：電波が 弱い（返事が 来ない・とちゅうで 止まる）ときは、WAIT だけ 待って 控えを 出す。そのあと 届いた ページは、つぎに 開く ときの 控えに する。
//     SLOW より 長く かかったら、そのあと WEAK の 間は SOON しか 待たない（ゲレンデで 何度 開いても すぐ）。電波が もどれば、ふつうに もどる
//  ・「?v=しるし」つきの 絵・CSS・JS（3D の 地形・写真、skins.css、3D の プログラム map3d.js）…… 控え優先。しるしは 中身で かわるので 古くならない。
//     新しい しるしを 取ったら、同じ ファイルの 古い しるしの 控えは 消す
//  ・しるしの ない 絵（ホームや 情報の 写真）……… 控えを すぐ 出して、裏で 新しく する（電波が 弱い 間は 休む）
//  ・three.js（版が 決まって いる）・文字の データ（Google Fonts）…… 控え優先
//  ・動画（とびとびに 読む）、読みなおし（&r=）は さわらない（いつも ネットワーク）
const V = 'v1';
const PAGES = 'tohachi-pages-' + V, STATIC = 'tohachi-static-' + V, CDN = 'tohachi-cdn-' + V;
const KEEP = [PAGES, STATIC, CDN];
const SCOPE = new URL(self.registration.scope);
const SHELL = ['./manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
const CDN_HOSTS = ['cdn.jsdelivr.net', 'fonts.gstatic.com', 'fonts.googleapis.com'];
const WAIT = 3000, SLOW = 1500, SOON = 500, STOP = 40e3, WEAK = 30 * 60e3;   // ミリ秒
const PREV = '?prev', MARK = SCOPE.href + '?weak';   // PREV＝1つ 前の ページ、MARK＝さいごに 遅かった 時刻（どちらも PAGES の 中）
let weakNow = false;                                 // いま 電波が 弱い
const late = new Map();                              // 控えを 出した あとも まだ 待って いる ページ（key → 止める 道具）
// v875：裏での とりなおし（控えを もう 出した 絵）。返事が 来ないまま 6本 たまると、同じ サーバーへの つなぎ口が ふさがって、電波が もどっても 新しい ページを 取りに 行けない。
//  だから、つぎに ページを 開く ときと、電波が 弱いと わかった ときは、裏の 分を やめて 口を あける（また つぎの 機会に 取る）
const back = new Set(), stopBack = () => { for (const c of back) c.abort(); back.clear(); };
const inBack = (req, c, then) => { const ctl = new AbortController(), net = fetch(req, { signal: ctl.signal }); back.add(ctl);
  return { ctl, net, done: net.then(async res => { if (res && res.ok) { await c.put(req, res.clone()); if (then) await then(); } }).then(() => back.delete(ctl), () => back.delete(ctl)) }; };
//  控えの ない 絵や プログラムは、返事が まだ 1つも 来て いない ものの うち、もう 閉じた ページの 分と 3秒より 長く 待って いる 分だけ やめる（届きはじめた ものは さいごまで 取る）
const wait = new Map();   // 止める 道具 → { id：たのんだ ページ, t：時刻 }
const ask = (req, e) => { const ctl = new AbortController(), end = () => wait.delete(ctl); wait.set(ctl, { id: e.clientId, t: Date.now() }); const net = fetch(req, { signal: ctl.signal }); net.then(end, end); return net; };
const stopWait = async () => { for (const [ctl, o] of [...wait]) if (Date.now() - o.t > 3000 || !o.id || !await self.clients.get(o.id)) if (wait.delete(ctl)) ctl.abort(); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const quiet = p => p.then(() => {}, () => {});
const plain = r => r.redirected ? new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers }) : r;   // 別の 住所へ 送られた 返事は、そのままだと ページに 使えない

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    // さっき 読んだばかりの ページは、かわって いなければ 端末の 中の ものを 使う（もう いちど 落とさない）
    const get = async u => { const r = plain(await fetch(new Request(u, { cache: 'no-cache' }))); if (!r.ok) throw new Error(u); return r; };
    const page = await get('./'), c = await caches.open(PAGES);
    await savePage(SCOPE.href, page.clone(), await page.text());
    await Promise.race([Promise.all(SHELL.map(u => quiet(get(u).then(r => c.put(u, r))))), sleep(5000)]);   // アイコンが 来なくても、控えの 係は 働きはじめる
    await self.skipWaiting();   // ページは ネットワーク優先なので すぐ 入れかわって よい
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('tohachi-') && !KEEP.includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const inScope = u => u.origin === SCOPE.origin && u.pathname.startsWith(SCOPE.pathname);
const isPage = (req, u) => req.mode === 'navigate' || u.pathname === SCOPE.pathname || /\/index\.html$|\.webmanifest$/.test(u.pathname);
// ページの 控えは 1つの 名前で（#map や ?dbg3d が ついて いても 同じ ページ）
const pageKey = u => (u.pathname === SCOPE.pathname || u.pathname === SCOPE.pathname + 'index.html') ? SCOPE.href : u.origin + u.pathname;

// ページと 3D の プログラムは 組で 使う。新しい ページだけ 届いて プログラムが まだの ときの ために、そろって いた 前の ページを 1つだけ のこす
const js3d = text => { const m = /map3d\.js\?v=\w+/.exec(text); return m && new URL(m[0], SCOPE.href).href; };
const has = async url => !!await (await caches.open(STATIC)).match(url);
async function savePage(key, res, text) {
  const c = await caches.open(PAGES), old = await c.match(key);
  if (old) {
    const t = await old.clone().text(), j = js3d(t);
    if (t === text) return;
    if (j && await has(j)) await c.put(key + PREV, old);
  }
  await c.put(key, res);
}
async function savedPage(key) {
  const c = await caches.open(PAGES), now = await c.match(key); if (!now) return null;
  const j = js3d(await now.clone().text()); if (!j || await has(j)) return now;
  const prev = await c.match(key + PREV), k = prev && js3d(await prev.clone().text());
  return k && await has(k) ? prev : now;
}

async function networkFirst(req, u, e) {
  const key = pageKey(u), ctl = new AbortController(); let st = '';   // st＝返事の ようす（''＝まだ・ok＝さいごまで 届いた・ng＝つながらない）
  if (req.mode === 'navigate') { stopBack(); e.waitUntil(quiet(stopWait())); }
  if (late.has(key)) { late.get(key).abort(); late.delete(key); }   // 前に 開いた ときの 返事を 待ったままだと、つぎが その うしろに ならんで、電波が もどっても 進まない
  const net = fetch(u.href, { cache: 'no-cache', credentials: 'same-origin', signal: ctl.signal }).then(plain);
  // とちゅうで 止まる ことが あるので、さいごまで 届いてから わたす
  const full = net.then(async res => { const keep = res.clone(), text = await res.clone().text(); st = 'ok'; if (res.ok) e.waitUntil(quiet(savePage(key, keep, text))); return res; });
  e.waitUntil(full.catch(() => { st = 'ng'; }));
  const c = await caches.open(PAGES), hit = await savedPage(key) || (req.mode === 'navigate' ? await savedPage(SCOPE.href) : null);
  if (!hit) return net;   // はじめての ときは 待つ（届いた 所から 出す）
  const m = await c.match(MARK), weak = !!m && Date.now() - await m.text() < WEAK;
  e.waitUntil(sleep(SLOW).then(() => { weakNow = !st; if (weakNow) stopBack(); return st === 'ok' ? c.delete(MARK) : st ? 0 : c.put(MARK, new Response(String(Date.now()))); }).catch(() => {}));
  const res = await Promise.race([full.then(r => r.status < 500 ? r : null, () => null), sleep(weak ? SOON : WAIT)]);
  if (!res && !st) { weakNow = true; late.set(key, ctl); e.waitUntil(Promise.race([quiet(full), sleep(STOP)]).then(() => { ctl.abort(); if (late.get(key) === ctl) late.delete(key); })); }
  return res || hit;
}
async function cacheFirst(name, req, e, own) {
  const c = await caches.open(name), hit = await c.match(req);
  if (hit) return hit;
  // 新しい しるしの 絵が なかなか 来ない ときは、同じ 絵の 前の ものを 出す（大きさは ページが たしかめる。プログラムは しない）
  const old = own && !/\.js$/.test(new URL(req.url).pathname) ? await c.match(req, { ignoreSearch: true }) : null;
  if (!old) return (own ? ask(req, e) : fetch(req)).then(res => { if (res && res.ok) { const keep = res.clone(); e.waitUntil(quiet(c.put(req, keep).then(() => own && pruneOld(c, new URL(req.url))))); } return res; });
  const b = inBack(req, c, () => pruneOld(c, new URL(req.url))); e.waitUntil(b.done);
  const got = await Promise.race([b.net.then(r => r.ok ? r : null, () => null), sleep(weakNow ? SOON : WAIT)]);
  if (got) back.delete(b.ctl);   // 画面に わたした 分は、とちゅうで やめない
  return got || old;
}
async function pruneOld(c, u) {   // 同じ ファイルの 古い しるしを 消す
  for (const k of await c.keys(u.href, { ignoreSearch: true })) if (new URL(k.url).search !== u.search) await c.delete(k);
}
async function staleWhileRevalidate(name, req, e) {
  const c = await caches.open(name), hit = await c.match(req);
  if (hit) { if (!weakNow) e.waitUntil(inBack(req, c).done); return hit; }
  return ask(req, e).then(res => { if (res && res.ok) e.waitUntil(quiet(c.put(req, res.clone()))); return res; });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const u = new URL(req.url);
  if (inScope(u)) {
    if (isPage(req, u)) return e.respondWith(networkFirst(req, u, e));
    if (/\.(mp4|webm|mov)$/i.test(u.pathname) || u.searchParams.has('r') || u.pathname.endsWith('/sw.js')) return;
    if (u.searchParams.has('v')) return e.respondWith(cacheFirst(STATIC, req, e, true));
    return e.respondWith(staleWhileRevalidate(STATIC, req, e));
  }
  if (CDN_HOSTS.includes(u.hostname)) return e.respondWith(cacheFirst(CDN, req, e, false));
  // そのほか（公式サイトなど）は さわらない
});

// ページから：見て いない タブの 写真も 先に 控えておく（電波の ある うちに）。{type:'warm', urls:[…]}
//  v863：はじめて 開いた 日に、控えの 係が 働きだす 前に ページが 読んだ もの（3D の プログラム・地形など）も。端末の 中に あるので、もう いちど 落とさない
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'warm' && Array.isArray(d.urls)) e.waitUntil(warm(d.urls.slice(0, 300)));
});
async function warm(urls) {
  const c = await caches.open(STATIC);
  for (const s of urls) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), STOP);   // 1つが 止まっても つぎへ
    try {
      const u = new URL(s, SCOPE.href);
      if (!inScope(u) || isPage({}, u) || /\.(mp4|webm|mov)$|\/sw\.js$/i.test(u.pathname) || u.searchParams.has('r') || await c.match(u.href)) { clearTimeout(t); continue; }
      const res = await fetch(u.href, { credentials: 'same-origin', cache: 'force-cache', signal: ctl.signal });
      if (res && res.ok) { await c.put(u.href, res); if (u.searchParams.has('v')) await pruneOld(c, u); }
    } catch (err) { /* 電波が 切れたら つぎの 機会に */ }
    clearTimeout(t);
  }
}
