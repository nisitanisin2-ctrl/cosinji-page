#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：スカイバレイに はじめから ある ハーフパイプ（v817〜。山頂ペアリフトの 横の「第1ボードパーク」）を たしかめる。
//   node tests/tohachi-pipe.js      … 約25秒
// 場所・長さ・はばは 国土地理院の 1m 標高に のこる 溝の もの。壁は 本格的に 4m・80°。①形 ②地面が 雪の 面から つき出ない・つぎ目が ない ③まわりは そのまま ④スタート地点に ある
// ⑤スキーも スノーボードも、壁を のぼって とび、転ばず 下まで すべれる ⑥前の リプレイも うまらない、うかない ⑦エディターの 数え方・パイプの データは かわらない、を 見る。
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n);

const OLD = [472.5,444.15,453.33,471.015,541.485,401.368];   // パイプを 入れる 前（v816）の、まわり 6か所の 高さ（m）

function kit() {   // u＝パイプに そって 下へ 何m、v＝まん中から 横へ 何m
  const o = __fr.pipes().find(p => p.L === 86), F = __fr.FR, a = [Math.sin(o.h), Math.cos(o.h)], c = [Math.cos(o.h), -Math.sin(o.h)];
  window.__k = { o, F, at: (u, v = 0) => [o.x + a[0] * u + c[0] * v, o.z + a[1] * u + c[1] * v], loc: () => { const x = F.x - o.x, z = F.z - o.z; return [x * a[0] + z * a[1], x * c[0] + z * c[1]]; }, top: (u, v) => __fr.htop(...__k.at(u, v)) };
}
function shape() {
  const K = __k, o = {}, M = 3.8948; o.pos = [K.o.x / M + 460, K.o.z / M + 240, K.o.h]; o.end = K.at(86).map((q, i) => q / M + [460, 240][i]); o.lip = K.o.lip; o.n = __fr.pipes().length;
  const h = (u, v) => K.top(u, v) - K.top(u, 0); o.wall = [15, 43, 70].map(u => [h(u, -9.3), h(u, 9.3)]); o.steep = Math.atan((h(43, 8.98) - h(43, 8.88)) / .1) * 180 / Math.PI; o.flat = Math.max(...[-4, -2, 2, 4].map(v => Math.abs(h(43, v))));
  o.slope = Math.atan((K.top(10, 0) - K.top(76, 0)) / 1.35 / 66) * 180 / Math.PI;
  o.gap = 1e9; for (let u = 0; u <= 86; u += .5) for (let v = -8.9; v <= 8.9; v += .2) { const p = K.at(u, v), d = __fr.htop(...p) - __fr.hat(...p); if (Math.abs(v) < 4.5 || u > 8 && u < 78) o.gap = Math.min(o.gap, d); }
  o.deck = 0; for (let u = 10; u <= 76; u += 2) for (const s of [-1, 1]) o.deck = Math.max(o.deck, Math.abs(h(u, s * 12.05) - h(u, s * 14)));   // デッキの 外は まわりの 雪と なめらかに
  o.mouth = [K.top(-.3, 0) - K.top(.3, 0), K.top(85.7, 0) - K.top(86.3, 0)];
  // 細かい 網の ふち（地図 590〜632・92〜120）：内と 外で 同じ 高さ
  o.seam = 0; const H = (x, y) => __fr.hat((x - 460) * M, (y - 240) * M), e = 1e-4; for (let x = 590.1; x < 632; x += .3) for (const y of [92, 120]) o.seam = Math.max(o.seam, Math.abs(H(x, y - e) - H(x, y + e))); for (let y = 92.1; y < 120; y += .3) for (const x of [590, 632]) o.seam = Math.max(o.seam, Math.abs(H(x - e, y) - H(x + e, y)));
  o.old = [[580, 100], [640, 110], [610, 85], [610, 130], [560, 140], [700, 160]].map(([x, y]) => H(x, y));
  o.keys = __fr.pkKeys().includes('pipe'); o.nm = __fr.nm('pipe'); const s = __fr.from('pipe'); const g = [s.x - K.o.x, s.z - K.o.z]; o.st = [Math.hypot(...g), s.h - K.o.h]; o.user = __m3d.ed().j.length; o.fixed = __fr.park().filter(p => p.zs === 3).length;
  __m3d.jumps([[534.52, 224.51, 1.473, 1, 6]]); o.two = __fr.pipes().map(p => p.L); __m3d.jumps([]); o.one = __fr.pipes().map(p => p.L); return o;
}
function rides() {
  const K = __k, F = K.F, R = []; for (const [v0, amp] of [[1, 0], [8, 1], [12, 1]]) { __fr.tp(...K.at(-4), K.o.h); __fr.sim(.1);[F.x, F.z] = K.at(-4); F.v = v0; let dir = 1, was = false, n = 0, hi = 0, fall = false, side = 0, t = 0, low = 0;
    for (; t < 30; t += 1 / 60) { const [u, v] = K.loc(); if (u > 84) break; if (!F.air && Math.abs(v) < 3.5 && __fr.pv()) dir = __fr.pv().wc >= 0 ? 1 : -1; const e = K.o.h + dir * amp - F.h; F.sx = F.air || !amp ? 0 : -Math.max(-1, Math.min(1, 2 * Math.atan2(Math.sin(e), Math.cos(e)))); F.sy = .3;
      if (__fr.sim(1 / 60).crash) { fall = true; break; } if (F.air && !was) n++; was = F.air; const [a, b] = K.loc(); side = Math.max(side, Math.abs(b)); if (a > 6 && a < 80) hi = Math.max(hi, F.y - K.top(a, 0)); low = Math.max(low, __fr.htop(F.x, F.z) - F.y); } R.push({ v0, t, u: K.loc()[0], n, hi, side, fall, low }); } return R;
}
function replay() {   // 記録を、パイプの ない 前の 雪面（7.8m の 網）の 高さに 書きかえて 開く
  const K = __k, P = __rp, N = P.RF.length, A = P.REC, o = {}, off = R => { let m = 0, n = 0; for (let i = 0; i < R.n; i++) { const k = i * N; n++; m = Math.max(m, Math.abs(R.a[k + 2] - __fr.htop(R.a[k + 1], R.a[k + 3]))); } return [m, n]; };
  A.n = 0; A.t = 0; A.acc = 0; A.cut = true; __fr.tp(...K.at(1), K.o.h); for (let i = 0; i < 6; i++) __m3d.step(1 / 60, 1); K.F.v = 7; for (let i = 0; i < 600 && K.loc()[0] < 80; i++) __m3d.step(1 / 60, 1);
  const now = P.fromRec(); if (!now) return null; o.now = off(now); for (let i = 0; i < A.n; i++) { const k = i * N, y = __k.old(A.a[k + 1], A.a[k + 3]), d = y - A.a[k + 2]; A.a[k + 2] += d; A.a[k + 5] += d; } o.old = off(P.fromRec()); return o;
}
// 前の 雪面：まわりの 網（標高の 絵。1点 ＝ 7.8m）を そのまま なめらかに つないだ もの
async function oldGround() { const im = new Image(); im.src = 'img/terrain.png'; await im.decode(); const c = document.createElement('canvas'); c.width = 460; c.height = 240; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, 460, 240).data, H = (i, j) => (d[(j * 460 + i) * 4] * 256 + d[(j * 460 + i) * 4 + 1]) / 10;
  let mn = 1e9; for (let j = 0; j < 240; j++) for (let i = 0; i < 460; i++) mn = Math.min(mn, H(i, j)); __k.old = (X, Z) => { const u = (X / 3.8948 + 460) / 2, v = (Z / 3.8948 + 240) / 2, i = u | 0, j = v | 0, a = u - i, b = v - j; return ((1 - b) * (H(i, j) * (1 - a) + H(i + 1, j) * a) + b * (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) - mn) * 1.35; }; }

(async () => {
  const T = await B.start(), t0 = Date.now(), open = async (o, ...fn) => { const p = await T.open(o); await p.page.evaluate(kit); let r; for (const q of fn) r = await p.page.evaluate(q); await p.close(); return r; };
  const [s, a, b, r] = await B.many([() => open({}, shape), () => open({}, rides), () => open({ ls: { povGear: 1 } }, rides), () => open({}, oldGround, replay)]);
  console.log('形と 場所');
  ok('本物の 溝の 上に ある（上の はしと 下の はし、地図の 1〜2m まで）', Math.hypot(s.pos[0] - 601.72, s.pos[1] - 115.17) < .5 && Math.hypot(s.end[0] - 620.57, s.end[1] - 103.65) < .5, `${s.pos.slice(0, 2).map(v => f(v)).join(', ')} → ${s.end.map(v => f(v)).join(', ')}`);
  ok('ふちから ふち 約18m・壁 4m（左右とも）・底は 平ら', Math.abs(s.lip - 9) < .3 && s.wall.flat().every(h => h > 3.8 && h < 4.5) && s.flat < .05, `はば ${f(s.lip * 2)}m・壁 ${s.wall.flat().map(h => f(h)).join(' ')}m`);
  ok('壁の 上は ほぼ まっすぐ（80°）', s.steep > 76 && s.steep < 83, f(s.steep) + '°'); ok('坂は 本物と 同じ 約14〜15°', s.slope > 13 && s.slope < 16, f(s.slope) + '°');
  ok('中に 地面が つき出て いない', s.gap > -.001, `すき間 ${f(s.gap, 2)}m 以上`); ok('入口と 出口に だんさが ない', s.mouth.every(d => Math.abs(d) < .35), s.mouth.map(d => f(d * 100, 0) + 'cm').join('・')); ok('デッキの 外は まわりの 雪へ つながる', s.deck < 2.2, `${f(s.deck)}m まで`);
  ok('細かい 網の ふちに つぎ目が ない', s.seam < .01, f(s.seam * 100, 2) + 'cm まで'); ok('まわりの 地形は 前と 同じ', s.old.every((h, i) => Math.abs(h - OLD[i]) < .02), s.old.map(h => f(h, 2)).join(' '));
  console.log('スタート地点・エディター'); ok('「場所」の 一覧から 入口の 手前へ 行ける', s.keys && s.nm === 'ハーフパイプの 上' && s.st[0] < 8 && Math.abs(s.st[1]) < .01, `${s.nm}・入口まで ${f(s.st[0])}m`);
  ok('利用者の パークの 物とは 別（消えない・数えない・前の パイプの 番号も かわらない）', s.fixed === 1 && s.two.join() === '80,86' && s.one.join() === '86', s.two.join('・'));
  for (const [nm, R] of [['スキー', a], ['スノーボード', b]]) { console.log(nm); ok('まっすぐ 下まで', R[0].u > 84 && !R[0].fall && R[0].side < 1, `${f(R[0].t)}秒`); ok('壁を のぼって ふちから とび、転ばず 下まで', R.slice(1).every(q => q.u > 84 && !q.fall && q.n >= 2 && q.hi > 4.2 && q.side < 12), R.slice(1).map(q => `${q.n}回・底から ${f(q.hi)}m`).join(' ／ ')); ok('雪に うまらない', R.every(q => q.low < .3), R.map(q => f(q.low * 100, 0) + 'cm').join(' ')); }
  console.log('リプレイ'); ok('いまの 記録は 雪の 上', !!r && r.now[1] > 40 && r.now[0] < .15, r && `${r.now[1]}コマ・差 ${f(r.now[0] * 100)}cm`); ok('パイプが できる 前の 記録も 雪の 上', !!r && r.old[0] < .15, r && `差 ${f(r.old[0] * 100)}cm`);
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
