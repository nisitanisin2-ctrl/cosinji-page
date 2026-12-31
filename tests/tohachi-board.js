#!/usr/bin/env node
// 東鉢ガイド（tohachi/）の スノーボードの 板の 特性（v815〜）を 数で たしかめる。
//   node tests/tohachi-board.js            … 約100秒
//   node tests/tohachi-board.js --write    … 基準（tohachi-board814.json）を、履歴に ある v814 から 作りなおす（場面の 表 SCENES を かえた とき だけ）
// 見る ことは 2つ：
//   ① はじめの 板（オールマイティ。どれも「ふつう」）は、特性を 入れる 前の 版（v814）と まったく 同じに すべる・動く・しなる（スノーボードの すべりは かえない 約束）。
//      「上体のひねり」と「体重移動」は 0% に して 比べる（100% でも 道・速さ・板が かわらない ことは tohachi-twist.js と tohachi-transfer.js で 見る）。
//      v843 で 頭の 向きと フリー1 の 腕を 作りなおした ので、頭と 腕は ここでは くらべない（tohachi-arms.js で 見る）。むねと 脚は、腕の 重さの つりあいで 動く ぶん（5° まで）は よい
//   ② 6つの 特性：硬さ（フレックス）・ねじれにくさ（トーション）・曲がる半径（サイドカーブ）・反り（ロッカー⇔キャンバー）・振動の吸収（ダンピング）・重さ（スイングウェイト）が、本当の 板と 同じ 向きに 効く
// スノーボードは 横すべりしながら 曲がるので、食いつきは「ずれる 量・速い ターンの 弧」に 出る。向きと「ふつう」との 差だけを 見る（細かい 値は きめない）。
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), cp = require('child_process'), B = require('./tohachi-body');
const ROOT = path.resolve(__dirname, '..'), REF = path.join(__dirname, 'tohachi-board814.json'), BASE = '53cfba5';
let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n), S = JSON.stringify;

// ① の 場面：slope＝坂の 急さ（°）・v＝はじめの 速さ（m/秒）・T＝片がわの ターンの 秒（0＝まっすぐ）・sec＝秒・snow＝新雪（cm）・bump・wave＝でこぼこ・jump・trick・swh（スイッチ）・down（転ぶ）＝秒
const SCENES = { ゆるい坂: { slope: 16, v: 11, T: 1.3, sec: 6 }, 急な坂: { slope: 32, v: 15, T: 1.2, sec: 6 }, でこぼこ: { slope: 22, v: 12, T: 1.1, bump: .35, wave: 11, sec: 5 }, 'とぶ・技・スイッチ': { slope: 24, v: 15, T: 1.2, jump: [1, 3.2, 5], trick: 3.45, swh: 5.1, sec: 7 }, 転ぶ: { slope: 20, v: 12, T: 1.2, down: 1.2, sec: 4.5 }, 新雪: { snow: 40, slope: 28, v: 11, T: 1.3, sec: 6 } };

// ── ページの 中で うごく ところ ──
async function kit() {   // 式の 坂・時計・さいころ を そろえる。画面の くりかえしは 止め、もう たのんで あった 1コマが すむまで 待つ（場面の 間に はさまると、雪の 小さな でこぼこの 位置が ずれる）
  if (window.__kit) return; const raf = window.requestAnimationFrame.bind(window), F = __fr.FR, M = __m3d, G = __fr, X0 = -880, Z0 = 2760; let T = 5e6, sd = 5; performance.now = () => T; Date.now = () => 1.79e12 + T; window.requestAnimationFrame = () => 0; await new Promise(r => raf(() => raf(r)));
  const K = window.__kit = { X0, Z0, seed() { sd = 5; Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; }; }, step() { T += 1000 / 60; M.step(1 / 60, 1); },
    still(v, n = 40) { for (let i = 0; i < n; i++) { G.tp(X0, Z0, 0); F.crash = null; F.hold = false; F.v = v; F.sx = F.sy = 0; F.sw = 0; __fr.TRK.on = 0; for (const k in F.prs) if (typeof F.prs[k] === 'number') F.prs[k] = 0; K.step(); } },
    hold(v, sx, n, cb) { for (let i = 0; i < n; i++) { F.crash = null; F.x = X0; F.z = Z0; F.h = 0; F.v = v; F.sx = sx; F.sy = 0; K.step(); if (cb) cb(i); } },
    ax(q, i) { const e = q.matrixWorld.elements, v = [e[i * 4], e[i * 4 + 1], e[i * 4 + 2]], l = Math.hypot(...v) || 1; return v.map(x => x / l); } };
}
// ふつうに すべる（前の 場面の なごりが 消えるまで 2.7秒 おちつかせて から）：1コマごとに [道 x,z・向き・速さ・ずれ・空中, 腰・むね・頭（上と 前）, うで・脚 8本, 板（上と 前）の 向き, 板の 先の 上がり cm, ねじれ °]
function run(o) {
  const F = __fr.FR, M = __m3d, G = __fr, R = M.rig(), Q = R.B, K = __kit, tn = Math.tan(o.slope * Math.PI / 180), sm = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); K.seed();
  window.__pl = (x, z) => { const d = z - K.Z0; return 1500 - tn * d + sm(d, 2, 14) * (o.bump || 0) * Math.sin(d * 2 * Math.PI / (o.wave || 14)); }; const g = G.ground, fall = (x, z) => Math.atan2(g(x - 15, z) - g(x + 15, z), g(x, z - 15) - g(x, z + 15));
  if (R.live) R.live(0);   // v850：ターンごとの 小さな ばらつきを 切って、もとの 形を v814 と 比べる（入れた ときの 大きさは tohachi-live.js）
  let top = Q.pelvis; while (top.parent) top = top.parent; const deck = () => R.gear()[0], ref = {};
  const read = () => { top.updateMatrixWorld(true); const v = [F.x - K.X0, F.z - K.Z0, wrap(F.h), F.v, F.skid || 0, F.air ? 1 : 0], m = deck(), p = m.geometry.attributes.position, u = m.userData.y0; for (const q of [Q.pelvis, Q.sp[2], Q.headG]) v.push(...K.ax(q, 1), ...K.ax(q, 2)); for (const q of [Q.uarm, Q.farm, Q.thigh, Q.shin]) for (const k of [0, 1]) v.push(...K.ax(q[k], 1)); v.push(...K.ax(m, 1), ...K.ax(m, 2));
    let b = 0, a = 0, c = 0; if (u) for (let j = 0; j < p.count; j++) { const z = p.getZ(j), d = p.getY(j) - u[j], x = p.getX(j); if (Math.abs(z) > .74) b = Math.max(b, d); if (z > .5) { a += x * d; c += x * x; } } v.push(b * 100, c ? Math.atan(a / c) * 180 / Math.PI : 0); return v; };
  K.hold(o.v, .6, 40); K.still(o.v, 160); const log = [], at = (a, t) => [].concat(a || []).some(q => Math.abs(q - t) < .005); let sg = 1, lt = -(o.T || 1) / 2, sx = 0;
  for (let i = 1; i <= Math.round(o.sec * 60); i++) { const t = i / 60, dw = wrap(fall(F.x, F.z) - F.h); if (o.T) { if (t - lt > o.T - 1e-6 || (t - lt > .35 && Math.abs(dw) > 1.4 && Math.sign(dw) === sg)) { sg = -sg; lt = t; } sx += (sg * .95 - sx) * (1 - Math.exp(-22 / 60)); }
    F.sx = Math.abs(sx) < .02 ? 0 : sx; F.sy = o.fy || 0; if (at(o.jump, t)) G.jump(1); if (at(o.trick, t)) G.trick(); if (at(o.swh, t)) G.swh(); if (at(o.down, t)) G.crash(['pole', F.x + Math.sin(F.h) * 1.2, F.z + Math.cos(F.h) * 1.2, .3]); if (!o.down) F.crash = null; K.step(); log.push(read()); }
  window.__pl = null; if (R.live) R.live(1); return log;
}
// 測る 台：場所と 速さを とめた まま 曲がる・切りかえる・とぶ（板の 力だけを くらべる）。o.snow＝新雪
function lab(o) {
  const F = __fr.FR, M = __m3d, G = __fr, R = M.rig(), K = __kit; K.seed(); window.__pl = (x, z) => 1500 - Math.tan(.24) * (z - K.Z0); const out = { r: {}, skid: {}, half: {}, swap: {}, pop: {}, hop: {}, chat: 0, high: {} };
  const turn = (v, sx) => { K.still(v); let w = 0, s = 0; K.hold(v, sx, 90, i => { if (i >= 50) { w += Math.abs(F.w) / 40; s += F.skid / 40; } }); return [v / w, s]; };
  if (o.snow) { K.still(6.5); let s = 0; K.hold(6.5, 0, 150, i => { if (i >= 90) s += (F.pw.f + F.pw.r) / 2 / 60; }); window.__pl = null; return { sink: s }; }
  for (const v of [5, 9, 13, 21]) { [out.r[v], out.skid[v]] = turn(v, 1); out.half[v] = turn(v, .5)[1]; }
  for (const v of [6, 14]) { K.still(v); K.hold(v, -1, 80); const w0 = F.w, L = []; let pop = 0, hop = 0; K.hold(v, 1, 80, () => { const q = M.rp(); L.push(F.w); pop = Math.max(pop, q.pop); hop = Math.max(hop, q.hop); }); const w1 = L[L.length - 1], n = L.findIndex(w => Math.abs(w - w0) > .8 * Math.abs(w1 - w0)), a = L[n - 1] ?? w0, k = w0 + .8 * (w1 - w0); out.swap[v] = (n + (k - a) / (L[n] - a)) / 60; out.pop[v] = pop; out.hop[v] = hop * 100; }
  K.still(20); K.hold(20, 1, 60, () => { out.chat = Math.max(out.chat, M.rp().chat || 0); });
  const deck = () => R.gear()[0], dy = (z0, z1) => { const m = deck(), g = m.geometry.attributes.position, u = m.userData.y0; let s = 0, n = 0; if (u) for (let j = 0; j < g.count; j++) { const z = Math.abs(g.getZ(j)); if (z < z0 || z > z1) continue; s += g.getY(j) - u[j]; n++; } return n ? s / n * 100 : 0; };
  // とぶ：まっすぐ・踏んで。いちばん 高い 所（雪から cm）、空中で 向きの かわる 量（°）、弓なり（まん中と 先の 差 cm。とんで 0.4秒 あと）
  for (const sx of [0, 1]) { K.still(14); K.hold(14, sx, 40); G.jump(1); let h0 = null, n = 0, hi = 0; for (let i = 0; i < 80; i++) { F.sx = 1; K.step(); if (F.air) { if (h0 === null) h0 = F.h; out.airTurn = Math.abs(F.h - h0) * 180 / Math.PI; hi = Math.max(hi, F.y - G.ground(F.x, F.z)); if (++n === 24) out.arch = dy(0, .06) - dy(.74, .8); } } out.high[sx] = hi * 100; }
  // 板の 形：いちばん 広い 先と 細い まん中の 差（mm）、先の 上がり（cm。しならない 形で）
  { const m = deck(), g = m.geometry.attributes.position, u = m.userData.y0, w = (z0, z1) => { let x = 0; for (let j = 0; j < g.count; j++) if (g.getZ(j) >= z0 && g.getZ(j) <= z1) x = Math.max(x, Math.abs(g.getX(j))); return x * 2000 * m.scale.x; }, h = (z0, z1) => { let y = -9, n = 0; for (let j = 0; j < g.count; j++) if (g.getZ(j) >= z0 && g.getZ(j) <= z1) { y = Math.max(y, u ? u[j] : g.getY(j)); n++; } return y * 100; }; out.cut = w(.4, .82) - w(-.08, .08); out.tip = h(.7, .82) - h(-.05, .05); out.mid = h(.36, .5) - h(-.05, .05); }
  // ふつうに 左右へ すべる：板の 先の 上がり（cm）と、先と 後ろの ねじれ（°）の 最大
  K.still(12); out.bend = out.twist = 0; let sg = 1, t = .6; const tw = () => { const m = deck(), g = m.geometry.attributes.position, u = m.userData.y0; if (!u) return 0; let a = 0, b = 0; for (let j = 0; j < g.count; j++) if (g.getZ(j) > .5) { const x = g.getX(j); a += x * (g.getY(j) - u[j]); b += x * x; } return Math.abs(Math.atan(a / b)) * 180 / Math.PI; };
  for (let i = 0; i < 300; i++) { if ((t -= 1 / 60) <= 0) { t = 1.3; sg = -sg; } F.sx = sg * .95; F.sy = 0; F.crash = null; K.step(); out.bend = Math.max(out.bend, dy(.74, .8) - dy(0, .06)); out.twist = Math.max(out.twist, tw()); }
  // 空中で 向きを 入れかえる（スイッチ）時間：とんで いる 間に 下の 雪を 6m さげて、長く とばせる
  K.still(14); K.hold(14, 0, 20); G.jump(1); window.__pl = (x, z) => 1494 - Math.tan(.24) * (z - K.Z0); for (let i = 0; i < 4; i++) K.step(); out.swh = G.swh() ? __fr.TRK.T : 0; const s0 = F.sw; for (let i = 0; i < 80; i++) K.step(); out.sw = F.sw !== s0;
  window.__pl = null; return out;
}

// ── 基準 ──
const EVERY = 15, SCALE = i => i < 2 ? 1000 : i === 2 ? 3000 : i === 3 ? 500 : i === 5 ? 1 : i < 5 ? 5000 : i < 54 ? 10000 : 1000;   // 道は mm、向きは 1/10000
const NUM = 56, pack = log => { const a = []; for (let i = EVERY - 1; i < log.length; i += EVERY) log[i].forEach((x, j) => a.push(Math.round(x * SCALE(j)))); return a; };
const LS = { povGear: 1, deck11_1: 0 }, LS0 = { ...LS, boardPose1: { free: { wring: 0, transfer: 0 } } };
async function runScenes(T) { const out = {}, dry = Object.entries(SCENES).filter(([, o]) => !o.snow), wet = Object.entries(SCENES).filter(([, o]) => o.snow); await B.many([dry.slice(0, 2), dry.slice(2, 4), dry.slice(4), wet].map(L => async () => { const p = await T.open({ snow: L[0][1].snow || 0, ls: LS0 }); await p.page.evaluate(kit); for (const [n, o] of L) out[n] = await p.page.evaluate(run, o); await p.close(); })); return out; }

if (process.argv[2] === '--write') (async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tohachi814-')); cp.execFileSync('sh', ['-c', `git -C "${ROOT}" archive ${BASE} tohachi | tar -x -C "${dir}"`]); const T = await B.start(dir), L = await runScenes(T); await T.stop();
  fs.writeFileSync(REF, `{\n"版":"v814（${BASE}）",\n"場面":{\n${Object.keys(SCENES).map(k => S(k) + ':' + S({ n: L[k][0].length, d: pack(L[k]) })).join(',\n')}\n}\n}\n`); console.log('書いた', path.relative(ROOT, REF), (fs.statSync(REF).size / 1024).toFixed(0) + 'KB', T.errs.length ? T.errs : ''); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
else if (process.argv[2] === '--lab') (async () => { const T = await B.start(), L = await B.many(process.argv.slice(3).map(q => async () => { const o = JSON.parse(q), p = await T.open({ snow: o.snow || 0, ls: LS }); await p.page.evaluate(kit); const u = await p.page.evaluate(B.setSpec, { gear: 1, ...o }), r = await p.page.evaluate(lab, { snow: o.snow }); await p.close(); return [q, u, r]; })); for (const x of L) console.log(S(x)); console.log(T.errs); await T.stop(); process.exit(0); })().catch(e => { console.error(e); process.exit(1); });
else (async () => {
  const T = await B.start(), t0 = Date.now(), ls = LS, page = async (o = {}) => { const p = await T.open({ snow: o.snow || 0, ls: { ...ls, ...o.ls } }); await p.page.evaluate(kit); p.set = v => p.page.evaluate(B.setSpec, { gear: 1, ...v }); return p; };
  const go = (list, snow) => async () => { const p = await page({ snow }), out = []; for (const q of list) { const u = await p.set({ reset: true, ...q }); out.push({ ...(await p.page.evaluate(lab, { snow })), ui: u }); } await p.close(); return out; };
  const V = (k, n) => ({ deck: 0, v: { [k]: n } }), names = ['基準', 'f1', 'f10', 't1', 't10', 'r5', 'r14', 'c1', 'c10', 'd1', 'd10', 'm1', 'm10'], specs = [{ deck: 0 }, ...names.slice(1).map(n => V(n[0], +n.slice(1)))], N = 4, part = i => specs.filter((_, k) => k % N === i);

  console.log('はじめの 板（オールマイティ）は、特性を 入れる 前の 版（v814）と 同じ');
  { const ref = JSON.parse(fs.readFileSync(REF, 'utf8')).場面, L = await runScenes(T); let n = 0, worst = 0;
    for (const k of Object.keys(SCENES)) { const a = ref[k].d, b = pack(L[k]), d = [0, 0, 0, 0, 0]; if (a.length !== b.length) { ok(k, false, `長さ ${a.length} と ${b.length}`); continue; } b.forEach((x, i) => { const j = i % NUM, e = Math.abs(x - a[i]) / SCALE(j), w = j < 2 ? 0 : j === 3 ? 1 : j >= 54 ? 3 : j >= 18 && j < 36 ? -1 : j >= 12 && j < 48 ? 4 : 2; if (w >= 0) d[w] = Math.max(d[w], e); }); n += a.length;
      ok(k, d[0] < .003 && d[1] < .005 && d[2] < .002 && d[3] < .01 && d[4] < .087, `ちがい：道 ${f(d[0] * 1000, 0)}mm・速さ ${f(d[1], 3)}m/秒・板と 腰の 向き ${f(d[2] * 57.3, 2)}°・しなりと ねじれ ${f(d[3], 2)}・むねと 脚 ${f(d[4] * 57.3, 1)}°`); } }

  const res = await B.many([0, 1, 2, 3].map(i => go(part(i))).concat([go([0, 1, 2, 3, 4, 5, 6].map(deck => ({ deck }))), go([{ deck: 0 }, V('c', 1), V('c', 10), { deck: 3 }, { deck: 5 }, { deck: 6 }], 40)])), M = {}; names.forEach((n, i) => { M[n] = res[i % N][Math.floor(i / N)]; });
  const Z = M.基準, K = res[N], W = res[N + 1], s = (L, n = 1) => L.map(x => f(x, n)).join('・');

  console.log('特性の つまみ（「ふつう」の 板と くらべる。小さい・ふつう・大きい の 順）');
  { const [a, b] = [M.f1, M.f10];
    ok('やわらかい 板は おそくても 小さく 曲がれ、速いと 弧が ふくらむ。硬い 板は その 反対', a.r[5] < Z.r[5] * .95 && b.r[5] > Z.r[5] * 1.05 && a.r[21] > Z.r[21] * 1.08 && b.r[21] < Z.r[21] * .99, `秒速5m ${s([a.r[5], Z.r[5], b.r[5]])}m／秒速21m ${s([a.r[21], Z.r[21], b.r[21]])}m`);
    ok('硬い 板は 切りかえで 強く はね返り、板ごと 浮く（4〜15cm）。ふつうの 板は 浮かない', b.pop[14] > Z.pop[14] * 1.8 && a.pop[14] < Z.pop[14] * .6 && b.hop[14] > 4 && b.hop[14] < 15 && Z.hop[14] < .05, `はね返り ${s([a, Z, b].map(x => x.pop[14] * 10))}・浮き ${s([a, Z, b].map(x => x.hop[14]))}cm`);
    ok('踏んで とぶと、硬い 板ほど 高く とべる（オーリー）', b.high[1] > Z.high[1] * 1.15 && a.high[1] < Z.high[1] * .92, `${s([a, Z, b].map(x => x.high[1]), 0)}cm`); ok('やわらかい 板ほど 大きく しなる', a.bend > Z.bend * 1.4 && b.bend < Z.bend * .7, `先の 上がり ${s([a.bend, Z.bend, b.bend])}cm`); }
  { const [a, b] = [M.t1, M.t10];
    ok('ねじれやすい 板は、おそい ときの 切りかえが 軽く、速いと 遅れる。ねじれにくい 板は その 反対', a.swap[6] < Z.swap[6] * .92 && b.swap[6] > Z.swap[6] * 1.1 && a.swap[14] > Z.swap[14] * 1.03 && b.swap[14] < Z.swap[14] * .97, `秒速6m ${s([a, Z, b].map(x => x.swap[6]), 2)}秒／秒速14m ${s([a, Z, b].map(x => x.swap[14]), 2)}秒`);
    ok('ねじれやすい 板は 軽く たおした ターンでも 少し ずれ、ねじれにくい 板は 速い ターンで ずれが へって 弧が しまる', a.half[13] > .1 && a.half[13] < .3 && Z.half[13] < .01 && b.half[13] < .01 && b.skid[13] < Z.skid[13] * .85 && a.skid[13] > Z.skid[13] * 1.15 && b.r[13] < Z.r[13] * .95 && a.r[13] > Z.r[13] * 1.05, `軽く ${s([a, Z, b].map(x => x.half[13] * 100), 0)}%／深く ${s([a, Z, b].map(x => x.skid[13] * 100), 0)}%・弧 ${s([a, Z, b].map(x => x.r[13]))}m`);
    ok('ターンの 間、ねじれやすい 板の 先は 大きく（10°まで）、ねじれにくい 板は 小さく ねじれて 見える', a.twist > Z.twist * 1.5 && a.twist < 10 && b.twist < Z.twist * .6, `${s([a, Z, b].map(x => x.twist))}°`); }
  { const [a, b] = [M.r5, M.r14];
    ok('曲がる 半径の 小さい 板は 小さな 弧、大きい 板は 大きな 弧', a.r[13] < Z.r[13] * .75 && b.r[13] > Z.r[13] * 1.4, `秒速13m ${s([a, Z, b].map(x => x.r[13]))}m`); ok('板の 形も かわる：半径の 小さい 板ほど くびれが 深く、よく しなる', a.cut > Z.cut * 1.3 && b.cut < Z.cut * .7 && a.bend > Z.bend && b.bend < Z.bend * .85, `先と まん中の はばの 差 ${s([a, Z, b].map(x => x.cut), 0)}mm・しなり ${s([a, Z, b].map(x => x.bend))}cm`); }
  { const [a, b] = [M.c1, M.c10];
    ok('ロッカーは おそい ときに すばやく 向きが かわり、軽い ターンで 少し ずれる。キャンバーは エッジが 食いつき、よく はね返る', a.swap[6] < Z.swap[6] * .92 && b.swap[6] > Z.swap[6] * 1.07 && a.half[13] > .05 && b.skid[13] < Z.skid[13] * .95 && b.pop[14] > Z.pop[14] * 1.2 && a.pop[14] < Z.pop[14] * .75 && b.hop[14] > 1, `切りかえ ${s([a, Z, b].map(x => x.swap[6]), 2)}秒・ずれ ${s([a, Z, b].map(x => x.skid[13] * 100), 0)}%・はね返り ${s([a, Z, b].map(x => x.pop[14] * 10))}`);
    ok('ロッカーは 先が 早くから 反り上がり、キャンバーは 空中で まん中が 弓なりに 浮く', a.tip > Z.tip + 2 && a.mid > .3 && Math.abs(b.tip - Z.tip) < .3 && b.arch > .4 && b.arch < 1.5 && Math.abs(Z.arch) < .3 && Math.abs(a.arch) < .3, `先の 高さ ${s([a, Z, b].map(x => x.tip))}cm・弓なり ${s([a, Z, b].map(x => x.arch))}cm`);
    ok('新雪では ロッカーが 早く 浮く', W[1].sink < W[0].sink - .05 && W[2].sink > W[0].sink + .04, `沈み（深さの 割合） ${s([W[1], W[0], W[2]].map(x => x.sink * 100), 0)}%`); }
  { const [a, b] = [M.d1, M.d10];
    ok('振動を 吸収しない 板は 速いと ふるえ、エッジが 流れて 弧が ふくらむ。おそい ときは かわらない', a.chat > .5 && Z.chat === 0 && b.chat === 0 && a.half[21] > Z.half[21] + .08 && b.half[21] < Z.half[21] - .05 && a.r[21] > Z.r[21] * 1.04 && b.r[21] < Z.r[21] * .97 && Math.abs(a.r[5] - Z.r[5]) < .02, `ふるえ ${s([a, Z, b].map(x => x.chat))}・軽い ターンの ずれ ${s([a, Z, b].map(x => x.half[21] * 100), 0)}%・弧 ${s([a, Z, b].map(x => x.r[21]))}m`);
    ok('よく 吸収する 板は はね返りが おだやか', b.pop[14] < Z.pop[14] * .85 && a.pop[14] > Z.pop[14], s([a, Z, b].map(x => x.pop[14] * 10))); }
  { const [a, b] = [M.m1, M.m10];
    ok('軽い 板は 切りかえも 空中も スイッチも すばやい。重い 板は ゆっくり', a.swap[14] < Z.swap[14] * .9 && b.swap[14] > Z.swap[14] * 1.12 && a.airTurn > Z.airTurn * 1.3 && b.airTurn < Z.airTurn * .7 && a.swh < Z.swh * .85 && b.swh > Z.swh * 1.08 && [a, Z, b].every(x => x.sw), `切りかえ ${s([a, Z, b].map(x => x.swap[14]), 2)}秒・空中の 向き ${s([a, Z, b].map(x => x.airTurn))}°・スイッチ ${s([a, Z, b].map(x => x.swh), 2)}秒`); }

  console.log('板の 種類（オールマイティ・大回り・小回り・レース・フリースタイル・パウダー・パウダーワイド）');
  { const r = v => s(K.map(x => x.r[v])), P = [W[5], W[4], W[0], W[3]];
    ok('小回り ＜ オールマイティ ＜ 大回り ＜ パウダー の 順に 弧が 大きい', K[2].r[13] < K[0].r[13] * .9 && K[1].r[13] > K[0].r[13] * 1.05 && [5, 6].every(i => K[i].r[13] > K[1].r[13]), `秒速13m ${r(13)}m`); ok('レースは おそいと 曲がりにくく、速いほど 弧が しまって いちばん ずれず、いちばん 強く はね返る', K[3].r[5] > K[0].r[5] * 1.25 && K[3].r[21] < K[0].r[21] * .95 && K.every((x, i) => i === 3 || (x.pop[14] < K[3].pop[14] && x.skid[13] > K[3].skid[13])), `秒速5m ${r(5)}m／秒速21m ${r(21)}m`);
    ok('フリースタイルは 切りかえと スイッチが いちばん はやい', K.every((x, i) => i === 4 || (x.swap[6] > K[4].swap[6] && x.swh > K[4].swh)), `切りかえ ${s(K.map(x => x.swap[6]), 2)}秒・スイッチ ${s(K.map(x => x.swh), 2)}秒`); ok('新雪は パウダーワイド・パウダー・オールマイティ・レースの 順に 早く 浮く', P.every((x, i) => !i || x.sink > P[i - 1].sink + .03), `沈み ${s(P.map(x => x.sink * 100), 0)}%`); }

  console.log('こわれない（いちばん 強い 組み合わせで とぶ・技・スイッチ・転ぶ・でこぼこ・新雪）');
  { const X = [{ f: 1, t: 1, r: 5, c: 1, d: 1, m: 1 }, { f: 10, t: 10, r: 14, c: 10, d: 1, m: 1 }, { f: 10, t: 1, r: 5, c: 10, d: 10, m: 10 }], L = await B.many(X.flatMap(v => [0, 40].map(snow => async () => { const p = await page({ snow, ls: { boardSpec: [v] } }), out = []; for (const o of [{ slope: 34, v: 15, T: 1.1, bump: .4, wave: 13, jump: [1, 3, 5], trick: 3.3, swh: 5.1, sec: 6.5 }, { slope: 24, v: 12, T: 1.2, down: 1.5, sec: 4 }]) out.push(await p.page.evaluate(run, o)); await p.close(); return out; }))), all = L.flat(2);
    ok('体・道・速さが いつも ふつうの 数（すべり続けて いる）', all.every(r => r.length === NUM && r.every(Number.isFinite)) && L.every(([a]) => Math.hypot(...a[a.length - 1].slice(0, 2)) > 15), all.length + 'コマ'); const b = Math.max(...all.map(r => r[NUM - 2])), t = Math.max(...all.map(r => Math.abs(r[NUM - 1]))); ok('いちばん やわらかく くびれが 深くても、しなりは 12cm・ねじれは 12° まで', b < 12 && t < 12, `${f(b)}cm・${f(t)}°`); }

  console.log('設定の 画面');
  { const p = await page(), a = await p.set({}); ok('はじめの 板は どれも ふつう（R8 m）', S(a.q) === '[5,5,8,5,5,5]' && !a.mine && a.info.startsWith('R8 m') && a.rb === 'ふつう' && a.keptB === null, a.txt.join('・'));
    const b = await p.set({ v: { f: 9, c: 2 } }), c = await p.set({ deck: 2 }), d = await p.set({ deck: 0 }), q0 = await p.set({ gear: 0 }), q1 = await p.set({ gear: 0, v: { m: 9 } }), e = await p.set({}); ok('かえた 値は その 板だけに 残る', b.mine && S(JSON.parse(b.keptB)[0]) === '{"f":9,"c":2}' && !c.mine && S(c.q) === '[6,6,6,7,5,4]' && S(d.q) === '[9,5,8,2,5,5]' && d.txt[3] === 'ロッカー 3', b.keptB);
    ok('スキーと スノーボードの 値は べつべつ', S(q0.q) === '[5,5,15,5,5,5]' && !q0.mine && q0.kept === null && S(q1.q) === '[5,5,15,5,5,9]' && S(e.q) === '[9,5,8,2,5,5]' && S(JSON.parse(e.keptB)[0]) === '{"f":9,"c":2}', S([q0.q, q1.q, e.q]));
    const n = await p.set({ v: { r: 6 } }); ok('さわった つまみの 説明が 出る', n.note.startsWith('曲がる半径（サイドカーブ）') && n.info.startsWith('R6 m'), n.note); const r = await p.set({ reset: true }); ok('「この板のもとの値にもどす」で もどる', S(r.q) === '[5,5,8,5,5,5]' && !r.mine && S(JSON.parse(r.keptB)[0]) === '{}'); await p.close();
    const [x, y, z, w] = await B.many([{ deck11_1: 3, boardSpec: [{ f: 2 }, 5, null, { f: 99, t: 'x', r: 13, zz: 1 }] }, { flex_1: 8, deck11_1: 2 }, { flex_1: 5, deck11_1: 3 }, { flex_1: 8, boardSpec: [{}, {}, {}, {}, {}, {}, {}] }].map(l => async () => { const p = await page({ ls: l }), o = await p.set({}), k = l.flex_1 === 8 && l.deck11_1 ? await p.set({ deck: 0 }) : null; await p.close(); return [o.q, k && k.q].map(v => S(v)); }));
    ok('開き直しても 残る・おかしな 値は 使わない', x[0] === '[9,9,13,9,8,7]', x[0]); ok('前の「板の硬さ」は、使って いた 板に 1回だけ うつる（はじめの 5 の ままなら うつさない）', y[0] === '[8,6,6,7,5,4]' && y[1] === '[5,5,8,5,5,5]' && z[0] === '[9,9,11,9,8,7]' && w[0] === '[5,5,8,5,5,5]', [...y, z[0], w[0]].join(' ')); }

  console.log('リプレイ');
  { const p = await page({ ls: { deck11_1: 2 } }); await p.set({ v: { c: 1, r: 12, f: 9 } }); await p.page.evaluate(() => { const C = __rp.REC; C.n = 0; C.t = 0; C.acc = 0; C.cut = true; }); await p.page.evaluate(run, { slope: 20, v: 12, T: 1.2, sec: 4 }); const r = await p.page.evaluate(() => { window.__R = __rp.fromRec(); return __R && [__R.bd, __R.ski]; }); await p.set({ deck: 0 });
    const v = await p.page.evaluate(async () => { const L = [__fr.ski()], look = () => { __rp.seek(1); __kit.step(); __kit.step(); L.push(__fr.ski()); }; if (__rp.open(__R) === false) return null; look(); __rp.close(); L.push(__fr.ski()); __R.name = 'x'; await __rp.save(__R); await __rp.q(); const m = Object.assign({}, (await __rp.list())[0]); L.push(m.bd); delete m.bd; await __rp.play(m); look(); __rp.close(); L.push(__fr.ski()); return L; });
    ok('すべった ときの 板と 特性で 見せる。閉じると いまの 板に もどる', S(r) === '[[2,9,6,12,1,5,4],null]' && v && S(v[0][0]) === '[5,5,8,5,5,5]' && S(v[1][0]) === '[9,6,12,1,5,4]' && v[1][1] !== v[0][1] && S(v[2]) === S(v[0]) && S(v[3]) === S(r[0]), S([r, v && v.slice(0, 4)])); ok('前の 版の 記録（硬さだけ）は、ふつうの 板に その 硬さを 入れて 見せる', v && S(v[4][0]) === '[9,5,8,5,5,5]' && S(v[5]) === S(v[0]), S(v && v[4])); await p.close(); }

  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
