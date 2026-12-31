#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：木に ぶつかると、枝に 積もった 雪が 落ちて くる こと（v815〜）を たしかめる。
//   node tests/tohachi-tree.js      … 約30秒
// 本当の 山の、前が あいて いる 木に まっすぐ ぶつかって、数（なくなった 雪の わりあい・雪の かたまり・音）と 絵（その 木の 白さ）の 両方で 見る。
// 細かい 値は きめない：強いほど たくさん 落ちる・2回目は 残りだけ・しばらくすると また 積もる・ほかの 木は かわらない・すべりを やめたら 消える、を 見る。
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, S = JSON.stringify, pc = x => Math.round(x * 100), f = x => x.toFixed(1);

// ── ページの 中で うごく ところ ──
async function kit() {   // さいころを そろえ、画面の くりかえしを 止める。go＝1コマずつ すすめる（すべり・雪煙・木の 雪）、pick＝まっすぐ ぶつかれる 木、hit＝速さ v（m/秒）で ぶつかる（v874〜 おそいと 転ばずに はじかれ、速いと すぐ 立つ）。stay＝立った あと すべり出さない（ほかの 木に 当たらない ように）
  const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = () => 0; await new Promise(r => raf(() => raf(r)));
  let sd = 7; Math.random = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
  const F = __fr.FR, M = __m3d, g = __fr.ground, used = [], fall = (x, z) => { const r = 12, a = g(x + r, z) - g(x - r, z), b = g(x, z + r) - g(x, z - r), l = Math.hypot(a, b) || 1; return [-a / l, -b / l, l / 2 / r]; };
  const K = window.__k = { q: 0, snd: [],
    go(n, dt = 1 / 60) { for (let i = 0; i < n; i++) { M.step(dt, 1); window.__frz = false; M.spr(dt); window.__frz = true; } },
    late(sec) { window.__frz = false; for (let i = 0; i < sec * 10; i++) M.spr(.1); window.__frz = true; },                             // 木の 雪の 時間だけを すすめる
    pick() { while (K.q < 6000) { const q = ++K.q, X = (q * .6180339 % 1) * 2400 - 1200, Z = (q * .7548777 % 1) * 4800 - 1200, b = __fr.tree(X, Z, 25); if (!b || (__fr.hit(b[0], b[1]) || [])[5] != null || !__fr.hit(b[0], b[1]) || used.some(u => Math.hypot(u[0] - b[0], u[1] - b[1]) < 30)) continue; const f = fall(b[0], b[1]); if (f[2] < .2 || f[2] > .5) continue;
        const x0 = b[0] - f[0] * 16, z0 = b[1] - f[1] * 16; let free = true; for (let k = 0; k < 15 && free; k++) for (const w of [-1.5, 0, 1.5]) if (__fr.hit(x0 + f[0] * k - f[1] * w, z0 + f[1] * k + f[0] * w)) { free = false; break; } if (free) { used.push(b); return { b, f, x0, z0 }; } } throw new Error('ぶつかれる 木が 見つからない'); },
    hit(t, v) { for (let i = 0; i < 20; i++) { __fr.tp(t.x0, t.z0, Math.atan2(t.f[0], t.f[1])); F.v = v; F.sx = F.sy = 0; K.go(1); } F.bmp = null; let n = 0; F.hold = false; while (!F.crash && !F.bmp && n++ < 900) { F.sx = 0; F.sy = .3; F.v = v; K.go(1); } F.sy = 0; F.hold = !!K.stay; return F.crash ? F.crash.kind : F.bmp ? 'tree' : null; } };
  for (const k of ['slide', 'pat']) __fr.snd[k] = v => K.snd.push([k, v]);
}
// 数：ぶつかる 強さ・かたまりの 動き・2回目・もどる・4本まで・写真・おわり
async function live() {
  const K = __k; K.stay = true; const Y = __fr.yuki, wait = ms => new Promise(r => setTimeout(r, ms)), o = {}, t = K.pick(), last = () => Y().hits.slice(-1)[0] || [1e9, 0, 0, 0, 0]; o.none = Y(); K.go(80);
  o.kind = K.hit(t, 9); K.go(2); o.at = Math.hypot(last()[0] - t.b[0], last()[1] - t.b[1]); o.first = last()[4]; o.n = []; for (let i = 0; i < 24; i++) { K.go(15); o.n.push(Y().n); } o.snd = K.snd.slice(); K.go(600); o.gone = Y().n; o.keep = Y().un;
  K.snd.length = 0; o.kind2 = K.hit(t, 9); K.go(2); o.second = last().slice(3); o.un2 = Y().un; o.n2 = 0; for (let i = 0; i < 24; i++) { K.go(15); o.n2 = Math.max(o.n2, Y().n); } o.snd2 = K.snd.filter(s => s[0] === 'slide').map(s => s[1]);
  K.late(60); o.t66 = Y().un; K.late(9); o.t75 = Y().un;                          // 70秒で もとどおり（ここまでに 6秒 たって いる）
  o.power = []; for (const v of [2.5, 6, 14]) { K.hit(K.pick(), v); K.go(2); const l = last()[4]; let n = 0; for (let i = 0; i < 12; i++) { K.go(15); n = Math.max(n, Y().n); } o.power.push([l, n]); K.go(600); }
  K.late(75); o.many = []; for (let i = 0; i < 6; i++) { K.hit(K.pick(), 9); K.go(20); o.many.push([Y().un, Y().n]); }
  const look = async v => { document.querySelector(`#mmLook [data-v="${v}"]`).click(); await wait(50); K.go(1); }; await look('photoT'); o.photo = [Y().un, Y().n]; const h0 = Y().hits.length; o.photoHit = [K.hit(K.pick(), 9), (K.go(30), Y().hits.length - h0), Y().n]; await look('snow');
  K.hit(K.pick(), 9); K.go(40); o.before = [Y().un, Y().n]; __fr.stop(true); K.go(3); o.stop = [Y().un, Y().n, Y().hits.length]; return o;
}
// リプレイ：記録から 出来事を 見つけ、どこへ とばしても その 時こくの ようすに なる
function replay() {
  const K = __k, Y = __fr.yuki, P = __rp, o = {}; K.go(60); P.REC.n = 0; P.REC.t = 0; P.REC.acc = 0; P.REC.cut = true; K.go(40); const t = K.pick(); K.hit(t, 9); const t0 = P.REC.t; K.go(150); const C = P.fromRec(); if (!C || P.open(C) === false) return null; P.RPL.play = false; P.seek(0); K.go(2); o.dur = C.dur; o.plan = Y().plan; o.hit = t0 - C.t0; if (!o.plan || !o.plan.length) return o; const T = o.plan[0];
  o.seek = [-.2, .5, 1.5].map(d => { P.seek(T + d); K.go(2); return Y().hits.map(h => h[2]); }); o.lump = Y().n; { const h = Y().hits[0]; o.at = h ? Math.hypot(h[0] - t.b[0], h[1] - t.b[1]) : 1e9; } P.seek(T - .4); K.go(2); P.RPL.play = true; P.RPL.spd = 1; o.play = 0; for (let i = 0; i < 90; i++) { K.go(1); o.play = Math.max(o.play, Y().n); } P.close(); K.go(1); o.end = [Y().n, Y().hits.length]; return o;
}
// 絵：木を 横から 12m・高さ 6m で 見て、前の 絵と くらべる。away＝明るい 所（雪）が 暗く（葉に）なった わりあい、diff＝明るさが かわった 所の わりあい。far＝べつの 木
async function picture() {
  const K = __k, o = { url: {} }, g = __fr.ground, t = K.pick(); let far = null; for (let r = 30; r < 200 && !far; r += 10) for (let a = 0; a < 12 && !far; a++) { const b = __fr.tree(t.b[0] + Math.sin(a / 2) * r, t.b[1] + Math.cos(a / 2) * r, 8); if (b && Math.hypot(b[0] - t.b[0], b[1] - t.b[1]) > 20) far = b; }
  const N = 240, view = async (n, b) => { const y = g(b[0], b[1]) + 6, url = __m3d.shot({ w: N, h: N, fov: 40, p: [b[0] + t.f[1] * 12, y, b[1] - t.f[0] * 12], t: [b[0], y, b[1]] }), im = new Image(); o.url[n] = url; await new Promise((r, j) => { im.onload = r; im.onerror = j; im.src = url; }); const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, N, N).data, L = new Float32Array(N * N); for (let i = 0; i < L.length; i++) L[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; return L; };
  const cmp = (A, C) => { let away = 0, diff = 0; for (let i = 0; i < A.length; i++) { if (Math.abs(A[i] - C[i]) > .12) diff++; if (A[i] > .55 && C[i] < .4) away++; } return { away: away / A.length, diff: diff / A.length }; };
  K.go(80); const n0 = await view('ぶつかる前', t.b), f0 = await view('べつの木・前', far); K.hit(t, 9); K.go(240); __fr.tp(t.x0, t.z0, 0); K.go(1); o.hit = cmp(n0, await view('4秒あと', t.b)); o.far = cmp(f0, await view('べつの木・あと', far)); K.late(48); o.half = cmp(n0, await view('52秒あと', t.b)); K.late(23); o.back = cmp(n0, await view('75秒あと', t.b)); return o;
}

(async () => {   // open＝ページを 1つ 開いて しらべる。log＝絵の 計算（シェーダー）が まちがって いる ときに ブラウザーが 出す 知らせ
  const T = await B.start(), t0 = Date.now(), open = async (o, fn) => { const p = await T.open(o), log = []; p.page.on('console', m => { if (/INVALID_OPERATION|program not valid|Shader Error/i.test(m.text()) && log.length < 3) log.push(m.text().slice(0, 160)); }); await p.page.evaluate(kit); const r = await p.page.evaluate(fn); await p.close(); return [r, log]; };
  const [[a], [b], [r], [p, gl]] = await B.many([() => open({ ls: { mountainDetail: 2 } }, live), () => open({ ls: { povGear: 1, mountainDetail: 1 } }, live), () => open({ ls: { mountainDetail: 1 } }, replay), () => open({ draw: true, ls: { mountainDetail: 1 } }, picture)]);
  if (process.env.OUT) for (const [k, v] of Object.entries(p.url)) require('fs').writeFileSync(`${process.env.OUT}/木_${k}.png`, Buffer.from(v.split(',')[1], 'base64'));   // OUT＝フォルダー：見た 絵を のこす

  for (const [name, o, max] of [['スキー', a, 132], ['スノーボード', b, 92]]) { console.log(name); const top = Math.max(...o.n), end = o.n[o.n.length - 1];
    ok('ぶつかった その 木の 雪が 落ちる（前は なにも ない）', o.kind === 'tree' && o.at < .3 && o.none.un === 0 && o.none.n === 0 && o.first > .7, `秒速9m で ${pc(o.first)}%`);
    ok('雪の かたまりが 落ちて、しばらく 雪面に のこり、消える', top > max * .5 && top <= max && end > 0 && o.gone === 0, `0.25秒ごと ${o.n.join(' ')} → ${o.gone}`);
    ok('雪が すべり落ちる 音が 1回、かたまりが 落ちる 音は 7回まで', o.snd.filter(s => s[0] === 'slide').length === 1 && o.snd.some(s => s[0] === 'pat') && o.snd.filter(s => s[0] === 'pat').length <= 7 && o.snd.every(s => s[1] > 0 && s[1] <= 1), S(o.snd.map(s => s[0][0] + s[1].toFixed(2))));
    ok('同じ 木に もう一度 ぶつかると、残って いた 雪だけが 落ちる（少ない・音も 小さい）', o.kind2 === 'tree' && o.keep === 1 && o.un2 === 1 && Math.abs(o.second[0] - o.first) < .02 && o.second[1] > o.second[0] && o.n2 < top * .5 && o.snd2.length === 1 && o.snd2[0] < o.snd[0][1], `${o.second.map(pc).join('→')}%・かたまり ${top}→${o.n2}`);
    ok('70秒 たつと もとの 雪の 木に もどる', o.t66 === 1 && o.t75 === 0, S([o.t66, o.t75]));
    ok('強く ぶつかるほど たくさん 落ちる', o.power[0][0] < o.power[1][0] - .05 && o.power[1][0] < o.power[2][0] - .05 && o.power[0][1] < o.power[2][1], `秒速2.5・6・14m で ${o.power.map(x => pc(x[0])).join('・')}%・かたまり ${o.power.map(x => x[1]).join('・')}`);
    ok('つぎつぎに ぶつかっても、覚えるのは 新しい 4本・かたまりは きまった 数まで', S(o.many.map(x => x[0])) === '[1,2,3,4,4,4]' && o.many.every(x => x[1] > 0 && x[1] <= max), S(o.many));
    ok('写真の 地図では 出ない（出て いた 雪も 消える）', S(o.photo) === '[0,0]' && o.photoHit[0] === 'tree' && o.photoHit[1] === 0 && o.photoHit[2] === 0, S([o.photo, o.photoHit]));
    ok('すべりを やめると 消える', o.before[0] > 0 && o.before[1] > 0 && S(o.stop) === '[0,0,0]', S([o.before, o.stop])); }

  console.log('リプレイ'); ok('記録の「ぶつかった 時」に、その 木の 雪が 落ちる', r && r.plan && r.plan.length === 1 && Math.abs(r.plan[0] - r.hit) < .12 && r.at < .3, S(r && [r.plan, +r.hit.toFixed(2), r.at]));
  ok('とばした 先の 時こくの ようすに なる（前は なし・後は その 秒）', r.seek && S(r.seek[0]) === '[]' && r.seek[1].length === 1 && Math.abs(r.seek[1][0] - .5) < .06 && Math.abs(r.seek[2][0] - 1.5) < .06 && r.lump === 0, S(r.seek)); ok('そこを 再生すると かたまりが 落ち、閉じると 消える', r.play > 20 && r.end && r.end[0] === 0, S([r.play, r.end]));

  console.log('絵（前の 絵と くらべて かわった 所の わりあい）'); const w = x => f(x * 100) + '%';
  ok('ぶつかった 木は、枝の 白い 雪が 葉の 色に かわる', p.hit.away > .04, `絵の ${w(p.hit.away)}`); ok('ほかの 木は かわらない', p.far.diff < .004, w(p.far.diff));
  ok('少しずつ また 積もり、もとの すがたに もどる', p.half.away < p.hit.away * .8 && p.half.away > p.back.away + .01 && p.back.diff < .01, `4秒 ${w(p.hit.away)}・52秒 ${w(p.half.away)}・75秒 ${w(p.back.away)}（ちがい ${w(p.back.diff)}）`); ok('絵の 計算の まちがい', gl.length === 0, gl.join() || 'なし');
  ok('ページの エラー', T.errs.length === 0, T.errs.join() || 'なし'); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${Math.round((Date.now() - t0) / 1000)}秒）`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
