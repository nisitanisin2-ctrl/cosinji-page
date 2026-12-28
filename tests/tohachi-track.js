#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：圧雪の シュプール（v832〜）を たしかめる。
//   node tests/tohachi-track.js      … 約40秒
// 圧雪の みぞは「板の かどが 切った 急な かべ（影の 線）・けずられて しま模様の 消えた 底・外がわに よせられた 白い 雪」。①形（1本ずつの 細い みぞ・雪面に ちょうど のる・外がわだけ 雪が 高い）
// ②絵（ほんとうに 見える・しま模様が 消える・影の 線が ある・日の 向きを かえると 影の がわが 入れかわる）③板を ずらすと 太い ④とぎれる 所は うすく 終わる・消したら のこらない ⑤深い 新雪の みぞは 前の まま（圧雪の みぞに ならない）⑥板の 上に 重なって 描かれない（v847）⑦急斜面でも 板の はばより 太く ならない（v849）を 見る。
// v833：スキーの みぞは 前の 版（9.7cm）より 細い。
// むかし、雪面に うもれて シュプールが 見えなく なった こと（v755）が あるので、「ある・なし」の 絵を くらべて 見えて いる ことも たしかめる。
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n);

// 左右に 曲がりながら すべる。hard＝板を ずらして すべる。かえす もの：いちばん 深く 曲がって いる 区間の 数と、上から 見た 絵の よこ 1列
async function run({ hard, spot, pics }) {
  const G = __fr, F = G.FR, M = 3.8948; __m3d.np.NP.on = false;
  if (spot) G.tp(spot[0], spot[1], spot[2]); else { const C = __m3d.np.courses().find(c => c.id === 'centerB'); G.tp(C.x[30], C.z[30], Math.atan2(C.nz[30], -C.nx[30])); }
  G.trk().reset(); F.v = 11; F.hold = false; const T = hard ? 90 : 115;
  for (let i = 0; i < 330; i++) { const c = Math.floor((i + T / 2) / T) % 2 ? -1 : 1, p = ((i + T / 2) % T) / T; F.sx = c * (hard ? 1 : .62) * Math.min(1, Math.sin(Math.PI * p) * 1.5); F.sy = hard && p > .3 && p < .85 ? -.32 : 0; __m3d.step(1 / 60, 1); }
  const K = G.trk(), P = K.P, S = K.size, R = K.row, n = R / S, two = !__fr.board, rows = []; let lo = 9, hi = -9, out = 0, k0 = -1, best = 0;
  const at = (k, lane, e) => { const o = (k * 4 + lane * 2 + e) * R; return Array.from({ length: n }, (_, i) => { const q = o + i * S; return { x: P[q], y: P[q + 1], z: P[q + 2], u: P[q + 3], soft: P[q + 4], a: P[q + 5], slip: P[q + 6], sun: P[q + 7], turn: P[q + 8], cut: P[q + 9] % 1, s: P[q + 11] }; }); };
  const lanes = at(K.head - 3, 1, 1)[4].x ? 2 : 1;
  for (let k = 5; k < K.head - 5; k++) for (let l = 0; l < lanes; l++) { const r = at(k, l, 1); for (const q of r) { const d = q.y - G.hat(q.x, q.z); lo = Math.min(lo, d); hi = Math.max(hi, d); } const m = r[4]; rows.push([m.turn, m.cut, m.soft, m.slip, l]); if (Math.abs(m.turn) > .3) { const s = Math.sign(m.turn), h = i => r[i].y - G.hat(r[i].x, r[i].z); out += h(s > 0 ? 6 : 2) > h(s > 0 ? 2 : 6) + .001 ? 1 : -1; } if (l === 0 && k > 12 && k < K.head - 14 && Math.abs(m.turn) > best) { best = Math.abs(m.turn); k0 = k; } }
  const o = { lanes, lo, hi, out, rows, k0, head: K.head, soft: at(k0, 0, 1)[4].soft, crash: !!F.crash };
  { const a = at(k0, 0, 1)[4], b = lanes > 1 ? at(k0, 1, 1)[4] : a; o.gap = Math.hypot(a.x - b.x, a.z - b.z); o.wide = at(k0, 0, 1)[4].cut * 2; }
  if (pics) { const load = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = u; }), W = 480, H = 240, l = lanes - 1, a = at(k0, l, 0)[4], b = at(k0, l, 1)[4], r = at(k0, l, 1), d = Math.hypot(b.x - a.x, b.z - a.z), fx = (b.x - a.x) / d, fz = (b.z - a.z) / d, y = G.hat(b.x, b.z);
    const shot = () => __m3d.shot({ w: W, h: H, fov: 30, near: .1, noSh: 1, noBlob: 1, noSpr: 1, p: [b.x - fx * .7, y + 2.2, b.z - fz * .7], t: [b.x, y, b.z] }), read = async u => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(await load(u), 0, 0); const q = x.getImageData(0, H / 2 - 5, W, 10).data; return Array.from({ length: W }, (_, i) => { let s = 0; for (let j = 0; j < 10; j++) for (let e = 0; e < 3; e++) s += q[(j * W + i) * 4 + e]; return s / 30; }); };
    shot(); const on = await read(shot()); K.mesh.visible = false; const off = await read(shot()); K.mesh.visible = true;
    const px = H / (2 * Math.tan(Math.PI / 12) * Math.hypot(2.2, .7)), ex = r[8].x - r[0].x, ez = r[8].z - r[0].z, side = Math.sign(fx * ez - fz * ex) || 1;   // 画面の 右 ＝ 進む 向きの 右
    o.pic = { on, off, px, cut: b.cut, side: -side, turn: b.turn, sun: b.sun, W }; }
  // とぎれる 所：さいごの 区間の おわりが うすく なる
  K.cut(); const e = at(G.trk().head - 1, 0, 1); o.end = Math.max(...e.map(q => q.a)); G.trk().reset(); o.left = G.trk().P.some(v => v !== 0) || G.trk().mesh.visible; return o;
}
// 板の 上に シュプールが 重ならない（v847）：板の 見えて いる 所（板 ある・なし の 差）で、シュプールを 消した 絵と 色が ちがう 画素を 数える
async function deckRun() {
  __m3d.freeze(true); const G = __fr, F = G.FR; __m3d.np.NP.on = false; const C = __m3d.np.courses().find(c => c.id === 'centerB'); G.tp(C.x[30], C.z[30], Math.atan2(C.nz[30], -C.nx[30])); G.trk().reset(); F.v = 11; F.hold = false; const W = 480, H = 360;
  const read = async u => { const i = new Image(); await new Promise(r => { i.onload = r; i.src = u; }); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, W, H).data; }, far = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40;
  let deck = 0, over = 0, snow = 0;
  for (let k = 0; k < 6; k++) { for (let j = k * 40; j < k * 40 + 40; j++) { const c = Math.floor((j + 57) / 115) % 2 ? -1 : 1, q = ((j + 57) % 115) / 115; F.sx = c * .62 * Math.min(1, Math.sin(Math.PI * q) * 1.5); __m3d.step(1 / 60, 1); }
    const sx = Math.sin(F.h), cz = Math.cos(F.h), shot = () => (__m3d.shot({ w: W, h: H, fov: 24, near: .1, noSh: 1, noBlob: 1, noSpr: 1, p: [F.x - sx * 5, F.y + 3.4, F.z - cz * 5], t: [F.x, F.y + .1, F.z] })), m = G.trk().mesh, g = __m3d.rig().gear(), show = v => g.forEach(o => { o.visible = v; });
    shot(); const u1 = shot(); m.visible = false; const u2 = shot(); show(false); const u3 = shot(); show(true); m.visible = true; const on = await read(u1), off = await read(u2), bare = await read(u3);   // 3枚は つづけて（間に 体が 動かない ように）
    for (let i = 0; i < on.length; i += 4) { const t = far(on, off, i); if (far(off, bare, i)) { if ([-4, 4, -W * 4, W * 4].every(d => far(off, bare, i + d))) { deck++; if (t) over++; } } else if (t) snow++; } }   // ふちの 画素は 雪と まざるので 内がわだけ
  return { deck, over, snow };
}
// 急斜面（氷ノ山の 頂上の 下）を 横切る・曲がる：みぞ 1本の はばと 2本の あいだを、斜面に そった 長さで（v849）
function steepRun() {
  const G = __fr, F = G.FR, V = 3; __m3d.np.NP.on = false; const gr = (x, z) => [(G.hat(x - V, z) - G.hat(x + V, z)) / 6, (G.hat(x, z - V) - G.hat(x, z + V)) / 6], o = { n: 0, tilt: 0, cut: 0, gap: 0, deck: 0 };
  { const m = __m3d.rig().gear()[0], g = m.geometry; g.computeBoundingBox(); const b = g.boundingBox, s = [(b.max.x - b.min.x) * m.scale.x, (b.max.y - b.min.y) * m.scale.y, (b.max.z - b.min.z) * m.scale.z].sort((a, b) => a - b); m.updateWorldMatrix(true, false); o.deck = s[1] * Math.hypot(...m.parent.matrixWorld.elements.slice(0, 3)); }
  for (const [a, sx] of [[1.1, 0], [-1.1, 0], [0, .8], [0, -.8]]) { const x = -3596.63, z = 3778.84; G.tp(x, z, Math.atan2(...gr(x, z)) + a); G.trk().reset(); F.v = 12; F.hold = false;
    for (let i = 0; i < 80; i++) { F.sx = sx; F.sy = 0; __m3d.step(1 / 60, 1); if (F.crash || F.air) break; }
    const K = G.trk(), P = K.P, S = K.size, R = K.row, d = (p, q) => Math.hypot(P[p] - P[q], P[p + 1] - P[q + 1], P[p + 2] - P[q + 2]);
    for (let k = 4; k < K.head; k++) { const l = (k * 4 + 1) * R, r = l + 2 * R; o.n++; if (P[l + 4 * S + 6] < .02) o.cut = Math.max(o.cut, d(l + 3 * S, l + 5 * S), d(r + 3 * S, r + 5 * S)); o.gap = Math.max(o.gap, d(l + 4 * S, r + 4 * S)); o.tilt = Math.max(o.tilt, Math.atan(Math.abs(P[l + 1] - P[r + 8 * S + 1]) / Math.hypot(P[l] - P[r + 8 * S], P[l + 2] - P[r + 8 * S + 2])) * 57.3); } }
  return o;
}
// 絵の よこ 1列から：みぞの 底の しま模様の 強さ（ある・なし）、いちばん 暗い 所・明るい 所の 位置（m。＋＝画面の 右）と 強さ
function look(p) {
  const c = p.W / 2, seg = (a, m0, m1) => a.slice(Math.round(c + m0 * p.px), Math.round(c + m1 * p.px)), mean = a => a.reduce((s, v) => s + v, 0) / a.length, sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); }, w = p.cut, base = mean(seg(p.off, -.35, .35));
  const from = Math.round(c - (w + .11) * p.px), to = Math.round(c + (w + .11) * p.px); let lo = [1e9, 0], hi = [-1e9, 0]; for (let i = from; i <= to; i++) { if (p.on[i] < lo[0]) lo = [p.on[i], (i - c) / p.px]; if (p.on[i] > hi[0]) hi = [p.on[i], (i - c) / p.px]; }
  return { dark: base - lo[0], at: lo[1], light: hi[0] - base, floor: sd(seg(p.on, -w * .55, w * .55)), cord: sd(seg(p.off, -.35, .35)), diff: mean(seg(p.on.map((v, i) => Math.abs(v - p.off[i])), -w - .08, w + .08)), base };
}

(async () => {
  const T = await B.start(), t0 = Date.now(), go = async (o, a) => { const p = await T.open(o); const r = await p.page.evaluate(run, a); await p.close(); return r; };
  const deck = async ls => { const p = await T.open({ draw: true, ls }), r = await p.page.evaluate(deckRun); await p.close(); return r; };
  const [s0, s2, b0, ev, sk, pw, d1, d0] = await B.many([() => go({ draw: true }, { pics: 1 }), () => go({ draw: true, ls: { sunDir: 2 } }, { pics: 1 }), () => go({ draw: true, ls: { povGear: 1 } }, { pics: 1 }), () => go({ draw: true, ls: { sunDir: 3, mountainLight: 4 } }, { pics: 1 }), () => go({}, { hard: 1 }), () => go({ snow: 40 }, { spot: [-2905.5, 3006.8, 0] }), () => deck({ povGear: 1, povCam: 1 }), () => deck({ povGear: 0, povCam: 1 })]);
  console.log('形'); for (const [nm, r, w0, w1] of [['スキー', s0, .04, .08], ['スノーボード', b0, .1, .5]]) {
    ok(`${nm}：雪面に ちょうど のる（うもれない・うかない）`, r.lo > .008 && r.hi < .05, `${f(r.lo * 100)}〜${f(r.hi * 100)}cm`); ok(`${nm}：曲がる 外がわの 雪が 高い`, r.out > 20, `${r.out}`); ok(`${nm}：みぞの はばは 板の あとの 分だけ`, r.wide > w0 && r.wide < w1, `${f(r.wide * 100)}cm`); }
  ok('スキーは 2本に わかれる', s0.lanes === 2 && s0.gap > s0.wide + .02 && b0.lanes === 1, `あいだ ${f(s0.gap * 100)}cm`); const wid = r => Math.max(...r.rows.map(q => q[1])) * 200; ok('板を ずらすと 太く なる', wid(sk) > wid(s0) * 1.6, `${f(wid(s0))} → ${f(wid(sk))}cm`);
  console.log('見えかた'); for (const [nm, r] of [['スキー', s0], ['スキー（日が 反対）', s2], ['スノーボード', b0], ['夕方の 山の かげ', ev]]) { const L = look(r.pic);
    ok(`${nm}：みぞが 見える`, L.diff > 3 * L.base / 240, f(L.diff)); ok(`${nm}：影の 線が ある`, L.dark > 9 * L.base / 240, f(L.dark)); ok(`${nm}：底の しま模様が 消える`, L.floor < Math.max(L.cord * .75, 2.2), `${f(L.cord)} → ${f(L.floor)}`); }
  { const a = look(s0.pic), b = look(s2.pic); ok('日の 向きを 反対に すると、影の 線も 反対がわへ', Math.sign(a.at) !== Math.sign(b.at) && Math.abs(a.at) > .01 && Math.abs(b.at) > .01, `${f(a.at * 100)}cm ⇔ ${f(b.at * 100)}cm`); }
  console.log('板の 上'); for (const [nm, r] of [['スノーボード', d1], ['スキー', d0]]) ok(`${nm}：板の 上に シュプールの 白が 出ない`, r.deck > 300 && r.snow > 300 && r.over <= r.deck * .002, `板 ${r.deck} 画素の うち ${r.over}（雪の 上 ${r.snow}）`);
  { const z = await T.open({ draw: false }), r = await z.page.evaluate(steepRun); await z.close(); console.log('急斜面（v849）'); ok('急な 坂を 横切って いる', r.n > 60 && r.tilt > 40, `${r.n}区間・横の 坂 ${f(r.tilt, 0)}°`); ok('みぞ 1本は 板の はばより 太く ならない', r.cut < r.deck, `みぞ ${f(r.cut * 100)}cm・板 ${f(r.deck * 100)}cm`); ok('2本の あいだが 平らな 所より のびない', r.gap < s0.gap * 1.3, `${f(r.gap * 100)}cm（平らな 所 ${f(s0.gap * 100)}cm）`); }
  console.log('はじまりと おわり'); ok('とぶ 所などで とぎれる 時は うすく 終わる', [s0, b0].every(r => r.end === 0)); ok('消したら のこらない', [s0, b0, ev, sk, pw].every(r => !r.left));
  console.log('新雪'); ok('深い 新雪では 圧雪の みぞに ならない', pw.soft > .24 && !pw.crash, `やわらかさ ${f(pw.soft, 2)}`); ok('圧雪では かたい 雪の みぞ', s0.soft === 0);
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
