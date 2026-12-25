#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：人（すべる 人・リフトの 人）と いすが、マップに 対して 1割 小さい こと（v819〜）を たしかめる。
//   node tests/tohachi-size.js      … 約15秒
// ①すべる 人の 大きさ ②板が 雪に のって いる（うかない・うまらない） ③リフトの いすと 乗る 人 ④目線の 高さと、自分が 乗る いす ⑤木・建物・リフトの 柱は そのまま、を 見る。
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 2) => x.toFixed(n), near = (a, b, e = .001) => Math.abs(a - b) < e, SC = .9;

function rider() {
  const F = __fr.FR, M = 3.8948, gap = []; __m3d.jumps([]); __fr.tp((534.52 - 460) * M - 60, (224.51 - 240) * M, 1.47); __fr.sim(.1); F.v = 8; F.hold = false;
  for (let i = 0; i < 90; i++) { F.sx = i > 45 ? .5 : -.5; __m3d.step(1 / 60, 1); if (i >= 20) gap.push(__m3d.sz().gap); } return { ...__m3d.sz(), gap };
}
const lift = () => __m3d.sz(true);
(async () => {
  const T = await B.start(), t0 = Date.now(), open = async (o, fn) => { const p = await T.open(o); const r = await p.page.evaluate(fn); await p.close(); return r; };
  const [a, b, l] = await B.many([() => open({ ls: { povCam: 1 } }, rider), () => open({ ls: { povGear: 1, povCam: 1 } }, rider), () => open({}, lift)]);
  for (const [nm, q] of [['スキー', a], ['スノーボード', b]]) { console.log(nm); ok('体・板が 0.9倍（たて・よこ・前後とも）', q.sc.every(v => near(v, SC)) && near(q.head / q.local, SC), `足もとから 頭 ${f(q.head)}m（前は ${f(q.local)}m）`); ok('板が 雪に のって いる', q.gap.every(g => g > -.03 && g < .12), `すき間 ${f(Math.min(...q.gap) * 100, 1)}〜${f(Math.max(...q.gap) * 100, 1)}cm`); }
  console.log('リフト'); ok('いすは ぜんぶ 0.9倍', l.ch.length > 0 && l.ch.every(q => q.every(v => near(v, SC))), l.ch.length + '台'); ok('乗る 人も 0.9倍（おとな 0.95〜1.03・子ども 0.76 に かける）', l.rd.length > 0 && l.rd.every(v => near(v, .76 * SC, .002) || v > .95 * SC - .002 && v < 1.03 * SC + .002), `${l.rd.length}人・${f(Math.min(...l.rd))}〜${f(Math.max(...l.rd))}`);
  ok('自分が 乗る いす・体・目の 高さも いっしょに', l.own.every(v => near(v, SC)) && near(l.eye[0], 1.45 * SC) && near(l.eye[1], 2.285 * SC), `目は ワイヤーの ${f(l.eye[0])}m 下`); ok('リフトの はば・木の 高さは そのまま', l.gauge === 4.8 && l.tree === 18);
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
