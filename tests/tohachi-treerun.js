#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：氷ノ山の ツリーラン（v869〜。山頂の すぐ 北。広葉樹の 林・うねり・落ちこみ・沢）を たしかめる。
//   v871〜 マップの ほかの 6か所の 林（鉢伏山・ハチ高原 西／東・東鉢 北／南・氷ノ山国際 西）も。v872〜 広葉樹は 転ばずに 左か 右へ はじかれて、よろけてから 立て直す（杉・小屋は 転ぶ）。
//   node tests/tohachi-treerun.js      … 約2〜3分
// ①近くへ 行く まで 作らない（最初の 地図を 重く しない）②広葉樹だけで、杉は ない ③上から 下まで、木に ぶつからずに 通れる すじが ある ④すべりごたえ（長さ・標高差・斜度・とべる 落ちこみ）
// ⑤木は 雪の 上に 立ち、幹に 当たると 横へ はじかれて 枝の 雪が 落ちる ⑥一度に 描く 木に 上限が ある ⑦うしろからの カメラで 人が 斜面に かくれない ⑧まわりの 地形と 前の リプレイは そのまま ⑨山頂と 尾根（v870〜。杉の ない 雪原に 低い ブナが まばら・ササ・こしき岩・小屋 2つ）、を 見る。
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n);

const OLD = [[-494, 1292, 1030.926], [-640, 1100, 787.4], [-460, 1200, 848.826], [-470, 1060, 630.851], [-545, 935, 469.211], [-600, 1240, 911.274], [-450, 1000, 483.8], [-500, 1330, 1004.374]];   // はんいの 外の 高さ（v868 で 測った もの。山の いちばん ひくい 所から m）

// ── ページの 中で うごく ところ ──
async function arrive() {   // 出発の 場所へ。木と 細かい 高さが そろうまで 待つ。返すのは、行く 前に 何か 作って いたか
  const n0 = __m3d.br().BR.n + (__m3d.br().BR.busy ? 1 : 0); __m3d.freeze(false); __fr.go('spot:treerun'); const t0 = performance.now();
  while (performance.now() - t0 < 60000) { const b = __m3d.br(); if (b.BR.n && b.sh() && b.BR.ch.every(t => t.fine)) break; await new Promise(r => setTimeout(r, 100)); }
  __m3d.freeze(true); const M = 3.8948, F = __fr.FR; window.__k = { M, X: x => (x - 460) * M, Z: y => (y - 240) * M, x: X => X / M + 460, y: Z => Z / M + 240,
    fall: (X, Z) => { const g = __fr.ground; return Math.atan2(g(X - 8, Z) - g(X + 8, Z), g(X, Z - 8) - g(X, Z + 8)); },
    put(X, Z, h, v) { F.crash = null; F.air = false; F.hold = false; F.x = X; F.z = Z; F.y = __fr.ground(X, Z); F.h = F.ch = h; F.v = v; F.sx = F.sy = 0; } };
  // (x,y) の 近くへ うつって、L の 所の 細かい 高さが 読めて、地面の 網も 作りおわる（40コマ かわらない）まで 待つ（遠い 所の 分は しまわれて いる）
  __k.load = async (x, y, L) => { __m3d.freeze(false); const t = performance.now(); do { __k.put(__k.X(x), __k.Z(y), 0, 0); F.hold = true; await new Promise(r => setTimeout(r, 150)); } while (performance.now() - t < 25000 && !(L.every(q => __m3d.br().fine(q[0], q[1])) && __m3d.br().BR.ch.every(t => t.fine))); for (let n = 0, was = 0; n < 40 && performance.now() - t < 60000;) { await new Promise(r => requestAnimationFrame(r)); const BR = __m3d.br().BR; let h = 0; for (let i = 0; i < BR.n; i += 37) h += __fr.ground(__k.X(BR.x[i]), __k.Z(BR.y[i])); n = h === was ? n + 1 : 0; was = h; } __m3d.freeze(true); return L.filter(q => !__m3d.br().fine(q[0], q[1])).length; };
  return { n0, spot: [__k.x(F.x), __k.y(F.z)], ms: performance.now() - t0 };
}
async function woods() {   // 木・すじ・斜度
  const b = __m3d.br(), { BR, Z } = b, N0 = Z.i0, N1 = Z.i1, K = __k, miss = await K.load(-545, 1120, Array.from(BR.x, (x, i) => [x, BR.y[i], i]).filter(q => q[2] >= N0 && q[2] < N1 && b.inside(q[0], q[1]))), o = { miss, n: 0, bush: 0, kind: [0, 0, 0, 0, 0], seat: 0, inLane: 0, out: 0, cedar: 0, cedarAll: 0, e: 0, nn: 0 }, cp = __m3d.camP(), mid = [];
  for (let i = N0; i < N1; i++) { const x = BR.x[i], y = BR.y[i], k = BR.k[i]; { const D = Math.hypot(K.X(x) - cp[0], K.Z(y) - cp[2]), e = Math.abs(BR.m[i * 16 + 13] - __fr.ground(K.X(x), K.Z(y))); if (D < 95) { o.nn++; o.seat = Math.max(o.seat, e); } else if (D < 340) mid.push(e); } if (b.wide(x, y) <= 0 && Math.hypot(x - b.rock[0], y - b.rock[1]) > 8.5) o.out++; if (k > 4) { if (k === 5) o.bush++; else o.sasa = (o.sasa || 0) + 1; continue; } o.n++; o.kind[k]++; if (b.lane(x, y) < -1.7) o.inLane++; }
  mid.sort((p, q) => p - q); o.mid = mid[Math.floor(mid.length * .98)]; const T = b.xt(); o.cedarAll = T.n; for (let i = 0; i < T.n; i++) { const e = b.wide(T.x[i], T.y[i]); if (e > 8.5) o.cedar++; else if (e > 0) o.e++; }
  // 1m ごとの 表に「幹から 1.5m より 近い 所」を ぬって、上から 下まで 通れる 道を さがす（はば 3m。のぼり返しは しない）
  const W = Math.floor(Z.w * K.M), H = Math.floor(Z.h * K.M), no = new Uint8Array(W * H), hh = new Float32Array(W * H), at = (u, v) => [Z.x + u / K.M, Z.y + v / K.M];
  for (let i = N0; i < N1; i++) { if (BR.k[i] > 4) continue; const t = b.trunk(i), u = (t[0] - Z.x) * K.M, v = (t[1] - Z.y) * K.M, r = 1.5 + t[2]; for (let j = Math.max(0, Math.ceil(v - r)); j <= Math.min(H - 1, v + r); j++) for (let k = Math.max(0, Math.ceil(u - r)); k <= Math.min(W - 1, u + r); k++) if ((k - u) ** 2 + (j - v) ** 2 < r * r) no[j * W + k] = 1; }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const [x, y] = at(i, j), k = j * W + i; if (!b.inside(x, y)) no[k] = 1; else hh[k] = __fr.ground(K.X(x), K.Z(y)) / 1.35; }
  const q = [], from = new Int32Array(W * H).fill(-1), s = Math.round((1258 - Z.y) * K.M) * W + Math.round((-505 - Z.x) * K.M); from[s] = s; q.push(s); let low = s; o.start = no[s];
  for (let a = 0; a < q.length; a++) { const k = q[a]; if (hh[k] < hh[low]) low = k; for (const d of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) { const n = k + d; if (n < 0 || n >= W * H || no[n] || from[n] >= 0 || hh[n] > hh[k] + .12) continue; from[n] = k; q.push(n); } }
  o.drop = hh[s] - hh[low]; o.len = 0; for (let k = low; k !== s; k = from[k]) { const p = from[k], dx = k % W - p % W, dy = (k / W | 0) - (p / W | 0); o.len += Math.hypot(dx, dy); }
  // すじの 斜度（20m ごと）
  o.lanes = b.lanes.slice(0, 2).map(P => { let l = 0, S = []; const h = i => __fr.ground(K.X(P[i]), K.Z(P[i + 1])) / 1.35; for (let i = 1; i + 3 < P.length; i += 2) { const d = Math.hypot(P[i + 2] - P[i], P[i + 3] - P[i + 1]) * K.M; l += d; S.push(Math.atan((h(i) - h(i + 2)) / d) * 180 / Math.PI); } return { l, drop: h(1) - h(P.length - 2), top: Math.max(...S), n30: S.filter(v => v > 28).length / S.length }; });
  return o;
}
async function summit() {   // 山頂と 尾根：高さごとの 木の こみ方・大きさ・しゅるい、こしき岩、小屋
  const b = __m3d.br(), { BR, W } = b, K = __k, F = __fr.FR, band = [[1200, 1300], [1340, 1440], [1455, 1520]], o = { band: band.map(() => ({ a: 0, n: 0, low: 0, h: [] })), hut: 0, hn: 0, over: 0 }, of = e => band.findIndex(q => e >= q[0] && e < q[1]);
  for (let y = W.y; y < W.y + W.h - 1; y++) for (let x = W.x; x < W.x + W.w - 1; x++) if (b.wide(x, y) > 6 && b.lane(x, y) > 2) { const i = of(b.el(x, y)); if (i >= 0) o.band[i].a += K.M * K.M / 1e4; }
  for (let i = b.Z.i0; i < b.Z.i1; i++) { const x = BR.x[i], y = BR.y[i], k = BR.k[i], j = of(b.el(x, y)); if (k === 6) { o.sasa = (o.sasa || 0) + 1; if (b.el(x, y) < 1390) o.sasaLow = (o.sasaLow || 0) + 1; } if (k > 4 || j < 0 || b.wide(x, y) <= 6 || b.lane(x, y) <= 2) continue; const q = o.band[j]; q.n++; if (k === 4 || k === 2) q.low++; q.h.push(b.P[k][0] * BR.s[i]); }
  for (const q of o.band) { q.h.sort((p, r) => p - r); q.h = q.h[q.h.length >> 1]; q.d = q.n / q.a; q.low /= q.n; }
  o.miss = await K.load(b.hut[0], b.hut[1], [b.hut, b.rock]); o.seat = 0; o.over = BR.wall.length === 2; for (const [hi, w] of BR.wall.entries()) { const rot = BR.huts[hi].rotation.y; o.seat = Math.max(o.seat, Math.abs(BR.huts[hi].position.y - __fr.ground(w[0], w[1]))); o.over = o.over && !__fr.hit(w[0], w[1], w[6] + 1) && !!__fr.hit(w[0], w[1], w[6] - 3); for (let i = 0; i < 8; i++) { const h = i * Math.PI / 4, X = w[0] - Math.sin(h) * 13, Z = w[1] - Math.cos(h) * 13; let free = true; for (let q = 0; q < 6; q += .5) if (__fr.hit(X + Math.sin(h) * q, Z + Math.cos(h) * q)) free = false; if (!free) continue; const up = (__fr.ground(w[0], w[1]) - __fr.ground(X, Z)) / 1.35; o.hn++; K.put(X, Z, h, 9); for (let s = 0; s < 4 && !F.crash; s += 1 / 60) __m3d.step(1 / 60, 1); const c = Math.cos(rot), q = Math.sin(rot), dx = F.x - w[0], dz = F.z - w[1], inside = Math.abs(dx * c - dz * q) < w[4] - .1 && Math.abs(dx * q + dz * c) < w[5] - .1; if (inside) o.in = (o.in || 0) + 1; if (F.crash && F.crash.kind === 'bld') o.hut++; else if (up < 2) o.miss2 = (o.miss2 || 0) + 1; } } F.crash = null;
  // 岩：雪の 面から 出て いる 所の 高さ・ひろがり
  const g = BR.rock && BR.rock.geometry.attributes, R = o.rock = { n: 0, r: 0, top: 0, tri: BR.rock ? BR.rock.geometry.index.count / 3 : 0 }; if (g) for (let i = 0; i < g.rk.count; i++) { if (g.rk.getX(i) < .6) continue; const X = g.position.getX(i), Z = g.position.getZ(i), up = (g.position.getY(i) - __fr.ground(X, Z)) * g.normal.getY(i);   // 面から まっすぐ 出て いる 分
     R.n++; R.r = Math.max(R.r, Math.hypot(X - K.X(b.rock[0]), Z - K.Z(b.rock[1]))); R.top = Math.max(R.top, up); } return o; }
async function around(OLD) { const K = __k, b = __m3d.br(), o = { edge: 0, n: 0, d: [] }; for (const [x, y, h] of OLD) { const m = await K.load(x, y, [[x, y]]); o.d.push(m || b.inside(x, y) ? 9 : __fr.ground(K.X(x), K.Z(y)) / 1.35 - h); }
  for (let i = 0; i < 4000; i++) { const x = b.Z.x + 1 + (i * .6180339 % 1) * (b.Z.w - 3), y = b.Z.y + 1 + (i * .7548777 % 1) * (b.Z.h - 3); if (!b.inside(x, y)) { o.n++; o.edge = Math.max(o.edge, Math.abs(b.rise1(x, y))); } } return o; }
function drops() {   // 落ちこみへ、下りの 向きに まっすぐ：[時速, とんだ 数, しらべた 数, いちばん 長い 空中（秒）]
  const K = __k, F = __fr.FR, D = __m3d.br().Z.D; return [5, 13].map(v => { let n = 0, fly = 0, top = 0, down = 0; for (const [x, y, fx, fy] of D) { const X = K.X(x) - fx * 14, Z = K.Z(y) - fy * 14; let free = true; for (let d = 0; d < 26; d += .5) if (__fr.hit(X + fx * d, Z + fy * d)) free = false; if (!free) continue; n++; K.put(X, Z, Math.atan2(fx, fy), v); let t = 0, air = 0; for (; t < 5; t += 1 / 60) { __m3d.step(1 / 60, 1); if (F.crash) { if (air > .2 && F.crash.kind !== 'tree') down++; break; } if (F.air) air += 1 / 60; else if (air) break; if (Math.hypot(F.x - X, F.z - Z) > 40) break; } if (air > .2) fly++; top = Math.max(top, air); } return [v * 3.6, fly, n, top, down]; });
}
async function hit(board) {   // 幹へ まっすぐ・少し 左・少し 右：転ばず、左か 右へ はじかれて、よろけて 立て直す。雪が 落ちる。てっぺんの 上では 当たらない。杉は 転ぶ。リプレイでも 同じ
  const K = __k, F = __fr.FR, b = __m3d.br(), { BR } = b, P = __rp, A = P.REC, o = { n: 0, bump: 0, fall: 0, side: 0, both: [0, 0], turn: [], slow: [], end: [], move: [], yuki: 0, over: 0, by: 0, cedar: [0, 0], bodies: [] }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let rec = null;
  const free = (X, Z, h, a, z, w = 0) => { for (let q = a; q < z; q += .4) for (const e of w ? [-w, 0, w] : [0]) if (__fr.hit(X + Math.sin(h) * q + Math.cos(h) * e, Z + Math.cos(h) * q - Math.sin(h) * e)) return false; return true; };
  for (let i = b.Z.i0; i < b.Z.i1 && o.n < 12; i++) { if (BR.k[i] !== o.n % 5 || BR.y[i] > 1235 || BR.y[i] < 1090) continue; const t = b.trunk(i), X = K.X(t[0]), Z = K.Z(t[1]), h = K.fall(X, Z); if (!free(X, Z, h, -13, -1.6) || !free(X, Z, h, 1.6, 9, 1.6)) continue;
    const q = [0, .2, -.2, .32, -.32][o.n % 5]; o.n++; if (o.n === 1) { A.n = 0; A.t = 0; A.acc = 0; A.cut = true; } K.put(X - Math.sin(h) * 9 + Math.cos(h) * q, Z - Math.cos(h) * 9 - Math.sin(h) * q, h, 8); F.bmp = null; for (let s = 0; s < 3 && !F.crash && !F.bmp; s += 1 / 60) { o.v = F.v; __m3d.step(1 / 60, 1); }
    if (F.bmp) { const B0 = F.bmp, v0 = o.v, live = []; o.bump++; o.both[B0.sd > 0 ? 0 : 1]++; if (Math.abs(q) < .1 || B0.sd === Math.sign(q)) o.side++; o.slow.push(F.v / v0); let end = 0, in_ = 0, lean = 0; const l0 = __m3d.rp().lean; for (let s = 0; s < 96; s++) { __m3d.step(1 / 60, 1); if (F.crash) break; if (F.bmp) { end = s / 60; if (o.n === 1) live.push([F.bmp.t, F.bmp.sd]); } else if (end) break; lean = Math.max(lean, Math.abs(__m3d.rp().lean - l0)); const k = __fr.hit(F.x, F.z, F.y); if (k && k[5] != null) in_++; if (s === 18) o.turn.push(wrap(F.h - h) * B0.sd * 57.3); }
      o.end.push(end); o.move.push(lean); o.in = (o.in || 0) + in_; if (o.n === 1) { while (A.n < 90 && !F.crash) __m3d.step(1 / 60, 1); const R = P.fromRec(); const N = P.RF.length, was = [B0.sd, live.length]; if (R) { P.open(R); let n = 0, sd = 0, ok = true, t = -1; const z = window.__frz; window.__frz = false; P.RPL.play = true; for (let s = 0; s < 240; s++) { __m3d.step(1 / 60, 1); __m3d.spr(1 / 60); if (F.bmp) { n++; if (!sd) sd = F.bmp.sd; if (F.bmp.t < t - .02 && F.bmp.t > .1) ok = false; t = F.bmp.t; } } rec = [was, [sd, n], ok, (__fr.yuki().plan || []).length]; window.__frz = z; P.close(); } } }
    if (F.crash) o.fall++; __m3d.step(1 / 60, 40); if (__fr.yuki().hits.some(e => Math.hypot(e[0] - X, e[1] - Z) < 4)) o.yuki++;
    const top = BR.m[i * 16 + 13] + b.P[BR.k[i]][0] * BR.s[i]; if (!__fr.hit(X, Z, top + 1) && __fr.hit(X, Z, top - 3)) o.over++; if (!__fr.hit(X + Math.cos(h) * 1.1, Z - Math.sin(h) * 1.1)) o.by++; }
  for (let q = 0; q < 90000 && o.cedar[0] < 5; q++) { const X = -470 + (q * .6180339 % 1) * 900, Z = -200 + (q * .7548777 % 1) * 700, k = __fr.hit(X, Z); if (!k || k[0] !== 'tree' || k[5] != null) continue; const h = K.fall(k[1], k[2]); if (!free(k[1], k[2], h, -8, -1.8)) continue; o.cedar[0]++; F.bmp = null; K.put(k[1] - Math.sin(h) * 6, k[2] - Math.cos(h) * 6, h, 8); for (let s = 0; s < 90 && !F.crash; s++) __m3d.step(1 / 60, 1); if (F.crash) o.cedar[1]++; }
  F.crash = null; o.rec = rec; o.turn.sort((p, q) => p - q); return o;
}
async function zone(id) {   // ほかの 林：木・すじ・まわり・よけずに すべっても 転ばない（杉だけは 転ぶ）
  const b = __m3d.br(), { BR } = b, M = 3.8948, X = x => (x - 460) * M, Y = y => (y - 240) * M, G = __fr.ground, F = __fr.FR, Q = b.BZ.find(q => q.id === id), o = { id, n0: BR.n, n: 0, kind: [0, 0, 0, 0, 0], seat: 0, nn: 0, off: 0, core: 0, cedar: 0, lane: 0, lanes: Q.R.length }; __m3d.freeze(false); __fr.go('spot:' + id);
  for (const t0 = performance.now(); performance.now() - t0 < 90000 && !(Q.ok && Q.ch.every(t => t.fine)) && !(Q.ok && performance.now() - t0 > 45000);) await new Promise(r => setTimeout(r, 120)); if (!Q.ok) return o;
  for (let n = 0, was = 0, t = performance.now(); n < 40 && performance.now() - t < 40000;) { await new Promise(r => requestAnimationFrame(r)); let h = 0; for (let i = Q.i0; i < Q.i1; i += 23) h += G(X(BR.x[i]), Y(BR.y[i])); n = h === was ? n + 1 : 0; was = h; }   // 地面の 網が 作りおわる まで
  __m3d.freeze(true); F.hold = false; F.v = 4; __m3d.step(1 / 60, 30); o.pick = __fr.pkKeys().includes('spot:' + id) && Q.nm.length > 2 && b.at(F.x / M + 460, F.z / M + 240) === Q; const cp = __m3d.camP();
  for (let i = Q.i0; i < Q.i1; i++) { if (BR.gone[i]) continue; const x = BR.x[i], y = BR.y[i], k = BR.k[i]; if (k < 5) { o.n++; o.kind[k]++; } if (Math.hypot(X(x) - cp[0], Y(y) - cp[2]) < 95) { o.nn++; o.seat = Math.max(o.seat, Math.abs(BR.m[i * 16 + 13] - G(X(x), Y(y)))); } const c = x >= 0 && y >= 0 && x < 920 && y < 480; if (c && b.off(x, y)) o.off++; if (c) o.core = Math.max(o.core, Math.abs(b.rise1(x, y))); }
  // すじ（まん中・左右 1.2m）に 木が ない。上から 下まで 下って いる
  o.up = 0; o.drop = 0; for (const P of Q.R) { let was = null, go = Array(37).fill(true); const h0 = G(X(P[1]), Y(P[2])); for (let i = 1; i + 3 < P.length; i += 2) { const L = Math.hypot(P[i + 2] - P[i], P[i + 3] - P[i + 1]) * M, dx = (P[i + 2] - P[i]) * M / L, dz = (P[i + 3] - P[i + 1]) * M / L; for (let d = 0; d < L; d++) { const no = []; for (let s = -21; s <= 21; s++) { const k = __fr.hit(X(P[i]) + dx * d - dz * s * .5, Y(P[i + 1]) + dz * d + dx * s * .5); no.push(!!k); if (k && k[5] == null && Math.abs(s) < 4) o.cedar++; } const now = []; for (let a = 0; a < 37; a++) now.push((go[a - 1] || go[a] || go[a + 1]) && !no.slice(a, a + 7).some(v => v)); go = now; } const h = G(X(P[i]), Y(P[i + 1])); if (was != null) o.up = Math.max(o.up, h - was); was = h; } if (go.some(v => v)) o.lane++; o.drop = Math.max(o.drop, (h0 - G(X(P[P.length - 2]), Y(P[P.length - 1]))) / 1.35); }
  let u = 7; const R = () => (u = u * 16807 % 2147483647) / 2147483647, fall = () => { const a = G(F.x + 6, F.z) - G(F.x - 6, F.z), c = G(F.x, F.z + 6) - G(F.x, F.z - 6); return Math.atan2(-a, -c); }; o.runs = o.bump = o.fall = o.oth = o.in = 0;
  for (let q = 0; q < 12; q++) { let x, y, n = 0; do { x = Q.x + R() * Q.w; y = Q.y + R() * Q.h; } while (++n < 4000 && (!(b.at(x, y) && b.at(x, y).id === id) || __fr.hit(X(x), Y(y)))); o.runs++; F.crash = F.bmp = null; F.air = false; F.hold = false; F.x = X(x); F.z = Y(y); F.y = G(F.x, F.z); F.v = 6; F.sx = F.sy = 0; F.h = F.ch = fall(); let was = null; for (let t = 0; t < 9; t += 1 / 60) { const h = fall(), da = Math.atan2(Math.sin(h - F.h), Math.cos(h - F.h)); F.sx = F.bmp && F.bmp.t < .5 ? 0 : Math.max(-1, Math.min(1, -da * 1.6)); __m3d.step(1 / 60, 1); if (F.bmp && F.bmp !== was) o.bump++; was = F.bmp; if (F.crash) { const k = __fr.hit(F.crash.x ?? F.x + Math.sin(F.h), F.crash.z ?? F.z + Math.cos(F.h)); if (k && k[5] != null) o.fall++; else o.oth++; break; } const k = __fr.hit(F.x, F.z, F.y); if (k && k[5] != null) o.in++; } } F.crash = F.bmp = null; return o; }
function camera() {   // 大きく 曲がりながら すべって、人の 胸が 斜面と 新雪の かげに 入る コマの わりあい（%）・一度に 描く 木
  const K = __k, F = __fr.FR, G = __fr.ground, b = __m3d.br(), P = b.U.uPwD.value; let n = 0, hid = 0; const o = { near: 0, far: 0 }; for (const [x, y, s] of [[-505, 1258, 1], [-512, 1160, -1], [-524, 1246, -1], [-541, 1180, 1]]) { K.put(K.X(x), K.Z(y), 0, 8); F.h = F.ch = K.fall(F.x, F.z); for (let t = 0; t < 9; t += 1 / 60) { const h = K.fall(F.x, F.z) + .7 * s * Math.sin(t * 1.9), da = Math.atan2(Math.sin(h - F.h), Math.cos(h - F.h)); F.sx = Math.max(-1, Math.min(1, -da * 2.4)); __m3d.step(1 / 60, 1); if (F.crash) { F.crash = null; F.x += Math.sin(F.h) * 2; F.z += Math.cos(F.h) * 2; F.v = 6; } if (Math.round(t * 60) % 6 === 0) b.upd(); o.near = Math.max(o.near, b.BR.near.reduce((s, m) => s + m.count, 0)); o.far = Math.max(o.far, b.BR.ch.filter(t => t.im && t.im.visible).length); if (t < 1.2) continue;
      const c = __m3d.camP(), y0 = F.y + 1.1; let v = true; for (let i = 2; i < 30; i++) { const q = i / 30; if (G(F.x + (c[0] - F.x) * q, F.z + (c[2] - F.z) * q) + P > y0 + (c[1] - y0) * q) { v = false; break; } } n++; if (!v) hid++; }
    } o.hid = 100 * hid / n; o.range = b.N.value.x; return o; }
function replay() {   // 起伏を こえた 記録と、それを 起伏の ない 高さに 書きかえた もの（＝前の 版の 記録）を 開く：[雪との 差（m）, 起伏の ある コマ]
  const K = __k, P = __rp, A = P.REC, N = P.RF.length, b = __m3d.br(), up = (X, Z) => b.rise1(K.x(X), K.y(Z)) * 1.35, see = () => { const R = P.RPL.R; let m = [], n = 0; for (let i = 0; i < R.n; i++) { const k = i * N, X = R.a[k + 1], Z = R.a[k + 3]; if (Math.abs(up(X, Z)) < .3) continue; n++; m.push(Math.abs(R.a[k + 2] - __fr.ground(X, Z))); } m.sort((p, q) => p - q); return [m[Math.floor(m.length * .8)], n]; };
  A.n = 0; A.t = 0; A.acc = 0; A.cut = true; K.put(K.X(-524), K.Z(1246), 0, 5); __fr.FR.h = __fr.FR.ch = K.fall(__fr.FR.x, __fr.FR.z); for (let i = 0; i < 600; i++) { __m3d.step(1 / 60, 1); if (__fr.FR.crash) break; }
  const R = P.fromRec(); if (!R) return null; const old = { ...R, a: R.a.slice() }; for (let i = 0; i < R.n; i++) { const k = i * N, h = up(R.a[k + 1], R.a[k + 3]); old.a[k + 2] -= h; old.a[k + 5] -= h; } const o = {}; P.open(R); o.now = see(); P.close(); P.open(old); o.old = see(); P.close(); return o; }

(async () => {
  const T = await B.start(), t0 = Date.now(), open = async (o, ...fn) => { const p = await T.open(o), r = []; r.push(await p.page.evaluate(arrive)); for (const g of fn) r.push(await p.page.evaluate(...[g].flat(1))); await p.close(); return r; };
  const name = () => { __k.put(__k.X(-505), __k.Z(1240), 0, 5); __m3d.step(1 / 60, 30); const t = document.body.innerText; return [__fr.pkKeys().includes('spot:treerun'), t.includes('氷ノ山 ツリーラン')]; };
  const more = async (...ids) => { const p = await T.open({}), r = []; for (const id of ids) r.push(await p.page.evaluate(zone, id)); await p.close(); return r; };
  const [[go, w], [, d, h, nm], [, c], [, r], [, a], [, m], [, hb], za, zb, zc] = await B.many([() => open({}, woods), () => open({}, drops, [hit, 0], name), () => open({ snow: 30, ls: { povCam: 3, mountainDetail: 1 } }, camera), () => open({}, replay), () => open({}, [around, OLD]), () => open({}, summit), () => open({ ls: { povGear: 1 } }, [hit, 1]), () => more('hachibuse', 'kogenw'), () => more('kogene', 'higashin'), () => more('higashis', 'kokusaiw')]);

  console.log('作る とき・場所');
  ok('近くへ 行く まで 何も 作らない（最初の 地図は 前と 同じ 重さ）', go.n0 === 0);
  ok('「場所」から えらべて、いる 所の 名前が 出る', nm[0] && nm[1]); ok('山頂の すぐ 北から 始まる', Math.hypot(go.spot[0] + 505, go.spot[1] - 1262) < 4, go.spot.map(v => f(v)).join(', '));

  console.log('林');
  ok('広葉樹が 1万本 より 多く、低い 枝も 出て いる', w.n > 10000 && w.n < 24000 && w.bush > 800, `木 ${w.n}本・低い 枝 ${w.bush}`);
  ok('5しゅるいの 形が まざる（どれも 3% より 多い）', w.kind.every(n => n > w.n * .03), w.kind.map(n => f(100 * n / w.n, 0) + '%').join('・'));
  ok('この 中に 杉は ない（まわりの 杉は そのまま）', w.cedar === 0 && w.e < 180 && w.cedarAll > 10000 && w.out === 0, `中 ${w.cedar}本・ふち ${w.e}本・まわり ${w.cedarAll}本`);
  ok('どの 木も 雪の 上に 立つ', w.miss === 0 && w.nn > 200 && w.seat < .02 && w.mid < .8, `近くの ${w.nn}本は ずれ ${f(w.seat * 100)}cm まで・95〜340m は 地面の 網が 粗くなる 分だけ（98% が ${f(w.mid * 100, 0)}cm まで）${w.miss ? '・高さが 読めない ' + w.miss : ''}`);

  console.log('すべりごたえ');
  ok('すじの まん中に 木は ほとんど ない', w.inLane < 30, `${w.inLane}本`);
  ok('上から 下まで、はば 3m を たもって 通れる', !w.start && w.drop > 450 && w.len > 850, `標高差 ${f(w.drop, 0)}m・長さ ${f(w.len, 0)}m`);
  ok('急な 所が 長く つづく', w.lanes.every(l => l.drop > 450 && l.top > 33 && l.top < 48 && l.n30 > .2), w.lanes.map(l => `${f(l.l, 0)}m で ${f(l.drop, 0)}m 下る・いちばん 急な 所 ${f(l.top, 0)}°・28°より 急 ${f(100 * l.n30, 0)}%`).join(' ／ '));
  ok('とべる 落ちこみが あって、速く 入るほど とびやすい', d[1][1] >= 7 && d[1][1] > d[0][1] && d[1][3] > .5 && d[1][3] < 2.4, d.map(q => `14m 手前で 時速${f(q[0], 0)}：${q[2]}か所の うち ${q[1]}・いちばん 長くて ${f(q[3])}秒`).join(' ／ '));
  ok('とんだ あと、木に 当たらなければ 転ばない', d.every(q => q[4] === 0), d.map(q => q[4]).join('・'));

  console.log('ぶつかる・見える');
  for (const [t, q] of [['スキー', h], ['スノーボード', hb]]) { ok(`${t}：幹に 当たっても 転ばず、枝の 雪が 落ちる`, q.n === 12 && q.bump === 12 && q.fall === 0 && q.yuki === 12 && !q.in, `${q.n}本：はじかれる ${q.bump}・転ぶ ${q.fall}・雪 ${q.yuki}・幹の 中に 入る ${q.in || 0}コマ`);
    ok(`${t}：当たった がわの 反対（左か 右）へ、進む 向きが 少し かわる`, q.side === 12 && Math.min(...q.both) >= 3 && q.turn[0] > 3 && q.turn[q.turn.length >> 1] > 8 && q.turn[q.turn.length - 1] < 48 && q.slow.every(v => v > .5 && v < .99), `左 ${q.both[0]}・右 ${q.both[1]}／${f(q.turn[0], 0)}〜${f(q.turn[q.turn.length - 1], 0)}°（まん中 ${f(q.turn[q.turn.length >> 1], 0)}°）・速さは ${f(100 * Math.min(...q.slow), 0)}〜${f(100 * Math.max(...q.slow), 0)}% のこる`);
    ok(`${t}：体が よろけて、1.5秒までに 立て直す`, q.move.every(v => v > .04 && v < 1.2) && q.end.every(v => v > 1.1 && v < 1.6), `体の かたむき ${f(57.3 * Math.min(...q.move), 0)}〜${f(57.3 * Math.max(...q.move), 0)}°・${f(Math.min(...q.end))}〜${f(Math.max(...q.end))}秒`);
    ok(`${t}：リプレイでも 同じ 木で 同じ 方へ よろけて、雪が 落ちる`, !!q.rec && q.rec[0][0] === q.rec[1][0] && q.rec[1][1] >= q.rec[0][1] - 3 && q.rec[2] && q.rec[3] >= 1, q.rec && `${q.rec[0][1]}コマ → ${q.rec[1][1]}コマ・雪 ${q.rec[3]}本`); }
  ok('杉は 前の まま 転ぶ', h.cedar[0] === 5 && h.cedar[1] === 5, `${h.cedar[1]}／${h.cedar[0]}本`);
  ok('幹の 1.1m よこは 通れて、てっぺんの 上なら 当たらない', h.by >= 10 && h.over === 12, `よこ ${h.by}・上 ${h.over}`);
  ok('うしろからの カメラで、人が 斜面の かげに かくれ つづけない', c.hid < 6, `${f(c.hid)}%`);
  ok('くわしく 描く 木は 近くだけ（上限が ある）', c.near > 20 && c.near <= 950 && c.far <= 30 && c.range <= 36, `近く ${c.near}本（${f(c.range, 0)}m まで）・遠くの かたまり ${c.far}`);

  console.log('マップの ほかの 林');
  for (const z of [...za, ...zb, ...zc]) { ok(`${z.id}：広葉樹が ならび、雪の 上に 立って、コースや 消した 所には 生えない`, z.n > 1500 && z.kind.filter(n => n > z.n * .03).length >= 4 && z.off === 0 && z.nn > 5 && z.seat < .05 && z.pick, `${z.n}本・ずれ ${f(100 * z.seat)}cm`);
    ok(`${z.id}：すじが ${z.lanes}本、はば 3m を たもって 下まで 通れて、ずっと 下り。スキー場の 中の 地形は 前の まま`, z.lanes >= 2 && z.lane === z.lanes && z.cedar === 0 && z.up < .35 && z.drop > 60 && z.core < .001, `標高差 ${f(z.drop, 0)}m・通れる ${z.lane}本・杉 ${z.cedar}・のぼり返し ${f(z.up)}m`);
    ok(`${z.id}：よけずに すべっても、広葉樹では 転ばない`, z.runs === 12 && z.bump >= 4 && z.fall === 0 && z.in === 0, `${z.runs}回：はじかれる ${z.bump}・転ぶ ${z.fall}（杉など ${z.oth}）`); }

  console.log('山頂と 尾根');
  ok('上ほど 木が まばらで 低い', m.band[0].d > m.band[1].d * 1.15 && m.band[1].d > m.band[2].d * 1.6 && m.band[2].n > 60 && m.band[0].h > m.band[2].h * 1.6 && m.band[2].h > 3 && m.band[2].h < 7, ['1,200m〜', '1,340m〜', '1,455m〜'].map((t, i) => `${t} 1ha に ${f(m.band[i].d, 0)}本・高さ ${f(m.band[i].h)}m`).join(' ／ '));
  ok('上は 横へ 広がる ブナと 株立ちが おもで、下は いろいろ', m.band[2].low > .7 && m.band[0].low < .5, m.band.map(q => f(100 * q.low, 0) + '%').join('・'));
  ok('ササは 山頂の まわりだけに 出て いる', m.sasa > 700 && m.sasa < 4000 && !m.sasaLow, `${m.sasa}かぶ`);
  ok('こしき岩が 急な 面に 出て いる（ひとかたまり）', !m.miss && m.rock.n > 400 && m.rock.r < 60 && m.rock.top > 1 && m.rock.top < 3.5 && m.rock.tri < 12000, `${m.rock.n}点・中心から ${f(m.rock.r, 0)}m まで・面から ${f(m.rock.top)}m・三角形 ${m.rock.tri}`);
  ok('山頂の 小屋 2つは 雪の 上に 立ち、ぶつかると 転ぶ。屋根の 上なら 当たらない', m.seat < .05 && m.hn >= 12 && m.hut >= 10 && !m.in && !m.miss2 && m.over, `${m.hn}方向の うち ${m.hut}（ほかは 登りで 手前に 止まる）・中に 入る ${m.in || 0}・ずれ ${f(m.seat * 100)}cm`);

  console.log('まわり・前の リプレイ');
  ok('はんいの 外の 地形は 前と 同じ', a.d.every(v => Math.abs(v) < .02) && a.edge < .02 && a.n > 800, `${OLD.length}か所 ${f(Math.max(...a.d.map(Math.abs)) * 100)}cm・ふち ${f(a.edge * 100)}cm まで`);
  ok('いまの 記録も、起伏が できる 前の 記録も、雪に そって 見える', !!r && r.now[1] > 30 && r.now[0] < .12 && r.old[0] < .12, r && `雪との 差 いま ${f(r.now[0] * 100)}cm・前 ${f(r.old[0] * 100)}cm（${r.now[1]}コマ）`);

  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
