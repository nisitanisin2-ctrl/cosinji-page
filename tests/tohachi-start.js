#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：3Dマップが 早く 出る こと・「軽量」と「本格」（v853〜）を たしかめる。
//   node tests/tohachi-start.js      … 約1分
'use strict';
const fs = require('fs'), path = require('path'), B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, S = JSON.stringify;
const { chromium } = require('playwright'), DIR = path.join(__dirname, '..', 'tohachi');

(async () => {
  const srv = await B.serve(path.join(__dirname, '..')), url = `http://127.0.0.1:${srv.address().port}/`, errs = [];
  const br = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (ls, hook) => { const ctx = await br.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block' }), g = await ctx.newPage(), req = []; g.on('pageerror', e => errs.push(e.message)); g.on('request', r => req.push(r.url().replace(url + 'tohachi/', '').replace(/\?.*/, '')));
    await g.route(u => !u.href.startsWith(url), r => r.abort()); if (hook) await hook(g); await g.addInitScript(o => { for (const [k, v] of Object.entries(o)) if (localStorage.getItem('tohachi_' + k) === null) localStorage.setItem('tohachi_' + k, JSON.stringify(v)); }, { npc: false, frTold: true, ...ls });
    await g.goto(url + 'tohachi/?dbg3d#map', { waitUntil: 'commit' }); return { g, req, close: () => ctx.close() }; };
  const up = g => g.waitForFunction(() => window.__m3d && !document.querySelector('.m3d-poster') && document.querySelector('#m3dMsg').hidden, null, { timeout: 60000 }), ext = g => g.evaluate(() => __m3d.extOn());
  const outer = g => g.waitForFunction(() => __m3d.ri().other > 60000, null, { timeout: 60000 }).catch(() => {});

  const js = fs.statSync(path.join(DIR, 'map3d.js')).size, first = ['near3d_s.jpg', 'mid3d_s.jpg', 'sat3d_s.jpg', 'road3d_s.jpg', 'cafe3d_s.jpg'].reduce((n, f) => n + fs.statSync(path.join(DIR, 'img', f)).size, 0);
  ok('プログラムと はじめに 読む 写真が 小さい', js < 2.7e6 && first < 9e5 && !/data:image\/jpeg;base64,"\+/.test(fs.readFileSync(path.join(DIR, 'map3d.js'), 'utf8')), `${(js / 1e6).toFixed(2)}MB・${(first / 1e3).toFixed(0)}KB`);
  // 軽量：プログラムが 来る 前から 絵が 出て いる
  let go; const gate = new Promise(r => go = r), a = await open({}, g => g.route('**/map3d.js*', async r => { await gate; r.continue(); }));
  const pic = await a.g.waitForFunction(() => { const p = document.querySelector('.m3d-poster'); return p && p.complete && p.naturalWidth > 500 && !document.querySelector('.m3d-canvas'); }, null, { timeout: 15000 }).then(() => true, () => false); go();
  ok('3D の プログラムより 先に 地図の 絵が 出る', pic); await up(a.g); ok('3D が できたら 絵は 消える', await a.g.evaluate(() => !!document.querySelector('.m3d-canvas') && !document.querySelector('.m3d-poster,.wait3d'))); await outer(a.g); await a.g.waitForTimeout(1500);
  ok('はじめは 軽量：まわりの スキー場は 読まない', !await ext(a.g) && !a.req.some(u => /img\/ext\//.test(u)) && !a.req.includes('img/mid3d.jpg'), S(a.req.filter(u => /ext\//.test(u)).slice(0, 3)));
  ok('地図が 出た あとで 細かい 写真に 入れかわる', ['sat3d', 'road3d', 'cafe3d', 'near3d'].every(n => a.req.includes(`img/${n}.jpg`)));
  // ながめる ときは 木を 遠くまで。すべる ときは 前と 同じ 遠さ（重く しない）
  const tf = () => a.g.waitForFunction(() => __m3d.ed().tf[0] === __m3d.ed().tf[2], null, { timeout: 20000 }).then(() => true, () => false); ok('ながめる ときは 林の 木が 遠くまで 出る', await tf());
  // 軽量の まま 氷ノ山を えらぶと、足りない 所を 読んでから すべり出す
  ok('出発地点の 一覧に まわりの 山も ある', (await a.g.evaluate(() => __fr.pkKeys())).includes('spot:hyonosen')); await a.g.evaluate(() => __fr.go('spot:hyonosen'));
  const rode = await a.g.waitForFunction(() => __fr.FR.on && __m3d.extOn(), null, { timeout: 60000 }).then(() => true, () => false); ok('氷ノ山を えらぶと、読みこんで そこから すべる', rode, S(await a.g.evaluate(() => [__fr.FR.x, __fr.FR.z, __fr.FR.y].map(Math.round))));
  ok('すべる ときは 木を 出す 遠さが もとに もどる', await a.g.waitForFunction(() => __m3d.ed().tf[0] === __m3d.ed().tf[1], null, { timeout: 20000 }).then(() => true, () => false));
  ok('設定は 軽量の まま（地図の メニューと 景色の 設定）', await a.g.evaluate(() => [...document.querySelectorAll('[data-m3dkind=light]')].filter(b => b.getAttribute('aria-pressed') === 'true').length === 2 && localStorage.getItem('tohachi_map3dFull') !== 'true')); await a.close();
  // 本格：設定で えらぶ → すぐ 足す。つぎに 開いても 本格。すき間なし
  const b = await open({}); await up(b.g); await outer(b.g); await b.g.evaluate(() => document.querySelector('[data-m3dkind=full]').click()); await b.g.waitForFunction(() => __m3d.extOn(), null, { timeout: 60000 }); await b.g.waitForTimeout(1500);
  const seam = await b.g.evaluate(() => __m3d.xseam()); ok('本格に すると まわりの スキー場が 出る・読みなおし いらず', b.req.includes('img/ext/ext_h.png') && b.req.includes('img/mid3d.jpg')); ok('地形の つぎ目に すき間・うら返しが ない', seam.bad === 0 && seam.flip === 0, S(seam).slice(0, 200));
  await b.g.reload({ waitUntil: 'commit' }); await up(b.g); ok('つぎに 開いても 本格', await b.g.waitForFunction(() => __m3d.extOn(), null, { timeout: 60000 }).then(() => true, () => false) && await b.g.evaluate(() => document.querySelector('[data-m3dkind=full]').getAttribute('aria-pressed') === 'true')); await b.close();
  // プログラムが 読めない とき：絵の まま 止まらず、知らせが 出る
  const c = await open({}, g => g.route('**/map3d.js*', r => r.abort())); ok('読めない ときは 知らせが 出る（絵の まま 止まらない）', await c.g.waitForFunction(() => /読み込めません/.test(document.querySelector('#m3dMsg').textContent) && !document.querySelector('.m3d-poster:not(.gone)'), null, { timeout: 20000 }).then(() => true, () => false)); await c.close();
  ok('ページの エラー：なし', !errs.length, errs.slice(0, 3).join(' / ')); await br.close(); srv.close(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
