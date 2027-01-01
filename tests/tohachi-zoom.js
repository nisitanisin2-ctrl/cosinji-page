#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：3Dマップの 右の ボタン（全画面・＋・－）を 本当に 押して たしかめる（v859〜）。
//   node tests/tohachi-zoom.js      … 約1分
//  全画面は いつも ＋の 上（滑走を見る・リフトの 目線の 間も）・＋で 近づいても 人が 画面に のこる・リフトに 乗った まま 拡大できる
'use strict';
const path = require('path'), B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, S = JSON.stringify;
const { chromium } = require('playwright');

(async () => {
  const srv = await B.serve(path.join(__dirname, '..')), url = `http://127.0.0.1:${srv.address().port}/`, errs = [];
  const br = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (w, h) => { const touch = w < 1200, ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? .3 : 1, serviceWorkers: 'block' }), g = await ctx.newPage(); g.on('pageerror', e => errs.push(`${w}×${h} ${e.message}`)); await g.route(u => !u.href.startsWith(url), r => r.abort());
    await g.addInitScript(() => { for (const [k, v] of [['npc', false], ['frTold', true], ['lookTip', 9], ['hint3d', 9], ['guide3d', true]]) localStorage.setItem('tohachi_' + k, JSON.stringify(v)); Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false }); });
    await g.goto(url + 'tohachi/?dbg3d#map', { waitUntil: 'domcontentloaded' }); await g.waitForFunction(() => window.__m3d && document.querySelector('#m3dMsg').hidden, null, { timeout: 60000 }); await g.waitForTimeout(400); return { g, close: () => ctx.close() }; };
  const W = (g, ms) => g.waitForTimeout(ms), press = (g, q) => g.evaluate(q => document.querySelector(q).click(), q), pick = (g, lv, id) => g.evaluate(([lv, id]) => { document.querySelector(`#lvTabs [data-lv="${lv}"]`).click(); document.querySelector(`#lvList .chip[data-id="${id}"]`).click(); }, [lv, id]);
  const run = async (g, act, kind) => { await press(g, `#mcActs [data-act=${act}]`); return g.waitForFunction(k => { const a = __m3d.np.anim(); return a && a.kind === k && document.querySelector('.map.pov3d'); }, kind, { timeout: 15000 }).then(() => true, () => false); };

  // 右の 列：上から 全画面・＋・－ の 3つだけ。たてに ならび、地図の 中で、ほかの ものに かくれない
  const col = g => g.evaluate(() => { const m = document.querySelector('#map3d').getBoundingClientRect(), L = [...document.querySelectorAll('#m3dNav button')].map(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { k: b.id || b.dataset.nav, x: Math.round(r.left + r.width / 2), t: r.top, b: r.bottom, hit: !!r.width && (e === b || b.contains(e)) }; }), f = document.querySelector('#frFull');
    return { ok: L.map(l => l.k).join() === 'fsBtn,in,out' && L.every((l, i) => l.hit && l.x === L[0].x && l.t >= m.top && l.b <= m.bottom && (!i || l.t >= L[i - 1].b - 1)), other: !!f && !!f.getClientRects().length, L: L.map(l => `${l.k}${l.hit ? '' : '（かくれる）'} ${l.x},${Math.round(l.t)}`).join(' ') }; });
  const nav = async (w, h) => { const { g, close } = await open(w, h), k = `${w}×${h}`; let c = await col(g); ok(`${k}：全画面・＋・－ が 上から ならぶ`, c.ok, c.L); await press(g, '#fsBtn'); await W(g, 500); c = await col(g); ok(`${k}：全画面でも 同じ`, c.ok, c.L);
    await pick(g, '初級', 'centerB'); await W(g, 500); c = await col(g); ok(`${k}：全画面で コースを えらんでも 同じ`, c.ok, c.L); await press(g, '#fsBtn'); await W(g, 300); const s = await run(g, 'watch', 'ski'); await W(g, 400); c = await col(g); ok(`${k}：「滑走を見る」の 間も 同じ（上の 帯には 出さない）`, s && c.ok && !c.other, c.L);
    await press(g, '#fsBtn'); await W(g, 500); const f = await g.evaluate(() => { const m = document.querySelector('.map'); return m.classList.contains('full') && m.classList.contains('pov3d') && !!__m3d.np.anim(); }); c = await col(g); ok(`${k}：そこから 全画面に しても つづく`, f && c.ok && !c.other, c.L); await press(g, '#runEnd'); await W(g, 300); await close(); };

  // ＋で 近づく：人は 大きく なり、足もとから 頭まで 画面に のこる。who() は 足・頭の 画面の 場所（-1＝下の はし、1＝上の はし）
  const who = async g => { const L = []; for (let i = 0; i < 4; i++) { await W(g, 220); L.push(await g.evaluate(() => { const w = __m3d.who(); return [w[0][1], w[1][1], w[0][0]]; })); } return { foot: Math.min(...L.map(l => l[0])), head: Math.max(...L.map(l => l[1])), x: Math.max(...L.map(l => Math.abs(l[2]))), tall: L.reduce((a, l) => a + l[1] - l[0], 0) / L.length }; };
  const f2 = v => v.toFixed(2), say = o => `足 ${f2(o.foot)}・頭 ${f2(o.head)}・背 ${f2(o.tall)}`;
  const zoom = async (w, h, lv, id) => { const { g, close } = await open(w, h); await pick(g, lv, id); await W(g, 300); await run(g, 'watch', 'ski');
    for (const cam of ['近く', '遠く', 'ジオラマ']) { if (cam !== '近く') await press(g, '#camBtn'); const set = () => g.evaluate(() => { const a = __m3d.np.anim(); a.k = .3; a.snap = true; }); await set(); await W(g, 500); let d = null; if (cam === '近く') { d = await who(g); for (let i = 0; i < 2; i++) await press(g, '#m3dNav [data-nav=out]'); await set(); await W(g, 700); } const a = await who(g); if (d) { const t = await g.evaluate(() => document.querySelector('#toast').textContent); ok(`${w}×${h} 近く：「滑走を見る」は 1.9倍の 大きさから 始まる（－を 2回で 1倍）`, /1\.0倍/.test(t) && d.tall > a.tall * 1.5 && d.tall < a.tall * 2.4 && d.foot > -.75 && d.head < .5, `背 ${f2(d.tall)}・1倍 ${f2(a.tall)}（${(d.tall / a.tall).toFixed(2)}倍）・${t.trim()}`); } for (let i = 0; i < 3; i++) await press(g, '#m3dNav [data-nav=in]'); await set(); await W(g, 700); const b = await who(g);
      ok(`${w}×${h} ${cam}：＋を 3回 押しても、人が 下に かくれない`, b.foot > -.75 && b.foot > a.foot - .12 && b.head < .7 && b.x < .6 && b.tall > a.tall * 1.7, `${say(a)} → ${say(b)}`); }
    const near = () => g.evaluate(() => __fr.camx().near), n1 = await near(); await press(g, '#runEnd'); await W(g, 900); const n0 = await near(); ok(`${w}×${h}：近づいても 手前の 雪が 切れない（1m から 描く。終わると 地図の 5m に もどる）`, n1 === 1 && n0 === 5, `${n1} → ${n0}`); await close(); };

  const lift = async () => { const { g, close } = await open(390, 844), fov = () => g.evaluate(() => __fr.camx().fov); await pick(g, '上級', 'centerA'); await run(g, 'watch', 'ski'); for (let i = 0; i < 3; i++) await press(g, '#m3dNav [data-nav=in]'); await W(g, 300); await press(g, '#runEnd'); await W(g, 500);
    await pick(g, '道', 'lift4'); await W(g, 300); const s = await run(g, 'pov', 'ride'); await W(g, 1500); const a = await fov(); await press(g, '#m3dNav [data-nav=in]'); await W(g, 1200); const b = await fov(), on = await g.evaluate(() => { const a = __m3d.np.anim(); return !!a && a.kind === 'ride' && !!document.querySelector('.map.pov3d'); }); await press(g, '#m3dNav [data-nav=out]'); await W(g, 1200); const c = await fov();
    ok('リフトの「目線で乗る」は、前の 倍率に かかわらず ふつうの 大きさで 始まる', s && a > 45, a); ok('＋を 押しても 乗った ままで、景色が 大きく なる', on && b < a * .85, `${a}° → ${b}°`); ok('－で もとに もどる', Math.abs(c - a) < 1, c); await close(); };

  // v883：利用者が 決めた「基本」の 形の 値（はじめて 開いた とき）と、「滑走を見る」の 3つの 速さ（同じ 所での 速さの 割合）
  const base = async () => { const { g, close } = await open(390, 844); await press(g, '#mmStudio'); await W(g, 300); await press(g, '#stT-form'); await W(g, 400); const v = await g.evaluate(() => Object.fromEntries([...document.querySelectorAll('#stP-form .brow')].map(r => [r.querySelector('input').getAttribute('aria-label'), r.querySelector('output').textContent])));
    const want = { 前傾: '0°', わきの開き: '30°', 手の高さ: '下へ 44°', 倒しこみ: '0°', 外向: '-7°', 足の開き: '32cm', 谷足のひざ開き: '0cm', 山足のひざ開き: '-6cm', 二の腕の開き: '+20°' }; ok('スキーの「基本」は、利用者が 決めた 形から はじまる', Object.keys(want).every(k => v[k] === want[k]), JSON.stringify(v)); await press(g, '#stExit'); await W(g, 300);
    await pick(g, '初級', 'centerB'); await run(g, 'watch', 'ski'); await W(g, 1500); const at = {}; for (let i = 0; i < 3; i++) { const n = await g.evaluate(() => document.querySelector('#speedBtn').textContent.trim().replace(/^速さ/, '')); at[n] = await g.evaluate(async () => { const a = __m3d.np.anim(), o = []; for (let i = 0; i < 6; i++) { a.k = .4; await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); o.push(a.v * 3.6); } return o.sort((a, b) => a - b)[3]; }); await press(g, '#speedBtn'); await W(g, 200); }
    const s = Object.entries(at).map(([k, x]) => `${k} ${x.toFixed(0)}`).join('・'), r = (a, b) => at[a] / at[b]; ok('「滑走を見る」の 速さは、ゆっくり → ふつう → はやい が 同じ くらいの 差（約1.44倍ずつ）', Math.abs(r('ふつう', 'ゆっくり') - 1.45) < .08 && Math.abs(r('はやい', 'ふつう') - 1.437) < .08, `${s} km/時`); await close(); };

  const jobs = [() => zoom(390, 844, '上級', 'centerA'), () => zoom(844, 390, '中級', 'champion'), () => nav(390, 844), () => nav(844, 390), () => nav(568, 320), () => nav(1280, 800), lift, base];
  await Promise.all([0, 1, 2].map(async () => { while (jobs.length) { const j = jobs.shift(); try { await j(); } catch (e) { ok('とちゅうで 止まらない', false, String(e.message).slice(0, 240)); } } }));
  ok('画面の エラーが 出ない', !errs.length, errs.slice(0, 3).join(' / ')); await br.close(); srv.close(); console.log(bad ? `\n${bad}件 だめ` : '\nぜんぶ ✓'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
