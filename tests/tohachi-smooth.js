#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：新雪の「面と 面の つなぎ目に 見える 折り目の 筋」が ない こと（v842〜）と、「盛り上がりの 足もとの すき間」が ない こと（v845〜）を たしかめる。
//   node tests/tohachi-smooth.js      … 約1分
//   node tests/tohachi-smooth.js --v  … 測った 値も 出す
// 地面は 三角形の 面を つないだ もの。v841 までは、足もとの 新雪の 明るさを 高さの 差で 決めて いたので、面 1まいごとに 明るさが かわり、つなぎ目が 折り目の 筋に 見えた。
// ①足もとの 雪の 皮の 向きは、描いた 地面の なめらかな 向きと 同じ（皮の はしの 1列も。ここが 平らの ままだと、約40m 先に 点線が 出る）
// ②となりの 面・細かい 網（カフェテリア・下山道・ワカバ・ハーフパイプ）の へり・外の 山との さかい目で、向きが とぎれない
// ③上から とった 絵に、明るさの 段が ない ④外の 山（氷ノ山の 側）の 斜面に、細かい 折れが ない・すき間が ない ⑤まんなか（コースの ある 所）の 高さは もとの まま
// 盛り上がりの 足もと：v844 までは、約 12m より 先の 粗い 網の 坂を 境目の 線で 切り取って いたので、切り口が 地面から うき（大きい 所は 40〜70cm）、奥の 林が 点線の ように すけて 見えた。
// ⑥足もとは 境目の 線の 上に あり、地面から うかない（3つの 画質・深さ） ⑦低い 所から 見た 絵で、足もとに 奥が すけた 暗い 点が ない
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

// 新雪の 地図の 値（0 圧雪〜1 新雪。.42 が 盛り上がりの 境目の 線）
const val = () => { const M = __m3d, f = M.pwfa(), W = 1940, o = M.xy(0, 0), m = M.xy(1, 0)[0] - o[0]; window.__val = (x, z) => { const u = (x - o[0]) / m * 2 + 20, v = (z - o[1]) / m * 2 + 20, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > W - 2 || j > 998) return 1; const n = j * W + i, a = u - i, b = v - j; return ((1 - b) * ((1 - a) * f[n] + a * f[n + 1]) + b * ((1 - a) * f[n + W] + a * f[n + W + 1])) / 255; }; };
// センターDの 斜めの 直線。南へ 1m ずつ、ふちが 前後の 中点から どれだけ 折れるかを 調べる。
// 単に 広く ぼかしても 合格しない ように、深さが 0→100% に なる はばも 調べる。
function centerDBank() {
  const toe = [], width = [];
  for (let z = 105; z <= 155; z++) {
    const at = level => {
      let a = 686 + (z - 110) * .5 - 6, b = a + 12; // 西が 新雪、東が 圧雪
      if (__val(a, z) < level || __val(b, z) > level) return NaN;
      for (let i = 0; i < 13; i++) { const x = (a + b) / 2; if (__val(x, z) < level) b = x; else a = x; }
      return (a + b) / 2;
    };
    const x = at(.42); toe.push(x); width.push(x - at(.56));
  }
  const bends = toe.slice(1, -1).map((x, i) => Math.abs(x - (toe[i] + toe[i + 2]) / 2));
  return { bend: Math.max(...bends), min: Math.min(...width), max: Math.max(...width) };
}
// ⑥の 場所：地図から、圧雪との 境目を 決まった 順に n か所 えらぶ（m）
function edges(n) {
  const M = __m3d, fld = M.pwfa(), W = 1940, H = 1000, o = M.xy(0, 0), m = M.xy(1, 0)[0] - o[0], at = (i, j) => [o[0] + (i - 20) / 2 * m, o[1] + (j - 20) / 2 * m], out = []; let sd = 7;
  const rnd = k => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return 40 + (sd / 0x7fffffff * (k - 80) | 0); };
  for (let c = 0; c < 4e5 && out.length < n; c++) {
    const i = rnd(W), j = rnd(H), k = j * W + i, d = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([u, v]) => fld[k] < 90 && fld[k + u + v * W] > 160); if (!d) continue;
    const t = (107 - fld[k]) / (fld[k + d[0] + d[1] * W] - fld[k]); out.push(at(i + d[0] * t, j + d[1] * t));
  }
  return out;
}
// ⑥ 描く 所の はし（シェーダーが「thickness が C より 小さい」と すてる 線）が、地面から 何cm うくか・境目の 線（地図の 値 .42）から どれだけ ずれるか
async function foot(L) {
  const M = __m3d, F = __fr.FR, up = [], off = [], C = +(await (await fetch('map3d.js')).text()).match(/if\(thickness<(-?[\d.]+)\)discard/)[1];
  for (const [x, z] of L) {
    for (let i = 0; i < 2; i++) { __fr.tp(x, z, 0); F.v = 0; F.hold = false; F.crash = null; M.step(1 / 60, 2); } M.pwdraw();
    const s = M.pwsh(), n = s.n, P = s.P, Y = s.Y;
    for (let j = 1; j < n; j++) for (let i = 1; i < n; i++) { const k = j * n + i; for (const T of [[k - n - 1, k - 1, k - n], [k - n, k - 1, k]]) {
      const on = T.filter(q => Y[q] >= C); if (on.length % 3 === 0) continue; const X = [];
      for (const p of on) for (const q of T) if (Y[q] < C) { const t = (Y[p] - C) / (Y[p] - Y[q]); X.push([0, 1, 2].map(e => P[p * 3 + e] + (P[q * 3 + e] - P[p * 3 + e]) * t)); }
      for (const t of [0, .25, .5, .75, 1]) { const [a, y, b] = X[0].map((q, e) => q + (X[1][e] - q) * t); up.push(100 * (y - M.face(a, b)[0])); if (Math.hypot(a - s.x, b - s.z) < 28 && t === .5) off.push(Math.abs(__val(a, b) - .42)); } } }
  }
  return { n: up.length, up: __pc(up, .5, .99, 1), off: __pc(off, .5, .95, 1) };
}
// ⑦ 低い 所から 見た 絵で、足もとの 線の 上下 数画素に、奥が すけた 暗い 点が あるか（上の 壁と 下の 圧雪が どちらも 明るい 所 だけ 数える）
//  場所は センターBコースの 下の 林ぎわ（むこうが 下がって いて、v844 では 点線の すき間から 林が 見えた）。境目は ここで まっすぐ ぬる → 新雪の 配置を かえても 同じ 絵
async function gaps() {
  const M = __m3d, F = __fr.FR, W = 900, H = 460, fov = 50, g = (x, z) => M.face(x, z)[0], url = []; let n = 0, hole = 0;
  M.pwclr(); M.pwline(600, 301, 646, 301, 20, 0); M.pwline(600, 311.3, 646, 311.3, 20, 1); const me = M.xy(623, 302.4); // 人は カメラの うしろ
  for (let i = 0; i < 10; i++) { __fr.tp(me[0], me[1], -1.47); F.v = 0; F.hold = false; F.crash = null; M.step(1 / 60, 2); await new Promise(r => setTimeout(r, 40)); } M.pwdraw();
  for (const cx of [624.6, 623, 621.4]) {
    const c = M.xy(cx, 303.9), e = M.xy(cx - .15, 306.2), p = [c[0], g(...c) + 1.1, c[1]], t = [e[0], g(...e) + .7, e[1]], f = t.map((v, i) => v - p[i]), l = Math.hypot(...f), fw = f.map(v => v / l), h = Math.hypot(fw[0], fw[2]), rt = [-fw[2] / h, 0, fw[0] / h], up = [-rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1]], k = H / 2 / Math.tan(fov * Math.PI / 360);
    const shot = () => M.shot({ w: W, h: H, fov, near: .2, noSh: 1, noBlob: 1, noSpr: 1, p, t }); shot(); const im = new Image(); im.src = shot(); await im.decode(); const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const q = cv.getContext('2d'); q.drawImage(im, 0, 0); const d = q.getImageData(0, 0, W, H).data, lu = (i, j) => { const e = (j * W + i) * 4; return d[e] * .3 + d[e + 1] * .59 + d[e + 2] * .11; };
    for (let i = 6; i < W - 6; i++) { // 絵の 横 1画素ずつ、手前から 境目の 線を こえる 所を さがして 絵に うつす
      const sx = (i - W / 2) / k; let hit = null; for (let s = 3; s < 30 && !hit; s += .05) { const X = p[0] + (fw[0] / h + rt[0] * sx) * s, Z = p[2] + (fw[2] / h + rt[2] * sx) * s; if (__val(X, Z) >= .42) hit = [X, Z]; }
      if (!hit) continue; const D = [hit[0] - p[0], g(...hit) - p[1], hit[1] - p[2]], z = D[0] * fw[0] + D[1] * fw[1] + D[2] * fw[2], j = Math.round(H / 2 - (D[0] * up[0] + D[1] * up[1] + D[2] * up[2]) / z * k), I = Math.round(W / 2 + (D[0] * rt[0] + D[2] * rt[2]) / z * k), wall = Math.max(4, Math.round(.2 / z * k));
      if (j < wall + 6 || j > H - 10 || I < 2 || I > W - 3) continue; const top = lu(I, j - wall - 2), low = lu(I, j + 7); if (top < 150 || low < 150) continue; n++; let m = 255; for (let e = -wall; e < 5; e++) m = Math.min(m, lu(I, j + e)); if (m < Math.min(top, low) * .65) hole++; }
    url.push(im.src);
  }
  return { n, hole, url };
}

// ⑧ ふちに こぼれた 雪の かたまり：大きさが ばらばらで、決まった 間隔で くり返さない（ずらして 重ねた ときの 一致。前の「升目に 1つずつ」は .2〜.28、大きさの ばらつきは .25）
function clods() {
  const { data, width: n } = __m3d.clods(), cm = 220 / n, on = i => data[i * 4 + 2] > 12, id = new Int32Array(n * n), L = [];
  for (let s = 0; s < n * n; s++) { if (!on(s) || id[s]) continue; const st = [s]; id[s] = L.length + 1; let c = 0, X = 0, Y = 0; const sx = s % n, sy = s / n | 0;
    while (st.length) { const k = st.pop(), x = k % n, y = k / n | 0; c++; X += ((x - sx + n * 1.5) % n) - n / 2; Y += ((y - sy + n * 1.5) % n) - n / 2; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + b + n) % n * n + (x + a + n) % n; if (on(j) && !id[j]) { id[j] = L.length + 1; st.push(j); } } }
    L.push([sx + X / c, sy + Y / c, Math.sqrt(c / Math.PI) * cm]); }
  const M = Float32Array.from({ length: n * n }, (_, i) => on(i) ? 1 : 0), m = M.reduce((a, b) => a + b, 0) / n / n; let same = 0; // 10cm〜1.1m ずらして 重なる ぐあい（たて・よこ）
  for (let d = Math.round(10 / cm); d <= n / 2; d++) { let u = 0, v = 0; for (let i = 0; i < n * n; i++) if (M[i]) { u += M[(i - i % n) + (i + d) % n]; v += M[(i + d * n) % (n * n)]; } same = Math.max(same, u, v); }
  same = (same / n / n - m * m) / (m - m * m);
  const cv = A => { const m = A.reduce((a, b) => a + b, 0) / A.length; return Math.sqrt(A.reduce((a, b) => a + (b - m) ** 2, 0) / A.length) / m; };
  return { n: L.length, same, size: cv(L.map(q => q[2])), small: L.filter(q => q[2] < 2.5).length / L.length };
}

(async () => {
  const T = await B.start(), t0 = Date.now(), open = o => T.open({ snow: 40, ls: LS, ...o }), P = {};
  const spots = { まんなか: [30, 204], カフェテリア: [560, 200], 下山道: [720, 60], 氷ノ山: [...OUT, 1] }, box = { まんなか: [30, 200, 60, 230], カフェテリア: [500, 190, 530, 220], 盛り上がり: [532, 222, 537, 227], 下山道: [710, 40, 740, 70], ワカバ: [645, 145, 670, 170], ハーフパイプ: [592, 94, 630, 118] };
  const seg = { カフェテリアの西: [496, 184, 496, 376], カフェテリアの東: [800, 184, 800, 376], カフェテリアの北: [496, 184, 700, 184], カフェテリアの南: [496, 376, 800, 376], 下山道の西: [700, 32, 700, 140], 下山道の北: [700, 32, 916, 32], 下山道の南: [800, 174, 916, 174], ワカバの西: [640, 140, 640, 184], ハーフパイプの西: [590, 92, 590, 120], ハーフパイプの東: [632, 92, 632, 120], ハーフパイプの北: [590, 92, 632, 92] };
  const draw = async (at, view) => { const p = await open({ draw: true }), e = p.page.evaluate.bind(p.page); await e(tools); await e(stand, at); const r = await e(crease, [at[0], at[1], ...view]); await p.close(); return r; };
  const step = q => async () => { const p = await T.open({ snow: [15, 40, 50][q], ls: { ...LS, mountainDetail: q } }), e = p.page.evaluate.bind(p.page); await e(tools); await e(val); const bank = await e(centerDBank), L = await e(edges, 25), r = await e(foot, L); await p.close(); return { q, bank, at: L.length, ...r }; };
  const [near, far, a, b, hole, ...feet] = await B.many([
    async () => { const p = await open(), e = p.page.evaluate.bind(p.page), r = { sheet: {} }; await e(tools); for (const [k, at] of Object.entries(spots)) { await e(stand, at); r.sheet[k] = await e(sheet); } r.walk = await e(walk, box); r.seam = await e(seams, seg); r.h = await e(L => L.map(([x, y]) => { const q = __m3d.xy(x + .3, y + .2); return Math.round(__m3d.face(q[0], q[1])[0] * 100); }), HGT); await p.close(); return r; },
    async () => { const p = await open(), e = p.page.evaluate.bind(p.page); await e(tools); const clod = await e(clods), lv = await e(stand, [...OUT, 1]), r = { clod, lv, fold: await e(folds, OUT), walk: await e(walk, { 氷ノ山: [OUT[0] - 12, OUT[1] - 12, OUT[0] + 12, OUT[1] + 12] }) }; await p.close(); return r; },
    () => draw([30, 204], [[0, 24, -9], [4, -13]]), () => draw([...OUT, 1], [[0, 24, -9], [6, 6]]),
    async () => { const p = await open({ draw: true, ls: { ...LS, mountainDetail: 1 } }), e = p.page.evaluate.bind(p.page); await e(tools); await e(val); const r = await e(gaps); await p.close(); return r; }, step(0), step(1), step(2)], 3);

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
  { const k = q => ['軽量・15cm', '標準・40cm', '高画質・50cm'][q.q]; if (V) for (const q of feet) console.log('   ', k(q), S(q));
    ok('センターDの 新雪の ふちに 階段が ない（前は 52cm）', feet.every(({ bank }) => bank.bend < .1), `いちばん 大きくて ${f(100 * Math.max(...feet.map(q => q.bank.bend)))}cm`);
    ok('ふちを ならしても 雪の 立ち上がりは せまい', feet.every(({ bank }) => bank.min > .25 && bank.max < .95));
    ok('盛り上がりの 足もとが 地面から うかない（前は いちばん 大きい 所で 64〜77cm）', feet.every(q => q.at === 25 && q.n > 2e4 && q.up[1] < 0 && q.up[2] < 10), feet.map(q => `${k(q)} 99% ${f(q.up[1])}cm・いちばん 大きくて ${f(q.up[2])}cm`).join('／'));
    ok('足もとは 境目の 線の 上（圧雪の 滑り跡を かくさない）', feet.every(q => q.off[1] < .04), feet.map(q => `${k(q)} ${f(q.off[1], 3)}`).join('・')); }
  if (V) { const fs = require('fs'), d = process.argv[process.argv.indexOf('--v') + 1]; if (d) hole.url.forEach((u, i) => fs.writeFileSync(`${d}/foot${i}.png`, Buffer.from(u.split(',')[1], 'base64'))); }
  ok('低い 所から 見た 絵で、足もとの すき間から 奥が すけない（前は 7割）', hole.n > 1500 && hole.hole < hole.n * .005, `${hole.n}か所で ${hole.hole}`);
  { const c = far.clod; ok('ふちに こぼれた 雪は 大きさが ばらばら・決まった 間隔で ならばない・小さい ものが 多い', c.n > 200 && c.same < .12 && c.size > .5 && c.small > .7, `${c.n}個・くり返し ${f(c.same, 2)}・大きさの ばらつき ${f(c.size, 2)}・小さい もの ${Math.round(c.small * 100)}%`); }
  ok('ページの エラーが ない', !T.errs.length, T.errs.slice(0, 2).join(' / '));
  await T.stop(); console.log(bad ? `✗ ${bad}件` : `✓ ぜんぶ よし（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
