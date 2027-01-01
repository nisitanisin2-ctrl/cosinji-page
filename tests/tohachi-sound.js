#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：風の 音だけ 消せる（v851〜）を たしかめる。v880〜：新雪の 音が 静かで やわらかい ことも 見る。
//   node tests/tohachi-sound.js      … 約1分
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
  // v880：新雪では つぶの 音（ザクザク・ザッ）が なく、やわらかい 音だけが 小さく 鳴る。圧雪の 音は そのまま。同じ 坂を 同じ 速さ（時速 43km）で まがり・ブレーキ
  const soft = async snow => { const q = await T.open({ snow, ls: { frSound: true, npc: false } }), r = await q.page.evaluate(async () => { const F = __fr.FR, S = __fr.snd, M = __m3d, run = async (sx, sy, v) => { for (let i = 0; i < 45; i++) { F.v = v; F.sx = sx; F.sy = sy; F.crash = null; M.step(1 / 60, 1); S.tick(1 / 60); await new Promise(r => setTimeout(r, 25)); } return S.meter().g; };
    window.__pl = (x, z) => 1500 - .36 * (z - 2760); __fr.tp(-880, 2760, 0); F.hold = false; S.wake(); const line = await run(0, 0, 12), turn = await run(.9, 0, 12); __fr.tp(-880, 2760, 0); const brake = await run(0, -1, 9); return { line, turn, brake }; }); await q.close(); return r; };
  const [hard, pow] = await Promise.all([soft(0), soft(30)]), G = g => `シャー ${g.gl}・低い音 ${g.ru}・エッジ ${g.ca}・横すべり ${g.sk}`, sum = g => g.gl + g.ru + g.ca + g.sk;   // 風は 入れない
  ok('圧雪：エッジと 横すべりの 音が 鳴る', hard.turn.ca > .15 && hard.brake.sk > .2, `曲がる［${G(hard.turn)}］ 止まる［${G(hard.brake)}］`);
  ok('新雪 30cm：つぶの 音は 鳴らない', ['line', 'turn', 'brake'].every(k => pow[k].ca <= .01 && pow[k].sk <= .01), `曲がる［${G(pow.turn)}］ 止まる［${G(pow.brake)}］`);
  ok('新雪 30cm：まっすぐは とても 小さく、曲がると ふくらむ（ぜんぶの 層を たしても 圧雪の 1/4より 小さい）', pow.line.gl > .003 && pow.line.gl < .3 * hard.line.gl && pow.turn.gl > 1.5 * pow.line.gl && sum(pow.turn) < .25 * sum(hard.turn) && sum(pow.brake) < .25 * sum(hard.brake), `まっすぐ ${pow.line.gl}（圧雪 ${hard.line.gl}）→ 曲がる ${pow.turn.gl}、ぜんぶで ${sum(pow.turn).toFixed(2)}（圧雪 ${sum(hard.turn).toFixed(2)}）`);
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
