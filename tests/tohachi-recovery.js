#!/usr/bin/env node
// 角付けを変えず、加減速・横滑りだけを変えて前後の腕の反応を調べる。
'use strict';
const assert = require('node:assert/strict');
const B = require('./tohachi-body');

function measure(hz) {
  const G = __fr, F = G.FR, M = __m3d, rig = M.rig(), { B: body, AMX } = rig;
  window.requestAnimationFrame = () => 0;
  window.__pl = () => 1500;
  G.tp(-880, 2760, 0);
  F.v = 12;
  F.sx = F.sy = 0;
  M.step(1 / hz, 1);
  const pose = { ...M.rp(), phi: .43, lean: .55, ti: .65, s: 1, cs: 0, v: 12,
    c: .5, cr: 0, ps: 0, fa: 0, bk: 0, tk: 0, air: 0, dc: 0, ea: 0, v2: 1 };
  F.w = 1;
  F.skid = 0;
  function advance(seconds, accel = 0) {
    for (let i = 0; i < Math.round(seconds * hz); ++i) {
      F.v = pose.v += accel / hz;
      rig.update(1 / hz, pose);
    }
    return { goal: Array.from(AMX.g), hands: body.glove.map(h => h.position.toArray()) };
  }
  const steady = advance(2);
  F.skid = .5;
  const slip = advance(.5);
  F.skid = 0;
  const catchUp = advance(.1), rest = advance(1.6);
  const faster = advance(.3, 5);
  const slower = advance(.3, -5);
  return { steady, slip, catchUp, rest, faster, slower };
}

(async () => {
  const T = await B.start();
  try {
    const p = await T.open({ ls: { povGear: 1, npc: false, boardSt: 'free' } });
    try {
      let previous;
      for (const hz of [30, 60]) {
        const r = await p.page.evaluate(measure, hz);
        const distance = (a, b, k) => Math.hypot(...a.hands[k].map((x, j) => x - b.hands[k][j]));
        const front = distance(r.slip, r.steady, 0), rear = distance(r.slip, r.steady, 1);
        assert.ok(front > .005 && rear > .08 && rear > 2 * front, 'テールが流れても後ろ腕が独立して動かない');
        for (const { goal, hands } of Object.values(r)) {
          assert.ok([...goal, ...hands.flat()].every(Number.isFinite));
        }
        // g は前の肩・肘の4角と後ろの4角。1と5は各肩の開き。
        assert.ok(r.catchUp.goal[1] > r.slip.goal[1] + .08, 'グリップが戻ったときに腕を開かない');
        assert.ok(r.rest.goal.every((x, i) => Math.abs(x - r.steady.goal[i]) < .02), '腕が戻らない');
        assert.ok(r.faster.goal[1] > r.slower.goal[1] && r.faster.goal[5] < r.slower.goal[5],
          '加減速で前後の腕の開き方が切り替わらない');
        if (previous) {
          for (const key of Object.keys(r)) {
            assert.ok(r[key].goal.every((x, i) => Math.abs(x - previous[key].goal[i]) < .04),
              'フレームレートで腕の反応が変わる ' + key);
          }
        }
        previous = r;
        console.log(hz, 'fps / 横滑りでの手の移動量（前・後、cm）', (100 * front).toFixed(1), (100 * rear).toFixed(1));
      }
    } finally { await p.close(); }
    assert.deepEqual(T.errs, []);
  } finally { await T.stop(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
