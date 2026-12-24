#!/usr/bin/env node
// 東鉢ガイド（tohachi/）の スキー板の 特性（v814〜）が、本当の 板と 同じ 向きに 効くことを、数で たしかめる。
//   node tests/tohachi-ski.js      … 約50秒
// 特性は 6つ：硬さ（フレックス）・ねじれにくさ（トーション）・曲がる半径（サイドカーブ）・反り（ロッカー⇔キャンバー）・振動の吸収（ダンピング）・重さ。はね返りは この 6つから 出る。
// はじめの 板（オールマイティ）は どれも「ふつう」で、すべりは 特性を 入れる 前と 同じ（それは tohachi-form.js と tohachi-steep.js が v795 と くらべて 見る）。
// ここでは「すべりの設定」の つまみを 人と 同じ 道すじで 動かし、式で 作った 坂で 速さと 場所を そろえて 測る。向きと「ふつう」との 差だけを 見る（細かい 値は きめない）。
'use strict';
const B = require('./tohachi-body'); let bad = 0;
const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n), KEYS = ['f', 't', 'r', 'c', 'd', 'm'];

// ── ページの 中で うごく ところ ──
// つまみを 動かす（v＝{ f: 1 … }、deck＝板の 番号）。いまの 値を かえす
async function setSki(o) {
  const $ = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)); if (!$('#studio').open) { $('#mmStudio').click(); await wait(80); } $('#stTabs [data-t="gear"]').click();
  const sel = $('#stDeck'); if (o.deck != null && sel.selectedIndex !== o.deck) { sel.selectedIndex = o.deck; sel.dispatchEvent(new Event('change', { bubbles: true })); } $('#stSpec').open = true;
  if (o.reset && !$('#stSpecR').disabled) $('#stSpecR').click();
  for (const [k, v] of Object.entries(o.v || {})) { const r = $(`#stSpecL input[data-k="${k}"]`); r.value = v; for (const e of ['input', 'change']) r.dispatchEvent(new Event(e, { bubbles: true })); }
  const out = { q: ['f', 't', 'r', 'c', 'd', 'm'].map(k => +$(`#stSpecL input[data-k="${k}"]`).value), txt: [...document.querySelectorAll('#stSpecL output')].map(e => e.textContent), mine: $('#stSpec').classList.contains('mine'), note: $('#stSpecN').textContent, info: $('#stInfo').textContent, kept: localStorage.getItem('tohachi_skiSpec') };
  $('#stExit').click(); await wait(30); return out;
}
// 測る 台：o.snow＝新雪。場所と 速さを とめた まま 曲がる・切りかえる（板の 力だけを くらべる）。そのあと ふつうに すべって 板の 形を 読む
function lab(o) {
  const F = __fr.FR, M = __m3d, G = __fr, R = M.rig(), X0 = -880, Z0 = 2760, tn = Math.tan(.24);
  if (!window.__clk) { let T = 5e6; window.__clk = () => { T += 1000 / 60; }; performance.now = () => T; Date.now = () => 1.79e12 + T; window.requestAnimationFrame = () => 0; }
  let sd = 5; Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
  window.__pl = (x, z) => 1500 - tn * (z - Z0); const step = () => { window.__clk(); M.step(1 / 60, 1); }, still = v => { for (let i = 0; i < 40; i++) { G.tp(X0, Z0, 0); F.crash = null; F.hold = false; F.v = v; F.sx = F.sy = 0; for (const k in F.prs) if (typeof F.prs[k] === 'number') F.prs[k] = 0; step(); } };
  const hold = (v, sx, n, cb) => { for (let i = 0; i < n; i++) { F.crash = null; F.x = X0; F.z = Z0; F.h = 0; F.v = v; F.sx = sx; F.sy = 0; step(); if (cb) cb(i); } }, out = { r: {}, skid: {}, swap: {}, pop: {}, hop: {} };
  const turn = (v, sx) => { still(v); let w = 0, s = 0; hold(v, sx, 90, i => { if (i >= 50) { w += Math.abs(F.w) / 40; s += F.skid / 40; } }); return [v / w, s]; };
  if (o.snow) { still(6.5); let s = 0; hold(6.5, 0, 150, i => { if (i >= 90) s += (F.pw.f + F.pw.r) / 2 / 60; }); out.sink = s; [out.r[9], out.skid[9]] = turn(9, 1); window.__pl = null; return out; }
  for (const v of [5, 9, 13, 21]) [out.r[v], out.skid[v]] = turn(v, 1);
  for (const v of [6, 14]) { still(v); hold(v, -1, 80); const w0 = F.w, L = []; let pop = 0, hop = 0; hold(v, 1, 80, () => { const q = M.rp(); L.push(F.w); pop = Math.max(pop, q.pop); hop = Math.max(hop, q.hop); }); const w1 = L[L.length - 1]; out.swap[v] = (L.findIndex(w => Math.abs(w - w0) > .8 * Math.abs(w1 - w0)) + 1) / 60; out.pop[v] = pop; out.hop[v] = hop * 100; }
  // とぶ：左へ たおした まま。向きの かわり（°）と、板の まん中と 先の 高さ（弓なり cm）
  const ski = k => R.gear()[k], dy = (k, z0, z1) => { const m = ski(k), g = m.geometry.attributes.position, u = m.userData.y0; if (!u) return [0, 0]; let s = 0, n = 0, a = 0, b = 0, c = 0; for (let j = 0; j < g.count; j++) { const z = g.getZ(j); if (z < z0 || z > z1) continue; const d = g.getY(j) - u[j], x = g.getX(j) * m.scale.x; s += d; n++; a += x * d; b += x * x; } return [s / n * 100, Math.atan(a / b) * 180 / Math.PI]; };
  still(14); for (let i = 0; i < 20; i++) { F.crash = null; step(); } G.jump(1); let h0 = null, n = 0; for (let i = 0; i < 70; i++) { F.sx = 1; step(); if (F.air) { if (h0 === null) h0 = F.h; out.airTurn = Math.abs(F.h - h0) * 180 / Math.PI; if (++n <= 24) out.arch = -dy(0, .74, .82)[0]; } }   // 弓なりは とんで 0.4秒 あと（はね返りの ゆれが おさまってから）
  // 板の 形：いちばん 広い 先と 細い まん中の 差（mm）、先の 上がり（cm。しならない 形で）
  { const m = ski(0), g = m.geometry.attributes.position, u = m.userData.y0, w = (z0, z1) => { let x = 0; for (let j = 0; j < g.count; j++) if (g.getZ(j) >= z0 && g.getZ(j) <= z1) x = Math.max(x, Math.abs(g.getX(j))); return x * 2000 * m.scale.x; }, h = (z0, z1) => { let y = 0; for (let j = 0; j < g.count; j++) if (g.getZ(j) >= z0 && g.getZ(j) <= z1) y = Math.max(y, u ? u[j] : g.getY(j)); return y * 100; }; out.cut = w(.4, .82) - w(-.08, .08); out.tip = h(.72, .82) - h(-.05, .05); }
  // ふつうに 左右へ すべる：外の 板の しなり（先の 上がり cm）と ねじれ（°）の 最大
  still(12); out.bend = out.twist = 0; let sg = 1, t = .6; for (let i = 0; i < 300; i++) { if ((t -= 1 / 60) <= 0) { t = 1.3; sg = -sg; } F.sx = sg * .95; F.sy = 0; F.crash = null; step(); for (const k of [0, 1]) { const [b, a] = dy(k, .6, .8); out.bend = Math.max(out.bend, b); out.twist = Math.max(out.twist, Math.abs(a)); } }
  window.__pl = null; return out;
}

(async () => {
  const T = await B.start(), t0 = Date.now();
  // 1つの ページで いくつかの 板を つづけて 測る
  const go = (list, o = {}) => async () => { const p = await T.open({ snow: o.snow || 0, ls: { deck11_0: 0, ...o.ls } }), out = []; for (const s of list) { const u = await p.page.evaluate(setSki, { reset: true, ...s }); out.push({ ...(await p.page.evaluate(lab, { snow: o.snow })), ui: u }); } await p.close(); return out; };
  const V = (k, n) => ({ deck: 0, v: { [k]: n } }), names = ['基準', 'f1', 'f10', 't1', 't10', 'r10', 'r26', 'c1', 'c10', 'd1', 'd10', 'm1', 'm10'], specs = [{ deck: 0 }, ...names.slice(1).map(s => V(s[0], +s.slice(1)))];
  const cut = (a, n) => a.reduce((o, x, i) => (o[i % n].push(x), o), Array.from({ length: n }, () => [])), N = 4, g = cut(specs, N), res = await B.many([...g.map(l => go(l)), go([0, 1, 2, 3, 4, 5, 6].map(deck => ({ deck }))), go([{ deck: 0 }, V('c', 1), V('c', 10), { deck: 3 }, { deck: 5 }, { deck: 6 }], { snow: 40 })]);
  const M = {}; names.forEach((n, i) => { M[n] = res[i % N][Math.floor(i / N)]; }); const [Z, K, W] = [M.基準, res[N], res[N + 1]];

  console.log('特性の つまみ（「ふつう」の 板と くらべる）');
  { const [a, b] = [M.f1, M.f10], s = L => L.map(x => f(x)).join('・');
    ok('やわらかい 板は おそくても 小さく 曲がれ、速いと 弧が ふくらむ。硬い 板は その 反対', a.r[5] < Z.r[5] * .95 && b.r[5] > Z.r[5] * 1.05 && a.r[21] > Z.r[21] * 1.08 && b.r[21] < Z.r[21], `秒速5m ${s([a.r[5], Z.r[5], b.r[5]])}m／秒速21m ${s([a.r[21], Z.r[21], b.r[21]])}m（やわらかい・ふつう・硬い）`);
    ok('硬い 板は 切りかえで 強く はね返り、板ごと 少し 浮く（2〜7cm）。ふつうの 板は 浮かない', b.pop[14] > Z.pop[14] * 1.8 && a.pop[14] < Z.pop[14] * .6 && b.hop[14] > 2 && b.hop[14] < 7 && Z.hop[14] < .05, `はね返り ${s([a.pop[14], Z.pop[14], b.pop[14]].map(x => x * 10))}・浮き ${s([a.hop[14], Z.hop[14], b.hop[14]])}cm`);
    ok('やわらかい 板ほど ターンで 大きく しなる', a.bend > Z.bend * 1.2 && b.bend < Z.bend * .9, `先の 上がり ${s([a.bend, Z.bend, b.bend])}cm`); }
  { const [a, b] = [M.t1, M.t10];
    ok('ねじれやすい 板は 硬い 雪で ずれながら 曲がる。ふつう・ねじれにくい 板は ずれない', a.skid[13] > .2 && a.skid[13] < .45 && Z.skid[13] < .01 && b.skid[13] < .01, `ずれ ${[a, Z, b].map(x => f(x.skid[13] * 100, 0)).join('・')}%`);
    ok('ねじれにくい 板は 食いついて 弧が しまり、おそい ときは 回しにくい', b.r[13] < Z.r[13] * .97 && a.r[13] > Z.r[13] * 1.1 && b.r[5] > Z.r[5] * 1.04 && a.r[5] < Z.r[5] * .97, `秒速13m ${[a, Z, b].map(x => f(x.r[13])).join('・')}m／秒速5m ${[a, Z, b].map(x => f(x.r[5])).join('・')}m`);
    ok('ターンの 間、ねじれやすい 板の 先は 5〜9°、ねじれにくい 板は 1.3°まで ねじれる', a.twist > 4 && a.twist < 9 && b.twist < 1.3 && b.twist < Z.twist && Z.twist < 3.2, `${[a, Z, b].map(x => f(x.twist)).join('・')}°`); }
  { const [a, b] = [M.r10, M.r26];
    ok('曲がる 半径の 小さい 板は 小さな 弧、大きい 板は 大きな 弧', a.r[13] < Z.r[13] * .8 && b.r[13] > Z.r[13] * 1.4, `${[a, Z, b].map(x => f(x.r[13])).join('・')}m`);
    ok('板の 形も かわる：くびれが 深いほど 先と まん中の はばの 差が 大きい・よく しなる', a.cut > Z.cut * 1.25 && b.cut < Z.cut * .75 && a.bend > Z.bend * 1.2 && b.bend < Z.bend * .8, `はばの 差 ${[a, Z, b].map(x => f(x.cut, 0)).join('・')}mm・しなり ${[a, Z, b].map(x => f(x.bend)).join('・')}cm`); }
  { const [a, b] = [M.c1, M.c10];
    ok('ロッカーは おそい ときに すばやく 向きが かわり、キャンバーは よく はね返る', a.swap[6] < Z.swap[6] && b.swap[6] > Z.swap[6] && b.pop[14] > Z.pop[14] * 1.15 && a.pop[14] < Z.pop[14] * .8, `切りかえ ${[a, Z, b].map(x => f(x.swap[6], 2)).join('・')}秒・はね返り ${[a, Z, b].map(x => f(x.pop[14] * 10)).join('・')}`);
    ok('ロッカーは 先が 早くから 反り上がり、キャンバーは 雪から はなれると まん中が 弓なりに 浮く', a.tip > Z.tip + 2 && Math.abs(b.tip - Z.tip) < .3 && a.arch < .15 && Z.arch > .25 && b.arch > Z.arch * 1.5 && b.arch < 2, `先の 高さ ${[a, Z, b].map(x => f(x.tip)).join('・')}cm・弓なり ${[a, Z, b].map(x => f(x.arch)).join('・')}cm`);
    ok('新雪では ロッカーが 早く 浮く', W[1].sink < W[0].sink - .02 && W[2].sink > W[0].sink + .02, `沈み（深さの 割合） ${[W[1], W[0], W[2]].map(x => f(x.sink * 100, 0)).join('・')}%`); }
  { const [a, b] = [M.d1, M.d10];
    ok('振動を 吸収しない 板は 速いと エッジが はねて 流れる。おそい ときは かわらない', a.skid[21] > .07 && a.skid[21] < .3 && Z.skid[21] < .01 && b.skid[21] < .01 && a.r[21] > Z.r[21] * 1.05 && b.r[21] < Z.r[21] * .97 && Math.abs(a.r[5] - Z.r[5]) < .05, `ずれ ${[a, Z, b].map(x => f(x.skid[21] * 100, 0)).join('・')}%・弧 ${[a, Z, b].map(x => f(x.r[21])).join('・')}m`); }
  { const [a, b] = [M.m1, M.m10];
    ok('軽い 板は 切りかえも 空中も すばやい。重い 板は ゆっくり', a.swap[14] < Z.swap[14] && b.swap[14] > Z.swap[14] && a.airTurn > Z.airTurn * 1.15 && b.airTurn < Z.airTurn * .85, `切りかえ ${[a, Z, b].map(x => f(x.swap[14], 2)).join('・')}秒・空中の 向き ${[a, Z, b].map(x => f(x.airTurn)).join('・')}°`); }

  console.log('板の 種類（オールマイティ・大回り・小回り・レース・フリースキー・パウダー・パウダーワイド）');
  { const r = v => K.map(x => f(x.r[v])).join('・');
    ok('小回り ＜ オールマイティ ＜ 大回り の 順に 弧が 大きい', K[2].r[13] < K[0].r[13] * .9 && K[1].r[13] > K[0].r[13] * 1.05, `秒速13m ${r(13)}m`); ok('レースは おそいと 曲がりにくく、速いほど 弧が しまり、いちばん 強く はね返る', K[3].r[5] > K[0].r[5] * 1.2 && K[3].r[21] < K[0].r[21] && K.every((x, i) => i === 3 || x.pop[14] < K[3].pop[14]), `秒速5m ${r(5)}m／秒速21m ${r(21)}m`);
    ok('フリースキー・パウダーは 切りかえが はやく、硬い 雪で 少し ずれる（15%まで）。新雪では ずれない', [4, 5].every(i => K[i].swap[14] < K[0].swap[14]) && [4, 5, 6].every(i => K[i].skid[13] > .03 && K[i].skid[13] < .15) && [4, 5].every(i => W[i].skid[9] <= W[0].skid[9] + .01), `切りかえ ${K.map(x => f(x.swap[14], 2)).join('・')}秒・ずれ ${K.map(x => f(x.skid[13] * 100, 0)).join('・')}%`);
    ok('新雪は パウダーワイド・パウダー・オールマイティ・レースの 順に 早く 浮く', W[5].sink < W[4].sink && W[4].sink < W[0].sink && W[0].sink < W[3].sink, `沈み ${[W[5], W[4], W[0], W[3]].map(x => f(x.sink * 100, 0)).join('・')}%`); }

  console.log('こわれない（いちばん 強い 組み合わせで とぶ・技・転ぶ・でこぼこ・新雪）');
  { const X = [{ f: 1, t: 1, r: 10, c: 1, d: 1, m: 1 }, { f: 10, t: 10, r: 26, c: 10, d: 1, m: 1 }, { f: 10, t: 1, r: 10, c: 10, d: 10, m: 10 }], ls = v => ({ deck11_0: 0, skiSpec: [v] });
    const L = await B.many(X.flatMap(v => [0, 40].map(snow => async () => { const p = await T.open({ snow, ls: ls(v) }), a = await p.ride({ slope: 34, v: 14, T: 1.1, bump: .4, wave: 13, jump: [1, 3], trick: 3.3, sec: 5, cloth: 1 }), b = await p.ride({ slope: 24, v: 12, T: 1.2, down: 1.5, sec: 3 }); await p.close(); return [a, b]; }))), all = L.flat();
    ok('体・道・速さが いつも ふつうの 数（すべり続けて いる）', all.every(r => r.log.every(x => x.every(Number.isFinite))) && L.every(([a]) => Math.hypot(...a.log[a.log.length - 1].slice(B.NV * 3, B.NV * 3 + 2)) > 15), all.length + '本'); const bend = Math.max(...L.map(([a]) => Math.max(...a.cloth.map(r => r[0])))); ok('板の しなりは いちばん やわらかく くびれが 深くても 9cm まで', bend < 9, f(bend) + 'cm'); }

  console.log('設定の 画面');
  { const p = await T.open({ ls: { deck11_0: 0 } }), ev = (fn, a) => p.page.evaluate(fn, a), a = await ev(setSki, {}), S = JSON.stringify; ok('はじめの 板は どれも ふつう（R15 m）', S(a.q) === '[5,5,15,5,5,5]' && !a.mine && a.info.startsWith('R15 m') && a.txt[6] === 'ふつう', a.txt.join('・'));
    const b = await ev(setSki, { v: { f: 9, c: 2 } }), c = await ev(setSki, { deck: 2 }), d = await ev(setSki, { deck: 0 }); ok('かえた 値は その 板だけに 残る', b.mine && S(JSON.parse(b.kept)[0]) === '{"f":9,"c":2}' && !c.mine && S(c.q) === '[6,8,12,7,5,4]' && S(d.q) === '[9,5,15,2,5,5]' && d.txt[3] === 'ロッカー 3', b.kept);
    const nt = await ev(setSki, { v: { r: 11 } }); ok('さわった つまみの 説明が 出る', nt.note.startsWith('曲がる半径（サイドカーブ）') && nt.info.startsWith('R11 m'), nt.note); const e = await ev(setSki, { reset: true }); ok('「この板のもとの値にもどす」で もどる', S(e.q) === '[5,5,15,5,5,5]' && !e.mine && S(JSON.parse(e.kept)[0]) === '{}');
    await ev(setSki, { v: { f: 9, r: 11, m: 1 } }); const h = await ev(async () => { document.querySelector('#mmStudio').click(); document.querySelector('#stGear [data-v="1"]').click(); await new Promise(r => setTimeout(r, 60)); const o = [document.querySelector('#stSpec').hidden, document.querySelector('#stFlexRow').hidden, S0()]; document.querySelector('#stGear [data-v="0"]').click(); o.push(S0()); document.querySelector('#stExit').click(); return o; function S0() { return __fr.ski()[0].join(); } }); ok('スノーボードでは 出さない・効かない（ボードは 前からの「板の硬さ」だけ）', S(h) === '[true,false,"5,5,15,5,5,5","9,5,11,5,5,1"]', S(h)); await p.close();
    const q = await T.open({ ls: { deck11_0: 3, skiSpec: [{ f: 2 }, 5, null, { f: 99, t: 'x', r: 11, zz: 1 }] } }), g2 = await q.page.evaluate(setSki, {}); ok('開き直しても 残る・おかしな 値は 使わない', S(g2.q) === '[9,9,11,9,8,8]', S(g2.q)); await q.close(); }

  console.log('リプレイ');
  { const p = await T.open({ ls: { deck11_0: 2 } }); await p.page.evaluate(setSki, { v: { c: 1, r: 14 } }); await p.ride({ slope: 20, v: 12, T: 1.2, sec: 4, rec: 1 }); const r = await p.page.evaluate(() => { window.__R = __rp.fromRec(); return __R && __R.ski; });
    await p.page.evaluate(setSki, { deck: 0 }); const s = await p.page.evaluate(() => { const L = [__fr.ski()]; window.__pl = null; if (__rp.open(__R) === false) return null; __rp.seek(1); __m3d.step(1 / 60, 2); L.push(__fr.ski()); __rp.close(); L.push(__fr.ski()); return L; }), S = JSON.stringify;
    ok('すべった ときの 板と 特性で 見せる。閉じると いまの 板に もどる', S(r) === '[2,6,8,14,1,5,4]' && s && S(s[0][0]) === '[5,5,15,5,5,5]' && S(s[1]) === '[[6,8,14,1,5,4],0.675]' && S(s[2]) === S(s[0]), S([r, s])); await p.close(); }

  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
