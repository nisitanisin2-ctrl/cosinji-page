#!/usr/bin/env node
// 東鉢ガイド（tohachi/）の スキーの フォームを、見た目の 感想では なく 数で たしかめる（v811〜：スキーの 体と つりあいを ゼロから 作りなおしたので、目標も 作りなおした）。
//   node tests/tohachi-form.js      … 約45秒
// でこぼこの ない まっすぐな 坂を、人の 指の ように 左右に 押しかえて すべり、動いて いる 体の 角度・手・頭を 1コマ（1/60秒）ずつ 測る（道具は tohachi-body.js）。本当の 山の 急な 所は tohachi-steep.js。
// フォームを かえる ときは、先に ここの 目標を 決めてから map3d.js の 表（WAY0 と ARMS の way）を 直す。
//
// なぜ「動き」で 見るか
//   v797〜v810 の 目標は、見本の 写真の「止まった 形」を なぞる もので、形は 合って いた。でも 続けて すべると、体が 0.2秒で 反対へ ひっくり返り、片がわでは のびきった 1本の 棒、反対がわでは 板の 横に 折りたたまれて 見えた。
//   同じ 坂・同じ 指で v810 を 測ると：たおれの 速さ 毎秒 170〜510°・頭の 回る 速さ 毎秒 130〜200°・むねが 谷から 28〜54° はなれる・手の 速さ 秒速 0.8〜1.9m・手が 肩より 前に 出ない（下の「どこでも」の 数の もと）
//   圧雪の 基本は、前から とった すべりの 動画（ふつうの 斜面の 小回り・片がわ 約1秒・時速 約30km）を 1コマずつ 測って、その 動きを 目標に した（下の VIDEO。止まった 形では なく、ターンの はじめから おわりまでの 移りかわり）
// 角度の 決まり
//   脚・上体＝足首 → 腰、腰 → 肩の 線が 横へ たおれた 角度（まっすぐ 上から。ターンの 深い 所）／前＝上体が 前へ たおれた 角度（まっすぐ 上から）／ひざ＝180°で まっすぐ。外＝ターンの 外の 脚、切りかえ＝体が まん中に ある とき
//   むね＝むねが 坂の いちばん 下る 向きから それた 角度／手＝肩から 見て むねの [外へ・上へ・前へ] cm／足の幅＝左右の 板の 間 cm
'use strict';
const T = require('./tohachi-body.js');

// ── 0. 圧雪の 基本の お手本（動画から 測った 数）。前（谷がわ）から 見た 形を、ターンの 割合 0・0.1・…・1.0（0 と 1＝板を ふみかえる ところ）で。[許す ちがいの 平均, 動画の 数]
//   高さは 低い ほうの 足もとから、手は 肩から 見て。たおれは ターンの 内がわが ＋。脚が 先に たおれ、上体は おくれて 少しだけ。まん中を すぎたら 脚を ちぢめて 腰を 低く。外の 手は 横へ ひらいて から 腰の 横へ おり、内の 手は 低い 所から 横へ 上がる（両手が 2ターンで 1つの 輪を ゆっくり えがく）
const VIDEO = { ride: { slope: 20, T: 1.4, v: 9, sec: 8, keep: 1 }, rows: {
  '脚の たおれ °': [5, [13, 25, 44, 53, 57, 57, 51, 43, 32, 18, 4]], '上体の たおれ °': [5, [-7, -6, 5, 18, 26, 27, 24, 22, 18, 10, 5]],
  '腰の 高さ cm': [5, [70, 68, 63, 57, 50, 46, 47, 52, 61, 70, 74]], '頭の 高さ cm': [9, [123, 120, 115, 105, 94, 87, 86, 93, 108, 123, 130]], '足の 間 cm': [5, [22, 23, 31, 34, 41, 46, 47, 43, 34, 30, 27]],
  '外の 手（外へ）cm': [5, [46, 45, 42, 39, 33, 22, 15, 13, 9, 5, 4]], '外の 手（上へ）cm': [6, [-17, -15, -13, -13, -18, -23, -29, -37, -44, -46, -45]], '内の 手（外へ）cm': [5, [5, 5, 6, 8, 10, 12, 16, 21, 29, 38, 45]], '内の 手（上へ）cm': [6, [-40, -42, -46, -48, -49, -49, -48, -45, -37, -25, -17]] } };
function likeVideo(L) {
  const r = L.filter(p => p.t >= 2.5), z = r.map((p, i) => i).filter(i => i && r[i - 1].lean * r[i].lean <= 0 && r[i].lean !== r[i - 1].lean), A = (x, y) => T.D * Math.atan2(x, y), acc = Object.keys(VIDEO.rows).map(() => Array(11).fill(0)); let n = 0;
  const row = (p, s) => { const o = s > 0 ? 1 : 0, m = (a, b, j) => (a[j] + b[j]) / 2, am = [0, 1].map(j => m(p.an[0], p.an[1], j)), sm = [0, 1].map(j => m(p.sh[0], p.sh[1], j)), g = Math.min(...[0, 1].map(k => p.sk[k][1] - p.on[k])), h = k => [p.ha[k][0] - p.sh[k][0], p.ha[k][1] - p.sh[k][1]], c = 100;   // 世界の x＝坂の 横（左が ＋）・y＝上
    return [s * A(p.hip[0] - am[0], p.hip[1] - am[1]), s * A(sm[0] - p.hip[0], sm[1] - p.hip[1]), c * (p.hip[1] - g), c * (p.hd[1] - g), c * Math.hypot(p.an[0][0] - p.an[1][0], p.an[0][1] - p.an[1][1]), -s * c * h(o)[0], c * h(o)[1], s * c * h(1 - o)[0], c * h(1 - o)[1]]; };
  for (let q = 1; q < z.length; q++) { const a = z[q - 1], b = z[q]; if (b - a < 30) continue; n++; const s = Math.sign(r[(a + b) >> 1].lean); for (let k = 0; k < 11; k++) { const x = a + (b - a) * k / 10, i = Math.min(r.length - 2, Math.floor(x)), u = row(r[i], s), w = row(r[i + 1], s); u.forEach((y, j) => acc[j][k] += y + (w[j] - y) * (x - i)); } }
  return Object.entries(VIDEO.rows).map(([name, [tol, v]], j) => { const got = acc[j].map(x => x / n); return { name, tol, got, d: got.reduce((s, x, k) => s + Math.abs(x - v[k]), 0) / 11 }; });
}

// ── 1. 場所ごとの すべり方（基本）。場所で わざを かえる：
//   圧雪＝外の 脚を のばして 板に のり、脚を 深く・上体は その 半分だけ 内へ たおし、切りかえは 低く かがんで 通る。急な 圧雪＝むねは 谷を 向いた まま 静かで、その 下で 脚と 板だけが 左右に ふれる。
//   新雪＝両足を そろえ、切りかえで のびて 浮き、ターンで まげて 沈む（圧雪と 逆）。急な 新雪＝その 2つの あいだ
const PLACE = {
  圧雪:     { ride: { slope: 20, T: 1.2, v: 13, sec: 7 }, snow: 0,  goal: { 脚: 58, 上体: 27, 前: 37, 外ひざ: 144, 内ひざ: 78,  切りかえ: 103, 足の幅: 42 } },
  急な圧雪: { ride: { slope: 40, T: 1.0, v: 11, sec: 7 }, snow: 0,  goal: { 脚: 35, 上体: 12, 前: 46, 外ひざ: 142, 内ひざ: 107, 切りかえ: 124, 足の幅: 27 } },
  新雪:     { ride: { slope: 28, T: 1.2, v: 10, sec: 7 }, snow: 40, goal: { 脚: 27, 上体: 8,  前: 32, 外ひざ: 127, 内ひざ: 93,  切りかえ: 154, 足の幅: 24 } },
  急な新雪: { ride: { slope: 40, T: 1.1, v: 9, sec: 7 },  snow: 40, goal: { 脚: 30, 上体: 10, 前: 42, 外ひざ: 124, 内ひざ: 92,  切りかえ: 135, 足の幅: 24 } },
};
const KEY = { 脚: ['leg', 4], 上体: ['trunk', 4], 前: ['fore', 5], 外ひざ: ['out', 6], 内ひざ: ['inn', 7], 切りかえ: ['flatK', 7], 足の幅: ['wide', 4] };   // [まとめの 名前, 許す ちがい]

// ── 2. どの 場所・どの 滑り方でも まもる こと（[名前, まとめの 名前, 下, 上, 単位, 圧雪だけの 下・上]）。いちばん わるい 組みあわせで 見る
//   圧雪の 小回りは お手本の 動画の とおり すばやく・深く・手も 大きな 輪を えがくので、そこだけ 広い（動画：脚は 57° まで たおれ、0.46秒で 反対の 深さへ。手は 秒速 約1m）
const ALWAYS = [
  ['体が たおれる 速さ（99%）', 'rate', 0, 168, '°/秒', [0, 305]], ['反対がわへ 切りかえる 時間（たおれの 7割 → 7割）', 'turn', .42, 99, '秒', [.36, 99]], ['脚の たおれ（倒しすぎない）', 'leg', 20, 50, '°', [20, 63]],
  ['背中が まっすぐ 上から（95%。60°より ねると おじぎ）', 'back', 15, 55, '°'], ['むねが 谷から（95%）', 'chest', 0, 25, '°'], ['むねの 回る 速さ（95%）', 'chestR', 0, 75, '°/秒'], ['頭の 回る 速さ（95%）', 'headR', 0, 65, '°/秒'], ['顔が 進む 向きから（95%）', 'look', 0, 20, '°', [0, 26]], ['頭の 横の かたむき（95%）', 'tilt', 0, 10, '°'],
  ['両手は 肩より 前（いちばん うしろの とき）', 'handF', 18, 99, 'cm', [6, 99]], ['手の 速さ（むねから 見て 95%）', 'handV', 0, .7, 'm/秒', [0, 1.3]], ['ストックの 回る 速さ（平均）', 'poleR', 0, 82, '°/秒', [0, 112]], ['ストックが 脚に 当たらない（骨から）', 'near', 7, 99, 'cm'],
  ['ひざ まげすぎない', 'kneeLo', 75, 180, '°', [66, 180]], ['ひざ のびきらない', 'kneeHi', 0, 170, '°'], ['すねは ブーツの 中（うしろへ たおれない）', 'shinLo', -4, 99, '°'], ['すねは ブーツの 中（前へ）', 'shinHi', 0, 40, '°'], ['骨が はなれない', 'gap', 0, .1, 'cm'],
];

// ── 3. 滑り方の ちがい（圧雪で 基本と くらべて）
const MIRROR = { 圧雪: 2, 急な新雪: 4 };               // 左から はじめた すべりと 右から はじめた すべりを うら返して 重ねた ちがい（95%。cm）
// ── 4. でこぼこ（高さ 8cm・7m ごとの こぶを 時速 47km で）：頭の ゆれは 足もとの これだけまで。つまみ「起伏吸収」0% では 足と いっしょに ゆれる
const BUMP = { ride: { slope: 15, T: 0, v: 13, sec: 5, bump: .08, wave: 7, keep: 1 }, calm: .7, stiff: .9 };
// ── 5. ジャンプ（曲がりながらも）：とぶ・おりる 瞬間に 体が 1コマで はねない（速さの かわりの 大きさ cm。v810 の 新雪は 21〜27）、着地は ひざで うけて もどる
const JUMP = { hop: 9, low: [80, 115], lowT: 66, back: .8, air: 50 };

const side = (lo, hi) => [lo !== 0, hi < 90 || lo === 0], band = (lo, hi, u) => { const [a, b] = side(lo, hi); return a && b ? `${lo}〜${hi}${u}` : a ? `${lo}${u} から` : `${hi}${u} まで`; };   // どちらの 線を 見るか、見出しの「〇〇 まで・から」
const f0 = x => x.toFixed(0), f1 = x => Array.isArray(x) ? x.map(f1).join(' ') : Math.abs(x) < 10 ? x.toFixed(1) : x.toFixed(0);
(async () => {
  const W = await T.start(); let bad = 0; const say = (ok, name, got) => { if (!ok) bad++; console.log(`  ${ok ? '✓' : '✗'} ${name}：${got}`); }, S = ['基本', '技術選', 'レース'], R = {};
  const places = async names => { const g = await W.open({ snow: PLACE[names[0]].snow, plane: true }); for (const st of [0, 1, 2]) { await g.pick({ style: st }); for (const p of names) R[p + '・' + S[st]] = T.sum((await g.ride(PLACE[p].ride)).log); } return g; };
  const jump = async (g, ride) => { const L = (await g.ride(ride)).log, f = L.map(T.feat), a = L.findIndex((p, i) => i >= ride.jump * 60 - 2 && p.air), b = L.findIndex((p, i) => i > a && !p.air), hop = i => Math.max(...[-2, -1, 0, 1, 2].map(k => Math.abs(L[i + k + 1].hip[1] - 2 * L[i + k].hip[1] + L[i + k - 1].hip[1]) * 100)), kn = q => (q.knee[0] + q.knee[1]) / 2;
    const up = f.slice(b).findIndex((q, i) => i > 6 && kn(q) >= Math.min(kn(f[a - 6]), 130) - 8); return { n: b - a, take: hop(a), land: hop(b), low: Math.min(...f.slice(b, b + 45).map(kn)), back: up < 0 ? 9 : up / 60, air: Math.max(...f.slice(a, b).map(q => q.back)) }; };
  // 左から はじめた すべりを うら返して、右から はじめた すべりと 重ねる（足もとから 見た 腰・頭・手・ひざ）
  const mirror = async (g, ride) => { const A = (await g.ride({ ...ride, side: 1 })).log, B = (await g.ride({ ...ride, side: -1 })).log, o = (p, q) => [q[0] - p.x, q[1] - p.gnd, q[2] - p.z], m = q => [-q[0], q[1], q[2]];
    return T.pct(A.slice(60).flatMap((p, i) => { const q = B[i + 60]; return [...['hip', 'hd'].map(k => T.len(T.sub(o(p, p[k]), m(o(q, q[k]))))), ...['ha', 'kn'].flatMap(k => [0, 1].map(j => T.len(T.sub(o(p, p[k][j]), m(o(q, q[k][1 - j]))))))]; }), .95) * 100; };
  try {
    const groomed = (async () => { const g = await places(['圧雪', '急な圧雪']); await g.pick({ style: 3 }); R.bog = T.sum((await g.ride({ slope: 12, T: 1.6, v: 6, sec: 6 })).log); await g.pick({ style: 0 }); R.vid = likeVideo((await g.ride(VIDEO.ride)).log); R.lr0 = await mirror(g, { ...PLACE.圧雪.ride, sec: 5 }); R.j0 = [await jump(g, { slope: 20, T: 0, v: 13, sec: 4.5, jump: 2.4 }), await jump(g, { slope: 20, T: 1.2, v: 13, sec: 4.5, jump: 2.6 })]; await g.close(); })();
    const powder = (async () => { const g = await places(['新雪', '急な新雪']); await g.pick({ style: 0 }); R.lr1 = await mirror(g, { ...PLACE.急な新雪.ride, sec: 5 }); R.j1 = [await jump(g, { slope: 28, T: 0, v: 10, sec: 4.5, jump: 2.4 }), await jump(g, { slope: 28, T: 1.2, v: 10, sec: 4.5, jump: 2.6 })]; await g.close(); })();
    // つまみ：基本の 圧雪で 1本ずつ 動かし、名前の とおりの 所だけが 動く こと。さいごに「もどす」と 元の 数
    const G = { ...PLACE.圧雪.ride, sec: 4.4 }, SL = [['deep', 10], ['deep', -10], ['n', 34], ['pitch', 10], ['lean', 70], ['f', 60], ['kneeO', 8], ['kneeI', -8], ['face', 0], ['u', 50], ['handW', 10], ['handY', 10], ['handF', 10], ['gaze', 30], ['pole', 0]], M = {};
    const half = async (list, more) => { const g = await W.open({ plane: true }); for (const [k, v] of list) { await g.pick({ style: 0, sliders: { [k]: v } }); M[k + v] = T.sum((await g.ride(k === 'pole' ? PLACE.急な圧雪.ride : G)).log); await g.pick({ style: 0, sliders: null }); } await more(g); await g.close(); };
    const A = half(SL.slice(0, 8), async g => { M.元 = T.sum((await g.ride(G)).log); R.sample = await g.sample([[0, 250], [1, 250], [2, 250], [3, 250], [0, 750]]); }), B = half(SL.slice(8), async g => { M.もどす = T.sum((await g.ride(G)).log); R.str = T.sum((await g.ride({ slope: 12, T: 0, v: 14, sec: 3.5, keep: 1 })).log); R.slow = T.sum((await g.ride({ slope: 8, T: 1.8, v: 5, sec: 5, keep: 1 })).log); R.bump = T.sum((await g.ride(BUMP.ride)).log); await g.pick({ style: 0, sliders: { absorb: 0 } }); R.stiff = T.sum((await g.ride(BUMP.ride)).log); });
    await Promise.all([groomed, powder, A, B]);

    console.log('── 圧雪の 基本は、お手本の 動画と 同じ 動き（ターンの 割合 0〜1 の 11か所）──');
    for (const { name, tol, got, d } of R.vid) say(d <= tol, `${name.padEnd(11, '　')} ちがいの 平均 ${tol} まで`, `${f1(d)}（${got.map(f0).join(' ')}／動画 ${VIDEO.rows[name][1].join(' ')}）`);
    console.log('\n── 場所ごとの すべり方（基本。測った 数／目標）──'); console.log('　　　　　' + Object.keys(KEY).map(k => k.padEnd(6, '　')).join(''));
    for (const p of Object.keys(PLACE)) { const r = R[p + '・基本'], g = PLACE[p].goal; console.log('  ' + p.padEnd(5, '　') + Object.keys(KEY).map(k => { const x = r[KEY[k][0]], ok = Math.abs(x - g[k]) <= KEY[k][1]; if (!ok) bad++; return `${f0(x)}／${g[k]}${ok ? '' : '✗'}`.padEnd(11); }).join('') + `時速${f0(r.v)}km`); }
    const q = p => R[p + '・基本'];
    say(q('圧雪').leg >= q('新雪').leg + 10 && q('圧雪').wide >= q('新雪').wide + 7, '圧雪は 新雪より 深く たおれ、足を ひらく（10°・7cm いじょう）', `${f0(q('圧雪').leg)}° と ${f0(q('新雪').leg)}°・${f0(q('圧雪').wide)}cm と ${f0(q('新雪').wide)}cm`);
    say(q('圧雪').out >= q('圧雪').flatK + 12 && q('新雪').flatK >= q('新雪').out + 15, '圧雪は ターンで 外の 脚が のび、新雪は 切りかえで のびて ターンで まげる（ひざの 使い方が 逆）', `圧雪 ターン ${f0(q('圧雪').out)}°・切りかえ ${f0(q('圧雪').flatK)}°、新雪 ターン ${f0(q('新雪').out)}°・切りかえ ${f0(q('新雪').flatK)}°`);
    say(['急な圧雪', '急な新雪'].every(p => q(p).chest <= 9 && q(p).skiv >= q(p).chest + 5 && q(p).trunk <= .42 * q(p).leg), '急な 坂は むねが 谷を 向いた まま（9° まで）、その 下で 板と 脚だけが 左右に ふれる', ['急な圧雪', '急な新雪'].map(p => `${p} むね ${f0(q(p).chest)}°・板 ${f0(q(p).skiv)}°・上体の たおれは 脚の ${f0(q(p).trunk / q(p).leg * 100)}%`).join('、'));
    { const s = R.sample, d = Object.keys(PLACE).map((p, i) => [s[i].leg - q(p).leg, s[i].knee[1] - q(p).out]); say(d.every(([a, b]) => a > -4 && a < 10 && Math.abs(b) <= 10) && Math.abs(s[0].leg + s[4].leg) < 1 && Math.abs(s[0].knee[1] - s[4].knee[0]) < 1, '「すべりの設定」の 見本も 場所ごとに 同じ 形（いちばん 深い 所。左右も 同じ）', s.slice(0, 4).map((x, i) => `${Object.keys(PLACE)[i]} ${f0(x.leg)}°・ひざ ${f0(x.knee[1])}°`).join('、')); }

    console.log('\n── どの 場所・どの 滑り方でも（4つの 場所 × 3つの 滑り方。いちばん わるい 所）──');
    const all = Object.keys(PLACE).flatMap(p => S.map(s => p + '・' + s));
    for (const [name, k, lo0, hi0, u, gr] of ALWAYS) for (const [part, lo, hi] of gr ? [['圧雪', ...gr], ['ほか', lo0, hi0]] : [['', lo0, hi0]]) { const v = all.filter(n => !part || /^圧雪/.test(n) === (part === '圧雪')).map(n => [R[n][k], n]), [a, b] = side(lo, hi), over = x => Math.max(b ? (x - hi) / hi : -9, a ? (lo - x) / Math.abs(lo) : -9), w = v.reduce((p, q) => over(q[0]) > over(p[0]) ? q : p); say(v.every(([x]) => x >= lo && x <= hi), `${name}${part ? '・' + part : ''} ${band(lo, hi, u)}`, `${f1(w[0])}${u}（${w[1]}。${part || 'ぜんぶ'}で ${f1(Math.min(...v.map(x => x[0])))}〜${f1(Math.max(...v.map(x => x[0])))}）`); }
    say(all.every(n => R[n].trunk <= .55 * R[n].leg), '上体は 脚の たおれの 55% まで（体が 1本の 棒に ならない）', `いちばん 大きい 所 ${f0(Math.max(...all.map(n => R[n].trunk / R[n].leg * 100)))}%`);
    say(all.every(n => R[n].onLo > -1 && R[n].onHi < (/新雪/.test(n) ? 42 : 9)), '板は 雪から はなれない（圧雪は 9cm まで、新雪は 雪の 深さまで）', all.filter((n, i) => i % 3 === 0).map(n => `${n} ${f1(R[n].onLo)}〜${f0(R[n].onHi)}cm`).join('、'));
    say(R.lr0 <= MIRROR.圧雪 && R.lr1 <= MIRROR.急な新雪, `左の ターンと 右の ターンは うら返しで 同じ（圧雪 ${MIRROR.圧雪}cm・新雪 ${MIRROR.急な新雪}cm まで）`, `${f1(R.lr0)}cm・${f1(R.lr1)}cm`);

    console.log('\n── 滑り方の ちがい ──');
    { const a = q('圧雪'), t = R['圧雪・技術選'], r = R['圧雪・レース'], b = R.bog; say(t.fore <= a.fore - 6 && t.flatK >= a.flatK + 5 && t.handO[0] >= a.handO[0] + 6, '技術選：基本より 上体を 起こし（6°）、切りかえで のび（ひざ 5°）、外の 手を ひろく たもつ（6cm）', `上体 ${f0(t.fore)}° と ${f0(a.fore)}°・切りかえの ひざ ${f0(t.flatK)}° と ${f0(a.flatK)}°・手 ${f0(t.handO[0])}cm と ${f0(a.handO[0])}cm`);
      say(r.fore >= a.fore + 4 && r.flatK <= a.flatK - 5 && r.handO[2] >= a.handO[2] + 8 && r.handV <= .75 * a.handV, 'レース：基本より 前へ 低く（4°）、切りかえも かがんだ まま（ひざ 5°）、両手は 前で（8cm）あまり 動かさない（速さ 75% まで）', `上体 ${f0(r.fore)}° と ${f0(a.fore)}°・切りかえの ひざ ${f0(r.flatK)}° と ${f0(a.flatK)}°・手 ${f0(r.handO[2])}cm と ${f0(a.handO[2])}cm・手の 速さ ${f1(r.handV)} と ${f1(a.handV)}m/秒`);
      const v = T.med(b.ok.map(i => b.f[i].vee)), tip = Math.min(...b.ok.map(i => { const p = b.log[i], n = [0, 1].map(k => p.sk[k].map((x, j) => x + p.Z[k][j] * .8)); return T.len(T.sub(n[0], n[1])) * 100; })); say(v >= 14 && v <= 60 && tip >= 6 && b.wide >= 38 && b.v < 25, 'ボーゲン：板は ハの字（14°いじょう）、足は ひろく、先は 重ならない（6cm いじょう）、ゆっくり', `${f0(v)}°・${f0(b.wide)}cm・先 ${f0(tip)}cm・時速 ${f0(b.v)}km`); }

    console.log('\n── まっすぐ・ゆっくり・でこぼこ・ジャンプ ──');
    { const s = R.str, h = T.med(s.ok.map(i => Math.abs(s.f[i].knee[0] - s.f[i].knee[1]))); say(s.wide >= 21 && s.wide <= 27 && s.fore >= 20 && s.fore <= 36 && h < 1 && s.out >= 132 && s.out <= 152, 'まっすぐ 時速 50km：足は せまく（21〜27cm）、ひざは 左右 同じで 軽く まげる（132〜152°）、上体は 20〜36° 前へ', `${f0(s.wide)}cm・${f0(s.out)}°（左右の ちがい ${f1(h)}°）・${f0(s.fore)}°`); }
    say(R.slow.wide <= 28 && R.slow.leg <= 25, 'ゆっくりの ターンは 足を ひらかず（28cm まで）、浅く たおれる（25° まで）', `${f0(R.slow.wide)}cm・${f0(R.slow.leg)}°（時速 ${f0(R.slow.v)}km）`);
    say(R.bump.aHead <= BUMP.calm * R.bump.aFoot && R.stiff.aHead >= BUMP.stiff * R.stiff.aFoot, `でこぼこは 脚で うけて、頭の ゆれは 足もとの ${BUMP.calm * 100}% まで（つまみ「起伏吸収」0% では 足と いっしょに ゆれる）`, `足 ${f0(R.bump.aFoot)} → 頭 ${f0(R.bump.aHead)}m/秒²、0% では 頭 ${f0(R.stiff.aHead)}`);
    [['圧雪 まっすぐ', R.j0[0]], ['圧雪 曲がりながら', R.j0[1]], ['新雪 まっすぐ', R.j1[0]], ['新雪 曲がりながら', R.j1[1]]].forEach(([n, j], i) => say(j.n > 15 && j.take <= JUMP.hop && j.land <= JUMP.hop && j.low >= (i % 2 ? JUMP.lowT : JUMP.low[0]) && j.low <= JUMP.low[1] && (i % 2 || j.back <= JUMP.back) && j.air <= JUMP.air, `ジャンプ・${n}：体が 1コマで はねない（${JUMP.hop}cm まで）、着地は ひざ ${i % 2 ? JUMP.lowT : JUMP.low[0]}〜${JUMP.low[1]}° で うけて${i % 2 ? '' : ` ${JUMP.back}秒までに もどる`}`, `とぶ ${f1(j.take)}・おりる ${f1(j.land)}cm・ひざ ${f0(j.low)}°${i % 2 ? '' : `・${j.back.toFixed(2)}秒`}・空中の 背中 ${f0(j.air)}°`));

    console.log('\n── つまみ（基本・圧雪。1本ずつ 動かして、元との ちがい）──');
    { const o = M.元, d = (n, k, j) => j == null ? M[n][k] - o[k] : M[n][k][j] - o[k][j]; const L = [
      ['体の沈み込み を 深く', d('deep10', 'flatK') <= -8 && d('deep10', 'hipMid') <= -2, `切りかえの ひざ ${f0(d('deep10', 'flatK'))}°・腰 ${f1(d('deep10', 'hipMid'))}cm`], ['体の沈み込み を 軽く', d('deep-10', 'flatK') >= 5 && d('deep-10', 'fore') <= -2.5, `切りかえの ひざ ＋${f0(d('deep-10', 'flatK'))}°・上体 ${f1(d('deep-10', 'fore'))}°`],
      ['足の幅 34cm', Math.abs(M.n34.wideF - 34) < 1.5, `切りかえの 足 ${f0(o.wideF)} → ${f0(M.n34.wideF)}cm`], ['前傾 ＋10°', d('pitch10', 'fore') >= 6, `上体 ＋${f1(d('pitch10', 'fore'))}°`], ['たおしこみ 70%', M.lean70.leg <= .78 * o.leg, `脚 ${f0(o.leg)} → ${f0(M.lean70.leg)}°`], ['足の開き 60cm', d('f60', 'wide') >= 4, `ターンの 足 ${f0(o.wide)} → ${f0(M.f60.wide)}cm`],
      ['谷足のひざ開き ＋8', d('kneeO8', 'kneeO') >= 4 && Math.abs(d('kneeO8', 'kneeI')) <= 1, `谷足 ＋${f1(d('kneeO8', 'kneeO'))}・山足 ${f1(d('kneeO8', 'kneeI'))}cm`], ['山足のひざ開き −8', d('kneeI-8', 'kneeI') <= -4 && Math.abs(d('kneeI-8', 'kneeO')) <= 1, `山足 ${f1(d('kneeI-8', 'kneeI'))}・谷足 ${f1(d('kneeI-8', 'kneeO'))}cm`],
      ['むねを谷へ 0%', d('face0', 'chest') >= 3, `むねと 谷 ${f0(o.chest)} → ${f0(M.face0.chest)}°`], ['二の腕の開き 50°', d('u50', 'elbow', 0) >= 2.5 && d('u50', 'elbow', 1) >= 5 && d('u50', 'handO', 0) >= 3, `ひじが 外へ 外の 腕 ＋${f1(d('u50', 'elbow', 0))}・中の 腕 ＋${f1(d('u50', 'elbow', 1))}cm、手 ＋${f1(d('u50', 'handO', 0))}cm`],
      ['手の開き ＋10', d('handW10', 'handI', 0) >= 7, `手が 外へ ＋${f1(d('handW10', 'handI', 0))}cm`], ['手の高さ ＋10', d('handY10', 'handO', 1) >= 7, `手が 上へ ＋${f1(d('handY10', 'handO', 1))}cm`], ['手の前後 ＋10', d('handF10', 'handO', 2) >= 7, `手が 前へ ＋${f1(d('handF10', 'handO', 2))}cm`],
      ['ストックをつく 0%（急な 圧雪で。ふつうの 圧雪の 基本は お手本と 同じで つかない）', M.pole0.poleR <= R['急な圧雪・基本'].poleR - 12, `ストックの 動き ${f0(R['急な圧雪・基本'].poleR)} → ${f0(M.pole0.poleR)}°/秒`], ['視線先行 30°', d('gaze30', 'look') >= 7, `顔が ターンの 先へ ＋${f0(d('gaze30', 'look'))}°`] ];
      for (const [n, ok, got] of L) say(ok, n, got); const e = Math.max(...Object.keys(KEY).map(k => Math.abs(M.もどす[KEY[k][0]] - o[KEY[k][0]]))); say(e <= 2, '「基本にもどす」で 元の 形に もどる（2 まで）', f1(e)); }
    say(!W.errs.length, 'ページの エラー', W.errs.length ? W.errs[0].slice(0, 120) : 'なし');
  } finally { await W.stop(); }
  console.log(bad ? `\n通らなかった ${bad}` : '\nぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('実行に失敗:', e.stack.slice(0, 600)); process.exit(2); });
