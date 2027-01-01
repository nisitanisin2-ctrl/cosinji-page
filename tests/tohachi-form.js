#!/usr/bin/env node
// 東鉢ガイド（tohachi/）の スキーが「v795（12月22日の 版）と 同じに 動く」ことを、数で たしかめる（v812〜）。
//   node tests/tohachi-form.js      … 約70秒
// v797〜v811 で かえた フォームは どれも 不自然 だったので、すべりと 設定を v795 に もどした。角度の 良し悪しの 目標は もう 持たず、v795 を 動かして 測った 基準（tohachi-ski795.json）と くらべる。
// 4つの 滑り方 × ゆるい坂・急な坂・でこぼこ・新雪、まっすぐ・出だし・しゃがむ・止まる・とぶ・転ぶ。とても急な 坂・沢・尾根・登りは tohachi-steep.js。
//
// v795 と ちがって よい のは 4つ だけ
//   1. 体の 大きさ：脚と 胴を 少し 短く した（v802・v803）。そのため 脚の 角度は 数度まで ちがう。上体・頭・うで・ストック・板の 向きは 同じ
//   2. ひざの 開きの つまみ 2つ（谷足・山足）：0 では 形を かえない。v883・v884 で かえた はじめの 値は、ここでは v795 の 値に もどして くらべる（B.V795）
//   3. 深い 新雪の 抵抗（v805。tohachi-powder.js が 見る）：ここでは 0 に して、同じ 速さで くらべる
//   4. 見た目：ズボンを 少し ゆったり、ターンの ときの 板の しなりを 3割に（v813。どちらも 体の 向き・道は かえない）
'use strict';
const B = require('./tohachi-body'); let bad = 0;
const BODY = .81 / .9; // v834：人が もう 1割 小さく なった 分。ひざの うごきも 同じ 割合で 小さく なるので、もとの 大きさに もどして 見る（tests/tohachi-size.js）
const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f1 = x => (x === 0 ? 0 : x).toFixed(1);

(async () => {
  const T = await B.start(), ref = B.readRef(), t0 = Date.now(), out = await B.runAll(T, 'form');
  console.log('v795 と 同じに 動く（道 1cm・速さ 時速0.1km まで、上体・頭・うで・ストック・板 1°まで、もも・すね 5°まで、1コマの 動きは 2°より ふえない。転んで 雪に 手を つく ところは うで 8°まで）');
  for (const [n, log] of Object.entries(out)) { const d = B.diff(ref.場面[n], log); ok(n, !d.bad && d.path < .011 && d.v < .03 && d.rest[0] < (/転ぶ/.test(n) ? 8 : 1) && d.leg[0] < 5 && d.jerk < 2, `道 ${(d.path * 100).toFixed(1)}cm・上体や うで ${f1(d.rest[0])}°（${d.rest[1]}）・脚 ${f1(d.leg[0])}°（${d.leg[1]}）・ふだん ${d.mid.toFixed(2)}°`); }

  console.log('設定'); { const p = await T.open({ ls: B.V795 }), now = await p.form(), KN = ['谷足のひざ開き', '山足のひざ開き'];
    for (const [s, L] of Object.entries(ref.つまみ)) { const N = now[s] || [], a = JSON.stringify(L), b = JSON.stringify(N.filter(x => !KN.includes(x[1]))); ok(`${s}：つまみの 名前・はんい・値（v795 の 値を 入れた とき）が v795 と 同じ`, a === b, a === b ? `${L.length}こ` : JSON.stringify([L.filter(x => !b.includes(JSON.stringify(x))), N.filter(x => !a.includes(JSON.stringify(x)) && !KN.includes(x[1]))])); }
    ok('足した つまみは ひざの 開きの 2つ だけ（0cm の とき）', Object.values(now).every(L => L.filter(x => KN.includes(x[1])).map(x => x.slice(1).join()).join('|') === '谷足のひざ開き,-8,10,0cm|山足のひざ開き,-10,5,0cm')); await p.close(); }

  console.log('ひざの 開きの つまみ（ターンの 外側の 脚＝谷足、内側＝山足）'); {
    const ride = { slope: 18, v: 11, T: 1.3, sec: 6 }, get = v => async () => { const p = await T.open({ ls: B.V795 }); if (v) await p.put(v); const r = (await p.ride(ride)).log; await p.close(); return r; };
    const [z, oP, oM, iP, iM] = await B.many([get(), get({ 谷足のひざ開き: 10 }), get({ 谷足のひざ開き: -8 }), get({ 山足のひざ開き: 5 }), get({ 山足のひざ開き: -10 })]), P = B.NV * 3;
    // 深い ターンの まん中：外の 脚＝かたむきと 反対がわ
    const lean = r => { const l = [Math.cos(r[P + 2]), 0, -Math.sin(r[P + 2])], a = B.dir(r, 12), b = B.dir(r, 13); return -(a[0] + b[0]) / 2 * l[0] - (a[2] + b[2]) / 2 * l[2]; }, deep = z.map((r, i) => i).filter(i => i > 60 && Math.abs(lean(z[i])) > .35), out = i => lean(z[i]) > 0 ? 1 : 0;
    const eff = (L, side) => B.pct(deep.map(i => { const k = side ? out(i) : 1 - out(i); return (L[i][P + 5 + k] - z[i][P + 5 + k]) / BODY; }), .5), rest = L => Math.max(...z.map((r, i) => Math.max(...[2, 3, 4, 5, 6, 7, 8, 9].map(j => B.ang(B.dir(r, j), B.dir(L[i], j)))))), way = L => Math.max(...z.map((r, i) => Math.hypot(r[P] - L[i][P], r[P + 1] - L[i][P + 1])));
    for (const [n, L, side, want] of [['谷足 ＋10cm', oP, 1, [6, 12]], ['谷足 −8cm', oM, 1, [-9, -3]], ['山足 ＋5cm', iP, 0, [2.5, 7]], ['山足 −10cm', iM, 0, [-12, -5]]]) { const a = eff(L, side), b = eff(L, !side); ok(n, a >= want[0] && a <= want[1] && Math.abs(b) < .5 && rest(L) < 3 && way(L) < .001, `その ひざ ${f1(a)}cm・反対の ひざ ${f1(b)}cm・上体や うで ${f1(rest(L))}°・道 ${way(L).toFixed(3)}m`); }
    const jump = L => Math.max(...L.map((r, i) => i ? Math.max(...[5, 6].map(k => Math.abs(r[P + k] - L[i - 1][P + k]))) : 0)), j = [z, oP, oM, iP, iM].map(jump); ok('つまみの はしでも、ひざの 1コマの 動きは 0 の ときより 1cm も ふえない', Math.max(...j) < j[0] + 1, j.map(f1).join('・') + 'cm'); }

  console.log('ズボンの 布と 板の しなり（v813）'); {
    const go = o => async () => { const p = await T.open({ style: o.style }), r = (await p.ride({ ...o, cloth: 1 })).cloth; await p.close(); return r; }, mx = (L, i) => Math.max(...L.map(r => r[i]));
    const L = await B.many([go({ slope: 30, v: 14, T: 1.2, sec: 5 }), go({ slope: 48, v: 12, T: 1.2, sec: 5 }), go({ style: '技術選', slope: 40, v: 12, T: 1.2, gully: .7, sec: 5 }), go({ style: 'ボーゲン', slope: 20, v: 9, T: 1.4, sec: 5 })]);
    ok('ターンで 外の 板の 先が 上がるのは さいだい 3〜4.6cm（v812までは 約14cm。その 3割）、内の 板は その 半分より 小さい', L.slice(0, 3).every(l => mx(l, 0) > 3 && mx(l, 0) < 4.6 && mx(l, 1) < mx(l, 0) / 2), L.map(l => `${f1(mx(l, 0))}・${f1(mx(l, 1))}`).join('｜') + 'cm');
    ok('ブーツの 筒が ズボンの 布を つきぬけない（0.5cm まで）', L.every(l => mx(l, 2) < .5), L.map(l => f1(mx(l, 2))).join('・') + 'cm'); ok('布の しわは 脚に ついて いく（1コマに 回るのは 20°まで）', L.every(l => mx(l, 3) < 20), L.map(l => f1(mx(l, 3))).join('・') + '°'); }

  console.log('前の 版で 動かした つまみ'); {
    const A = { 2: { pitch: 6 }, 7: { bank: 12 } }, go = ls => async () => { const p = await T.open({ ls }), r = [await p.store('armAdj'), await p.store('armAdj811'), await p.store('legForm')]; await p.close(); return r; };
    const [a, b, c] = await B.many([go({ armAdj: A, legForm: 4 }), go({ armAdj: A, legForm: null }), go({ armAdj: A, legForm: 5 })]), S = JSON.stringify;
    ok('v797〜v811 の 値は 1回だけ はじめに もどし、控え（armAdj811）に のこす', S(a) === S([{}, A, 5]), S(a)); ok('v795 の ままの 端末（しるしが ない）の 値は そのまま', S(b) === S([A, null, 5]), S(b)); ok('もどした あとに 動かした 値は 消えない', S(c) === S([A, null, 5]), S(c)); }

  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
