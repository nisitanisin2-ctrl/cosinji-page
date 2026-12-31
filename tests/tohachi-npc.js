#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：コースを すべる 一般の スキーヤー・ボーダー（v820〜）を たしかめる。
//   node tests/tohachi-npc.js      … 約30秒
// ①コースごとの 道 ②80秒 すべらせて、雪に のって いる・木や 支柱に 当たらない・まがる 内がわへ かたむく ③自分を よける ④自分の すべりは かわらない ⑤描く 回数 ⑥設定の オン・オフ ⑦「滑走を 見る」で 人を よける（v828）⑧シュプール・雪けむり・すわって 休む（v848）を 見る。
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 2) => x.toFixed(n);

function crowd() {   // 自分は いない（地図を 見て いる）とき。人の うごき だけを 80秒ぶん
  const N = __m3d.np, C = N.courses(), o = { c: C.length, n: 0, tot: 0, nan: 0, hit: 0, look: 0, gap: 0, inn: 0, turn: 0, v: 0, kinds: new Set(), lv: new Set(), off: 0 }, P = new Map();
  __fr.FR.on = false; N.step(1 / 30, 1); o.n = N.NP.L.length; N.NP.n = 22; /* はじめの 人数を 見てから、22人で たしかめる */ for (let k = 0; k < 2400; k++) for (const n of N.step(1 / 30, 1)) {
    if (n.x == null || n.gone) continue; o.tot++; o.kinds.add(n.k); o.lv.add(n.lv); o.v = Math.max(o.v, n.v); if (![n.x, n.y, n.z, n.h, n.lean, n.cr, n.yaw, n.up, n.sg].every(Number.isFinite)) o.nan++;
    if (k % 10 === 0) { o.look++; if (N.hit(n.x, n.z)) o.hit++; o.gap = Math.max(o.gap, Math.abs(n.y - N.gy(n.x, n.z))); }
    const p = P.get(n.uid), dh = p && Math.atan2(Math.sin(n.h - p), Math.cos(n.h - p)) * 30; if (p != null && n.v > 5 && n.v * Math.abs(dh) > 2 && Math.abs(dh) < 2) { o.turn++; if (dh * n.lean > 0) o.inn++; } P.set(n.uid, n.h); }
  __fr.FR.on = true; N.NP.n = 0; o.kinds = o.kinds.size; o.lv = o.lv.size; return o;
}
function lanes(n) {   // 人数を かえて、いつも コースの 帯の 中に いるか（自分が 追いこして 人が よける ときも）
  const N = __m3d.np, F = __fr.FR, C = N.courses(true), o = { tot: 0, out: 0, max: 0, near: 0 }; N.NP.n = n; __fr.tp(C[0].x[50], C[0].z[50], 0); N.NP.L.length = 0;
  for (let k = 0; k < 900; k++) { if (k % 15 === 0) { const t = N.NP.L[k / 15 % Math.max(1, N.NP.L.length)]; if (t && t.x != null) { F.x = t.x - t.D[0] * 6; F.z = t.z - t.D[1] * 6; F.h = t.h; F.v = 14; } }
    for (const m of N.step(1 / 30, 1)) { if (m.x == null || m.gone) continue; const c = m.c, i = Math.round(m.s / 2), d = (m.x - c.x[i]) * c.nx[i] + (m.z - c.z[i]) * c.nz[i], w = __m3d.np.band(c.id, m.s); o.tot++; const e = Math.max(-d - w[0], d - w[1]); if (e > 0) { o.out++; o.max = Math.max(o.max, e); } } }
  o.n = N.NP.L.length; N.NP.n = 0; return o;
}
function around(n) {   // 自分の まわり（前の 150m）に 人が いるか。センターB（v876 から 約290m）の 上から 20秒 すべって 平均
  const N = __m3d.np, F = __fr.FR, C = N.courses(true).find(c => c.id === 'centerB'), k = 8; N.NP.n = n; N.NP.L.length = 0; __fr.tp(C.x[k], C.z[k], Math.atan2(C.nz[k], -C.nx[k])); let s = 0, m = 0, first = 0;
  for (let i = 0; i < 600; i++) { const j = Math.round((k * 2 + i / 30 * 13) / 2); F.x = C.x[j]; F.z = C.z[j]; F.h = Math.atan2(C.nz[j], -C.nx[j]); F.v = 13; N.step(1 / 30, 1); const q = N.NP.L.filter(n => n.f > .2 && Math.hypot(n.x - F.x, n.z - F.z) < 150 && (n.x - F.x) * Math.sin(F.h) + (n.z - F.z) * Math.cos(F.h) > 0).length; if (i === 60) first = q; if (i > 60) { s += q; m++; } } N.NP.n = 0; return [first, s / m];
}
function pass(on) {   // センターAの まっすぐで 広い 所（400m〜。センターBは v876 で 短く なり、センターDとも 交わる）を まっすぐ すべる。前に 6人 おく
  const N = __m3d.np, F = __fr.FR, C = N.courses().find(c => c.id === 'centerA'), k = 200, h = Math.atan2(C.nz[k], -C.nx[k]); N.NP.on = on; N.NP.L.length = 0; N.step(1 / 60, 1);
  __fr.tp(C.x[k], C.z[k], h); __fr.sim(.1); F.v = 12; F.hold = false; N.NP.L.slice(0, 6).forEach((n, i) => { N.spawn(n, C, k * 2 + 14 + 9 * i); n.lc = 0; n.la = 0; n.f = 1; n.v = 5; n.next = 1e9; N.at(n); });
  let min = 1e9, draw = 0; for (let i = 0; i < 360; i++) { F.sx = 0; F.sy = 0; __m3d.step(1 / 60, 1); if (on) for (const n of N.NP.L) if (n.f > .3 && n.x != null) min = Math.min(min, Math.hypot(n.x - F.x, n.z - F.z)); }
  return { min, crash: !!F.crash, p: [F.x, F.z, F.v] };
}
function trail() {   // v848：シュプール・雪けむり・すわって 休む
  const N = __m3d.np, NP = N.NP, C = N.courses(true).find(c => c.id === 'centerB'), k = 60, o = { up: 0, lo: 9, hi: -9, line: 0, bad: 0 }; __fr.tp(C.x[k], C.z[k], Math.atan2(C.nz[k], -C.nx[k])); __fr.FR.on = true; NP.on = true; NP.n = 10; NP.L.length = 0; N.step(1 / 60, 1);
  __m3d.cam([C.x[k + 8], __fr.hat(C.x[k + 8], C.z[k + 8]) + 4, C.z[k + 8]], [C.x[k + 20], __fr.hat(C.x[k + 20], C.z[k + 20]), C.z[k + 20]]); const L = NP.L.slice(0, 6), n0 = N.snow().n, own = N.snow().own;
  L.forEach((n, i) => { N.spawn(n, C, k * 2 + 12 + 5 * i); Object.assign(n, { lc: 0, la: (i - 2.5) * .3, f: 1, gone: false, next: 1e9, i: 0, v: 8, lv: 2, out: false }); }); let mx = 0;
  for (let i = 0; i < 150; i++) { N.step(1 / 60, 1); mx = Math.max(mx, N.snow().npc); } const T = N.snow(); o.n = T.n - n0; o.puff = mx; o.own = T.own - own; o.cap = T.max;
  for (let s = 0; s < T.n * 4; s++) { const q = s * T.row + 4 * T.size; if (!T.P[q] && !T.P[q + 2]) continue; const d = T.P[q + 1] - __fr.hat(T.P[q], T.P[q + 2]); o.lo = Math.min(o.lo, d); o.hi = Math.max(o.hi, d); if (s % 2) { const e = q - T.row; const len = Math.hypot(T.P[q] - T.P[e], T.P[q + 2] - T.P[e + 2]); o.line = Math.max(o.line, len); } }
  const b = L.find(n => n.k); b.sits = true; b.rest = 30; b.next = 1e9; for (let i = 0; i < 700; i++) { b.gone = false; b.out = false; N.step(1 / 60, 1); } const m = b.k === 1 ? -1 : 1; o.sit = b.sit; o.v = b.v; o.down = -m * b.sg; /* 体の 前が 谷がわ */ b.rest = 1e-6; for (let i = 0; i < 20; i++) N.step(1 / 60, 1); o.hold = [b.sit, b.v]; for (let i = 0; i < 180; i++) N.step(1 / 60, 1); o.go = [b.sit, b.v];
  N.step(0, 0); document.querySelector('#stNpc [data-v="0"]').click(); o.clear = N.snow().n; document.querySelector('#stNpc [data-v="1"]').click(); NP.n = 0; return o;
}
function watch(ids) {   // 「滑走を 見る」：42人の 中を すべって、近づいた 所・よけた 回数・道すじの つながりを 数える
  const N = __m3d.np, o = { t: 0, hit: 0, plan: 0, move: 0, out: 0, step: 0, nan: 0, obs: 0, slow: 1, old: 0 }; let sd = 7; Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
  __fr.FR.on = false; N.courses(true); for (const id of ids) { N.NP.L.length = 0; const W = N.watch(id), x0 = W.x.slice(), y0 = W.y.slice(), seen = new Set(), was = new Set(), M = 3.8948, w = (X, k) => [(X[0][k] - 460) * M, (X[1][k] - 240) * M]; let p = null;
    for (let i = 0; i < 3600; i++) { __m3d.step(1 / 30, 1); const a = N.anim(); if (!a || a.W !== W || a.k >= 1) break; o.t += 1 / 30; const k = Math.round(a.sM), q = w([W.x, W.y], k), b = w([x0, y0], k); if (![a.v, a.br, q[0], q[1], W.K[k]].every(Number.isFinite)) o.nan++;
      for (const n of N.NP.L) { if (n.x == null || n.f < .3) continue; if (Math.hypot(n.x - q[0], n.z - q[1]) < 1.1 && !seen.has(n.uid)) { seen.add(n.uid); o.hit++; } if (Math.hypot(n.x - b[0], n.z - b[1]) < 1.1 && !was.has(n.uid)) { was.add(n.uid); o.old++; } }
      const X = W.X ? W.X[k] : 0, g = W.O[k] + X; if (Math.abs(X) > .3 && (g < W.ce[k] - W.hw[k] || g > W.ce[k] + W.hw[k])) o.out++; /* 帯の 外に 出たか（前は 端から 1m の 中まで 数えて、ときどき 落ちた） */ if (Math.abs(X) > .5 && N.hit(q[0], q[1]) && !N.hit(b[0], b[1])) o.obs++; o.move = Math.max(o.move, Math.abs(X)); o.slow = Math.min(o.slow, a.br); if (p) o.step = Math.max(o.step, Math.hypot(q[0] - p[0], q[1] - p[1]) / Math.max(1, k - p[2] + 1)); p = [q[0], q[1], k]; o.wn = a.wn || 0; } o.plan += o.wn || 0; }
  return o;
}
(async () => {
  const T = await B.start(), t0 = Date.now(), p = await T.open({ ls: { povCam: 1 }, draw: false }), ev = (fn, a) => p.page.evaluate(fn, a);
  const c = await ev(crowd); console.log('すべり'); ok('コースごとに 道が できる', c.c >= 18, c.c + '本'); ok('スキー・スノボ（左足前・右足前）と、うでまえ 3つが いる', c.kinds === 3 && c.lv === 3); ok('はじめは いちばん 少ない 10人', c.n === 10, c.n + '人'); ok('数は ぜんぶ 正しい', !c.nan && c.tot > 5e4);
  ok('雪に のって いる', c.gap < .35, `ずれ いちばん 大きくて ${f(c.gap * 100, 0)}cm`); ok('木・支柱・建物に 当たらない', c.hit === 0, `${c.hit}/${c.look}`); ok('まがる 内がわへ かたむく', c.inn / c.turn > .93, `${f(100 * c.inn / c.turn, 0)}%`); ok('速すぎない', c.v < 18.4 /* npcStep の いちばん 速い 組み合わせ：11.4×1.15×1.395＝18.3 */, `いちばん 速い人 時速 ${f(c.v * 3.6, 0)}km`);
  for (const n of [10, 120]) { const q = await ev(lanes, n); ok(`人の 多さ ${n}人：いつも コースの 帯の 中`, q.n === n && !q.out && q.tot > n * 500, `はみ出し ${q.out}/${q.tot}${q.out ? '・' + f(q.max) + 'm' : ''}`); }
  { const q = []; for (const n of [10, 42, 120]) q.push(await ev(around, n)); ok('多く する ほど、自分の まわりの 人も ふえる（前の 150m）', q[2][1] > q[1][1] * 1.6 && q[1][1] > q[0][1] * 1.6 && q[1][1] > 3 && q[2][0] > 5, q.map((x, i) => `${[10, 42, 120][i]}人→はじめ ${x[0]}・平均 ${f(x[1], 1)}`).join('、')); }
  const a = await ev(pass, true), b = await ev(pass, false); console.log('自分が すべる とき'); ok('まっすぐ すべっても、前の 人が よける', a.min > .7, `いちばん 近くて ${f(a.min)}m`); ok('自分の 道・速さは 人が いても 同じ、転ばない', !a.crash && a.p.every((v, i) => Math.abs(v - b.p[i]) < 1e-6));
  { const z = await T.open({ ls: { npc: true, npcN: 42 }, draw: false }), w = await z.page.evaluate(watch, ['centerB', 'centerC', 'beginner', 'champion', 'sv_fox']); await z.page.evaluate(() => { __m3d.np.NP.on = false; }); const n = await z.page.evaluate(watch, ['centerA']); await z.close(); console.log('滑走を 見る（42人）');
    ok('ラインを かえて よける', w.plan > 20 && w.move > 2, `${w.plan}回・横へ いちばん 大きくて ${f(w.move, 1)}m`); ok('ほとんど ぶつからない（1.1m より 近い 人）', w.hit <= 3, `${w.hit}人（${f(w.t, 0)}秒）`); ok('コースの 帯の 中で、木や 支柱に 向かわない', !w.out && !w.obs, `${w.out}・${w.obs}`); ok('道すじは つながって いる', !w.nan && w.step < 1.6, f(w.step)); ok('人が いない ときは 前と 同じ 道すじ', !n.plan && !n.move && n.slow === 1); }
  { const z = await T.open({ ls: { povCam: 1 }, draw: false }), w = await z.page.evaluate(trail); await z.close(); console.log('雪の 上の 跡と 休みかた（v848）'); ok('すべった 後に シュプールが のこる', w.n > 40 && w.n <= w.cap, w.n + '本'); ok('シュプールは 雪面に のる', w.lo > 0 && w.hi < .06, `${f(w.lo * 100, 1)}〜${f(w.hi * 100, 1)}cm`); ok('とんだ 所どうしを つながない', w.line < 5, f(w.line, 1) + 'm');
    ok('まがると 雪けむりが 出て、自分の 分は へらない', w.puff > 5 && w.own === 0, `${w.puff}こ`); ok('スノボの 人は 谷を 向いて すわって 休む', w.sit === 1 && w.v === 0 && w.down > 0, `かたむき ${f(w.down)}`); ok('立ってから すべり出す', w.hold[1] < .05 && w.go[0] === 0 && w.go[1] > .5, `${f(w.go[1], 1)}m/s`); ok('オフに すると 跡も 消える', w.clear === 0); }
  console.log('設定'); const s = await ev(async () => { const N = __m3d.np, w = ms => new Promise(r => setTimeout(r, ms)), q = v => document.querySelector(`#stNpc [data-v="${v}"]`), on = () => q(1).getAttribute('aria-pressed') === 'true', o = {}; N.NP.on = true; __m3d.freeze(false); await w(1200); o.ims = N.ims().filter(x => x).length; o.sum = N.ims().reduce((a, b) => a + b, 0); o.on = on(); q(0).click(); await w(400); o.off = [on(), N.NP.L.length, N.ims().reduce((a, b) => a + b, 0), localStorage.getItem('tohachi_npc')]; q(1).click(); await w(400); o.back = [on(), N.NP.L.length, localStorage.getItem('tohachi_npc')]; return o; });
  ok('はじめは オン', s.on); ok('まとめて 描く（人数が ふえても 13回まで）', s.ims >= 1 && s.ims <= 13, `${s.sum}人を ${s.ims}回で`); ok('オフで すぐ 消えて、覚える', !s.off[0] && !s.off[1] && !s.off[2] && s.off[3] === 'false', s.off.join(' ')); ok('オンで また 出る', s.back[0] && s.back[1] >= 10 && s.back[2] === 'true', s.back.join(' '));
  const r = await ev(() => { const i = document.querySelector('#stNpcN'); i.value = 80; for (const t of ['input', 'change']) i.dispatchEvent(new Event(t, { bubbles: true })); __m3d.np.step(1 / 30, 3); const a = [__m3d.np.NP.L.length, document.querySelector('#stNpcO').textContent, localStorage.getItem('tohachi_npcN')]; document.querySelector('#stNpc [data-v="0"]').click(); return a.concat(document.querySelector('#stNpcRow').hidden); }); ok('スライダーで 人数が かわって 覚える。オフの 間は かくれる', r[0] === 80 && r[1] === '80人' && r[2] === '80' && r[3], r.join(' '));
  await p.close(); const z = await T.open({ ls: { npc: false } }), n = await z.page.evaluate(() => { __m3d.np.step(1 / 30, 60); return [document.querySelector('#stNpc [data-v="0"]').getAttribute('aria-pressed'), __m3d.np.NP.L.length]; }); await z.close(); ok('オフの まま 開いても 出ない', n[0] === 'true' && n[1] === 0);
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
