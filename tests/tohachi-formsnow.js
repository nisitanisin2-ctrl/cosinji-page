#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：新雪を えらんで いても、すべりの設定の「フォーム」の 画面には 新雪を 出さない こと（v822〜）を たしかめる。
//   node tests/tohachi-formsnow.js      … 約15秒
// 「◯ cm 沈下」の 文字と 絵で 見る。「板と雪」の 画面（新雪を えらぶ 所）には 出る。設定した 新雪の 深さは かわらない。
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; };
(async () => {
  const T = await B.start();
  for (const g of [0, 1]) { const shot = {}, r = {};
    for (const snow of [0, 40]) { const p = await T.open({ snow, ls: { povGear: g }, draw: true }), P = p.page; r[snow] = {};
      await P.evaluate(() => { document.querySelector('#frExit')?.click(); __m3d.freeze(false); document.querySelector('#studioStart').click(); });
      for (const t of ['gear', 'form', 'gear']) { await P.evaluate(t => { document.querySelector(`#stTabs [data-t=${t}]`).click(); const p = document.querySelector('#stPlay'), i = document.querySelector('#stTime'); i.value = 250; i.dispatchEvent(new Event('input', { bubbles: true })); }, t); await P.waitForTimeout(700);
        r[snow][t] = await P.evaluate(() => [document.querySelector('#stPhase').textContent, document.querySelector('#pwStudio').value]); if (process.argv[2]) await P.screenshot({ path: `${process.argv[2]}/${g}_${snow}_${t}.png` }); }
      await p.close(); }
    console.log(g ? 'スノボ' : 'スキー'); ok('「板と雪」では 新雪が 出る', /沈下/.test(r[40].gear[0]), r[40].gear[0]); ok('「フォーム」では 出ない（新雪なしの ときと 同じ）', !/沈下/.test(r[40].form[0]) && r[40].form[0] === r[0].form[0], r[40].form[0]); ok('新雪の 深さの 設定は そのまま', r[40].form[1] === '40' && r[40].gear[1] === '40', r[40].gear[1] + 'cm'); }
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
