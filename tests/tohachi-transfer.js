#!/usr/bin/env node
// 同じ入力で体重移動 0% と初期値を比較する。位置は m、角度は rad。
'use strict';
const assert = require('node:assert/strict');
const B = require('./tohachi-body');

function ride(checkCamera) {
  const M = __m3d, G = __fr, F = G.FR, Q = M.rig().B, RP = __rp;
  M.np.NP.n = 0;
  window.requestAnimationFrame = () => 0;
  let seed = 45;
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const x = -880, z = 2760, step = () => M.step(1 / 60, 1);
  window.__pl = (X, Z) => 1500 - .48 * (Z - z);
  for (let i = 0; i < 60; i++) {
    G.tp(x, z, 0);
    F.v = 12;
    F.sx = F.sy = 0;
    step();
  }
  Object.assign(RP.REC, { t: 0, n: 0, acc: 0, cut: true });
  const path = [], knees = [], pelvis = [], heads = [];
  for (let i = 0; i < 420; i++) {
    F.sx = (Math.floor((i + 33) / 78) % 2 ? 1 : -1) * .97;
    step();
    const p = M.rp(), e = p.lean + p.cs;
    const height = q => -Math.sin(e) * q.x + Math.cos(e) * q.y - (F.pw?.sink || 0);
    if (e < -.5) knees.push(...Q.knee.map(k => height(k.position)));
    pelvis.push(Q.pelvis.position.z);
    heads.push(height(Q.headG.position));
    path.push(F.x, F.z, F.h, F.v);
  }
  if (checkCamera) {
    const R = RP.fromRec();
    if (!R || !RP.open(R)) throw Error('リプレイ開始失敗');
    RP.cam('tv');
    RP.seek(.1);
    RP.RPL.play = true;
    const first = RP.RPL.tv;
    if (!first || !RP.tvClear(first, F.x, F.y, F.z)) throw Error('開始時の見通し');
    // カメラと滑走者の間に尾根を作り、手前に撮り直すことを確認。
    const ground = window.__pl;
    const dx = first.x - F.x, dz = first.z - F.z;
    const a = F.x + dx * .85, b = F.z + dz * .85;
    window.__pl = (X, Z) => ground(X, Z) + (Math.hypot(X - a, Z - b) < 3 ? 25 : 0);
    if (RP.tvClear(first, F.x, F.y, F.z)) throw Error('尾根を検出しなかった');
    // 撮り直しの判定中も、同じ位置に障害物が入るようカメラ前を覆う。
    window.__pl = (X, Z) => ground(X, Z) + (Math.hypot(X - first.x, Z - first.z) < 4 ? 25 : 0);
    for (let i = 0; i < 80; i++) step();
    const v = RP.RPL.tv;
    if (first === v || ![v.x, v.y, v.z].every(Number.isFinite)) throw Error('撮り直し失敗');
    window.__pl = ground;
    RP.seek(3);
    if (!RP.RPL.tv || RP.RPL.tv === v) throw Error('シーク後の再選択失敗');
    RP.close();
    // 実際の林の幹を横切る低い視線と、枝の上を通る視線。
    const tree = G.tree(0, 0, 1500);
    if (!tree) throw Error('林がない');
    const [X, Z] = tree;
    window.__pl = () => 100;
    if (RP.tvClear({ x: X + 4, y: 101, z: Z }, X - 4, 100, Z)) throw Error('幹が見通せてしまった');
    if (!RP.tvClear({ x: X + 4, y: 200, z: Z }, X - 4, 200, Z)) throw Error('樹上の見通し');
  }
  window.__pl = null;
  const range = a => Math.max(...a) - Math.min(...a);
  return { path, knee: Math.min(...knees), hip: range(pelvis), head: range(heads) };
}

(async () => {
  const T = await B.start();
  try {
    for (const snow of [0, 40]) {
      async function simulate(legacy) {
        const ls = { povGear: 1, boardSt: 'free' };
        if (legacy) ls.boardPose1 = { free: { transfer: 0 } };
        const p = await T.open({ snow, ls });
        try { return await p.page.evaluate(ride, !legacy && !snow); }
        finally { await p.close(); }
      }
      const before = await simulate(true), after = await simulate(false);
      assert.ok(after.path.every(Number.isFinite));
      assert.deepEqual(before.path, after.path);
      assert.ok(after.knee > before.knee + .03 && Number.isFinite(after.knee));
      assert.ok(after.head < before.head && after.hip > before.hip + .01);
      console.log('新雪', snow, 'cm / 膝の最低位置の差', after.knee - before.knee, 'm / 腰の前後幅', after.hip, 'm');
    }
    assert.deepEqual(T.errs, []);
  } finally { await T.stop(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
