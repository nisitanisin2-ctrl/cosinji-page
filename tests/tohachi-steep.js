#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：氷ノ山の 急な 斜面を スキーで すべり、体・頭・手が 自然に 動くかを 本当の 地形で たしかめる（v811〜：スキーを ゼロから 作りなおしたので、目標も 作りなおした）。
//   node tests/tohachi-steep.js      … 約60秒。ほかの テストと いっしょに 動かさない
// 道具は tohachi-body.js（すべりは 何度 はかっても ぴったり 同じ）。まっすぐな 坂の フォームは tohachi-form.js、新雪の 速さは tohachi-powder.js。
//
// どうして この 数か（人が 録った リプレイの 動画から）
//   ・切りかえが 0.2秒ほどで 体が ひっくり返る … たおれの 速さ・切りかえの 時間
//   ・片がわは のびきった 棒、反対がわは 板の 横に 折りたたまれる … 脚の たおれ・背中・ひざ・腰の 高さ
//   ・頭と むねが 足もとの こまかい でこぼこの たびに あちこちへ 回る … 回る 速さ
//   ・手が 体の 横や うしろへ 行く … 手の 前後・速さ
//   ・足もとの がたがたが そのまま 頭まで とどく … ゆれ（足 → 腰 → 頭）。板の 横の 坂の 計算ちがい（v810 までは 急な 坂を 横切ると 7〜13° 大きすぎた）で 板が 雪から うき、内の 脚が 折れきって、ひざで うける 分が のこって いなかった
'use strict';
const T = require('./tohachi-body.js');

const PLACE = {   // 氷ノ山の [x, z]。見える 急さは まん中 37〜54°
  尾根の下: [-3536.5, 3926], 沢の上: [-3431.3, 3645.5], 山頂の東: [-3501.4, 3330.1], 超急1: [-3568, 2376], 超急2: [-3016, 3912], 超急3: [-3208, 3816] };
const WALL = { かべ1: [-3988.3, 3749.4, 2.123], かべ2: [-3982.3, 2840, .816], かべ3: [-3368.8, 2956.6, 5.991] }, DROP = [-3013.4, 3782.3, 4.264];   // 登りの かべ（38〜43°）へ まっすぐ・2秒 落ちる 所（[x, z, 向き]）

// ── どの すべりでも まもる こと（[名前, 数, 下, 上, 単位]）。いちばん わるい すべりで 見る
const ALWAYS = [
  ['体が たおれる 速さ（99%）', 'rate', 0, 180, '°/秒'], ['反対がわへ 切りかえる 時間（たおれの 7割 → 7割）', 'turn', .4, 99, '秒'], ['脚の たおれ（倒しすぎない）', 'leg', 15, 45, '°'],
  ['背中が まっすぐ 上から（95%。60°より ねると おじぎ）', 'back', 15, 58, '°'], ['むねの 回る 速さ（95%）', 'chestR', 0, 100, '°/秒'], ['頭の 回る 速さ（95%）', 'headR', 0, 95, '°/秒'], ['顔が 進む 向きから（95%）', 'look', 0, 45, '°'], ['頭の 横の かたむき（95%）', 'tilt', 0, 6, '°'],
  ['両手は 肩より 前（いちばん うしろの とき）', 'handF', 10, 99, 'cm'], ['手の 速さ（むねから 見て 95%）', 'handV', 0, .42, 'm/秒'], ['ストックの 回る 速さ（平均）', 'poleR', 0, 95, '°/秒'], ['ストックが 脚に 当たらない（骨から）', 'near', 4, 99, 'cm'],
  ['ひざ まげすぎない', 'kneeLo', 62, 180, '°'], ['ひざ のびきらない', 'kneeHi', 0, 174, '°'], ['腰の 高さ（足もとの 坂から まっすぐ。低い ほうの 5%）', 'hipLo', 32, 99, 'cm'], ['骨が はなれない', 'gap', 0, .1, 'cm'],
  ['頭の ゆれ（足もとの 何%。上下の 速さの かわり方）', 'calm', 0, 88, '%'], ['とんで いる 間の 背中（いちばん 深い 所）', 'fly', 0, 62, '°'],
];
const SKI = { 圧雪: 18, 新雪: 34 };                    // 板が 雪の 面から はなれない（坂に まっすぐの きょり cm。98%。新雪は 雪の 面の 上に うく 分を ふくむ）
const WALK = { up: 0, rise: 60, nod: 12, fall: { back: 58, knee: 150, ski: -8 } };   // 登りで むねが うしろへ 反らない（前へ °）・転んだ あと 起き上がる ときの 背中・とんだ ときの おじぎ・長い 落ちこみの 形
const SAME = { leg: 2, back: 3, hip: 3, far: 10 };     // リプレイと 本番の ちがい（脚の たおれ °・背中 °・足もとから 見た 腰の far cm は 95%、hip は まん中。記録は 1秒に 20コマ なので、着地の 沈みは 少し 浅く 出る）

const f0 = x => x.toFixed(0), f1 = x => Math.abs(x) < 10 ? x.toFixed(1) : x.toFixed(0), side = (lo, hi) => [lo !== 0, hi < 99 || lo === 0], band = (lo, hi, u) => { const [a, b] = side(lo, hi); return a && b ? `${lo}〜${hi}${u}` : a ? `${lo}${u} から` : `${hi}${u} まで`; };
// ゆれ：1コマごとの 上下の 速さの かわり方（2じょう 平均の ルート）
const shake = L => { const ok = L.map((p, i) => i).filter(i => i > 60 && i < L.length - 6 && [-3, -2, -1, 0, 1, 2, 3].every(k => !L[i + k].air && !L[i + k].bad)), r = y => Math.sqrt(ok.reduce((s, i) => s + ((y(L[i - 1]) - 2 * y(L[i]) + y(L[i + 1])) * 3600) ** 2, 0) / ok.length); return [r(p => (p.an[0][1] + p.an[1][1]) / 2), r(p => p.hip[1]), r(p => p.hd[1])]; };
const pitch = p => Math.asin((p.Z[0][1] + p.Z[1][1]) / 2) * T.D;

(async () => {
  const W = await T.start(), R = {}, X = {}; let bad = 0; const say = (ok, name, got) => { if (!ok) bad++; console.log(`  ${ok ? '✓' : '✗'} ${name}：${got}`); };
  // 1本 すべって まとめる
  const run = async (g, name, o) => { const r = await g.ride({ T: 1.2, sec: 9, v: 10, ...o }), s = T.sum(r.log, 1.5), k = shake(r.log), fl = r.log.map((p, i) => p.air && !p.bad ? s.f[i].back : 0); s.shake = k; s.calm = k[2] / k[0] * 100; s.fly = Math.max(...fl); s.air = fl.filter(x => x > 0).length; s.ski = T.pct(s.ok.flatMap(i => r.log[i].on.map(y => y * 100 * Math.cos(s.f[i].slope / T.D))), .98); s.rep = r.rep; return R[name] = s; };
  const many = async (snow, list) => { const g = await W.open({ snow }); let st = 0; for (const [name, o] of list) { if ((o.style || 0) !== st) await g.pick({ style: st = o.style || 0 }); if (o.x) X[name] = (await g.ride({ T: 1.2, sec: 9, v: 10, ...o })).log; else await run(g, name, o); } await g.close(); };
  try {
    await Promise.all([
      many(40, [['尾根の下・新雪40cm', { at: PLACE.尾根の下, rec: true }], ['沢の上・新雪40cm', { at: PLACE.沢の上 }], ['山頂の東・新雪40cm', { at: PLACE.山頂の東 }], ['尾根の下・新雪40cm・前を 押す', { at: PLACE.尾根の下, fy: 1 }], ['尾根の下・新雪40cm・技術選', { at: PLACE.尾根の下, style: 1 }], ['尾根の下・新雪40cm・レース', { at: PLACE.尾根の下, style: 2 }]]),
      many(0, [['超急1・圧雪', { at: PLACE.超急1 }], ['超急2・圧雪', { at: PLACE.超急2, rec: true }], ['超急3・圧雪', { at: PLACE.超急3 }], ['超急3・圧雪・技術選', { at: PLACE.超急3, style: 1 }], ['超急3・圧雪・レース', { at: PLACE.超急3, style: 2 }]]),
      many(15, [['超急1・新雪15cm', { at: PLACE.超急1 }], ['超急2・新雪15cm', { at: PLACE.超急2 }], ['超急3・新雪15cm', { at: PLACE.超急3 }], ['push', { x: 1, at: PLACE.超急2, T: 0, fy: 1, sec: 4 }]]),
      many(40, [...Object.entries(WALL).map(([n, at]) => [n, { x: 1, at, T: 0, v: 14, sec: 5 }]), ['drop', { x: 1, at: DROP, T: 0, v: 14, sec: 4 }], ['down', { x: 1, at: PLACE.尾根の下, sec: 6, down: 2 }], ['jump', { x: 1, at: PLACE.尾根の下, sec: 5, jump: 3 }]]),
    ]);
    const all = Object.keys(R);
    if (process.argv.includes('--table')) { const K = [...ALWAYS.map(a => a[1]), 'air', 'ski', 'fore', 'trunk', 'hipMid', 'slope', 'v']; for (const n of all) console.log(n.padEnd(18, '　') + K.map(k => `${k} ${f1(R[n][k])}`).join('  ') + '  ゆれ ' + R[n].shake.map(f0).join('/')); }

    console.log('── 場所（測った 数）──');
    for (const n of all) { const r = R[n]; console.log(`  ${n.padEnd(16, '　')} 坂 ${f0(r.slope)}°・時速 ${f0(r.v)}km・脚 ${f0(r.leg)}°・上体 ${f0(r.trunk)}°・背中 ${f0(r.back)}°・切りかえ ${r.turn.toFixed(2)}秒・ゆれ 足 ${f0(r.shake[0])} → 腰 ${f0(r.shake[1])} → 頭 ${f0(r.shake[2])}`); }

    console.log('\n── どの すべりでも（いちばん わるい 所）──');
    for (const [name, k, lo, hi, u] of ALWAYS) { const v = all.map(n => [R[n][k], n]), [a, b] = side(lo, hi), over = x => Math.max(b ? (x - hi) / hi : -9, a ? (lo - x) / Math.abs(lo) : -9), w = v.reduce((p, q) => !(over(q[0]) <= over(p[0])) ? q : p); say(v.every(([x]) => x >= lo && x <= hi), `${name} ${band(lo, hi, u)}`, `${f1(w[0])}${u}（${w[1]}。ぜんぶで ${f1(Math.min(...v.map(x => x[0])))}〜${f1(Math.max(...v.map(x => x[0])))}）`); }
    say(all.every(n => R[n].ski <= (/圧雪/.test(n) ? SKI.圧雪 : SKI.新雪)), `板が 雪の 面から はなれない（圧雪 ${SKI.圧雪}cm・新雪 ${SKI.新雪}cm まで）`, `圧雪 ${f0(Math.max(...all.filter(n => /圧雪/.test(n)).map(n => R[n].ski)))}cm・新雪 ${f0(Math.max(...all.filter(n => /新雪/.test(n)).map(n => R[n].ski)))}cm`);

    console.log('\n── 滑り方の ちがいは 急な 坂でも のこる ──');
    for (const [p, a, t, r] of [['尾根の下・新雪40cm', '尾根の下・新雪40cm', '尾根の下・新雪40cm・技術選', '尾根の下・新雪40cm・レース'], ['超急3・圧雪', '超急3・圧雪', '超急3・圧雪・技術選', '超急3・圧雪・レース']].map(x => [x[0], ...x.slice(1).map(n => R[n])])) say(t.fore <= a.fore - 3 && r.hipMid <= a.hipMid - 2 && r.handF >= a.handF + 2, `${p}：技術選は 基本より 上体を 起こし（3°）、レースは 腰が 低く（2cm）手が 前（2cm）`, `上体 ${f0(t.fore)}° と ${f0(a.fore)}°・腰 ${f0(r.hipMid)}cm と ${f0(a.hipMid)}cm・手 ${f0(r.handF)}cm と ${f0(a.handF)}cm`);

    console.log('\n── とくべつな ところ ──');
    { const f = X.push.map(T.feat), ok = X.push.map((p, i) => i).filter(i => i > 60 && !X.push[i].bad), b = T.pct(ok.map(i => f[i].back), .95); say(ok.length > 100 && b <= 60, '前を 押して まっすぐ 下っても 頭が 板の 先へ 出ない（背中の 95% 60° まで）', `${f0(b)}°・時速 ${f0(X.push.at(-1).v * 3.6)}km`); }
    for (const n of Object.keys(WALL)) { const L = X[n], f = L.map(T.feat), up = L.map((p, i) => i).filter(i => i > 60 && !L[i].air && !L[i].bad && pitch(L[i]) > 15), q = T.pct(up.map(i => f[i].fore), .02); say(up.length > 40 && q >= WALK.up, `登りの ${n}：むねが うしろへ 反らない（前へ ${WALK.up}° いじょう）`, `前へ ${f0(q)}°（${up.length}コマ）`); }
    { const L = X.drop, a = L.findIndex(p => p.air), b = L.findIndex((p, i) => i > a && !p.air), m = L.slice(Math.round(a + (b - a) * .4), Math.round(a + (b - a) * .85)), f = m.map(T.feat), g = WALK.fall, bk = T.med(f.map(q => q.back)), kn = T.med(f.flatMap(q => q.knee)), sk = T.med(m.map(pitch)); say(b - a > 60 && bk <= g.back && kn <= g.knee && sk <= g.ski, `長い 落ちこみ：体を おこし（${g.back}° まで）、ひざを ゆるめ（${g.knee}° まで）、板を 落ちる 向きへ（${g.ski}° から）`, `背中 ${f0(bk)}°・ひざ ${f0(kn)}°・板 ${f0(sk)}°（空中 ${b - a}コマ）`); }
    { const m = Math.max(...X.down.slice((2 + 1.7) * 60, (2 + 3.4) * 60).map(p => T.feat(p).back)); say(m <= WALK.rise, `転んだ あと 起き上がる とき、おじぎしない（${WALK.rise}° まで）`, `いちばん 深い 所 ${f0(m)}°`); }
    { const L = X.jump, f = L.map(T.feat), a = L.findIndex((p, i) => i >= 178 && p.air), b = L.findIndex((p, i) => i > a && !p.air), n = Math.max(...f.slice(a, b).map(q => q.back)) - f[a - 1].back; say(b - a > 10 && n <= WALK.nod, `とんでも 背中が おじぎしない（${WALK.nod}° まで）`, `${f0(n)}°（空中 ${b - a}コマ）`); }
    for (const n of ['尾根の下・新雪40cm', '超急2・圧雪']) { const r = R[n], c = []; for (const q of r.rep || []) { const p = r.log.find(x => Math.abs(x.T - q.T) < .009); if (!p || p.bad || q.T - r.rep[0].T < 1.5) continue; const a = T.feat(p), b = T.feat(q), foot = x => x.an[0].map((v, j) => (v + x.an[1][j]) / 2); c.push([Math.abs(a.leg - b.leg), Math.abs(a.back - b.back), T.len(T.sub(T.sub(p.hip, foot(p)), T.sub(q.hip, foot(q)))) * 100]); }
      const d = [[0, .95], [1, .95], [2, .5], [2, .95]].map(([k, q]) => T.pct(c.map(x => x[k]), q)); say(c.length > 100 && d[0] <= SAME.leg && d[1] <= SAME.back && d[2] <= SAME.hip && d[3] <= SAME.far, `${n}：リプレイも 同じ 形（脚 ${SAME.leg}°・背中 ${SAME.back}°・腰 まん中 ${SAME.hip}cm・95% ${SAME.far}cm まで）`, `${f1(d[0])}°・${f1(d[1])}°・${f1(d[2])}cm・${f1(d[3])}cm（${c.length}コマ）`); }
    say(!W.errs.length, 'ページの エラー', W.errs.length ? W.errs[0].slice(0, 120) : 'なし');
  } finally { await W.stop(); }
  console.log(bad ? `\n通らなかった ${bad}` : '\nぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('実行に失敗:', e.stack.slice(0, 600)); process.exit(2); });
