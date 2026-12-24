#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：氷ノ山の 急な 斜面の 新雪（40cm）を すべる スキーの 上体と 頭を、本当の 斜面で すべって たしかめる（v807〜）。
//   node tests/tohachi-steep.js      … 約40秒
// v806 までは、板が 前へ かたむく 分だけ 体も 前へ たおれて（背中が 水平に 近い）、首だけ 上へ 折れ、足もとの こまかい でこぼこの たびに むねと 頭が あちこちへ 回って いた。
// いまは 上体を 坂の 分だけ 起こし、むねと 頭は「広い 坂」の 谷を 静かに 見る。4つの 滑り方の ちがい・ゆるい 坂の 形・ジャンプ・リプレイ・つまみ「むねを谷へ」も 見る。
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
const NOD = 12, SAME = 3;                              // とんだ とき 背中が おじぎする 角度、リプレイと 本番の 背中の ちがい（95%）

// ページの 中で すべる：1.5秒ごとに 左右へ（谷から はなれすぎない ように）。木に あたった 前後は 数えない。jump＝その 秒で とぶ、rec＝すべった 記録を 再生して くらべる
function ride({ at, sec, jump, rec }) {
  const F = window.__fr.FR, M = window.__m3d, g = window.__fr.ground, B = M.rig().SB, D = 180 / Math.PI, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), fall = (x, z, r = 15) => Math.atan2(g(x - r, z) - g(x + r, z), g(x, z - r) - g(x, z + r));
  let top = B.pelvis; while (top.parent) top = top.parent;
  let sd = 5; Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
  const look = () => { top.updateMatrixWorld(true); const c = B.sp[2].matrixWorld.elements, h = B.headG.matrixWorld.elements, l = Math.hypot(c[4], c[5], c[6]); return { back: Math.acos(Math.max(-1, Math.min(1, c[5] / l))) * D, chest: Math.atan2(-c[2], c[0]), head: Math.atan2(h[8], h[10]) }; };
  if (!at) { const s = 20, q = (x, z) => [g(x - s, z) - g(x + s, z), g(x, z - s) - g(x, z + s)].map(v => v / 2 / s), way = (x, z) => { for (let k = 0; k < 14; k++) { const [a, b] = q(x, z), l = Math.hypot(a, b); if (!(l > .12 && l < .22) || !(M.pw(x, z) > .38)) return 0; x += a / l * 12; z += b / l * 12; } return 1; }; // 新雪が 160m つづく ゆるい 坂
    for (let x = -900; x < 900 && !at; x += 24) for (let z = -900; z < 900 && !at; z += 24) if (way(x, z)) at = [x, z]; if (!at) return { n: 0, back: NaN, slope: NaN }; }
  const h0 = fall(at[0], at[1]); for (let i = 0; i < 40; i++) { window.__fr.tp(at[0], at[1], h0); F.crash = null; F.v = 9; F.sx = F.sy = 0; M.step(1 / 60, 1); } // 前の すべりの なごりを 消す
  if (rec) { const R = window.__rp.REC; R.n = 0; R.t = 0; R.acc = 0; R.cut = true; }
  const log = []; let skip = 0;
  for (let i = 0; i < sec * 60; i++) { const dw = wrap(fall(F.x, F.z) - F.h), v = F.v; F.sx = Math.max(-1, Math.min(1, (Math.floor(i / 90) % 2 ? .75 : -.75) - Math.max(-.5, Math.min(.5, dw * .5)))); F.sy = 0; F.crash = null; if (i === jump * 60) window.__fr.jump(1);
    M.step(1 / 60, 1); if (F.crash || Math.abs(F.v - v) > 1.2) { skip = 30; for (const q of log.slice(-5)) q.bad = 1; } const p = look(); log.push({ ...p, t: window.__rp.REC.t, dn: fall(F.x, F.z), ski: F.h, v: F.v, air: F.air ? 1 : 0, bad: i < 60 || skip-- > 0 ? 1 : 0 }); }
  const mid = (a, q = .5) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN; }, ok = log.filter(p => !p.bad && !p.air), turn = []; for (let i = 1; i < log.length; i++) if (!log[i].bad && !log[i - 1].bad) turn.push(Math.abs(wrap(log[i].head - log[i - 1].head)) * D * 60);
  const out = { n: ok.length, back: mid(ok.map(p => p.back)), deep: mid(ok.map(p => p.back), .95), chest: mid(ok.map(p => Math.abs(wrap(p.chest - p.dn)) * D)), head: mid(turn, .95), ski: mid(ok.map(p => Math.abs(wrap(p.chest - p.ski)) * D), .95), v: mid(ok.map(p => p.v)) * 3.6, slope: Math.atan(Math.hypot(g(at[0] + 15, at[1]) - g(at[0] - 15, at[1]), g(at[0], at[1] + 15) - g(at[0], at[1] - 15)) / 30) * D };
  if (jump) { const a = log.findIndex((p, i) => i >= jump * 60 && p.air), b = log.findIndex((p, i) => i > a && !p.air); out.air = a < 0 ? 0 : (b < 0 ? log.length : b) - a; out.nod = a < 0 ? NaN : Math.max(...log.slice(a, a + out.air).map(p => p.back)) - log[a - 1].back; }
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
  const go = async (style, list, adj) => { const cx = await br.newContext({ viewport: { width: 200, height: 160 } }), page = await cx.newPage(); page.on('pageerror', e => errs.push(e.message));
    await page.route(u => !u.href.startsWith(url), r => r.abort());          // 外へは つながない
    await page.addInitScript(o => { try { for (const [k, v] of Object.entries(o)) localStorage.setItem('tohachi_' + k, JSON.stringify(v)); } catch (_) {} }, { povGear: 0, povCam: 1, powder12: SNOW, powderKind40: 2, mountainDetail: 0, legForm: 3, frTold: true, rpTold2: true, armNo: STYLE[style], ...(adj ? { armAdj: { [STYLE[style]]: adj } } : {}) });
    await page.goto(url + 'tohachi/?dbg3d#map'); await page.waitForFunction(() => window.__m3d && window.__fr && window.__rp && window.__m3d.ed().ext, null, { timeout: 90000 }); // ext＝氷ノ山までの 広い 地形
    await page.evaluate(async () => { __m3d.freeze(true); __fr.start(); await new Promise(r => setTimeout(r, 300)); __m3d.freeze(true);
      for (const G of [WebGL2RenderingContext, WebGLRenderingContext]) for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (G.prototype[n]) G.prototype[n] = () => {}; }); // 絵は 描かない（計算だけ。はやい）
    const out = []; for (const o of list) out.push(await page.evaluate(ride, { sec: 10, ...o, at: PLACE[o.at] || null })); await cx.close(); return out; };
  try {
    const main = go('基本', [{ at: '尾根の下' }, { at: '沢の上' }, { at: '山頂の東' }]), more = go('基本', [{ at: '東鉢の ゆるい 坂' }, { at: '尾根の下', sec: 5, jump: 3 }, { at: '尾根の下', rec: true }]), other = Promise.all(['技術選', 'レース', 'ボーゲン'].slice(0, 2).map(s => go(s, [{ at: '尾根の下' }])));
    const [A, B, C] = await Promise.all([main, more, other]), [[bog], [low]] = await Promise.all([go('ボーゲン', [{ at: '尾根の下' }]), go('基本', [{ at: '尾根の下' }], { face: 0 })]);
    ['尾根の下', '沢の上', '山頂の東'].forEach((p, i) => { const r = A[i]; say(r.n > 250 && r.slope > 30 && r.back <= BACK.基本 && r.deep <= r.back + DEEP, `氷ノ山 ${p}（${n0(r.slope)}°・${SNOW}cm）：背中が ねて しまわない（まん中 ${BACK.基本}° まで）`, `まん中 ${n0(r.back)}°・95% ${n0(r.deep)}°・時速 ${n0(r.v)}km・${r.n}コマ`);
      say(r.head <= HEAD && r.chest <= FACE, `　　頭が ふり回されない（95% ${HEAD}°/秒 まで）・むねは 谷を 見る（まん中 ${FACE}° まで）`, `頭 ${n0(r.head)}°/秒・むね ${n0(r.chest)}°`); });
    [['技術選', C[0][0]], ['レース', C[1][0]], ['ボーゲン', bog]].forEach(([s, r]) => say(r.n > 250 && r.back <= BACK[s] && r.deep <= r.back + DEEP, `${s}：背中が ねて しまわない（まん中 ${BACK[s]}° まで）`, `まん中 ${n0(r.back)}°・95% ${n0(r.deep)}°・時速 ${n0(r.v)}km`));
    say(C[1][0].back >= A[0].back + APART, `レースは 基本より ${APART}°いじょう 前へ 低い（滑り方の ちがいが のこる）`, `${n0(C[1][0].back)}° と ${n0(A[0].back)}°`);
    say(B[0].n > 250 && B[0].back >= EASY[0] && B[0].back <= EASY[1], `東鉢の ゆるい 坂（${n0(B[0].slope)}°）の 新雪は いままでの 形（${EASY.join('〜')}°）`, `まん中 ${n0(B[0].back)}°`);
    say(B[1].air > 10 && B[1].nod <= NOD, `とんでも 背中が おじぎしない（${NOD}° まで）`, `${n0(B[1].nod)}°（空中 ${B[1].air}コマ）`);
    say(B[2].open && B[2].frames > 100 && B[2].same <= SAME, `リプレイも 同じ 形（背中の ちがい 95% ${SAME}° まで）`, `${B[2].same.toFixed(1)}°（${B[2].frames}コマ）`);
    say(low.ski < A[0].ski * .75, 'つまみ「むねを谷へ」を 0% に すると、上体は 板と いっしょに 回る（むねと 板の 向きの ちがいが へる）', `100% ${n0(A[0].ski)}° → 0% ${n0(low.ski)}°`);
    say(!errs.length, 'ページの エラー', errs.length ? errs[0].slice(0, 120) : 'なし');
  } finally { await br.close(); srv.close(); }
  console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('実行に失敗:', e.message); process.exit(2); });
