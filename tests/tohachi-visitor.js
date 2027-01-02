#!/usr/bin/env node
// 現地ガイドの導線。実際の位置情報、共有先、外部サイトは使わない。
// node tests/tohachi-visitor.js
'use strict';
const path = require('path'), fs = require('fs'), assert = require('node:assert/strict');
const { chromium } = require('playwright'), { serve } = require('./tohachi-body');
(async () => {
  const root = path.join(__dirname, '..');
  const srv = await serve(root), origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
  try {
    const errors = [];
    const page = await browser.newPage({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    page.setDefaultTimeout(60000);
    page.on('pageerror', e => errors.push(e.message));
    await page.route(u => u.origin !== origin, route => route.abort());
    // 低速のソフトウェア描画環境でも状態遷移を調べられるよう、GPUへの描画だけ省く。
    const src = fs.readFileSync(path.join(root, 'tohachi/map3d.js'), 'utf8');
    await page.route(origin + '/tohachi/map3d.js*', route => route.fulfill({ contentType: 'text/javascript',
      body: src.replace('powerPreference:"high-performance"});', '$& renderer.compile=()=>new Set();renderer.initTexture=renderer.render=()=>{};') }));
    await page.addInitScript(() => {
      window.calls = 0;
      navigator.geolocation.watchPosition = (_, err) => { window.calls++; window.deny = () => err({ code: 1 }); return 8; };
      navigator.geolocation.clearWatch = () => {};
      navigator.share = data => { window.sent = data; return Promise.resolve(); };
      localStorage.setItem('tohachi_npc', 'false');
    });
    const tap = sel => page.locator(sel).tap(), home = id => tap('#vPanel [data-visit="' + id + '"]');
    const visible = sel => page.locator(sel).waitFor({ state: 'visible' });
    const close = () => tap('#vDialog .v-close');
    const place = key => tap('.pl-dialog [data-place="' + key + '"]');
    await page.goto(origin + '/tohachi/?dbg3d#toilets', { waitUntil: 'domcontentloaded' });
    await visible('.pl-dialog[open]');
    const rest = page.locator('.pl-group-list');
    assert.deepEqual(await rest.locator('h3').allTextContents(), ['東鉢のトイレ', 'スカイバレイのトイレ', '東鉢の休憩所・駐車場']);
    assert.match(await rest.nth(0).innerText(), /フライングフォックス/);
    assert.match(await rest.nth(1).innerText(), /24時間開放/);
    assert.match(await rest.nth(1).innerText(), /女性トイレにおむつ交換台/);
    assert.equal(await rest.locator('.pl-wc').count(), 6);
    await place('info-wc1');
    const pin = await page.locator('.pl-dialog a').getAttribute('href');
    assert.equal(new URL(pin).searchParams.get('query'), '35.386161,134.566904');
    const near = await page.evaluate(() => tohachiPlaces.nearest(__gps.ll2px(35.386161, 134.566904)));
    assert.equal(near.id, 'wc1');
    assert.ok(near.d < 1);
    await place('cat-rest');
    await place('info-wc');
    assert.match(await page.innerText('.pl-dialog'), /4号リフト乗り場のすぐ横[\s\S]*三角屋根/);
    // v888：4号側の トイレと 券売り場は、利用者が 知らせた 建物（3Dの 建物の 一覧の 48 と 54）を さす
    for (const [id, b] of [['wc', [791.15, 354.25]], ['ticket4', [792.75, 352.95]]]) assert.ok(src.includes(`[${b[0]},${b[1]},`), id + ' の 建物');
    assert.equal(await page.evaluate(() => tohachiPlaces.nearest([791.15, 354.25]).id), 'wc');
    assert.equal(await page.evaluate(() => tohachiPlaces.nearest([792.75, 352.95]).id), 'ticket4');
    await place('close');
    assert.equal(await page.evaluate(() => window.calls), 0);
    console.log('✓ トイレ一覧の直リンク、1号側の座標と4号側の目印、スカイバレイの設備');
    await tap('[data-visit=guide]');
    await tap('.quick4 [data-visit=first]');
    await visible('#vDialog [data-visit=pick-lift4]');
    await close();
    await tap('[data-visit=field]');
    await home('today');
    assert.equal(await page.locator('.v-table tbody tr').count(), 4);
    assert.match(await page.innerText('#vBody'), /通常/);
    await close();
    await home('back');
    await page.selectOption('#rgTo', 'marukoya');
    await tap('#rgSave');
    await page.selectOption('#rgFrom', 'valley');
    assert.equal(await page.locator('#rgRoute [data-rg-step]').count(), 3);
    assert.match(await page.innerText('#rgRoute'), /リフト2本/);
    await tap('#rgClose');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await visible('#vPanel');
    await home('back');
    assert.equal(await page.inputValue('#rgTo'), 'marukoya');
    await tap('#rgClose');
    console.log('✓ 初回案内、通常時刻、帰り先と現地モードの保存');
    assert.equal(await page.evaluate(() => window.calls), 0);
    await home('gps');
    await page.evaluate(() => window.deny());
    await visible('#gpsCard');
    assert.equal(await page.isVisible('#vShare'), false);
    await tap('#gpsX');
    await tap('#gpsBtn');
    await page.evaluate(() => __gps.pos(...__gps.px2ll(733, 369), 8));
    await tap('#vShare');
    assert.equal(await page.evaluate(() => window.sent), undefined);
    await tap('#vSend');
    const sent = await page.evaluate(() => window.sent);
    assert.match(sent.text, /1号リフト乗り場付近/);
    assert.match(sent.text, /±8m/);
    assert.match(sent.url, /^https:\/\/www\.google\.com\/maps\/search\/.*query=35[.]/);
    await close();
    await page.evaluate(() => __gps.pos(...__gps.px2ll(732, 367), 11, Date.now() - 150000));
    await tap('#vShare');
    assert.equal(await page.isDisabled('#vSend'), true);
    await close();
    await tap('#gpsX'); // v888：✕ は カードを しまうだけ。やめる ときは「現在地オフ」
    assert.equal(await page.evaluate(() => __gps.st().watch), true);
    await tap('#gpsBtn');
    await tap('#gpsOff');
    assert.equal(await page.evaluate(() => __gps.st().watch), false);
    console.log('✓ GPS拒否時、共有前の確認、古い位置の共有防止');
    await page.waitForFunction(() => window.__m3d && document.querySelector('#m3dMsg').hidden);
    assert.equal(await page.locator('#onSiteBtn').count(), 0); // v879：「現在地」と 重なって いた「現地」は やめた。現地ガイドは メニューから
    const guide = async () => { await tap('#menuBtn'); await tap('#m3dMenu [data-visit=menu]'); await visible('#vBody .v-grid'); };
    await guide();
    assert.equal(await page.isVisible('#vBody [data-visit=gps]'), false); // 地図の「現在地」と 同じ タイルは 出さない
    await tap('#vBody [data-visit=start]');
    await tap('#vBody [data-visit=pick-centerD]');
    await tap('.slope-open');
    await visible('.slope-plot');
    assert.equal(await page.locator('.slope-peaks button').count(), 2);
    await page.locator('.slope-peaks button').last().tap();
    await page.waitForFunction(() => __m3d.np.anim()?.previewEnd > .5);
    await tap('#runEnd');
    await tap('#mcX');
    await guide();
    await tap('#vBody [data-visit=food]');
    await tap('[data-place=info-fox]');
    await tap('[data-place=map-fox]');
    await visible('.pl-active .pl-pin:first-child');
    await tap('[data-place=look-photo]');
    assert.equal(await page.getAttribute('[data-place=look-photo]', 'aria-pressed'), 'true');
    await tap('[data-place=off]');
    assert.equal(await page.isVisible('.pl-bar'), false);
    await guide();
    await tap('#vBody [data-visit=rest]');
    for (const id of ['wc1', 'fox', 'wc', 'sv1', 'sv3', 'sv']) {
      await place('info-' + id);
      if (id.startsWith('sv')) assert.match(await page.locator('.pl-dialog a').getAttribute('href'), /^https:\/\/skyvalley\.jp\//);
      await place('map-' + id);
      await visible('.pl-pin.pl-wc:first-child[data-place="info-' + id + '"]');
      assert.equal(await page.locator('.pl-pin.pl-spot').count(), 1);
      assert.equal(await page.locator('#areaSw [aria-pressed=true]').getAttribute('data-a'), id.startsWith('sv') ? 'sv' : 'tohachi');
      await tap('.pl-bar [data-place=list]');
    }
    await place('cat-food');
    for (const id of ['fox', 'silver', 'chisato', 'mamapapa', 'rent', 'sv1', 'sv3']) assert.equal(await page.locator('.pl-dialog [data-place=info-' + id + ']').count(), 1);
    for (const [id, phone, label] of [['chisato', '079-667-8029', 'ちさと山荘'], ['mamapapa', '079-667-8243', 'ママス＆パパス'], ['rent', '079-667-8028', 'ロッジ鉢']]) {
      await place('info-' + id);
      assert.equal(await page.locator('.pl-dialog a[href^="tel:"]').getAttribute('href'), 'tel:' + phone);
      if (id === 'rent') assert.equal(await page.locator('.pl-dialog a[href="https://tohachi.jp/rental"]').count(), 1);
      await place('map-' + id);
      const pin = '.pl-pin.pl-food:first-child[data-place="info-' + id + '"]';
      await visible(pin);
      assert.equal(await page.innerText(pin), label);
      assert.equal(await page.locator('.pl-pin.pl-spot').count(), 1);
      assert.equal(await page.locator('.pl-bar [aria-pressed=true]').getAttribute('data-place'), 'look-snow');
      await tap('.pl-bar [data-place=list]');
    }
    await place('cat-all');
    assert.equal(await page.locator('.pl-dialog .pl-rent[data-place=info-rent]').count(), 1);
    await place('info-rent');
    assert.equal(await page.locator('.pl-dialog a[href^="tel:"]').getAttribute('href'), 'tel:079-667-8028');
    await place('cat-all');
    await place('info-arc');
    await place('map-arc');
    await visible('.pl-pin.pl-spot:first-child[data-place=info-arc]');
    assert.equal(await page.innerText('.pl-pin.pl-spot'), 'アルカンシェール');
    assert.deepEqual(await page.evaluate(() => [[779.91, 349.55], [759.46, 359.97], [739.25, 388.8]].map(q => tohachiPlaces.nearest(q).id)), ['mamapapa', 'arc', 'rent']);
    for (const [width, height] of [[800, 390], [640, 320]]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => {
        const tag = document.querySelector('.pl-pin.pl-spot').getBoundingClientRect();
        const buttons = document.querySelector('.map-locate').getBoundingClientRect();
        return tag.width && tag.left > buttons.right && tag.top > 0 && tag.bottom < innerHeight;
      });
    }
    await tap('.pl-bar [data-place=off]');
    await page.setViewportSize({ width: 390, height: 800 });
    // 駐車場10か所とレンタル5店：一覧・経路・電話・3Dのまとめ表示
    await guide();
    await tap('#vBody [data-visit=park]');
    await visible('.pl-dialog[open] [data-place=cat-park][aria-pressed=true]');
    const lots = page.locator('.pl-dialog .pl-group-list [data-place^="info-p"]'), shops = ['rent', 'kenken', 'tirol', 'chisatoR', 'hajime'];
    assert.equal(await lots.count(), 10);
    assert.equal(new Set(await lots.locator('b').allTextContents()).size, 10);
    assert.equal(await lots.filter({ hasText: 'まるこや駐車場' }).count(), 1);
    assert.match(await page.innerText('.pl-dialog'), /平日1,000円・土日祝1,500円/);
    // 案内の経路の行き先が、3Dの印と同じ所（1m以内）で、ふもとの集落の中（どちらかの乗り場から 150m以内）にある
    for (let i = 1; i <= 10; i++) {
      await place('info-p' + i);
      const to = new URL(await page.locator('.pl-dialog a[href*="google.com/maps/dir"]').getAttribute('href')).searchParams.get('destination').split(',').map(Number);
      const m = await page.evaluate(ll => { const q = __gps.ll2px(...ll); return [[733.75, 368.75], [792.5, 350]].map(b => Math.hypot(q[0] - b[0], q[1] - b[1]) * 3.8948); }, to);   // 1号・4号の乗り場
      assert.ok(Math.min(...m) < 150, `p${i} ${m}`);
      assert.match(await page.innerText('.pl-dialog strong'), new RegExp('約' + Math.max(1, Math.round(Math.min(...m) / 10)) * 10 + 'm'));
      await place('cat-park');
    }
    // まるこや駐車場（v881）：赤い屋根の小屋の前を指し、設備と料金の案内へ進める。「トイレ・休憩」の一覧からも開ける
    await place('cat-rest');
    await place('info-p8');
    assert.match(await page.innerText('.pl-dialog'), /まるこや駐車場[\s\S]*4号乗り場から直線で約90m[\s\S]*赤い屋根の小屋が目印/);
    assert.ok(await page.evaluate(() => { const q = __gps.ll2px(...new URL(document.querySelector('.pl-dialog a[href*="google.com/maps/dir"]').href).searchParams.get('destination').split(',').map(Number)); return Math.hypot(q[0] - 772.5, q[1] - 355.55) * 3.8948 < 20; }));
    await visible('.pl-dialog [data-place=parking]');
    await place('cat-rest');
    await place('cat-park');
    assert.deepEqual(await page.locator('#marukoya-parking .mp-amenities h4').allTextContents(), ['更衣室', '水洗トイレ', '雪落とし用のブラシ']);   // v882：水は 無くなり、ブラシがある
    await place('map-whole-park');
    await page.waitForFunction(() => document.querySelectorAll('.pl-pin.pl-dot:not([hidden])').length >= 9);
    await page.locator('.pl-pin.pl-dot[data-place=info-p10]').tap();
    await place('map-p10');
    await visible('.pl-pin.pl-spot:first-child[data-place=info-p10]');
    await tap('.pl-bar [data-place=list]');
    await place('cat-rent');
    assert.deepEqual((await page.locator('.pl-dialog .pl-item[data-place^=info-]').evaluateAll(a => a.map(x => x.dataset.place.slice(5)))).sort(), [...shops].sort());
    for (const [id, phone] of [['rent', '079-667-8028'], ['kenken', '079-667-7318'], ['tirol', '079-667-8420'], ['chisatoR', '079-667-8029'], ['hajime', '079-667-8705']]) {
      await place('info-' + id);
      assert.equal(await page.locator('.pl-dialog a[href^="tel:"]').getAttribute('href'), 'tel:' + phone);
      await place('cat-rent');
    }
    await place('map-whole-rent');
    for (const id of shops) await visible(`.pl-pin.pl-rent[data-place=info-${id}], .pl-pin.pl-food[data-place=info-${id}]`);
    await tap('.pl-bar [data-place=off]');
    console.log('✓ 駐車場10か所とレンタル5店の一覧・経路・電話、3Dのまとめ表示');
    await page.goto(origin + '/tohachi/?dbg3d&meals#food', { waitUntil: 'domcontentloaded' });
    await visible('.pl-dialog[open] [data-place=cat-food][aria-pressed=true]');
    assert.deepEqual(await page.locator('.pl-group-list h3').allTextContents(), ['東鉢の食事処', 'スカイバレイの食事処']);
    assert.equal(await page.evaluate(() => window.calls), 0);
    assert.deepEqual(errors, []);
    console.log('✓ センターDの難所、施設と航空写真の切り替え、トイレの3D表示と食事の一覧');
  } finally { await browser.close(); srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });
