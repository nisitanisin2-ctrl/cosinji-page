#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：スノーボード「フリー1 スタンダード」の 腕の つりあいと、頭の 向き（v843〜。頭は どの 滑り方も）。
//   node tests/tohachi-arms.js      … 約100秒
//   node tests/tohachi-arms.js --v  … 測った 値も 出す
// 平らな 坂を 同じ 押し方で すべり、1コマごとに 関節の 角度・手の 場所を「むね」から 見て 測る。
//   前へ＝二の腕が 体の 横から むねの 前へ 何度 出て いるか（−は うしろ）、ひじ＝何度 曲がって いるか（0＝まっすぐ）、頭＝顔の 向きが 雪の 面から 何度 上か（−は 下）
'use strict';
const B = require('./tohachi-body');
let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 0) => x.toFixed(n), S = JSON.stringify, LS = { povGear: 1, deck11_1: 0 };

// ── ページの 中で うごく ところ ──
async function kit(live) {   // live＝時計と くりかえしは そのまま（フォームの 見本で つかう）
  if (window.__ar) return; const raf = window.requestAnimationFrame.bind(window), F = __fr.FR, M = __m3d, G = __fr, X0 = -880, Z0 = 2760; let T = 5e6, sd = 5; if (!live) { performance.now = () => T; Date.now = () => 1.79e12 + T; window.requestAnimationFrame = () => 0; await new Promise(r => raf(() => raf(r))); }
  const Q = M.rig().B, D = 57.29578, step = () => { T += 1000 / 60; M.step(1 / 60, 1); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((x, i) => x - b[i]), len = a => Math.hypot(...a), nrm = a => { const l = len(a) || 1; return a.map(x => x / l); }, as = x => D * Math.asin(Math.max(-1, Math.min(1, x)));
  const pos = q => { const e = q.matrixWorld.elements; return [e[12], e[13], e[14]]; }, ax = (q, i) => { const e = q.matrixWorld.elements; return nrm([e[i * 4], e[i * 4 + 1], e[i * 4 + 2]]); }, seg = (p, a, b) => { const v = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), v) / dot(v, v))); return len(sub(p, a.map((x, i) => x + v[i] * t))); };
  let top = Q.pelvis, th = 0; while (top.parent) top = top.parent;
  window.__one = () => { top.updateMatrixWorld(true); const c = Q.sp[2], e = c.matrixWorld.elements, sc = Math.hypot(e[4], e[5], e[6]), up = ax(c, 1), fw = ax(c, 2), N = [0, Math.cos(th), Math.sin(th)], ua = [0, 1].map(k => ax(Q.uarm[k], 1)), fa = [0, 1].map(k => ax(Q.farm[k], 1)), sh = [0, 1].map(k => sub(pos(Q.uarm[k]), ua[k].map(x => x * .14 * sc))), hd = ax(Q.headG, 2), kn = Q.knee.map(pos), nose = ax(Q.pelvis.parent.parent, 2);
    const arm = [0, 1].map(k => { const g = pos(Q.glove[k]), out = nrm(sub(sh[k], sh[1 - k])), r = sub(g, sh[k]).map(x => x / sc), el = sub(pos(Q.farm[k]), fa[k].map(x => x * .125 * sc)); return [D * Math.atan2(dot(ua[k], fw), -dot(ua[k], up)), D * Math.acos(Math.max(-1, Math.min(1, dot(ua[k], fa[k])))), dot(r, out), dot(r, up), dot(r, fw), dot(r, nose), Math.min(...kn.map(p => len(sub(g, p)))) / sc, Math.min(...kn.map(p => seg(p, el, g))) / sc, (g[1] - G.ground(g[0], g[2])) * Math.cos(th) / sc]; });
    return { p: [F.x - X0, F.z - Z0, F.h, F.v], air: F.air ? 1 : 0, sx: F.sx, phi: M.rp().phi, bk: M.rp().bk, sk: M.rp().sk || 0, arm, head: as(dot(hd, N)), headW: as(hd[1]), roll: as(ax(Q.headG, 0)[1]), hd, legs: [...pos(Q.pelvis), ...kn.flat()].map((x, i) => x - [X0, 0, Z0][i % 3]) }; };
  window.__ar = o => { th = o.slope * Math.PI / 180; const tn = Math.tan(th); Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; }; sd = 5; window.__pl = (x, z) => 1500 - tn * (z - Z0);
    for (let i = 0; i < 160; i++) { G.tp(X0, Z0, 0); F.crash = null; F.hold = false; F.v = o.v; F.sx = F.sy = 0; F.sw = 0; __fr.TRK.on = 0; for (const k in F.prs) if (typeof F.prs[k] === 'number') F.prs[k] = 0; step(); }
    if (o.rec) { const C = __rp.REC; C.n = 0; C.t = 0; C.acc = 0; C.cut = true; } const log = [], N = Math.round((o.T || 1) * 60), at = (q, i) => q && i >= q[0] * 60 && i < q[1] * 60; let sx = 0;   // 押し：T 秒ごとに 左右を 入れかえる（はじめの 1回は 半分）。bk・tk＝ブレーキ・加速を 押す 間（秒）、sw＝スイッチ
    for (let i = 0; i < Math.round(o.sec * 60); i++) { const sg = (Math.floor((i + N / 2) / N) % 2 ? -1 : 1) * (o.m || 1); sx = o.T ? sx + (sg * .95 - sx) * (1 - Math.exp(-22 / 60)) : 0; F.sx = sx; F.sy = o.sy || (at(o.bk, i) ? -1 : at(o.tk, i) ? 1 : 0); if (o.sw) F.sw = 1; if (o.jump && i === Math.round(o.jump * 60)) G.jump(1); if (o.trick && i === Math.round(o.trick * 60)) G.trick(); F.crash = null; step(); log.push(__one()); }
    const out = { log }; if (o.rec) { const C = __rp.fromRec(); out.rep = []; if (C && __rp.open(C) !== false) { __rp.seek(0); __rp.RPL.play = true; for (let i = 0; i < o.sec * 60 && __rp.RPL.T < C.dur - .05; i++) { step(); out.rep.push(__one()); } __rp.close(); } }
    window.__pl = null; return out; };
}
// フォームの 見本：時（0〜1000）で 止めた ときの 腕（list＝見て いく 順）と、動かして いる ときの 腕［時, 腕］
async function sample(list) {
  const $ = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)); $('#frExit')?.click(); __m3d.freeze(false); $('#mmStudio').click(); await wait(200); $('#stTabs [data-t="form"]').click(); await wait(100); const stop = [], play = [], i = $('#stTime');
  const at = async t => { i.value = t; i.oninput(); await wait(450); return __one().arm; }; for (const t of list) stop.push(await at(t));
  $('#stPlay').click(); for (let n = 0; n < 40; n++) { await wait(90); play.push([+i.value, __one().arm]); } const same = []; for (const [t, a] of play.slice(8).filter((_, n) => n % 5 === 0)) same.push([t, a, await at(t)]); return { stop, same };
}

// ── 計算 ──
const mm = L => [Math.min(...L), Math.max(...L)], span = L => { const [a, b] = mm(L); return b - a; }, mean = L => L.reduce((a, b) => a + b, 0) / L.length, pct = (L, p) => [...L].sort((a, b) => a - b)[Math.min(L.length - 1, Math.floor(L.length * p))], med = L => pct(L, .5), show = (L, n = 0) => mm(L).map(x => f(x, n)).join('〜');
const col = (L, k, j) => L.map(r => r.arm[k][j]), dist = (a, b) => Math.hypot(a[2] - b[2], a[3] - b[3], a[4] - b[4]), path = (L, k) => L.slice(1).reduce((s, r, i) => s + dist(r.arm[k], L[i].arm[k]), 0) / (L.length / 60), hop = L => Math.max(...L.slice(1).flatMap((r, i) => [0, 1].map(k => dist(r.arm[k], L[i].arm[k])))) * 100;
const nod = L => Math.max(...L.slice(1).map((r, i) => 57.3 * Math.acos(Math.max(-1, Math.min(1, r.hd[0] * L[i].hd[0] + r.hd[1] * L[i].hd[1] + r.hd[2] * L[i].hd[2])))));

(async () => {
  const T = await B.start(process.env.ROOT_DIR || undefined), t0 = Date.now(), V = process.argv.includes('--v'), G = 'ゆるい坂';
  const SC = { ゆるい坂: { slope: 16, v: 11, T: 1.4, sec: 7.6, rec: 1 }, 急な坂: { slope: 32, v: 15, T: 1.2, sec: 6.6 }, 小回り: { slope: 24, v: 12, T: .8, sec: 5.4 }, まっすぐ: { slope: 18, v: 12, sec: 3 }, ブレーキ: { slope: 26, v: 14, T: 1.2, sec: 3.6, bk: [1.3, 2.6] }, ブレーキ2: { slope: 26, v: 14, T: 1.2, sec: 3.6, bk: [1.3, 2.6], m: -1 }, 加速: { slope: 24, v: 12, T: 1.6, sec: 4, tk: [1.4, 2.8] }, とぶ: { slope: 24, v: 15, T: 1.2, sec: 5, jump: 2.4, trick: 2.55 }, スイッチ: { slope: 24, v: 12, T: 1.2, sec: 4.5, sw: 1 }, けって進む: { slope: 1, v: .5, sec: 3, sy: 1 } };
  const go = (ls = {}, list = Object.keys(SC), m) => async () => { const p = await T.open({ ls: { ...LS, ...ls } }), o = {}; await p.page.evaluate(kit); for (const n of list) o[n] = await p.page.evaluate(o => __ar(o), m ? { ...SC[n], m, rec: 0 } : SC[n]); await p.close(); return o; }, H = ['急な坂', 'ブレーキ', 'ブレーキ2', 'とぶ', 'けって進む'];
  const [a, z, g, d1, d2, d3, d4] = await B.many([go(), go({ boardPose1: { free: { follow: 0 } } }, [G, '小回り', 'とぶ']), go({ goofy: true }, [G], -1), ...['duck', 'carve', 'surf', 'slalom'].map(s => go({ boardSt: s }, H))], 3);
  const turns = [G, '急な坂', '小回り'], all = Object.keys(SC), L = n => a[n].log.slice(60), he = turns.flatMap(n => L(n).filter(r => r.phi > .35)), to = turns.flatMap(n => L(n).filter(r => r.phi < -.35));
  if (V) for (const n of all) { const q = a[n].log; console.log('   ', n, [0, 1].map(k => `${k ? '後' : '前'} 前へ${show(col(q, k, 0))} ひじ${show(col(q, k, 1))} 横${show(col(q, k, 2), 2)} 上${show(col(q, k, 3), 2)} 前${show(col(q, k, 4), 2)} 先へ${show(col(q, k, 5), 2)} ひざ${f(mm(col(q, k, 6))[0], 3)}/${f(mm(col(q, k, 7))[0], 3)} 雪${f(mm(col(q, k, 8))[0], 2)} 道${f(path(q, k), 2)}`).join(' ｜ '), `とび${f(hop(q), 1)}cm 頭${show(q.map(r => r.head))}° 世界${show(q.map(r => r.headW))} よこ${show(q.map(r => r.roll))} うなずき${f(nod(q), 1)}`); }

  ok('こわれた 数が ない', [a, z, g, d1, d2, d3, d4].every(o => Object.values(o).every(q => q.log.every(r => [...r.p, r.head, ...r.arm.flat(), ...r.legs].every(Number.isFinite)))));
  console.log('腕（フリー1 スタンダード）');
  { let w = 0, l = 0; for (const n of [G, '小回り', 'とぶ']) a[n].log.forEach((r, i) => { const q = z[n].log[i]; r.p.forEach((x, k) => { w = Math.max(w, Math.abs(x - q.p[k])); }); if (n !== 'とぶ') r.legs.forEach((x, k) => { l = Math.max(l, Math.abs(x - q.legs[k])); }); });
    ok('すべる 道・速さ・板の 向きは「腕の追従」で かわらない（腰と ひざは 腕の 重さの つりあいで 6cm まで）', w < 1e-6 && l < .06, `道 ${w.toFixed(6)}・腰と ひざ ${f(l * 100, 1)}cm`); }
  { const F1 = col(he, 0, 0), R1 = col(he, 1, 0), R2 = col(to, 1, 0); ok('ヒールの ターンは 両腕が 前、トゥの ターンは 後ろの 腕が うしろへ（つりあい）', med(F1) > 30 && med(R1) > 5 && med(R2) < -25, `ヒール 前の 腕 ${f(med(F1))}°・後ろの 腕 ${f(med(R1))}°／トゥ 後ろの 腕 ${f(med(R2))}°`); }
  { const p = turns.map(n => [0, 1].map(k => path(L(n), k))), e = turns.map(n => [0, 1].map(k => span(col(L(n), k, 1)))); ok('ターンの 間、両手が うごきつづける（前 0.3・後ろ 0.5m/秒 より）・ひじも のびちぢみする（20°より）', p.every(q => q[0] > .3 && q[1] > .5) && e.flat().every(x => x > 20), turns.map((n, i) => `${n} ${p[i].map(x => f(x, 2)).join('・')}m/秒 ひじ ${e[i].map(x => f(x)).join('・')}°`).join('／')); }
  { const q = L('まっすぐ'), n = col(q, 0, 5), u = col(q, 0, 3), e = [...col(q, 0, 1), ...col(q, 1, 1)]; ok('まっすぐは 腕の 力を ぬいて 下げる（前の 手を 進む 方へ 突き出さない）', mm(n)[1] < .32 && mm(u)[1] < -.33 && mm(e)[0] > 20 && mm(e)[1] < 58, `前の 手は 肩から 先へ ${show(n, 2)}m・下へ ${show(u.map(x => -x), 2)}m、ひじ ${show(e)}°`); }
  { const q = turns.map(n => span(col(L(n), 0, 5))); ok('前の 手は ターンの 中で 進む 方へ 出たり もどったり する（0.15m より）', q.every(x => x > .15), q.map(x => f(x, 2)).join('・') + 'm'); }
  { const y = [G, '小回り'].map(n => span(col(z[n].log.slice(60), 0, 0))), x = [G, '小回り'].map(n => span(col(L(n), 0, 0))); ok('「腕の追従」0% なら 前の 腕は まっすぐの 形の まま（後ろの 腕は 深く 曲げた ももに おされる ことが ある）', y.every(v => v < 18) && x.every(v => v > 30), `前の 腕の ふれ幅 0% ${y.map(v => f(v)).join('・')}°・100% ${x.map(v => f(v)).join('・')}°`); }
  { const n = [...turns, 'まっすぐ', 'ブレーキ', 'ブレーキ2', 'スイッチ'], q = n.flatMap(n => a[n].log), h = Math.min(...q.flatMap(r => r.arm.map(x => x[6]))), w = Math.min(...q.flatMap(r => r.arm.map(x => x[7]))), s = Math.min(...q.flatMap(r => r.arm.map(x => x[8]))); ok('手と 前腕は ひざに 入らず、雪にも 入らない', h > .13 && w > .09 && s > .05, `手と ひざ ${f(h * 100, 1)}cm・前腕と ひざ ${f(w * 100, 1)}cm・手と 雪 ${f(s * 100, 1)}cm`); }
  { const q = all.map(n => [n, hop(a[n].log)]).sort((x, y) => y[1] - x[1]); ok('手が 一瞬で とばない（1コマ 7cm まで。板を つかむ 技は 前から 早い ので 24cm まで）', q.every(([n, x]) => x < (n === 'とぶ' ? 24 : 7)), q.slice(0, 3).map(([n, x]) => `${n} ${f(x, 1)}`).join('・') + 'cm'); }
  { const s = (L, m) => [1, -1].map(i => { const q = L.filter(r => r.phi * m * i > .35); return [0, 1].flatMap(k => [0, 1, 2, 3, 4].map(j => mean(col(q, k, j)))); }), x = s(a[G].log, 1), y = s(g[G].log, -1), e = [0, 1].map(w => Math.max(...x.flatMap((v, i) => v.map((u, j) => (j % 5 < 2) === !w ? Math.abs(u - y[i][j]) : 0)))); ok('グーフィー（右足が 前）でも 同じ 腕の 形（ヒール・トゥの 平均）', e[0] < 8 && e[1] < .08, `ちがい ${f(e[0], 1)}°・${f(e[1] * 100, 1)}cm まで`); }
  { const X = a[G].log, Y = a[G].rep, near = Y.slice(40, -40).map(r => { let m = 1e9, b = null; for (const q of X) { const d = Math.hypot(q.p[0] - r.p[0], q.p[1] - r.p[1]); if (d < m) { m = d; b = q; } } return [0, 1].map(k => dist(b.arm[k], r.arm[k])); }).flat(); ok('リプレイでも 同じ 所で 同じ 腕の 形', near.length > 500 && mean(near) < .03 && Math.max(...near) < .1, `ちがい 平均 ${f(mean(near) * 100, 1)}cm・最大 ${f(Math.max(...near) * 100, 1)}cm`); }
  { const p = await T.open({ ls: LS }); await p.page.evaluate(kit, true); const { stop: [x, y, , u], same } = await p.page.evaluate(sample, [250, 750, 100, 250]), d = (a, b) => Math.max(...a.map((q, k) => dist(q, b[k]))), m = same.map(([, a, b]) => d(a, b)); if (V) console.log('    見本', same.map(([t], i) => `${t}:${f(m[i] * 100, 1)}`).join(' '));
    ok('フォームの 見本：同じ 所で 止めれば 同じ 形、ヒールと トゥは ちがう 形、動いて いる ときも 止めた ときと 同じ 形', d(x, u) < .004 && d(x, y) > .15 && m.length > 4 && med(m) < .05, `同じ 所 ${f(d(x, u) * 100, 2)}cm・ヒールと トゥ ${f(d(x, y) * 100)}cm・動いて いる とき ${f(med(m) * 100, 1)}cm`); await p.close(); }

  console.log('頭（どの 滑り方も）'); const ST = [['フリー1', a], ['フリー2', d1], ['フリー3', d2], ['フリー4', d3], ['スラローム', d4]];
  for (const [n, o] of ST) { const q = ['急な坂', 'ブレーキ', 'ブレーキ2'].flatMap(n => o[n].log.filter(r => !r.air).map(r => r.head)), k = o.けって進む.log.map(r => r.headW), y = o.とぶ.log.filter(r => r.air).map(r => r.headW), w = Math.max(...['急な坂', 'とぶ'].map(n => nod(o[n].log)));
    if (V) console.log('   ', n, `雪から ${show(q)}°（まん中 ${f(med(q))}°） けって進む ${show(k)}° 空中 ${show(y)}° 1コマ ${f(w, 1)}°`);
    ok(`${n}：これから すべる 先の 雪を 見る（雪の 面より 上を 見ない）`, pct(q, .97) < 6 && mm(q)[1] < 15 && mm(q)[0] > -20 && med(q) < 0 && med(q) > -8 && mm(k)[1] < 2 && mm(k)[0] > -20 && y.length > 10 && mm(y)[1] < -10 && w < 9, `雪から ${show(q)}°（まん中 ${f(med(q))}°・97% は ${f(pct(q, .97))}° まで）・けって 進む ${show(k)}°・空中 ${show(y)}°`); }
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
