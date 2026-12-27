#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：新雪の「面と 面の つなぎ目に 見える 折り目の 筋」が ない ことを たしかめる（v842〜）。
//   node tests/tohachi-smooth.js      … 約1分
//   node tests/tohachi-smooth.js --v  … 測った 値も 出す
// 地面は 三角形の 面を つないだ もの。v841 までは、足もとの 新雪の 明るさを 高さの 差で 決めて いたので、面 1まいごとに 明るさが かわり、つなぎ目が 折り目の 筋に 見えた。
// ①足もとの 雪の 皮の 向きは、描いた 地面の なめらかな 向きと 同じ（皮の はしの 1列も。ここが 平らの ままだと、約40m 先に 点線が 出る）
// ②となりの 面・細かい 網（カフェテリア・下山道・ワカバ・ハーフパイプ）の へり・外の 山との さかい目で、向きが とぎれない
// ③上から とった 絵に、明るさの 段が ない ④外の 山（氷ノ山の 側）の 斜面に、細かい 折れが ない・すき間が ない ⑤まんなか（コースの ある 所）の 高さは もとの まま
'use strict';
const B = require('./tohachi-body'), V = process.argv.includes('--v');
let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n), S = JSON.stringify;
const LS = { sunDir: 2, mountainDetail: 2, mountainLight: 0 }, OUT = [-428.4, 1103];   // OUT＝氷ノ山の 尾根（筋が よく 見えた 所）
// まんなかの 高さ（cm）：地図の [x, y] ごと。v841 で 測った
const HGT = [[30, 36, 83664], [166, 36, 69829], [302, 36, 40607], [438, 36, 47084], [574, 36, 43940], [710, 36, 34528], [846, 36, 12598], [98, 90, 89485], [234, 90, 55204], [370, 90, 44149], [506, 90, 55388], [642, 90, 39911], [778, 90, 25901], [914, 90, 14925], [30, 144, 94871], [166, 144, 71840], [302, 144, 55108], [438, 144, 65865], [574, 144, 50703], [710, 144, 38507], [846, 144, 24956]];

// ── ページの 中で うごく ところ ──
// 地図の [x, y] に 立つ。外の 山は、細かい 高さを 読みおわるまで まつ
async function stand([x, y, out]) {
  const M = __m3d, F = __fr.FR, a = M.xy(x, y), wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 150; i++) { __fr.tp(a[0], a[1], 0); F.v = 0; F.hold = false; F.crash = null; M.step(1 / 60, 2); if (i > 5 && (!out || M.face(a[0], a[1])[3])) break; await wait(100); }
  for (let i = 0; i < 8; i++) { __fr.tp(a[0], a[1], 0); F.v = 0; F.crash = null; M.step(1 / 60, 2); await wait(60); } return M.face(a[0], a[1])[3];
}
const tools = () => {
  const M = __m3d, D = 57.29578;
  window.__ang = (a, b) => D * Math.acos(Math.min(1, (a[1] * b[1] + 1 + a[2] * b[2]) / Math.hypot(a[1], 1, a[2]) / Math.hypot(b[1], 1, b[2])));      // 坂 2つの 向きの ちがい（°）
  window.__pc = (A, ...q) => { A.sort((a, b) => a - b); return q.map(t => A.length ? A[Math.round((A.length - 1) * t)] : NaN); };
  window.__at = (x, y) => { const a = M.xy(x, y); return M.face(a[0], a[1]); };
};
// ① 雪の 皮と 地面の 向きの ちがい。rim＝いちばん 外の 1列、far＝深さが 0 に なった あたり（41m より 外）
function sheet() {
  const s = __m3d.pwsh(), n = s.n, N = s.N, P = s.P, L = s.L, rim = [], far = [], sky = new Set(); let bad = 0;
  for (let k = 0; k < n * n; k++) { const i = k % n, j = (k - i) / n, x = P[k * 3], z = P[k * 3 + 2], e = !i || !j || i === n - 1 || j === n - 1, r = Math.hypot(x - s.x, z - s.z); sky.add(L[k * 2 + 1].toFixed(4));
    if (![P[k * 3 + 1], N[k * 3], N[k * 3 + 1], N[k * 3 + 2], L[k * 2], L[k * 2 + 1]].every(Number.isFinite)) bad++;
    if (r > 41.2) (e ? rim : far).push(__ang([0, N[k * 3] / N[k * 3 + 1], N[k * 3 + 2] / N[k * 3 + 1]], __m3d.face(x, z))); }
  return { bad, any: s.any, rim: __pc(rim, .5, .95, 1), far: __pc(far, .5, .95, 1), n: [rim.length, far.length], sky: sky.size };
}
// ② まっすぐ 2cm ずつ 進んで、向きが いちどに かわる 角度。box の 中を たて・よこに 何本も
function walk(box) {
  const out = {}; for (const [k, [x0, y0, x1, y1]] of Object.entries(box)) { const A = []; for (let l = 0; l < 14; l++) { const v = l & 1, t = (l + .5) / 14, c = v ? x0 + (x1 - x0) * t : y0 + (y1 - y0) * t, a = v ? y0 : x0, b = a + Math.min(12, (v ? y1 - y0 : x1 - x0)); let was = null;
      for (let u = a; u < b; u += .005) { const o = v ? __at(c, u) : __at(u, c); if (was) A.push(__ang(was, o)); was = o; } } out[k] = __pc(A, .99, 1); } return out;
}
// ② 網の さかい目の 両がわ（4cm）の 向きの ちがい
function seams(seg) {
  const out = {}; for (const [k, [x0, y0, x1, y1]] of Object.entries(seg)) { const L = Math.hypot(x1 - x0, y1 - y0), v = x0 === x1, A = [], e = .005; for (let t = .5; t < L; t += .5) { const x = x0 + (x1 - x0) * t / L, y = y0 + (y1 - y0) * t / L; A.push(__ang(__at(x - (v ? e : 0), y - (v ? 0 : e)), __at(x + (v ? e : 0), y + (v ? 0 : e)))); } out[k] = __pc(A, .5, .99, 1); } return out;
}
// ③ 上から とった 絵の 明るさの 段：7×7 で ならした 明るさの、前後 9画素との ちがい（木や 人の ような 暗い 所の まわりは のぞく）
async function crease([x, y, c, t]) {
  const M = __m3d, a = M.xy(x, y), g = __fr.ground, W = 640, H = 360, h = g(a[0] + t[0], a[1] + t[1]), shot = () => M.shot({ w: W, h: H, fov: 36, near: .5, noSh: 1, noBlob: 1, noSpr: 1, p: [a[0] + t[0] + c[0], h + c[1], a[1] + t[1] + c[2]], t: [a[0] + t[0], h, a[1] + t[1]] });
  shot(); const im = new Image(); im.src = shot(); await im.decode(); const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const q = cv.getContext('2d'); q.drawImage(im, 0, 0); const d = q.getImageData(0, 0, W, H).data, L = new Float32Array(W * H), I = new Float64Array((W + 1) * (H + 1)), r = 3, s = 9, A = [];
  for (let i = 0; i < W * H; i++) L[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  for (let j = 0; j < H; j++) { let m = 0; for (let i = 0; i < W; i++) { m += L[j * W + i]; I[(j + 1) * (W + 1) + i + 1] = I[j * (W + 1) + i + 1] + m; } }
  const bx = (i, j) => (I[(j + r + 1) * (W + 1) + i + r + 1] - I[(j - r) * (W + 1) + i + r + 1] - I[(j + r + 1) * (W + 1) + i - r] + I[(j - r) * (W + 1) + i - r]) / 49;
  for (let j = s + r; j < H - s - r; j += 2) for (let i = s + r; i < W - s - r; i += 2) { let lo = 255; for (let b = -16; b <= 16; b += 4) for (let e = -16; e <= 16; e += 4) lo = Math.min(lo, L[Math.max(0, Math.min(H - 1, j + b)) * W + Math.max(0, Math.min(W - 1, i + e))]); if (lo < 118) continue; const m = bx(i, j) * 2; A.push(Math.max(Math.abs(bx(i - s, j) + bx(i + s, j) - m), Math.abs(bx(i, j - s) + bx(i, j + s) - m))); }
  return { n: A.length / ((H - 24) * (W - 24) / 4), p: __pc(A, .5, .9, .99), url: im.src };
}
// ④ 外の 山：1.95m おきの 高さから、となりの 坂との 折れの 角度
function folds([x, y]) {
  const A = [], d = .5 * 3.8948; for (let j = -30; j <= 30; j += .5) for (let i = -30; i <= 30; i += .5) { const a = __m3d.xy(x + i, y + j), h = (u, v) => __m3d.face(a[0] + u, a[1] + v); if (!h(0, 0)[3]) continue; const c = h(0, 0)[0]; for (const [u, v] of [[d, 0], [0, d]]) A.push(57.3 * Math.atan(Math.abs(h(u, v)[0] + h(-u, -v)[0] - 2 * c) / d)); }
  const s = __m3d.xseam(); return { n: A.length, p: __pc(A, .5, .9, .99), bad: s.bad, flip: s.flip };
}

(async () => {
  const T = await B.start(), t0 = Date.now(), open = o => T.open({ snow: 40, ls: LS, ...o }), P = {};
  const spots = { まんなか: [30, 204], カフェテリア: [560, 200], 下山道: [720, 60], 氷ノ山: [...OUT, 1] }, box = { まんなか: [30, 200, 60, 230], カフェテリア: [500, 190, 530, 220], 盛り上がり: [532, 222, 537, 227], 下山道: [710, 40, 740, 70], ワカバ: [645, 145, 670, 170], ハーフパイプ: [592, 94, 630, 118] };
  const seg = { カフェテリアの西: [496, 184, 496, 376], カフェテリアの東: [800, 184, 800, 376], カフェテリアの北: [496, 184, 700, 184], カフェテリアの南: [496, 376, 800, 376], 下山道の西: [700, 32, 700, 140], 下山道の北: [700, 32, 916, 32], 下山道の南: [800, 174, 916, 174], ワカバの西: [640, 140, 640, 184], ハーフパイプの西: [590, 92, 590, 120], ハーフパイプの東: [632, 92, 632, 120], ハーフパイプの北: [590, 92, 632, 92] };
  const draw = async (at, view) => { const p = await open({ draw: true }), e = p.page.evaluate.bind(p.page); await e(tools); await e(stand, at); const r = await e(crease, [at[0], at[1], ...view]); await p.close(); return r; };
  const [near, far, a, b] = await B.many([
    async () => { const p = await open(), e = p.page.evaluate.bind(p.page), r = { sheet: {} }; await e(tools); for (const [k, at] of Object.entries(spots)) { await e(stand, at); r.sheet[k] = await e(sheet); } r.walk = await e(walk, box); r.seam = await e(seams, seg); r.h = await e(L => L.map(([x, y]) => { const q = __m3d.xy(x + .3, y + .2); return Math.round(__m3d.face(q[0], q[1])[0] * 100); }), HGT); await p.close(); return r; },
    async () => { const p = await open(), e = p.page.evaluate.bind(p.page); await e(tools); const lv = await e(stand, [...OUT, 1]), r = { lv, fold: await e(folds, OUT), walk: await e(walk, { 氷ノ山: [OUT[0] - 12, OUT[1] - 12, OUT[0] + 12, OUT[1] + 12] }) }; await p.close(); return r; },
    () => draw([30, 204], [[0, 24, -9], [4, -13]]), () => draw([...OUT, 1], [[0, 24, -9], [6, 6]])], 3);

  { const L = Object.entries(near.sheet); if (V) for (const [k, q] of L) console.log('   ', k, S(q));
    ok('こわれた 数が ない・どこも 新雪の 皮が ある', L.every(([, q]) => !q.bad && q.any));
    ok('雪の 皮の はし（41m より 外）は、描いた 地面と 同じ 向き', L.every(([, q]) => q.far[1] < 1 && q.n[1] > 50), L.map(([k, q]) => `${k} ${f(q.far[1], 2)}°`).join('・'));
    ok('いちばん 外の 1列も 同じ 向き（平らの ままに しない）', L.every(([, q]) => q.rim[2] < 6 && q.rim[1] < 1.5), L.map(([k, q]) => `${k} ${f(q.rim[1], 2)}°`).join('・'));
    ok('空の 見え方は、1つの 値では なく 点ごと', L.every(([, q]) => q.sky > 30), L.map(([, q]) => q.sky).join('・') + 'とおり'); }
  { const w = { ...near.walk, ...far.walk }; if (V) console.log('   ', S(w)); ok('となりの 面へ 行っても 向きが とぎれない（2cm で 1°まで）', Object.values(w).every(q => q[1] < 1), Object.entries(w).map(([k, q]) => `${k} ${f(q[1], 2)}°`).join('・')); }
  { const L = Object.entries(near.seam); if (V) for (const [k, q] of L) console.log('   ', k, q.map(x => f(x, 2)).join(' '));
    ok('細かい 網の へりでも とぎれない（前は 30°まで あった）', L.every(([, q]) => q[2] < 1.6), `いちばん 大きくて ${f(Math.max(...L.map(([, q]) => q[2])))}°`); }
  if (V) { console.log('   ', '絵', S(a.p), f(a.n, 2), S(b.p), f(b.n, 2)); const fs = require('fs'), d = process.argv[process.argv.indexOf('--v') + 1]; if (d) [a, b].forEach((q, i) => fs.writeFileSync(`${d}/smooth${i}.png`, Buffer.from(q.url.split(',')[1], 'base64'))); }
  ok('上から 見た 絵に 折り目の 筋が ない（まんなかの 急な 坂）', a.n > .5 && a.p[1] < 2 && a.p[2] < 4, `9割 ${f(a.p[1])}・99% ${f(a.p[2])}`);
  ok('上から 見た 絵に 折り目の 筋が ない（氷ノ山の 尾根）', b.n > .5 && b.p[1] < 2 && b.p[2] < 4, `9割 ${f(b.p[1])}・99% ${f(b.p[2])}`);
  if (V) console.log('   ', S(far)); ok('外の 山の 細かい 折れが 小さい（前は 9割 18.6°・99% 37°）', far.lv > 0 && far.fold.n > 5000 && far.fold.p[1] < 15 && far.fold.p[2] < 29, `9割 ${f(far.fold.p[1])}°・99% ${f(far.fold.p[2])}°`);
  ok('外の 山の かたまりの 間に すき間・うら返しが ない', !far.fold.bad && !far.fold.flip);
  { const w = Math.max(...HGT.map(([, , h], i) => Math.abs(h - near.h[i]))); ok('まんなか（コースの ある 所）の 高さは もとの まま', w <= 2, `${HGT.length}か所で ちがい ${w}cm`); }
  ok('ページの エラーが ない', !T.errs.length, T.errs.slice(0, 2).join(' / '));
  await T.stop(); console.log(bad ? `✗ ${bad}件` : `✓ ぜんぶ よし（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
