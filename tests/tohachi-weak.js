#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：電波の 弱い ゲレンデでも すぐ 開ける こと（v863〜。sw.js）を たしかめる。
//   node tests/tohachi-weak.js      … 約1分半
// 通信の ようすを かえられる サーバーを 立てて、1回 ふつうに 見た（ホームだけ）あと、電波を 悪く して 開きなおす。
//   ok＝ふつう（4G くらい）・stall＝つながるのに 返事が 来ない・head＝とちゅうで 止まる・off＝圏外。文字の CSS など 外の サイトは いつも 返事を しない
'use strict';
const http = require('http'), net = require('net'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..', 'tohachi'), T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, S = JSON.stringify, sec = v => v < 0 ? '出ない' : (v / 1000).toFixed(1) + '秒';
const gz = new Map(), html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), J = /map3d\.js\?v=(\w+)/.exec(html)[1];

// 1つの 場面に 1つの サーバー（別の 出どころ＝控えも 別）。s.mode と s.page（ページの 中身）を かえられる。s.stop＝返事を しない お願い、s.full＝中身を 送った 回数
function serve() { const Q = [], s = { mode: 'ok', page: html, stop: null, full: {} };
  setInterval(() => { let left = 40000; while (left > 0 && Q.length) { const j = Q.shift(), n = Math.min(left, 8000, j.b.length - j.i); if (!j.r.destroyed) j.r.write(j.b.subarray(j.i, j.i + n)); j.i += n; left -= n; if (j.i < j.b.length && !j.r.destroyed) Q.push(j); else j.r.end(); } }, 20).unref(); // みんなで 2MB/秒
  const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]).replace(/^\/tohachi\//, ''); if (!u || u.endsWith('/')) u += 'index.html'; if (s.mode === 'stall' || (s.stop && s.stop.test(q.url))) return; if (s.mode === 'off') return q.socket.destroy();
    let b; try { b = u === 'index.html' ? Buffer.from(s.page) : fs.readFileSync(path.join(ROOT, u)); } catch (e) { r.writeHead(404); return r.end(); }
    const tag = '"' + crypto.createHash('md5').update(b).digest('hex') + '"', h = { 'content-type': T[path.extname(u)] || 'application/octet-stream', 'cache-control': 'max-age=1', etag: tag };
    if (s.mode === 'head') { r.writeHead(200, h); return r.write(b.subarray(0, 20000)); } if (q.headers['if-none-match'] === tag) { r.writeHead(304, h); return r.end(); }
    s.full[u] = (s.full[u] || 0) + 1; if (/\.(html|js|css)$/.test(u)) { if (!gz.has(tag)) gz.set(tag, zlib.gzipSync(b)); b = gz.get(tag); h['content-encoding'] = 'gzip'; } setTimeout(() => { r.writeHead(200, h); Q.push({ r, b, i: 0 }); }, 100); });
  return new Promise(d => srv.listen(0, '127.0.0.1', () => { s.url = `http://127.0.0.1:${srv.address().port}/tohachi/`; d(s); })); }

(async () => {
  const hole = net.createServer(k => k.on('error', () => {})); await new Promise(r => hole.listen(0, '127.0.0.1', r)); // 外の サイト
  const br = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', `--host-resolver-rules=MAP * 127.0.0.1:${hole.address().port}, EXCLUDE 127.0.0.1`] }), errs = [];
  const NEED = ['three.module.js', 'img/terrain.png', 'img/terrain_l.png', 'img/forest.png', 'img/trees.png', 'img/near3d_h.png', 'img/mid3d_h.png', 'img/far3d_h.png', 'img/sat3d_s.jpg', 'img/road3d_s.jpg', 'img/near3d_s.jpg', 'img/far3d.jpg'];
  const kept = async (p, js) => { for (let i = 0; i < 140; i++) { if (await p.evaluate(async ([L, js]) => { const c = await caches.open('tohachi-static-v1'), k = (await c.keys()).map(r => r.url.replace(/^.*\/tohachi\//, '')); return k.includes('map3d.js?v=' + js) && L.every(n => k.some(x => x.startsWith(n))); }, [NEED, js])) return true; await p.waitForTimeout(500); } return false; };
  const first = async () => { const s = await serve(), ctx = await br.newContext({ viewport: { width: 390, height: 780 } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(s.url, { waitUntil: 'commit' }); const all = await kept(p, J), tab = await p.evaluate(() => document.body.dataset.tab); await p.close(); return { s, ctx, all, tab }; };
  // 開いて、ページが 届きはじめるまで（wait。機械が いそがしくても ぶれにくい）・ホームが 使える ように なるまで・3Dマップが 出るまでの 時間
  const open = async (o, map) => { const p = await o.ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); const t0 = Date.now(), r = { p, wait: -1, home: -1, map: -1, ver: '' };
    if (await p.goto(o.s.url, { waitUntil: 'commit', timeout: 25000 }).then(() => true, () => false) && await p.waitForFunction(() => { const t = document.querySelector('#tabbar button[data-tab=map]'); return t && t.getBoundingClientRect().height > 0 && document.readyState !== 'loading'; }, null, { timeout: 25000 }).then(() => true, () => false)) { r.home = Date.now() - t0; r.wait = await p.evaluate(() => Math.round(performance.getEntriesByType('navigation')[0].responseStart)); r.ver = await p.evaluate(() => document.documentElement.dataset.ver || '');
      if (map) { const t1 = Date.now(); await p.click('#tabbar button[data-tab=map]'); if (await p.waitForFunction(() => document.querySelector('.m3d-canvas') && !document.querySelector('.wait3d'), null, { timeout: 60000 }).then(() => true, () => false)) r.map = Date.now() - t1; } }
    return r; };
  const newer = (n, js) => html.replace('<html', `<html data-ver="${n}"`).replace(`map3d.js?v=${J}`, `map3d.js?v=${js || J}`), marked = p => p.evaluate(async () => !!await (await caches.open('tohachi-pages-v1')).match(new URL('?weak', location.href.replace(/#.*/, '')).href));

  const A = async () => { const o = await first(); ok('ホームを 見た だけで、3Dマップの プログラムと 地形まで 控えに 入る', o.all && o.tab === 'home');
    ok('控えに 入れる ために、もう いちど 落とさない', ['index.html', 'map3d.js', ...NEED].every(n => o.s.full[n] === 1), S(['index.html', 'map3d.js', ...NEED].filter(n => o.s.full[n] !== 1).map(n => [n, o.s.full[n]])));
    o.s.mode = 'stall'; const a = await open(o, true); ok('電波が 弱い（返事が 来ない）とき：控えで 開く', a.wait >= 0 && a.wait < 6000, S([sec(a.wait), sec(a.home)])); ok('　3Dマップも 出る', a.map >= 0, sec(a.map)); await a.p.close();
    const b = await open(o); ok('　2回目からは ほとんど 待たない', b.wait >= 0 && b.wait < 2200, S([sec(b.wait), sec(b.home)])); await b.p.close();
    // 電波が もどる：新しい ページに かわり、「弱い」の しるしも 消える
    o.s.mode = 'ok'; o.s.page = newer(2); const c = await open(o); await c.p.waitForTimeout(2500); const m = await marked(c.p); await c.p.close(); const d = await open(o); ok('電波が もどったら 新しい ページに なる', d.ver === '2' && !m, S([c.ver, d.ver, m])); await d.p.close(); await o.ctx.close(); };
  const H = async () => { const o = await first(); o.s.mode = 'head'; const a = await open(o); ok('とちゅうで 止まる とき：控えで 開く', a.wait >= 0 && a.wait < 6000, S([sec(a.wait), sec(a.home)])); await a.p.close(); o.s.mode = 'off'; const b = await open(o, true); ok('圏外でも、すぐ 開いて 3Dマップまで 出る', b.wait >= 0 && b.wait < 2200 && b.map >= 0, S([sec(b.wait), sec(b.home), sec(b.map)])); await b.p.close(); await o.ctx.close(); };
  // 新しい ページだけ 届いて、3D の プログラムが まだ：そろって いた 前の ページを 出す（ページと プログラムは 組）
  const N = async () => { const o = await first(), J2 = 'ffffffff'; o.s.page = newer(3, J2); o.s.stop = new RegExp(J2); const a = await open(o); await a.p.waitForTimeout(1500); await a.p.close(); o.s.mode = 'stall'; const b = await open(o, true); ok('新しい ページだけ 届いた あとで 電波が 弱く なっても、3Dマップまで 出る', a.ver === '3' && b.ver === '' && b.map >= 0, S([a.ver, b.ver, sec(b.map)])); await b.p.close();
    o.s.mode = 'ok'; o.s.stop = null; const c = await open(o); await c.p.close(); const d = await open(o), k = await kept(d.p, J2); await d.p.close(); o.s.mode = 'stall'; const e = await open(o); ok('　プログラムも そろったら 新しい ページに なる', d.ver === '3' && k && e.ver === '3', S([d.ver, k, e.ver])); await e.p.close(); await o.ctx.close(); };
  await Promise.all([A(), H(), N()].map(p => p.catch(e => ok('さいごまで 動く', false, String(e.message || e).slice(0, 200)))));
  ok('文字の CSS は 画面を 止めない（iPhone は あとから 足した CSS も 待つので、印刷用と して 読む）', /l\.media="print";l\.onload=function\(\)\{l\.media="all";\};l\.href="https:\/\/fonts\.googleapis/.test(html));
  ok('ページの エラー：なし', !errs.length, errs.slice(0, 3).join(' / ')); await br.close(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
