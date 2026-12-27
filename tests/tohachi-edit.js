#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：エディターの 新雪の ぬり方・指の 操作と、深い 新雪から 圧雪へ 出る 30cm の 段（v836〜）。
//   node tests/tohachi-edit.js      … 約40秒
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
const CHROME = [process.env.CHROMIUM, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
let chromium;
try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { console.error('Playwright が見つかりません。'); process.exit(2); } }
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const serve = () => new Promise(ok => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.normalize(path.join(ROOT, p));
  if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1', () => ok(s)); });
let bad = 0; const check = (n, ok, d = '') => { if (!ok) bad++; console.log(`  ${ok ? '✓' : '✗'} ${n}${d !== '' ? '：' + d : ''}`); };

// まっすぐな 帯の ふちの 曲がりと 半分の はば（m）。v：255 新雪・0 圧雪。free＝なぞった とき（細かい 点を つなぐ）
function straight() { const m = __m3d, F = m.pwfa(), at = (x, y) => { const u = x * 2 + 20, v = y * 2 + 20, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, f = (I, J) => F[J * 1940 + I]; return (f(i, j) * (1 - a) + f(i + 1, j) * a) * (1 - b) + (f(i, j + 1) * (1 - a) + f(i + 1, j + 1) * a) * b; };
  const out = []; for (const r of [10, 40]) for (const deg of [0, 17, 45, 72]) for (const v of [0, 255]) for (const free of [0, 1]) { m.pwclr(); const x0 = 300, y0 = 200, L = 110, c = Math.cos(deg / 57.3), s = Math.sin(deg / 57.3);
    m.pwline(x0 - 60, y0 + 60, x0 + 170, y0 + 60, 800, 255 - v); // 下地を 反対に
    if (free) for (let k = 0; k < L; k += 3) m.pwline(x0 + c * k, y0 + s * k, x0 + c * (k + 3), y0 + s * (k + 3), r, v, false); else m.pwline(x0, y0, x0 + c * L, y0 + s * L, r, v);
    for (const sd of [-1, 1]) { let lo = 1e9, hi = -1e9; for (let k = 12; k < L - 12; k += 1) { const f = q => (v ? 1 : -1) * (at(x0 + c * k - s * q * sd, y0 + s * k + c * q * sd) - 125); let q = 0; while (f(q) > 0 && q < 40) q += .05; lo = Math.min(lo, q * 3.9); hi = Math.max(hi, q * 3.9); } out.push([r, deg, v, free, hi - lo, (hi + lo) / 2]); } }
  m.pwclr(); return out; }

// 指を 画面の 中で まねる（まち時間を そろえるため、ページの 中から 出す）
async function fingers() { const cv = document.querySelector('#map3d canvas'), w = ms => new Promise(r => setTimeout(r, ms)), ev = (t, id, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const $ = q => document.querySelector(q), sum = () => { const F = __m3d.pwfa(); let h = 0; for (let k = 0; k < F.length; k += 3) h = (h * 31 + F[k]) | 0; return h; }, cam = () => __m3d.camP().map(v => v.toFixed(1)).join(), parks = () => __m3d.ed().j.length, trees = () => $('#edTreeN').textContent, R = {};
  const drag = async (x0, y0, x1, y1, ms = 6) => { ev('pointerdown', 11, x0, y0); for (let k = 1; k <= 8; k++) { ev('pointermove', 11, x0 + (x1 - x0) * k / 8, y0 + (y1 - y0) * k / 8); if (ms) await w(ms); } ev('pointerup', 11, x1, y1); };
  const tap = async (x, y) => { ev('pointerdown', 11, x, y); ev('pointerup', 11, x, y); };
  $('[data-tool=powder]').click(); await w(300); let a = sum(), c = cam();
  await drag(200, 420, 260, 520); R.handPaint = sum() === a; R.handMove = cam() !== c; await w(900);
  await tap(200, 430); await w(200); R.handTap = sum() === a;
  $('#edPMode [data-m=del]').click(); R.pen = $('#edPen').getAttribute('aria-pressed'); if ($('#edLine').getAttribute('aria-pressed') !== 'true') $('#edLine').click();
  c = cam(); ev('pointerdown', 11, 150, 400); ev('pointerdown', 12, 260, 480); for (let k = 1; k < 9; k++) { ev('pointermove', 11, 150 - k * 4, 400 - k * 4); ev('pointermove', 12, 260 + k * 4, 480 + k * 4); } ev('pointerup', 12, 292, 512); ev('pointermove', 11, 180, 500); ev('pointerup', 11, 180, 500);
  R.pinchPaint = sum() === a; R.pinchZoom = cam() !== c; await tap(200, 430); await w(30); R.afterPinch = sum() === a; await w(450);
  await drag(90, 340, 330, 560); await w(60); const b = sum(); R.line = b !== a; $('#edUndo').click(); R.undo = sum() === a;
  await drag(90, 340, 330, 560); R.again = sum() === b; await drag(90, 560, 330, 340); $('#edUndo').click(); R.undo2 = sum() === b; $('#edUndo').click(); R.undo3 = sum() === a;
  await tap(200, 430); await w(60); R.dot = sum() !== a; $('#edUndo').click();
  $('[data-tool=jump]').click(); await w(100); const p = parks(); await tap(200, 430); await w(60); R.parkHand = parks() === p; $('#edPen').click(); await w(400); await tap(200, 430); await w(60); R.parkPen = parks() === p + 1;
  await w(100); ev('pointerdown', 11, 200, 430); ev('pointermove', 11, 260, 430); ev('pointermove', 11, 201, 430); ev('pointerup', 11, 201, 430); await w(60); R.parkBack = parks() === p + 1; // ずらして もどした
  await w(900); await drag(200, 430, 200, 600, 0); await tap(200, 430); R.parkSlide = parks() === p + 1; await w(60); // すべって いる 地図を 止めた
  $('[data-tool=tree]').click(); await w(100); const n = trees(); await drag(200, 430, 260, 520); R.treeHand = trees() === n;
  $('[data-tool=course]').click(); await w(100); const q = $('#edN').textContent; await w(900); await tap(200, 480); R.courseHand = $('#edN').textContent === q; $('#edPen').click(); await tap(200, 480); R.coursePen = $('#edN').textContent !== q; $('#edUndo').click();
  const help = () => !$('#edHelp').classList.contains('fade'); $('[data-tool=powder]').click(); R.helpTool = help();
  R.helpQuiet = ['#edPMode [data-m=add]', '#edPMode [data-m=del]', '#edPMode [data-m=auto]', '#edPMode [data-m=del]', '#edHand', '#edPen', '#edLine'].every(q => { $(q).click(); return !help(); });
  $('[data-tool=powder]').click(); R.helpAgain = help();
  $('#edClose').click(); return R; }

// 深さ cm の 新雪から 圧雪へ まっすぐ 出る。top＝ふちでの 体の 高さ・air＝空中の 長さ
function step(cm) { const F = __fr.FR, m = __m3d, g = __fr.ground, E = document.querySelector('#pwPick'), out = []; E.value = String(cm); E.onchange(); m.step(1 / 60, 2);
  if (!window.__sp) { const fall = (x, z) => { const r = 12, a = g(x + r, z) - g(x - r, z), b = g(x, z + r) - g(x, z - r), l = Math.hypot(a, b) || 1; return [-a / l, -b / l, l / (2 * r)]; }, sp = window.__sp = [], D = cm / 100;
    for (let x = -850; x < 850; x += 17) for (let z = -850; z < 850; z += 17) { if (!(m.pw(x, z) > .85 * D)) continue; const f = fall(x, z); if (f[2] < .12 || f[2] > .5) continue; for (const s of [0, .6, -.6]) { const h = Math.atan2(f[0], f[1]) + s, c = Math.cos(h), n = Math.sin(h); let ok = 1; for (let k = 0; k < 12; k++) if (!(m.pw(x + n * k, z + c * k) > .8 * D)) ok = 0; for (let k = 22; k < 34; k++) if (m.pw(x + n * k, z + c * k) > 0) ok = 0; if (ok) sp.push([x, z, h]); } } }
  const sp = window.__sp; for (let n = 0; n < 10; n++) { const [x, z, h] = sp[Math.floor(n * sp.length / 10)]; __fr.tp(x, z, h); F.v = 8; F.pw = null; let was = 0, air = 0, top = 0, low = 9, last = null, jerk = 0, done = 0;
    for (let k = 0; k < 260; k++) { F.sx = 0; F.sy = 0; m.step(1 / 60, 1); if (F.crash) break; const p = m.pw(F.x, F.z), G = g(F.x, F.z), y = m.ry() - G; if (p > .8 * cm / 100) was = 1; if (!was) continue; if (p > .8 * cm / 100) { low = Math.min(low, y); last = y; continue; } done = 1; if (!F.air && air) break; if (k > 0 && last != null) jerk = Math.max(jerk, Math.abs(y - last)); last = y; if (F.air) { air++; top = Math.max(top, y); } }
    if (done) out.push({ air, top: +top.toFixed(3), jerk: +jerk.toFixed(3) }); }
  return out; }

(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/tohachi/?dbg3d#map`, t0 = Date.now(), errs = [];
  const br = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const open = async () => { const p = await br.newPage({ viewport: { width: 412, height: 860 } }); p.on('pageerror', e => errs.push(String(e))); await p.goto(url); await p.waitForFunction(() => window.__m3d && window.__fr, null, { timeout: 90000 }); await p.waitForTimeout(800); return p; };
  const [a, b] = await Promise.all([open(), open()]);
  const one = (async () => { await a.evaluate(() => document.querySelector('#drawBtn').click()); await a.waitForTimeout(1200); await a.evaluate(() => document.querySelector('[data-tool=powder]').click());
    const s = await a.evaluate(straight), wob = Math.max(...s.map(q => q[4])), wid = Math.max(...s.map(q => Math.abs(q[5] - q[0])));
    const png = await a.evaluate(async () => { const m = __m3d; m.pwline(300, 200, 400, 240, 30, 0); m.pwline(200, 300, 260, 300, 40, 255); m.pwline(330, 205, 350, 220, 12, 128, false); const x = m.pwfa().slice(), s = m.pwpng(); m.pwclr(); m.pwload(s); await new Promise(r => setTimeout(r, 1200)); const y = m.pwfa(); let d = 0; for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) d++; m.pwclr(); return [d, s.length]; });
    return { wob, wid, png, f: await a.evaluate(fingers) }; })();
  const two = (async () => { await b.evaluate(() => __fr.start()); await b.waitForTimeout(1200); await b.evaluate(() => { window.__frz = true; }); const o = {}; for (const cm of [50, 40, 30]) o[cm] = await b.evaluate(step, cm); return o; })();
  const [A, B] = await Promise.all([one, two]); const f = A.f, avg = q => q.reduce((s, v) => s + v, 0) / q.length;
  console.log('新雪の ぬり方'); check('まっすぐ ぬった ふちが まっすぐ（ずれ 0.2m まで）', A.wob <= .2, A.wob.toFixed(2) + 'm'); check('はばが 太さの とおり（ちがい 0.4m まで）', A.wid <= .4, A.wid.toFixed(2) + 'm'); check('保存して 読みなおしても 同じ', A.png[0] === 0, Math.round(A.png[1] / 1024) + 'KB');
  console.log('地図を 動かす／編集する');
  for (const [k, n] of [['handPaint', '「地図を動かす」で なぞっても ぬらない'], ['handMove', '　地図は 動く'], ['handTap', '　押しても ぬらない'], ['pinchPaint', '2本指では ぬらない'], ['pinchZoom', '　地図は 動く'], ['afterPinch', '2本指の すぐ あとの 指では ぬらない'], ['line', 'まっすぐの 帯を ぬれる'], ['undo', '「戻す」で もどる'], ['again', '同じ 帯は 同じ 形'], ['undo2', '2本 ぬって 1つ 戻す'], ['undo3', 'もう 1つ 戻す'], ['dot', '押すだけでも ぬれる'], ['parkHand', '「地図を動かす」で 押しても パークの 物を 置かない'], ['parkPen', '「編集する」で 置ける'], ['parkBack', '指を ずらしたら 置かない'], ['parkSlide', 'すべって いる 地図を 止めても 置かない'], ['treeHand', '「地図を動かす」では 木を 植えない'], ['courseHand', '「地図を動かす」では コースの 点を 置かない'], ['coursePen', '「編集する」で 点を 置ける'], ['helpTool', '道具を えらぶと 説明文が 出る'], ['helpQuiet', '新雪・圧雪などの 切りかえでは 説明文を 出さない'], ['helpAgain', '同じ 道具を もう 一度 押すと 説明文が 出る']]) check(n, f[k] === true);
  check('上の「圧雪に」を 押すと「編集する」に なる', f.pen === 'true');
  console.log('新雪 → 圧雪の 段');
  for (const cm of [50, 40]) { const q = B[cm], ok = q.filter(o => o.air >= 9 && o.air <= 22 && o.top >= .24 && o.top <= .42); check(`${cm}cm：30cm の 段から おりる`, q.length >= 6 && ok.length >= q.length * .8, `${ok.length}/${q.length}・高さ ${avg(q.map(o => o.top)).toFixed(2)}m・空中 ${(avg(q.map(o => o.air)) / 60).toFixed(2)}秒`); check('　ガクッと とばない（1コマ 9cm まで）', Math.max(...q.map(o => o.jerk)) < .09, Math.max(...q.map(o => o.jerk)) + 'm'); }
  check('30cm の 新雪は 前の まま（とばない）', B[30].length >= 6 && B[30].filter(o => o.air === 0).length >= B[30].length * .8, `${B[30].filter(o => o.air === 0).length}/${B[30].length}`);
  check('ページの エラー', errs.length === 0, errs.join(' / ') || 'なし');
  await br.close(); srv.close(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${Math.round((Date.now() - t0) / 1000)}秒）`); process.exit(bad ? 1 : 0);
})();
