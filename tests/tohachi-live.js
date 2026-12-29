#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：体の 動きが 機械の ように そろいすぎない こと（v850〜）を たしかめる。
//   node tests/tohachi-live.js      … 約1分
//   node tests/tohachi-live.js --v  … 測った 値を ぜんぶ 出す
// v849 までは、平らな 坂を 同じ 操作で 何回 曲がっても 手の 位置が 1〜1.5cm しか ちがわず、左右の ターンは 鏡に うつした ように そろい、2本の 板の 向きと かたむきは いつも ぴったり 同じ だった。
// ①ターンごとの ちがい：腰の 深さ・タイミング・むね・手・ストックが 毎回 少しずつ ちがう。右と 左にも 少し くせが ある
// ②左右の 足：内の 板が 少し おくれて 回る。雪の でこぼこは 片足ずつ ひざで うける（板が 浮いて 見える ほど 上げない）
// ③風：速いほど 上着の すそ・フード・そで・髪が なびく。止まって いる とき・リフト・「動きを減らす」では なびかない
// どれも 見た目 だけ。すべる 道と 速さは 1mm も かえない。場所だけで きまるので、リプレイでも 同じ 所で 同じ 形に なる。もとの 形が v795 と 同じ ことは tohachi-form.js・tohachi-steep.js が（ばらつきを 切って）見る
'use strict';
const B = require('./tohachi-body'), V = process.argv.includes('--v'); let bad = 0;
const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f1 = x => (+x).toFixed(1);

// ── ページの 中で うごく ところ ──
// 同じ 操作で、ばらつきを 切った ときと 入れた ときを 1回ずつ すべる。o＝{ board, slope, v, turns }
function measure(o) {
  const G = window.__fr, F = G.FR, M = window.__m3d, R = M.rig(), b = o.board ? R.B : R.SB, D = 180 / Math.PI, X0 = -880, Z0 = 2760, tn = Math.tan(o.slope / D), TT = 1.25, N = Math.round(TT * 60);
  let T = 5e6, sd = 5; performance.now = () => T; Date.now = () => 1.79e12 + T; window.requestAnimationFrame = () => 0; Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
  let top = b.pelvis; while (top.parent) top = top.parent; const step = () => { T += 1000 / 60; M.step(1 / 60, 1); };
  const sk = o.board ? [] : [0, 1].map(k => { let s = R.boots().ski[k]; while (s.parent !== b.thigh[k].parent) s = s.parent; return s; });
  const ax = (q, i) => { const e = q.matrixWorld.elements, v = [e[i * 4], e[i * 4 + 1], e[i * 4 + 2]], l = Math.hypot(...v) || 1; return v.map(x => x / l); }, dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], ang = (a, c) => Math.acos(Math.max(-1, Math.min(1, dot(a, c)))) * D;
  const read = () => { top.updateMatrixWorld(true); const c = Math.cos(F.h), s = Math.sin(F.h), rel = q => { const e = q.matrixWorld.elements, x = e[12] - F.x, y = e[13] - F.y, z = e[14] - F.z; return [x * c - z * s, y, x * s + z * c].map(v => v * 100); }, L = R.live();   // rel＝人から 見た 右・上・前（cm）
    return { way: [F.x, F.z, F.h, F.v], at: [b.pelvis, b.headG, ...b.glove, ...b.knee].map(rel), dir: [ax(b.sp[2], 2), ax(b.sp[2], 1), ax(b.headG, 2)], limb: [...b.thigh, ...b.shin, ...(o.board ? [] : b.pole)].map(q => ax(q, 1)), knee: [0, 1].map(k => ang(ax(b.thigh[k], 1), ax(b.shin[k], 1))), ski: sk.flatMap(q => [ax(q, 2), ax(q, 1)]),
      up: o.board ? 0 : Math.max(...L.feet.map(q => q.up)) * 100, act: L.act }; };
  const start = v => { for (let i = 0; i < 60; i++) { G.tp(X0, Z0, 0); F.hold = false; F.crash = null; F.v = v; F.sx = F.sy = 0; step(); } };
  const go = on => { R.live(on); window.__pl = (x, z) => 1500 - tn * (z - Z0); start(o.v); const L = []; let sg = 1, sx = 0; for (let i = 1; i <= N * o.turns; i++) { if ((i + N / 2 | 0) % N === 0) sg = -sg; sx += (sg * .95 - sx) * (1 - Math.exp(-22 / 60)); F.sx = sx; F.sy = 0; F.crash = null; step(); L.push(read()); }
    window.__pl = (x, z) => 1500 - .21 * (z - Z0); start(9); const S = []; for (let i = 0; i < 420; i++) { F.sx = F.sy = 0; F.crash = null; step(); if (i >= 60) S.push(read()); }                       // まっすぐ
    window.__pl = () => 1500; start(0); const Q = []; for (let i = 0; i < 120; i++) { F.v = 0; F.sx = F.sy = 0; step(); Q.push(read()); }                                                       // 止まって いる
    let low = 0; window.__pl = (x, z) => 1500 - .3 * (z - Z0) - low; start(12); const J = []; for (let i = 0; i < 110; i++) { F.sx = F.sy = 0; F.crash = null; if (i === 12) { G.jump(); low = 3; } step(); J.push({ ...read(), air: F.air }); }   // とぶ（3m 低い 所へ）
    return { L, S, Q, J, late: L.slice(2 * N) }; };                                                                                                                                            // late＝はじめの 2回（前の すべりの なごり）を のぞいた もの
  const A = go(0), C = go(1); R.live(1); const pc = (a, ...q) => { const s = a.slice().sort((x, y) => x - y); return q.map(t => s[Math.round((s.length - 1) * t)]); }, dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), out = {};
  const each = (P, Q, f) => P.map((a, i) => f(a, Q[i])), max = a => Math.max(...a), way = (P, Q) => max(each(P, Q, (a, c) => max(a.way.map((x, i) => Math.abs(x - c.way[i])))));
  out.way = max(['L', 'S', 'Q', 'J'].map(k => way(A[k], C[k])));
  const gap = (P, Q, t) => { const g = f => pc(each(P, Q, f), t)[0]; return { 腰: g((a, c) => dist(a.at[0], c.at[0])), 頭: g((a, c) => dist(a.at[1], c.at[1])), 手: g((a, c) => Math.max(dist(a.at[2], c.at[2]), dist(a.at[3], c.at[3]))), むね: g((a, c) => Math.max(ang(a.dir[0], c.dir[0]), ang(a.dir[1], c.dir[1]))), 顔: g((a, c) => ang(a.dir[2], c.dir[2])) }; };
  out.gap = [gap(A.late, C.late, .95), gap(A.late, C.late, 1)]; out.bend = [A, C].map(X => Math.min(...X.late.flatMap(q => q.knee))); const fly = C.J.filter(q => q.air); out.act = { すべる: Math.min(...C.late.map(q => q.act)), 止まる: max(C.Q.map(q => q.act)), とぶ: Math.min(...fly.map(q => q.act)), 切る: max(A.L.map(q => q.act)) }; out.fly = fly.length;
  // 同じ がわの ターンどうしの ばらつき（標準偏差の いちばん 大きい ところ、cm・°）。はじめの 4回は のぞく。鏡＝左右の ターンの 平均を 鏡うつしで くらべた ちがい
  const spread = L => { const sides = [0, 1].map(s => { const X = []; for (let t = 4 + s; t + 1 < o.turns; t += 2) X.push(L.slice(t * N, t * N + N)); return X; }), sd = f => max(sides.flatMap(X => Array.from({ length: N }, (_, k) => { const a = X.map(t => f(t[k])), m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); }))), mean = (s, k, f) => sides[s].reduce((x, t) => x + f(t[k]), 0) / sides[s].length;
    return { 腰の高さ: sd(q => q.at[0][1]), 手: Math.max(...[2, 3].map(j => Math.max(...[0, 1, 2].map(i => sd(q => q.at[j][i]))))), ひざ: Math.max(sd(q => q.knee[0]), sd(q => q.knee[1])), むね: sd(q => Math.asin(q.dir[1][0] * Math.cos(q.way[2]) - q.dir[1][2] * Math.sin(q.way[2])) * D), 鏡: max(Array.from({ length: N }, (_, k) => Math.max(Math.abs(mean(0, k, q => q.at[2][1]) - mean(1, k, q => q.at[3][1])), Math.abs(mean(0, k, q => q.at[2][2]) - mean(1, k, q => q.at[3][2]))))) }; };
  out.sp = [spread(A.L), spread(C.L)];
  // 1コマの 動き：手・頭は 前後の コマからの ずれ（cm）、腕や 脚・ストックは 角度（°）、ひざは cm
  const quick = L => { const j = i => max(L.slice(2).map((q, n) => dist(q.at[i], L[n + 1].at[i].map((x, d) => 2 * x - L[n].at[i][d])))), a = (k, I) => max(L.slice(1).flatMap((q, n) => I.map(i => ang(q[k][i], L[n][k][i])))); return { 頭: j(1), 手: Math.max(j(2), j(3)), むね: a('dir', [0, 1]), 顔: a('dir', [2]), もも: a('limb', [0, 1]), すね: a('limb', [2, 3]), ストック: o.board ? 0 : a('limb', [4, 5]), ひざ: max(L.slice(1).flatMap((q, n) => [4, 5].map(i => dist(q.at[i], L[n].at[i])))) }; };
  // ストックを つく 動き：1ターンごとに、ストックの 先が いちばん 前へ 来た ときの 向き（真下が 0°、前が ＋）
  if (!o.board) out.plant = [A, C].map(X => Array.from({ length: o.turns - 4 }, (_, t) => max(X.L.slice((t + 3) * N, (t + 4) * N).flatMap(q => [4, 5].map(i => { const a = q.limb[i]; return Math.atan2(a[0] * Math.sin(q.way[2]) + a[2] * Math.cos(q.way[2]), -a[1]) * D; })))));
  out.quick = [quick(A.late), quick(C.late)];
  if (!o.board) { const Y = L => L.map(q => ang(q.ski[0], q.ski[2])), E = L => L.map(q => ang(q.ski[1], q.ski[3])); out.ski = [A, C].map(X => ({ 向き: pc(Y(X.L), .5, 1), 面: pc(E(X.L), .5, 1) })); out.up = pc(C.L.concat(C.S).map(q => q.up), 0, .5, 1); }
  const two = L => L.map(q => q.knee[0] - q.knee[1]), range = a => max(a) - Math.min(...a); out.str = [A, C].map(X => ({ ひざの差: range(two(X.S)), 頭: range(X.S.map(q => q.at[1][1])), 手: Math.max(...[2, 3].map(j => range(X.S.map(q => q.at[j][1])))), 顔: range(X.S.map(q => Math.atan2(q.dir[2][0], q.dir[2][2]) * D)) }));
  out.bad = [C.L, C.S, C.Q, C.J].flat().filter(q => ![...q.at.flat(), ...q.dir.flat(), ...q.limb.flat(), ...q.knee].every(Number.isFinite)).length; window.__pl = null; return out;
}
// 風：速さごとの 強さと、布の 動く 量の 表。いすに すわる・止まる・フォームの 見本
function wind() {
  const G = window.__fr, F = G.FR, M = window.__m3d, R = M.rig(), L = R.live(), out = { w: {}, back: 1, wave: 0 }; let T = 5e6; performance.now = () => T; window.requestAnimationFrame = () => 0; const step = () => { T += 1000 / 60; M.step(1 / 60, 1); };
  window.__pl = (x, z) => 1500 - .3 * (z - 2760);
  for (const v of [0, 4, 8, 12, 17, 24, 0]) { let s = 0, was = L.wave.value; for (let i = 0; i < 240; i++) { if (i < 60) G.tp(-880, 2760, 0); F.hold = false; F.crash = null; F.v = v; F.sx = F.sy = 0; step(); if (i >= 120) { s += L.wind.w / 120; const d = L.wave.value - was; if (d > 0) out.wave = Math.max(out.wave, d); if (L.wind.w > .1) out.back = Math.min(out.back, -(L.wind.x * Math.sin(F.h) + L.wind.z * Math.cos(F.h)) / Math.hypot(L.wind.x, L.wind.z)); } was = L.wave.value; } (out.w[v] ||= []).push(s); }
  F.v = 17; for (let i = 0; i < 90; i++) { F.v = 17; step(); } const P = { ...M.rp() }; out.go = L.wind.w; for (let i = 0; i < 120; i++) R.update(1 / 60, { chair: 1, up: 0, t: i / 60 }); out.chair = L.wind.w; for (let i = 0; i < 90; i++) { F.v = 17; F.crash = null; step(); } for (let i = 0; i < 120; i++) R.update(1 / 60, { plant: { side: 0, k: 0 }, ...P, v: 17, studioRate: 0 }); out.studio = L.wind.w;
  // 布の 動く 量（1.0 の 風で、cm）：fl の 長さ。そで・ズボンの はし（手袋・ブーツに 入る 所）は 0
  const len = m => { const a = m.geometry && m.geometry.attributes.fl; if (!a) return null; let x = 0; for (let i = 0; i < a.count; i++) { const q = Math.hypot(a.getX(i), a.getY(i), a.getZ(i)); if (!Number.isFinite(q)) return NaN; x = Math.max(x, q); } return x * 100; }, end = m => { const g = m.geometry, a = g.attributes.fl, p = g.attributes.position; if (!a) return 0; let hi = -9, x = 0; for (let i = 0; i < p.count; i++) hi = Math.max(hi, p.getY(i)); for (let i = 0; i < p.count; i++) if (p.getY(i) > hi - .01) x = Math.max(x, Math.hypot(a.getX(i), a.getY(i), a.getZ(i))); return x * 100; };
  out.cloth = [R.SB, R.B].map(b => { let mx = 0, n = 0; const see = o => o.traverse(m => { const l = len(m); if (l !== null) { n++; mx = Math.max(mx, l); } }); let top = b.pelvis; while (top.parent && top.parent !== M.rider && top.parent.parent) top = top.parent; see(top); return { n, mx, end: Math.max(...[...b.farm, ...b.shin].map(end)), glove: Math.max(0, ...b.glove.map(o => { let x = 0; o.traverse(m => { x = Math.max(x, len(m) || 0); }); return x; })) }; });
  window.__pl = null; return out;
}
// 風の 絵：同じ 形・同じ 所で 風だけ かえて、かわった 画素を かぞえる
async function picture(board) {
  const G = window.__fr, F = G.FR, M = window.__m3d, R = M.rig(), L = R.live(), c = M.np.courses().find(c => c.id === 'centerB'), k = 24, h = Math.atan2(c.nz[k], -c.nx[k]); M.np.NP.on = false; let T = 5e6; performance.now = () => T;
  G.tp(c.x[k], c.z[k], h); F.hold = false; for (let i = 0; i < 80; i++) { F.v = 17; F.sx = F.sy = 0; F.crash = null; T += 1000 / 60; M.step(1 / 60, 1); }
  M.solo(1);                                                                                                                                                                                 // 人だけを かく
  const r = M.rider(), q = F.h + .7, X = r[0] - Math.sin(q) * 3.4, Z = r[2] - Math.cos(q) * 3.4, W = 300, H = 380, o = { w: W, h: H, fov: 22, near: .1, p: [X, Math.max(r[1] + 1.1, M.gy(X, Z) + .5), Z], t: [r[0], r[1] + .62, r[2]], noSpr: true }, w0 = L.wind.w, a0 = L.wave.value;
  const pic = async (w, a) => { L.wind.w = w; L.wave.value = a; M.shot(o); const im = new Image(); im.src = M.shot(o); await im.decode(); const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, W, H).data; };
  const df = (a, b) => { let n = 0, lo = H, hi = 0; for (let i = 0; i < W * H; i++) if (Math.abs(a[i * 4] - b[i * 4]) + Math.abs(a[i * 4 + 1] - b[i * 4 + 1]) + Math.abs(a[i * 4 + 2] - b[i * 4 + 2]) > 40) { n++; const y = i / W | 0; lo = Math.min(lo, y); hi = Math.max(hi, y); } return [n, lo, hi]; };
  // はじめは 光や 模様の よみこみで 絵が かわる ことが ある：はじめと おわりの「風 0」が 同じに なるまで 撮りなおす
  await pic(0, 0); await pic(1.1, 0); let A, A2, P, Q; for (let n = 0; n < 25; n++) { A = await pic(0, 0); A2 = await pic(0, 2.5); P = await pic(1.1, 0); Q = await pic(1.1, 3); if (!df(A, await pic(0, 0))[0]) break; await new Promise(r => setTimeout(r, 400)); }
  L.wind.w = w0; L.wave.value = a0; M.solo(0); return { calm: df(A, A2), on: df(A, P), move: df(P, Q) };
}

(async () => {
  const T = await B.start(), t0 = Date.now(), res = {}, S = (n, style, o) => async () => { const p = await T.open({ style, ls: { npc: false } }); res[n] = await p.page.evaluate(measure, o); await p.close(); }, Bd = (n, st, o) => async () => { const p = await T.open({ ls: { npc: false, povGear: 1, boardSt: st } }); res[n] = await p.page.evaluate(measure, { ...o, board: 1 }); await p.close(); };
  const extra = {
    wind: async () => { const p = await T.open({ ls: { npc: false } }); res.wind = await p.page.evaluate(wind); await p.close(); },
    pic: async () => { res.pic = []; for (const g of [0, 1]) { const p = await T.open({ draw: true, ls: { npc: false, povGear: g } }); res.pic.push(await p.page.evaluate(picture, g)); await p.close(); } },
    rep: async () => { const p = await T.open({ ls: { npc: false } }), r = await p.ride({ slope: 20, v: 11, T: 1.25, sec: 12, live: 1, rec: 1 }), P = B.NV * 3, A = r.log, d = []; for (const q of r.rep.slice(30, -30)) { let m = 9, w = null; for (const a of A) { const e = Math.hypot(a[P] - q[P], a[P + 1] - q[P + 1]); if (e < m) { m = e; w = a; } } if (m < .12) for (let j = 0; j < B.NV; j++) d.push(B.ang(B.dir(w, j), B.dir(q, j))); } res.rep = [d.length, B.pct(d, .5), B.pct(d, .95)]; await p.close(); },
    calm: async () => { const p = await T.open({ ls: { npc: false } }); await p.page.emulateMedia({ reducedMotion: 'reduce' }); await p.page.reload(); await p.page.waitForFunction(() => window.__m3d && window.__fr && window.__rp && window.__m3d.ed().ext, null, { timeout: 90000 });
      res.calm = await p.page.evaluate(async () => { __m3d.freeze(true); __fr.start(); await new Promise(r => setTimeout(r, 300)); __m3d.freeze(true); const F = __fr.FR, M = __m3d, R = M.rig(), L = R.live(); window.requestAnimationFrame = () => 0; window.__pl = (x, z) => 1500 - .36 * (z - 2760); for (let i = 0; i < 40; i++) { __fr.tp(-880, 2760, 0); F.hold = false; F.v = 14; F.sx = F.sy = 0; M.step(1 / 60, 1); } let act = 0, w = 0; for (let i = 0; i < 120; i++) { F.sx = Math.sin(i / 20) * .9; F.crash = null; M.step(1 / 60, 1); act = Math.max(act, R.live().act); w = Math.max(w, L.wind.w); } return [act, w, F.v]; }); await p.close(); },
  };
  await B.many([S('スキー 基本', '基本', { slope: 20, v: 11, turns: 24 }), S('スキー 技術選', '技術選', { slope: 30, v: 14, turns: 24 }), S('スキー レース', 'レース', { slope: 25, v: 18, turns: 24 }), S('スキー ボーゲン', 'ボーゲン', { slope: 26, v: 5, turns: 24 }), Bd('ボード フリー', 'free', { slope: 20, v: 11, turns: 24 }), Bd('ボード カービング', 'carve', { slope: 24, v: 13, turns: 24 }), ...Object.values(extra)]);
  if (V) console.log(JSON.stringify(res, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v, 1));
  const R = Object.entries(res).filter(([k]) => /^(スキー|ボード)/.test(k)), ski = R.filter(([k]) => /^スキー/.test(k)), P = ski.filter(([k]) => !/ボーゲン/.test(k)), line = (L, f) => L.map(([k, r]) => `${k.replace(/^スキー |^ボード /, '')} ${f(r)}`).join('・');
  console.log('すべる 道と 速さ'); ok('ばらつきを 入れても 1mm も かわらない（ターン・まっすぐ・止まる・ジャンプ）', R.every(([, r]) => r.way === 0 && r.bad === 0), line(R, r => r.way));
  console.log('ターンごとの ちがい（同じ 操作で 24回）');
  ok('手の 位置の ばらつき（標準偏差）：スキー 1.8cm から、ボード 3cm から', P.every(([, r]) => r.sp[1].手 > 1.8) && R.filter(([k]) => /ボード/.test(k)).every(([, r]) => r.sp[1].手 > 3), line(R, r => `${f1(r.sp[0].手)}→${f1(r.sp[1].手)}cm`));
  ok('腰の 高さと ひざも 毎回 ちがう（スキー 1cm・2.5° から）', P.every(([, r]) => r.sp[1].腰の高さ > 1 && r.sp[1].ひざ > 2.5), line(P, r => `${f1(r.sp[0].腰の高さ)}→${f1(r.sp[1].腰の高さ)}cm ${f1(r.sp[0].ひざ)}→${f1(r.sp[1].ひざ)}°`));
  ok('左右の ターンの 手が 鏡うつしに ならない（2cm から）', P.every(([, r]) => r.sp[1].鏡 > 2), line(P, r => `${f1(r.sp[0].鏡)}→${f1(r.sp[1].鏡)}cm`));
  ok('もとの 形から はなれすぎない（95% の コマで 腰 5cm・頭 6cm・手 10cm・むね 8°・顔 12° まで、いちばん 大きい 所でも 1.8倍まで）', R.every(([, { gap: [g, m] }]) => [[g, 1], [m, 1.8]].every(([q, n]) => q.腰 < 5 * n && q.頭 < 6 * n && q.手 < 10 * n && q.むね < 8 * n && q.顔 < 12 * n)), line(R, r => Object.keys(r.gap[0]).map(k => `${k}${f1(r.gap[0][k])}/${f1(r.gap[1][k])}`).join(' ')));
  ok('脚を のばしすぎない（ひざの 曲がり 28° から。もとから のびて いる ボーゲンは もとより 6° まで）', R.every(([, r]) => r.bend[1] > Math.min(28, r.bend[0] - 6)), line(R, r => `${f1(r.bend[0])}→${f1(r.bend[1])}°`));
  ok('1コマの 動きは もとより きつく ならない（頭・手 ＋1cm、むね・顔 ＋1.5°、もも・すね ＋2°、ひざ ＋1cm まで。ストックは 16° まで）', R.every(([, { quick: [a, c] }]) => c.頭 < a.頭 + 1 && c.手 < a.手 + 1 && c.むね < a.むね + 1.5 && c.顔 < a.顔 + 1.5 && c.もも < a.もも + 2 && c.すね < a.すね + 2 && c.ひざ < a.ひざ + 1 && c.ストック < 16), line(R, r => Object.keys(r.quick[0]).map(k => `${k}${f1(r.quick[0][k])}→${f1(r.quick[1][k])}`).join(' ')));
  { const mean = a => a.reduce((x, y) => x + y, 0) / a.length; ok('切りかえで ストックを つく 動きは 前と 同じ（先が いちばん 前へ 来る 向きの 平均の ちがい 4° まで、1回ごとの ちがいは 25° まで）', ski.every(([, { plant: [a, c] }]) => Math.abs(mean(a) - mean(c)) < 4 && a.every((x, i) => Math.abs(x - c[i]) < 25)), line(ski, r => `${f1(mean(r.plant[0]))}→${f1(mean(r.plant[1]))}°（${Math.min(...r.plant[1]).toFixed(0)}〜${Math.max(...r.plant[1]).toFixed(0)}°）`)); }
  ok('ばらつきが 出るのは 雪の 上を すべって いる ときだけ（止まって いる とき・切った ときは 0、空中では 消えて いく）', R.every(([, r]) => r.act.すべる > .95 && r.act.止まる === 0 && r.act.とぶ < .1 && r.act.切る === 0 && r.fly > 40), line(R, r => Object.values(r.act).map(x => +x.toFixed(2)).join('/') + `（空中 ${r.fly}コマ）`));
  console.log('左右の 足');
  ok('2本の 板の 向きと かたむきが べつべつに 動く（まん中の 値 0.4°・0.4° から、いちばん 大きくて 4°・7° まで）', P.every(([, r]) => r.ski[1].向き[0] > .4 && r.ski[1].向き[1] < 4 && r.ski[1].面[0] > .4 && r.ski[1].面[1] < 7), line(P, r => `${f1(r.ski[1].向き[0])}〜${f1(r.ski[1].向き[1])}° ${f1(r.ski[1].面[0])}〜${f1(r.ski[1].面[1])}°`));
  ok('板を 持ち上げるのは 1.8cm まで（浮いて 見えない）', ski.every(([, r]) => r.up[0] >= 0 && r.up[2] < 1.8), line(ski, r => f1(r.up[2]) + 'cm'));
  ok('まっすぐ すべる 間も、左右の ひざが べつべつに 雪を うける（差の はば 2° から）。頭の 上下は 1.5cm までしか ふえない', R.every(([k, r]) => (/ボーゲン/.test(k) || r.str[1].ひざの差 > 2) && r.str[1].頭 < r.str[0].頭 + 1.5), line(R, r => `${f1(r.str[0].ひざの差)}→${f1(r.str[1].ひざの差)}° 頭 ${f1(r.str[0].頭)}→${f1(r.str[1].頭)}cm`));
  console.log('リプレイ・動きを減らす'); ok('リプレイでも 同じ 所で 同じ 形（まん中 1.5°・95% が 9° まで。ばらつきが なくても 1.2°・7.8°）', res.rep[0] > 5000 && res.rep[1] < 1.5 && res.rep[2] < 9, res.rep.map(f1).join('・')); ok('「動きを減らす」では ばらつきも 風も ない', res.calm[0] === 0 && res.calm[1] === 0 && res.calm[2] > 8, res.calm.map(f1).join('・'));
  console.log('風に なびく 服'); { const w = res.wind, v = k => w.w[k][0];
    ok('速いほど 強い（時速 14km まで 0、時速 43km で 半分くらい、時速 61km から いっぱい）。止まると 0 に もどる', v(0) === 0 && v(4) === 0 && w.w[0][1] === 0 && v(8) > .05 && v(12) > v(8) * 1.8 && v(12) > .4 && v(12) < .85 && v(17) > .8 && v(24) < 1.3, [0, 4, 8, 12, 17, 24].map(k => `${Math.round(k * 3.6)}km ${v(k).toFixed(2)}`).join('・'));
    ok('うしろへ なびき、波は 1コマに 1.1rad まで（カクカク しない）', w.back > .97 && w.wave > .2 && w.wave <= 1.1001, `${w.back.toFixed(3)}・${w.wave.toFixed(2)}`); ok('リフトの いす・フォームの 見本では なびかない', w.go > .8 && w.chair === 0 && w.studio === 0, [w.go, w.chair, w.studio].map(x => x.toFixed(2)).join('・'));
    ok('布の 動く 量は 3〜5cm。そで・ズボンの はし（手袋・ブーツに 入る 所）と 手袋は 動かない', w.cloth.every(c => c.n >= 8 && c.mx > 3 && c.mx < 5 && c.end < .05 && c.glove === 0), w.cloth.map(c => `${c.n}まい ${f1(c.mx)}cm はし ${c.end.toFixed(2)}`).join('・'));
    ok('絵でも 服が 動く。風が 0 なら 画素は 1つも かわらない', res.pic.every(q => q.calm[0] === 0 && q.on[0] > 150 && q.move[0] > 150), res.pic.map(q => `${q.calm[0]}・${q.on[0]}・${q.move[0]}`).join('｜')); }
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
