#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：スノーボードの「体のバランス」（v806〜。体の 重さと 板の 動きから 計算して、腕・上体・脚で つりあいを とる）を、同じ すべりを つまみ 0%・100%・200% で すべって たしかめる。
//   node tests/tohachi-balance.js      … 約20秒
// 「板のねじれ」（前足と 後ろ足を 別々に 傾ける 量）も 同じ % に する。体の 形だけの 計算なので、すべる 道と 速さは つまみで かわらない。板を 切りかえた すぐ あとは 頭が 前の 側に のこり（おくれて ついて くる）、空中では 腕が 開き、着地は 脚で 吸う。
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
const CHROME = [process.env.CHROMIUM, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
let chromium;
try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { console.error('Playwright が見つかりません。'); process.exit(2); } }

const HALF = 45;            // 片方の ターンの コマ数（1秒 60コマ）
const TURNS = 10;           // ターンの 数
const LAG = 3;              // 切りかえの すぐ あと、頭は 0% の ときより これだけ 前の 側に のこる（cm。100% で）
const OPEN = 7;             // 空中で 両手の 間が 0% より これだけ 広い（cm）
const DIP = 5;              // 着地で 腰が これだけ 沈む（cm。着地の 時 → いちばん 低い 所）
const KNEE = 8, HAND = 16;  // 1コマで 動いて よい 長さ（cm。ひざ・手が 一瞬で とばない）

// ページの 中で すべる：急すぎない 坂で 左右に すばやく ターン → まっすぐ → ジャンプ → 着地
function ride({ HALF, TURNS }) {
  const F = window.__fr.FR, M = window.__m3d, g = window.__fr.ground, B = M.rig().B, fall = (x, z) => { const r = 20, a = g(x + r, z) - g(x - r, z), b = g(x, z + r) - g(x, z - r), l = Math.hypot(a, b) || 1; return [-a / l, -b / l, l / (2 * r)]; };
  let top = B.pelvis; while (top.parent && !/Scene/.test(top.parent.type)) top = top.parent; // すべる 人の いちばん 外の 入れ物
  const feet = [], seen = o => { for (let p = o; p && p !== top; p = p.parent) if (!p.visible) return false; return true; }; top.traverse(o => { if (o.userData.boot && seen(o)) feet.push(o); }); // 板の 前足・後ろ足の 台（かくれて いる スキーの 分は のぞく）
  const f = fall(398, -11), h = Math.atan2(f[0], f[1]), N = HALF * TURNS, J = N + 150, out = []; window.__fr.tp(398, -11, h); F.crash = null; F.v = 11; F.sw = 0;
  let sd = 5; Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
  for (let i = 0; i < J + 170; i++) { F.crash = null; F.sx = i < N ? (Math.floor(i / HALF) % 2 ? .95 : -.95) : 0; F.sy = 0; if (F.v < 9) F.v = 10; if (i === J) window.__fr.jump(1); M.step(1 / 60, 1);
    top.updateMatrixWorld(true); const m = top.matrixWorld.clone().invert(), at = o => { const e = o.matrixWorld.elements, q = m.elements, x = e[12], y = e[13], z = e[14]; return [0, 1, 2].map(k => q[k] * x + q[4 + k] * y + q[8 + k] * z + q[12 + k]); };
    out.push({ i, x: F.x, z: F.z, v: F.v, sx: F.sx, air: F.air ? 1 : 0, head: at(B.headG), hip: at(B.pelvis), hand: [at(B.glove[0]), at(B.glove[1])], knee: [at(B.knee[0]), at(B.knee[1])], tw: ((a, b) => Math.acos(Math.min(1, (a[4] * b[4] + a[5] * b[5] + a[6] * b[6]) / Math.hypot(a[4], a[5], a[6]) / Math.hypot(b[4], b[5], b[6]))) * 57.2958)(feet[0].matrixWorld.elements, feet[1].matrixWorld.elements) }); }
  return { N, J, slope: f[2], out };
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
  let bad = 0; const say = (ok, name, got) => { if (!ok) bad++; console.log(`  ${ok ? '✓' : '✗'} ${name}：${got}`); }, errs = [];
  const go = async bal => { const cx = await br.newContext({ viewport: { width: 200, height: 160 }, serviceWorkers: 'block' }), page = await cx.newPage(); page.on('pageerror', e => errs.push(e.message));
    await page.route(u => !u.href.startsWith(url), r => r.abort());          // 外へは つながない
    await page.addInitScript(b => { try { for (const [k, v] of Object.entries({ povGear: 1, povCam: 1, powder12: 0, mountainDetail: 0, boardSt: 'free', goofy: false, boardPose1: { free: { balance: b, twist: b } } })) localStorage.setItem('tohachi_' + k, JSON.stringify(v)); } catch (_) {} }, bal);
    await page.goto(url + 'tohachi/?dbg3d#map', { waitUntil: 'commit' }); await page.waitForFunction(() => window.__m3d && window.__fr, null, { timeout: 60000 });
    await page.evaluate(async () => { __m3d.freeze(true); __fr.start(); await new Promise(r => setTimeout(r, 300)); __m3d.freeze(true); __m3d.step(1 / 60, 2); });
    const r = await page.evaluate(ride, { HALF, TURNS }); await cx.close(); return r; };
  try {
    const [r0, r1, r2] = [await go(0), ...await Promise.all([go(100), go(200)])], A = r0.out, D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 100;
    const all = [r0, r1, r2].flatMap(r => r.out.flatMap(p => [p.x, p.z, ...p.head, ...p.hip, ...p.hand.flat(), ...p.knee.flat()])); say(all.every(Number.isFinite), 'こわれた 数が ない', `${all.length}こ`);
    const way = Math.max(...[r1, r2].map(r => Math.max(...r.out.map((p, i) => Math.hypot(p.x - A[i].x, p.z - A[i].z) + Math.abs(p.v - A[i].v))))); say(way < 1e-6, 'すべる 道と 速さは つまみで かわらない', `ちがい ${way.toFixed(6)}m`);
    // 切りかえの 8〜25コマ あと：頭の 横の 位置（板から 見て。＋＝かかとがわ）を 0% と くらべる
    const lag = r => { const q = []; for (let t = 3; t < TURNS; t++) for (let k = 8; k <= 25; k++) { const i = t * HALF + k; q.push((r.out[i].head[0] - A[i].head[0]) * 100 * Math.sign(A[i].sx)); } return q.reduce((s, v) => s + v, 0) / q.length; };
    const l1 = lag(r1), l2 = lag(r2); say(l1 > LAG && l2 > l1 * 1.3, `板を 切りかえた すぐ あと、頭は 前の 側に ${LAG}cm より のこる（200% は もっと）`, `100% ${l1.toFixed(1)}cm・200% ${l2.toFixed(1)}cm`);
    const span = r => { const q = r.out.filter(p => p.air).map(p => D(p.hand[0], p.hand[1])); return q.length ? Math.max(...q) : 0; }, s0 = span(r0), s1 = span(r1), s2 = span(r2); say(s0 > 0 && s1 > s0 + OPEN && s2 > s1, `空中では 両手の 間が ${OPEN}cm より 広がる`, `0% ${s0.toFixed(0)}・100% ${s1.toFixed(0)}・200% ${s2.toFixed(0)}cm`);
    const dip = r => { const a = r.out, i = a.findIndex((p, k) => k > r.J + 3 && a[k - 1].air && !p.air); return i < 0 ? 0 : (a[i].hip[1] - Math.min(...a.slice(i, i + 40).map(p => p.hip[1]))) * 100; }, d0 = dip(r0), d1 = dip(r1), d2 = dip(r2); say(d1 > DIP && d1 > d0 && d2 > d1, `着地は 脚で 吸う（腰が ${DIP}cm より 沈む）`, `0% ${d0.toFixed(1)}・100% ${d1.toFixed(1)}・200% ${d2.toFixed(1)}cm`);
    const twi = r => Math.max(...r.out.slice(0, r.N).map(p => p.tw)), t0 = twi(r0), t1 = twi(r1), t2 = twi(r2); say(t0 < .1 && t1 > 3 && t2 / t1 > 1.7 && t2 < 16, '板が ねじれる（前足と 後ろ足の 傾きの 差が 3°より 大きい。200% は 2倍 ぐらい）', `0% ${t0.toFixed(1)}・100% ${t1.toFixed(1)}・200% ${t2.toFixed(1)}°`);
    for (const [r, n] of [[r1, 100], [r2, 200]]) { let kn = 0, hn = 0; for (let i = 3; i < r.out.length; i++) for (const k of [0, 1]) { kn = Math.max(kn, D(r.out[i].knee[k], r.out[i - 1].knee[k])); hn = Math.max(hn, D(r.out[i].hand[k], r.out[i - 1].hand[k])); } say(kn < KNEE && hn < HAND, `${n}%：ひざ・手が 一瞬で とばない（1コマ ${KNEE}・${HAND}cm まで）`, `ひざ ${kn.toFixed(1)}・手 ${hn.toFixed(1)}cm`); }
    say(!errs.length, 'ページの エラー', errs.length ? errs[0].slice(0, 120) : 'なし');
  } finally { await br.close(); srv.close(); }
  console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('実行に失敗:', e.message); process.exit(2); });
