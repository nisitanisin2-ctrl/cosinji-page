// 東鉢ガイド（tohachi/）の スキーの テストの 道具（v811〜）。これだけでは 何も たしかめない。tohachi-form.js と tohachi-steep.js が 使う
//   start()＝この リポジトリの ファイルを 出して、画面の ない Chromium で 3Dマップを 開く（絵は 描かない。計算だけ なので はやい）
//   pick()＝滑り方と つまみを えらぶ、sample()＝「すべりの設定」の 見本の 形を 読む
//   ride()＝ページの 中で すべって、1コマ（1/60秒）ずつ 体の 点を 読む。人の 指の ように、左右の 矢印を きまった 秒数で 押しかえる
//   feat()＝その 点から、たおれ・ひざ・手・頭などの 数を 計算する。three.js の 名前は 使わず、行列から じかに 読む（window.__m3d は アドレスに ?dbg3d の とき だけ ある）
//
// まっすぐな 坂：山の 地形は でこぼこ なので、フォームは でこぼこの ない 坂で 測る。配る ファイルは かえず、テストが 読みこむ とき だけ 4か所を 書きかえて
//   window.__pl=(x,z)=>高さ を 地面に する（PLANE）。map3d.js の その 行を かえたら、ここも 直す（見つからない ときは テストが 止まる）
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.resolve(__dirname, '..'), D = 180 / Math.PI;
const CHROME = [process.env.CHROMIUM, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
let chromium;
try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { console.error('Playwright が見つかりません。'); process.exit(2); } }

const STYLE = { 基本: 2, 技術選: 3, レース: 7, ボーゲン: 11 };   // 滑り方の 番号（armNo）
const PLANE = [
  ['hAt=(x,z)=>(elev(x/M+W2,z/M+H2)-hmin)*EX', 'hAt=(x,z)=>window.__pl?window.__pl(x,z):(elev(x/M+W2,z/M+H2)-hmin)*EX'],
  ['const hMesh=(x,z)=>(elevT(x/M+W2,z/M+H2)-hmin)*EX;', 'const hMesh=(x,z)=>window.__pl?window.__pl(x,z):(elevT(x/M+W2,z/M+H2)-hmin)*EX;'],
  ['function frHit(X,Z,Y){ ', 'function frHit(X,Z,Y){ if(window.__pl) return null; '],
  ['  function pwAt(x,z){\n', '  function pwAt(x,z){ if(window.__pl) return pwDepth.value;\n'],
];

// ── ページの 中で うごく ところ ──
// o：slope＝まっすぐな 坂の 急さ（°）・bump＝その 坂の でこぼこの 高さ（m）と wave＝間かく（m）／at＝本当の 地形の [x, z, 向き]
//    sec＝秒、T＝片がわの ターンの 秒（0＝まっすぐ）、amp＝押す 強さ、side＝はじめの 向き（1・-1）、v＝はじめの 速さ（m/秒）、keep＝その 速さを たもつ、fy＝前（＋）・うしろ（−）
//    jump＝とぶ 秒、down＝転ぶ 秒、rec＝すべった 記録を 開いて、再生も 1コマずつ 読む
function ride(o) {
  const F = window.__fr.FR, M = window.__m3d, G = window.__fr, R = M.rig(), B = R.SB, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const X0 = -880, Z0 = 2760; window.__pl = o.slope == null ? null : (x, z) => 1500 - Math.tan(o.slope * Math.PI / 180) * (z - Z0) + (o.bump ? o.bump * Math.sin((z - Z0) * 2 * Math.PI / o.wave) * Math.min(1, Math.max(0, (z - Z0) / 20)) : 0);
  const at = o.slope == null ? o.at : [X0, Z0, 0], g = G.ground, fall = (x, z, r = 15) => Math.atan2(g(x - r, z) - g(x + r, z), g(x, z - r) - g(x, z + r)), h0 = at[2] ?? fall(at[0], at[1]);
  let sd = 5; Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
  // ページの 時計も 1コマ＝1/60秒で 進める（本当の 時計の ままだと、機械の はやさで すべる 道が 少しずつ かわる）
  const real = window.__rnow || (window.__rnow = performance.now.bind(performance)), clock = f => Object.defineProperty(performance, 'now', { value: f, configurable: true }); let clk = performance.now() + 5000; clock(() => clk); const step = () => { clk += 1000 / 60; M.step(1 / 60, 1); };
  let top = B.pelvis; while (top.parent) top = top.parent;
  const pt = (q, y = 0) => { const e = q.matrixWorld.elements; return [e[4] * y + e[12], e[5] * y + e[13], e[6] * y + e[14]]; }, ax = (q, i) => { const e = q.matrixWorld.elements, v = [e[i * 4], e[i * 4 + 1], e[i * 4 + 2]], l = Math.hypot(...v); return v.map(x => x / l); }, two = f => [f(0), f(1)];
  const skis = two(k => { let s = R.boots().ski[k]; while (s.parent !== B.thigh[k].parent) s = s.parent; return s; });
  const slope = (x, z, r = o.slope == null ? 12 : 5) => [(g(x + r, z) - g(x - r, z)) / 2 / r, (g(x, z + r) - g(x, z - r)) / 2 / r];
  const read = t => { top.updateMatrixWorld(true); const [gx, gz] = slope(F.x, F.z), sk = two(k => pt(skis[k]));
    return { t, v: F.v, h: F.h, x: F.x, z: F.z, air: F.air ? 1 : 0, lean: M.rp().lean, gx, gz, gnd: g(F.x, F.z), pw: M.pw(F.x, F.z), hip: pt(B.pelvis), hj: two(k => pt(B.thigh[k], -B.LT / 2)), kn: two(k => pt(B.thigh[k], B.LT / 2)), kn2: two(k => pt(B.shin[k], -B.LS / 2)), an: two(k => pt(B.shin[k], B.LS / 2)),
      sh: two(k => pt(B.uarm[k], -.14)), el: two(k => pt(B.uarm[k], .14)), ha: two(k => pt(B.glove[k])), tip: two(k => pt(B.bask[k])), sk, on: two(k => sk[k][1] - G.mesh(sk[k][0], sk[k][2])), X: two(k => ax(skis[k], 0)), Y: two(k => ax(skis[k], 1)), Z: two(k => ax(skis[k], 2)), cu: ax(B.sp[2], 1), cf: ax(B.sp[2], 2), hd: pt(B.headG), hu: ax(B.headG, 1), hf: ax(B.headG, 2) }; };
  for (let i = 0; i < 40; i++) { G.tp(at[0], at[1], h0); F.crash = null; F.hold = false; F.v = o.v ?? 12; F.sx = F.sy = 0; for (const k in F.prs) if (typeof F.prs[k] === 'number') F.prs[k] = 0; F.trnT = F.trnS = F.trnP = F.trnQ = F.lastTurn = 0; step(); }        // 前の すべりの なごりを 消す
  if (o.rec) { const C = window.__rp.REC; C.n = 0; C.t = 0; C.acc = 0; C.cut = true; }
  const out = []; let sg = o.side || 1, lt = -(o.T || 1.2) / 2, sx = 0, off = 0;
  for (let i = 1; i <= o.sec * 60; i++) { const t = i / 60, dw = wrap(fall(F.x, F.z) - F.h), lim = o.slope == null ? 1.25 : 9;
    if (!o.T) sx = 0; else { if (t - lt > o.T - 1e-6 || (t - lt > .35 && Math.abs(dw) > lim && Math.sign(dw) === sg)) { sg = -sg; lt = t; } sx += (sg * (o.amp ?? .95) - sx) * (1 - Math.exp(-22 / 60)); }   // 谷から はなれすぎたら はやめに 押しかえる
    F.sx = Math.abs(sx) < .02 ? 0 : sx; F.sy = o.fy || 0; if (o.keep) F.v += (o.v - F.v) * .04; if (o.jump && i === Math.round(o.jump * 60)) G.jump(1); if (o.down && i === Math.round(o.down * 60)) G.crash(['tree', F.x + Math.sin(F.h) * 1.2, F.z + Math.cos(F.h) * 1.2, .3]);
    if (!o.down) F.crash = null; const v = F.v; step(); if ((F.crash && !o.down) || Math.abs(F.v - v) > 1.2) off = 30; out.push(Object.assign(read(t), { bad: off-- > 0 ? 1 : 0, T: window.__rp.REC.t })); }                   // bad：木に あたった ところ
  const res = { log: out }; if (o.rec) { const P = window.__rp, C = P.fromRec(); res.rep = []; if (C && P.open(C) !== false) { P.seek(0); P.RPL.play = true; for (let i = 0; i < o.sec * 60 && P.RPL.T < C.dur - .05; i++) { step(); res.rep.push(Object.assign(read(0), { T: P.RPL.T + C.t0 })); } P.close(); } }
  window.__pl = null; { const off = clk - real(); clock(() => real() + off); } return res;
}
// 本当の 地形は、近くに 行くと こまかい 高さが あとから 読みこまれる（高さが 数m かわる 所も ある）。すべる 前に、地図が「そろった」と 言って（fine）、まわりの 高さが 12コマ かわらなく なるまで 待つ
async function settle(at) {
  const G = window.__fr, M = window.__m3d, pts = []; for (let i = -18; i <= 18; i++) for (let j = -18; j <= 18; j++) pts.push([at[0] + i * 24, at[1] + j * 24]);
  const read = () => pts.reduce((s, p, i) => s + G.ground(p[0], p[1]) * (1 + i * 1e-3), 0); G.tp(at[0], at[1], 0); let a = read(), n = 0;
  for (let t = 0; t < 900 && n < (M.fine ? 12 : 40); t++) { await new Promise(r => requestAnimationFrame(() => setTimeout(r, 60))); const b = read(); n = b === a && (!M.fine || M.fine()) ? n + 1 : 0; a = b; }
}
// 滑り方と つまみ：「すべりの設定」の 画面を 開いて えらぶ（人と 同じ 道すじ）。sliders＝{つまみの キー: 値}
async function pick({ style, sliders }) {
  document.querySelector('#mmStudio').click(); document.querySelector('#stTabs [data-t="form"]').click(); const s = document.querySelector('#stStyle'), fire = (e, n) => e.dispatchEvent(new Event(n, { bubbles: true })); if (style != null) { s.selectedIndex = style; fire(s, 'change'); }
  for (const f of document.querySelectorAll('#fmMain .armpk-b, #armPk>.armpk-b')) if (/基本にもどす/.test(f.textContent) && !f.disabled && sliders === null) f.click();
  if (sliders) {
    const put = k => { const e = document.querySelector(`#armPk input[data-key="${k}"]`); if (!e) return false; e.value = sliders[k]; fire(e, 'input'); fire(e, 'change'); return true; };
    for (const k of Object.keys(sliders)) { if (put(k)) continue; document.querySelector('#fmFold').open = true; await new Promise(r => setTimeout(r, 80)); if (![...document.querySelectorAll('#fmSub .btabs button, #fmSub .fm-tabs button')].some(b => { b.click(); return put(k); })) throw new Error('つまみが ない：' + k); }
  }
  document.querySelector('#stExit').click(); return s.options[s.selectedIndex].textContent;
}
// 「すべりの設定」の 見本：場所の ボタン（0〜3）と ターンの 位置（0〜1000。250＝左ターンの まん中・500＝切りかえ）で 止めた 形
async function sample(list) {
  const fire = (e, n) => e.dispatchEvent(new Event(n, { bubbles: true })), wait = ms => new Promise(r => setTimeout(r, ms)), out = [], R = window.__m3d.rig(), B = R.SB, pt = (q, y) => { const e = q.matrixWorld.elements; return [e[4] * y + e[12], e[5] * y + e[13], e[6] * y + e[14]]; }, two = f => [f(0), f(1)];
  document.querySelector('#mmStudio').click(); document.querySelector('#stTabs [data-t="form"]').click(); document.querySelector('#fmScene').open = true; await wait(150);
  for (const [place, at] of list) { document.querySelectorAll('#fmScn button')[place].click(); const t = document.querySelector('#stTime'); t.value = at; fire(t, 'input'); await wait(250); let top = B.pelvis; while (top.parent) top = top.parent; top.updateMatrixWorld(true);
    out.push({ hip: pt(B.pelvis, 0), hj: two(k => pt(B.thigh[k], -B.LT / 2)), kn: two(k => pt(B.thigh[k], B.LT / 2)), an: two(k => pt(B.shin[k], B.LS / 2)), sh: two(k => pt(B.uarm[k], -.14)) }); }
  document.querySelector('#stExit').click(); return out;
}

// ── 計算 ──
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(x => x / l); }, mid = (a, b) => a.map((x, i) => (x + b[i]) / 2), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const ang = (a, b) => D * Math.acos(Math.max(-1, Math.min(1, dot(a, b) / len(a) / len(b)))), asin = x => D * Math.asin(Math.max(-1, Math.min(1, x)));
const seg = (q, a, c) => { const d = sub(c, a), t = Math.max(0, Math.min(1, dot(sub(q, a), d) / dot(d, d))); return len(q.map((x, i) => x - a[i] - d[i] * t)); };
// 1コマの 体の 数（角度は °、長さは cm）。横の たおれは 左へ ＋。手は むねから 見て [外へ, 上へ, 前へ]
function feat(p) {
  const L = [Math.cos(p.h), 0, -Math.sin(p.h)], az = Math.atan2(p.cf[0], p.cf[2]), cl = [Math.cos(az), 0, -Math.sin(az)], cd = [Math.sin(az), 0, Math.cos(az)], hz = Math.atan2(p.hf[0], p.hf[2]), hl = [Math.cos(hz), 0, -Math.sin(hz)], va = Math.atan2(-p.gx, -p.gz);
  const am = mid(...p.an), sm = mid(...p.sh), leg = unit(sub(p.hip, am)), tr = unit(sub(sm, p.hip)), nn = unit([-p.gx, 1, -p.gz]), g0 = [p.x, p.gnd, p.z];
  const near = [0, 1].map(k => { let m = 9; for (let n = 3; n <= 24; n++) { const q = p.ha[k].map((x, i) => x + (p.tip[k][i] - x) * n / 24); for (const j of [0, 1]) m = Math.min(m, seg(q, p.hj[j], p.kn[j]), seg(q, p.kn[j], p.an[j])); } return m * 100; });
  return { leg: asin(dot(leg, L)), trunk: asin(dot(tr, L)), back: ang(tr, [0, 1, 0]), fore: D * Math.atan2(dot(tr, cd), tr[1]), chest: D * wrap(az - va), skiv: D * wrap(p.h - va), az, hz, look: D * wrap(hz - p.h), tilt: asin(dot(p.hu, hl)),
    elbow: [0, 1].map(k => (k ? -1 : 1) * dot(sub(p.el[k], p.sh[k]), cl) * 100), kneeX: [0, 1].map(k => { const d = sub(p.hj[k], p.an[k]), v = sub(p.kn[k], p.an[k]), t = dot(v, d) / dot(d, d); return (k ? -1 : 1) * dot(v.map((x, i) => x - d[i] * t), p.X[k]) * 100; }), pole: [0, 1].map(k => { const d = unit(sub(p.tip[k], p.ha[k])); return [dot(d, cl), d[1], dot(d, cd)]; }),   // elbow＝ひじが 肩から 外へ、kneeX＝ひざが 腰と 足首の 線から 外へ、pole＝ストックの 向き（むねから 見て）
    knee: [0, 1].map(k => 180 - ang(sub(p.kn[k], p.hj[k]), sub(p.an[k], p.kn[k]))), shin: [0, 1].map(k => { const s = sub(p.kn2[k], p.an[k]); return D * Math.atan2(dot(s, p.Z[k]), dot(s, p.Y[k])); }), gap: Math.max(...[0, 1].map(k => len(sub(p.kn[k], p.kn2[k])))) * 100,
    hand: [0, 1].map(k => { const d = sub(p.ha[k], p.sh[k]); return [(k ? -1 : 1) * dot(d, cl), d[1], dot(d, cd)].map(x => x * 100); }), near: Math.min(...near), handL: Math.min(...[0, 1].flatMap(k => [0, 1].flatMap(j => [seg(p.ha[k], p.hj[j], p.kn[j]), seg(p.ha[k], p.kn[j], p.an[j])]))) * 100, wide: (() => { const d = sub(p.sk[0], p.sk[1]), z = unit(p.Z[0].map((x, i) => x + p.Z[1][i])), q = dot(d, z); return len(d.map((x, i) => x - z[i] * q)) * 100; })(), vee: ang(p.Z[0], p.Z[1]),
    edge: [0, 1].map(k => asin(dot(p.X[k], nn))), hipH: dot(sub(p.hip, g0), nn) * 100, tipH: [0, 1].map(k => dot(sub(p.tip[k], g0), nn) * 100), on: p.on.map(x => x * 100), slope: D * Math.atan(Math.hypot(p.gx, p.gz)) };
}
const pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))] : NaN; }, med = a => pct(a, .5);

// すべり 1本の まとめ：from 秒から 後ろを 数える（木に あたった ところと 空中は のぞく）
function sum(log, from = 2) {
  const f = log.map(feat), ok = log.map((p, i) => i).filter(i => i >= from * 60 && !log[i].bad && !log[i].air), inn = i => i > 0 && i < log.length - 1 && !log[i - 1].bad && !log[i + 1].bad && !log[i - 1].air && !log[i + 1].air, mv = ok.filter(inn);
  const legs = ok.map(i => Math.abs(f[i].leg)), pk = pct(legs, .9), deep = ok.filter(i => Math.abs(f[i].leg) > .6 * pk), flat = ok.filter(i => Math.abs(f[i].leg) < .15 * pk), O = i => f[i].leg < 0 ? 0 : 1;                                                   // O：外の 脚（左へ たおれたら 右）
  const turn = []; let last = null; for (const i of ok) { const x = f[i].leg; if (Math.abs(x) >= .7 * pk) { const s = Math.sign(x); if (last && last[0] !== s) turn.push((i - last[1]) / 60); last = [s, i]; } }
  const rate = k => mv.map(i => Math.abs(wrap(f[i + 1][k] - f[i - 1][k])) * D * 30), side = s => ok.filter(i => Math.sign(f[i].leg) === s && Math.abs(f[i].leg) > .6 * pk), acc = k => ok.filter(i => i > 1 && i < log.length - 2 && [-2, 2].every(d => !log[i + d].bad && !log[i + d].air)).map(i => len(log[i][k].map((x, j) => (log[i - 2][k][j] - 2 * x + log[i + 2][k][j]) * 900)));
  return { n: ok.length, f, log, ok, deep, flat, leg: pk, trunk: pct(ok.map(i => Math.abs(f[i].trunk)), .9), rate: pct(mv.map(i => Math.abs(log[i + 1].lean - log[i - 1].lean) * D * 30), .99), turn: turn.length ? Math.min(...turn) : NaN, fore: med(deep.map(i => f[i].fore)), back: pct(ok.map(i => f[i].back), .95),
    out: med(deep.map(i => f[i].knee[O(i)])), inn: med(deep.map(i => f[i].knee[1 - O(i)])), flatK: med(flat.flatMap(i => f[i].knee)), kneeLo: pct(ok.flatMap(i => f[i].knee), .01), kneeHi: pct(ok.flatMap(i => f[i].knee), .99), shinLo: pct(ok.flatMap(i => f[i].shin), .01), shinHi: pct(ok.flatMap(i => f[i].shin), .99),
    chest: pct(ok.map(i => Math.abs(f[i].chest)), .95), skiv: pct(ok.map(i => Math.abs(f[i].skiv)), .95), chestR: pct(rate('az'), .95), headR: pct(rate('hz'), .95), look: pct(ok.map(i => Math.abs(f[i].look)), .95), tilt: pct(ok.map(i => Math.abs(f[i].tilt)), .95),
    handF: Math.min(...ok.flatMap(i => f[i].hand.map(h => h[2]))), handV: pct(mv.flatMap(i => [0, 1].map(k => len(sub(f[i + 1].hand[k], f[i - 1].hand[k])) * .3)), .95), handO: [0, 1, 2].map(j => med(deep.map(i => f[i].hand[O(i)][j]))), handI: [0, 1, 2].map(j => med(deep.map(i => f[i].hand[1 - O(i)][j]))), near: pct(ok.map(i => f[i].near), .01), handL: pct(ok.map(i => f[i].handL), .01), poleR: mv.length ? mv.reduce((a, i) => a + ang(f[i + 1].pole[0], f[i - 1].pole[0]) + ang(f[i + 1].pole[1], f[i - 1].pole[1]), 0) * 15 / mv.length : NaN, elbow: [0, 1].map(j => med(deep.map(i => f[i].elbow[j ? 1 - O(i) : O(i)]))), kneeO: med(deep.map(i => f[i].kneeX[O(i)])), kneeI: med(deep.map(i => f[i].kneeX[1 - O(i)])),
    wide: med(deep.map(i => f[i].wide)), wideF: med(flat.map(i => f[i].wide)), hipLo: pct(ok.map(i => f[i].hipH), .05), hipMid: med(ok.map(i => f[i].hipH)), tipLo: pct(ok.flatMap(i => f[i].tipH), .01), onLo: pct(ok.flatMap(i => f[i].on), .02), onHi: pct(ok.flatMap(i => f[i].on), .98), gap: Math.max(...f.map(q => q.gap)),
    lr: ['leg', 'trunk', 'fore'].map(k => Math.abs(med(side(1).map(i => Math.abs(f[i][k]))) - med(side(-1).map(i => Math.abs(f[i][k]))))), v: med(ok.map(i => log[i].v)) * 3.6, slope: med(ok.map(i => f[i].slope)), aFoot: pct(acc('sk').length ? ok.filter(i => i > 1 && i < log.length - 2).map(i => len(mid(...log[i].sk).map((x, j) => (mid(...log[i - 2].sk)[j] - 2 * x + mid(...log[i + 2].sk)[j]) * 900))) : [], .95), aHip: pct(acc('hip'), .95), aHead: pct(acc('hd'), .95) };
}

// ── 出す・開く ──
function serve() {   // この リポジトリの ファイルを そのまま 出す
  const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
  return new Promise(ok => {
    const s = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.normalize(path.join(ROOT, p));
      if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => ok(s));
  });
}
async function start() {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`, errs = [];
  const br = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let flat; const plane = () => { if (!flat) { flat = fs.readFileSync(path.join(ROOT, 'tohachi/map3d.js'), 'utf8'); for (const [a, b] of PLANE) { if (flat.split(a).length !== 2) throw new Error('まっすぐな 坂の 口を つける 行が map3d.js に 1つだけ ない：' + a.slice(0, 40)); flat = flat.replace(a, () => b); } } return flat; };
  // snow＝新雪の 深さ（cm）、ls＝ほかの 設定、plane＝まっすぐな 坂を 使う
  const open = async ({ snow = 0, ls = {}, plane: pl = false } = {}) => {
    const page = await (await br.newContext({ viewport: { width: 200, height: 160 } })).newPage(); page.on('pageerror', e => errs.push(e.message));
    await page.route(u => !u.href.startsWith(url), r => r.abort());          // 外へは つながない
    if (pl) await page.route('**/map3d.js*', r => r.fulfill({ contentType: 'text/javascript', body: plane() }));
    await page.addInitScript(o => { try { for (const [k, v] of Object.entries(o)) localStorage.setItem('tohachi_' + k, JSON.stringify(v)); } catch (_) {} }, { povGear: 0, povCam: 1, powder12: snow, powderKind40: 2, mountainDetail: 0, legForm: 4, frTold: true, rpTold2: true, ...ls });
    await page.goto(url + 'tohachi/?dbg3d#map'); await page.waitForFunction(() => window.__m3d && window.__fr && window.__rp && window.__m3d.ed().ext, null, { timeout: 90000 }); // ext＝氷ノ山までの 広い 地形
    await page.evaluate(async () => { __m3d.freeze(true); __fr.start(); await new Promise(r => setTimeout(r, 300)); __m3d.freeze(true);
      for (const G of [WebGL2RenderingContext, WebGLRenderingContext]) for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (G.prototype[n]) G.prototype[n] = () => {}; }); // 絵は 描かない
    return { page, ride: async o => { if (o.at) await page.evaluate(settle, o.at); return page.evaluate(ride, o); }, pick: o => page.evaluate(pick, o), sample: async list => (await page.evaluate(sample, list)).map(p => ({ leg: asin(unit(sub(p.hip, mid(...p.an)))[0]), trunk: asin(unit(sub(mid(...p.sh), p.hip))[0]), knee: [0, 1].map(k => 180 - ang(sub(p.kn[k], p.hj[k]), sub(p.an[k], p.kn[k]))) })), close: () => page.context().close() };
  };
  return { open, errs, stop: async () => { await br.close(); srv.close(); } };
}
module.exports = { start, feat, sum, pct, med, wrap, sub, len, STYLE, D };
