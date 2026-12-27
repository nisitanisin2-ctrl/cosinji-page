#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：「はじめての人へ」の 見本の 動画（v835〜）。
//   node tests/tohachi-lesson.js                … たしかめる（約20秒）：動画と 絵が そろって いる・画面で 8本とも 出る・「斜度ってどのくらい？」は もう ない
//   node tests/tohachi-lesson.js --look 名前  … 下見：12コマに 1つずつを 1枚の 絵に ならべる（約30秒）
//   node tests/tohachi-lesson.js --write [名前…] … 動画を 撮りなおす（1本 1〜3分。ffmpeg が いる）。人の 形や 動きを かえたら 撮りなおす
// 撮りかた：アプリの 中の 人を、いつもの 計算で 本物の ゲレンデ（センターB）を すべらせ、下から 見上げる カメラで 1コマずつ 撮る。
//   1回目に 通る 道を しらべ、2回目に カメラを 道の まん中に 合わせて 撮る。コマは 1440×960 で 撮って 960×640 に 縮める（ふちが なめらか）。
'use strict';
const B = require('./tohachi-body'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const DIR = path.join(__dirname, '..', 'tohachi', 'img', 'real'), PRE = 'demo835-', FPS = 30;
// sec＝長さ、pre＝撮る 前に すべる 秒、g＝0 スキー・1 スノボ、a＝滑り方（3＝ボーゲン）、v＝速さ（m/秒）、T・A＝片がわの ターンの 秒と 横を 向く 角度、brake＝止まり はじめ、leaf＝横へ ながれる 速さ（木の葉）、
// trav＝斜めに 横切る 向き、fall＝[すわる 秒, 立ちはじめる 秒]、cam＝[横, 前, 高さ]、fol＝カメラが 前へ ついて いく わりあい（なし＝同じ 速さで 下る）、lat＝横へ、ty＝見る 高さ、still＝表紙に する 秒
const CLIPS = {
  'ski-stop': { sec: 4.5, pre: 1.5, g: 0, a: 3, v: 4.2, brake: 1.2, cam: [0, 5.2, 2.2], fol: .7, fov: 26, ty: .55, still: 2.6 },
  'ski-turn': { sec: 6, pre: 6, g: 0, a: 3, v: 4, T: 3, A: 48, cam: [0, 7, 2.3], lat: .55, fov: 30, ty: .6, still: 1.3 },
  'ski-speed': { sec: 8, pre: 8, g: 0, a: 3, v: 3.6, T: 4, A: 76, cam: [0, 8.5, 3.9], lat: .55, fov: 34, ty: .5, still: 1.4 },
  'ski-fall': { sec: 6, pre: 2, g: 0, a: 3, v: 2.4, trav: 70, fall: [1.1, 3.3], cam: [1, 5, 1.7], fol: 1, fov: 26, ty: .5, still: 2.6 },
  'board-stop': { sec: 4.5, pre: 1.5, g: 1, a: 0, v: 4, brake: 1.2, cam: [-1.2, 5.6, 1.5], fol: .5, fov: 30, ty: .68, still: 2.8 },
  'board-turn': { sec: 6, pre: 6, g: 1, a: 0, v: 4, T: 3, A: 50, cam: [0, 7, 2.3], lat: .55, fov: 30, ty: .6, still: 1.1 },
  'board-leaf': { sec: 6, pre: 4, g: 1, a: 0, v: 1, brake: -9, leaf: 2.3, T: 3, cam: [0, 6.6, 2.2], lat: .35, fov: 30, ty: .6, still: 2 },
  'board-fall': { sec: 6, pre: 2, g: 1, a: 0, v: 2.4, trav: 70, fall: [1.1, 3.3], cam: [1, 5, 1.7], fol: 1, fov: 26, ty: .5, still: 2.6 },
};

// ── ページの 中：すべらせて 撮る ──
async function record([C, FPS]) {
  const G = window.__fr, F = G.FR, M = window.__m3d, D = Math.PI / 180, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), lim = x => Math.max(-1, Math.min(1, x));
  M.np.NP.on = false; M.arm(C.a); const P = M.np.courses().find(c => c.id === 'centerB'), X = P.x[30], Z = P.z[30], h0 = Math.atan2(P.nz[30], -P.nx[30]), fx = Math.sin(h0), fz = Math.cos(h0), al = p => (p[0] - X) * fx + (p[1] - Z) * fz, sd = p => (p[0] - X) * fz - (p[1] - Z) * fx, at = (a, s) => [X + fx * a + fz * s, Z + fz * a - fx * s];
  const N = Math.round((C.pre + C.sec) * FPS), n0 = Math.round(C.pre * FPS), trav = (C.trav || 0) * D;
  const steer = s => { if (C.leaf || C.brake) return 0; if (C.trav) return lim(-2.2 * wrap(h0 + trav - F.h)); const w = Math.PI / C.T, A = C.A * D; return -lim(2.2 * wrap(h0 + A * Math.sin(w * s) - F.h) + .55 * A * w * Math.cos(w * s)); };   // 向きの 目標の 線に 合わせて 曲がる
  // すわって いる 間：体を 雪の 面の 向きに 合わせる（アプリの 転ぶ 動きは 進む 向きの 坂しか 見ないので、斜めに 横切って いると 山がわの 板と 腰が 雪に うもれる）
  const R = M.rig(); let top = (C.g ? R.B : R.SB).pelvis; while (top.parent && top.parent.parent) top = top.parent; const Q = top.quaternion.constructor, V = top.position.constructor;
  const lay = () => { const t = F.crash.t, u = Math.min(1, Math.max(0, (t - 1.45) / .65)), w = t < .35 ? 1 - (1 - t / .35) ** 3 : 1 - u * u * (3 - 2 * u), k = w * w * (3 - 2 * w), e = 1.2, n = new V((G.hat(F.x - e, F.z) - G.hat(F.x + e, F.z)) / 2 / e, 1, (G.hat(F.x, F.z - e) - G.hat(F.x, F.z + e)) / 2 / e).normalize(), Y = new V(0, 1, 0);
    top.quaternion.slerp(new Q().setFromUnitVectors(Y, n).multiply(new Q().setFromAxisAngle(Y, F.h)), k); top.position.y += .05 * Math.sqrt(Math.sin(Math.PI * Math.min(1, Math.max(0, w)))); top.updateMatrixWorld(true); };
  const run = async cb => { let fell = false; G.tp(X, Z, h0 + trav); G.trk().reset(); F.v = C.v; F.hold = false;
    for (let i = 0; i < N; i++) { const s = i / FPS, t = s - C.pre, br = C.brake != null && t > C.brake; F.sx = steer(s); F.sy = br ? -1 : 0;
      if (C.leaf) { F.v = C.v; const q = C.leaf * Math.cos(Math.PI * s / C.T) / FPS; F.x += fz * q; F.z -= fx * q; F.h = h0; } else if (!F.crash && !br) F.v += (C.v - F.v) * .2;
      if (C.fall) { if (!fell && t >= C.fall[0]) { fell = true; F.crash = { t: 0, T: 2.1, side: -1, h0: F.h, h1: F.h, kind: 'lesson' }; F.v = 0; }   // side −1＝山がわ（左）に すわる
        const c = F.crash; if (c) { if (c.t > .4 && c.t < 1.45) c.t = t < C.fall[1] ? .5 : 1.45; else c.t -= .6 / FPS; } }   // すわる・立つ 動きは 見やすく ゆっくり（4割の 速さ）。その 間は すわった まま まつ
      M.step(1 / FPS / 2, 2); if (F.crash) lay(); await cb(i); } };
  const way = []; await run(i => { way.push([F.x, F.z]); }); const seen = way.slice(n0), a0 = al(seen[0]), a1 = al(way[N - 1]), S = seen.map(sd), mid = (Math.min(...S) + Math.max(...S)) / 2;
  await run(async i => { if (i < n0 || (i - n0) % C.every) return; const a = C.fol ? a1 + (al(way[i]) - a1) * C.fol : a0 + (a1 - a0) * (i - n0) / (N - n0), s = C.trav ? sd(way[i]) : mid + (sd(way[i]) - mid) * (C.lat || 0), p = at(a + C.cam[1], s + C.cam[0]), q = at(a, s);
    await window.__save(i - n0, M.shot({ w: 1440, h: 960, fov: C.fov, near: .2, p: [p[0], G.hat(p[0], p[1]) + C.cam[2], p[1]], t: [q[0], G.hat(q[0], q[1]) + C.ty, q[1]] })); });
}
async function write(names, every = 1) {   // every＞1：とびとびの コマだけを 1枚の 絵に（下見）
  const bad = names.filter(n => !CLIPS[n]); if (bad.length) throw new Error('ない 名前：' + bad);
  await B.many(names.map(n => async () => { const T = await B.start(), C = CLIPS[n], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lesson-')), f = i => path.join(tmp, String(i).padStart(4, '0') + '.png'), out = path.join(DIR, PRE + n), p = await T.open({ draw: true, ls: { npc: false, povGear: C.g, mountainDetail: null } });
    await p.page.exposeFunction('__save', (i, u) => fs.writeFileSync(f(i), Buffer.from(u.split(',')[1], 'base64'))); await p.page.evaluate(record, [{ ...C, every }, FPS]); if (T.errs.length) console.log('エラー', T.errs.slice(0, 3)); await T.stop();
    const ff = a => cp.execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]), size = 'scale=960:640:flags=lanczos';
    if (every > 1) { const o = path.join(os.tmpdir(), `lesson-${n}.png`); ff(['-pattern_type', 'glob', '-i', path.join(tmp, '*.png'), '-vf', 'scale=600:-1,tile=4x4', '-frames:v', '1', o]); console.log(o); return; }
    ff(['-framerate', String(FPS), '-i', path.join(tmp, '%04d.png'), '-vf', size, '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-map_metadata', '-1', out + '.mp4']);
    ff(['-i', f(Math.round(C.still * FPS)), '-vf', size, '-c:v', 'libwebp', '-quality', '80', out + '.webp']); console.log(n, Math.round(fs.statSync(out + '.mp4').size / 1024) + 'KB'); }), 3);
}

async function check() {
  let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${m !== '' ? '：' + m : ''}`); if (!c) bad++; }, t0 = Date.now(), T = await B.start(), p = await T.open({}), names = Object.keys(CLIPS);
  const kb = names.map(n => ['mp4', 'webp'].map(e => { try { return fs.statSync(path.join(DIR, `${PRE}${n}.${e}`)).size / 1024; } catch (_) { return 0; } }));
  ok('動画と 表紙が 8本ずつ', kb.every(k => k[0] > 60 && k[0] < 1500 && k[1] > 8 && k[1] < 150), `動画 あわせて ${Math.round(kb.reduce((s, k) => s + k[0], 0))}KB`); ok('前の 人の 動画は のこって いない', !fs.readdirSync(DIR).some(f => /^(demo(?!835-)|rider-|slope-bg|t-slope)/.test(f)));
  const r = await p.page.evaluate(async () => { const $ = q => document.querySelector(q), all = q => [...document.querySelectorAll(q)], wait = ms => new Promise(r => setTimeout(r, ms)), shown = [];
    $('.qa[data-go="basic"]').click(); await wait(900);
    for (const s of all('#sportTabs button')) { s.click(); for (let i = 0; i < 4; i++) { all('#lessonTopics button')[i].click(); const v = $('#techs video'), im = new Image(); im.src = v.poster; await im.decode().catch(() => {}); shown.push([v.src.split('/').pop(), v.poster.split('/').pop(), im.naturalWidth, im.naturalHeight, (await fetch(v.src, { method: 'HEAD' })).status, v.getAttribute('aria-label')]); } }
    return { shown, tab: !$('#scr-play').hidden, slope: all('#slope,#slopeCv,#angle,[data-go="slope"],#feelBtn').length, text: /斜度ってどのくらい|斜度を体感|斜度体験/.test(document.body.innerHTML), sub: all('#scr-play .subnav button').map(b => b.textContent), tiles: all('.tile').length, dead: all('[data-go]').filter(b => !document.getElementById(b.dataset.go) && !$(`.screen[data-tab="${b.dataset.go}"]`)).map(b => b.dataset.go) }; });
  ok('「はじめての方へ」を 押すと レッスンが 開く', r.tab); ok('スキーと スノボの 4つずつが ちがう 動画で 出る', new Set(r.shown.map(s => s[0])).size === 8 && names.every(n => r.shown.some(s => s[0] === `${PRE}${n}.mp4` && s[1] === `${PRE}${n}.webp`)));
  ok('動画と 表紙が 読める', r.shown.every(s => s[2] === 960 && s[3] === 640 && s[4] === 200)); ok('読み上げの 説明が ある', r.shown.every(s => s[5].length > 10));
  ok('「斜度ってどのくらい？」は ない', !r.slope && !r.text); ok('行き先の ない ボタンが ない', !r.dead.length, r.dead.join()); ok('上の ボタンは 2つ', r.sub.length === 2, r.sub.join('・'));
  ok('ページの エラー：なし', !T.errs.length, T.errs.slice(0, 3).join(' / ')); await p.close(); await T.stop(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った', `（${((Date.now() - t0) / 1000).toFixed(0)}秒）`); process.exit(bad ? 1 : 0);
}
const a = process.argv.slice(2);
(a[0] === '--write' || a[0] === '--look' ? write(a.length > 1 ? a.slice(1) : Object.keys(CLIPS), a[0] === '--look' ? 12 : 1).then(() => process.exit(0)) : check()).catch(e => { console.error(e); process.exit(1); });
