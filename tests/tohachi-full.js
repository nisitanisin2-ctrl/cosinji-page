#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：本物の 全画面が 外れた とき（アプリの 切りかえ・画面を 消す・もどる）に、1回 さわるだけで もどれる こと（v846〜）。
//   node tests/tohachi-full.js      … 約1分
// さわる 画面の スマホとして 開き、本当に さわって たしかめる。
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
const CHROME = [process.env.CHROMIUM, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
let chromium;
try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { console.error('Playwright が見つかりません。'); process.exit(2); } }
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const serve = () => new Promise(ok => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.normalize(path.join(ROOT, p));
  if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1', () => ok(s)); });
let bad = 0; const errs = [], w = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`, t0 = Date.now();
  const br = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // 1つの 場面＝1つの ページ。log に ためて、あとで 順番に 出す
  const scene = async (name, vp, fn, init) => {
    const log = [name], check = (n, ok, d = '') => { if (!ok) bad++; log.push(`  ${ok ? '✓' : '✗'} ${n}${d !== '' ? '：' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); };
    const ctx = await br.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), p = await ctx.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => errs.push(e.message));
    await p.route(u => !u.href.startsWith(url), r => r.abort()); if (init) await p.addInitScript(init);
    // 絵は 描かない（計算と 画面の 部品だけ。はやく する）
    await p.addInitScript(() => { for (const [k, v] of Object.entries({ npc: false, frHelpN: 9, povCam: 1, rpTold2: true, rpTapTip: 9, eyeTold: true })) localStorage.setItem('tohachi_' + k, JSON.stringify(v)); for (const G of [WebGL2RenderingContext, WebGLRenderingContext]) for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (G.prototype[n]) G.prototype[n] = () => {}; });
    await p.goto(url + 'tohachi/?dbg3d#map', { waitUntil: 'commit' }); await p.waitForFunction(() => window.__m3d && window.__fr && window.__rp && __m3d.ed().ext, null, { timeout: 90000 });
    // なめらかな スクロールは 止める：Playwright が 押す 前に ページを 動かし、とちゅうで となりの ボタンを 押して しまう（v867）
    await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    const st = () => p.evaluate(() => { const F = __fr.FR, v = q => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }, m = document.querySelector('.stage-map .map'), r = m.getBoundingClientRect();
      return { fs: !!document.fullscreenElement, full: m.classList.contains('full') && Math.round(r.width) === innerWidth && Math.round(r.height) === innerHeight, on: F.on, rp: __rp.RPL.on, T: __rp.RPL.T, x: F.x, z: F.z, v: F.v, ask: v('#fsAsk'), btn: v('#frFull') }; });
    const until = async (f, ms = 15000) => { const e = Date.now() + ms; let s; do { s = await st(); if (f(s)) return s; await w(60); } while (Date.now() < e); return s; };
    const o = { p, st, until, check, tap: q => p.locator(q).first().tap(), at: (x, y) => p.touchscreen.tap(vp[0] * x, vp[1] * y), lose: () => p.evaluate(() => document.exitFullscreen()),
      // アプリの 切りかえ：見えなく なり、全画面が 外れ、もどって くる
      away: () => p.evaluate(async () => { let h = true; Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); await document.exitFullscreen().catch(() => {}); await new Promise(r => setTimeout(r, 150)); h = false; delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }),
      ride: async () => { await o.tap('#menuBtn'); await o.tap('#frBtn'); await o.tap('#frPickGo'); await until(s => s.on); await p.evaluate(() => { __fr.FR.v = 8; __fr.FR.hold = false; }); await w(250); return st(); } };
    try { await fn(o); } catch (e) { check('さいごまで 進んだ', false, String(e.message).slice(0, 200)); }
    await ctx.close(); return log;
  };
  const still = async o => { const a = await o.st(); await w(500); const b = await o.st(); return Math.hypot(a.x - b.x, a.z - b.z) < 1e-6 && a.v === b.v; }, moves = async (o, a) => { const b = await o.until(s => Math.hypot(a.x - s.x, a.z - s.z) > .3, 8000); return Math.hypot(a.x - b.x, a.z - b.z) > .3; };

  const ride = async o => {
    let s = await o.ride(); o.check('すべり 始めは 本物の 全画面・ボタンは 出さない', s.fs && s.full && s.on && !s.btn && !s.ask, s.fs);
    await o.lose(); s = await o.until(q => q.ask); o.check('外れても 画面 いっぱいの まま、止まって 待つ', !s.fs && s.full && s.on && s.ask && await still(o));
    await o.at(.15, .4); s = await o.until(q => q.fs && !q.ask); o.check('どこかを 1回 さわると 全画面に もどる', s.fs && s.full && !s.ask && s.on); o.check('同じ 所・同じ 速さから つづく', await moves(o, s) && s.v > 1, s.v.toFixed(1) + 'm/秒');
    await o.away(); s = await o.until(q => q.ask); o.check('アプリを 切りかえて もどった ときも 同じ', !s.fs && s.full && s.ask && await still(o));
    await o.tap('#fsAskGo'); s = await o.until(q => q.fs && !q.ask); o.check('「全画面で続ける」で もどる', s.fs && s.on);
    await o.lose(); await o.until(q => q.ask); await o.p.evaluate(() => { __fr.FR.v = 8; }); await o.tap('#fsAskNo'); s = await o.until(q => q.btn); o.check('「このまま続ける」：つづいて、「全画面」ボタンが 出る', !s.fs && s.full && !s.ask && s.btn && await moves(o, s));
    const box = await o.p.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), a = r('#frFull'), hit = b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; return { in: a.left >= 0 && a.right <= innerWidth && a.width > 30, hit: ['#frMini', '#frExit', '#frPinBtn', '#camBtn', '#gearBtn', '#frFold', '#frStick'].filter(q => hit(r(q))) }; });
    o.check('ボタンは ほかと 重ならない', box.in && !box.hit.length, box.hit.join());
    await o.away(); await w(300); s = await o.st(); o.check('このまま の あとは もう 聞かない', !s.ask && s.btn);
    await o.tap('#frFull'); s = await o.until(q => q.fs && !q.btn); o.check('ボタン 1つで 全画面・ボタンは 消える', s.fs && !s.btn);
    await o.lose(); await o.until(q => q.ask); await o.tap('#fsAskEnd'); s = await o.until(q => !q.on && !q.ask); o.check('「終了」で 終わり、もとの 画面に', !s.on && !s.full && !s.ask);
  };
  const key = async o => { await o.ride(); await o.lose(); await o.until(q => q.ask); await o.p.keyboard.press('ArrowLeft'); await o.p.keyboard.press('m'); let s = await o.st(); o.check('止まって いる 間、すべる 操作の キーは きかない', s.ask && await o.p.evaluate(() => __fr.FR.sx === 0));
    await o.p.keyboard.press('Enter'); s = await o.until(q => q.fs && !q.ask); o.check('Enter で 全画面に もどる', s.fs && s.on); await o.lose(); await o.until(q => q.ask); await o.p.keyboard.press('Escape'); s = await o.until(q => !q.on); o.check('Esc で 終わる', !s.on && !s.full && !s.ask);
    // リフトに 乗って いる 間
    await o.ride(); await o.p.evaluate(() => { __fr.board('lift2'); window.__cp = () => __m3d.camP().map(v => +v.toFixed(3)).join(); }); const cam = () => o.p.evaluate(() => __cp()); await w(1500); let c = await cam(); await w(600); const going = c !== await cam(); await o.lose(); await o.until(q => q.ask); c = await cam(); await w(700); const c1 = await cam(); o.check('リフトの 間も 止まって 待つ', going && c === c1, going ? '' : 'リフトが 動いて いない');
    await o.at(.5, .15); s = await o.until(q => q.fs && !q.ask); c = await cam(); await w(900); o.check('さわると 全画面で リフトの つづき', s.fs && s.on && c !== await cam()); await o.p.evaluate(() => __fr.stop()); await o.until(q => !q.on && !q.full);
    // リプレイ
    await o.ride(); await o.p.waitForFunction(() => __rp.fromRec(), null, { timeout: 30000 }); await o.p.evaluate(() => __rp.live()); /* 2秒ぶん たまってから（おそい 機械でも） */ s = await o.until(q => q.rp); o.check('リプレイが 始まる', s.rp); await o.lose(); s = await o.until(q => q.ask); const T0 = (await o.st()).T; await w(400); o.check('リプレイも 画面 いっぱいの まま 止まる', s.ask && s.full && (await o.st()).T === T0);
    await o.at(.5, .15); s = await o.until(q => q.fs && !q.ask); o.check('1回 さわると もどる', s.fs && s.rp); };
  const map = async o => {
    await o.tap('#fsBtn'); let s = await o.until(q => q.fs); o.check('地図の 全画面', s.fs && s.full); await o.lose(); s = await o.until(q => !q.full); o.check('自分で もどった ときは 小さい 地図に（前と 同じ）', !s.full && !s.fs);
    await o.tap('#fsBtn'); await o.until(q => q.fs); await o.away(); await w(300); s = await o.st(); o.check('アプリを 切りかえた ときは 画面 いっぱいの まま', s.full && !s.fs && !s.ask); await o.at(.5, .5); s = await o.until(q => q.fs); o.check('地図に さわると 全画面に もどる', s.fs && s.full);
    await o.away(); await w(300); await o.tap('#fsBtn'); await w(700); s = await o.st(); o.check('「縮小」は きちんと 小さく なる', !s.full && !s.fs);
    // 滑走を見る
    await o.p.evaluate(() => document.querySelector('#lvList button[data-id], .stage-side #lvList .chip').click()); await o.p.locator('.stage-map button:has-text("滑走を見る")').first().tap(); await o.p.waitForSelector('.map.pov3d #fsBtn', { state: 'visible', timeout: 15000 }).catch(() => {}); s = await o.st(); const up = () => o.p.evaluate(() => { const a = document.querySelector('.map.pov3d #fsBtn'), b = document.querySelector('#m3dNav [data-nav=in]'); return !!a && a.getClientRects().length > 0 && a.getBoundingClientRect().bottom <= b.getBoundingClientRect().top + 1; }); o.check('滑走を見る：小さい 画面でも「全画面」は ＋の 上に ある（上の 帯には 出さない）', await up() && !s.btn && !s.full);
    await o.tap('#fsBtn'); s = await o.until(q => q.fs && !q.btn); o.check('押すと 全画面・上の 帯には 出さない', s.fs && s.full && !s.btn); await o.away(); s = await o.until(q => q.btn); o.check('アプリを 切りかえて 外れた ときは、画面 いっぱいの まま 上の 帯に「全画面」が 出る', s.full && !s.fs && s.btn); await o.tap('#frFull'); s = await o.until(q => q.fs && !q.btn); o.check('押すと もどる', s.fs && s.full && !s.btn);
    await w(2700); await o.lose(); s = await o.until(q => !q.full); o.check('自分で もどった あとも ＋の 上に ある', await up() && !s.full && !s.btn); await o.tap('#fsBtn'); s = await o.until(q => q.fs); o.check('また 1回で 全画面', s.fs && s.full);
    // v867：やめて すぐ（まだ 全画面が 終わって いない うちに）また 押す
    for (const ms of [0, 30]) { await w(500); await o.p.evaluate(d => new Promise(ok => { const b = document.querySelector('#fsBtn'); b.click(); setTimeout(() => { b.click(); ok(); }, d); }), ms); await w(1300); s = await o.st(); o.check(`やめて ${ms}ミリ秒で また 押しても 本物の 全画面`, s.fs && s.full); } }; // 2.7秒：切りかえの すぐ あとに 外れた ときは「外れた」と みなす
  const phone = async o => { let s = await o.ride(); o.check('画面 いっぱいで すべる・ボタンも 待つ 画面も 出さない', s.full && !s.fs && !s.btn && !s.ask); await o.away(); await w(400); s = await o.st(); o.check('アプリを 切りかえても そのまま つづく', s.full && !s.ask && !s.btn && s.on); await o.tap('#frExit'); s = await o.until(q => !q.on); o.check('終わると もとの 画面', !s.full); };

  const jobs = [() => scene('すべって いる 間（たて 412）', [412, 800], ride), () => scene('すべって いる 間（よこ 860）', [860, 365], ride), () => scene('キー・リプレイ', [412, 800], key), () => scene('地図・滑走を見る', [412, 800], map),
    () => scene('せまい 画面（360）', [360, 640], ride), () => scene('全画面に できない ブラウザ（iPhone など）', [390, 780], phone, () => Object.defineProperty(Document.prototype, 'fullscreenEnabled', { configurable: true, get: () => false }))];
  const out = []; let i = 0; await Promise.all(Array.from({ length: 3 }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k](); } })); out.forEach(l => console.log(l.join('\n')));
  if (errs.length) bad++; console.log(`  ${errs.length ? '✗' : '✓'} ページの エラー：${errs.slice(0, 3).join(' / ') || 'なし'}`);
  await br.close(); srv.close(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
