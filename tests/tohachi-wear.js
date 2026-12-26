#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：v823 の ジオラマの カメラ・ウェアの 形・新雪との 境目・氷ノ山の 頂上を たしかめる。
//   node tests/tohachi-wear.js      … 約40秒
// ①ジオラマは 近くと 遠くの 間の きょり、真後ろは 本当に 真後ろ ②上着 5つ・ズボン 3つで 形が かわり、覚えて、「標準」に もどすと もとと 同じ 形 ③圧雪との 境目は 約 0.5m で 新雪の 深さに なり、またいでも 人が ガクッと しない
// ④氷ノ山の 頂上は 40cm 以上で 坂まで 新雪が なく、動き出せる（35cm では 前の まま 新雪）
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n);
function camera() {
  const F = __fr.FR, C = __m3d.np.courses().find(c => c.id === 'centerB'), g = C.nx, o = []; __m3d.np.NP.on = false;
  __fr.tp(C.x[14], C.z[14], Math.atan2(C.nz[14], -g[14])); F.v = 9; for (let i = 0; i < 90; i++) { F.sx = 0; __m3d.step(1 / 30, 1); if (i > 50) { const q = __m3d.camP(), dx = q[0] - F.x, dz = q[2] - F.z, h = Math.hypot(dx, dz); o.push([Math.hypot(dx, dz, q[1] - F.y - .9), Math.abs(Math.atan2(dx * Math.cos(F.ch) - dz * Math.sin(F.ch), -(dx * Math.sin(F.ch) + dz * Math.cos(F.ch)))) * 57.3, h]); } }
  const M = k => o.map(a => a[k]).sort((a, b) => a - b)[o.length >> 1]; return { d: M(0), side: M(1) };
}
function edge() {
  const M = __m3d, F = __fr.FR, pw = M.pw, W = [], V = []; M.np.NP.on = false;
  for (const C of M.np.courses()) for (let k = 20; k < C.n - 20 && W.length < 24; k += 22) for (const s of [1, -1]) { const at = r => pw(C.x[k] + C.nx[k] * s * r, C.z[k] + C.nz[k] * s * r) / .45; let d = 0; for (let r = 2; r < 40; r += .1) if (at(r) > .5) { d = r; break; } if (d < 9 || at(d + 12) < .9 || at(d - 3) > 0) continue;
    let a = d, b = d; while (a > d - 6 && at(a) > .1) a -= .05; while (b < d + 6 && at(b) < .9) b += .05; W.push(b - a); if (V.length > 9) continue;
    const h = Math.atan2(C.nz[k], -C.nx[k]); __fr.tp(C.x[k] + C.nx[k] * s * (d - 8), C.z[k] + C.nz[k] * s * (d - 8), Math.atan2(Math.sin(h) + C.nx[k] * s * .7, Math.cos(h) + C.nz[k] * s * .7)); F.v = 11; let py = null, mv = 0, on = 0; for (let i = 0; i < 120 && !F.crash; i++) { F.sx = 0; M.step(1 / 60, 1); const q = M.np.gy(F.x, F.z), y = M.ry() - q; if (i > 12 && py != null && !F.air) mv = Math.max(mv, Math.abs(y - py) * 60); py = y; if (pw(F.x, F.z) > .3) on++; } if (on > 10) V.push(mv); }
  W.sort((a, b) => a - b); V.sort((a, b) => a - b); return { n: W.length, w: W[W.length >> 1], m: V.length, v: V[V.length >> 1], vx: V[V.length - 1] };
}
async function top() {
  for (let i = 0; i < 80 && !__m3d.extOn(); i++) await new Promise(r => setTimeout(r, 250)); const s = __m3d.xy(-494, 1292), F = __fr.FR, pw = __m3d.pw, at = d => pw(s[0] + Math.sin(1.3) * d, s[1] + Math.cos(1.3) * d); const o = { ext: __m3d.extOn(), a: [0, 60, 120, 200, 260].map(at), b: [400, 460, 520].map(at) };
  __fr.tp(s[0], s[1], 1.3); for (let i = 0; i < 900 && !F.crash; i++) { F.sx = 0; F.sy = 1; __m3d.step(1 / 60, 1); } o.go = Math.hypot(F.x - s[0], F.z - s[1]); return o;
}
(async () => {
  const T = await B.start(), run = async (o, fn) => { const p = await T.open(o), r = await p.page.evaluate(fn); await p.close(); return r; };
  const [near, far, dio, back] = await B.many([1, 2, 3, 4].map(c => () => run({ ls: { povCam: c } }, camera)), 3);
  console.log('ジオラマの カメラ'); ok('きょりは 近くと 遠くの 間', dio.d > near.d * 1.1 && dio.d < far.d * .85 && back.d > near.d * 1.1 && back.d < far.d * .85, `近く ${f(near.d)}m・ジオラマ ${f(dio.d)}m・真後ろ ${f(back.d)}m・遠く ${f(far.d)}m`); ok('真後ろは 真後ろ、ジオラマは ななめ後ろ', back.side < 3 && dio.side > 12, `${f(back.side)}°・${f(dio.side)}°`);
  const wear = g => async () => { const p = await T.open({ ls: { povGear: g } }), P = p.page; await P.evaluate(() => { document.querySelector('#frExit')?.click(); __m3d.freeze(false); document.querySelector('#studioStart').click(); document.querySelector('#stTabs [data-t=col]').click(); });
    const r = await P.evaluate(() => { const J = document.querySelector('#stWearJ'), Q = document.querySelector('#stWearP'), set = (e, v) => { e.value = v; e.dispatchEvent(new Event('change')); }, o = { n: [J.options.length, Q.options.length], j: [], p: [] }, a = __m3d.wear(); for (let i = 0; i < J.options.length; i++) { set(J, i); o.j.push(__m3d.wear()); } set(J, 0); for (let i = 0; i < Q.options.length; i++) { set(Q, i); o.p.push(__m3d.wear()); } set(Q, 0); o.same = __m3d.wear() === a; set(J, 3); set(Q, 2); o.last = __m3d.wear(); o.ls = localStorage.getItem('tohachi_wear3d'); return o; });
    await P.reload(); await P.waitForFunction(() => window.__m3d && window.__fr, null, { timeout: 60000 }); r.re = await P.evaluate(() => __m3d.wear()) === r.last; await p.close(); return r; };
  const W = await B.many([wear(0), wear(1)], 2); W.forEach((r, g) => { console.log(g ? 'スノボの ウェア' : 'スキーの ウェア'); ok('上着 5つ・ズボン 3つ、ぜんぶ ちがう 形', r.n[0] === 5 && r.n[1] === 3 && new Set(r.j).size === 5 && new Set(r.p).size === 3); ok('「標準」に もどすと もとと 同じ 形', r.same); ok('覚えて いて、開きなおしても 同じ', r.re, r.ls); });
  const [e, t45, t35] = await B.many([() => run({ snow: 45, ls: { povCam: 1 } }, edge), () => run({ snow: 45, ls: { povCam: 1 } }, top), () => run({ snow: 30, ls: { povCam: 1 } }, top)], 3);
  console.log('新雪との 境目'); ok('約 0.5m で 新雪の 深さに なる（前は 2.4m）', e.n > 8 && e.w < .9, `${f(e.w, 2)}m（${e.n}か所）`); ok('またいでも 人が ガクッと しない（上下 1秒に 4.2m まで）', e.m > 3 && e.vx < 4.2, `${f(e.v, 2)}・いちばん 速い 所 ${f(e.vx, 2)}m（${e.m}か所）`);
  console.log('氷ノ山の 頂上'); ok('45cm：坂まで 新雪が ない', t45.ext && Math.max(...t45.a) < .01, t45.a.map(v => f(v, 2)).join(' ')); ok('45cm：坂から 先は 新雪', Math.min(...t45.b) > .4, t45.b.map(v => f(v, 2)).join(' ')); ok('45cm：動き出せる', t45.go > 100, `15秒で ${f(t45.go, 0)}m`); ok('30cm：頂上も 前の まま 新雪', Math.min(...t35.a) > .25, t35.a.map(v => f(v, 2)).join(' '));
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
