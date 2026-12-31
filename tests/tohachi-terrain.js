#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：4号リフトの 降り場 〜 フライングフォックス 〜 3号リフトの 乗り場 の 高低差と、スカイバレイの ハーフパイプの 形（v858〜）・ラビットリフトの 上の 方の 斜面（v865〜）。
//   node tests/tohachi-terrain.js      … 約60秒
// 国土地理院の 1m 標高から ひかえた 数字と くらべる。前を 押しつづければ スキーでも スノーボードでも 行き来 できる。前の リプレイも 雪の 上。
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n);
// 降り場 (623.75,237) から 3号の 乗り場 (635,212) まで まっすぐ 9等分した 所の 高さ（m。降り場＝0）。1m 標高を 雪の ぶん 約4m で ならした もの
const LINE = [0.0, 0.51, 0.56, 0.35, -0.64, -1.66, -2.3, -2.44, -2.15, -2.02];
// ハーフパイプ：上の はしから 下へ 20・44・68m の 横断面。まん中から 横へ -15,-12,-9,-6,0,6,9,12m の 高さ（m。まん中＝0）
const PIPE = [[2.64, 2.55, 1.6, 0.07, 0.0, 0.42, 2.28, 2.32], [2.72, 2.64, 1.91, 0.07, 0.0, 0.58, 2.45, 2.48], [2.83, 2.44, 1.71, -0.19, 0.0, 0.31, 2.24, 2.27]];
// ラビットリフトの 上の 方：線の 上の 3か所で、線に 直角に -16,-12,-8,-4,4,8,12,16,20,24m（＋が 南東の 土手の 側）の 高さ（m。線の 上＝0）。前は 3か所めの -4m に 高さ 2.7mの 段が 張り出して いた
const RABBIT = [[-0.45, -0.34, -0.19, -0.07, 0.03, 0.06, 0.09, 0.09, 0.03, -0.04], [-0.79, -0.67, -0.47, -0.23, 0.24, 0.47, 0.65, 0.76, 0.88, 1.24], [-0.59, -0.42, -0.31, -0.18, 0.25, 0.61, 1.03, 1.57, 2.74, 5.1]];
function shape() {
  const M = 3.8948, H = (x, y) => __fr.ground((x - 460) * M, (y - 240) * M) / 1.35, o = {}, A = [623.75, 237], C = [635, 212]; o.line = []; for (let i = 0; i < 10; i++) o.line.push(H(A[0] + (C[0] - A[0]) * i / 9, A[1] + (C[1] - A[1]) * i / 9) - H(...A));
  const h = 2.1194, ax = Math.sin(h), az = Math.cos(h), P = (u, v) => H(601.72 + (ax * u + az * v) / M, 115.17 + (az * u - ax * v) / M); o.pipe = [20, 44, 68].map(u => [-15, -12, -9, -6, 0, 6, 9, 12].map(v => P(u, v) - P(u, 0)));
  o.rab = [[681, 166], [676, 172.3], [671, 178.7]].map(([x, y]) => [-16, -12, -8, -4, 4, 8, 12, 16, 20, 24].map(d => H(x + .8 * d / M, y + .6 * d / M) - H(x, y)));
  // つぎ目：直した 所の ふちで 高さが とばない（50cm で 何cm）
  o.jump = 0; for (const [x0, x1, y0, y1] of [[597, 657, 193, 248], [583, 641, 85, 129], [646, 701, 144.5, 202.5]]) for (let x = x0; x < x1; x += .37) for (let y = y0; y < y1; y += .37) { const e = .125; o.jump = Math.max(o.jump, Math.abs(H(x + e, y) - 2 * H(x, y) + H(x - e, y)), Math.abs(H(x, y + e) - 2 * H(x, y) + H(x, y - e))); }
  return o;
}
function walk() {   // 前を 押しつづけて、行き先の 方へ 向きだけ 合わせる（15m 手前まで）
  const M = 3.8948, F = __fr.FR, W = (x, y) => [(x - 460) * M, (y - 240) * M]; __m3d.np.NP.on = false;
  const go = (A, C) => { const [x, z] = W(...A), [X, Z] = W(...C); __fr.tp(x, z, Math.atan2(X - x, Z - z)); F.hold = false; F.v = 0; let t = 0, mn = 99, far = 0; const L = Math.hypot(X - x, Z - z);
    while (t < 60) { const w = Math.atan2(X - F.x, Z - F.z), d = Math.atan2(Math.sin(w - F.h), Math.cos(w - F.h)); F.sx = Math.max(-1, Math.min(1, -d * 2)); F.sy = 1; const h0 = F.h; __m3d.step(1 / 60, 1); if (Math.abs(d) > .05) F.h = h0 + Math.sign(d) * Math.min(Math.abs(d), .03); t += 1 / 60; if (F.crash) break; far = Math.hypot(F.x - x, F.z - z); if (far > 4) mn = Math.min(mn, F.v * 3.6); if (Math.hypot(X - F.x, Z - F.z) < 15) return { t, mn, L, ok: true }; } return { t, mn, L, far, ok: false }; };
  return [go([620.4, 234.8], [635, 212]), go([635, 212], [621, 234]), go([662.5, 184.3], [684, 166])];
}
function replay([ax, ay, hx, hz]) {   // 直す 前の 高さで のこした 記録（4号の 降り場から 3号へ・ラビットの 降り場から 下へ）
  const P = __rp, N = P.RF.length, A = P.REC, F = __fr.FR, M = 3.8948, off = R => { let m = 0; for (let i = 0; i < R.n; i++) { const k = i * N; m = Math.max(m, Math.abs(R.a[k + 2] - __fr.htop(R.a[k + 1], R.a[k + 3]))); } return m; };
  const x = (ax - 460) * M, z = (ay - 240) * M; A.n = 0; A.t = 0; A.acc = 0; A.cut = true; __fr.tp(x, z, Math.atan2(hx, hz)); F.v = 5; for (let i = 0; i < 480; i++) { F.sx = 0; F.sy = 1; __m3d.step(1 / 60, 1); if (F.crash) break; }
  const o = { n: A.n, now: off(P.fromRec()) }; let big = 0; for (let i = 0; i < A.n; i++) { const k = i * N, d = __fr.ter(A.a[k + 1] / M + 460, A.a[k + 3] / M + 240) * 1.35; big = Math.max(big, Math.abs(d)); A.a[k + 2] -= d; A.a[k + 5] -= d; } o.big = big; o.old = off(P.fromRec()); return o;
}
(async () => {
  const T = await B.start(), t0 = Date.now();
  for (const g of [0, 1]) { const p = await T.open({ ls: { povCam: 1, povGear: g, npc: false } });
    if (!g) { const s = await p.page.evaluate(shape); console.log('形（国土地理院の 1m 標高と くらべる）');
      ok('4号の 降り場 → 3号の 乗り場の 高さが 1m 標高と 近い（1.2m まで。まわりの 前からの 地形に つなぐ ぶん、3号の 側が 少し 高い）', s.line.every((h, i) => Math.abs(h - LINE[i]) < 1.2), s.line.map(h => f(h)).join(' ') + '（標高 ' + LINE.map(h => f(h)).join(' ') + '）');
      ok('とちゅうの 登りは 1m まで', Math.max(...s.line) < 1, f(Math.max(...s.line)) + 'm');
      ok('ハーフパイプの 横断面が 1m 標高と 同じ（40cm まで）', s.pipe.every((r, i) => r.every((h, j) => Math.abs(h - PIPE[i][j]) < .4)), s.pipe.map(r => r.map(h => f(h)).join(' ')).join(' ／ '));
      ok('ラビットリフトの 上の 方：段が 張り出さず、1m 標高と 同じ（40cm まで）', s.rab.every((r, i) => r.every((h, j) => Math.abs(h - RABBIT[i][j]) < .4)), s.rab.map(r => r.map(h => f(h)).join(' ')).join(' ／ '));
      ok('つぎ目で とばない', s.jump < .2, f(s.jump * 100, 0) + 'cm まで'); }
    const [a, b, c] = await p.page.evaluate(walk); console.log(g ? 'スノーボード' : 'スキー');
    for (const [n, q] of [['4号の 降り場 → 3号の 乗り場', a], ['3号の 乗り場 → 4号の 降り場', b], ['ラビットの 降り場 → レストハウスの 横', c]]) ok(`${n}：前を 押しつづけて 行ける`, q.ok && q.t < 25 && q.mn > 4, `${f(q.t)}秒・いちばん ゆっくりの 所 時速 ${f(q.mn)}km`);
    if (!g) for (const [n, at] of [['4号の 降り場', [621, 232, 12, -20]], ['ラビットの 降り場', [664.5, 182.5, 12, -6]]]) { const r = await p.page.evaluate(replay, at); console.log('リプレイ（' + n + '）'); ok('いまの 記録は 雪の 上', r.n > 60 && r.now < .15, `${r.n}コマ・差 ${f(r.now * 100)}cm`); ok('高さを 直す 前の 記録も 雪の 上', r.big > .5 && r.old < .15, `${f(r.big)}m ずれて いた 記録・差 ${f(r.old * 100)}cm`); }
    await p.close(); }
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
