#!/usr/bin/env node
// 東鉢ガイド（tohachi/）の スキーの フォームを、見た目の 感想では なく 関節の 角度で たしかめる（v797〜）。
//   node tests/tohachi-form.js            … 見本（すべりの設定）と フリーランの 両方を 測って 目標と くらべる（約1分）
//   node tests/tohachi-form.js --studio   … 見本だけ（はやい）
// 角度は 画面に 出て いる 3Dの 人の 骨組み（window.__m3d.rig()。アドレスに ?dbg3d の とき だけ）から じかに 計算する。
// フォームを かえる ときは、先に ここの 目標（GOAL）を 決めてから map3d.js の ARMS の leg（場面ごとの 角度の 表）を 直す。
//
// 角度の 決まり
//   ひざ＝ももと すねの 間（180°＝まっすぐ）／すね＝板に 垂直な 線から 前へ たおれた 角度／上体＝腰の まん中 → 肩の まん中が 雪に 垂直な 線から 前へ たおれた 角度
//   脚の横・上体の横＝谷（いちばん 下る 向き）から 見て、外の 足首 → 外の 腰・腰の まん中 → 肩の まん中 が 横へ たおれた 角度（ターンの 内がわが ＋）
//   外の手・内の手＝その 腕の 肩から 見た 手の 場所（cm）[体の 外へ, 下へ, 谷へ]（上下は まっすぐの 上下。体が たおれても かわらない）／足の幅＝左右の ブーツの 間（cm、雪の 上）
// 目標の もと（v798。技術選・レースは いまも これ。基本は v800 で 下の 見本に かえた）
//   見本の 動画 20コマ（左右 1回ずつの ターン）を 1コマずつ 骨組みに して 読んだ：脚の横 切り替え 5°・2割の 所 44°・まん中 63°・8割 47°、上体の横は その 4〜7割、むねは いつも 谷、
//   外の 脚は 前半が いちばん 長く 踏み込みで 少し 曲がる、弧の きつさは 切り替えで ほぼ 0 で まん中に 集まる。写真から じかに 測れない ひざ・すね・前傾は、この 見えかたに 合う ように 決めた。
//   最大荷重の 内の ひざは 大回転の 実測とも 合う：上級レーサー 67〜113°（Kröll ほか「Kinetic and kinematic comparison of alpine ski racing disciplines」）、フランス代表 20人の 最小 64±9°（Alhammoud ほか 2020, doi:10.3389/fspor.2020.00056）
// 基本の 目標の もと（v800）
//   ふつうの 中回りを つなぐ 見本の 動画 60コマ（前から 40・後ろと 横から 20。左右の ターンの 平均）を 1コマずつ 骨組みに して 読んだ。ターン 1回の 0・8・20・35・50・60・72・88% で：
//   外ひざ 120・132・142・148・146・136・124・107／上体 31・34・42・46・47・47・45・36／上体の横 3・6・12・17・25・31・25・17／脚の横 2・14・38・52・64・65・52・25／足の幅 23・23・27・32・40・41・34・25cm
//   手は 腕の 長さの 比（この 人の 腕は 見本の 0.93倍）を かけた。内ひざの 10%・22% は 外の 脚に かくれて 読めないので 前後を つないだ 値。
//   脚の横は 前の 見本（v798 の 20コマ：5・24・46・63・47）と 今度の 見本（2・18・40・64・39）の 間。10% だけ、画面の 見本が 少し 早く たおれる 分 大きい
//   読み方：背中の 上の ほうを 丸めて 頭は 起こす、両手は いつも 体の 前。足は 体が 起きると すぐ よる
// 手の 目標の もと（v809。3つの 形とも）
//   v800〜808 は 見本の 手の 場所を「谷から 見て」そのまま 入れて いた（終わりに 外の 手が 体の 前を よこぎる）。見本の 人は 手を むねの 前に おいた まま、終わりに 上体ごと 30〜45° 進む 方へ 向きを かえて いる だけだった。
//   この 人は むねが 谷を 向いた ままなので、手だけが 進む 方へ ふれて 見えた（両うでが むねの 正面から 45〜67° 進む 方へ）。いまは「むねから 見て」ほぼ 同じ 所：外の 手は 少し 外・上へ、内の 手は 少し むねの 前へ。
//   ターンの 前半〜まん中の 手は 見本と 同じ（外 33,31,22 → 32,25,23 → 31,22,26、内 −2,39,17 → 1,41,20 → 9,45,16。肩から 外・下・谷へ cm）。フリーランでは 手が 静かな ことと、後半に 進む 方へ 向かない ことを 見る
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
// v798 の 見本の 動画の 同じ 場面：脚の横 7・24・46・63・47、上体の横 3・11・20・33・31（技術選は これより 上体を 起こし ぎみ、レースは より 低く 前へ）
const GOAL = {
  基本:   { 外ひざ: [120, 134, 143, 144, 114], 内ひざ: [120, 130, 106,  76,  80], すね: [18, 11, 13, 17, 23], 上体: [31, 35, 42, 47, 40], 脚の横: [ 5, 26, 44, 63, 40], 上体の横: [ 1,  7, 14, 28, 21],
            外の手: [[23, 32, 22], [30, 24, 23], [31, 21, 24], [31, 18, 26], [28, 24, 26]], 内の手: [[21, 32, 24], [11, 35, 28], [7, 36, 28], [4, 37, 28], [12, 36, 26]], 足の幅: [23, 24, 28, 40, 30] },
  技術選: { 外ひざ: [119, 154, 151, 138, 120], 内ひざ: [120, 112,  84,  70,  72], すね: [24, 14, 15, 21, 25], 上体: [21, 19, 22, 31, 25], 脚の横: [ 9, 28, 50, 66, 47], 上体の横: [-4,  9, 20, 31, 23],
            外の手: [[28, 29, 23], [39, 17, 20], [43, 10, 19], [42, 7, 21], [35, 15, 27]], 内の手: [[22, 29, 28], [8, 34, 30], [4, 39, 28], [6, 40, 27], [12, 38, 26]] },
  レース: { 外ひざ: [109, 152, 149, 136, 112], 内ひざ: [110, 110,  81,  68,  68], すね: [27, 15, 16, 22, 27], 上体: [29, 28, 32, 40, 34], 脚の横: [10, 29, 52, 69, 49], 上体の横: [-7,  7, 21, 37, 29],
            外の手: [[20, 32, 27], [32, 22, 25], [36, 16, 25], [34, 14, 28], [24, 21, 34]], 内の手: [[10, 32, 32], [-1, 34, 33], [-1, 39, 30], [1, 36, 29], [9, 38, 28]] },
};
const OK = 5, CM = 6, FEET = 4;                      // 見本は ±5°・手は ±6cm・足の 幅は ±4cm
// フリーラン（板が 谷から 20° それたら 反対の 矢印を 押す＝谷へ むかって ターンを つなぐ。行きすぎて 約40° まで 横を 向く）
const RUN = { 基本: [135, 149], 技術選: [133, 147], レース: [130, 144] }; // ターン中の 外の ひざの まん中の 値
const HOP = 12;                                      // 1コマ（1/60秒）で ひざが かわって よい 角度（v796 は 最大 15.7°）
const LATE = .1;                                     // 体が 反対へ たおれるのは、道が 反対へ 曲がり はじめてから この 秒数まで（v797 は 0.2秒 おくれて いた＝体が 板に ふられて 見える）
const SOFT = .5, PEAK = 1.5;                         // 弧：ターンの 2割の 所の きつさは いちばん きつい 所の 5割まで（入りは ゆるく）、いちばん きつい 所は 平均の 1.5倍から（踏んで 曲がる）。見本の 動画は 3割・2倍
// 手（v809〜）：むねから 見た 手の 動く はんい（いちばん 動く 向き。cm。v808 は 33〜60）・速さ（平均 m/秒。v808 は .46〜.50）・ストックの 回る 速さ（平均 毎秒°。v808 は 81〜105）と、
//  ターンの 後半（体の たおれと 板の 向きが 同じ がわ）に うでが 横へ 向く 向き（むねの 正面から 進む 方へ 何度。まん中の 値。v808 は 中の手 67〜81・外の手 −38〜＋46）
//  中の ストックも まっすぐ うしろへ（むねの まうしろから 進む 方へ 何度。いまは 12〜13、外へ 向けて いた ときは 21〜30、v808 の 基本は 39）。中の棒＝その 上限、脚＝ストックと 脚の 骨の 間（cm。ズボンの 太さ 約7cm より 近いと 当たって 見える）
const HAND = { はんい: 25, はやさ: .3, 棒: 60, 中の手: 48, 外の手: -15, 中の棒: 18, 脚: 10 };
const FACE = 15;                                     // 板が 谷から 25°より 横を 向いて いる ときの、むねの 向き（谷から。まん中の 値）：脚と 板だけが 左右に 動き、むねは 谷を 向いた まま

// 足の 幅（v799〜。左右の ブーツの 間 cm、雪の 上）：ふだんは せまく、速い ターンだけ 開く（v800：基本は 見本に 合わせて 38cm まで）。[速さ m/秒, 曲げるか, 下, 上]
const WIDE = [['まっすぐ 時速50km', 14, 0, 20, 24], ['ゆっくり 曲がる 時速18km', 5, 1, 20, 28], ['速く 曲がる 時速58km', 16, 1, 35, 41]];

// つまみ「谷足のひざ開き」「山足のひざ開き」（v804〜）：[名前, 谷足 cm, 山足 cm]。見本の 最大荷重で、動かした 方の ひざだけが その 向きへ 3〜7cm 動き（もう 片方は .7cm まで）、ひざの 曲げは 3°・腰の 高さは 1cm までしか かわらない。左右の ターンで 同じ
const KNEE = [['谷足 ＋5', 5, 0], ['谷足 −5', -5, 0], ['山足 ＋5', 0, 5], ['山足 −5', 0, -5]];

// ページの 中で 測る（three.js の 名前は 使わず、行列から じかに 計算する）
function measure(fall, snow) {   // fall：谷の 向き（rad。0＝＋z）、snow：雪に 垂直な 向き（むねから 見た 手 arms も 測る とき）
  const D = 180 / Math.PI, B = window.__m3d.rig().SB, LT = B.LT, LS = B.LS;   // もも・すねの 長さは 人の 骨組み（map3d.js の RIG）から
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
  const R = [Math.cos(fall), 0, -Math.sin(fall)], lat = v => Math.atan2(dot(v, R), v[1]) * D, w = sub(sh[0], sh[1]), c = Math.atan2(-w[2], w[0]) - fall; // R：谷を 向いた 人の 左
  leg.forEach((l, k) => { l.side = lat(sub(hip[k], pt(B.shin[k], LS / 2))); });
  const V = [Math.sin(fall), 0, Math.cos(fall)], hand = [0, 1].map(k => { const h = sub(pt(B.farm[k], .125), sh[k]); return [(k ? -1 : 1) * dot(h, R), -h[1], dot(h, V)].map(x => x * 100); }); // V：谷の 向き
  const arms = snow && (() => { const U = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = U(sub(sh[0], sh[1])), f = U(X(l, snow)), u = X(f, l); // 肩の 線の 左・その 上・むねの 前
    return [0, 1].map(k => { const h = sub(pt(B.farm[k], .125), sh[k]), p = U(sub(pt(B.bask[k], 0), pt(B.glove[k], 0))); const g = pt(B.glove[k], 0), b = pt(B.bask[k], 0), seg = (q, a, c) => { const d = sub(c, a), t = Math.max(0, Math.min(1, dot(sub(q, a), d) / dot(d, d))); return Math.hypot(...q.map((x, i) => x - a[i] - d[i] * t)); }; let near = 9; // near＝ストックと 脚（もも・すね）の いちばん 近い きょり
      for (let n = 3; n <= 24; n++) { const q = g.map((x, i) => x + (b[i] - x) * n / 24); for (const j of [0, 1]) near = Math.min(near, seg(q, hip[j], pt(B.thigh[j], LT / 2)), seg(q, pt(B.shin[j], -LS / 2), pt(B.shin[j], LS / 2))); }
      return { h: [l, u, f].map(a => dot(h, a) * 100), p: [l, u, f].map(a => dot(p, a)), near: near * 100 }; }); })();
  const feet = [0, 1].map(k => { let o = window.__m3d.rig().boots().ski[k]; while (o.parent !== B.thigh[k].parent) o = o.parent; return o.position; });
  return { leg, hand, arms, feet: Math.hypot(feet[0].x - feet[1].x, feet[0].y - feet[1].y) * 100, trunk: Math.atan2(dot(t, f) / fl, t[1]) * D, side: lat(t), body: lat(sub(mid(...sh), mid(pt(B.shin[0], LS / 2), pt(B.shin[1], LS / 2)))), chest: Math.atan2(Math.sin(c), Math.cos(c)) * D };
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
  let bad = 0; const f = (x, n = 5) => x.toFixed(0).padStart(n), mark = (x, g, tol = OK) => Math.abs(x - g) <= tol ? ' ' : (bad++, '✕');
  try {
    const { page, errs } = await open(browser, url, 0);
    await page.evaluate(() => document.querySelector('#mmStudio').click()); await page.waitForTimeout(800);
    for (let k = 0; k < STYLES.length; k++) {
      const G = GOAL[STYLES[k]], rows = [];
      await page.evaluate(k => { const s = document.querySelector('#stStyle'); s.selectedIndex = k; s.dispatchEvent(new Event('change', { bubbles: true })); }, k);
      for (const at of AT) {
        await page.evaluate(v => { const t = document.querySelector('#stTime'); t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); }, at);
        await page.waitForTimeout(250);
        const m = await page.evaluate(measure, 0);
        if (m.leg.some(l => l.gap > .01)) throw new Error('もも・すねの 長さが map3d.js と ちがう（measure の LT・LS を 直す）');
        rows.push({ 外ひざ: m.leg[1].knee, 内ひざ: m.leg[0].knee, すね: m.leg[1].shin, 上体: m.trunk, 脚の横: m.leg[1].side, 上体の横: m.side, 外の手: m.hand[1], 内の手: m.hand[0], 足の幅: m.feet });
      }
      console.log(`\n── 見本：${STYLES[k]}（左ターン。測った 角度／目標。✕＝${OK}°より ちがう${G.外の手 ? `。手は 肩から 外・下・谷へ cm（${CM}cm まで）、足の幅は ${FEET}cm まで` : ''}）──`);
      for (const key of Object.keys(G)) console.log('  ' + key.padEnd(4, '　') + rows.map((r, i) => Array.isArray(G[key][i]) ? `${r[key].map(x => x.toFixed(0)).join(',')}／${G[key][i].join(',')}${mark(Math.max(...r[key].map((x, n) => Math.abs(x - G[key][i][n]))), 0, CM)}` : `${f(r[key])}／${G[key][i]}${mark(r[key], G[key][i], key === '足の幅' ? FEET : OK)}`).join('  '));
      if (k === 0) console.log('  （左から ' + SCENE.join('・') + '）');
    }
    console.log('\n── ひざの 開きの つまみ（基本・最大荷重。0 の 形から 動いた cm。＋＝開く）──');
    await page.evaluate(() => { const s = document.querySelector('#stStyle'); s.selectedIndex = 0; s.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('#stTabs [data-t="form"]').click(); });
    for (const [side, at, o] of [['左ターン', 250, 1], ['右ターン', 750, 0]]) {     // o：谷足（外の 足）の 番号。左足 0・右足 1
      const read = async (O, I) => {
        await page.evaluate(([at, O, I]) => { const put = (e, v, n) => { e.value = v; e.dispatchEvent(new Event(n, { bubbles: true })); };
          for (const [k, v] of [['kneeO', O], ['kneeI', I]]) for (const n of ['input', 'change']) put(document.querySelector(`#fmMain input[data-key="${k}"]`), v, n); put(document.querySelector('#stTime'), at, 'input'); }, [at, O, I]);
        await page.waitForTimeout(250);
        return page.evaluate(() => { const B = window.__m3d.rig().SB, pt = (o, y) => { const e = o.matrixWorld.elements; return [e[4] * y + e[12], e[5] * y + e[13], e[6] * y + e[14]]; }; let top = B.pelvis; while (top.parent) top = top.parent; top.updateMatrixWorld(true); return [0, 1].map(k => { let g = window.__m3d.rig().boots().ski[k]; while (g.parent !== B.thigh[k].parent) g = g.parent; const e = g.matrixWorld.elements, l = Math.hypot(e[8], e[9], e[10]); return [pt(B.thigh[k], -B.LT / 2), pt(B.thigh[k], B.LT / 2), pt(B.shin[k], B.LS / 2), [e[8] / l, e[9] / l, e[10] / l]]; }); }); // 腰の つけね・ひざ・足首・板の 前
      };
      const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((t, x, i) => t + x * b[i], 0), len = a => Math.hypot(...a), bend = L => Math.acos(dot(sub(L[0], L[1]), sub(L[2], L[1])) / len(sub(L[0], L[1])) / len(sub(L[2], L[1]))) * 180 / Math.PI;
      const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const A = await read(0, 0), side1 = [0, 1].map(k => { const v = cross(sub(A[k][0], A[k][2]), A[k][3]), l = len(v), g = Math.sign(dot(v, sub(A[k][2], A[1 - k][2]))); return v.map(x => x / l * g); }); // 脚と 板の 前に 直角な 横（もう 片方の 足と 反対が ＋）
      const off = (L, k) => { const d = sub(L[k][0], L[k][2]), v = sub(L[k][1], L[k][2]), t = dot(v, d) / dot(d, d); return dot(v.map((x, i) => x - d[i] * t), side1[k]) * 100; }; // 腰の つけね → 足首の 線から ひざまで
      console.log(`  ${side}　` + (await KNEE.reduce(async (p, [n, O, I]) => { const out = await p, L = await read(O, I), d = [o, 1 - o].map(k => off(L, k) - off(A, k)), g = O ? 0 : 1, dir = Math.sign(O || I), kn = Math.max(...[0, 1].map(k => Math.abs(bend(L[k]) - bend(A[k])))), hip = Math.max(...[0, 1].map(k => Math.abs(L[k][0][1] - A[k][0][1]))) * 100;
        const ok = d[g] * dir >= 3 && d[g] * dir <= 7 && Math.abs(d[1 - g]) <= .7 && kn <= 3 && hip <= 1; if (!ok) bad++; return [...out, `${n} → 谷足 ${d[0].toFixed(1)}・山足 ${d[1].toFixed(1)}（曲げ ${kn.toFixed(1)}°・腰 ${hip.toFixed(1)}cm）${ok ? '' : ' ✕'}`]; }, Promise.resolve([]))).join('　'));
      const Z = await read(0, 0), back = Math.max(...Z.flat().flatMap((p, i) => p.map((x, j) => Math.abs(x - A.flat()[i][j])))) * 100; if (back > .05) { bad++; console.log(`  ✕ 0 に もどしても 元の 形に ならない（${back.toFixed(2)}cm）`); }
    }
    if (errs.length) { bad++; console.log('  ✕ ページの エラー：' + errs[0]); }
    await page.context().close();

    if (!process.argv.includes('--studio')) {
      console.log('\n── フリーラン（約13° の 斜面・時速47km〜・ターンを つなぐ）──');
      for (let k = 0; k < STYLES.length; k++) {
        const { page, errs } = await open(browser, url, k);
        const log = await page.evaluate(async src => {
          const measure = eval('(' + src + ')'), F = window.__fr, gr = F.ground, fall = o => Math.atan2(gr(o.x - 18, o.z) - gr(o.x + 18, o.z), gr(o.x, o.z - 18) - gr(o.x, o.z + 18)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)) * 180 / Math.PI, K = window.__clk, frame = () => new Promise(requestAnimationFrame), key = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, code: k, bubbles: true }));
          for (const G of [WebGL2RenderingContext, WebGLRenderingContext]) for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (G.prototype[n]) G.prototype[n] = () => {}; // 絵は 描かない（計算だけ。はやい）
          K.t = 1e5; K.on = true; F.go('course:centerD'); for (let i = 0; i < 90; i++) await frame(); F.tp(398, -11, 1.75);
          const log = []; let side = '', to = 1;                     // to：左 ＋1・右 −1
          for (let i = 0; i < 540 && F.FR.on; i++) {
            const g = i / 60; if (wrap(F.FR.h - fall(F.FR)) * to > 20) to = -to; const want = g < .5 ? '' : to > 0 ? 'ArrowLeft' : 'ArrowRight';
            if (want !== side) { if (side) key('keyup', side); if (want) key('keydown', want); side = want; }
            if (F.FR.v < 13) F.FR.v = 13;
            await frame(); const o = F.FR, dn = fall(o), nx = (gr(o.x - .6, o.z) - gr(o.x + .6, o.z)) / 1.2, nz = (gr(o.x, o.z - .6) - gr(o.x, o.z + .6)) / 1.2, nl = Math.hypot(nx, 1, nz), m = measure(dn, [nx / nl, 1 / nl, nz / nl]), a = m.leg.map(l => l.knee);
            if (g > 1.5 && !o.crash && !o.air) log.push([Math.max(...a), Math.min(...a), o.w, m.body, wrap(o.h - dn), m.chest, m.arms, i]); // 外の ひざ・内の ひざ・曲がる 速さ・体の 横の たおれ・板の 向き・むねの 向き（谷から）・手・コマ
          }
          if (side) key('keyup', side); K.on = false; return log;
        }, measure.toString());
        const mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1], S = STYLES[k], R = RUN[S];
        const turn = log.filter(a => a[0] - a[1] > 20), out = mid(turn.map(a => a[0])), inn = mid(turn.map(a => a[1]));   // 左右の ひざの 差が 20°より 大きい ＝ ターン中
        let hop = 0; for (let i = 1; i < log.length; i++) hop = Math.max(hop, Math.abs(log[i][0] - log[i - 1][0]), Math.abs(log[i][1] - log[i - 1][1]));
        const cross = j => log.map((a, i) => i).filter(i => i && (log[i - 1][j] > 0) !== (log[i][j] > 0)).filter((i, n, a) => !n || i - a[n - 1] > 20); // ＋と − が 入れかわる コマ
        const W = cross(2), L = cross(3), late = mid(W.map(i => L.reduce((b, l) => Math.abs(l - i) < Math.abs(b - i) ? l : b, 1e9) - i)) / 60;     // 道が 反対へ 曲がり はじめて → 体が 反対へ たおれる
        const arc = W.slice(1).map((e, n) => { const a = log.slice(W[n], e).map(r => Math.abs(r[2])), M = Math.max(...a); return [a[Math.round(a.length * .2)] / M, M * a.length / a.reduce((x, y) => x + y)]; });
        const soft = mid(arc.map(a => a[0])), peak = mid(arc.map(a => a[1])), chest = mid(log.filter(a => Math.abs(a[4]) > 25).map(a => Math.abs(a[5])));
        const X = c => c ? '' : (bad++, ' ✕'); if (errs.length) { bad++; console.log('  ✕ ページの エラー：' + errs[0]); }
        console.log(`  ${S.padEnd(3, '　')} ひざ 外 ${f(out, 3)}（${R.join('〜')}）${X(out >= R[0] && out <= R[1])}・内 ${f(inn, 3)}・1コマの かわり 最大 ${hop.toFixed(1)}°（${HOP} まで）${X(hop <= HOP)}　体の 入れかえ ${late.toFixed(2)}秒（${LATE} まで）${X(late <= LATE)}　弧 2割の 所 ${soft.toFixed(2)}（${SOFT} まで）${X(soft <= SOFT)}・山 ${peak.toFixed(2)}倍（${PEAK} から）${X(peak >= PEAK)}　むね ${f(chest, 2)}°（${FACE} まで）${X(chest <= FACE)}`);
        // 手：むねから 見て 静かか、後半に 進む 方へ 向かないか
        const pct = (a, q) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(q * b.length))]; }, avg = a => a.reduce((x, y) => x + y, 0) / a.length, two = f => avg([0, 1].map(f)), next = log.slice(1).map((a, i) => [log[i], a]).filter(([a, b]) => b[7] === a[7] + 1);
        const range = Math.max(...[0, 1, 2].map(j => two(k => { const v = log.map(a => a[6][k].h[j]); return pct(v, .98) - pct(v, .02); }))), speed = two(k => avg(next.map(([a, b]) => Math.hypot(...b[6][k].h.map((x, j) => x - a[6][k].h[j])) * .6)));
        const pole = two(k => avg(next.map(([a, b]) => Math.acos(Math.min(1, b[6][k].p.reduce((t, x, j) => t + x * a[6][k].p[j], 0))) * 180 / Math.PI * 60)));
        const half = log.filter(a => Math.abs(a[3]) > 7 && a[4] * Math.sign(a[3]) > 12), dirOf = inn => mid(half.map(a => { const s = Math.sign(a[3]), h = a[6][(s > 0) === inn ? 0 : 1].h; return Math.atan2(h[0] * s, h[2]) * 180 / Math.PI; })), din = dirOf(true), dout = dirOf(false); // 左ターン（s ＋）の 中の 手は 左手 0
        const dp = mid(half.map(a => { const s = Math.sign(a[3]), q = a[6][s > 0 ? 0 : 1].p; return Math.atan2(q[0] * s, -q[2]) * 180 / Math.PI; })), near = Math.min(...log.flatMap(a => a[6].map(h => h.near)));
        console.log(`  ${'　'.repeat(3)} 手 はんい ${range.toFixed(0)}cm（${HAND.はんい} まで）${X(range <= HAND.はんい)}・速さ ${speed.toFixed(2)}m/秒（${HAND.はやさ} まで）${X(speed <= HAND.はやさ)}・ストック 毎秒${pole.toFixed(0)}°（${HAND.棒} まで）${X(pole <= HAND.棒)}　後半の 向き（進む 方へ。${half.length}コマ）中の手 ${din.toFixed(0)}°（${HAND.中の手} まで）${X(half.length > 30 && din <= HAND.中の手)}・外の手 ${dout.toFixed(0)}°（${HAND.外の手} まで）${X(half.length > 30 && dout <= HAND.外の手)}・中の ストック ${dp.toFixed(0)}°（${HAND.中の棒} まで）${X(half.length > 30 && dp <= HAND.中の棒)}　ストックと 脚の 間 ${near.toFixed(0)}cm（${HAND.脚} から）${X(near >= HAND.脚)}`);
        await page.context().close();
      }
    }

    if (!process.argv.includes('--studio')) {
      const { page, errs } = await open(browser, url, 0);
      const w = await page.evaluate(async L => {
        const F = window.__fr, K = window.__clk, frame = () => new Promise(r => requestAnimationFrame(r)), out = [];
        for (const G of [WebGL2RenderingContext, WebGLRenderingContext]) for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (G.prototype[n]) G.prototype[n] = () => {};
        K.t = 1e5; K.on = true; F.go('course:centerD'); for (let i = 0; i < 90; i++) await frame();
        const at = k => { let o = window.__m3d.rig().boots().ski[k]; const top = window.__m3d.rig().SB.thigh[k].parent; while (o.parent !== top) o = o.parent; return o.position; };
        for (const [, v, turn] of L) {
          F.tp(398, -11, 1.75); let s = 0, n = 0; if (turn) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
          for (let i = 0; i < 100; i++) { const o = F.FR; o.v = v; o.x = 398; o.z = -11; if (!turn) { o.h = 1.75; o.w = 0; } await frame(); if (i >= 80) { const a = at(0), b = at(1); s += Math.hypot(a.x - b.x, a.y - b.y); n++; } } // 同じ 所で 速さを たもつ
          if (turn) window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft', bubbles: true })); out.push(s / n * 100);
        }
        K.on = false; return out;
      }, WIDE);
      console.log('\n── 足の 幅（基本・はじめの 設定）──');
      WIDE.forEach(([n, , , a, b], i) => console.log(`  ${n}：${w[i].toFixed(0)}cm（${a}〜${b}）${w[i] >= a && w[i] <= b ? '' : (bad++, ' ✕')}`));
      if (errs.length) { bad++; console.log('  ✕ ページの エラー：' + errs[0]); }
      await page.context().close();
    }
  } finally { await browser.close(); srv.close(); }
  console.log(bad ? `\n✕ ${bad}か所 目標と ちがう` : '\n○ ぜんぶ 目標の とおり');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
