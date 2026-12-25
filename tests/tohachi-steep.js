#!/usr/bin/env node
// 東鉢ガイド（tohachi/）の スキーが、とても急な 所・でこぼこ・沢・尾根・登り・深い 新雪でも「v795（12月22日の 版）と 同じに 動く」こと、リプレイが 本番と 同じ 形に なることを たしかめる（v812〜）。
//   node tests/tohachi-steep.js      … 約40秒
// くらべ方と、v795 と ちがって よい 3つは tohachi-form.js の はじめに 書いて ある。地面は 式で 作った 坂（48°＝本当の 40° くらい）。
'use strict';
const B = require('./tohachi-body'); let bad = 0;
const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f1 = x => (x === 0 ? 0 : x).toFixed(1);

(async () => {
  const T = await B.start(), ref = B.readRef(), t0 = Date.now(), out = await B.runAll(T, 'steep');
  console.log('v795 と 同じに 動く（道 1cm・速さ 時速0.1km まで、上体・頭・うで・ストック・板 1°まで、もも・すね 5°まで、1コマの 動きは 2°より ふえない）');
  for (const [n, log] of Object.entries(out)) { const d = B.diff(ref.場面[n], log); ok(n, !d.bad && d.path < .011 && d.v < .03 && d.rest[0] < 1 && d.leg[0] < 5 && d.jerk < 2, `道 ${(d.path * 100).toFixed(1)}cm・上体や うで ${f1(d.rest[0])}°（${d.rest[1]}）・脚 ${f1(d.leg[0])}°（${d.leg[1]}）・ふだん ${d.mid.toFixed(2)}°・はやさ 時速${Math.round(Math.max(...log.map(r => r[B.NV * 3 + 3])) * 3.6)}km`); }

  { const o = B.SCENES.steep['登りの かべ'], go = async now => { const p = await T.open({ style: '基本' }), L = (await p.ride({ ...o, now })).log; await p.close(); return L; }, [a, b] = await B.many([0, 1].map(n => () => go(n)), 2), P = B.NV * 3 + 3; const most = L => { let m = [0]; for (let i = 60; i < L.length; i++) B.NAMES.forEach((n, j) => { const q = B.ang(B.dir(L[i], j), B.dir(L[i - 1], j)); if (q > m[0]) m = [q, n, i / 60]; }); return m; }, A = most(a), N = most(b);
    ok('いまの 登り（v821）は 前より 早く おそく なり、体の 動きは なめらかな まま', b.flat().every(Number.isFinite) && b[290][P] < a[290][P] - .3 && N[0] < A[0] * 1.15 + .5, `4.8秒 あとの 時速 ${f1(a[290][P] * 3.6)} → ${f1(b[290][P] * 3.6)}km・1コマの いちばん 大きな 動き ${f1(A[0])}°（${A[1]} ${f1(A[2])}秒）→ ${f1(N[0])}°（${N[1]} ${f1(N[2])}秒）`); }

  console.log('リプレイ（すべった 記録を 開いて 再生した 形）'); {
    const P = B.NV * 3 + 7, jobs = [['基本', 0, { slope: 30, v: 13, T: 1.2, sec: 7 }], ['基本', 40, { slope: 40, v: 11, T: 1.2, bump: .5, wave: 17, sec: 7 }], ['技術選', 0, { slope: 46, v: 12, T: 1.2, sec: 7 }], ['ボーゲン', 0, { slope: 20, v: 9, T: 1.5, sec: 7 }]];
    const R = await B.many(jobs.map(([style, snow, o]) => async () => { const p = await T.open({ style, snow }), r = await p.ride({ ...o, rec: true }); await p.close(); return r; }));
    R.forEach((r, q) => { const L = r.log, near = t => L.reduce((a, x) => Math.abs(x[P] - t) < Math.abs(a[P] - t) ? x : a), a = []; for (let i = 60; i < r.rep.length - 12; i += 6) { const s = r.rep[i], l = near(s[P]); a.push(...B.NAMES.map((_, j) => B.ang(B.dir(s, j), B.dir(l, j)))); }
      ok(`${jobs[q][0]}${jobs[q][1] ? '・新雪40cm' : ''}・坂 ${jobs[q][2].slope}°`, r.rep.length > 350 && r.rep.flat().every(Number.isFinite) && B.pct(a, .5) < 3 && B.pct(a, .95) < 14, `${r.rep.length}コマ・本番との 差 ふだん ${f1(B.pct(a, .5))}°・95% ${f1(B.pct(a, .95))}°`); }); }

  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
