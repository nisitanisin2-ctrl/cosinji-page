#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：深い 新雪を すべる スキーの 速さと 浮き沈みを、本当の 斜面で すべって たしかめる（v805〜）。
//   node tests/tohachi-powder.js      … 約20秒
// 深い 雪では ブーツと すねも 雪を かき分け、ターンは 板の 面で 雪を 横へ 押すので、どんなに 急な 坂でも 時速 60km は 出ない（v804 までは 90km を こえて いた）。
// それでも 曲がる たびに 沈んで 浮く こと（浮遊感）と、圧雪の 速さが かわらない ことも 見る。
// v860：手が 新雪に つかえた ときだけ、そこから 雪煙が 出る ことも 見る（スキーと スノーボード。圧雪では 出ない）。
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
const CHROME = [process.env.CHROMIUM, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
let chromium;
try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { console.error('Playwright が見つかりません。'); process.exit(2); } }

const DEEP = 50;            // 新雪の 深さ（cm）
const MAX = 60;             // 深い 新雪の スキーは この 速さ（時速 km）に とどかない
const TURN = 50;            // ターンしながらなら ここまで
const FAST = 75;            // 圧雪の 急な 坂を まっすぐ すべれば これより 出る（新雪の 直しが 圧雪に きいて いない しるし）
const FLOAT = [15, 45];      // ターンしながら 沈みが かわる はば（cm。12秒の 間の いちばん 深い 所 − 浅い 所。まん中の 値）

// ページの 中で すべる：急な 所から how の 乗り方で 12秒ずつ。木に あたったら そこまで
function ride({ soft, how, bd = 0 }) {
  __m3d.gear(bd); const F = window.__fr.FR, M = window.__m3d, D = 57.29578, g = window.__fr.ground, fall = (x, z) => { const r = 20, a = g(x + r, z) - g(x - r, z), b = g(x, z + r) - g(x, z - r), l = Math.hypot(a, b) || 1; return [-a / l, -b / l, l / (2 * r)]; };
  if (!window.__spots) {    // 急な 所を さがす（コースの 外の 新雪と、コースの 中）
    window.__spots = { a: [], b: [] }; for (let x = -900; x < 900; x += 24) for (let z = -900; z < 900; z += 24) { const f = fall(x, z); if (!(f[2] > .5 && f[2] < 1.2)) continue; const s = [x, z, f]; (M.pw(x, z) > .4 && M.pw(x + f[0] * 40, z + f[1] * 40) > .4 ? window.__spots.a : M.pw(x, z) === 0 && M.pw(x + f[0] * 40, z + f[1] * 40) === 0 ? window.__spots.b : []).push(s); }
    for (const k of ['a', 'b']) window.__spots[k].sort((p, q) => q[2][2] - p[2][2]);
  }
  const all = window.__spots[soft ? 'a' : 'b'], out = [], bob = [], hand = { touch: 0, off: 0, snow: 0, wrong: 0 }, G = (bd ? M.rig().B : M.rig().SB).glove; let n = 0;
  for (let i = 0; i < 10 && all.length; i++) { const [x, z, f] = all[Math.floor(i * all.length / 20)]; window.__fr.tp(x, z, Math.atan2(f[0], f[1])); F.crash = null; F.v = 6; F.pw = null; let top = 0, lo = 9, hi = 0;
    for (let k = 0; k < 720; k++) { const q = fall(F.x, F.z); let e = F.h - Math.atan2(q[0], q[1]); e = Math.atan2(Math.sin(e), Math.cos(e));
      F.sx = how === 'ターン' ? (Math.abs(e) > 1.2 ? Math.sign(e) : (Math.floor((k + 42) / 84) % 2 ? .9 : -.9)) : Math.max(-.6, Math.min(.6, e * 1.2)); F.sy = how === 'しゃがむ' ? 1 : 0;
      const h0 = M.pwq().hand; M.step(1 / 60, 1); if (F.crash) break; const p = M.pw(F.x, F.z);
      { const low = Math.min(...G.map(q => { const e = q.matrixWorld.elements, c = M.pwc(e[12], e[14]); return e[13] - c.h - c.d; })), d = M.pwq().hand - h0; if (p > .3) { hand.snow += d; if (low < 0 && F.v > 5) hand.touch++; if (low > .08) { hand.off++; if (d) hand.wrong++; } } if (p < .02) { hand.hard = (hand.hard || 0) + 1; hand.bad = (hand.bad || 0) + d; } }   // low＝手袋の まん中が 絵の 雪の 面から 何m 上か if (soft && p < .3) break; if (!soft && p > 0) break; if (k < 60) continue;
      n++; top = Math.max(top, F.v * 3.6); if (soft && F.pw && F.v > 5) { lo = Math.min(lo, F.pw.sink); hi = Math.max(hi, F.pw.sink); } }
    F.crash = null; if (top) out.push(Math.round(top)); if (hi) bob.push((hi - lo) * 100); }
  bob.sort((a, b) => a - b); return { top: Math.max(0, ...out), out, bob: bob.length ? Math.round(bob[bob.length >> 1]) : 0, n, spots: all.length, hand };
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
  let bad = 0; const say = (ok, name, got) => { if (!ok) bad++; console.log(`  ${ok ? '✓' : '✗'} ${name}：${got}`); };
  try {
    const page = await br.newPage({ viewport: { width: 200, height: 160 }, serviceWorkers: 'block' }), errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.route(u => !u.href.startsWith(url), r => r.abort());          // 外へは つながない
    await page.addInitScript(d => { try { for (const [k, v] of Object.entries({ povGear: 0, povCam: 1, powder12: d, powderKind40: 2, deck11_0: 0, mountainDetail: 0 })) localStorage.setItem('tohachi_' + k, JSON.stringify(v)); } catch (_) {} }, DEEP);
    await page.goto(url + 'tohachi/?dbg3d#map', { waitUntil: 'commit' }); await page.waitForFunction(() => window.__m3d && window.__fr, null, { timeout: 60000 });
    await page.evaluate(async () => { __fr.start(); await new Promise(r => setTimeout(r, 300)); __m3d.freeze(true); __m3d.step(1 / 60, 2); });
    const hands = (n, r) => { const h = r.hand, k = h.snow / Math.max(1, h.touch) * 60; say(h.touch > 60 && k > 4 && k < 40 && !h.wrong && h.off > 60, `${n}：手が 新雪に つかえた ときだけ、手の 所から 雪煙が 出る`, `雪の 中 ${h.touch}コマで もや ${h.snow}（1秒に ${k.toFixed(0)}）・手が 上の ${h.off}コマで 出た のは ${h.wrong}`); };
    for (const how of ['ターン', 'まっすぐ', 'しゃがむ']) { const r = await page.evaluate(ride, { soft: true, how }), lim = how === 'ターン' ? TURN : MAX;
      say(r.n > 600 && r.top > 25 && r.top < lim, `${DEEP}cm の 新雪・${how}：いちばん 速い 所でも 時速 ${lim}km まで`, `時速 ${r.top}km（${r.out.join(' ')}）`);
      if (how === 'ターン') hands('スキー', r); if (how === 'ターン') say(r.bob >= FLOAT[0] && r.bob <= FLOAT[1], 'ターンの たびに 沈んで 浮く', `${r.bob}cm`); }
    hands('スノーボード', await page.evaluate(ride, { soft: true, how: 'ターン', bd: 1 })); { const r = await page.evaluate(ride, { soft: false, how: 'ターン' }); say(!r.hand.bad && r.hand.hard > 600, '圧雪では 手の 雪煙は 出ない', `${r.hand.hard}コマで ${r.hand.bad}`); }
    const h = await page.evaluate(ride, { soft: false, how: 'まっすぐ' }); say(h.top > FAST, `圧雪の 急な 坂の まっすぐは 時速 ${FAST}km より 速い`, `時速 ${h.top}km（${h.out.join(' ')}）`);
    say(!errs.length, 'ページの エラー', errs.length ? errs[0].slice(0, 120) : 'なし');
  } finally { await br.close(); srv.close(); }
  console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('実行に失敗:', e.message); process.exit(2); });
