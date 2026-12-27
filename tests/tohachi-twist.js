#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：スノーボードの「上体のひねり」（v841〜）。体重を つぎの エッジへ うつす ときに、肩が 板より 先に つぎの ターンの 方へ 回り、腰が 半分 ついて いき、板が 回って くると ほどける。
//   node tests/tohachi-twist.js      … 約40秒
//   node tests/tohachi-twist.js --v  … 測った 値も 出す
// 同じ 坂を 同じ 押し方で、つまみ 0%・100%・200% で すべって くらべる。ひねり＝「むねの 向き」が 0% の ときから 体の 軸の まわりに 何度 回ったか（＋＝向き h が ふえる 方）。
'use strict';
const B = require('./tohachi-body');
let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 0) => x.toFixed(n), S = JSON.stringify, LS = { povGear: 1, deck11_1: 0 };

// ── ページの 中で うごく ところ：1コマごとに [x, z, 向き, 速さ, 空中, 押し, 腰（上・前）, むね（上・前）, 頭（前）, すね 2本, 板（上・前）] ──
async function kit() {
  if (window.__tw) return; const raf = window.requestAnimationFrame.bind(window), F = __fr.FR, M = __m3d, G = __fr, X0 = -880, Z0 = 2760; let T = 5e6, sd = 5; performance.now = () => T; Date.now = () => 1.79e12 + T; window.requestAnimationFrame = () => 0; await new Promise(r => raf(() => raf(r)));
  const R = M.rig(), Q = R.B, ax = (q, i) => { const e = q.matrixWorld.elements, v = [e[i * 4], e[i * 4 + 1], e[i * 4 + 2]], l = Math.hypot(...v) || 1; return v.map(x => x / l); }, step = () => { T += 1000 / 60; M.step(1 / 60, 1); };
  let top = Q.pelvis; while (top.parent) top = top.parent; const read = () => { top.updateMatrixWorld(true); const m = R.gear()[0]; return [F.x - X0, F.z - Z0, F.h, F.v, F.air ? 1 : 0, F.sx, ...ax(Q.pelvis, 1), ...ax(Q.pelvis, 2), ...ax(Q.sp[2], 1), ...ax(Q.sp[2], 2), ...ax(Q.headG, 2), ...ax(Q.shin[0], 1), ...ax(Q.shin[1], 1), ...ax(m, 1), ...ax(m, 2)]; };
  window.__tw = o => { const tn = Math.tan(o.slope * Math.PI / 180); Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; }; sd = 5; window.__pl = (x, z) => 1500 - tn * (z - Z0);
    for (let i = 0; i < 160; i++) { G.tp(X0, Z0, 0); F.crash = null; F.hold = false; F.v = o.v; F.sx = F.sy = 0; F.sw = 0; __fr.TRK.on = 0; for (const k in F.prs) if (typeof F.prs[k] === 'number') F.prs[k] = 0; step(); }
    if (o.rec) { const C = __rp.REC; C.n = 0; C.t = 0; C.acc = 0; C.cut = true; } const log = [], N = Math.round((o.T || 1) * 60); let sx = 0;   // 押し：T 秒ごとに 左右を 入れかえる（はじめの 1回は 半分）
    for (let i = 0; i < Math.round(o.sec * 60); i++) { const sg = (Math.floor((i + N / 2) / N) % 2 ? -1 : 1) * (o.m || 1); sx = o.T ? sx + (sg * .95 - sx) * (1 - Math.exp(-22 / 60)) : 0; F.sx = sx; F.sy = 0; if (o.jump && i === Math.round(o.jump * 60)) G.jump(1); F.crash = null; step(); log.push(read()); }
    const out = { log, N }; if (o.rec) { const C = __rp.fromRec(); out.rep = []; if (C && __rp.open(C) !== false) { __rp.seek(0); __rp.RPL.play = true; for (let i = 0; i < o.sec * 60 && __rp.RPL.T < C.dur - .05; i++) { step(); out.rep.push([__rp.RPL.T + C.t0, ...read()]); } __rp.close(); } }
    window.__pl = null; return out; };
}
// フォームの 見本を 止めて、時（0〜1000。0＝ヒールへ・500＝トゥへ の 切りかえ）と つまみ v の ときの [むねの 上, むねの 前]
async function sample([v, t]) {
  const $ = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)), Q = __m3d.rig().B; if (!$('#studio').open) { $('#frExit')?.click(); __m3d.freeze(false); $('#mmStudio').click(); await wait(200); $('#stTabs [data-t="form"]').click(); await wait(100); }
  const r = [...document.querySelectorAll('#fmMain .brow')].find(r => r.firstElementChild.textContent.trim() === '上体のひねり').querySelector('input'), i = $('#stTime'); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); i.value = t; i.oninput(); await wait(500);
  let top = Q.pelvis; while (top.parent) top = top.parent; top.updateMatrixWorld(true); return [1, 2].map(k => { const e = Q.sp[2].matrixWorld.elements, a = [e[k * 4], e[k * 4 + 1], e[k * 4 + 2]], l = Math.hypot(...a); return a.map(x => x / l); });
}
// フォームの 画面の つまみ
async function slider(v) {
  const $ = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)); if (!$('#studio').open) { $('#mmStudio').click(); await wait(200); } $('#stTabs [data-t="form"]').click(); await wait(120);
  const L = [...document.querySelectorAll('#fmMain .brow')], r = L.find(r => r.firstElementChild.textContent.trim() === '上体のひねり'); if (!r) return { names: L.map(r => r.firstElementChild.textContent.trim()) };
  const e = r.querySelector('input'); if (v != null) { e.value = v; for (const k of ['input', 'change']) e.dispatchEvent(new Event(k, { bubbles: true })); } const out = { names: L.map(r => r.firstElementChild.textContent.trim()), lo: +e.min, hi: +e.max, txt: r.querySelector('output').textContent, kept: localStorage.getItem('tohachi_boardPose1') }; $('#stExit').click(); await wait(60); return out;
}

// ── 計算 ──
const D = 57.29578, P = 6, at = (r, i) => r.slice(P + i * 3, P + i * 3 + 3), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], ang = (a, b) => D * Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
const turn = (a, b, u) => { const p = v => v.map((x, i) => x - u[i] * dot(v, u)), x = p(a), y = p(b); return D * Math.atan2(dot(cross(x, y), u), dot(x, y)); };   // a から b へ、軸 u の まわりに 何度
const chest = (a, b) => a.map((r, i) => turn(at(r, 3), at(b[i], 3), at(r, 2))), hip = (a, b) => a.map((r, i) => turn(at(r, 1), at(b[i], 1), at(r, 0))), spine = L => L.map(r => { const u = at(r, 0).map((x, i) => x + at(r, 2)[i]), l = Math.hypot(...u); return turn(at(r, 1), at(r, 3), u.map(x => x / l)); });
// 切りかえ（押しが 左右 入れかわる コマ）ごとに：つぎの ターンの 向き、ひねりの いちばん 大きい 所と 時、板が 回りはじめる 時、つぎの 切りかえの 直前に のこって いる ひねり
function swaps(log, c, N) {
  const out = []; for (let i0 = Math.round(N / 2) + N; i0 + N < log.length; i0 += N) { const seg = [...Array(N)].map((_, k) => i0 + k), w = k => (log[k + 1][2] - log[k - 1][2]) * 30 * D, wEnd = w(i0 + Math.round(N * .6)), sg = Math.sign(wEnd), pk = Math.max(...seg.map(k => c[k] * sg)), iP = seg.find(k => c[k] * sg === pk), first = g => (seg.find(g) - i0) / 60;
    out.push({ sg, pk, tP: (iP - i0) / 60, tT: first(k => c[k] * sg > pk * .4), tB: first(k => w(k) * sg > Math.abs(wEnd) * .4), rest: c[i0 + N - 2] * sg }); } return out;
}

(async () => {
  const T = await B.start(), t0 = Date.now(), V = process.argv.includes('--v'), G = 'ゆるい坂';
  const SC = { ゆるい坂: { slope: 16, v: 11, T: 1.4, sec: 7.6, rec: 1 }, 急な坂: { slope: 32, v: 15, T: 1.2, sec: 6.6 }, 小回り: { slope: 24, v: 12, T: .8, sec: 5.4 }, まっすぐ: { slope: 18, v: 12, sec: 2.5 }, とぶ: { slope: 24, v: 15, T: 1.2, sec: 5, jump: 2.4 } };
  const go = (w, ls = {}, list = Object.keys(SC), m) => async () => { const p = await T.open({ ls: { ...LS, boardPose1: { free: { wring: w } }, ...ls } }), o = {}; await p.page.evaluate(kit); for (const n of list) o[n] = await p.page.evaluate(o => __tw(o), { ...SC[n], m }); await p.close(); return o; };
  const [z, a, b, gz, ga] = await B.many([go(0), go(100), go(200), go(0, { goofy: true }, [G], -1), go(100, { goofy: true }, [G], -1)]);
  const all = Object.keys(SC), dry = ['ゆるい坂', '急な坂', '小回り'], C1 = {}, C2 = {}, H1 = {}, W = {}; for (const n of all) { C1[n] = chest(z[n].log, a[n].log); C2[n] = chest(z[n].log, b[n].log); H1[n] = hip(z[n].log, a[n].log); } for (const n of dry) W[n] = swaps(z[n].log, C1[n], z[n].N);
  const mm = L => [Math.min(...L), Math.max(...L)], big = L => Math.max(...L.map(Math.abs)), show = L => L.map(x => f(x)).join('〜') + '°';
  if (V) for (const n of dry) console.log('   ', n, W[n].map(q => `${q.sg > 0 ? 'ヒール' : 'トゥ'} ${f(q.pk)}°（${f(q.tP, 2)}秒）肩${f(q.tT, 2)} 板${f(q.tB, 2)} のこり${f(q.rest)}°`).join(' / '));

  ok('こわれた 数が ない', all.every(n => [z, a, b].every(L => L[n].log.flat().every(Number.isFinite))));
  { const w = Math.max(...all.flatMap(n => [a, b].flatMap(L => L[n].log.map((r, i) => { const q = z[n].log[i]; return Math.hypot(r[0] - q[0], r[1] - q[1]) + Math.abs(r[2] - q[2]) + Math.abs(r[3] - q[3]); })))), d = Math.max(...all.flatMap(n => [a, b].flatMap(L => L[n].log.flatMap((r, i) => [7, 8].map(k => ang(at(r, k), at(z[n].log[i], k)))))));
    ok('すべる 道・速さ・板の 向きは つまみで かわらない', w < 1e-6 && d < .01, `道 ${w.toFixed(6)}・板 ${f(d, 3)}°`); }
  { const L = dry.flatMap(n => W[n]), he = L.filter(q => q.sg > 0).map(q => q.pk), to = L.filter(q => q.sg < 0).map(q => q.pk);
    ok('切りかえる たびに、肩は つぎの ターンの 方へ ひねる（ヒールへ 16〜26°・トゥへ 11〜19°）', he.length > 3 && to.length > 3 && he.every(x => x > 16 && x < 26) && to.every(x => x > 11 && x < 19), `ヒールへ ${show(mm(he))}・トゥへ ${show(mm(to))}（${L.length}回）`);
    const S2 = dry.flatMap(n => swaps(z[n].log, C2[n], z[n].N)), k = S2.map((q, i) => q.pk / L[i].pk); ok('200% は もっと 大きい', k.every(x => x > 1.35), `${f(Math.min(...k), 1)}〜${f(Math.max(...k), 1)}倍`); }
  { const L = [...W.ゆるい坂, ...W.急な坂], K = W.小回り; ok('肩は 板より 先に 動きだす（切りかえて 0.1秒 まで。板は 0.1秒 より あと）', L.every(q => q.tT <= .1 && q.tB - q.tT > .1) && K.every(q => q.tB - q.tT > .04), `肩 ${f(Math.max(...L.map(q => q.tT)), 2)}秒・板 ${f(Math.min(...L.map(q => q.tB)), 2)}秒／小回り 肩 ${f(Math.max(...K.map(q => q.tT)), 2)}・板 ${f(Math.min(...K.map(q => q.tB)), 2)}秒`);
    ok('板が 回って くると ほどける（つぎの 切りかえの 前に のこる ひねりは 10° まで）', L.every(q => Math.abs(q.rest) < 10), show(mm(L.map(q => q.rest)))); }
  { const q = dry.map(n => (mm(H1[n])[1] - mm(H1[n])[0]) / (mm(C1[n])[1] - mm(C1[n])[0])); ok('腰は 肩の 3〜5割 ついて いく', q.every(x => x > .3 && x < .55), q.map(x => f(x * 100) + '%').join('・')); }
  { const s0 = big(all.flatMap(n => spine(z[n].log))), s1 = big(all.flatMap(n => spine(a[n].log))), s2 = big(all.flatMap(n => spine(b[n].log))); ok('腰と むねの ひねりは 人の 体が 回る はんい（50° まで。200% でも）', s1 < 50 && s2 < 50, `0% ${f(s0)}・100% ${f(s1)}・200% ${f(s2)}°`); }
  { const st = L => Math.max(...all.map(n => Math.max(...L[n].log.slice(1).map((r, i) => ang(at(r, 3), at(L[n].log[i], 3)))))), s = [st(z), st(a), st(b)]; ok('一瞬で とばない（1コマの むねの 動き。100% は 0% より 1.5° まで ふえて よい・200% は 8° まで）', s[1] < s[0] + 1.5 && s[2] < 8, s.map(x => f(x, 1)).join('・') + '°'); }
  ok('まっすぐ すべる ときは ひねらない', big(C1.まっすぐ) < .5 && big(C2.まっすぐ) < .5, f(big(C2.まっすぐ), 2) + '°');
  { const L = a.とぶ.log, i0 = L.findIndex(r => r[4]), c = L.map((r, i) => r[4] && i >= i0 + 15 && i <= i0 + 21 ? Math.abs(C1.とぶ[i]) : -1).filter(x => x >= 0); ok('とぶと ほどける（雪から はなれて 0.25〜0.35秒の 間は 3° まで。降りる 前に つぎの 構えが 少し 入る）', i0 > 0 && c.length === 7 && Math.max(...c) < 3, `とぶ 前 ${f(Math.abs(C1.とぶ[i0 - 1]))}° → ${c.length ? f(Math.max(...c), 1) : '？'}°`); }
  { const c = chest(gz[G].log, ga[G].log), d = big(c.map((x, i) => x + C1[G][i])); ok('グーフィー（右足が 前）は 左右が そっくり 反対', d < 1, `ちがい ${f(d, 2)}°`); }
  { const X = z[G].rep, Y = a[G].rep, m = Math.min(X.length, Y.length), c = chest(X.slice(0, m).map(r => r.slice(1)), Y.slice(0, m).map(r => r.slice(1))), [p, q] = [mm(c), mm(C1[G])]; ok('リプレイでも 同じだけ ひねる', m > 300 && Math.abs(p[0] - q[0]) < 3 && Math.abs(p[1] - q[1]) < 3, `すべった とき ${show(q)}・リプレイ ${show(p)}`); }

  const p = await T.open({ ls: LS }), u0 = await p.page.evaluate(slider, null), u1 = await p.page.evaluate(slider, 40), u2 = await p.page.evaluate(slider, 100), own = u => (JSON.parse(u.kept || '{}').free || {}).wring;
  ok('「すべりの設定」の フォームに「上体のひねり」0〜200%（はじめは 100%）', u0.lo === 0 && u0.hi === 200 && u0.txt === '100%', u0.names.join('・')); ok('動かすと 覚え、100% に もどすと 消す', own(u1) === 40 && u1.txt === '40%' && own(u2) === undefined, `${u1.kept} → ${u2.kept}`);
  { const g = async t => { const x = await p.page.evaluate(sample, [0, t]), y = await p.page.evaluate(sample, [200, t]); return turn(x[1], y[1], x[0]); }, q = [await g(0), await g(250), await g(500)]; ok('フォームの 見本でも つまみの とおりに ひねる（切りかえで 左右に、ターンの まん中は ほどける）', q[0] > 10 && Math.abs(q[1]) < 4 && q[2] < -8, q.map(x => f(x)).join('・') + '°'); } await p.close();
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
