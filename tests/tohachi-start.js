#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：3Dマップが 早く 出る こと（v853〜）を たしかめる。
//   node tests/tohachi-start.js      … 約1分
'use strict';
const fs = require('fs'), path = require('path'), B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, S = JSON.stringify;
const { chromium } = require('playwright'), DIR = path.join(__dirname, '..', 'tohachi');

(async () => {
  const srv = await B.serve(path.join(__dirname, '..')), url = `http://127.0.0.1:${srv.address().port}/`, errs = [];
  const br = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (ls, hook, tab = '#map', vh = 780) => { const ctx = await br.newContext({ viewport: { width: 390, height: vh }, serviceWorkers: 'block' }), g = await ctx.newPage(), req = []; g.on('pageerror', e => errs.push(e.message)); g.on('request', r => req.push(r.url().replace(url + 'tohachi/', '').replace(/\?.*/, '')));
    await g.route(u => !u.href.startsWith(url), r => r.abort()); if (hook) await hook(g); await g.addInitScript(o => { for (const [k, v] of Object.entries(o)) if (localStorage.getItem('tohachi_' + k) === null) localStorage.setItem('tohachi_' + k, JSON.stringify(v)); }, { npc: false, frTold: true, ...ls });
    await g.goto(url + 'tohachi/?dbg3d' + tab, { waitUntil: 'commit' }); return { g, req, close: () => ctx.close() }; };
  const up = g => g.waitForFunction(() => window.__m3d && !document.querySelector('.m3d-poster') && document.querySelector('#m3dMsg').hidden, null, { timeout: 60000 }), ext = g => g.evaluate(() => __m3d.extOn());
  const outer = g => g.waitForFunction(() => __m3d.ri().other > 60000, null, { timeout: 60000 }).catch(() => {});

  const js = fs.statSync(path.join(DIR, 'map3d.js')).size, first = ['near3d_s.jpg', 'mid3d_s.jpg', 'sat3d_s.jpg', 'road3d_s.jpg', 'cafe3d_s.jpg'].reduce((n, f) => n + fs.statSync(path.join(DIR, 'img', f)).size, 0);
  ok('プログラムと はじめに 読む 写真が 小さい', js < 2.7e6 && first < 9e5 && !/data:image\/jpeg;base64,"\+/.test(fs.readFileSync(path.join(DIR, 'map3d.js'), 'utf8')), `${(js / 1e6).toFixed(2)}MB・${(first / 1e3).toFixed(0)}KB`);
  // プログラムが 来る 前から 絵が 出て いる
  let go; const gate = new Promise(r => go = r), a = await open({}, g => g.route('**/map3d.js*', async r => { await gate; r.continue(); }));
  const pic = await a.g.waitForFunction(() => { const p = document.querySelector('.m3d-poster'); return p && p.complete && p.naturalWidth > 500 && !document.querySelector('.m3d-canvas'); }, null, { timeout: 15000 }).then(() => true, () => false); go();
  ok('3D の プログラムより 先に 地図の 絵が 出る', pic); await up(a.g); ok('3D が できたら 絵は 消える', await a.g.evaluate(() => !!document.querySelector('.m3d-canvas') && !document.querySelector('.m3d-poster,.wait3d'))); await outer(a.g); await a.g.waitForTimeout(1500);
  await a.g.waitForFunction(() => __m3d.extOn() && __m3d.ed().sharp, null, { timeout: 60000 }).catch(() => {}); const at = f => a.req.indexOf(f);
  ok('まわりの スキー場（氷ノ山など）は、地図と 細かい 写真の あとから ひとりでに 足される', await ext(a.g) && at('map3d.js') >= 0 && at('map3d.js') < at('img/sat3d_s.jpg') && at('img/sat3d_s.jpg') < at('img/sat3d.jpg') && at('img/sat3d.jpg') < at('img/ext/ext_h.png'), S([at('map3d.js'), at('img/sat3d_s.jpg'), at('img/sat3d.jpg'), at('img/ext/ext_h.png')]));
  ok('「軽量」と「本格」の 切り替えは ない', await a.g.evaluate(() => !document.querySelector('[data-m3dkind]') && !/地図の種類/.test(document.body.textContent)));
  const seam = await a.g.evaluate(() => __m3d.xseam()); ok('地形の つぎ目に すき間・うら返しが ない', seam.bad === 0 && seam.flip === 0, S(seam).slice(0, 200)); const pose = await a.g.evaluate(() => __m3d.camAt());
  // 建物が 1軒ずつ ちゃんと 立って いる（v854 では、写真に 合わせた 建物を 1軒 作った ところで 組み立てが 終わり、ぜんぶ 消えて いた）
  { const b = await a.g.evaluate(() => { const V = [], v = []; let n = 0; window.__bld.children.forEach(m => { const p = m.geometry.attributes.position; n += p.count; for (let i = 0; i < p.count; i += 3) V.push([p.getX(i), p.getZ(i)]); }); const L = __m3d.ed().a; for (const [x, y] of L) { const [X, Z] = __m3d.xy(x, y); if (V.filter(q => Math.hypot(q[0] - X, q[1] - Z) < 14).length < 12) v.push([x, y]); } return { all: L.length, none: v, n }; });
    ok('建物が ぜんぶ 立って いる（フライングフォックス・ふもとの 宿など）', b.all >= 30 && !b.none.length && b.n > 20000, `${b.all}軒・頂点 ${b.n}${b.none.length ? '・ない ' + S(b.none) : ''}`); }
  ok('地図が 出た あとで 細かい 写真に 入れかわる', ['sat3d', 'road3d', 'cafe3d', 'near3d', 'mid3d'].every(n => a.req.includes(`img/${n}.jpg`)));
  // ながめる ときは 木を 遠くまで。すべる ときは 前と 同じ 遠さ（重く しない）
  const tf = () => a.g.waitForFunction(() => __m3d.ed().tf[0] === __m3d.ed().tf[2], null, { timeout: 20000 }).then(() => true, () => false); ok('ながめる ときは 林の 木が 遠くまで 出る', await tf());
  // QRコード（上の バー）：どの 画面でも 見えて、閉じたら また さわれる（前は ホームの 中に あり、ほかの 画面だと 見えないまま 開いて 固まった）
  { const L = []; for (const t of ['map', 'home', 'plan', 'play', 'info', 'map']) { await a.g.evaluate(t => document.querySelector(`#tabbar button[data-tab=${t}]`).click(), t); await a.g.waitForTimeout(250); await a.g.click('#qrOpen'); const s = await a.g.evaluate(() => { const b = document.querySelector('#qrSheet').getBoundingClientRect(); return b.width > 300 && b.height > 400; }); await a.g.click('#qrSheet form button'); const p = await a.g.evaluate(() => !document.querySelector('#qrSheet').open && !!document.elementFromPoint(195, 750).closest('#tabbar')); L.push([t, s, p]); }
    ok('QRコードは どの 画面でも 見えて、閉じたら また さわれる', L.every(x => x[1] && x[2]), S(L.filter(x => !(x[1] && x[2])))); const c0 = await a.g.evaluate(() => __m3d.camAt().p); await a.g.mouse.move(180, 330); await a.g.mouse.down(); await a.g.mouse.move(120, 300, { steps: 4 }); await a.g.mouse.up(); await a.g.waitForTimeout(600); ok('そのあと 地図も 動かせる', await a.g.evaluate(p => Math.hypot(...__m3d.camAt().p.map((v, i) => v - p[i])) > 20, c0)); }
  // 氷ノ山から すべる
  ok('出発地点の 一覧に まわりの 山も ある', (await a.g.evaluate(() => __fr.pkKeys())).includes('spot:hyonosen')); await a.g.evaluate(() => __fr.go('spot:hyonosen'));
  const rode = await a.g.waitForFunction(() => __fr.FR.on && __m3d.extOn(), null, { timeout: 60000 }).then(() => true, () => false); ok('氷ノ山から すべれる', rode, S(await a.g.evaluate(() => [__fr.FR.x, __fr.FR.z, __fr.FR.y].map(Math.round))));
  ok('すべる ときは 木を 出す 遠さが もとに もどる', await a.g.waitForFunction(() => __m3d.ed().tf[0] === __m3d.ed().tf[1], null, { timeout: 20000 }).then(() => true, () => false));
  await a.close();
  // まわりの スキー場が 来る 前に 氷ノ山を えらぶ → 待ってから すべり出す（先に 出た 地図の まま、変な 所から 始まらない）
  { let free; const w = new Promise(r => free = r), e = await open({}, g => g.route('**/ext_h.png*', async r => { await w; r.continue(); })); await up(e.g); await outer(e.g); await e.g.evaluate(() => __fr.go('spot:hyonosen')); await e.g.waitForTimeout(700); const s0 = await e.g.evaluate(() => __fr.FR.on || __m3d.extOn()); free();
    ok('来る 前に えらんでも、読みこんでから 氷ノ山で すべり出す', !s0 && await e.g.waitForFunction(() => __fr.FR.on && __m3d.extOn(), null, { timeout: 60000 }).then(() => true, () => false)); await e.close(); }
  // マップを 開く 前に 裏で 作って おく → 開くと すぐ 出る
  { const e = await open({}, null, ''); const made = await e.g.waitForFunction(() => window.__m3d && __m3d.ri().other > 60000 && !__m3d.camAt().bd && !document.querySelector('.m3d-poster'), null, { timeout: 60000 }).then(() => true, () => false); await e.g.waitForTimeout(600);
    ok('マップを 開く 前に、裏で 3D と まわりの 山まで できる（画面は ホームの まま）', made && await e.g.evaluate(() => document.body.dataset.tab === 'home' && !document.querySelector('#map3d').clientWidth)); ok('開くまでは 細かい 写真・まわりの スキー場を 読まない（通信量）', !e.req.some(u => /img\/ext\/|img\/(sat3d|near3d|mid3d|road3d|cafe3d)\.jpg/.test(u)));
    const t = await e.g.evaluate(async () => { const t0 = performance.now(), f = () => new Promise(r => requestAnimationFrame(r)); document.querySelector('[data-go3d]').click(); let wait = false; do { await f(); wait = wait || !!document.querySelector('.wait3d,.m3d-poster'); } while (!document.querySelector('#map3d').clientWidth || document.querySelector('.wait3d')); await f(); await f(); return [Math.round(performance.now() - t0), wait]; });
    ok('マップを 開くと、絵を はさまずに すぐ 3D が 出る', t[0] < 4000 && !t[1], S(t)); await e.g.waitForTimeout(1300); const p = await e.g.evaluate(() => __m3d.camAt()), far = Math.hypot(...p.p.map((v, i) => v - pose.p[i])); ok('じかに 開いた ときと 同じ 向き・大きさで うつる', far < 1 && Math.abs(p.d - pose.d) < 1, far.toFixed(2));
    ok('開いた あとで まわりの スキー場も 足される', await e.g.waitForFunction(() => __m3d.extOn() && __m3d.ed().sharp, null, { timeout: 60000 }).then(() => true, () => false)); await e.close(); }
  // アーティファクト：共有の データ（木・雪・線）が、裏の 用意の いろいろな ときに とどいても、エラーなく さいごまで 用意して 反映する
  for (const T of ['m', 'c', 'b']) { const n0 = errs.length, e = await open({}, g => g.addInitScript(T => { const at = '2030-01-01T00:00:00.000Z', row = (id, v) => ({ id, data: () => JSON.parse(JSON.stringify(v)) }); let f = null, k = 0;
      const send = x => f({ docs: [row('env_trees', { at: at + x, em: '', t: [500, 300, 1] }), row('env_powder', { at: at + x, png: '' }), row('beginner', { at: at + x, pts: [430, 210, 470, 260, 500 + x, 330] })] });
      const db = { collection: () => ({ onSnapshot: g => { f = g; return () => {}; } }), doc: () => ({ set: async () => {}, delete: async () => {} }) }; window.claude = { use: async n => n === 'db' ? db : n === 'user' ? { canEdit: async () => true } : null };
      const iv = setInterval(() => { if (f && (T === 'm' || T === 'c' && window.__m3d || document.querySelector('.m3d-canvas')) && k < 8) send(++k); if (k >= 8) { clearInterval(iv); window.__sent = true; } }, 90); }, T), '');
    const okk = await e.g.waitForFunction(() => window.__m3d && window.__sent && __m3d.ed().warm, null, { timeout: 60000 }).then(() => true, () => false); await e.g.waitForTimeout(400); ok(`用意の とちゅうで 共有の データが とどいても 止まらない（${T}）`, okk && errs.length === n0, errs.slice(n0, n0 + 2).join(' / ')); await e.close(); }
  // 画面を さわって いる 間は 裏の 仕事を 休む。通信量を おさえる 設定では 裏で 読まない
  { let free; const w = new Promise(r => free = r), e = await open({}, g => g.route('**/map3d.js*', async r => { await w; r.continue(); }), ''); await e.g.waitForTimeout(800); await e.g.evaluate(() => { window.__iv = setInterval(() => dispatchEvent(new Event('pointermove')), 60); }); free(); await e.g.waitForTimeout(3500); const s0 = await e.g.evaluate(() => !!window.__m3d); await e.g.evaluate(() => clearInterval(__iv));
    ok('画面を さわって いる 間は 休み、はなしたら つづける', !s0 && await e.g.waitForFunction(() => !!window.__m3d, null, { timeout: 60000 }).then(() => true, () => false)); await e.close();
    const s = await open({}, g => g.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } })), ''); await s.g.waitForTimeout(2500); ok('通信量を おさえる 設定では 裏で 読まない', !s.req.some(u => /map3d\.js|three\.module|img\/(terrain|sat3d)/.test(u))); await s.close(); }
  // v854：東鉢と スカイバレイだけを 先に 出す（まわりの 山の 絵を 止めて おく）。うしろの 地図の 絵が 山の かわり → 山が できたら ふつうの 描き方
  const hold = async () => { let free, free2; const w = new Promise(r => free = r), w2 = new Promise(r => free2 = r), o = await open({ npc: false }, async g => { await g.route('**/far3d_h.png*', async r => { await w; r.continue(); }); await g.route('**/img/ext/**', async r => { await w2; r.continue(); }); }, '#map', 664); // まわりの スキー場は くらべ終わるまで 止める（足されると 景色が 細かく なるので）。664 … ブラウザで 開いた スマホ（絵と 同じ きょり）。もっと たて長は tohachi-frame.js で
    await o.g.waitForFunction(() => window.__m3d && document.querySelector('.m3d-canvas') && !document.querySelector('.wait3d'), null, { timeout: 60000 }); await o.g.addStyleTag({ content: '.stage-map .map *{visibility:hidden!important} #map3d#map3d,#map3d .m3d-canvas,#map3d .m3d-poster{visibility:visible!important}' }); await o.g.waitForTimeout(600); return { ...o, free, free2 }; };
  const st = o => o.g.evaluate(() => ({ bd: __m3d.camAt().bd, pic: !!document.querySelector('.m3d-poster'), under: document.querySelector('#map3d').firstElementChild.className, far: __m3d.ri().other })), cut = async o => (await o.g.locator('#map3d').screenshot()).toString('base64');
  const h = await hold(), h0 = await st(h), i0 = await cut(h); ok('まわりの 山を 待たずに 東鉢と スカイバレイが 出る（うしろは 地図の 絵）', h0.bd && h0.pic && h0.under === 'm3d-poster', S(h0));
  h.free(); await up(h.g); await outer(h.g); await h.g.waitForTimeout(700); const h1 = await st(h), i1 = await cut(h), df = await h.g.evaluate(async ([a, b]) => { const L = await Promise.all([a, b].map(async s => { const im = new Image(); im.src = 'data:image/png;base64,' + s; await im.decode(); const c = document.createElement('canvas'); c.width = 90; c.height = 84; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 90, 84); return x.getImageData(0, 0, 90, 84).data; })); let n = 0; for (let i = 0; i < L[0].length; i += 4) if (Math.abs(L[0][i + 1] - L[1][i + 1]) > 40) n++; return n / 7560; }, [i0, i1]); h.free2();
  ok('山が できたら 絵は 消えて、見た目は ほとんど かわらない（絵と 3D が ずれない）', !h1.bd && !h1.pic && h1.far > h0.far && df < .01 && i0.length > 60000, `ちがう所 ${(df * 100).toFixed(1)}%`); await h.close();
  const m = await hold(); await m.g.mouse.move(180, 330); await m.g.mouse.down(); await m.g.mouse.move(230, 350, { steps: 4 }); await m.g.mouse.up(); await m.g.waitForFunction(() => !__m3d.camAt().bd && !document.querySelector('.m3d-poster'), null, { timeout: 15000 }).catch(() => {}); const m1 = await st(m); ok('山が できる 前に 動かしても 絵が 残らない', !m1.bd && !m1.pic, S(m1)); await m.g.evaluate(() => __fr.go(__fr.pkKeys().find(k => /^course:/.test(k))));
  ok('山が できる 前でも すべれる', await m.g.waitForFunction(() => __fr.FR.on, null, { timeout: 30000 }).then(() => true, () => false)); m.free(); m.free2(); await m.close();
  // プログラムが 読めない とき：絵の まま 止まらず、知らせが 出る
  const c = await open({}, g => g.route('**/map3d.js*', r => r.abort())); ok('読めない ときは 知らせが 出る（絵の まま 止まらない）', await c.g.waitForFunction(() => /読み込めません/.test(document.querySelector('#m3dMsg').textContent) && !document.querySelector('.m3d-poster:not(.gone)'), null, { timeout: 20000 }).then(() => true, () => false)); await c.close();
  ok('ページの エラー：なし', !errs.length, errs.slice(0, 3).join(' / ')); await br.close(); srv.close(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
