#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：スノーボードの 5つの 滑り方の 腕の つりあいと、頭の 向き（v843 フリー1・v844 ほかの 4つ）。
//   node tests/tohachi-arms.js      … 約3分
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
  window.__one = (shoulders = false) => { top.updateMatrixWorld(true); const c = Q.sp[2], e = c.matrixWorld.elements, sc = Math.hypot(e[4], e[5], e[6]), up = ax(c, 1), fw = ax(c, 2), N = [0, Math.cos(th), Math.sin(th)], ua = [0, 1].map(k => ax(Q.uarm[k], 1)), fa = [0, 1].map(k => ax(Q.farm[k], 1)), sh = [0, 1].map(k => sub(pos(Q.uarm[k]), ua[k].map(x => x * .14 * sc))), hd = ax(Q.headG, 2), kn = Q.knee.map(pos), nose = ax(Q.pelvis.parent.parent, 2);
    const arm = [0, 1].map(k => { const g = pos(Q.glove[k]), out = nrm(sub(sh[k], sh[1 - k])), r = sub(g, sh[k]).map(x => x / sc), el = sub(pos(Q.farm[k]), fa[k].map(x => x * .125 * sc)); return [D * Math.atan2(dot(ua[k], fw), -dot(ua[k], up)), D * Math.acos(Math.max(-1, Math.min(1, dot(ua[k], fa[k])))), dot(r, out), dot(r, up), dot(r, fw), dot(r, nose), Math.min(...kn.map(p => len(sub(g, p)))) / sc, Math.min(...kn.map(p => seg(p, el, g))) / sc, (g[1] - G.ground(g[0], g[2])) * Math.cos(th) / sc]; });
    return { upper: shoulders ? ua.map(u => [dot(u, ax(c, 0)), dot(u, up), dot(u, fw)]) : undefined, p: [F.x - X0, F.z - Z0, F.h, F.v], air: F.air ? 1 : 0, sx: F.sx, phi: M.rp().phi, bk: M.rp().bk, sk: M.rp().sk || 0, arm, head: as(dot(hd, N)), headW: as(hd[1]), roll: as(ax(Q.headG, 0)[1]), hd, legs: [...pos(Q.pelvis), ...kn.flat()].map((x, i) => x - [X0, 0, Z0][i % 3]) }; };
  window.__ar = o => { th = o.slope * Math.PI / 180; const tn = Math.tan(th); Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; }; sd = 5; window.__pl = (x, z) => 1500 - tn * (z - Z0);
    for (let i = 0; i < 160; i++) { G.tp(X0, Z0, 0); F.crash = null; F.hold = false; F.v = o.v; F.sx = F.sy = 0; F.sw = 0; __fr.TRK.on = 0; for (const k in F.prs) if (typeof F.prs[k] === 'number') F.prs[k] = 0; step(); }
    if (o.rec) { const C = __rp.REC; C.n = 0; C.t = 0; C.acc = 0; C.cut = true; } const log = [], N = Math.round((o.T || 1) * 60), at = (q, i) => q && i >= q[0] * 60 && i < q[1] * 60; let sx = 0;   // 押し：T 秒ごとに 左右を 入れかえる（はじめの 1回は 半分）。bk・tk＝ブレーキ・加速を 押す 間（秒）、sw＝スイッチ
    for (let i = 0; i < Math.round(o.sec * 60); i++) { const sg = (Math.floor((i + N / 2) / N) % 2 ? -1 : 1) * (o.m || 1); sx = o.T ? sx + (sg * .95 - sx) * (1 - Math.exp(-22 / 60)) : 0; F.sx = sx; F.sy = o.sy || (at(o.bk, i) ? -1 : at(o.tk, i) ? 1 : 0); if (o.sw) F.sw = 1; if (o.jump && i === Math.round(o.jump * 60)) G.jump(1); if (o.trick && i === Math.round(o.trick * 60)) G.trick(); F.crash = null; step(); log.push(__one(o.shoulders)); }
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

// ── 滑り方ごとの めやす ──
//  form＝その 滑り方らしい 腕の 形（ヒール he・トゥ to の あいだの まん中の 値で 見る）、st＝まっすぐの 前の 手［肩から 先へ ここまで, 肩より これだけ 下］、mv＝ターンの 間の 手の 速さ［前, 後ろ］（m/秒 より）、el＝ひじの のびちぢみ（°より）、fly＝板を つかむ 技の 1コマ（cm まで）、dif＝フォームの 見本の ヒールと トゥの 手の ちがい（m より。サーフは どちらも 両腕を 前へ ひろげるので 小さい）、leg＝「腕の追従」で かわって よい 腰と ひざ（m まで。書いて いなければ 0.06）
const up = (q, k) => med(col(q, k, 0)), hi = (q, k) => med(col(q, k, 3)), wide = q => med(q.map(r => r.arm[0][2] + r.arm[1][2])), low = (q, k) => med(q.filter(r => Math.abs(r.phi) > .75).map(r => r.arm[k][8])), cm = x => f(x * 100) + 'cm';
const STY = {
  free: { n: 'フリー1 スタンダード', st: [.32, -.33], mv: [.3, .5], el: 20, fly: 24, dif: .4, t: 'ヒールの ターンは 両腕が 前、トゥの ターンは 後ろの 腕が うしろへ',
    form: (he, to) => [up(he, 0) > 30 && up(he, 1) > 5 && up(to, 1) < -25, `ヒール 前の 腕 ${f(up(he, 0))}°・後ろの 腕 ${f(up(he, 1))}°／トゥ 後ろの 腕 ${f(up(to, 1))}°`] },
  duck: { n: 'フリー2 ダック', st: [.3, -.38], mv: [.3, .5], el: 14, fly: 24, dif: .35, t: '力を ぬいて 手を 低く。ヒールは 両腕が 前、トゥは 後ろの 腕が うしろへ',
    form: (he, to) => [up(he, 0) > 25 && up(he, 1) > 5 && up(to, 1) < -20 && [he, to].every(q => hi(q, 0) < -.18 && hi(q, 1) < -.18) && hi(to, 1) < -.3, `ヒール ${f(up(he, 0))}°・${f(up(he, 1))}°／トゥ 後ろの 腕 ${f(up(to, 1))}°、手は 肩より ${[he, to].flatMap(q => [0, 1].map(k => cm(-hi(q, k)))).join('・')} 下`] },
  carve: { n: 'フリー3 カービング', st: [.32, -.34], mv: [.3, .5], el: 14, fly: 28, dif: .4, t: 'つばさの ように 両腕を ひろげ、深い ターンは 内の 手が 雪の 近くへ',
    form: (he, to) => [wide(he) > .62 && wide(to) > .68 && low(he, 0) < .32 && low(to, 1) < .25, `両手の ひらき ${cm(wide(he))}・${cm(wide(to))}、内の 手は 雪から ${cm(low(he, 0))}・${cm(low(to, 1))}`] },
  surf: { n: 'フリー4 サーフ', st: [.37, -.3], mv: [.2, .4], el: 12, fly: 26, dif: .08, t: '大きく ゆったり 両腕を ひろげ、トゥは 後ろの 手が 雪の 近くへ',
    form: (he, to) => [wide(he) > .74 && wide(to) > .74 && low(to, 1) < .25, `両手の ひらき ${cm(wide(he))}・${cm(wide(to))}、トゥの 後ろの 手は 雪から ${cm(low(to, 1))}`] },
  slalom: { n: 'スラローム', st: [.32, -.26], mv: [.3, .4], el: 20, fly: 29, dif: .35, leg: .08, t: '小さく まとめ、両手を むねの 前に おいた まま、深い ターンは 内の 手が 雪の 近くへ',
    form: (he, to) => [wide(to) < .5 && [he, to].every(q => med(col(q, 1, 4)) > .3 && med(col(q, 0, 4)) > .12) && low(he, 0) < .32 && low(to, 1) < .28, `両手の ひらき ${cm(wide(he))}・${cm(wide(to))}、内の 手は 雪から ${cm(low(he, 0))}・${cm(low(to, 1))}`] } };

(async () => {
  const T = await B.start(process.env.ROOT_DIR || undefined), t0 = Date.now(), V = process.argv.includes('--v'), G = 'ゆるい坂', ids = Object.keys(STY);
  const SC = { ゆるい坂: { slope: 16, v: 11, T: 1.4, sec: 7.6, rec: 1 }, 急な坂: { slope: 32, v: 15, T: 1.2, sec: 6.6 }, 小回り: { slope: 24, v: 12, T: .8, sec: 5.4 }, まっすぐ: { slope: 18, v: 12, sec: 3 }, ブレーキ: { slope: 26, v: 14, T: 1.2, sec: 3.6, bk: [1.3, 2.6] }, ブレーキ2: { slope: 26, v: 14, T: 1.2, sec: 3.6, bk: [1.3, 2.6], m: -1 }, 加速: { slope: 24, v: 12, T: 1.6, sec: 4, tk: [1.4, 2.8] }, とぶ: { slope: 24, v: 15, T: 1.2, sec: 5, jump: 2.4, trick: 2.55 }, スイッチ: { slope: 24, v: 12, T: 1.2, sec: 4.5, sw: 1 }, けって進む: { slope: 1, v: .5, sec: 3, sy: 1 } };
  // 肩の安定性は、急旋回で必要な手の動きと分けてスタンダードで測る。
  SC.浅いターン = { slope: 14, v: 13, sec: 6, T: 1.2, m: .12, shoulders: true };
  const go = (ls, list = Object.keys(SC).filter(n => !SC[n].shoulders || ls.boardSt === 'free'), m) => async () => { const p = await T.open({ ls: { ...LS, ...ls } }), o = {}; await p.page.evaluate(kit); for (const n of list) o[n] = await p.page.evaluate(o => __ar(o), m ? { ...SC[n], m, rec: 0 } : SC[n]); await p.close(); return o; };
  const form = ls => async () => { const p = await T.open({ ls: { ...LS, ...ls } }); await p.page.evaluate(kit, true); const o = await p.page.evaluate(sample, [250, 750, 100, 250]); await p.close(); return o; };
  // 滑り方ごとに：いつもの 設定・「腕の追従」0%・グーフィー・フォームの 見本。さいごに、腕の つまみを 端まで 動かした スラローム
  const J = await B.many([...ids.map(s => go({ boardSt: s })), ...ids.flatMap(s => [go({ boardSt: s, boardPose1: { [s]: { follow: 0 } } }, [G, '小回り', 'とぶ']), go({ boardSt: s, goofy: true }, [G], -1), form({ boardSt: s })]), go({ boardSt: 'slalom', boardPose1: { slalom: { follow: 150, Hfan: 100, Tfan: 100, Hlow: 100, Tlow: 100 } } }, ['急な坂', '小回り'])], 3), R = Object.fromEntries(ids.map((s, i) => [s, { a: J[i], z: J[5 + i * 3], g: J[6 + i * 3], q: J[7 + i * 3] }]));
  const turns = [G, '急な坂', '小回り'], all = Object.keys(SC).filter(n => !SC[n].shoulders);
  ok('こわれた 数が ない', ids.every(s => [R[s].a, R[s].z, R[s].g].every(o => Object.values(o).every(q => q.log.every(r => [...r.p, r.head, ...r.arm.flat(), ...r.legs].every(Number.isFinite))))));

  {
    // 胸から見た上腕の向きの変化。肩を抑えた分まで肘が固まっていないかも見る。
    const q = R.free.a.浅いターン.log.slice(60);
    for (const k of [0, 1]) {
      const speed = mean(q.slice(1).map((r, i) => {
        const a = q[i].upper[k], b = r.upper[k];
        return 60 * 180 / Math.PI * Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
      }));
      const elbow = mean(q.slice(1).map((r, i) => 60 * Math.abs(r.arm[k][1] - q[i].arm[k][1])));
      ok(`浅いターンで${k ? '後ろ' : '前'}の上腕は落ち着き、肘は動く`, speed < 26 && elbow > 18, `上腕 ${f(speed, 1)}°/秒、肘 ${f(elbow, 1)}°/秒`);
    }
  }

  for (const s of ids) { const { a, z, g, q: F } = R[s], S = STY[s], L = n => a[n].log.slice(60), he = turns.flatMap(n => L(n).filter(r => r.phi > .35)), to = turns.flatMap(n => L(n).filter(r => r.phi < -.35)); console.log(`腕（${S.n}）`);
    if (V) for (const n of all) { const q = a[n].log; console.log('   ', n, [0, 1].map(k => `${k ? '後' : '前'} 前へ${show(col(q, k, 0))} ひじ${show(col(q, k, 1))} 横${show(col(q, k, 2), 2)} 上${show(col(q, k, 3), 2)} 前${show(col(q, k, 4), 2)} 先へ${show(col(q, k, 5), 2)} ひざ${f(mm(col(q, k, 6))[0], 3)}/${f(mm(col(q, k, 7))[0], 3)} 雪${f(mm(col(q, k, 8))[0], 2)} 道${f(path(q, k), 2)}`).join(' ｜ '), `とび${f(hop(q), 1)}cm 頭${show(q.map(r => r.head))}° 世界${show(q.map(r => r.headW))} よこ${show(q.map(r => r.roll))} うなずき${f(nod(q), 1)}`); }
    { const [c, m] = S.form(he, to); ok(S.t, c, m); }
    { const p = turns.map(n => [0, 1].map(k => path(L(n), k))), e = turns.map(n => Math.max(...[0, 1].map(k => span(col(L(n), k, 1))))); ok(`ターンの 間、両手が うごきつづける（前 ${S.mv[0]}・後ろ ${S.mv[1]}m/秒 より）・ひじも のびちぢみする（${S.el}°より）`, p.every(q => q[0] > S.mv[0] && q[1] > S.mv[1]) && e.every(x => x > S.el), turns.map((n, i) => `${n} ${p[i].map(x => f(x, 2)).join('・')}m/秒 ひじ ${f(e[i])}°`).join('／')); }
    { const q = L('まっすぐ'), n = col(q, 0, 5), u = col(q, 0, 3), e = [...col(q, 0, 1), ...col(q, 1, 1)]; ok('まっすぐは 腕の 力を ぬいて 下げる（前の 手を 進む 方へ 突き出さない）', mm(n)[1] < S.st[0] && mm(u)[1] < S.st[1] && mm(e)[0] > 20 && mm(e)[1] < 60, `前の 手は 肩から 先へ ${show(n, 2)}m・下へ ${show(u.map(x => -x), 2)}m、ひじ ${show(e)}°`); }
    { const q = turns.map(n => span(col(L(n), 0, 5))); ok('前の 手は ターンの 中で 進む 方へ 出たり もどったり する（0.15m より）', q.every(x => x > .15), q.map(x => f(x, 2)).join('・') + 'm'); }
    { let w = 0, l = 0; for (const n of [G, '小回り', 'とぶ']) a[n].log.forEach((r, i) => { const q = z[n].log[i]; r.p.forEach((x, k) => { w = Math.max(w, Math.abs(x - q.p[k])); }); if (n !== 'とぶ') r.legs.forEach((x, k) => { l = Math.max(l, Math.abs(x - q.legs[k])); }); }); const n = [G, '小回り'], y = n.map(n => span(col(z[n].log.slice(60).filter(r => r.arm[0][8] > .3), 0, 0))), x = n.map(n => span(col(L(n), 0, 0))), lim = S.leg || .06;
      ok(`「腕の追従」0% なら 前の 腕は まっすぐの 形の まま（雪に 近い ときに よける ほか）。すべる 道・速さ・板の 向きは かわらない（腰と ひざは 腕の 重さの つりあいで ${f(lim * 100)}cm まで）`, w < 1e-6 && l < lim && y.every((v, i) => v < 18 && v < x[i] * .7), `前の 腕の ふれ幅 0% ${y.map(v => f(v)).join('・')}°・100% ${x.map(v => f(v)).join('・')}°、道 ${w.toFixed(6)}・腰と ひざ ${f(l * 100, 1)}cm`); }
    { const q = [...turns, 'まっすぐ', 'ブレーキ', 'ブレーキ2', 'スイッチ'].flatMap(n => a[n].log), at = j => q.flatMap(r => r.arm.map(x => x[j])), h = mm(at(6))[0], w = mm(at(7))[0], n = mm(at(8))[0], e = mm(at(1))[1]; ok('手と 前腕は ひざに 入らず、雪にも 入らない・ひじを 折りたたまない（95°まで）', h > .12 && w > .08 && n > .05 && e < 95, `手と ひざ ${f(h * 100, 1)}cm・前腕と ひざ ${f(w * 100, 1)}cm・手と 雪 ${f(n * 100, 1)}cm・ひじ ${f(e)}°`); }
    { const q = all.map(n => [n, hop(a[n].log)]).sort((x, y) => y[1] - x[1]); ok(`手が 一瞬で とばない（1コマ 7cm まで。板を つかむ 技は 前から 早い ので ${S.fly}cm まで）`, q.every(([n, x]) => x < (n === 'とぶ' ? S.fly : 7)), q.slice(0, 3).map(([n, x]) => `${n} ${f(x, 1)}`).join('・') + 'cm'); }
    { const m = (L, m) => [1, -1].map(i => { const q = L.filter(r => r.phi * m * i > .35); return [0, 1].map(k => [0, 1, 2, 3, 4].map(j => mean(col(q, k, j)))); }).flat(), x = m(a[G].log, 1), y = m(g[G].log, -1), e = Math.max(...x.map((v, i) => Math.abs(v[1] - y[i][1]))), d = Math.max(...x.map((v, i) => dist(v, y[i]))); ok('グーフィー（右足が 前）でも 同じ 腕の 形（ヒール・トゥの 平均）', e < 8 && d < .08, `ちがい ひじ ${f(e, 1)}°・手 ${f(d * 100, 1)}cm まで`); }
    { const X = a[G].log, Y = a[G].rep, near = Y.slice(40, -40).map(r => { let m = 1e9, b = null; for (const q of X) { const d = Math.hypot(q.p[0] - r.p[0], q.p[1] - r.p[1]); if (d < m) { m = d; b = q; } } return [0, 1].map(k => dist(b.arm[k], r.arm[k])); }).flat(); ok('リプレイでも 同じ 所で 同じ 腕の 形', near.length > 500 && mean(near) < .03 && Math.max(...near) < .1, `ちがい 平均 ${f(mean(near) * 100, 1)}cm・最大 ${f(Math.max(...near) * 100, 1)}cm`); }
    { const { stop: [x, y, , u], same } = F, d = (a, b) => Math.max(...a.map((q, k) => dist(q, b[k]))), m = same.map(([, a, b]) => d(a, b)); if (V) console.log('    見本', same.map(([t], i) => `${t}:${f(m[i] * 100, 1)}`).join(' '));
      ok('フォームの 見本：同じ 所で 止めれば 同じ 形、ヒールと トゥは ちがう 形、動いて いる ときも 止めた ときと 同じ 形', d(x, u) < .004 && d(x, y) > S.dif && m.length > 4 && med(m) < .05, `同じ 所 ${f(d(x, u) * 100, 2)}cm・ヒールと トゥ ${f(d(x, y) * 100)}cm・動いて いる とき ${f(med(m) * 100, 1)}cm`); } }

  { const w = ids.map(s => { const L = turns.flatMap(n => R[s].a[n].log.slice(60)); return [s, wide(L.filter(r => r.phi > .35)) + wide(L.filter(r => r.phi < -.35))]; }).sort((x, y) => y[1] - x[1]); console.log('滑り方の ちがい'); ok('両手の ひらきは サーフが いちばん 大きく、つぎが カービング、スラロームが いちばん 小さい', w[0][0] === 'surf' && w[1][0] === 'carve' && w[4][0] === 'slalom', w.map(([s, x]) => `${STY[s].n.split(' ')[0]} ${cm(x / 2)}`).join('・')); }

  { const q = Object.entries(J[20]).map(([n, o]) => [n, o.log.every(r => r.arm.flat().every(Number.isFinite)) ? hop(o.log) : 1e9]); ok('腕の つまみ（追従・山手の開き・谷手を雪へ）を 端まで 動かしても、手が 一瞬で とばない（1コマ 22cm まで。山手と 谷手は ゆっくり 入れかわる）', q.every(x => x[1] < 22), q.map(([n, x]) => `${n} ${f(x, 1)}cm`).join('・')); }

  console.log('頭（どの 滑り方も）');
  for (const s of ids) { const o = R[s].a, n = STY[s].n.split(' ')[0], q = ['急な坂', 'ブレーキ', 'ブレーキ2'].flatMap(n => o[n].log.filter(r => !r.air).map(r => r.head)), k = o.けって進む.log.map(r => r.headW), y = o.とぶ.log.filter(r => r.air).map(r => r.headW), w = Math.max(...['急な坂', 'とぶ'].map(n => nod(o[n].log)));
    if (V) console.log('   ', n, `雪から ${show(q)}°（まん中 ${f(med(q))}°） けって進む ${show(k)}° 空中 ${show(y)}° 1コマ ${f(w, 1)}°`);
    ok(`${n}：これから すべる 先の 雪を 見る（雪の 面より 上を 見ない）`, pct(q, .97) < 6 && mm(q)[1] < 15 && mm(q)[0] > -20 && med(q) < 0 && med(q) > -8 && mm(k)[1] < 2 && mm(k)[0] > -20 && y.length > 10 && mm(y)[1] < -10 && w < 9, `雪から ${show(q)}°（まん中 ${f(med(q))}°・97% は ${f(pct(q, .97))}° まで）・けって 進む ${show(k)}°・空中 ${show(y)}°`); }
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
