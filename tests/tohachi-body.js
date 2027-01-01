// 東鉢ガイド（tohachi/）の スキーの テストの 道具（v812〜）。tohachi-form.js・tohachi-steep.js・tohachi-ski.js が 使う。
//   node tests/tohachi-body.js --write   … 基準（tohachi-ski795.json）を v795 から 作りなおす（場面の 表 SCENES を かえたとき だけ。約1分）
//
// なぜ v795 と くらべるのか
//   スキーの 体の 動きと 設定は「v795（12月22日の 版）の 時に もどす」と 決まった（v797〜v811 で かえた フォームは どれも 不自然 だった）。
//   だから 目標は 角度の 良し悪しでは なく「v795 と 同じに 動く こと」。v795 の ファイルは この リポジトリの 履歴（BASE）に あるので、基準は いつでも 同じ ものを 作りなおせる。
//
// どう くらべるか
//   地面は 式で 作った 坂（SCENES）。山の データや 木の 場所を かえても、機械の はやさが ちがっても、同じ すべりに なる。
//   人の 指の ように 左右を 押しかえて すべり、体の 20の 向き（腰・むね・頭・うで・ストック・脚・板）を 1コマ（1/60秒）ずつ 読む。
//   配る ファイルは かえず、テストが 読みこむ とき だけ PATCH の 行を 書きかえる。map3d.js の その 行を かえたら、ここも 直す（見つからない ときは テストが 止まる）。
'use strict';
const path = require('path'), fs = require('fs'), http = require('http'), os = require('os'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..'), REF = path.join(__dirname, 'tohachi-ski795.json'), BASE = '092ce1b', D = 180 / Math.PI;
const CHROME = [process.env.CHROMIUM, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
let chromium;
try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { console.error('Playwright が見つかりません。'); process.exit(2); } }

const STYLE = { 基本: 2, 技術選: 3, レース: 7, ボーゲン: 11 };   // 滑り方の 番号（armNo）
// 場面：slope＝坂の 急さ（°。画面の 山は 本当の 1.35倍 急なので、48° が 本当の 40° くらい）・v＝はじめの 速さ（m/秒）・T＝片がわの ターンの 秒（0＝まっすぐ）・sec＝秒・snow＝新雪（cm）
//   bump・wave＝でこぼこの 高さと 間かく（m）、gully＝＋は 沢・−は 尾根（横へ 1m で 何m 上がるか）、up＝その 先で 登りに かわる 所（m）、fy＝前（＋）・うしろ（−）、jump・trick・down＝とぶ・技・転ぶ 秒（支柱に 当たる ふつうの 転び。木の 転びは v874〜 みじかく、tohachi-treerun.js で 見る）
const all = ['基本', '技術選', 'レース', 'ボーゲン'], SCENES = {
  form: { ゆるい坂: { on: all, slope: 16, v: 11, T: 1.3, sec: 6 }, 急な坂: { on: all, slope: 30, v: 14, T: 1.2, sec: 6 }, でこぼこ: { on: all, slope: 22, v: 12, T: 1.1, bump: .35, wave: 11, sec: 5 }, 新雪: { on: all, snow: 40, slope: 28, v: 11, T: 1.3, sec: 6 },
    まっすぐ: { on: ['基本'], slope: 18, v: 12, T: 0, sec: 3 }, 出だし: { on: ['基本'], slope: 3, v: 0, T: 0, sec: 5 }, しゃがむ: { on: ['基本'], slope: 20, v: 14, T: 1.2, fy: 1, sec: 4 }, 止まる: { on: ['基本'], slope: 20, v: 14, T: 0, fy: -1, sec: 4 }, とぶ: { on: ['基本'], slope: 24, v: 15, T: 1.2, jump: [1, 3.2], trick: 3.45, sec: 5.5 }, 転ぶ: { on: ['基本'], slope: 20, v: 12, T: 1.2, down: 1.2, sec: 5 } },
  steep: { とても急: { on: all, slope: 48, v: 12, T: 1.2, sec: 6 }, 'とても急で でこぼこ': { on: all, slope: 46, v: 12, T: 1.1, bump: .8, wave: 17, sec: 6 }, 沢: { on: ['基本', '技術選'], slope: 40, v: 12, T: 1.2, gully: .7, sec: 6 }, 尾根: { on: ['基本', '技術選'], slope: 40, v: 12, T: 1.2, gully: -.6, sec: 6 }, '登りの かべ': { on: ['基本'], slope: 30, v: 15, T: 1.2, up: 40, sec: 5 },
    'とても急な 新雪': { on: all, snow: 40, slope: 46, v: 11, T: 1.2, bump: .6, wave: 19, sec: 6 } },
};
const EVERY = 15;                                          // 基準に のこす コマの 間かく（1秒に 4つ。あいだの コマは「1コマの 動き」で 見る）
const PATCH = [
  ['hAt=(x,z)=>(elev(x/M+W2,z/M+H2)-hmin)*EX', 'hAt=(x,z)=>window.__pl?window.__pl(x,z):(elev(x/M+W2,z/M+H2)-hmin)*EX'],
  ['const hMesh=(x,z)=>(elevT(x/M+W2,z/M+H2)-hmin)*EX;', 'const hMesh=(x,z)=>window.__pl?window.__pl(x,z):(elevT(x/M+W2,z/M+H2)-hmin)*EX;'],
  ['function frHit(X,Z,Y){ ', 'function frHit(X,Z,Y){ if(window.__pl) return null; '],
  ['  function pwAt(x,z){\n', '  function pwAt(x,z){ if(window.__pl) return pwDepth.value;\n'],
  ['window.__fr={FR,TRK,', 'window.__fr={crash:p=>frCrash(p),FR,TRK,'],                // 転ぶ ところも くらべる
];
// 新雪で 速く なりすぎない ための 抵抗（v805。tohachi-powder.js が 見る）は v795 には ない。形だけを くらべる ときは 0 に して、同じ 速さで すべらせる
const SOFT = [['const PWL=[.3,.14,5.5];', 'const PWL=[0,0,5.5];'], ['Math.sqrt(area*(bd?1.62:2))', 'Math.sqrt(area*(bd?1.62:1))']];

// ── ページの 中で うごく ところ ──
const NAMES = ['腰', '腰の前', 'むね', 'むねの前', '頭', '頭の前', '左上うで', '右上うで', '左下うで', '右下うで', '左ストック', '右ストック', '左もも', '右もも', '左すね', '右すね', '左板', '右板', '左板の面', '右板の面'];
function ride(o) {   // 1コマごとに [20の 向き（x,y,z）…, x, z, 向き, 速さ, 空中, 左ひざ, 右ひざ, 時刻] を かえす。ひざ＝足首と ももの つけ根を むすぶ 線から 外へ 何cm か
  const F = window.__fr.FR, M = window.__m3d, G = window.__fr, R = M.rig(), B = R.SB, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), X0 = -880, Z0 = 2760, tn = Math.tan(o.slope * Math.PI / 180), sm = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  if (!window.__clk) { let T = 5e6; window.__clk = () => { T += 1000 / 60; }; performance.now = () => T; Date.now = () => 1.79e12 + T; window.requestAnimationFrame = () => 0; }                       // 時計も 1コマ＝1/60秒で 進める
  if (G.up) G.up(o.up && !o.now ? 0 : 1);   // 「登りの かべ」は 登りの 直し（v821）だけを 切って v795 と 比べる。いまの 登りは now:1
  if (R.live) R.live(o.live ? 1 : 0);      // v850：ターンごとの 小さな ばらつきと 左右の 足の 別々の 動きを 切って、もとの 形を v795 と 比べる。入れた ときの 大きさは live:1（tohachi-live.js が 見る）
  let sd = 5; Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
  window.__pl = (x, z) => { const d = z - Z0, u = x - X0; let h = 1500 - tn * d; if (o.up && d > o.up) { const e = d - o.up, k = Math.min(e, 14); h += (tn + .35) * (k * k / 28 + e - k); } return h + sm(d, 2, 14) * ((o.bump || 0) * Math.sin(d * 2 * Math.PI / (o.wave || 14)) + (o.gully || 0) * Math.min(12, Math.sqrt(4 + u * u) - 2)); };
  const g = G.ground, fall = (x, z) => Math.atan2(g(x - 15, z) - g(x + 15, z), g(x, z - 15) - g(x, z + 15)), step = () => { window.__clk(); M.step(1 / 60, 1); };
  let top = B.pelvis; while (top.parent) top = top.parent; const two = f => [f(0), f(1)], skis = two(k => { let s = R.boots().ski[k]; while (s.parent !== B.thigh[k].parent) s = s.parent; return s; });
  const ax = (q, i) => { const e = q.matrixWorld.elements, v = [e[i * 4], e[i * 4 + 1], e[i * 4 + 2]], l = Math.hypot(...v) || 1; return v.map(x => x / l); }, pt = (q, y) => { const e = q.matrixWorld.elements; return [e[4] * y + e[12], e[5] * y + e[13], e[6] * y + e[14]]; }, sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const knee = k => { if (!B.LT) return 0; const h = pt(B.thigh[k], -B.LT / 2), n = pt(B.thigh[k], B.LT / 2), a = pt(B.shin[k], B.LS / 2), d = sub(h, a), v = sub(n, a), t = dot(v, d) / dot(d, d); return (k ? -1 : 1) * dot(v.map((x, i) => x - d[i] * t), ax(skis[k], 0)) * 100; };
  const read = () => { top.updateMatrixWorld(true); const v = []; for (const q of [B.pelvis, B.sp[2], B.headG]) v.push(...ax(q, 1), ...ax(q, 2)); for (const p of [B.uarm, B.farm, B.pole, B.thigh, B.shin]) for (const k of [0, 1]) v.push(...ax(p[k], 1)); for (const i of [2, 1]) for (const k of [0, 1]) v.push(...ax(skis[k], i)); return v.concat(F.x - X0, F.z - Z0, F.h, F.v, F.air ? 1 : 0, knee(0), knee(1), window.__rp.REC.t); };
  // ズボンの 布と 板の しなり（v813。o.cloth の とき だけ）：コマごとに [外の 板の 先の 上がり cm, 内の 板, ブーツの 筒が 布から 出る 量 cm（0より 小さい＝布の 中）, 布の 前の 向きが 脚の まわりに 回った 角度]
  const N = 20, inv = (o, p) => { const e = o.matrixWorld.elements, d = [p[0] - e[12], p[1] - e[13], p[2] - e[14]]; return [0, 1, 2].map(i => (d[0] * e[i * 4] + d[1] * e[i * 4 + 1] + d[2] * e[i * 4 + 2]) / (e[i * 4] ** 2 + e[i * 4 + 1] ** 2 + e[i * 4 + 2] ** 2)); }, out3 = (o, g, j) => { const e = o.matrixWorld.elements, x = g.getX(j), y = g.getY(j), z = g.getZ(j); return [0, 1, 2].map(i => e[i] * x + e[i + 4] * y + e[i + 8] * z + e[i + 12]); };
  let tube = null; const tubes = () => two(k => { const g = B.shin[k].geometry.attributes.position, L = []; for (let j = 0; (j + 1) * N <= g.count; j++) { const a = Array.from({ length: N }, (_, i) => { const q = j * N + i; return [g.getY(q), Math.hypot(g.getX(q), g.getZ(q))]; }), y = a.reduce((s, p) => s + p[0] / N, 0); if (L.length && y < L[L.length - 1].y) break; L.push({ y, a }); } return L; });   // すねの 布：足の 先へ むかう 輪（20点ずつ）の [高さ, 半径]。すそは 毎回 ブーツに 合わせて 動く（v829）ので、コマごとに 読む
  const rim = (k, p) => { const L = tube[k], i = (Math.round(Math.atan2(p[0], p[2]) / 2 / Math.PI * N) + N) % N; let j = 1; while (j < L.length && L[j].a[i][0] < p[1]) j++; if (j >= L.length || p[1] < L[0].a[i][0]) return null; const [y0, r0] = L[j - 1].a[i], [y1, r1] = L[j].a[i]; return r0 + (r1 - r0) * (p[1] - y0) / Math.max(1e-6, y1 - y0); }, was = [null, null];
  const cloth = () => { tube = tubes(); let out = -99, turn = 0; const tip = two(k => { const m = skis[k].children.find(c => c.isMesh), g = m.geometry.attributes.position, u = m.userData.y0; let t = 0; if (u) for (let j = 0; j < g.count; j++) t = Math.max(t, g.getY(j) - u[j]); return t * 100; });
    for (const k of [0, 1]) { for (const m of R.boots().ski[k].userData.cuff.children) { const g = m.geometry.attributes.position; for (let j = 0; j < g.count; j++) { const p = inv(B.shin[k], out3(m, g, j)), r = rim(k, p); if (r !== null) out = Math.max(out, (Math.hypot(p[0], p[2]) - r) * 100); } }
      const y = ax(B.shin[k], 1), z = ax(B.shin[k], 2), w = was[k]; if (w) { const t = sub(w.z, y.map(v => v * dot(w.z, y))), c = [t[1] * z[2] - t[2] * z[1], t[2] * z[0] - t[0] * z[2], t[0] * z[1] - t[1] * z[0]]; turn = Math.max(turn, Math.abs(Math.atan2(dot(c, y), dot(t, z))) * 180 / Math.PI); } was[k] = { y, z }; }
    return [Math.max(...tip), Math.min(...tip), out, turn]; }, clo = [];
  for (let i = 0; i < 40; i++) { G.tp(X0, Z0, 0); F.crash = null; F.hold = false; F.v = o.v; F.sx = F.sy = 0; for (const k in F.prs) if (typeof F.prs[k] === 'number') F.prs[k] = 0; step(); }                     // 前の すべりの なごりを 消す
  if (o.rec) { const C = window.__rp.REC; C.n = 0; C.t = 0; C.acc = 0; C.cut = true; }
  const log = [], at = (a, t) => [].concat(a || []).some(q => Math.abs(q - t) < .005); let sg = 1, lt = -(o.T || 1) / 2, sx = 0;
  for (let i = 1; i <= Math.round(o.sec * 60); i++) { const t = i / 60, dw = wrap(fall(F.x, F.z) - F.h);
    if (o.T) { if (t - lt > o.T - 1e-6 || (t - lt > .35 && Math.abs(dw) > 1.4 && Math.sign(dw) === sg)) { sg = -sg; lt = t; } sx += (sg * .95 - sx) * (1 - Math.exp(-22 / 60)); }                               // 谷から はなれすぎたら はやめに 押しかえる
    F.sx = Math.abs(sx) < .02 ? 0 : sx; F.sy = o.fy || 0; if (at(o.jump, t)) G.jump(1); if (at(o.trick, t)) G.trick(); if (at(o.down, t)) G.crash(['pole', F.x + Math.sin(F.h) * 1.2, F.z + Math.cos(F.h) * 1.2, .3]); if (!o.down) F.crash = null; step(); log.push(read()); if (o.cloth) clo.push(cloth()); }
  const res = { log, cloth: clo }; if (o.rec) { const P = window.__rp, C = P.fromRec(); res.rep = []; if (C && P.open(C) !== false) { P.seek(0); P.RPL.play = true; for (let i = 0; i < o.sec * 60 && P.RPL.T < C.dur - .05; i++) { step(); const r = read(); r[r.length - 1] = P.RPL.T + C.t0; res.rep.push(r); } P.close(); } }
  window.__pl = null; return res;
}
// 「すべりの設定」の フォームの つまみを ぜんぶ 読む：滑り方ごとに [組, 名前, いちばん 小さい, いちばん 大きい, はじめの 値の 文字]
async function readForm() {
  const wait = ms => new Promise(r => setTimeout(r, ms)), $$ = s => [...document.querySelectorAll(s)], out = {}; document.querySelector('#mmStudio').click(); await wait(200); document.querySelector('#stTabs [data-t="form"]').click(); await wait(150);
  const st = document.querySelector('#stStyle'), rows = (box, tab) => $$(box + ' .brow').map(r => { const e = r.querySelector('input[type=range]'), o = r.querySelector('output,b,.brow-v') || r.lastElementChild; return [tab, r.firstElementChild.textContent.trim(), +e.min, +e.max, o.textContent.trim()]; });
  for (let i = 0; i < st.options.length; i++) { st.selectedIndex = i; st.dispatchEvent(new Event('change', { bubbles: true })); await wait(80); const f = document.querySelector('#fmFold'); if (f) f.open = true; await wait(120); const L = rows('#fmMain', 'いつも'); for (const b of $$('#fmSub button')) { if (b.classList.contains('armpk-b')) continue; b.click(); await wait(20); L.push(...rows('#fmSub', b.textContent.trim())); } out[st.options[i].textContent.trim()] = L; }
  document.querySelector('#stExit').click(); return out;
}
// 人と 同じ 道すじで つまみを 動かす：{ つまみの 名前: 値 }
async function put(vals) {
  const wait = ms => new Promise(r => setTimeout(r, ms)); document.querySelector('#mmStudio').click(); await wait(200); document.querySelector('#stTabs [data-t="form"]').click(); await wait(150); const out = {};
  for (const [n, v] of Object.entries(vals)) { const r = [...document.querySelectorAll('#fmMain .brow')].find(r => r.firstElementChild.textContent.trim() === n); if (!r) throw new Error('つまみが ない：' + n); const e = r.querySelector('input[type=range]'); e.value = v; for (const k of ['input', 'change']) e.dispatchEvent(new Event(k, { bubbles: true })); out[n] = +e.value; }
  document.querySelector('#stExit').click(); await wait(100); return out;
}

// 人と 同じ 道すじで「板の特性」の つまみを 動かす（gear＝0 スキー・1 スノーボード、deck＝板の 番号、v＝{ f: 1 … }、reset＝もとの 値に もどす）。いまの 値を かえす
async function setSpec(o) {
  const $ = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)); if (!$('#studio').open) { $('#mmStudio').click(); await wait(80); } $('#stTabs [data-t="gear"]').click(); if (o.gear != null && $(`#stGear [data-v="${o.gear}"]`).getAttribute('aria-pressed') !== 'true') { $(`#stGear [data-v="${o.gear}"]`).click(); await wait(40); }
  const sel = $('#stDeck'); if (o.deck != null && sel.selectedIndex !== o.deck) { sel.selectedIndex = o.deck; sel.dispatchEvent(new Event('change', { bubbles: true })); } $('#stSpec').open = true;
  if (o.reset && !$('#stSpecR').disabled) $('#stSpecR').click();
  for (const [k, v] of Object.entries(o.v || {})) { const r = $(`#stSpecL input[data-k="${k}"]`); r.value = v; for (const e of ['input', 'change']) r.dispatchEvent(new Event(e, { bubbles: true })); }
  const out = { q: ['f', 't', 'r', 'c', 'd', 'm'].map(k => +$(`#stSpecL input[data-k="${k}"]`).value), txt: [...document.querySelectorAll('#stSpecL output')].map(e => e.textContent), mine: $('#stSpec').classList.contains('mine'), note: $('#stSpecN').textContent, info: $('#stInfo').textContent, kept: localStorage.getItem('tohachi_skiSpec'), keptB: localStorage.getItem('tohachi_boardSpec'), rb: $('.sp-rb output').textContent };
  $('#stExit').click(); await wait(30); return out;
}

// ── 計算 ──
const NV = NAMES.length, dir = (r, j) => r.slice(j * 3, j * 3 + 3), ang = (a, b) => D * Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]; };
const jerk = log => NAMES.map((_, j) => { let m = 0; for (let i = 1; i < log.length; i++) m = Math.max(m, ang(dir(log[i - 1], j), dir(log[i], j))); return Math.round(m * 10); });       // 1コマで いちばん 大きく 動いた 角度（0.1°）
function pack(log) {   // 基準：向き 1つを 0.1° の 数 2つ（方角・上下）に、道は cm に して、短い 文字に つめる
  const a = []; for (let i = EVERY - 1; i < log.length; i += EVERY) { const r = log[i]; for (let j = 0; j < NV; j++) { const [x, y, z] = dir(r, j); a.push(Math.round(Math.atan2(x, z) * D * 10), Math.round(Math.asin(Math.max(-1, Math.min(1, y))) * D * 10)); } const p = r.slice(NV * 3); a.push(Math.round(p[0] * 100), Math.round(p[1] * 100), Math.round(wrap(p[2]) * D * 10), Math.round(p[3] * 100), p[4]); }
  const b = Buffer.alloc(a.length * 2); a.forEach((v, i) => b.writeInt16LE(Math.max(-32768, Math.min(32767, v)), i * 2)); return { p: b.toString('base64'), j: jerk(log) };
}
function unpack(s) {
  const b = Buffer.from(s, 'base64'), W = NV * 2 + 5, out = []; for (let i = 0; i < b.length / 2 / W; i++) { const q = n => b.readInt16LE((i * W + n) * 2), r = []; for (let j = 0; j < NV; j++) { const a = q(j * 2) / 10 / D, e = q(j * 2 + 1) / 10 / D; r.push(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); } r.push(q(NV * 2) / 100, q(NV * 2 + 1) / 100, q(NV * 2 + 2) / 10 / D, q(NV * 2 + 3) / 100, q(NV * 2 + 4)); out.push(r); }
  return out;
}
const LEG = NAMES.map((n, i) => /もも|すね/.test(n) ? i : -1).filter(i => i >= 0), REST = NAMES.map((_, i) => i).filter(i => !LEG.includes(i));
function diff(ref, log) {   // 基準との ちがい：path＝道（m）、v＝速さ（m/秒）、rest＝腰・上体・頭・うで・ストック・板の いちばん 大きい ちがい（°）、leg＝脚、jerk＝1コマの 動きが 基準より ふえた 分（°）
  const R = unpack(ref.p), S = R.map((_, i) => log[(i + 1) * EVERY - 1]), P = NV * 3, big = L => { let m = 0, w = ''; for (const j of L) R.forEach((r, i) => { const a = ang(dir(r, j), dir(S[i], j)); if (a > m) { m = a; w = `${NAMES[j]} ${((i + 1) * EVERY / 60).toFixed(1)}秒`; } }); return [m, w]; };
  const j = jerk(log); return { n: R.length, path: Math.max(...R.map((r, i) => Math.hypot(r[P] - S[i][P], r[P + 1] - S[i][P + 1]))), v: Math.max(...R.map((r, i) => Math.abs(r[P + 3] - S[i][P + 3]))), rest: big(REST), leg: big(LEG), mid: pct(R.flatMap((r, i) => NAMES.map((_, k) => ang(dir(r, k), dir(S[i], k)))), .5), jerk: Math.max(...j.map((x, k) => x - ref.j[k])) / 10, bad: log.flat().filter(x => !Number.isFinite(x)).length };
}

// ── 出す・開く ──
function serve(root) {   // root の ファイルを そのまま 出す
  const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
  return new Promise(ok => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.normalize(path.join(root, p));
      if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1', () => ok(s)); });
}
async function start(root = ROOT) {
  const srv = await serve(root), url = `http://127.0.0.1:${srv.address().port}/`, errs = [], old = root !== ROOT, src = fs.readFileSync(path.join(root, 'tohachi/map3d.js'), 'utf8');
  const swap = list => list.reduce((s, [a, b]) => { if (s.split(a).length !== 2) throw new Error('テストが 書きかえる 行が map3d.js に 1つだけ ない：' + a.slice(0, 50)); return s.replace(a, () => b); }, src), flat = swap(PATCH), soft = old ? flat : SOFT.reduce((s, [a, b]) => { if (s.split(a).length !== 2) throw new Error('テストが 書きかえる 行が map3d.js に 1つだけ ない：' + a); return s.replace(a, () => b); }, flat);
  const br = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async ({ style = '基本', snow = 0, ls = {}, draw = false } = {}) => {   // style＝滑り方、snow＝新雪の 深さ（cm）、ls＝ほかの 設定、draw＝絵も 描く（おそい。tohachi-tree.js）
    const ctx = await br.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block' }), page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message));
    await page.route(u => !u.href.startsWith(url), r => r.abort());                       // 外へは つながない
    await page.route('**/map3d.js*', r => r.fulfill({ contentType: 'text/javascript', body: soft }));   // サービスワーカーは 止めて おく（機械が いそがしいと、書きかえて いない ファイルを 先に 出して しまう）
    await page.addInitScript(o => { try { if (!localStorage.getItem('tohachi_test')) for (const [k, v] of Object.entries(o)) if (v !== null) localStorage.setItem('tohachi_' + k, JSON.stringify(v)); localStorage.setItem('tohachi_test', '1'); } catch (_) {} }, { povGear: 0, povCam: 1, powder12: snow, powderKind40: 2, mountainDetail: 0, armNo: STYLE[style], legForm: 5, frTold: true, rpTold2: true, ...ls });
    await page.goto(url + 'tohachi/?dbg3d#map', { waitUntil: 'commit' }); await page.waitForFunction(() => window.__m3d && window.__fr && window.__rp && window.__m3d.ed().ext && window.__m3d.ed().sharp, null, { timeout: 90000 });
    await page.evaluate(async draw => { if (!draw) for (const G of [WebGL2RenderingContext, WebGLRenderingContext]) for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (G.prototype[n]) G.prototype[n] = () => {}; __m3d.freeze(true); __fr.start(); await new Promise(r => setTimeout(r, 300)); __m3d.freeze(true); __m3d.step(0, 1); __m3d.step(1 / 60, 2); }, draw);   // 絵は 描かない（計算だけ）。0秒の 1コマ＝体の つりあいの 計算を ここで 始めさせる（v815。機械の いそがしさで 始まりが 1コマ ずれ、雪の 小さな でこぼこの 位置が ちがって いた）。さいごの 2コマ＝出発の 場所で かならず 立たせてから 始める（いそがしい 機械では 300ms の 間に 1コマも 進まない ことが あり、始めの 頭の 向きが ちがって しまう）
    return { page, ride: o => page.evaluate(ride, o), form: () => page.evaluate(readForm), put: v => page.evaluate(put, v), store: k => page.evaluate(k => JSON.parse(localStorage.getItem('tohachi_' + k)), k), close: () => ctx.close() };
  };
  return { open, errs, stop: async () => { await br.close(); srv.close(); } };
}
// 仕事を n こずつ いっしょに 進める
async function many(jobs, n = 4) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k](); } })); return out; }
// v883・v884：はじめの 形を 利用者の 希望で かえた（基本：足の 開き 32cm・山足の ひざ −6cm。技術選・レース：倒しこみや 腕を 控えめに）。v795 と くらべる ときは、v795 の 値を つまみに 入れて おく（新しい はじめの 値は tohachi-zoom.js が 見る）
const V795 = { armAdj: { 2: { f: 36, kneeI: 0 }, 3: { a: [12, 44, 48, 42], u: 25, k: 12, counter: 10, bank: 17, lead: 3, wing: 65, touch: 55, poleOut: 54 }, 7: { a: [-33, 40, 36, -9], u: 28, k: 14, pitch: 7, height: -3, lead: 4, counter: 8, bank: 20, wing: 42, touch: 46, look: 6 } } };
// 場面を ぜんぶ すべる：{ '基本・ゆるい坂': 1コマごとの 記録 }。滑り方と 新雪の 深さが 同じ ものは 1つの ページで 続けて すべる（順番も 基準と 同じ）
async function runAll(T, set) {
  const G = {}; for (const [n, o] of Object.entries(SCENES[set])) for (const s of o.on) (G[s + '|' + (o.snow || 0)] ||= []).push([`${s}・${n}`, o]); const out = {};
  await many(Object.entries(G).map(([k, L]) => async () => { const [style, snow] = k.split('|'), p = await T.open({ style, snow: +snow, ls: V795 }); for (const [n, o] of L) out[n] = (await p.ride(o)).log; await p.close(); })); return out;
}
module.exports = { start, serve, runAll, many, setSpec, diff, jerk, pct, ang, dir, wrap, readRef: () => JSON.parse(fs.readFileSync(REF, 'utf8')), SCENES, STYLE, NAMES, NV, LEG, REST, V795, D };

if (require.main === module) (async () => {   // 基準を 作りなおす
  if (process.argv[2] !== '--write') { console.log('これは 道具です。たしかめるのは tohachi-form.js と tohachi-steep.js。基準の 作りなおしは --write'); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tohachi795-')); cp.execFileSync('sh', ['-c', `git -C "${ROOT}" archive ${BASE} tohachi | tar -x -C "${dir}"`]);
  const T = await start(dir), out = { 版: `v795（${BASE}）`, 場面: {} }; for (const set of Object.keys(SCENES)) for (const [n, log] of Object.entries(await runAll(T, set))) out.場面[n] = pack(log);
  const p = await T.open(); out.つまみ = await p.form(); await T.stop(); out.場面 = Object.fromEntries(Object.entries(out.場面).sort(([a], [b]) => a < b ? -1 : 1));
  const js = (o, d) => JSON.stringify(o); fs.writeFileSync(REF, `{\n"版":${js(out.版)},\n"場面":{\n${Object.entries(out.場面).map(([k, v]) => js(k) + ':' + js(v)).join(',\n')}\n},\n"つまみ":{\n${Object.entries(out.つまみ).map(([k, v]) => js(k) + ':' + js(v)).join(',\n')}\n}\n}\n`);
  console.log('書いた', path.relative(ROOT, REF), Object.keys(out.場面).length + '場面', Object.values(out.つまみ).map(v => v.length).join('・') + 'この つまみ', (fs.statSync(REF).size / 1024).toFixed(0) + 'KB', T.errs.length ? T.errs : ''); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
