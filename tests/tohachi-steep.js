#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：氷ノ山の 急な 斜面の 新雪（40cm）を すべる スキーの 上体と 頭を、本当の 斜面で すべって たしかめる（v807〜）。
//   node tests/tohachi-steep.js      … 約75秒
// v806 までは、板が 前へ かたむく 分だけ 体も 前へ たおれて（背中が 水平に 近い）、首だけ 上へ 折れ、足もとの こまかい でこぼこの たびに むねと 頭が あちこちへ 回って いた。
// いまは 上体を 坂の 分だけ 起こし、むねと 頭は「広い 坂」の 谷を 静かに 見る。4つの 滑り方の ちがい・ゆるい 坂の 形・ジャンプ・リプレイ・つまみ「むねを谷へ」も 見る。
// v808：人が あそんで いる ときに 出る 形も 見る。① 前を 押した まま 曲がる ② 腰の 高さ（雪に もぐらない） ③ かべを 登る ④ 長い 落ちこみ ⑤ 転んだ あとの 起き上がり。
// v809：手が 体の 前に ある こと・ストックの 先が 上を 向かない ことも 見る（手の 座標は 上体を 起こした 分だけ いっしょに 起きる）。
// v810：とても 急な 坂（見える 角度 48° から）を、新雪が ない とき（0cm）と 浅い とき（20cm）にも 見る。v809 までは 上体を 起こす 直しが 深い 新雪で しか 十分に 効かず、背中が 水平に なり、ターンで 体が 横へ 折れて いた。
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
const CHROME = [process.env.CHROMIUM, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
let chromium;
try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { console.error('Playwright が見つかりません。'); process.exit(2); } }

const SNOW = 40;                                       // 新雪の 深さ（cm）
const PLACE = { 尾根の下: [-3536.5, 3926], 沢の上: [-3431.3, 3645.5], 山頂の東: [-3501.4, 3330.1] }; // 氷ノ山の 急な 所（43〜50°）。東鉢の ゆるい 坂（7〜12°）の 新雪は 地図から さがす
const STYLE = { 基本: 2, 技術選: 3, レース: 7, ボーゲン: 11 }; // 滑り方の 番号（armNo）
// 背中の 前への たおれ（まっすぐ 上から。0°＝直立・90°＝水平）の まん中の 値。v806 は 基本 62〜75・技術選 74・レース 85・ボーゲン 85（いちばん 深い 所は 105＝水平より 下）
const BACK = { 基本: 58, 技術選: 60, レース: 66, ボーゲン: 68 };
const DEEP = 8;                                        // いちばん 深い 所（95%）は まん中より これだけまで
const HEAD = 110, FACE = 18;                           // 頭の 回る 速さ（95%。毎秒°。v806 は 200 で 上限に はりつく）、むねの 向き（谷から。まん中の 値。v806 は 21〜23）
const APART = 4;                                       // レースは 基本より これだけ 前へ 低い（上限で そろえて 同じ 形に しない）
const EASY = [28, 37];                                 // ゆるい 坂の 新雪の 基本の 形は かわらない（v800 の 表。v806 も 32°）
// 前を 押した まま 曲がる ときの 背中（95%。v807 は ここで 70〜78、人の ような 動かし方では 95〜125＝切りかえの たびに 水平を こえて おじぎ）、起き上がりの 背中（いちばん 深い 所。v807 は 87）
const PUSH = 66, RISE = 60;
const HIP = 16;                                        // 腰の 高さ（新雪の 面から。cm。見える 雪の 面から。低い 方の 5%。v807 は 8〜15＝おしりが 雪を こする）
const WALL = { かべ1: [-3988.3, 3749.4, 2.123], かべ2: [-3982.3, 2840, .816], かべ3: [-3368.8, 2956.6, 5.991] }; // 氷ノ山の 登りの かべ（38〜43°。x・z・向き）へ 時速 50km で まっすぐ
const UP = 0;                                          // 登りで むねが うしろへ 反らない（板の 向きで 前へ 何度。低い 方の 2%。v807 は うしろへ 11〜13°）
const DROP = [-3013.4, 3782.3, 4.264], FLY = { back: 55, knee: 70, ski: -17 }; // 2秒 落ちる 所と、空中の 形（背中・ひざの 曲がり・板の 前後。v807 は 68°・59°・-14°＝板を 水平に したまま 体を 前へ 投げだす）
const HAND = 8, POLE = 12;                              // 両手は 肩より 前（むねの 向きへ。cm。まん中の 値。v808 は −6〜＋2）、ストックの 先は 手より 高く ならない（高い 方。まん中の 値。°。尾根の下で v808 は 基本 13・技術選 21・レース 26）
// とても 急な 坂（v810。広い 坂が 48° から の 所を 下って いる 間だけを 数える）。数字は（v809 → v810）。back＝背中の まん中（0cm：72 → 55、15cm：69 → 50）、deep＝95%（75 → 60、71 → 53）、side＝足から 頭への 線の 横の たおれ 95%（45 → 29、41 → 25）、
//  head＝頭の 回る 速さ 95%（102 → 62、101 → 62）、push＝前を 押して まっすぐ 下る ときの 背中の まん中（127＝頭が 腰より 下 → 48、95 → 49）。FLYBACK＝とんで いる 間の いちばん 深い 背中（85 → 58）
const SUPER = { 超急1: [-3568, 2376], 超急2: [-3016, 3912], 超急3: [-3208, 3816] }, SUP = { 0: { back: 62, deep: 66, side: 36, head: 80, push: 62 }, 15: { back: 58, deep: 62, side: 32, head: 72, push: 62 } }, FLYBACK = 68;
const LOWER = 10;                                      // 滑り方の ちがい：とても 急な 坂でも、技術選と レースは 基本より 腰が これだけ 低い（cm）
const NOD = 12, SAME = 3;                              // とんだ とき 背中が おじぎする 角度、リプレイと 本番の 背中の ちがい（95%）

// ページの 中で すべる：1.5秒ごとに 左右へ（谷から はなれすぎない ように）。木に あたった 前後は 数えない。jump＝その 秒で とぶ、rec＝すべった 記録を 再生して くらべる
// fy＝前（＋）・うしろ（−）を 押した まま、down＝その 秒で 転ぶ、line＝まっすぐ（at の 3つめが 向き）
function ride({ at, sec, jump, rec, fy = 0, down = 0, line = false }) {
  const F = window.__fr.FR, M = window.__m3d, g = window.__fr.ground, B = M.rig().SB, D = 180 / Math.PI, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), fall = (x, z, r = 15) => Math.atan2(g(x - r, z) - g(x + r, z), g(x, z - r) - g(x, z + r));
  let top = B.pelvis; while (top.parent) top = top.parent;
  let sd = 5; Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
  const pos = o => [12, 13, 14].map(i => o.matrixWorld.elements[i]), bend = i => { const [a, k, c] = [B.thigh[i], B.knee[i], B.cuff[i]].map(pos), u = a.map((x, j) => x - k[j]), w = k.map((x, j) => x - c[j]), l = q => Math.hypot(...q); return Math.acos(Math.max(-1, Math.min(1, u.reduce((s, x, j) => s + x * w[j], 0) / l(u) / l(w)))) * D; }; // ひざの 曲がり（まっすぐ＝0）
  const hands = a => [0, 1].map(k => { const u = B.uarm[k].matrixWorld.elements, h = pos(B.glove[k]), t = pos(B.bask[k]), d = t.map((x, j) => x - h[j]); return [((h[0] - u[12] + .14 * u[4]) * Math.sin(a) + (h[2] - u[14] + .14 * u[6]) * Math.cos(a)) * 100, Math.asin(d[1] / Math.hypot(...d)) * D]; }); // 手が 肩から むねの 向きへ 何cm・ストックの 上下の 向き
  const wide = (x, z, r = 9) => Math.atan(Math.hypot(g(x + r, z) - g(x - r, z), g(x, z + r) - g(x, z - r)) / 2 / r) * D, lean = () => { const [a, b, h] = [B.cuff[0], B.cuff[1], B.headG].map(pos), d = h.map((x, j) => x - (a[j] + b[j]) / 2); return Math.asin((d[0] * Math.cos(F.h) - d[2] * Math.sin(F.h)) / Math.hypot(...d)) * D; }; // 広い 坂の 急さ・足から 頭への 線の 横の たおれ（左へ ＋）
  const look = () => { top.updateMatrixWorld(true); const c = B.sp[2].matrixWorld.elements, h = B.headG.matrixWorld.elements, l = Math.hypot(c[4], c[5], c[6]), hs = hands(Math.atan2(-c[2], c[0])); return { hand: (hs[0][0] + hs[1][0]) / 2, pole: Math.max(hs[0][1], hs[1][1]), back: Math.acos(Math.max(-1, Math.min(1, c[5] / l))) * D, chest: Math.atan2(-c[2], c[0]), head: Math.atan2(h[8], h[10]),
    fore: Math.atan2(c[4] * Math.sin(F.h) + c[6] * Math.cos(F.h), c[5]) * D, hip: (p => (p[13] - window.__fr.mesh(p[12], p[14]) - M.pw(p[12], p[14])) * 100)(B.pelvis.matrixWorld.elements), ski: Math.asin((e => e[9] / Math.hypot(e[8], e[9], e[10]))(M.rig().gear()[0].matrixWorld.elements)) * D, knee: (bend(0) + bend(1)) / 2 }; };
  if (!at) { const s = 20, q = (x, z) => [g(x - s, z) - g(x + s, z), g(x, z - s) - g(x, z + s)].map(v => v / 2 / s), way = (x, z) => { for (let k = 0; k < 14; k++) { const [a, b] = q(x, z), l = Math.hypot(a, b); if (!(l > .12 && l < .22) || !(M.pw(x, z) > .38)) return 0; x += a / l * 12; z += b / l * 12; } return 1; }; // 新雪が 160m つづく ゆるい 坂
    for (let x = -900; x < 900 && !at; x += 24) for (let z = -900; z < 900 && !at; z += 24) if (way(x, z)) at = [x, z]; if (!at) return { n: 0, back: NaN, slope: NaN }; }
  const h0 = at[2] ?? fall(at[0], at[1]); for (let i = 0; i < 40; i++) { window.__fr.tp(at[0], at[1], h0); F.crash = null; F.v = line ? 14 : 9; F.sx = F.sy = 0; M.step(1 / 60, 1); } // 前の すべりの なごりを 消す
  if (rec) { const R = window.__rp.REC; R.n = 0; R.t = 0; R.acc = 0; R.cut = true; }
  const log = []; let skip = 0;
  for (let i = 0; i < sec * 60; i++) { const dw = wrap(fall(F.x, F.z) - F.h), v = F.v; F.sx = line ? 0 : Math.max(-1, Math.min(1, (Math.floor(i / 90) % 2 ? .75 : -.75) - Math.max(-.5, Math.min(.5, dw * .5)))); F.sy = fy; if (!down) F.crash = null; if (i === jump * 60) window.__fr.jump(1); if (down && i === down * 60) window.__fr.crash(['tree', F.x + Math.sin(F.h) * 1.2, F.z + Math.cos(F.h) * 1.2, .3]);
    M.step(1 / 60, 1); if (F.crash || Math.abs(F.v - v) > 1.2) { skip = 30; for (const q of log.slice(-5)) q.bad = 1; } const p = look(); log.push({ ...p, st: wide(F.x, F.z), side: Math.abs(lean()), t: window.__rp.REC.t, dn: fall(F.x, F.z), dir: F.h, v: F.v, air: F.air ? 1 : 0, bad: i < 60 || skip-- > 0 ? 1 : 0 }); }
  const mid = (a, q = .5) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN; }, ok = log.filter(p => !p.bad && !p.air), turn = []; for (let i = 1; i < log.length; i++) if (!log[i].bad && !log[i - 1].bad) turn.push(Math.abs(wrap(log[i].head - log[i - 1].head)) * D * 60);
  const out = { n: ok.length, back: mid(ok.map(p => p.back)), deep: mid(ok.map(p => p.back), .95), chest: mid(ok.map(p => Math.abs(wrap(p.chest - p.dn)) * D)), head: mid(turn, .95), ski: mid(ok.map(p => Math.abs(wrap(p.chest - p.dir)) * D), .95), hip: mid(ok.map(p => p.hip), .05), hand: mid(ok.map(p => p.hand)), pole: mid(ok.map(p => p.pole)), v: mid(ok.map(p => p.v)) * 3.6, slope: Math.atan(Math.hypot(g(at[0] + 15, at[1]) - g(at[0] - 15, at[1]), g(at[0], at[1] + 15) - g(at[0], at[1] - 15)) / 30) * D };
  { const sp = ok.filter(p => p.st >= 48 && p.ski < -8), fl = log.filter(p => p.air && !p.bad && p.st >= 38); out.sup = { n: sp.length, back: mid(sp.map(p => p.back)), deep: mid(sp.map(p => p.back), .95), side: mid(sp.map(p => p.side), .95), v: mid(sp.map(p => p.v)) * 3.6, air: fl.length, fly: fl.length ? Math.max(...fl.map(p => p.back)) : 0 }; out.st = mid(ok.map(p => p.st)); }
  if (jump) { const a = log.findIndex((p, i) => i >= jump * 60 && p.air), b = log.findIndex((p, i) => i > a && !p.air); out.air = a < 0 ? 0 : (b < 0 ? log.length : b) - a; out.nod = a < 0 ? NaN : Math.max(...log.slice(a, a + out.air).map(p => p.back)) - log[a - 1].back; }
  if (line) { const up = log.filter(p => !p.air && p.ski > 15); out.up = up.length; out.fore = mid(up.map(p => p.fore), .02); const a = log.findIndex(p => p.air), b = log.findIndex((p, i) => i > a && !p.air), f = a < 0 || b < 0 ? [] : log.slice(Math.round(a + (b - a) * .4), Math.round(a + (b - a) * .85)); out.fly = { n: a < 0 || b < 0 ? 0 : b - a, back: mid(f.map(p => p.back)), knee: mid(f.map(p => p.knee)), ski: mid(f.map(p => p.ski)) }; } // 登り：板が 15°いじょう 上を 向く 間、空中：とび出しと 着地の 間の まん中へん
  if (down) out.rise = Math.max(...log.slice((down + 1.7) * 60, (down + 3.4) * 60).map(p => p.back)); // 起き上がる ころ（転んで 1.7〜3.4秒）
  if (rec) { const P = window.__rp, R = P.fromRec(), df = []; out.open = !!R && P.open(R) !== false; if (out.open) { P.seek(0); P.RPL.play = true; for (let i = 0; i < sec * 60 && P.RPL.T < R.dur - .05; i++) { M.step(1 / 60, 1); const t = P.RPL.T + R.t0, q = log.find(p => Math.abs(p.t - t) < .009); if (q && !q.bad && P.RPL.T > 1.5) df.push(Math.abs(look().back - q.back)); } P.close(); } out.same = mid(df, .95); out.frames = df.length; }
  return out;
}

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

(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const br = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0; const errs = [], say = (ok, name, got) => { if (!ok) bad++; console.log(`  ${ok ? '✓' : '✗'} ${name}：${got}`); }, n0 = x => x.toFixed(0);
  const go = async (style, list, adj, snow = SNOW) => { const cx = await br.newContext({ viewport: { width: 200, height: 160 } }), page = await cx.newPage(); page.on('pageerror', e => errs.push(e.message));
    await page.route(u => !u.href.startsWith(url), r => r.abort());          // 外へは つながない
    await page.addInitScript(o => { try { for (const [k, v] of Object.entries(o)) localStorage.setItem('tohachi_' + k, JSON.stringify(v)); } catch (_) {} }, { povGear: 0, povCam: 1, powder12: snow, powderKind40: 2, mountainDetail: 0, legForm: 3, frTold: true, rpTold2: true, armNo: STYLE[style], ...(adj ? { armAdj: { [STYLE[style]]: adj } } : {}) });
    await page.goto(url + 'tohachi/?dbg3d#map'); await page.waitForFunction(() => window.__m3d && window.__fr && window.__rp && window.__m3d.ed().ext, null, { timeout: 90000 }); // ext＝氷ノ山までの 広い 地形
    await page.evaluate(async () => { __m3d.freeze(true); __fr.start(); await new Promise(r => setTimeout(r, 300)); __m3d.freeze(true);
      for (const G of [WebGL2RenderingContext, WebGLRenderingContext]) for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (G.prototype[n]) G.prototype[n] = () => {}; }); // 絵は 描かない（計算だけ。はやい）
    const out = []; for (const o of list) out.push(await page.evaluate(ride, { sec: 10, ...o, at: Array.isArray(o.at) ? o.at : PLACE[o.at] || null })); await cx.close(); return out; };
  try {
    const main = go('基本', [{ at: '尾根の下' }, { at: '沢の上' }, { at: '山頂の東' }]), more = go('基本', [{ at: '東鉢の ゆるい 坂' }, { at: '尾根の下', sec: 5, jump: 3 }, { at: '尾根の下', rec: true }]), other = Promise.all(['技術選', 'レース', 'ボーゲン'].slice(0, 2).map(s => go(s, [{ at: '尾根の下' }])));
    const [A, B, C] = await Promise.all([main, more, other]), [[bog], [low], W, G] = await Promise.all([go('ボーゲン', [{ at: '尾根の下' }]), go('基本', [{ at: '尾根の下' }], { face: 0 }),
      go('基本', [...Object.values(WALL).map(at => ({ at, line: true, sec: 5 })), { at: DROP, line: true, sec: 4 }]), go('基本', [{ at: '尾根の下', fy: 1 }, { at: '沢の上', fy: 1 }, { at: '尾根の下', fy: 1, sec: 6, down: 2 }])]);
    const down3 = Object.values(SUPER).map(at => ({ at })), push = { at: SUPER.超急2, line: true, fy: 1, sec: 4 }, [S0, S15, [tk], [rc, same]] = await Promise.all([go('基本', [...down3, push], null, 0), go('基本', [...down3, push], null, 15), go('技術選', [{ at: SUPER.超急3 }], null, 0), go('レース', [{ at: SUPER.超急3 }, { at: SUPER.超急2, rec: true }], null, 0)]);
    [[0, S0], [15, S15]].forEach(([cm, R]) => { const L = SUP[cm]; Object.keys(SUPER).forEach((p, i) => { const r = R[i], q = r.sup; say(q.n > 250 && q.back <= L.back && q.deep <= L.deep, `${p}（${n0(r.st)}°・${cm ? cm + 'cm' : '新雪なし'}）：とても 急な 坂でも 背中が ねて しまわない（まん中 ${L.back}°・95% ${L.deep}° まで）`, `まん中 ${n0(q.back)}°・95% ${n0(q.deep)}°・時速 ${n0(q.v)}km・${q.n}コマ`);
      say(q.side <= L.side && r.head <= L.head, `　　ターンで 体が 横へ 折れない（95% ${L.side}° まで）・頭が ふり回されない（95% ${L.head}°/秒 まで）`, `横 ${n0(q.side)}°・頭 ${n0(r.head)}°/秒`); if (q.air > 20) say(q.fly <= FLYBACK, `　　とんで いる 間も おじぎしない（いちばん 深い 所 ${FLYBACK}° まで）`, `${n0(q.fly)}°（空中 ${q.air}コマ）`); });
      say(R[3].sup.n > 60 && R[3].sup.back <= L.push, `　　前を 押して まっすぐ 下っても 頭が 板の 先へ 出ない（背中の まん中 ${L.push}° まで）`, `${n0(R[3].sup.back)}°・時速 ${n0(R[3].sup.v)}km`); });
    say(tk.hip <= S0[2].hip - LOWER && rc.hip <= S0[2].hip - LOWER && rc.sup.back >= tk.sup.back + 5, `とても 急な 坂でも 滑り方の ちがいが のこる（技術選・レースの 腰は 基本より ${LOWER}cm いじょう 低い、レースの 背中は 技術選より 5°いじょう 前）`, `腰 基本 ${n0(S0[2].hip)}・技術選 ${n0(tk.hip)}・レース ${n0(rc.hip)}cm、背中 ${n0(S0[2].sup.back)}・${n0(tk.sup.back)}・${n0(rc.sup.back)}°`);
    say(same.open && same.frames > 100 && same.same <= SAME, `とても 急な 坂の リプレイも 同じ 形（とんで いる 間も。背中の ちがい 95% ${SAME}° まで）`, `${same.same.toFixed(1)}°（${same.frames}コマ・空中 ${same.sup.air}コマ）`);
    ['尾根の下', '沢の上', '山頂の東'].forEach((p, i) => { const r = A[i]; say(r.n > 250 && r.slope > 30 && r.back <= BACK.基本 && r.deep <= r.back + DEEP, `氷ノ山 ${p}（${n0(r.slope)}°・${SNOW}cm）：背中が ねて しまわない（まん中 ${BACK.基本}° まで）`, `まん中 ${n0(r.back)}°・95% ${n0(r.deep)}°・時速 ${n0(r.v)}km・${r.n}コマ`);
      say(r.head <= HEAD && r.chest <= FACE, `　　頭が ふり回されない（95% ${HEAD}°/秒 まで）・むねは 谷を 見る（まん中 ${FACE}° まで）`, `頭 ${n0(r.head)}°/秒・むね ${n0(r.chest)}°`); });
    [['技術選', C[0][0]], ['レース', C[1][0]], ['ボーゲン', bog]].forEach(([s, r]) => say(r.n > 250 && r.back <= BACK[s] && r.deep <= r.back + DEEP, `${s}：背中が ねて しまわない（まん中 ${BACK[s]}° まで）`, `まん中 ${n0(r.back)}°・95% ${n0(r.deep)}°・時速 ${n0(r.v)}km`));
    [['基本・尾根の下', A[0]], ['基本・沢の上', A[1]], ['基本・山頂の東', A[2]], ['技術選', C[0][0]], ['レース', C[1][0]]].forEach(([s, r]) => say(r.hand >= HAND && r.pole <= POLE, `${s}：両手は 体の 前（肩より ${HAND}cm いじょう）・ストックの 先が 上を 向かない（${POLE}° まで）`, `${n0(r.hand)}cm・${n0(r.pole)}°`));
    say(C[1][0].back >= A[0].back + APART, `レースは 基本より ${APART}°いじょう 前へ 低い（滑り方の ちがいが のこる）`, `${n0(C[1][0].back)}° と ${n0(A[0].back)}°`);
    say(B[0].n > 250 && B[0].back >= EASY[0] && B[0].back <= EASY[1], `東鉢の ゆるい 坂（${n0(B[0].slope)}°）の 新雪は いままでの 形（${EASY.join('〜')}°）`, `まん中 ${n0(B[0].back)}°`);
    say(B[1].air > 10 && B[1].nod <= NOD, `とんでも 背中が おじぎしない（${NOD}° まで）`, `${n0(B[1].nod)}°（空中 ${B[1].air}コマ）`);
    say(B[2].open && B[2].frames > 100 && B[2].same <= SAME, `リプレイも 同じ 形（背中の ちがい 95% ${SAME}° まで）`, `${B[2].same.toFixed(1)}°（${B[2].frames}コマ）`);
    say(low.ski < A[0].ski * .75, 'つまみ「むねを谷へ」を 0% に すると、上体は 板と いっしょに 回る（むねと 板の 向きの ちがいが へる）', `100% ${n0(A[0].ski)}° → 0% ${n0(low.ski)}°`);
    ['尾根の下', '沢の上'].forEach((p, i) => { const r = G[i]; say(r.n > 250 && r.deep <= PUSH, `${p}：前を 押した まま 曲がっても おじぎしない（背中の 95% ${PUSH}° まで）`, `まん中 ${n0(r.back)}°・95% ${n0(r.deep)}°・時速 ${n0(r.v)}km`); });
    [['尾根の下', A[0]], ['沢の上', A[1]], ['山頂の東', A[2]], ['尾根の下（前を 押す）', G[0]]].forEach(([p, r]) => say(r.hip >= HIP, `${p}：腰が 雪に つかない（新雪の 面から ${HIP}cm いじょう）`, `低い 方の 5%% ${n0(r.hip)}cm`.replace('%%', '%')));
    Object.keys(WALL).forEach((p, i) => say(W[i].up > 60 && W[i].fore >= UP, `登りの ${p}：むねが うしろへ 反らない（前へ ${UP}° いじょう）`, `前へ ${n0(W[i].fore)}°（${W[i].up}コマ）`));
    { const f = W[3].fly; say(f.n > 90 && f.back <= FLY.back && f.knee >= FLY.knee && f.ski <= FLY.ski, `長い 落ちこみ：体を おこし（${FLY.back}° まで）、ひざを たたみ（${FLY.knee}° から）、板を 落ちる 向きへ（${FLY.ski}° から）`, `背中 ${n0(f.back)}°・ひざ ${n0(f.knee)}°・板 ${n0(f.ski)}°（空中 ${f.n}コマ）`); }
    say(G[2].rise <= RISE, `転んだ あと 起き上がる とき、おじぎしない（${RISE}° まで）`, `いちばん 深い 所 ${n0(G[2].rise)}°`);
    say(!errs.length, 'ページの エラー', errs.length ? errs[0].slice(0, 120) : 'なし');
  } finally { await br.close(); srv.close(); }
  console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('実行に失敗:', e.message); process.exit(2); });
