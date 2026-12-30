#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：ボタンが いつでも 効く こと（v855〜）を 本当に さわって たしかめる。
//   node tests/tohachi-press.js      … 約1分
//  おすすめルートの あとの「滑走を見る」・3D の 読みこみ中・円を 押した まま 2本目の 指・ホーム画面から 開いた iPhone の いちばん 上
'use strict';
const path = require('path'), B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, S = JSON.stringify;
const { chromium } = require('playwright');

(async () => {
  const srv = await B.serve(path.join(__dirname, '..')), url = `http://127.0.0.1:${srv.address().port}/`, errs = [];
  const br = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (tab, o = {}) => { const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: .5, serviceWorkers: 'block', ...o.ctx }), g = await ctx.newPage(); g.on('pageerror', e => errs.push(e.message)); const c = await ctx.newCDPSession(g);
    if (o.top) await c.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: o.top, topMax: o.top, bottom: 34, bottomMax: 34 } });
    await g.route(u => !u.href.startsWith(url), r => r.abort()); await g.addInitScript(() => { for (const [k, v] of [['npc', false], ['frTold', true], ['lookTip', 9], ['hint3d', 9]]) if (localStorage.getItem('tohachi_' + k) === null) localStorage.setItem('tohachi_' + k, JSON.stringify(v)); });
    if (o.hook) await o.hook(g); await g.goto(url + 'tohachi/?dbg3d' + tab, { waitUntil: 'domcontentloaded' }); return { g, c, close: () => ctx.close() }; };
  const ready = g => g.waitForFunction(() => window.__m3d && document.querySelector('#m3dMsg').hidden, null, { timeout: 60000 }), W = (g, ms) => g.waitForTimeout(ms);
  const at = (g, q) => g.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, q), tap = async (g, q) => { await g.evaluate(q => { const e = document.querySelector(q), r = e.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 80) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }, q); await W(g, 120); const p = await at(g, q); await g.touchscreen.tap(p.x, p.y); };
  const look = g => g.evaluate(() => { const a = __m3d.np.anim(); return { pov: !!document.querySelector('.map.pov3d'), kind: a && a.kind, name: document.querySelector('#runName').textContent }; });
  const seen = (g, ms = 12000) => g.waitForFunction(() => { const a = window.__m3d && __m3d.np.anim(); return a && a.kind === 'ski' && document.querySelector('.map.pov3d'); }, null, { timeout: ms }).then(() => true, () => false);
  const chip = (g, id) => g.evaluate(id => document.querySelector(`#lvList .chip[data-id="${id}"]`).click(), id), watch = g => tap(g, '#mcActs [data-act=watch]'), end = async g => { await tap(g, '#runEnd'); await W(g, 400); };

  const routes = async () => { // 練習 →「初心者のおすすめルート」→ マップで ルートが 動く →「滑走を見る」
    const { g, close } = await open('#play'); const kinds = [];
    await tap(g, '#stepRoute [data-step="1"]'); await ready(g); await g.waitForFunction(() => __m3d.np.anim(), null, { timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 4; i++) { const k = await g.evaluate(() => { const a = __m3d.np.anim(); if (a) { window.__a = a; a.k = .995; return a.kind; } return null; }); kinds.push(k); await g.waitForFunction(() => __m3d.np.anim() !== window.__a, null, { timeout: 15000 }).catch(() => {}); await g.waitForFunction(() => __m3d.np.anim(), null, { timeout: i < 3 ? 6000 : 10 }).catch(() => {}); }
    ok('おすすめルート：リフト → コースの 順に 2回 動く', S(kinds) === S(['ride', 'ski', 'ride', 'ski']), kinds.join(' → '));
    await watch(g); ok('ルートの あとに「滑走を見る」を 押すと、すべる 人を 近くで 見られる', await seen(g), S(await look(g))); await end(g); await watch(g); ok('終わらせて もう一度 押しても 見られる', await seen(g)); await end(g);
    await g.evaluate(() => document.querySelector('#tabbar [data-tab=play]').click()); await W(g, 300); await tap(g, '#stepRoute [data-step="3"]'); await g.waitForFunction(() => { const a = __m3d.np.anim(); return a && a.kind === 'ride'; }, null, { timeout: 20000 }).catch(() => {});
    await watch(g); const s = await seen(g), l = await look(g); ok('ルートが 動いて いる とちゅうでも 見られる（センターB）', s && /センターB/.test(l.name), S(l)); await end(g);
    // えらんで すぐ 押す：あとから 来る 早送りで はじめに もどされない
    await chip(g, 'centerC'); await W(g, 150); await watch(g); const a = await seen(g); await g.evaluate(() => { __m3d.np.anim().k = .4; }); await W(g, 1900); const k = await g.evaluate(() => { const a = __m3d.np.anim(); return a ? a.k : 0; }); ok('コースを えらんで すぐ「滑走を見る」：とちゅうで はじめに もどらない', a && k >= .4, k.toFixed(2)); await end(g);
    await chip(g, 'centerB'); ok('押さなければ、えらんだ コースを 上から 早送りで 見せる', await g.waitForFunction(() => { const a = __m3d.np.anim(); return a && a.kind === 'ski' && !document.querySelector('.map.pov3d'); }, null, { timeout: 12000 }).then(() => true, () => false)); await close(); };

  const busy = async () => { // 3D の 読みこみ中に 押す
    let go; const gate = new Promise(r => go = r), { g, close } = await open('#map/centerB', { hook: g => g.route('**/map3d.js*', async r => { await gate; r.continue(); }) }); await W(g, 500); await watch(g); await W(g, 80);
    const b = await g.evaluate(() => [document.querySelector('#mcActs [data-act=watch]').getAttribute('aria-busy'), (document.querySelector('.toast.on') || {}).textContent]); ok('3D の 読みこみ中に 押すと、待って いる ことが わかる', b[0] === 'true' && /読み込んでいます/.test(b[1]), S(b)); go();
    ok('用意が できたら ひとりでに 始まる', await seen(g, 60000)); ok('待って いる 印は 消える', await g.evaluate(() => !document.querySelector('#mcActs [aria-busy]'))); await close(); };

  const fingers = async () => { // 円を 押した まま、2本目の 指で 上の ボタン
    const { g, c, close } = await open('#map', { ctx: { viewport: { width: 844, height: 390 } } }); await ready(g); await g.evaluate(() => document.querySelector('#mapRun').click()); await g.waitForFunction(() => !document.querySelector('#frPick').hidden, null, { timeout: 60000 }); await W(g, 400); await g.evaluate(() => document.querySelector('#frPickGo').click()); await g.waitForFunction(() => __fr.FR.on, null, { timeout: 60000 }); await W(g, 800);
    await g.evaluate(() => { window.__ck = []; addEventListener('click', e => { const b = e.target.closest('button'); if (b) __ck.push(b.id); }); }); const T = (type, p) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p }), s = { ...await at(g, '#frStick'), id: 1 }, k = { ...await at(g, '#camBtn'), id: 2 }, cam = () => g.evaluate(() => document.querySelector('#camBtn').getAttribute('aria-label')), c0 = await cam();
    await T('touchStart', [s]); await W(g, 120); await T('touchStart', [s, k]); await W(g, 90); await T('touchEnd', [k]); await W(g, 700); const c1 = await cam(), hold = await g.evaluate(() => document.querySelector('#frStick').classList.contains('on')); ok('曲がる 円を 押した まま、ほかの 指で「見る位置」が 押せる', c0 !== c1 && hold, `${c0} → ${c1}`);
    const j = { ...await at(g, '#jumpPad'), id: 3 }; await T('touchStart', [s, j]); await W(g, 90); await T('touchEnd', [j]); await W(g, 500); const n = await g.evaluate(() => __ck.join()); ok('1回 さわって 1回だけ 押した ことに なる（ジャンプは 二重に ならない）', n === 'camBtn', n); await T('touchEnd', [s]); await W(g, 200);
    await g.touchscreen.tap(k.x, k.y); await W(g, 500); ok('指 1本でも 1回だけ', await g.evaluate(() => __ck.join()) === 'camBtn,camBtn', await cam()); await close(); };

  const top = async () => { // ホーム画面から 開いた iPhone：時計の 帯（59px）の 分、ページが 見出しの うしろに かくれない
    const { g, close } = await open('#home', { top: 59 }); await W(g, 600); const L = []; for (const t of ['home', 'play', 'plan', 'info', 'map']) { await g.evaluate(t => document.querySelector(`#tabbar button[data-tab=${t}]`).click(), t); await W(g, 350);
      L.push(...await g.evaluate(t => { scrollTo(0, 0); const o = []; for (const e of document.querySelectorAll('button,a[href],select')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.top > 200 || r.bottom < 0 || getComputedStyle(e).visibility === 'hidden') continue; const x = r.left + r.width / 2, y = r.top + r.height / 2, p = document.elementFromPoint(x, y); if (x > 0 && x < innerWidth && (y < 59 || !p || !(e.contains(p) || p.contains(e)))) o.push(t + ':' + (e.id || e.textContent.trim().slice(0, 12)) + ' y' + Math.round(y)); } return o; }, t)); }
    ok('iPhone の いちばん 上の ボタンが、時計や 見出しに かくれない（どの 画面でも）', !L.length, L.join(' / ')); await close(); };

  await Promise.all([routes(), (async () => { await busy(); await fingers(); await top(); })()]);
  ok('ページの エラー：なし', !errs.length, errs.slice(0, 3).join(' / ')); await br.close(); srv.close(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
