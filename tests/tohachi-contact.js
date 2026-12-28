#!/usr/bin/env node
// 東鉢ガイド：圧雪での荷重、雪煙の軌道、音とリプレイの動作を確認する。
'use strict';
const assert = require('node:assert/strict');
const B = require('./tohachi-body');

function run() {
  const M = __m3d, G = __fr, F = G.FR, RP = __rp;
  M.np.NP.n = 0;
  const dt = 1 / 60, step = () => { M.step(dt, 1); M.spr(dt); G.snd.tick(dt); };
  const { spray, velocity } = M.contact(), { position, psize, life } = spray.geometry.attributes;
  const check = () => {
    const load = M.contact().load;
    if (!(Math.abs(load) <= 1) || !position.array.every(Number.isFinite) || !velocity.every(Number.isFinite))
      throw new Error('荷重・雪煙の異常');
    return load;
  };
  // 実際のセンターBで足元と上体の時間差、強い着地の立て直しを測る。
  const course = M.np.courses(true).find(c => c.id === 'centerB'), k = 60;
  const start = () => {
    G.tp(course.x[k], course.z[k], Math.atan2(course.nz[k], -course.nx[k]));
    F.v = 14;
    F.sx = -.8;
    F.sy = 0;
  };
  // 同じ圧雪で、低速時と高速での急旋回、荷重後のグリップ回復を比較。
  function grip(v, pressure) {
    start();
    F.v = v;
    F.w = F.load = 0;
    F.sx = -1;
    Object.assign(F.prs, { l: pressure, r: 0, lv: 0, rv: 0, pop: 0 });
    step();
    return F.wash;
  }
  const slow = grip(10, 0), loose = grip(22, 0), held = grip(22, 1);
  start();
  let rib = 0, lag = 0, grain = 0;
  for (let i = 0; i < 50; i++) {
    step();
    const p = M.contact();
    rib = Math.max(rib, Math.abs(p.rib));
    lag = Math.max(lag, Math.abs(p.knee - p.chest));
    grain = Math.max(grain, p.grain);
    if (!G.ch().cp.every(Number.isFinite)) throw new Error('カメラ位置の異常');
  }
  start();
  F.sx = 0;
  step();
  F.land = .94;
  M.step(dt, 6);
  const catchUp = M.contact().brace;
  const sink = M.contact().landing;
  M.step(dt, 23);
  const returnUp = M.contact().landing;
  M.step(dt, 21);
  const settled = M.contact().brace;
  const x = -880, z = 2760;
  // 直線の坂、くぼみ、盛り上がり。速さと位置をそろえて脚が落ち着くまで待つ。
  function slope(bend) {
    window.__pl = (_, Z) => 1500 - .32 * (Z - z) + bend * (Z - z) ** 2;
    for (let i = 0; i < 50; i++) {
      G.tp(x, z, 0);
      F.v = 13;
      F.sx = F.sy = 0;
      step();
    }
    return check();
  }
  const flat = slope(0), low = slope(.012), dipMark = M.contact().mark;
  const high = slope(-.012), crestMark = M.contact().mark;
  slope(0);
  let peak = 0, release = 0;
  for (let i = 0; i < 180; i++) {
    F.sx = i < 70 ? .85 : -.8;
    F.sy = i > 145 ? -.85 : 0;
    step();
    check();
    if (i >= 70 && i < 110) release = Math.max(release, M.contact().unweight);
    peak = Math.max(peak, M.np.snow().own);
  }
  G.jump();
  step();
  const free = F.air && check() === 0 && M.contact().knee === 0 && M.contact().brace === 0;
  const replay = RP.open(RP.fromRec());
  if (replay) {
    RP.seek(1);
    for (let i = 0; i < 24; i++) { step(); check(); }
    RP.close();
  }
  // 同じ粒を同じ時間だけ進めて、30fpsと60fpsの軌道を比べる。
  M.spr(2);
  const simulate = (hz, size) => {
    F.v = 15;
    F.air = false;
    F.crash = null;
    G.jump();
    const i = life.array.findIndex(t => t === 0);
    if (i < 0) throw new Error('踏切の雪煙なし');
    position.setXYZ(i, 0, 0, 0);
    velocity.set([4, 2, 0], 3 * i);
    psize.setX(i, size);
    for (let n = 0; n < hz / 5; n++) M.spr(1 / hz);
    const { start, count } = spray.geometry.drawRange;
    if (!spray.visible || i !== start || start + count !== life.array.findLastIndex(t => t < 1) + 1)
      throw new Error('踏切で出た粒と描画範囲が合わない');
    const xyz = [position.getX(i), position.getY(i), position.getZ(i)];
    M.spr(2);
    return xyz;
  };
  const a = simulate(30, .1), b = simulate(60, .1), mist = simulate(60, .25);
  return { slow, loose, held, sink, returnUp, release, dipMark, crestMark, rib, lag, grain, catchUp, settled, flat, low, high, peak, free, replay, a, b, mist, idle: !spray.visible };
}

(async () => {
  const T = await B.start();
  try {
    for (const gear of [0, 1]) {
      const p = await T.open({ ls: { povGear: gear } });
      const r = await p.page.evaluate(run);
      console.log(gear ? 'スノーボード' : 'スキー', r);
      assert.ok(r.slow === 0 && r.loose > r.held && r.held >= 0 && r.loose <= 1);
      assert.ok(r.sink > 0 && r.returnUp < 0 && r.release > .02);
      assert.ok(r.dipMark > r.crestMark);
      assert.ok(r.mist[2] < r.a[2] && r.a[2] < 0);
      assert.ok(r.rib > .001 && r.rib <= .032 && r.lag > .0001 && r.grain > .01);
      assert.ok(r.catchUp > .3 && r.settled < .15);
      assert.ok(Math.abs(r.flat) < .001 && r.low > .08 && r.high < -.08);
      assert.ok(r.free && r.replay && r.idle);
      assert.ok(r.peak > 0 && r.peak <= (gear ? 560 : 320));
      assert.ok(r.a[0] > 0 && r.a[1] > 0 && r.a.every((x, i) => Math.abs(x - r.b[i]) < .00001));
      assert.ok(r.mist[0] < r.a[0] && r.mist[1] > r.a[1]);
      await p.close();
    }
    assert.deepEqual(T.errs, []);
  } finally { await T.stop(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
