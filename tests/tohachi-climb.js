#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：上り坂を 実際より 高く 登れない こと（v821〜）を たしかめる。
//   node tests/tohachi-climb.js      … 約20秒
// コースを 逆向きに（まっすぐ 上へ）①勢いだけで 登れる 高さは、画面の 高さ（EX 1.35倍）でも 摩擦の ない ときの 限界 v²/2g より 低い ②「加速」だけの 登りは、ゆるい 坂だけ 進む（v858 で ゆるい 坂は 強く した。リフトから リフトへの 登りで 止まらない ように）、急な 坂は 登れない ③下りの 加速は 前の まま ④曲がりながら 登る 高さは スノボも スキーと 同じ、急な 坂では スノボは こげない（v826）
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n);
function run() {
  const N = __m3d.np, F = __fr.FR, M = a => a.sort((x, y) => x - y)[a.length >> 1]; N.NP.on = false; const P = [];
  for (const c of N.courses()) if (['centerA', 'centerB', 'centerC', 'champion', 'sv_bear', 'sv_eagle'].includes(c.id)) for (let k = 40; k < c.n - 20; k += 5) { let mn = 9, mx = -9; for (let j = k - 28; j <= k; j++) { mn = Math.min(mn, c.g[j]); mx = Math.max(mx, c.g[j]); } P.push([c, k, mn, mx]); }
  const go = (c, k, v, sy, T, dn) => { const h = Math.atan2(c.nz[k], -c.nx[k]) + (dn ? 0 : Math.PI); __fr.tp(c.x[k], c.z[k], h); F.hold = false; F.v = v; F.gliding = v >= 7.5; F.vy = 0; const y0 = N.gy(F.x, F.z); let top = y0, t = 0, s = 0, m = 0; while (t < T && (sy || F.v > .5)) { F.sx = 0; F.sy = sy; __m3d.step(1 / 90, 1); t += 1 / 90; if (F.crash || F.air) return null; top = Math.max(top, N.gy(F.x, F.z)); if (t > T - 3) { s += F.v; m++; } } return [top - y0, s / m]; };
  const pick = (a, b, n) => { const L = P.filter(p => p[2] > a && p[3] < b); return L.filter((_, i) => i % Math.max(1, Math.floor(L.length / n)) === 0).slice(0, n); }, o = { up: {}, push: {} };
  for (const v of [10, 14, 18]) { const L = pick(.12, .5, 12).map(p => go(p[0], p[1], v, 0, 14)).filter(Boolean); o.up[v] = [L.length, M(L.map(q => q[0]))]; }
  for (const [n, a, b] of [['ゆるい', .1, .2], ['ふつう', .2, .34], ['急', .32, .6]]) { const L = pick(a, b, 8).map(p => go(p[0], p[1], 1.5, 1, 8)).filter(Boolean); o.push[n] = [L.length, L.length ? M(L.map(q => q[1])) * 3.6 : NaN]; }
  // v826：横向きから 曲がって 上へ（スキーと スノボを 同じ 所で くらべる）
  o.arc = {}; for (const [v, sx] of [[9, .45], [9, .7], [13, .45], [17, .45]]) o.arc[v * 3.6 | 0] = [...(o.arc[v * 3.6 | 0] || []), ...pick(.12, .5, 9).flatMap(([c, k]) => [1, -1].map(sd => {
    const up = Math.atan2(c.nz[k], -c.nx[k]) + Math.PI; __fr.tp(c.x[k], c.z[k], up + sd * 1.45); F.hold = false; F.v = v; F.gliding = true; F.vy = 0; const y0 = N.gy(F.x, F.z); let b = 0, t = 0;
    while (t < 10) { F.sx = sd * sx; F.sy = 0; __m3d.step(1 / 90, 1); t += 1 / 90; if (F.crash) return null; const y = N.gy(F.x, F.z) - y0; b = Math.max(b, y); if (b - y > 1 || F.v < .4) break; } return b; }))];
  const D = pick(.12, .3, 6).map(p => go(p[0], p[1], 1.5, 1, 4, true)).filter(Boolean); o.down = M(D.map(q => q[1])) * 3.6; return o;
}
(async () => {
  const T = await B.start(), t0 = Date.now(), arc = [];
  for (const g of [0, 1]) { const p = await T.open({ ls: { povCam: 1, povGear: g } }), r = await p.page.evaluate(run); await p.close(); arc.push(r.arc); console.log(g ? 'スノボ' : 'スキー');
    for (const v of [10, 14, 18]) { const L = v * v / 19.6, [n, h] = r.up[v]; ok(`時速 ${f(v * 3.6, 0)}km の 勢いだけ：画面の 高さで 限界の 6割〜10割`, n > 3 && h < L && h > .6 * L, `${f(h)}m（限界 ${f(L)}m、${n}か所）`); }
    const [a, b, c] = ['ゆるい', 'ふつう', '急'].map(k => r.push[k]); ok('加速だけの 登り：ゆるい 坂は 少し 進む、急な 坂は 登れない', a[0] > 2 && a[1] > 2 && a[1] < 10 && b[1] < 5 && c[0] > 2 && c[1] < (g ? .2 : 1.6), `時速 ${f(a[1])}・${f(b[1])}・${f(c[1])}km`); ok('下りの 加速は きく', r.down > 12, `4秒で 時速 ${f(r.down, 0)}km`); }
  console.log('スキーと スノボ'); for (const v in arc[0]) { const R = arc[0][v].map((a, i) => a > .3 && arc[1][v][i] ? arc[1][v][i] / a : null).filter(Boolean).sort((a, b) => a - b), m = R[R.length >> 1]; ok(`時速 ${v}km で 曲がりながら 上へ：スノボが スキーより 高く 登らない`, R.length > 8 && m < 1.03 && m > .85, `スキーの ${f(m, 2)}ばい（${R.length}か所）`); }
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
