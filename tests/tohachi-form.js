#!/usr/bin/env node
// 東鉢ガイド（tohachi/）の スキーの フォームを、見た目の 感想では なく 関節の 角度で たしかめる（v797〜）。
//   node tests/tohachi-form.js            … 見本（すべりの設定）と フリーランの 両方を 測って 目標と くらべる（約1分）
//   node tests/tohachi-form.js --studio   … 見本だけ（はやい）
// 角度は 画面に 出て いる 3Dの 人の 骨組み（window.__m3d.rig()。アドレスに ?dbg3d の とき だけ）から じかに 計算する。
// フォームを かえる ときは、先に ここの 目標（GOAL）を 決めてから map3d.js の ARMS の leg（場面ごとの 角度の 表）を 直す。
//
// 角度の 決まり
//   ひざ＝ももと すねの 間（180°＝まっすぐ）／すね＝板に 垂直な 線から 前へ たおれた 角度／上体＝腰の まん中 → 肩の まん中が 雪に 垂直な 線から 前へ たおれた 角度
// 目標の もと
//   最大荷重の 外の ひざ・内の ひざ：大回転の 実測。上級レーサー 1人＝外 95〜138°（力が かかる 間は 約135°）・内 67〜113°（Kröll ほか「Kinetic and kinematic comparison of alpine ski racing disciplines」）、
//   フランス代表 20人＝外の 最大 132±9°・内の 最小 64±9°（Alhammoud ほか 2020, doi:10.3389/fspor.2020.00056）。ほかの 場面・「基本」・すね・上体は 目安。
//   上手な 人の 動画から 角度を 測ったら、ここと leg の 表を 入れかえる
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
const CHROME = [process.env.CHROMIUM, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
let chromium;
try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { console.error('Playwright が見つかりません。'); process.exit(2); } }

const AT = [0, 50, 110, 250, 400];                   // 見本の つまみの 位置（0〜500＝左ターン 1回）
const SCENE = ['切り替え', '10%', '22%', '50%（最大荷重）', '80%'];
const STYLES = ['基本', '技術選', 'レース'];           // 滑り方の 番目（ボーゲンは 表が ない）
const GOAL = {
  基本:   { 外ひざ: [126, 140, 141, 136, 128], 内ひざ: [126, 130, 118,  98, 112], すね: [23, 19, 19, 21, 23], 上体: [27, 25, 26, 32, 32] },
  技術選: { 外ひざ: [112, 139, 139, 135, 130], 内ひざ: [112, 125,  91,  72,  90], すね: [27, 19, 21, 22, 24], 上体: [32, 28, 32, 36, 35] },
  レース: { 外ひざ: [102, 138, 138, 134, 130], 内ひざ: [102, 122,  87,  72,  87], すね: [29, 20, 21, 23, 24], 上体: [38, 34, 39, 42, 41] },
};
const OK = 5;                                        // 見本は ±5°
const RUN = [130, 140], HOP = 12;                    // フリーラン：ターン中の 外の ひざの まん中の 値・1コマ（1/60秒）で かわって よい 角度（v796 は 最大 15.7°）

// ページの 中で 測る（three.js の 名前は 使わず、行列から じかに 計算する）
function measure() {
  const LT = .42, LS = .41, D = 180 / Math.PI, B = window.__m3d.rig().SB;   // もも・すねの 長さ（map3d.js の RIG と 同じ）
  let top = B.pelvis; while (top.parent) top = top.parent; top.updateMatrixWorld(true);
  const pt = (o, y) => { const e = o.matrixWorld.elements; return [e[4] * y + e[12], e[5] * y + e[13], e[6] * y + e[14]]; };
  const axis = (o, i) => { const e = o.matrixWorld.elements, v = [e[i * 4], e[i * 4 + 1], e[i * 4 + 2]], l = Math.hypot(...v); return v.map(x => x / l); };
  const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), mid = (a, b) => a.map((x, i) => (x + b[i]) / 2);
  const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / Math.hypot(...a) / Math.hypot(...b)))) * D;
  const hip = [0, 1].map(k => pt(B.thigh[k], -LT / 2)), sh = [0, 1].map(k => pt(B.uarm[k], -.14));
  const leg = [0, 1].map(k => {
    const kn = pt(B.thigh[k], LT / 2), kn2 = pt(B.shin[k], -LS / 2), an = pt(B.shin[k], LS / 2), s = sub(kn, an);
    let ski = window.__m3d.rig().boots().ski[k]; while (ski.parent !== B.thigh[k].parent) ski = ski.parent;
    return { knee: ang(sub(hip[k], kn), sub(an, kn)), shin: Math.atan2(dot(s, axis(ski, 2)), dot(s, axis(ski, 1))) * D, fw: axis(ski, 2), gap: Math.hypot(...sub(kn, kn2)) };
  });
  const t = sub(mid(...sh), mid(...hip)), f = [leg[0].fw[0] + leg[1].fw[0], 0, leg[0].fw[2] + leg[1].fw[2]], fl = Math.hypot(...f);
  return { leg, trunk: Math.atan2(dot(t, f) / fl, t[1]) * D };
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

async function open(browser, url, style) {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 640 } })).newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.route(u => !u.href.startsWith(url), r => r.abort());          // 外へは つながない
  await page.addInitScript(no => {
    try { localStorage.setItem('tohachi_armNo', JSON.stringify(no)); localStorage.setItem('tohachi_povCam', '1'); } catch (e) {}
    const raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance), K = window.__clk = { on: false, t: 0 }; // 1コマ＝1/60秒の 時計（パソコンの 速さで 結果が かわらない）
    performance.now = () => K.on ? K.t : now(); window.requestAnimationFrame = f => raf(n => f(K.on ? K.t : n));
    (function tick() { if (K.on) K.t += 1000 / 60; raf(tick); })();
  }, [2, 3, 7][style]);
  await page.goto(url + 'tohachi/?dbg3d#map');
  await page.waitForFunction(() => window.__m3d && window.__fr, null, { timeout: 120000 });
  return { page, errs };
}

(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0; const f = (x, n = 5) => x.toFixed(0).padStart(n), mark = (x, g) => Math.abs(x - g) <= OK ? ' ' : (bad++, '✕');
  try {
    const { page, errs } = await open(browser, url, 0);
    await page.evaluate(() => document.querySelector('#mmStudio').click()); await page.waitForTimeout(800);
    for (let k = 0; k < STYLES.length; k++) {
      const G = GOAL[STYLES[k]], rows = [];
      await page.evaluate(k => { const s = document.querySelector('#stStyle'); s.selectedIndex = k; s.dispatchEvent(new Event('change', { bubbles: true })); }, k);
      for (const at of AT) {
        await page.evaluate(v => { const t = document.querySelector('#stTime'); t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); }, at);
        await page.waitForTimeout(250);
        const m = await page.evaluate(measure);
        if (m.leg.some(l => l.gap > .01)) throw new Error('もも・すねの 長さが map3d.js と ちがう（measure の LT・LS を 直す）');
        rows.push({ 外ひざ: m.leg[1].knee, 内ひざ: m.leg[0].knee, すね: m.leg[1].shin, 上体: m.trunk });
      }
      console.log(`\n── 見本：${STYLES[k]}（左ターン。測った 角度／目標。✕＝${OK}°より ちがう）──`);
      for (const key of Object.keys(G)) console.log('  ' + key.padEnd(4, '　') + rows.map((r, i) => `${f(r[key])}／${G[key][i]}${mark(r[key], G[key][i])}`).join('  '));
      if (k === 0) console.log('  （左から ' + SCENE.join('・') + '）');
    }
    if (errs.length) { bad++; console.log('  ✕ ページの エラー：' + errs[0]); }
    await page.context().close();

    if (!process.argv.includes('--studio')) {
      console.log('\n── フリーラン（センターD・時速47km〜・1.2秒ごとに 左右）──');
      for (let k = 0; k < STYLES.length; k++) {
        const { page, errs } = await open(browser, url, k);
        const log = await page.evaluate(async src => {
          const measure = eval('(' + src + ')'), F = window.__fr, K = window.__clk, frame = () => new Promise(requestAnimationFrame), key = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, code: k, bubbles: true }));
          for (const G of [WebGL2RenderingContext, WebGLRenderingContext]) for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (G.prototype[n]) G.prototype[n] = () => {}; // 絵は 描かない（計算だけ。はやい）
          K.t = 1e5; K.on = true; F.go('course:centerD'); for (let i = 0; i < 90; i++) await frame();
          const log = []; let side = '';
          for (let i = 0; i < 540 && F.FR.on; i++) {
            const g = i / 60, want = g < .5 ? '' : Math.floor((g - .5) / 1.2) % 2 ? 'ArrowLeft' : 'ArrowRight';
            if (want !== side) { if (side) key('keyup', side); if (want) key('keydown', want); side = want; }
            if (F.FR.v < 13) F.FR.v = 13;
            await frame(); const a = measure().leg.map(l => l.knee);
            if (g > 1.5 && !F.FR.crash && !F.FR.air) log.push([Math.max(...a), Math.min(...a)]);
          }
          if (side) key('keyup', side); K.on = false; return log;
        }, measure.toString());
        const turn = log.filter(a => a[0] - a[1] > 20), med = i => turn.map(a => a[i]).sort((x, y) => x - y)[turn.length >> 1], out = med(0); // 左右の ひざの 差が 20°より 大きい ＝ ターン中
        let hop = 0; for (let i = 1; i < log.length; i++) hop = Math.max(hop, Math.abs(log[i][0] - log[i - 1][0]), Math.abs(log[i][1] - log[i - 1][1]));
        const ok = out >= RUN[0] && out <= RUN[1] && hop <= HOP && !errs.length; if (!ok) bad++;
        console.log(`  ${STYLES[k].padEnd(3, '　')} 外の ひざ ${f(out, 3)}（目標 ${RUN.join('〜')}）${ok ? '' : ' ✕'}　内の ひざ ${f(med(1), 3)}　1コマの かわり 最大 ${hop.toFixed(1)}°（${HOP}° まで）${errs.length ? '　エラー：' + errs[0] : ''}`);
        await page.context().close();
      }
    }
  } finally { await browser.close(); srv.close(); }
  console.log(bad ? `\n✕ ${bad}か所 目標と ちがう` : '\n○ ぜんぶ 目標の とおり');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
