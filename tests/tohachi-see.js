#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：人の 手前の 木を 透かす 絵を、設定で 消せる（v852〜）を たしかめる。
//   node tests/tohachi-see.js      … 約30秒（OUT＝フォルダー：見た 絵を のこす）
// 木の すぐ 谷がわに 人を 立たせ、うしろの カメラとの 間に 木を はさんで、本当の 画面を くらべる。
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; };

// 人を 木の 4m 谷がわに 立たせる。はじめの 1回だけ 木を さがす（まわりに ほかの 木が ない 所）
function stand() {
  const F = __fr.FR, M = __m3d, g = __fr.ground, K = window.__k || (window.__k = {});
  for (let q = 1; !K.t && q < 6000; q++) { const b = __fr.tree((q * .6180339 % 1) * 2400 - 1200, (q * .7548777 % 1) * 4800 - 1200, 25); if (!b) continue; const r = 12, a = g(b[0] + r, b[1]) - g(b[0] - r, b[1]), c = g(b[0], b[1] + r) - g(b[0], b[1] - r), l = Math.hypot(a, c) || 1, f = [-a / l, -c / l]; if (l / 2 / r < .15 || l / 2 / r > .4) continue;
    let free = true; for (let k = 2; k < 14 && free; k++) if (__fr.hit(b[0] + f[0] * k, b[1] + f[1] * k)) free = false; if (free) K.t = { b, f }; }
  const { b, f } = K.t; for (let i = 0; i < 60; i++) { __fr.tp(b[0] + f[0] * 4, b[1] + f[1] * 4, Math.atan2(f[0], f[1])); F.v = 0; F.sx = F.sy = 0; M.step(1 / 60, 1); }
}
(async () => {
  const T = await B.start(), t0 = Date.now(), W = v => `#stTree [data-v="${v}"]`, pressed = (g, v) => g.evaluate(q => document.querySelector(q).getAttribute('aria-pressed') === 'true', W(v));
  const p = await T.open({ draw: true, ls: { npc: false, povCam: 1, mountainDetail: 1 } }), g = p.page, press = v => g.evaluate(q => document.querySelector(q).click(), W(v));
  ok('はじめは オン', await pressed(g, 1)); await g.evaluate(() => __m3d.freeze(true));
  // red＝画面の まん中へんに 見える、人の 赤い 服の 点の わりあい
  const shot = async n => { await g.evaluate(stand); const b = await g.screenshot({ path: process.env.OUT ? `${process.env.OUT}/透過_${n}.png` : undefined }); return g.evaluate(async s => { const im = new Image(); im.src = 'data:image/png;base64,' + s; await im.decode(); const c = document.createElement('canvas'), W = c.width = im.width, H = c.height = im.height, x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(W * .3 | 0, H * .5 | 0, W * .4 | 0, H * .28 | 0).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 90 && d[i] > d[i + 1] * 1.8 && d[i] > d[i + 2] * 1.8) k++; return k / (d.length / 4); }, b.toString('base64')); }, pc = x => (x * 100).toFixed(2) + '%';
  await g.evaluate(stand); await g.evaluate(stand); await g.evaluate(stand);   // カメラが 木の うしろに 落ちつくまで
  const a = await shot('オン'); await press(0); const b = await shot('オフ'); await press(1); const c = await shot('もどす');
  ok('オン：木の 向こうの 人が 透けて 見える', a > .01, pc(a)); ok('オフ：木が そのまま 見えて、人は かくれる', b < a * .1, pc(b)); ok('オンに もどすと また 透ける', Math.abs(c - a) < a * .15, pc(c));
  await press(0); ok('えらんだ ことを 覚える', await g.evaluate(() => localStorage.getItem('tohachi_treeSee')) === 'false'); await p.close();
  const q = await T.open({ ls: { treeSee: false } }); ok('オフの まま 開いても オフ', await pressed(q.page, 0) && !await pressed(q.page, 1)); await q.close();
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(`${bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'} （${Math.round((Date.now() - t0) / 1000)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
