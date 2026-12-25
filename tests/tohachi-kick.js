#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：前に 中くらいの ジャンプ台が あった 所の、ジャンプ台の 形に 盛り上がった 地形（v818〜）を たしかめる。
//   node tests/tohachi-kick.js      … 約15秒
// ①形（だんだん 立ち上がる・ふち 約1.7m・先は 急）②描いた 雪面と すべる 高さが 同じ ③はしに だんさが ない・4号の 盛り上がりは そのまま ④スキーも ボードも とんで、転ばず おりる ⑤前の リプレイも うまらない ⑥ジャンプ台・木は ない、を 見る。
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n);

function kit() {   // u＝前の 台の 入口から 谷へ 何m、w＝横へ 何m
  const M = 3.8948, h = 1.473, X = (534.52 - 460) * M, Z = (224.51 - 240) * M, a = Math.sin(h), c = Math.cos(h), F = __fr.FR;
  window.__k = { h, F, at: (u, w = 0) => [X + a * u + c * w, Z + c * u - a * w], up: (u, w = 0) => __m3d.kn(...__k.at(u, w)) / 1.35, g: (u, w = 0) => __fr.ground(...__k.at(u, w)) / 1.35, u: () => (F.x - X) * a + (F.z - Z) * c };
}
async function shape() {
  const K = __k, o = {}, raf = () => new Promise(r => requestAnimationFrame(r)), P = K.at(6), near = () => { const c = __fr.ch().cp; return Math.hypot(c[0] - P[0], c[2] - P[1]); }; o.ramps = __fr.ramps().length;
  __m3d.freeze(false); for (let i = 0; i < 600 && (i < 4 || near() > 60); i++) { __fr.tp(...K.at(-6), K.h); await raf(); } await raf(); __m3d.freeze(true); o.cam = near();
  o.up = [-5, -2, 1, 4, 6, 8, 11.5].map(u => K.up(u)); o.side = [-7, -2, 2, 7].map(w => K.up(5.8, w)); const sl = (u, d = .3) => Math.atan((K.g(u + d) - K.g(u - d)) / 2 / d) * 180 / Math.PI; o.sl = [sl(-10), sl(4.5), sl(8.5)];
  o.draw = 0; for (let i = 0; i < 260; i++) { const p = K.at((i * .6180339 % 1) * 24 - 8, (i * .7548777 % 1) * 20 - 10), y = __m3d.gy(...p); o.draw = Math.max(o.draw, y === null ? 1e9 : Math.abs(y - __fr.ground(...p)) * 100); }
  // 細かい 網の ふち（地図 532.5〜539.5・220.5〜228.5）では 足す 高さが 0
  const kn = (x, y) => __m3d.kn((x - 460) * 3.8948, (y - 240) * 3.8948), e = 1e-3; o.edge = 0; for (let y = 220.5; y < 228.5; y += .1) o.edge = Math.max(o.edge, kn(532.5 + e, y), kn(539.5 - e, y)); for (let x = 532.5; x < 539.5; x += .1) o.edge = Math.max(o.edge, kn(x, 220.5 + e), kn(x, 228.5 - e)); o.four = kn(658.81, 251.41) / 1.35; return o;
}
function slide() { const K = __k, F = K.F; return [5, 9, 13, 17].map(v => { __fr.tp(...K.at(-20), K.h); __fr.sim(.1);[F.x, F.z] = K.at(-20); F.v = v; F.sx = F.sy = 0; let vt = 0, out = null, land = null, top = 0, fall = false; for (let i = 0; i < 900 && K.u() < 60; i++) { const was = F.air; if (__fr.sim(1 / 60).crash) fall = true; if (!vt && K.u() > 0) vt = F.v * 3.6; if (F.air) { out ??= K.u(); top = Math.max(top, (F.y - __fr.ground(F.x, F.z)) / 1.35); } else if (was) land ??= K.u(); } return { vt, out, land, top, fall, u: K.u() }; }); }
function replay() {   // ゆっくり 歩く 速さで 越えた 記録を、盛り上がりの ない 高さに 書きかえて 開く
  const K = __k, P = __rp, N = P.RF.length, A = P.REC, o = {}, off = R => { let m = 0, n = 0; for (let i = 0; i < R.n; i++) { const k = i * N, x = R.a[k + 1], z = R.a[k + 3]; if (__m3d.kn(x, z) < .2) continue; n++; m = Math.max(m, __fr.ground(x, z) - R.a[k + 2]); } return [m, n]; };
  A.n = 0; A.t = 0; A.acc = 0; A.cut = true; __fr.tp(...K.at(-10), K.h); for (let i = 0; i < 6; i++) __m3d.step(1 / 60, 1); __fr.FR.v = 5; for (let i = 0; i < 400 && K.u() < 16; i++) __m3d.step(1 / 60, 1); const now = P.fromRec(); if (!now) return null; o.now = off(now);
  for (let i = 0; i < A.n; i++) { const k = i * N, h = __m3d.kn(A.a[k + 1], A.a[k + 3]); A.a[k + 2] -= h; A.a[k + 5] -= h; } o.old = off(P.fromRec()); return o;
}
(async () => {
  const T = await B.start(), t0 = Date.now(), open = async (o, fn) => { const p = await T.open(o); await p.page.evaluate(kit); const r = await p.page.evaluate(fn); await p.close(); return r; };
  const [s, a, b, r] = await B.many([() => open({ ls: { mountainDetail: 1 } }, shape), () => open({}, slide), () => open({ ls: { povGear: 1 } }, slide), () => open({}, replay)]);
  console.log('形');
  ok('だんだん 立ち上がり、ふち（6m 先）で 1.5〜1.9m、5m 先で 坂に もどる', s.up[0] < .02 && s.up[1] < s.up[2] && s.up[2] < s.up[3] && s.up[3] < s.up[4] && s.up[4] > 1.5 && s.up[4] < 1.9 && s.up[5] < s.up[4] && s.up[6] < .02, s.up.map(h => f(h)).join(' ') + 'm');
  ok('ふちの 近くは ほぼ 水平（まわりは 約15°の 下り）、先は 急', s.sl[0] < -12 && s.sl[1] > -4 && s.sl[1] < 8 && s.sl[2] < -30 && s.sl[2] > -42, s.sl.map(v => f(v, 0) + '°').join(' → ')); ok('よこは 4m より 広く 平らで、両わきへ 消える', s.side[0] < .05 && s.side[3] < .05 && Math.abs(s.side[1] - s.side[2]) < .05 && s.side[1] > 1.4, s.side.map(h => f(h)).join(' '));
  ok('描いた 雪面と すべる 高さが 同じ', s.cam < 60 && s.draw < 1, `${f(s.draw, 2)}cm まで`); ok('はしに だんさが ない・4号の 盛り上がりは そのまま', s.edge < .001 && s.four > 1.6 && s.four < 2.2, `4号 ${f(s.four)}m`); ok('置いて ある ジャンプ台は ない', s.ramps === 0, s.ramps);
  for (const [nm, R] of [['スキー', a], ['スノーボード', b]]) { console.log(nm); ok('ふちから とび、速いほど 遠くへ、転ばず おりて すべり続ける', R.every((q, i) => q.out > 4 && q.out < 7.5 && q.land > 10 && q.land < 32 && !q.fall && q.u > 40 && (!i || q.land > R[i - 1].land)), R.map(q => `時速${f(q.vt, 0)} ${f((q.land - q.out) || 0, 0)}m`).join(' ／ ')); }
  console.log('リプレイ'); ok('いまの 記録も、盛り上がりが できる 前の 記録も、雪に うまらない', !!r && r.now[1] > 5 && r.now[0] < .15 && r.old[0] < .15, r && `${r.now[1]}コマ・${f(r.now[0] * 100)}cm・${f(r.old[0] * 100)}cm`);
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
