#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：「ほかの 色」で 作った 色が 覚えられ、スキー・スノボの どの 部分でも えらべる こと（v826〜）を たしかめる。
//   node tests/tohachi-color.js      … 約20秒
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; };
(async () => {
  const T = await B.start(), O = { ls: { povGear: 0, povCam: 1, rider3d: { ski: { pants: '#13579b' } } } }, p = await T.open(O), P = p.page;
  const make = (k, c) => P.evaluate(([k, c]) => { for (const t of ['input', 'change']) { const e = document.querySelector(`#rcList input[data-k="${k}"]`); e.value = c; e.dispatchEvent(new Event(t, { bubbles: true })); } }, [k, c]);
  const has = (c, box = '#rcList') => P.evaluate(([c, b]) => [...document.querySelectorAll(`${b} .rc-sw[data-c="${c}"]`)].map(e => e.dataset.k), [c, box]);
  const press = q => P.evaluate(q => document.querySelector(q).click(), q), get = () => P.evaluate(() => { const g = k => JSON.parse(localStorage.getItem('tohachi_' + k) || 'null'), c = g('rider3d') || {}; return [{ ski: c.ski || {}, board: c.board || {} }, g('rider3dMine') || []]; });
  ok('前に 作って 使って いる 色も 一らんに 出る', (await has('#13579b')).length === 7);
  await press('#rcList .rc-sw[data-k="pants"][data-c="#2f6fdb"]'); ok('それを べつの 色に かえても のこる', (await has('#13579b')).length === 7);
  await make('jacket', '#aa33cc'); ok('服で 作った 色が 7つの 部分 ぜんぶに 出る', (await has('#aa33cc')).length === 7, (await has('#aa33cc')).join('・'));
  await press('#rcList .rc-sw[data-k="goggle"][data-c="#aa33cc"]'); let [C, L] = await get(); ok('ゴーグルにも 使える', C.ski.goggle === '#aa33cc' && C.ski.jacket === '#aa33cc');
  await press('#rcTabBoard'); ok('スノボでも えらべる', (await has('#aa33cc')).length === 7); await press('#rcList .rc-sw[data-k="gear"][data-c="#aa33cc"]');
  await make('boots', '#2b2d31'); [C, L] = await get(); ok('はじめから ある 色は ふえない', !L.includes('#2b2d31') && C.board.boots === '#2b2d31', L.join(' '));
  await press('#rcReset'); [C, L] = await get(); ok('「もとに もどす」でも 作った 色は のこる', L.includes('#aa33cc') && C.board.gear !== '#aa33cc');
  await P.reload(); await P.waitForFunction(() => window.__m3d && window.__fr, null, { timeout: 90000 }); ok('ひらきなおしても のこる', (await has('#aa33cc')).length === 7);
  await P.evaluate(() => { const e = document.querySelector('#stWearJ'); e.dispatchEvent(new Event('change', { bubbles: true })); }); ok('「すべりの設定→色」も 同じ 一らん', (await has('#aa33cc', '#stSws')).join() === 'jacket');
  await press('#rcTabSki'); await press('#rcList .rc-del[data-k="jacket"]'); [C, L] = await get(); ok('「この色を消す」：一らんから 消え、着て いる 色は そのまま', !L.includes('#aa33cc') && C.ski.jacket === '#aa33cc' && !(await has('#aa33cc')).length);
  for (let i = 0; i < 14; i++) await make('strap', '#0a0b' + (16 + i).toString(16)); [, L] = await get(); ok('12色まで（古い 色から 消える）', L.length === 12 && L[0] === '#0a0b1d', L.length + '色');
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
