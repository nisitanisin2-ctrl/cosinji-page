#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：風の 音だけ 消せる（v851〜）を たしかめる。
//   node tests/tohachi-sound.js      … 約20秒
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; };

(async () => {
  const T = await B.start(), p = await T.open({ ls: { frSound: true, npc: false } }), pg = p.page, W = v => `#stWind [data-v="${v}"]`, press = v => pg.evaluate(q => document.querySelector(q).click(), W(v)), sel = () => pg.evaluate(q => document.querySelector(q).getAttribute('aria-pressed') === 'true', W(1));
  // 平らな 所を 時速 65km で まがりながら 1.2秒ぶん 鳴らして、音の 層ごとの 大きさを 読む
  const play = air => pg.evaluate(async air => { const F = __fr.FR, S = __fr.snd; S.wake(); for (let i = 0; i < 40; i++) { F.on = true; F.v = 18; F.w = .5; F.air = air; S.tick(1 / 30); await new Promise(r => setTimeout(r, 30)); } return S.meter(); }, air);
  await pg.mouse.click(200, 400); await pg.evaluate(() => __m3d.freeze(true)); ok('はじめは オン', await sel());
  const a = await play(false); ok('オン：すべる 音も 風の 音も 出る', a && a.state === 'running' && a.g.gl > .05 && a.g.wi > .05, JSON.stringify(a && a.g));
  await press(0); const b = await play(false); ok('オフ：風の 音は 0。すべる 音・エッジの 音は 前と 同じ', b.g.wi === 0 && Math.abs(b.g.gl / a.g.gl - 1) < .35 && Math.abs(b.g.ca / a.g.ca - 1) < .15 && b.rms > .005, JSON.stringify(b.g));
  const c = await play(true); ok('空中でも 風の 音は 出ない', c.g.wi === 0, JSON.stringify(c.g));
  await press(1); const d = await play(false); ok('オンに もどすと また 出る', d.g.wi > .05, d.g.wi); await press(0);
  ok('えらんだ ことを 覚える', await pg.evaluate(() => localStorage.getItem('tohachi_windSound')) === 'false'); await p.close();
  const q = await T.open({ ls: { windSound: false } }); ok('オフの まま 開いても オフ', await q.page.evaluate(s => document.querySelector(s).getAttribute('aria-pressed'), W(0)) === 'true'); await q.close();
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
