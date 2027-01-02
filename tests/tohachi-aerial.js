#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：コースの 空撮（カードの「空撮で見る」。v893）を 本当に 押して たしかめる。
//   node tests/tohachi-aerial.js      … 約1分
//  カードの 4つの ボタンが どの 幅でも 切れない・押すと 飛ぶ（名前・長さ・いちばん 急な 所・到着の 字）・さわると その場で 止まる・「終了」と Esc・ぜんぶの コースで 地面に もぐらず ぐるぐる 回らない
'use strict';
const path = require('path'), B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, S = JSON.stringify;
const { chromium } = require('playwright');

(async () => {
  const srv = await B.serve(path.join(__dirname, '..')), url = `http://127.0.0.1:${srv.address().port}/`, errs = [];
  const br = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (w, h) => { const touch = w < 1200, ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: .5, serviceWorkers: 'block' }), g = await ctx.newPage(); g.on('pageerror', e => errs.push(e.message));
    await g.route(u => !u.href.startsWith(url), r => r.abort());
    await g.addInitScript(() => { for (const [k, v] of [['npc', false], ['frTold', true], ['lookTip', 9], ['hint3d', 9], ['guide3d', true]]) localStorage.setItem('tohachi_' + k, JSON.stringify(v)); });
    await g.goto(url + 'tohachi/?dbg3d#map', { waitUntil: 'domcontentloaded' }); await g.waitForFunction(() => window.__m3d && document.querySelector('#m3dMsg').hidden, null, { timeout: 60000 }); await g.waitForTimeout(500); return { g, close: () => ctx.close() }; };
  const W = (g, ms) => g.waitForTimeout(ms), cam = g => g.evaluate(() => { const c = __m3d.camAt(); return [...c.p, ...c.t]; }), far = (a, b) => Math.hypot(...a.slice(0, 3).map((v, i) => v - b[i])), press = (g, q) => g.evaluate(q => document.querySelector(q).click(), q);
  const pick = (g, id) => g.evaluate(id => { for (const b of document.querySelectorAll('#lvTabs button')) { b.click(); const c = document.querySelector(`#lvList .chip[data-id="${id}"]`); if (c) return c.click(); } throw Error(id); }, id);
  const fly = async g => { await press(g, '#mcActs [data-act=air]'); return g.waitForFunction(() => __m3d.air() && !document.querySelector('#runBar').hidden, null, { timeout: 8000 }).then(() => true, () => false); };
  const view = g => g.evaluate(() => { const v = q => { const e = document.querySelector(q), r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).visibility !== 'hidden'; }; return { /* 本当に 画面に 出て いるか（hidden の 印では なく） */ left: [...document.querySelectorAll('#map [hidden]')].filter(e => e.getClientRects().length).map(e => e.id || e.className), on: !!__m3d.air(), dot: __m3d.dot(), card: v('#mcCard'), end: v('#runEnd'), cap: v('#runBar') ? document.querySelector('#runName').textContent + '｜' + document.querySelector('#runSub').textContent : '', lit: __m3d.xp().lit }; });
  const go = (g, t) => g.evaluate(t => __m3d.air(t), t), still = async g => { let a = await cam(g); for (let i = 0; i < 40; i++) { await W(g, 120); const b = await cam(g); if (far(a, b) < .5) return b; a = b; } return a; };

  const phone = async () => { const { g, close } = await open(390, 760); await pick(g, 'centerD'); const frame = await still(g);
    for (const [w, h] of [[320, 568], [360, 640], [390, 760], [844, 390], [768, 1024], [1100, 800]]) { await g.setViewportSize({ width: w, height: h }); await W(g, 350);
      const r = await g.evaluate(() => [...document.querySelectorAll('#mcActs .mc-act')].map(b => { const s = b.querySelector('span'), q = s.getBoundingClientRect(), r = b.getBoundingClientRect(); return [s.textContent, s.scrollWidth <= s.clientWidth && q.width <= r.width && q.bottom <= r.bottom && r.height >= 40]; }));
      ok(`${w}×${h}：ボタンは 4つで、字が 切れない`, S(r.map(a => a[0])) === S(['空撮で見る', '滑走を見る', '自分で滑る', '斜度・下見']) && r.every(a => a[1]), S(r.filter(a => !a[1]))); }
    await g.setViewportSize({ width: 390, height: 760 }); await W(g, 400); await press(g, '#lvTabs button'); await pick(g, 'centerD'); const home = await still(g); ok('（用意）カメラは コース全体の ながめ', far(frame, home) < 2, far(frame, home).toFixed(1));
    ok('「空撮で見る」を 押すと 飛びはじめる', await fly(g)); const t = await g.evaluate(() => __m3d.air()); let v = await view(g);
    ok('すべる 人の 赤い 点と カードは 出ず、「終了」と 名前・長さが 出る', v.on && !v.dot && !v.card && v.end && /^センターDコース｜1,100m・最大22°$/.test(v.cap), S(v)); ok('コースは 光った まま', S(v.lit) === '["centerD"]', S(v.lit)); ok('長さは 10〜30秒', t.T >= 10 && t.T <= 30, t.T.toFixed(1) + '秒');
    const said = new Set(), pos = []; for (let k = .1; k < .98; k += .055) { await go(g, t.T * k); await W(g, 90); v = await view(g); said.add(v.cap.split('｜')[1]); pos.push(await cam(g)); }
    ok('いちばん 急な 所と、到着する 所を 知らせる', said.has('いちばん急な所　22°') && said.has('到着　東鉢のふもと・レストラン前'), S([...said])); ok('カメラは コースに そって 動く', pos.some(p => far(p, home) > 600) && pos.every((p, i) => !i || far(p, pos[i - 1]) > 1));
    await go(g, t.T - .2); await g.waitForFunction(() => !__m3d.air(), null, { timeout: 8000 }).catch(() => {}); await W(g, 400); v = await view(g); const e = await still(g); ok('おわると コース全体の ながめに 落ちついて、カードが もどる（ひとりでに すべり出さない）', !v.on && v.card && !v.cap && !v.dot && far(e, home) < 3, S([v, far(e, home).toFixed(1)]));
    await fly(g); await go(g, t.T * .5); await W(g, 250); await press(g, '#runEnd'); await W(g, 300); { const q = await view(g); ok('「終了」で コース全体へ もどり、名前と「到着」の 札も 消える', !q.on && !q.cap && !q.left.length && far(await still(g), home) < 3, S([q.cap, q.left])); }
    await fly(g); await go(g, t.T * .5); await W(g, 250); const r = await g.evaluate(() => { const r = document.querySelector('#map3d').getBoundingClientRect(); return [r.left + r.width * .5, r.top + r.height * .45]; }); await g.touchscreen.tap(...r); await W(g, 150); const a = await cam(g); await W(g, 700); const b = await cam(g); v = await view(g);
    ok('地図を さわると その場で 止まって、カードが もどる（札は 消える）', !v.on && v.card && !v.cap && !v.left.length && far(a, b) < 40 && far(b, home) > 300, S([far(a, b), far(b, home)].map(Math.round)));
    await fly(g); await go(g, t.T * .4); await W(g, 200); await press(g, '#tabbar button[data-tab="home"]'); await W(g, 400); await press(g, '#tabbar button[data-tab="map"]'); await W(g, 900); v = await view(g); ok('とちゅうで ほかの 画面へ 行って もどっても、地図と カードは ふつう', !v.on && v.card && !v.cap, S(v));
    await fly(g); await pick(g, 'centerB'); await W(g, 300); v = await view(g); ok('とちゅうで ほかの コースを えらぶと、その コースに ゆずる（前の コースの 札は のこらない）', !v.on && !v.cap && !v.left.length && S(v.lit) === '["centerB"]', S(v)); await close(); };

  const pc = async () => { const { g, close } = await open(1280, 800); await pick(g, 'centerA'); const home = await still(g); ok('広い 画面でも 飛ぶ', await fly(g)); await W(g, 300); await g.keyboard.press('Escape'); await W(g, 300); ok('Esc で やめる', !(await view(g)).on && far(await still(g), home) < 3); await close(); };

  // ぜんぶの コースの 道すじ（計算だけ）：地面から 30m 以上・向きは 1秒に 90°まで・はじめと おわりは つながる
  const all = async () => { const { g, close } = await open(390, 760); const R = await g.evaluate(() => { const ids = [...new Set([...document.querySelectorAll('#lvTabs button')].flatMap(b => { b.click(); return [...document.querySelectorAll('#lvList .chip[data-id]')].map(c => c.dataset.id); }))]; __m3d.home0(); const c0 = __m3d.camAt().p, out = [];
      for (const id of ids) { const t0 = performance.now(), R = __m3d.airPlan(id); if (!R) continue; const ms = performance.now() - t0, [px, py, pz, tx, ty, tz] = R.K; let low = 1e9, turn = 0, D = null; for (let k = 0; k < px.length; k++) { low = Math.min(low, py[k] - __m3d.gAny(px[k], pz[k])); const d = [tx[k] - px[k], ty[k] - py[k], tz[k] - pz[k]], l = Math.hypot(...d); d.forEach((_, i) => d[i] /= l); if (D) turn = Math.max(turn, Math.acos(Math.min(1, D[0] * d[0] + D[1] * d[1] + D[2] * d[2])) * 57.3 * 20); D = d; }
        out.push([id, Math.round(low), Math.round(turn), Math.round(Math.hypot(px[0] - c0[0], py[0] - c0[1], pz[0] - c0[2])), +ms.toFixed(1), [px, py, pz, tx, ty, tz].every(a => a.every(Number.isFinite))]); } return out; });
    ok('ぜんぶの コースに 空撮が ある', R.length >= 20 && R.every(r => r[5]), R.length + 'コース'); ok('地面から 30m 以上 はなれて 飛ぶ', R.every(r => r[1] >= 30), S(R.filter(r => r[1] < 45).map(r => r.slice(0, 2)))); ok('つづら折りでも ぐるぐる 回らない（1秒に 90°まで）', R.every(r => r[2] <= 90), S(R.filter(r => r[2] > 60).map(r => [r[0], r[2]]))); ok('いまの ながめから とばずに 入る', R.every(r => r[3] <= 2)); ok('道すじの 計算は 軽い', R.reduce((a, r) => a + r[4], 0) / R.length < 40, (R.reduce((a, r) => a + r[4], 0) / R.length).toFixed(1) + 'ms'); await close(); };

  const res = await Promise.allSettled([phone(), pc(), all()]); for (const r of res) if (r.status === 'rejected') { bad++; console.log('  ✗ とちゅうで 止まった：' + (r.reason && r.reason.stack || r.reason)); }
  ok('エラーなし', !errs.length, errs.slice(0, 3).join(' / ')); await br.close(); srv.close(); console.log(bad ? `✗ ${bad}件` : 'ぜんぶ ✓'); process.exit(bad ? 1 : 0);
})();
