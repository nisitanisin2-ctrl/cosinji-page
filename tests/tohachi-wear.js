#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：v823 の ジオラマの カメラ・ウェアの 形・新雪との 境目・氷ノ山の 頂上を たしかめる。
//   node tests/tohachi-wear.js      … 約60秒
// ①ジオラマは 近くと 遠くの 間の きょり、真後ろは 本当に 真後ろ ②上着 7つ・ズボン 4つで 形が かわり、覚えて、「標準」に もどすと もとと 同じ 形。男性・女性（v840）も 同じ ③圧雪との 境目は 約 0.5m で 新雪の 深さに なり、またいでも 人が ガクッと しない
// ⑤すそ（v829〜v831）：ブーツの 筒・ハイバックが 布から 出ない、いつも くるぶしを かくす、1コマで 飛ばない、足首の 筒は 殻の 色。上着の すそは たくし上がらず まっすぐ 下がり、体より 外へ 広がらず、ズボンが つきぬけない
// ④氷ノ山の 頂上は 40cm 以上で 坂まで 新雪が なく、動き出せる（35cm では 前の まま 新雪）
'use strict';
const B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, f = (x, n = 1) => x.toFixed(n);
function camera() {
  const F = __fr.FR, C = __m3d.np.courses().find(c => c.id === 'centerB'), g = C.nx, o = []; __m3d.np.NP.on = false;
  __fr.tp(C.x[14], C.z[14], Math.atan2(C.nz[14], -g[14])); F.v = 9; for (let i = 0; i < 90; i++) { F.sx = 0; __m3d.step(1 / 30, 1); if (i > 50) { const q = __m3d.camP(), dx = q[0] - F.x, dz = q[2] - F.z, h = Math.hypot(dx, dz); o.push([Math.hypot(dx, dz, q[1] - F.y - .9), Math.abs(Math.atan2(dx * Math.cos(F.ch) - dz * Math.sin(F.ch), -(dx * Math.sin(F.ch) + dz * Math.cos(F.ch)))) * 57.3, h]); } }
  const M = k => o.map(a => a[k]).sort((a, b) => a - b)[o.length >> 1]; return { d: M(0), side: M(1) };
}
function edge() {
  const M = __m3d, F = __fr.FR, pw = M.pw, W = [], V = []; M.np.NP.on = false;
  for (const C of M.np.courses()) for (let k = 20; k < C.n - 20 && W.length < 24; k += 22) for (const s of [1, -1]) { const at = r => pw(C.x[k] + C.nx[k] * s * r, C.z[k] + C.nz[k] * s * r) / .45; let d = 0; for (let r = 2; r < 40; r += .1) if (at(r) > .5) { d = r; break; } if (d < 9 || at(d + 12) < .9 || at(d - 3) > 0) continue;
    let a = d, b = d; while (a > d - 6 && at(a) > .1) a -= .05; while (b < d + 6 && at(b) < .9) b += .05; W.push(b - a); if (V.length > 9) continue;
    const h = Math.atan2(C.nz[k], -C.nx[k]); __fr.tp(C.x[k] + C.nx[k] * s * (d - 8), C.z[k] + C.nz[k] * s * (d - 8), Math.atan2(Math.sin(h) + C.nx[k] * s * .7, Math.cos(h) + C.nz[k] * s * .7)); F.v = 11; let py = null, mv = 0, on = 0; for (let i = 0; i < 120 && !F.crash; i++) { F.sx = 0; M.step(1 / 60, 1); const q = M.np.gy(F.x, F.z), y = M.ry() - q; if (i > 12 && py != null && !F.air) mv = Math.max(mv, Math.abs(y - py) * 60); py = y; if (pw(F.x, F.z) > .3) on++; } if (on > 10) V.push(mv); }
  W.sort((a, b) => a - b); V.sort((a, b) => a - b); return { n: W.length, w: W[W.length >> 1], m: V.length, v: V[V.length >> 1], vx: V[V.length - 1] };
}
async function top() {
  for (let i = 0; i < 80 && !__m3d.extOn(); i++) await new Promise(r => setTimeout(r, 250)); const s = __m3d.xy(-494, 1292), F = __fr.FR, pw = __m3d.pw, at = d => pw(s[0] + Math.sin(1.3) * d, s[1] + Math.cos(1.3) * d); const o = { ext: __m3d.extOn(), a: [0, 60, 120, 200, 260].map(at), b: [400, 460, 520].map(at) };
  __fr.tp(s[0], s[1], 1.3); for (let i = 0; i < 900 && !F.crash; i++) { F.sx = 0; F.sy = 1; __m3d.step(1 / 60, 1); } o.go = Math.hypot(F.x - s[0], F.z - s[1]); return o;
}
// すべらせて（ターン・しゃがむ・立つ）、すその 輪と ブーツを くらべる。長さは cm
function hems(bd) {
  // 線 a→b が 三角の 面 p0・p1・p2 を 横切るか
  const cross = (a, b, p0, p1, p2) => { const S = (x, y) => [x[0] - y[0], x[1] - y[1], x[2] - y[2]], X = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], D = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2], d = S(b, a), e1 = S(p1, p0), e2 = S(p2, p0), h = X(d, e2), k = D(e1, h); if (Math.abs(k) < 1e-12) return false; const s = S(a, p0), u = D(s, h) / k, q = X(s, e1), w = D(d, q) / k, t = D(e2, q) / k; return u >= 0 && w >= 0 && u + w <= 1 && t >= 0 && t <= 1; };
  const R = __m3d.rig(), F = __fr.FR, C = __m3d.np.courses().find(c => c.id === 'centerB'), B = bd ? R.B : R.SB, N = 20, o = { poke: -99, front: [], back: [], pop: 0, coat: 0, bad: 0, lo: 99, hi: -99, hang: 99, fold: 0, leg: 0, wide: -99, spike: 0 }; __m3d.np.NP.on = false; let was = null;
  const at = (m, x, y, z) => { const e = m.matrixWorld.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; }, into = (m, p) => { const e = m.matrixWorld.elements, d = [p[0] - e[12], p[1] - e[13], p[2] - e[14]]; return [0, 1, 2].map(i => (d[0] * e[i * 4] + d[1] * e[i * 4 + 1] + d[2] * e[i * 4 + 2]) / (e[i * 4] ** 2 + e[i * 4 + 1] ** 2 + e[i * 4 + 2] ** 2)); };
  __fr.tp(C.x[30], C.z[30], Math.atan2(C.nz[30], -C.nx[30])); F.v = 9;
  for (let i = 0; i < 600 && !F.crash; i++) {
    F.sx = i % 150 < 40 ? 0 : Math.floor(i / 150) % 2 ? -.8 : .8; F.sy = i % 300 > 240 ? 1 : i % 300 > 200 ? -1 : 0; __m3d.step(1 / 60, 1); let top = B.pelvis; while (top.parent) top = top.parent; top.updateMatrixWorld(true); const now = [], qs = [];
    for (const k of [0, 1]) {
      const m = B.shin[k], { from, rows } = m.geometry.userData.cuff, g = m.geometry.attributes.position, foot = at(m, 0, B.LS / 2, 0), bs = R.boots(), bt = (bd ? [bs.board[k], bs.FB] : [bs.ski[k]]).map(b => [b, Math.hypot(...into(b, foot).map((v, i) => v - b.userData.cuff.position.getComponent(i)))]).sort((a, b) => a[1] - b[1])[0][0]; if (!g.array.every(isFinite)) o.bad++; // 板から はずした 足（こぐ とき）は 別の ブーツ
      qs.push(bt.getWorldQuaternion(m.quaternion.clone()).invert().multiply(m.getWorldQuaternion(m.quaternion.clone())));
      const e = (rows - 4) * N; for (let q = 0; q < N; q++) now.push(g.getX(e + q), g.getY(e + q), g.getZ(e + q));
      if (i % 6) continue;
      const hem = Array.from({ length: N }, (_, q) => into(bt, at(m, g.getX(e + q), g.getY(e + q), g.getZ(e + q)))), fw = p => bd ? -p[0] : p[2]; hem.sort((a, b) => fw(a) - fw(b)); const y = a => a.reduce((s, p) => s + p[1], 0) / a.length * 100; const b0 = y(hem.slice(0, 3)), f0 = y(hem.slice(-3)); o.back.push(b0); o.front.push(f0); o.lo = Math.min(o.lo, b0, f0); o.hi = Math.max(o.hi, b0, f0);
      const c = bt.userData.cuff.children[0], cg = c.geometry.attributes.position; for (let j = 0; j < cg.count; j += 1) { const p = into(m, at(c, cg.getX(j), cg.getY(j), cg.getZ(j))), a = (Math.round(Math.atan2(p[0], p[2]) / 2 / Math.PI * N) + N) % N; for (let r = from; r < rows - 5; r++) { const s = r * N + a, y0 = g.getY(s), y1 = g.getY(s + N); if (p[1] < y0 || p[1] >= y1) continue; const f = (p[1] - y0) / (y1 - y0), rr = Math.hypot(g.getX(s), g.getZ(s)) * (1 - f) + Math.hypot(g.getX(s + N), g.getZ(s + N)) * f; o.poke = Math.max(o.poke, (Math.hypot(p[0], p[2]) - rr) * 100); break; } }
    }
    const J = B.jm.geometry, co = Array.from(J.attributes.position.array.slice(4 * 41 * 3, 5 * 41 * 3)); if (!co.every(isFinite)) o.bad++;
    // 上着の すそ（v831）：腰の 骨から 見て、うしろの すそが 足の つけねより 下に ある・うしろと わきの 布に よこの しわが 重なって いない（たくし上げて いない。くびれの 出入り 2回まで）・ズボンが 外へ 出ない
    const P = J.attributes.position.array, W = 41, { stop } = J.userData.hem, iq = B.sp[0].quaternion.clone().invert(), leg = [0, 1].map(k => B.pelvis.position.clone().set(0, 1, 0).applyQuaternion(B.thigh[k].quaternion).applyQuaternion(iq));
    if (i % 6 === 0) {
      o.hang = Math.min(o.hang, -P[4 * W * 3 + 1] * 100); for (let c = 0; c < 40; c++) { if (Math.cos(c / 40 * 2 * Math.PI) < 0) continue; let n = 0, dir = 0, top = 0; for (let r = 4; r < stop; r++) { const a = (r * W + c) * 3, x = Math.hypot(P[a], P[a + 2]) * 1000; if (r === 4) { top = x; continue; } if (dir >= 0 && x > top || dir <= 0 && x < top) { if (!dir && Math.abs(x - top) < 1.5) continue; dir = dir || Math.sign(x - top); top = x; } else if (Math.abs(x - top) > 1.5) { n++; dir = -dir; top = x; } } o.fold = Math.max(o.fold, n); }
      // 広がり：下の ふちが、同じ 向きの おなか（ふちの 7〜16cm 上）の いちばん 太い 所より どれだけ 外か
      const R0 = J.userData.rest; let m0 = 4; while (R0[(m0 * W) * 3 + 1] < R0[4 * W * 3 + 1] + .07) m0++; let m1 = m0; while (m1 < stop - 1 && R0[(m1 * W) * 3 + 1] < R0[4 * W * 3 + 1] + .16) m1++;
      for (let c = 0; c < 40; c++) { const at = r => Math.hypot(P[(r * W + c) * 3], P[(r * W + c) * 3 + 2]); let top = 0; for (let r = m0; r <= m1; r++) top = Math.max(top, at(r)); o.wide = Math.max(o.wide, (at(4) - top) * 100); }
      // 布が とんで いない（どの 点も 体の まん中から 30cm まで）
      for (let q = 0; q < stop * W * 3; q += 3) o.spike = Math.max(o.spike, Math.hypot(P[q], P[q + 2]) * 100);
      // つきぬけ：ズボンの 布の 線が 上着の 面を 横切る 所が、すその ふちから 何cm 上か（ふちは ももに のるので 少し しずむ）
      const v = B.pelvis.position.clone(), J3 = (r, c) => { const k = (r * W + c) * 3; return [P[k], P[k + 1], P[k + 2]]; };
      for (const k of [0, 1]) { const m = B.thigh[k], g = m.geometry.attributes.position, L = []; for (let u = 0; u < 240; u++) { v.fromBufferAttribute(g, u).applyQuaternion(m.quaternion).add(m.position).sub(B.sp[0].position).applyQuaternion(iq); L.push([v.x, v.y, v.z]); }
        for (let u = 0; u < 220; u++) { const a = L[u], b = L[u + 20], mid = a.map((x, n) => (x + b[n]) / 2); for (let r = 4; r < stop - 1; r++) for (let c = 0; c < 40; c++) { const q = (r * W + c) * 3; if (Math.abs(P[q] - mid[0]) > .12 || Math.abs(P[q + 1] - mid[1]) > .12 || Math.abs(P[q + 2] - mid[2]) > .12) continue; const c1 = J3(r, c + 1), c2 = J3(r + 1, c); if (!cross(a, b, J3(r, c), c1, c2) && !cross(a, b, c1, J3(r + 1, c + 1), c2)) continue; let l = 0; for (let e = 4; e < r; e++) { const p = J3(e, c), q2 = J3(e + 1, c); l += Math.hypot(p[0] - q2[0], p[1] - q2[1], p[2] - q2[2]); } o.leg = Math.max(o.leg, l * 100); } } }
    }
    // 足くびが 1度 まわると すそは 2.5mm、ももが 1度 うごくと 上着の すそは 6mm まで うごいて よい
    if (was) { const far = (a, b) => { let d = 0; for (let q = 0; q < a.length; q += 3) d = Math.max(d, Math.hypot(a[q] - b[q], a[q + 1] - b[q + 1], a[q + 2] - b[q + 2])); return d * 100; }; for (const k of [0, 1]) { const turn = 2 * Math.acos(Math.min(1, Math.abs(qs[k].dot(was[2][k])))) * 180 / Math.PI, d = far(now.slice(k * N * 3, (k + 1) * N * 3), was[0].slice(k * N * 3, (k + 1) * N * 3)) - .25 * turn; if (d > o.pop) { o.pop = d; o.at = i; } } o.coat = Math.max(o.coat, far(co, was[1]) - .6 * Math.max(...leg.map((d, k) => d.angleTo(was[3][k]))) * 180 / Math.PI); } was = [now, co, qs, leg];
  }
  const med = a => a.sort((x, y) => x - y)[a.length >> 1]; o.black = 0; for (const b of [...R.boots().ski, ...R.boots().board, R.boots().FB]) b.traverse(m => { if (m.isMesh && m.material.vertexColors && !m.geometry.attributes.color) o.black++; }); o.front = med(o.front); o.back = med(o.back); return o;
}
(async () => {
  const T = await B.start(), run = async (o, fn) => { const p = await T.open(o), r = await p.page.evaluate(fn); await p.close(); return r; };
  const [near, far, dio, back] = await B.many([1, 2, 3, 4].map(c => () => run({ ls: { povCam: c } }, camera)), 3);
  console.log('ジオラマの カメラ'); ok('きょりは 近くと 遠くの 間', dio.d > near.d * 1.1 && dio.d < far.d * .85 && back.d > near.d * 1.1 && back.d < far.d * .85, `近く ${f(near.d)}m・ジオラマ ${f(dio.d)}m・真後ろ ${f(back.d)}m・遠く ${f(far.d)}m`); ok('真後ろは 真後ろ、ジオラマは ななめ後ろ', back.side < 3 && dio.side > 12, `${f(back.side)}°・${f(dio.side)}°`);
  const wear = g => async () => { const p = await T.open({ ls: { povGear: g } }), P = p.page; await P.evaluate(() => { document.querySelector('#frExit')?.click(); __m3d.freeze(false); document.querySelector('#studioStart').click(); document.querySelector('#stTabs [data-t=col]').click(); });
    const r = await P.evaluate(() => { const J = document.querySelector('#stWearJ'), Q = document.querySelector('#stWearP'), set = (e, v) => { e.value = v; e.dispatchEvent(new Event('change')); }, o = { n: [J.options.length, Q.options.length], j: [], p: [] }, a = __m3d.wear(); for (let i = 0; i < J.options.length; i++) { set(J, i); o.j.push(__m3d.wear()); } set(J, 0); for (let i = 0; i < Q.options.length; i++) { set(Q, i); o.p.push(__m3d.wear()); } set(Q, 0); o.same = __m3d.wear() === a; const sex = v => document.querySelector(`#stSex [data-v="${v}"]`).click(), hair = () => { const R = __m3d.rig(); return [R.SB, R.B].some(b => b.hair.visible); }; o.sx = [hair()]; sex(1); o.sx.push(hair(), __m3d.wear() !== a); sex(0); o.sx.push(hair(), __m3d.wear() === a); sex(1); set(J, 3); set(Q, 2); o.last = __m3d.wear(); o.ls = localStorage.getItem('tohachi_wear3d'); return o; });
    await P.reload(); await P.waitForFunction(() => window.__m3d && window.__fr, null, { timeout: 60000 }); r.re = await P.evaluate(() => __m3d.wear()) === r.last; await p.close(); return r; };
  const W = await B.many([wear(0), wear(1)], 2); W.forEach((r, g) => { console.log(g ? 'スノボの ウェア' : 'スキーの ウェア'); ok('上着 7つ・ズボン 4つ、ぜんぶ ちがう 形', r.n[0] === 7 && r.n[1] === 4 && new Set(r.j).size === 7 && new Set(r.p).size === 4); ok('「標準」に もどすと もとと 同じ 形', r.same); ok('男性・女性で 形が かわり（女性は 髪が 出る）、男性に もどすと 同じ', String(r.sx) === 'false,true,true,false,true', String(r.sx)); ok('覚えて いて、開きなおしても 同じ', r.re, r.ls); });
  const [e, t45, t35] = await B.many([() => run({ snow: 45, ls: { povCam: 1 } }, edge), () => run({ snow: 45, ls: { povCam: 1 } }, top), () => run({ snow: 30, ls: { povCam: 1 } }, top)], 3);
  const H = await B.many([0, 1, 2, 3].map(n => async () => { const g = n % 2, s = n >> 1, p = await T.open({ ls: { povGear: g, wear3d: { ski: [0, 0, s], board: [0, 0, s] } } }), r = await p.page.evaluate(hems, g); await p.close(); return r; }), 3);
  H.forEach((r, n) => { console.log(['スキーの すそ', 'スノボの すそ', 'スキーの すそ（女性）', 'スノボの すそ（女性）'][n]); ok('ブーツの 筒が 布から 出ない、まっ黒に ならない', !r.bad && r.poke < .1 && !r.black, `いちばん 出る 所 ${f(r.poke)}cm`); ok('いつも くるぶしを かくして、板には つかない（ブーツの 底から 7〜20cm）', r.lo > 7 && r.hi < 20, `ふだん 前 ${f(r.front)}・後ろ ${f(r.back)}cm、いちばん 下 ${f(r.lo)}・上 ${f(r.hi)}cm`); ok('布だけが 1コマで 飛ばない（足の 動きの ほかに ズボン・上着とも 1cm まで）', r.pop < 1 && r.coat < 1, `${f(r.pop)}・${f(r.coat)}cm${r.at ? `（${r.at}コマ目）` : ''}`); ok('上着の すそは たくし上がらず、足の つけねより 9cm より 下まで まっすぐ 下がる', r.hang > 9 && r.fold <= (n > 1 ? 3 : 2), `つけねから ${f(r.hang, 1)}cm 下・布の 出入り ${r.fold}回`); ok('上着の すそは おなかより 外へ 広がらない（2cm まで）', r.wide < 2, `いちばん 広がる 所 ${f(r.wide)}cm`); ok('ズボンが 上着を つきぬけない（すその ふちから 3cm まで）', r.leg < 3, `いちばん 上で 横切る 所 ふちから ${f(r.leg)}cm`); ok('布の 点が 体から とんで いかない（30cm まで）', r.spike < 30, `いちばん 遠い 点 ${f(r.spike)}cm`); });
  console.log('新雪との 境目'); ok('約 0.5m で 新雪の 深さに なる（前は 2.4m）', e.n > 8 && e.w < .9, `${f(e.w, 2)}m（${e.n}か所）`); ok('またいでも 人が ガクッと しない（上下 1秒に 4.2m まで）', e.m > 3 && e.vx < 4.2, `${f(e.v, 2)}・いちばん 速い 所 ${f(e.vx, 2)}m（${e.m}か所）`);
  console.log('氷ノ山の 頂上'); ok('45cm：坂まで 新雪が ない', t45.ext && Math.max(...t45.a) < .01, t45.a.map(v => f(v, 2)).join(' ')); ok('45cm：坂から 先は 新雪', Math.min(...t45.b) > .4, t45.b.map(v => f(v, 2)).join(' ')); ok('45cm：動き出せる', t45.go > 100, `15秒で ${f(t45.go, 0)}m`); ok('30cm：頂上も 前の まま 新雪', Math.min(...t35.a) > .25, t35.a.map(v => f(v, 2)).join(' '));
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
