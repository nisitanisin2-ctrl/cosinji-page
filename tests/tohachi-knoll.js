#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：4号の コースの 途中に ある 盛り上がり（v816〜。林の はしの、高さ 約1.8m・さしわたし 約12m の 小さな 山）を たしかめる。
//   node tests/tohachi-knoll.js      … 約25秒
// 形は 国土地理院の 1m 標高から 取った もの。①形（てっぺん・山側・谷側）②描いた 雪面と すべる 高さが 同じ ③まわりは そのまま ④すべると、ゆっくりなら 雪に そって、速ければ ふわっと 飛ぶ
// ⑤そこに ジャンプ台を おいても、台が 丸い 雪に そう ⑥盛り上がりが できる 前の リプレイも 雪に うまらない、を 見る。
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n);

const OLD = [305.978, 294.031, 301.406, 300.575, 320.888, 285.961];   // 盛り上がりを 入れる 前（v815）の、まわり 6か所の 高さ（m。山の いちばん ひくい 所から）

// ── ページの 中で うごく ところ ── まん中 X,Z、谷へ おりる 向き az。u＝谷の 方へ 何m、w＝横へ 何m
function kit() {
  const M = 3.8948, X = (658.81 - 460) * M, Z = (251.41 - 240) * M, az = 124 * Math.PI / 180, dx = Math.sin(az), dz = -Math.cos(az), F = __fr.FR;
  const K = window.__k = { M, X, Z, h: Math.atan2(dx, dz), at: (u, w = 0) => [X + dx * u - dz * w, Z + dz * u + dx * w], g: (u, w = 0) => __fr.ground(...K.at(u, w)) / 1.35, u: () => (F.x - X) * dx + (F.z - Z) * dz,
    // 秒速 v m で 13m 手前から まっすぐ。[てっぺんの 時速, とび出した 所, おりた 所, いちばん 高い 所（雪から m）, 空中の 秒, 転んだ]
    ride(v, end = 40) { __fr.tp(...K.at(-13), K.h); __fr.sim(.1);[F.x, F.z] = K.at(-13); F.v = v; F.sx = F.sy = 0; let out = null, land = null, top = 0, air = 0, fall = false, vt = 0; for (let i = 0; i < 600 && K.u() < end; i++) { const was = F.air; if (__fr.sim(1 / 60).crash) fall = true; const u = K.u(); if (!vt && u > -3) vt = F.v * 3.6; if (F.air) { air += 1 / 60; out ??= u; top = Math.max(top, (F.y - __fr.ground(F.x, F.z)) / 1.35); } else if (was) land ??= u; } return [vt, out, land, top, air, fall]; } };
}
async function shape() {   // 形・絵・まわり・台
  const K = __k, o = {}, raf = () => new Promise(r => requestAnimationFrame(r)), near = () => { const c = __fr.ch().cp; return Math.hypot(c[0] - K.X, c[2] - K.Z); }; __m3d.jumps([]);
  __m3d.freeze(false); for (let i = 0; i < 600 && (i < 4 || near() > 60); i++) { __fr.tp(...K.at(-13), K.h); await raf(); } await raf(); __m3d.freeze(true); o.cam = near();   // 近くで 見る（遠いと 雪面の 網は わざと 粗い）
  // まわり（まん中から 10〜14m）を 平らな 坂と みて、そこからの 高さ
  let S = Array.from({ length: 3 }, () => [0, 0, 0, 0]); for (let a = 0; a < 48; a++) for (const r of [10, 12, 14]) { const u = Math.cos(a / 48 * 2 * Math.PI) * r, w = Math.sin(a / 48 * 2 * Math.PI) * r, v = [1, u, w], h = K.g(u, w); for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) S[i][j] += v[i] * v[j]; S[i][3] += v[i] * h; } }
  for (let i = 0; i < 3; i++) { const p = S[i][i]; S[i] = S[i].map(v => v / p); for (let k = 0; k < 3; k++) if (k !== i) { const q = S[k][i]; S[k] = S[k].map((v, j) => v - q * S[i][j]); } } const C = S.map(r => r[3]), up = (u, w) => K.g(u, w) - C[0] - C[1] * u - C[2] * w;
  o.top = [-9, 0, 0]; const wide = [0, 0]; for (let u = -8; u <= 8; u += .25) for (let w = -8; w <= 8; w += .25) { const h = up(u, w); if (h > o.top[0]) o.top = [h, u, w]; if (h > .3) { if (Math.abs(w) < .2) wide[0] += .25; if (Math.abs(u) < .2) wide[1] += .25; } } o.wide = wide;
  const sl = u => Math.atan((K.g(u + .25) - K.g(u - .25)) / .5) * 180 / Math.PI; o.above = Math.max(sl(-6.5), sl(-6), sl(-5.5), sl(-5)); o.below = Math.min(sl(2), sl(3), sl(4), sl(5)); o.bend = 0; for (let u = -9; u < 9; u += .25) o.bend = Math.max(o.bend, Math.abs(sl(u + .5) - sl(u)));
  // 描いた 雪面 と すべる 高さ（見た目の cm）。盛り上がりの 外は 足して いない
  o.draw = 0; o.n = 0; for (let i = 0; i < 260; i++) { const u = (i * .6180339 % 1) * 26 - 13, w = (i * .7548777 % 1) * 26 - 13, p = K.at(u, w), y = __m3d.gy(...p); if (y === null) o.draw = 1e9; else o.draw = Math.max(o.draw, Math.abs(y - __fr.ground(...p)) * 100); o.n++; }
  o.out = 0; for (let i = 0; i < 4000; i++) { const r = 14 + (i * .6180339 % 1) * 300, a = i * 2.39996, p = [K.X + Math.cos(a) * r, K.Z + Math.sin(a) * r]; o.out = Math.max(o.out, Math.abs(__m3d.kn(...p))); } o.old = [[-20, 0], [20, 0], [0, 20], [0, -20], [-60, 30], [60, -30]].map(([u, w]) => K.g(u, w));
  // ジャンプ台（小さい キッカー・長さ 4m・はば 3m）を てっぺんに おく：台の 上の 面と すべる 高さ（見た目の cm）
  const pr = (658.23 - 460) * K.M, pz = (250.92 - 240) * K.M; __m3d.jumps([[658.23, 250.92, .99, 0, 0]]); const r = __fr.ramps()[0]; o.ramp = 0; o.rn = 0; if (r && Math.hypot(r.x - pr, r.z - pz) < .1) for (let i = 1; i < 16; i++) for (let j = -4; j <= 4; j++) { const u = r.L * i / 16, w = r.W * j / 8.4, x = r.x + Math.sin(r.h) * u + Math.cos(r.h) * w, z = r.z + Math.cos(r.h) * u - Math.sin(r.h) * w, y = __m3d.gy(x, z, true); o.rn++; o.ramp = Math.max(o.ramp, y === null ? 1e9 : Math.abs(y - __fr.htop(x, z)) * 100); } return o;
}
function slide() { const K = __k; __m3d.jumps([]); return [7.5, 9, 10, 11, 12, 13, 15, 18].map(v => K.ride(v)); }
function replay() {   // ゆっくり 越えた 記録を、盛り上がりの ない 高さに 書きかえて（＝前の 記録）開く。o.now＝いまの 記録は そのまま
  const K = __k, P = __rp, N = P.RF.length, A = P.REC, o = {}, off = R => { let m = 0, n = 0; for (let i = 0; i < R.n; i++) { const k = i * N, x = R.a[k + 1], z = R.a[k + 3]; if (__m3d.kn(x, z) < .2) continue; n++; m = Math.max(m, Math.abs(R.a[k + 2] - __fr.ground(x, z)), Math.abs(R.a[k + 5] - A.a[k + 5]) - __m3d.kn(x, z)); } return [m, n]; };
  __m3d.jumps([]); A.n = 0; A.t = 0; A.acc = 0; A.cut = true; __fr.tp(...K.at(-13), K.h); for (let i = 0; i < 6; i++) __m3d.step(1 / 60, 1); __fr.FR.v = 7; for (let i = 0; i < 300 && K.u() < 14; i++) __m3d.step(1 / 60, 1); const now = P.fromRec(); if (!now) return null; o.now = off(now); o.same = now.a.every((v, i) => v === A.a[i]);
  for (let i = 0; i < A.n; i++) { const k = i * N, h = __m3d.kn(A.a[k + 1], A.a[k + 3]); A.a[k + 2] -= h; A.a[k + 5] -= h; } const R = P.fromRec(); o.old = off(R); return o;
}

(async () => {
  const T = await B.start(), t0 = Date.now(), open = async (o, fn) => { const p = await T.open(o); await p.page.evaluate(kit); const r = await p.page.evaluate(fn); await p.close(); return r; };
  const [s, a, b, r] = await B.many([() => open({ ls: { mountainDetail: 1 } }, shape), () => open({}, slide), () => open({ ls: { povGear: 1 } }, slide), () => open({}, replay)]);

  console.log('形（国土地理院の 1m 標高と 写真に 合わせた もの）');
  ok('まわりの 坂より 約1.8m 高い 小さな 山が ある', s.top[0] > 1.6 && s.top[0] < 2.2 && Math.hypot(s.top[1], s.top[2]) < 2.5, `${f(s.top[0], 2)}m（まん中から ${f(Math.hypot(s.top[1], s.top[2]))}m）`);
  ok('さしわたしは 8〜13m', s.wide.every(w => w > 8 && w < 13), s.wide.map(w => w + 'm').join('・'));
  ok('山側は ほぼ 平ら、谷側は 急に 落ちる', s.above > -3 && s.above < 6 && s.below < -28 && s.below > -36, `山側 ${f(s.above)}°・谷側 ${f(s.below)}°`);
  ok('角ばって いない（50cm すすんでも 坂は 少しずつ かわる）', s.bend < 9, `いちばん 大きくて ${f(s.bend)}°`);
  ok('描いた 雪面と すべる 高さが 同じ（スキーが うかない・うまらない）', s.cam < 60 && s.n === 260 && s.draw < 1, `260か所で ${f(s.draw, 2)}cm まで`);
  ok('まわりの 地形は 前と 同じ', s.out === 0 && s.old.every((h, i) => Math.abs(h - OLD[i]) < .02), s.old.map(h => f(h, 2)).join(' '));
  ok('てっぺんに ジャンプ台を おくと、台が 丸い 雪に そう', s.rn === 135 && s.ramp < 6, `すべる 高さとの 差 ${f(s.ramp)}cm まで`);

  const line = q => q[1] === null ? `時速${Math.round(q[0])} 雪に そう` : `時速${Math.round(q[0])} ${f(q[1])}→${f(q[2])}m・高さ ${f(q[3])}m・${f(q[4])}秒`;
  for (const [name, R] of [['スキー', a], ['スノーボード', b]]) { console.log(name + 'で まっすぐ 越える'); const fly = R.find(q => q[1] !== null);
    ok('ゆっくりなら 雪に そって 越える', R[0][1] === null && R[1][1] === null, R.slice(0, 2).map(line).join(' ／ '));
    ok('時速 約40km から うく（本当の 形なら そうなる 速さ）', !!fly && fly[0] > 36 && fly[0] < 47, fly ? line(fly) : 'とばない');
    ok('速いほど 高く 長く 飛んで、谷側の 坂に おりる', R[7][3] > R[6][3] && R[6][3] > .6 && R[7][3] < 2.6 && R[7][4] > R[6][4] && R[6][2] > 7 && R[7][2] > R[6][2] && R[7][2] < 24, [R[6], R[7]].map(line).join(' ／ '));
    ok('どの 速さでも 転ばない', R.every(q => !q[5])); }

  console.log('リプレイ');
  ok('いまの 記録は そのまま 見せる', !!r && r.now[1] > 8 && r.now[0] < .1 && r.same, r && `${r.now[1]}コマ・雪との 差 ${f(r.now[0] * 100)}cm`);
  ok('盛り上がりが できる 前の 記録でも、雪に うまらない', !!r && r.old[0] < .1, r && `雪との 差 ${f(r.old[0] * 100)}cm`);

  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
