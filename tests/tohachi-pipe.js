#!/usr/bin/env node
// スカイバレイの溝は通常の雪面。編集で置いたパイプだけが専用の滑走を持つ。
//   node tests/tohachi-pipe.js      … 約25秒
// 地形の断面・通過時の状態・旧記録の接地・エディターの独立性を調べる。

'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n);

const OLD = [472.5,444.15,453.33,471.015,541.485,401.368];   // パイプを 入れる 前（v816）の、まわり 6か所の 高さ（m）

function kit() {   // u＝パイプに そって 下へ 何m、v＝まん中から 横へ 何m
  const o = { x: (601.72 - 460) * 3.8948, z: (115.17 - 240) * 3.8948, h: 2.1194 }, F = __fr.FR, a = [Math.sin(o.h), Math.cos(o.h)], c = [Math.cos(o.h), -Math.sin(o.h)];
  window.__k = { o, F, at: (u, v = 0) => [o.x + a[0] * u + c[0] * v, o.z + a[1] * u + c[1] * v], loc: () => { const x = F.x - o.x, z = F.z - o.z; return [x * a[0] + z * a[1], x * c[0] + z * c[1]]; }, top: (u, v) => __fr.htop(...__k.at(u, v)) };
}
function shape() {
  const K = __k, o = {}, M = 3.8948; o.pos = [K.o.x / M + 460, K.o.z / M + 240, K.o.h]; o.end = K.at(86).map((q, i) => q / M + [460, 240][i]);  o.n = __fr.pipes().length;
  const h = (u, v) => K.top(u, v) - K.top(u, 0); o.wall = [15, 43, 70].map(u => [h(u, -11), h(u, 11)]); o.steep = Math.atan((h(43, 8.98) - h(43, 8.88)) / .1) * 180 / Math.PI; o.flat = Math.max(...[-2, 2].map(v => Math.abs(h(43, v))));
  o.slope = Math.atan((K.top(10, 0) - K.top(76, 0)) / 1.35 / 66) * 180 / Math.PI;
  o.gap = 0; for (let u = 0; u <= 86; u += .5) for (let v = -12; v <= 12; v += .2) { const p = K.at(u, v); o.gap = Math.max(o.gap, Math.abs(__fr.htop(...p) - __fr.hat(...p))); }

  o.deck = 0; for (let u = 10; u <= 76; u += 2) for (const side of [-1, 1]) o.deck = Math.max(o.deck, Math.abs(h(u, side * 12) - h(u, side * 14)));
  o.mouth = [K.top(-.3, 0) - K.top(.3, 0), K.top(85.7, 0) - K.top(86.3, 0)];
  // 細かい 網の ふち（地図 590〜632・92〜120）：内と 外で 同じ 高さ
  o.seam = 0; const H = (x, y) => __fr.hat((x - 460) * M, (y - 240) * M), e = 1e-4; for (let x = 590.1; x < 632; x += .3) for (const y of [92, 120]) o.seam = Math.max(o.seam, Math.abs(H(x, y - e) - H(x, y + e))); for (let y = 92.1; y < 120; y += .3) for (const x of [590, 632]) o.seam = Math.max(o.seam, Math.abs(H(x - e, y) - H(x + e, y)));
  o.old = [[580, 100], [640, 110], [610, 85], [610, 130], [560, 140], [700, 160]].map(([x, y]) => H(x, y));
  o.keys = __fr.pkKeys().includes('pipe'); o.nm = __fr.nm('pipe'); const s = __fr.from('pipe'); const g = [s.x - K.o.x, s.z - K.o.z]; o.st = [Math.hypot(...g), s.h - K.o.h]; o.user = __m3d.ed().j.length; o.fixed = __fr.park().filter(p => p.zs === 3).length;
  __m3d.jumps([[534.52, 224.51, 1.473, 1, 6]]); o.two = __fr.pipes().map(p => p.L); __m3d.jumps([]); o.one = __fr.pipes().map(p => p.L); return o;
}
function rides() {
  const K = __k, F = K.F, R = [];
  for (const offset of [0, -7, 7]) {
    __fr.tp(...K.at(-4, offset), K.o.h);
    F.v = 9; F.sx = F.sy = 0;
    let special = false, low = 0, fall = false, side = 0;
    for (let i = 0; i < 900 && K.loc()[0] < 85; i++) {
      const result = __fr.sim(1 / 60);
      special ||= !!(F.pipe || F.pa || F.pv);
      low = Math.max(low, __fr.hat(F.x, F.z) - F.y);
      side = Math.max(side, Math.abs(K.loc()[1]));
      if (result.crash) { fall = true; break; }
    }
    R.push({ u: K.loc()[0], side, special, low, fall });
  }
  return R;
}
function replay() {   // 記録を、パイプの ない 前の 雪面（7.8m の 網）の 高さに 書きかえて 開く
  const K = __k, P = __rp, N = P.RF.length, A = P.REC, o = {}, off = R => { let m = 0, n = 0; for (let i = 0; i < R.n; i++) { const k = i * N; n++; m = Math.max(m, Math.abs(R.a[k + 2] - __fr.htop(R.a[k + 1], R.a[k + 3]))); } return [m, n]; };
  A.n = 0; A.t = 0; A.acc = 0; A.cut = true; __fr.tp(...K.at(1), K.o.h); for (let i = 0; i < 6; i++) __m3d.step(1 / 60, 1); K.F.v = 7; for (let i = 0; i < 600 && K.loc()[0] < 80; i++) __m3d.step(1 / 60, 1);
  const now = P.fromRec(); if (!now) return null; o.now = off(now);
  const prior = A.a.slice(0, A.n * N);
  for (let i = 0; i < A.n; ++i) {
    const k = i * N;
    A.a[k + 2] += .65; A.a[k + 5] += .65; A.a[k + 49] = 100;
  }
  o.fixed = off(P.fromRec()); A.a.set(prior);
  for (let i = 0; i < A.n; i++) { const k = i * N, y = __k.old(A.a[k + 1], A.a[k + 3]), d = y - A.a[k + 2]; A.a[k + 2] += d; A.a[k + 5] += d; } o.old = off(P.fromRec()); return o;
}
// 前の 雪面：まわりの 網（標高の 絵。1点 ＝ 7.8m）を そのまま なめらかに つないだ もの
async function oldGround() { const im = new Image(); im.src = 'img/terrain.png'; await im.decode(); const c = document.createElement('canvas'); c.width = 460; c.height = 240; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, 460, 240).data, H = (i, j) => (d[(j * 460 + i) * 4] * 256 + d[(j * 460 + i) * 4 + 1]) / 10;
  let mn = 1e9; for (let j = 0; j < 240; j++) for (let i = 0; i < 460; i++) mn = Math.min(mn, H(i, j)); __k.old = (X, Z) => { const u = (X / 3.8948 + 460) / 2, v = (Z / 3.8948 + 240) / 2, i = u | 0, j = v | 0, a = u - i, b = v - j; return ((1 - b) * (H(i, j) * (1 - a) + H(i + 1, j) * a) + b * (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) - mn) * 1.35; }; }

(async () => {
  const T = await B.start(), t0 = Date.now();
  const p = await T.open({ls: { npc: false, povGear: 0, routeMode: 2 }});
  const run = fn => p.page.evaluate(fn);
  await run(kit);
  const trails = await run(() => ['sv_eagle', 'sv_gezan'].map(id => {
    const { points, posts, signs, markers = [], visible, tall } = __m3d.fixtures(id);
    let dist = 0, tilt = 0, count = 0, offset = 0, rise = 0;
    const m = 3.8948;
    const start = __fr.cs(id), fx = Math.sin(start.h), fz = Math.cos(start.h);
    if (id === 'sv_eagle') {
      // 入口で向いた方向のまま滑ったとき、左右3mの範囲で登り返しがないか。
      for (const d of [-3, 0, 3]) {
        const h = s => __fr.ground(start.x + fx * s - fz * d, start.z + fz * s + fx * d);
        for (let s = 1; s <= 200; ++s) rise = Math.max(rise, h(s) - h(s - 1));
      }
    }
    for (let i = 1; i < points.length - 1; ++i) {
      const [x, z] = points[i], a = points[i - 1], b = points[i + 1];
      dist += m * Math.hypot(x - a[0], z - a[1]);
      if (dist > 200) break;
      offset = Math.max(offset, Math.abs(fx * ((z - 240) * m - start.z) - fz * ((x - 460) * m - start.x)));
      if (dist < 20 || dist > 150) continue;
      const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const h = d => __fr.ground(m * (x - 460) - d * Math.sin(t), m * (z - 240) + d * Math.cos(t));
      tilt += Math.atan(Math.abs(h(4) - h(-4)) / 8);
      count++;
    }
    // 実際の支柱の位置から向きを求め、道の両側の標高を照合する。
    const sides = new Set(), used = new Set();
    let uphill = 0;
    for (const { i, x, z } of markers) {
      const cx = (points[i][0] - 460) * m, cz = (points[i][1] - 240) * m;
      const dx = x - cx, dz = z - cz, len = Math.hypot(dx, dz);
      const h = d => __fr.ground(cx + d * dx / len, cz + d * dz / len);
      if (h(8) > h(-8) + .4 && h(12) > h(-12) + .4) uphill++;
      const a = points[i - 1], b = points[i + 1];
      sides.add(Math.sign((b[0] - a[0]) * dz - (b[1] - a[1]) * dx));
      used.add(i);
    }
    return { posts, signs, visible, tall, uphill, offset, rise, sides: sides.size, locations: used.size,
      guide: __m3d.rt(id).root, tilt: tilt / count * 180 / Math.PI };
  }));
  const [eagle, descent] = trails;
  ok('イーグルの支柱と看板を撤去', !eagle.visible && !eagle.posts && !eagle.signs);
  ok('イーグル入口の約200mは直線で登り返しなし', eagle.offset < 1 && eagle.tilt < 1 && eagle.rise === 0,
    '中心線のずれ最大' + f(eagle.offset) + 'm・平均横傾斜' + f(eagle.tilt) + '°・登り' + f(eagle.rise) + 'm');
  ok('案内線を消しても下山の目印が残る', !eagle.guide && !descent.guide && descent.visible);
  ok('下山は谷側のみに1地点1本、看板は約半数', descent.posts === 110 && descent.signs === 19 &&
    descent.locations === descent.posts && descent.sides === 2 && !descent.uphill,
    descent.posts + '本・' + descent.signs + '枚・山側' + descent.uphill + '本');
  ok('下山の 目印は 前の 半分の 大きさ（v866。看板つきの 柱が 約1.4m）', Math.abs(descent.tall - 1.375) < .01, f(descent.tall, 2) + 'm');
  // リフトの ワイヤー（v866）：線に そった 上から（線が 絵の 中で たて）離れて、まん中の 行で 線の 太さ（px）を はかる。前は どこまで 離れても 同じ px＝遠いほど 太い
  const pd = await T.open({ draw: true, ls: { npc: false, povGear: 0, routeMode: 2 } }), wire = await pd.page.evaluate(async () => { const m = __m3d.wire('lift1'), im = async d => { const i = new Image(); i.src = __m3d.shot({ w: 600, h: 900, p: [m[0] - Math.sin(m[3]) * d * .5, m[1] + d * .87, m[2] - Math.cos(m[3]) * d * .5], t: m.slice(0, 3), noBlob: true }); await i.decode(); const c = document.createElement('canvas'); c.width = 600; c.height = 900; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 400, 600, 100).data; }, out = [];
    window.__frz = true; for (const d of [60, 150, 1500, 3000]) { __m3d.wire('lift1', true); await im(d); await im(d); const a = await im(d); __m3d.wire('lift1', false); const b = await im(d); __m3d.wire('lift1', true); const r = []; for (let y = 0; y < 100; y++) { let n = 0; for (let x = 280; x < 390; x++) { const k = (y * 600 + x) * 4, A = a[k] + a[k + 1] + a[k + 2], C = b[k] + b[k + 1] + b[k + 2]; if (C > 360 && C - A > 12) n += (C - A) / (C - 150); } r.push(n); } r.sort((p, q) => p - q); out.push({ d, px: r[50], m: r[50] * 2 * d * Math.tan(21 * Math.PI / 180) / 900 }); } window.__frz = false; return out; }); await pd.close();
  console.log('リフトの ワイヤー'); const [w0, , w2, w3] = wire, wt = wire.map(q => `${q.d}mから ${f(q.px, 2)}px`).join('・');
  ok('離れても 太く ならない（1500mで 60mの ときの 半分より 細い）', w2.px < w0.px * .5 && w3.px < w0.px * .5, wt); ok('遠くでも 消えない', w2.px > .3 && w3.px > .3);
  const s = await run(shape), a = await run(rides);
  await run(() => __m3d.gear(1));
  const b = await run(rides);
  await run(oldGround);
  const r = await run(replay);
  await p.close();

  console.log('形と 場所');
  ok('本物の 溝の 上に ある（上の はしと 下の はし、地図の 1〜2m まで）', Math.hypot(s.pos[0] - 601.72, s.pos[1] - 115.17) < .5 && Math.hypot(s.end[0] - 620.57, s.end[1] - 103.65) < .5, `${s.pos.slice(0, 2).map(v => f(v)).join(', ')} → ${s.end.map(v => f(v)).join(', ')}`);
  ok('左右の土手は標高差約2.5m', s.wall.flat().every(h => h / 1.35 > 2 && h / 1.35 < 3) && s.flat < .18, s.wall.flat().map(h => f(h / 1.35)).join(' '));
  ok('リップの急な段差はない', s.steep > 5 && s.steep < 48, f(s.steep) + '°'); ok('坂は 本物と 同じ 約14〜15°', s.slope > 13 && s.slope < 16, f(s.slope) + '°');
  ok('全面が通常の地形と一致', s.gap < 1e-6, `すき間 ${f(s.gap, 2)}m`); ok('入口と 出口に だんさが ない', s.mouth.every(d => Math.abs(d) < .35), s.mouth.map(d => f(d * 100, 0) + 'cm').join('・')); ok('土手の 外は まわりの 雪へ つながる', s.deck < 2.2, `${f(s.deck)}m まで`);
  ok('細かい 網の ふちに つぎ目が ない', s.seam < .01, f(s.seam * 100, 2) + 'cm まで'); ok('まわりの 地形は 前と 同じ', s.old.every((h, i) => Math.abs(h - OLD[i]) < .02), s.old.map(h => f(h, 2)).join(' '));
  console.log('スタート地点・エディター'); ok('「場所」の 一覧から 入口の 手前へ 行ける', s.keys && s.nm === 'ハーフパイプ地形の 上' && s.st[0] < 8 && Math.abs(s.st[1]) < .01, `${s.nm}・入口まで ${f(s.st[0])}m`);
  ok('固定のパイプはなく、エディターのパイプは置いて消せる', s.n === 0 && s.fixed === 0 && s.two.join() === '80' && !s.one.length);
  for (const [nm, R] of [['スキー', a], ['スノーボード', b]]) {
    ok(nm + 'で中央と両側を通常滑走', R.every(q => q.u > 84 && !q.fall && !q.special && q.low < .3), R.map(q => f(q.u) + 'm').join('・'));
  }
  ok('旧固定パイプの記録も通常地形に接地', r && r.fixed[0] < .15);
  console.log('リプレイ'); ok('いまの 記録は 雪の 上', !!r && r.now[1] > 40 && r.now[0] < .15, r && `${r.now[1]}コマ・差 ${f(r.now[0] * 100)}cm`); ok('パイプが できる 前の 記録も 雪の 上', !!r && r.old[0] < .15, r && `差 ${f(r.old[0] * 100)}cm`);
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
