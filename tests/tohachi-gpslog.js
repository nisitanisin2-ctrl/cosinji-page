#!/usr/bin/env node
// v888：現在地の 点を 出した まま に する・滑った ルートの 記録と 履歴。本物の 位置は 使わない（にせの GPS）。
// node tests/tohachi-gpslog.js
'use strict';
const path = require('path'), fs = require('fs'), assert = require('node:assert/strict');
const { chromium } = require('playwright'), { serve } = require('./tohachi-body');
(async () => {
  const root = path.join(__dirname, '..'), srv = await serve(root), origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const errors = [], ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), page = await ctx.newPage();
    page.setDefaultTimeout(60000); page.on('pageerror', e => errors.push(e.message));
    const out = []; await page.route(u => u.origin !== origin, r => { out.push(r.request().url()); r.abort(); });
    const src = fs.readFileSync(path.join(root, 'tohachi/map3d.js'), 'utf8');
    await page.route(origin + '/tohachi/map3d.js*', r => r.fulfill({ contentType: 'text/javascript', body: src.replace('powerPreference:"high-performance"});', '$& renderer.compile=()=>new Set();renderer.initTexture=renderer.render=()=>{};') }));
    await page.addInitScript(() => { if (location.protocol === 'about:') return;
      window.watches = 0; window.locks = 0; window.grant = sessionStorage.grant || 'prompt';
      navigator.geolocation.watchPosition = (ok, err) => { window.watches++; window.deny = () => err({ code: 1 }); return 5; }; navigator.geolocation.clearWatch = () => {};
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.locks++; const l = new EventTarget(); l.release = async () => { window.locks--; }; return l; } } });
      navigator.permissions.query = async () => ({ state: window.grant });
      if (!sessionStorage.set) { sessionStorage.set = 1; localStorage.setItem('tohachi_npc', 'false'); localStorage.setItem('tohachi_guide3d', 'true'); }
      // にせの 1日：リフトは 秒速 2.3m、コースは 左右に ふりながら。ゆれ 3〜5m、1秒に 1点
      window.day = (plan, seed = 7) => { let s = seed, t = 0, ex = 0, ey = 0, at = null; const G = __gps.G, M = G.mpp, a = [], rnd = () => (s = s * 16807 % 2147483647) / 2147483647, ga = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
        const along = (P, v, w, sp) => { let acc = 0; for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dy) * M;
          for (let q = 0; q < l; q += v, t++) { const k = q / l, o = w * Math.sin((acc + q) / 14) / l; ex = ex * .9 + ga() * 1.3; ey = ey * .9 + ga() * 1.3; a.push([P[i - 1][0] + dx * k - dy * o + ex / M, P[i - 1][1] + dy * k + dx * o + ey / M, t, sp ? v : undefined]); } acc += l; } };
        for (const [id, v, w, sp] of plan) { const P = G.lifts[id] || G.courses[id]; if (at) along([at, P[0]], 1.2, 0); t += 40; along(P, v, w || 0, sp); at = P[P.length - 1]; } return a; };
      window.code = a => a.flatMap(p => [Math.round(p[0] * 20), Math.round(p[1] * 20), Math.round(p[2] * 10), p[3] == null ? -1 : Math.round(p[3] * 10)]);
      window.feed = (a, t0) => { for (const p of a) { const ll = __gps.px2ll(p[0], p[1]); __gps.pos(ll[0], ll[1], 6, t0 + p[2] * 1000, p[3]); } };
    });
    const tap = s => page.locator(s).first().click(), /* tap だと、重い ときに 長押しに なって 押した ことに ならない */ ev = (f, a) => page.evaluate(f, a), vis = s => page.locator(s).first().waitFor({ state: 'visible' }), trk = () => ev(() => __gps.trk.st()), m3 = () => ev(() => __m3d.trk());
    const ready = async hash => { await page.goto('about:blank'); await page.goto(origin + '/tohachi/?dbg3d' + hash, { waitUntil: 'domcontentloaded' }); if (hash === '#map') await page.waitForFunction(() => window.__m3d && document.querySelector('#m3dMsg').hidden); };
    await ready('#map');
    // ① 記録を 読みとく：3本・リフト 4回・コースの 名前・高低差・はやさ
    const L = await ev(() => { const a = code(day([['lift1', 2.3], ['centerB', 9, 8, 1], ['lift4', 2.3], ['champion', 7, 6, 1], ['lift1', 2.3], ['lift2', 2.2], ['higashione', 8, 7]])), t = performance.now(), r = __gps.trk.look(a); return { ms: performance.now() - t, n: a.length / 4, kinds: [...new Set(r.segs.map(s => s.k))].sort(), ...r.sum }; });
    console.log('  読みとき', JSON.stringify(L));
    assert.deepEqual(L.runs.map(r => r.ids.join('+')), ['centerB', 'champion', 'higashione']); assert.deepEqual(L.lifts, { lift1: 2, lift4: 1, lift2: 1 }); assert.deepEqual(L.kinds, ['lift', 'move', 'run']);
    assert.ok(Math.abs(L.runs[0].top - 32) <= 2 && L.runs[0].drop > 200 && L.runs[0].drop < 260, '1本目 ' + JSON.stringify(L.runs[0])); assert.ok(L.runs[2].top > 20 && L.runs[2].top < 45, '速さの 値が ない 端末'); assert.ok(L.ms < 400, '速さ ' + L.ms);
    // 止まって いる だけ・リフトの 下を 滑りおりる：1本にも 乗車にも しない／する
    const S = await ev(() => { const G = __gps.G, d = id => day([[id, 1]]), still = code(d('lift1').map((p, i) => [700 + (i % 3) * .5, 370 + (i % 2) * .5, i])), P = G.lifts.lift1, down = code(Array.from({ length: 90 }, (_, i) => [P[1][0] + (P[0][0] - P[1][0]) * i / 89, P[1][1] + (P[0][1] - P[1][1]) * i / 89, i])); return [still, down].map(a => { const s = __gps.trk.look(a).sum; return [s.runs.length, Object.keys(s.lifts).length]; }); });
    assert.deepEqual(S, [[0, 0], [1, 0]]);
    console.log('✓ リフトと 滑走を 分ける・コースの 名前・高低差・最高速度');

    // ② ✕ は カードを しまうだけ。点は 出た まま
    await tap('#gpsBtn'); await ev(() => __gps.pos(...__gps.px2ll(733, 369), 8)); await page.waitForFunction(() => __m3d.trk().here); await vis('#gpsOff');
    await tap('#gpsX'); assert.equal(await page.isVisible('#gpsCard'), false); assert.equal((await m3()).here, true); assert.equal(await ev(() => document.querySelector('#gpsBtn').getAttribute('aria-pressed')), 'true');
    await ev(() => __gps.pos(...__gps.px2ll(700, 340), 8)); assert.equal(await page.isVisible('#gpsCard'), false, '位置が かわっても カードは 出ない'); assert.equal((await m3()).here, true);
    await tap('#tabbar button[data-tab=home]'); await tap('#tabbar button[data-tab=map]'); assert.equal((await m3()).here, true, 'ほかの 画面から もどっても');
    await tap('#gpsBtn'); await vis('#gpsCard'); await tap('#gpsOff'); assert.equal((await m3()).here, false); assert.equal(await ev(() => __gps.st().watch), false); assert.equal(await page.isVisible('#gpsCard'), false);
    console.log('✓ カードを とじても 現在地の 点は 出た まま・「現在地オフ」で 消える');

    // ③ 記録：始める → 画面を つけた まま → 暗い 画面 → とちゅうで 読みなおしても つづく → 終える
    await tap('#gpsBtn'); await ev(() => __gps.pos(...__gps.px2ll(733, 369), 8)); await tap('#trkGo'); await page.waitForFunction(() => window.locks === 1); assert.match(await page.innerText('#gpsBtn'), /記録中/); assert.equal(await page.isVisible('#trkLine'), true);
    await ev(() => { window.A = day([['lift1', 2.3], ['centerB', 9, 8, 1], ['lift4', 2.3]]); feed(A, Date.now() + 1000); }); const n1 = (await trk()).rec.n; assert.ok(n1 > 200 && n1 < 800, 'へらした 点の 数 ' + n1);
    await ev(() => __gps.pos(...__gps.px2ll(100, 100), 200)); await ev(() => __gps.pos(36, 135, 5)); assert.equal((await trk()).rec.n, n1, '誤差の 大きい 位置・スキー場の 外は 残さない');
    await tap('#trkDark'); await vis('#trkNight[open]'); await ev(() => { const x = document.querySelector('#tnX'); x.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); x.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); }); await page.waitForTimeout(1000); assert.equal(await ev(() => document.querySelector('#trkNight').open), true, '軽く さわっただけでは もどらない');
    await ev(() => document.querySelector('#tnX').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await page.waitForFunction(() => !document.querySelector('#trkNight').open);
    await ev(() => { sessionStorage.grant = 'granted'; dispatchEvent(new Event('pagehide')); }); await page.waitForTimeout(400); await ready('#map');
    await page.waitForFunction(() => __gps.trk.st().rec); assert.equal((await trk()).rec.n, n1, '読みなおした あとの つづき'); assert.equal(await page.isVisible('#gpsCard'), false);
    await ev(() => { const B = day([['champion', 7, 6, 1]], 11); feed(B, Date.now() + 4e6); }); await tap('#gpsBtn'); await tap('#trkGo'); await vis('#vDialog[open] .trk-nums');
    assert.match(await page.innerText('#vBody'), /センターB[\s\S]*チャンピオン[\s\S]*1号リフト 1回・4号リフト 1回/); assert.equal(await ev(() => window.locks), 0, '終えたら 画面を つけて おく のを やめる'); assert.equal((await trk()).rec, null);
    console.log('✓ 記録・画面を つけた まま・暗い 画面・読みなおしても つづく・終わると 1本ずつの 表');

    // ④ 履歴 → 3Dマップの 線 → 1本ずつ → とじる → 消す
    await ev(async () => { const a = code(day([['svl_rabbit', 2.3], ['sv_bear', 8, 6, 1]], 5)), id = Date.now() - 3 * 864e5; await __gps.trk.add(id, a, id + 18e5); });
    await tap('#vBody [data-trk=list]'); await page.waitForFunction(() => document.querySelectorAll('#vBody .v-row[data-trk^="o:"]').length === 2); assert.match(await page.innerText('#vBody .trk-nums'), /2\s*日\s*3\s*本/);
    await page.locator('#vBody .v-row[data-trk^="o:"]').first().click(); await tap('#vBody [data-trk$=":-1"]'); await vis('#trkBar'); let V = await m3(); assert.equal(V.segs.filter(s => s[0] === 'run').length, 2); assert.equal(V.here, true, 'ルートを 見る 間も 現在地'); assert.equal(await page.isVisible('#lvDock'), false);
    await tap('#trkBar [data-trk="s:1"]'); V = await m3(); assert.deepEqual(V.segs.filter(s => s[0] === 'run').map(s => s[1]), [1, .16]); assert.match(await page.innerText('#trkBar'), /1\/2[\s\S]*センターB/);
    await tap('#trkBar [data-trk="s:1"]'); await tap('#trkBar [data-trk="s:1"]'); assert.match(await page.innerText('#trkBar'), /全部/); const bb = await page.locator('#trkBar').boundingBox(); assert.ok(bb.x >= 0 && bb.x + bb.width <= 390, '帯が はみ出さない');
    await tap('#trkBar [data-trk=off]'); assert.equal((await m3()).segs, null); await vis('#lvDock');
    await tap('#menuBtn'); await tap('#mmTrack'); await vis('#vBody .v-row[data-trk^="o:"]'); await page.locator('#vBody .v-row[data-trk^="o:"]').nth(1).click(); await tap('#vBody [data-trk$=":-1"]'); await vis('#trkBar');
    await ev(() => document.querySelector('#frBtn').click()); assert.equal((await m3()).segs, null, 'ほかの ことを 始めたら 線は きえる'); await ready('#stamps');
    await tap('#stTrack'); await vis('#vBody .v-row[data-trk^="o:"]'); await page.locator('#vBody .v-row[data-trk^="o:"]').nth(1).click(); await tap('#vBody [data-trk^="d:"]'); assert.match(await page.innerText('#vBody [data-trk^="d:"]'), /本当に消す/); await tap('#vBody [data-trk^="d:"]');
    await page.waitForFunction(() => document.querySelectorAll('#vBody .v-row[data-trk^="o:"]').length === 1);
    console.log('✓ 履歴・3Dマップの 線・1本ずつ・消す');

    // ⑤ 動いて いない 記録は 残さない。許可を ことわられたら 記録も 始まらない。外へは なにも 送らない
    await ev(() => document.querySelector('#vDialog').close()); await tap('#tabbar button[data-tab=map]'); await page.waitForFunction(() => window.__m3d && document.querySelector('#m3dMsg').hidden); if (!(await page.isVisible('#gpsCard'))) await tap('#gpsBtn'); await ev(() => __gps.pos(...__gps.px2ll(733, 369), 8)); await tap('#trkGo'); await tap('#trkGo'); await page.waitForFunction(() => /残しませんでした/.test(document.querySelector('#toast').textContent));
    await tap('#trkGo'); await ev(() => window.deny()); assert.equal((await trk()).rec, null); await page.waitForFunction(() => window.locks === 0); await tap('#gpsX'); assert.equal(await ev(() => __gps.trk.on), false);
    await tap('#menuBtn'); await tap('#mmTrack'); await vis('#vBody .trk-nums'); assert.equal(await page.locator('#vBody .v-row[data-trk^="o:"]').count(), 1);
    assert.equal(out.filter(u => /[?&](lat|lon|q|query)=|3[45]\.\d{3}/.test(u)).length, 0, '位置を 外へ 送らない'); assert.deepEqual(errors, []);
    console.log('✓ 短い 記録・ことわられた とき・外へ 送らない');
    console.log('tohachi-gpslog：ぜんぶ 通りました');
  } finally { await browser.close(); srv.close(); }
})().catch(e => { console.error('✗', e.stack || e.message); process.exit(1); });
