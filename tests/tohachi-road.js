#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：3Dマップの 道路（v875〜）を たしかめる。
//   node tests/tohachi-road.js      … 約1〜2分（OUT＝フォルダー：見た 絵を のこす）
// ①道の よこ方向が ほぼ 水平（車が 通れる）で、坂も 車が のぼれる ②コースや リフトの まわりの 地形は 前の まま、道の ふちに 段が ない ③除雪した 道は 黒い 路面、除雪しない 道は 雪の 下
// ④道の 上に 木が ない ⑤雪の ない 路面では 板が 止まり、シュプールも つかない ⑥道ばたの ポールと ガードレール ⑦すべって いる 間は、えらんだ リフトの 線も 細い ⑧絵を 描く 重さの 上限
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n);
const OLD = [[623, 99, 800.97], [566, 208, 888.1], [623, 154, 827.3], [711, 285, 722.7], [550, 251, 892.62], [468, 215, 968.15], [667, 182, 803.53], [651, 256, 784.18], [670, 171, 792.99], [912, 83, 582.13], [585, 124, 831.75], [829, 138, 694.07]];   // コースの 中の 高さ（v874 で 測った もの）

function slopes() {   // 道に そって 6m おきに、右ふちと 左ふちの 高さの 差
  const R = __m3d.road(), M = 3.8948, o = { L: 0, cross: { core: [], ext: [] }, up: [], bed: [], piste: 0, n: R.M.line.length }, in0 = (x, y) => x > 1 && y > 1 && x < 917 && y < 477, in1 = (x, y) => x > -637 && y > -381 && x < 915 && y < 1341;
  for (const l of R.M.line) for (let i = 1; i < l.p.length; i++) { const a = l.p[i - 1], b = l.p[i], d = b[2] - a[2]; if (l.hw < 4.9) o.L += d * M; if (l.k < .8 || l.hw > 4.9 || !a[4] || !b[4] || d <= 0) continue; if (d * M > 12) o.up.push(Math.abs(b[3] - a[3]) / d / M);
    const n = Math.max(1, Math.round(d * M / 6)); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, u = (b[0] - a[0]) / d, v = (b[1] - a[1]) / d, h = l.hw / M * .95, c = in0(x, y); if (!c && !in1(x, y)) continue; if (R.piste(x, y)) o.piste++;
      o.cross[c ? 'core' : 'ext'].push(Math.abs(R.elT(x - v * h, y + u * h) - R.elT(x + v * h, y - u * h)) / (2 * h * M)); if (c) o.bed.push(Math.abs(R.elT(x, y) - a[3] - (b[3] - a[3]) * t)); } }
  // 道の マス（1.95m）と となりの 網との さかいに 段が ないか
  const w = 460; let gap = 0, ng = 0; R.RDC.L.forEach(([p, q]) => { for (const [X, Y, dx, dy] of [[p * 2, q * 2, 0, 1], [p * 2 + 2, q * 2, 0, 1], [p * 2, q * 2, 1, 0], [p * 2, q * 2 + 2, 1, 0]]) for (let k = .25; k < 2; k += .5) { const x = X + dx * k, y = Y + dy * k; if (x < .1 || y < .1 || x > 917 || y > 477) continue; const e = 1e-4, g = Math.abs(R.elT(x - dy * e, y - dx * e) - R.elT(x + dy * e, y + dx * e)); ng++; if (g > gap) gap = g; } });
  const q = (L, p) => L.sort((a, b) => a - b)[Math.min(L.length - 1, Math.floor(L.length * p))]; return { n: o.n, km: o.L / 1000, core: [o.cross.core.length, q(o.cross.core, .5), q(o.cross.core, .95)], ext: [o.cross.ext.length, q(o.cross.ext, .5), q(o.cross.ext, .9)], up: [q(o.up, .5), q(o.up, 1)], bed: q(o.bed, .95), gap, ng, cells: R.RDC.L.length, piste: o.piste };
}
async function near(at) {   // まわりの 山の 道の そばへ うつって、細かい 地面が できてから よこの かたむき
  const R = __m3d.road(), M = 3.8948, F = __fr.FR, one = () => { const S = []; for (const l of R.M.line) { if (l.k < .8 || l.hw > 4.9) continue; for (let i = 1; i < l.p.length; i++) { const a = l.p[i - 1], b = l.p[i], d = b[2] - a[2], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (d <= 0 || !a[4] || !b[4] || Math.hypot(x - at[0], y - at[1]) > 22) continue; const u = (b[0] - a[0]) / d, v = (b[1] - a[1]) / d, h = l.hw / M * .95; S.push(Math.abs(R.elT(x - v * h, y + u * h) - R.elT(x + v * h, y - u * h)) / (2 * h * M)); } } return S.sort((a, b) => a - b); };
  let c = null; for (const l of R.M.line) if (l.k > .8 && l.hw < 4.9) for (const p of l.p) { const e = Math.hypot(p[0] - at[0], p[1] - at[1]); if (p[4] && p[0] > -600 && p[0] < 880 && (!c || e < c[0])) c = [e, p[0], p[1]]; }
  at = [c[1], c[2]]; const X = (at[0] - 460) * M, Z = (at[1] - 240) * M; __m3d.freeze(false); const t0 = performance.now(); let S, m; do { F.x = X; F.z = Z; F.y = __fr.ground(X, Z); F.v = 0; F.hold = true; await new Promise(r => setTimeout(r, 200)); S = one(); m = S[S.length >> 1]; } while (performance.now() - t0 < 30000 && !(S[Math.floor(S.length * .8)] < .03)); __m3d.freeze(true); F.hold = false; return [S.length, m, S[Math.floor(S.length * .8)]];
}
function asphalt() {   // 路面で 止まる・コースでは とまらない・シュプール
  const R = __m3d.road(), M = 3.8948, F = __fr.FR, out = {}, go = (x, y, h, v, n) => { const X = (x - 460) * M, Z = (y - 240) * M; __fr.tp(X, Z, h); F.crash = null; F.air = false; F.hold = false; F.v = v; F.sx = F.sy = 0; const a = R.bare(); __m3d.step(1 / 60, n); return { bare: a, v: F.v, d: Math.hypot(F.x - X, F.z - Z), tl: !!F.tl }; };
  let best = null; for (const l of R.M.line) { if (l.k < .8 || l.hw > 4.9) continue; for (let i = 1; i < l.p.length; i++) { const a = l.p[i - 1], b = l.p[i], d = b[2] - a[2], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (x < 5 || x > 912 || y < 5 || y > 472 || d * M < 24) continue; const s = Math.abs(a[3] - b[3]) / d / M, r = R.at(x, y); if (r && r.k > .97 && s > .03 && s < .1 && (!best || d > best.d)) best = { x, y, d, h: a[3] > b[3] ? Math.atan2(b[0] - a[0], b[1] - a[1]) : Math.atan2(a[0] - b[0], a[1] - b[1]) }; } }
  out.road = go(best.x, best.y, best.h, 10, 90); out.at = best; let P = null; for (let y = 200; y < 300 && !P; y += 3) for (let x = 560; x < 780; x += 3) { const g = R.el(x + 3, y) - R.el(x - 3, y), e = R.el(x, y + 3) - R.el(x, y - 3), s = Math.hypot(g, e) / 6 / M; if (R.piste(x, y) && R.piste(x - g, y - e) && s > .12 && s < .2) { P = [x, y, Math.atan2(-g, -e)]; break; } }
  out.piste = go(P[0], P[1], P[2], 10, 90); let on = 0, hit = 0, n = 0; for (let y = 60; y < 420; y += 4) for (let x = 440; x < 915; x += 4) if (R.piste(x, y)) { F.x = (x - 460) * M; F.z = (y - 240) * M; F.air = false; if (R.bare() > 0) on++; }
  for (const l of R.M.line) { if (l.k < .8 || l.hw > 4.9) continue; for (const p of l.p) { if (p[0] < 1 || p[1] < 1 || p[0] > 917 || p[1] > 477) continue; n++; if (__fr.hit((p[0] - 460) * M, (p[1] - 240) * M)) hit++; } } out.on = on; out.hit = hit; out.n = n; return out;
}
(async () => {
  const T = await B.start(), t0 = Date.now();
  console.log('道の 形'); const p = await T.open({ ls: { npc: false, mountainDetail: 1 } }), g = p.page;
  const s = await g.evaluate(slopes), d = await g.evaluate(L => L.map(([x, y, h]) => __m3d.road().el(x, y) - h), OLD);
  ok('道路の データが ある（265本・約90km）', s.n > 250 && s.km > 80 && s.km < 105, `${s.n}本・${f(s.km)}km`);
  ok('スキー場の まわりの 除雪した 道は、よこ方向が ほぼ 水平', s.core[0] > 500 && s.core[1] < .005 && s.core[2] < .03, `${s.core[0]}か所：まん中 ${f(100 * s.core[1], 2)}%・95% ${f(100 * s.core[2])}% まで`);
  ok('外の 山の 道も（遠くの あらい 地面でも）', s.ext[0] > 3000 && s.ext[1] < .01 && s.ext[2] < .08, `${s.ext[0]}か所：まん中 ${f(100 * s.ext[1], 2)}%・90% ${f(100 * s.ext[2])}% まで`);
  ok('坂は 車が のぼれる（16% まで）で、地面は 道の 高さと 同じ', s.up[1] < .17 && s.bed < .15, `まん中 ${f(100 * s.up[0])}%・いちばん 急 ${f(100 * s.up[1])}%・高さの ちがい ${f(100 * s.bed)}cm`);
  ok('道の マスと まわりの 網との さかいに 段が ない', s.ng > 10000 && s.gap < .02, `${s.cells}マス・${f(100 * s.gap, 2)}cm`);
  const lot = await g.evaluate(L => L.map(([a, b]) => __m3d.road().el(...a) - __m3d.road().el(...b)), [[[775, 357], [775.4, 353.9]], [[777.6, 356.6], [778.4, 354.6]], [[780.2, 357.5], [781.2, 355.5]], [[782.8, 358.4], [783.6, 356.5]], [[789.4, 356.3], [789.4, 358.5]]]);
  ok('まるこや駐車場・屋根つき 駐車場・レンタルちさとの 前へ、道から 段が なく 入れる（v879）', lot.every(d => Math.abs(d) < .9), lot.map(d => f(d)).join('・') + 'm');
  ok('コースの 地形は 前の まま。除雪した 道は コースを 横ぎらない', d.every(v => Math.abs(v) < .02) && s.piste < 6, `${OLD.length}か所 ${f(100 * Math.max(...d.map(Math.abs)))}cm まで・${s.piste}`);
  console.log('すべる 時'); const a = await g.evaluate(asphalt);
  ok('雪の ない 路面では 板が とまり、シュプールも つかない', a.road.bare > .8 && a.road.v < 4 && !a.road.tl, `時速36km → ${f(a.road.v * 3.6)}km`); ok('コースでは 前の まま すべる', a.piste.bare === 0 && a.piste.v > 7 && a.on === 0, `時速36km → ${f(a.piste.v * 3.6)}km`);
  ok('除雪した 道の 上に 木は ない', a.n > 200 && a.hit === 0, `${a.n}か所`);
  const e = []; for (const at of [[-150, 935], [300, 900], [-60, 570]]) e.push(await g.evaluate(near, at)); ok('外の 山の 道も、近くへ 行くと 水平', e.every(q => q[0] > 3 && q[1] < .02 && q[2] < .06), e.map(q => `${f(100 * q[1])}%`).join('・'));
  await p.close();

  console.log('見た目'); const q = await T.open({ draw: true, ls: { npc: false, mountainDetail: 1, look3d: 'snow' } }), h = q.page;
  const look = (n, x, y, up) => h.evaluate(async ([x, y, up, n]) => { const M = 3.8948, X = (x - 460) * M, Z = (y - 240) * M, Y = __fr.ground(X, Z), u = __m3d.shot({ w: 160, h: 160, fov: 20, near: 1, noSh: 1, noBlob: 1, noSpr: 1, p: [X + .01, Y + up, Z], t: [X, Y, Z] }), im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 160; const k = c.getContext('2d'); k.drawImage(im, 0, 0); const D = k.getImageData(72, 72, 16, 16).data; let s = 0; for (let i = 0; i < D.length; i += 4) s += D[i] + D[i + 1] + D[i + 2]; return [s / 768, u]; }, [x, y, up, n]);
  const pick = await h.evaluate(() => { const R = __m3d.road(), P = { plow: [], bury: [] }; for (const l of R.M.line) { if (l.hw > 4.9 || l.p.length < 3) continue; const k = l.k > .8 ? 'plow' : l.k < .05 ? 'bury' : ''; if (!k) continue; const a = l.p[l.p.length >> 1]; if (a[0] < 560 || a[1] < 330 || a[0] > 912 || a[1] > 474 || R.piste(a[0], a[1])) continue; P[k].push([a[0], a[1]]); } return P; });
  const av = async L => { const o = []; for (const [x, y] of L.slice(0, 5)) { const [v, u] = await look('', x + .35, y + .35, 30); o.push(v); if (process.env.OUT) require('fs').writeFileSync(`${process.env.OUT}/道_${L === pick.plow ? '除雪' : '雪の下'}${o.length}.png`, Buffer.from(u.split(',')[1], 'base64')); } return o; }, pl = await av(pick.plow), bu = await av(pick.bury);
  ok('除雪した 道は 黒い 路面、除雪しない 道は 雪で まっ白', pl.length >= 2 && bu.length >= 1 && pl.filter(v => v < 130).length >= pl.length * .6 && Math.min(...bu) > 170, `明るさ ${pl.map(v => f(v, 0)).join('・')} ／ ${bu.map(v => f(v, 0)).join('・')}`);
  const rs = await h.evaluate(async () => { const R = __m3d.road(), M = 3.8948, X = (760 - 460) * M, Z = (372 - 240) * M, m = new Float32Array(16), o = { t: 0, on: 0, seat: 0 }; __m3d.freeze(false); __fr.tp(X, Z, 0); __fr.FR.hold = true; const t = performance.now(); while (performance.now() - t < 15000 && !(R.RS.P && R.RS.P.count > 8)) await new Promise(r => setTimeout(r, 200)); __m3d.freeze(true); const { P, G } = R.RS; o.P = P.count; o.G = G.count; o.vis = P.visible;
    for (let i = 0; i < P.count; i++) { m.set(P.instanceMatrix.array.subarray(i * 16, i * 16 + 16)); const e = R.at(m[12] / M + 460, m[14] / M + 240); if (e && e.e < .1) o.on++; o.seat = Math.max(o.seat, Math.abs(m[13] + .25 - __fr.ground(m[12], m[14]))); } return o; });
  ok('道ばたに 紅白の ポールが 立ち（道の 上には 出ない）、谷がわに ガードレール', rs.vis && rs.P > 20 && rs.P <= 220 && rs.G > 10 && rs.G <= 640 && rs.on === 0 && rs.seat < .05, `ポール ${rs.P}・ガードレール ${rs.G}`);
  const rp = await h.evaluate(async () => { const R = __m3d.road(), L = R.lifts[0], U = L.wire.material.uniforms, up = async c => { const t = performance.now(); __m3d.freeze(false); while (performance.now() - t < 8000 && R.calm() !== c) await new Promise(r => setTimeout(r, 100)); __m3d.freeze(true); return [R.calm(), U.uHalf.value, U.uMax.value, U.uColor.value.getHex()]; };
    const a = await up(true); L.set(2); const b = await up(true); __fr.stop(); const c = await up(false); L.set(0); return { a, b, c }; });
  ok('すべって いる 間は、えらんだ リフトの 線も 細い まま。やめると また 太く 光る', rp.a[0] && rp.b[0] && rp.b[1] === rp.a[1] && rp.b[2] <= .1 && !rp.c[0] && rp.c[1] > rp.a[1] * 2 && rp.c[3] !== rp.a[3], `${rp.a[1]} ／ ${rp.b[1]} ／ ${rp.c[1]}`);
  ok('絵を 描く 重さ：細かく する マスは かぎられた 数だけ', s.cells < 6000, `${s.cells}マス`);
  await q.close();
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(`${bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'} （${Math.round((Date.now() - t0) / 1000)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
