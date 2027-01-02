#!/usr/bin/env node
// 東鉢ガイド（tohachi/）：コースの「くわしく」の 中身（v868〜）。
//   node tests/tohachi-detail.js      … 約10秒
//  ・長さと 斜度が 公式サイト（tohachi.jp/area・skyvalley.jp/area、2026年12月31日に 確かめた）と 同じ
//  ・「どこへ 下りるか」の 文が、3Dマップの 線の おわりと 合って いる（線を 引きなおしたら、文も 直す）
//  ・作る 人だけが わかる ことば（⚠・①②・3Dでは・エディター など）が 出ない
'use strict';
const fs = require('fs'), path = require('path'), B = require('./tohachi-body'); let bad = 0; const ok = (t, c, m = '') => { console.log(`  ${c ? '✓' : '✗'} ${t}${!c && m !== '' ? '：' + m : ''}`); if (!c) bad++; };
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), HTML = fs.readFileSync(path.join(ROOT, 'tohachi', 'index.html'), 'utf8'), GEO = JSON.parse(HTML.match(/^const GEO3D=(\{.*\});?\s*$/m)[1]);
const SEED = JSON.parse((HTML.match(/<script type="application\/json" id="seed3d">([\s\S]*?)<\/script>/) || [0, '{}'])[1] || '{}'); for (const [i, v] of Object.entries(SEED.courses3d || {})) { const p = Array.isArray(v) ? v : v.pts; if (GEO.courses[i] && p) GEO.courses[i] = p.reduce((o, x, k) => (k % 2 ? o[o.length - 1].push(x) : o.push([x]), o), []); } // 書き出した ときの 線
const OFFICIAL = { centerB: [700, 12, 15], centerD: [1100, 17, 22], higashione: [1800, 20, 25], champion: [600, 10, 20], centerA: [500, 30, 35], higashioneshita: [600, 20, 43],
  sv_wakaba: [550, 10, 12], sv_gezan: [2000, 10, 12], sv_rabbit: [460, 13, 18], sv_dia: [710, 14, 23], sv_bear: [770, 13, 22], sv_fox: [580, 12, 20], sv_eagle: [620, 20, 32], sv_thunder: [560, 18, 31] };
// [コース, 線の おわりに ある リフト, 0＝乗り場・1＝降り場, 文に ある ことば]
const ENDS = [['centerB', 'lift1', 0, 'ふもとの乗り場まで'], ['centerD', 'lift1', 0, 'ふもとの1号リフト乗り場まで'], ['centerC', 'lift4', 0, 'ふもとの4号リフト乗り場に'], ['champion', 'lift4', 0, 'ふもとの4号リフト乗り場'], ['beginner', 'lift3', 0, '乗り場へ戻ってくる'],
  ['higashione', 'lift2', 0, '2号リフトの乗り場の近く'], ['centerA', 'lift2', 0, '2号の乗り場まで'], ['sv_wakaba', 'svl_rabbit', 0, 'ラビットペアリフトの乗り場まで'], ['sv_gezan', 'svl_touko', 0, 'スキーセンター'],
  ['sv_bear', 'svl_bear', 0, 'ベアトリプルリフトの乗り場まで'], ['sv_eagle', 'svl_bear', 0, 'ベアトリプルリフトの乗り場まで'], ['sv_fox', 'svl_sanchou', 0, '山頂ペアリフトで山頂へ'], ['sv_thunder', 'svl_sanchou', 0, '山頂ペアリフトで山頂へ'], ['sv_raku', 'svl_rabbit', 1, 'ラビットペアリフトの降り場']];
const NG = /⚠|[①-⑳]|3Dでは|3Dは|公称|自分で描いた|エディター|赤い点線|競技A|undefined|NaN|競技B/;

(async () => {
  const srv = await B.serve(ROOT), url = `http://127.0.0.1:${srv.address().port}/`, errs = [], br = await chromium.launch({ args: ['--no-sandbox'] });
  const open = async my => { const g = await (await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(); g.on('pageerror', e => errs.push(e.message)); if (my) await g.addInitScript(m => localStorage.setItem('tohachi_my3d', JSON.stringify(m)), my);
    await g.route(u => !u.href.startsWith(url) || /map3d\.js/.test(u.href), r => r.abort()); await g.goto(url + 'tohachi/#home', { waitUntil: 'domcontentloaded' }); await g.waitForFunction(() => document.querySelector('#lvTabs [data-lv]')); return g; };
  const read = g => g.evaluate(() => { const o = {}; for (const t of ['初級', '中級', '上級', '道']) { document.querySelector(`#lvTabs [data-lv="${t}"]`).click(); for (const b of [...document.querySelectorAll('#lvList .chip[data-id]')]) { b.click(); const D = document.querySelector('#detail');
    o[b.dataset.id] = { name: D.querySelector('h3').textContent, tags: [...D.querySelectorAll('.mtag')].map(x => x.textContent), text: [...D.querySelectorAll('.mc-sum,.cviz,p,li')].map(x => x.textContent.replace(/\s+/g, ' ').trim()).join('｜') }; } } return o; });

  const g = await open(), R = await read(g), ids = Object.keys(R);
  ok('コースの「くわしく」が ぜんぶ 出る', ids.length >= 25 && ids.every(i => R[i].name && R[i].text.length > 20), ids.length + '件');
  const num = Object.entries(OFFICIAL).filter(([i, [l, a, m]]) => !R[i] || !['' + l.toLocaleString('en-US') + 'm', `平均 ${a}°`, `最大 ${m}°`].every(t => R[i].tags.includes(t))).map(([i]) => i + ' ' + (R[i] || { tags: [] }).tags.join('・')); ok('長さと 斜度が 公式サイトと 同じ', !num.length, num.join(' / '));
  const end = ENDS.filter(([i, l, k, w]) => { const p = GEO.courses[i].slice(-1)[0], q = GEO.lifts[l][k]; return !(Math.hypot(p[0] - q[0], p[1] - q[1]) * GEO.mpp < 120 && R[i].text.includes(w)); }).map(e => { const p = GEO.courses[e[0]].slice(-1)[0], q = GEO.lifts[e[1]][e[2]]; return e[0] + ' ' + Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) * GEO.mpp) + 'm'; }); ok('「どこへ 下りるか」が 線の おわりと 合う', !end.length, end.join(' / '));
  // センターB・C（v886 で 利用者の 希望で もどした 線）：Bは 1号リフトの 上から ふもとまで リフトに そって、Cは カフェテリアから 4号リフトに そって。どちらも 中級
  { const c = GEO.courses, M = GEO.mpp, far = (p, [a, b]) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y))); return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t) * M; }, top = (i, l) => Math.hypot(c[i][0][0] - GEO.lifts[l][1][0], c[i][0][1] - GEO.lifts[l][1][1]) * M, side = Math.max(...c.centerB.map(p => far(p, GEO.lifts.lift1))), cs = Math.max(...c.centerC.map(p => far(p, GEO.lifts.lift4)));
    ok('センターBは 1号、センターCは 4号リフトに そって ふもとまで（どちらも 中級）', top('centerB', 'lift1') < 60 && side < 90 && top('centerC', 'lift4') < 60 && cs < 120 && ['centerB', 'centerC'].every(i => R[i].tags.includes('中級')), [top('centerB', 'lift1'), side, top('centerC', 'lift4'), cs].map(Math.round).join('m・') + 'm ' + R.centerB.tags.concat(R.centerC.tags).join('・')); }
  ok('「競技B」は どこにも ない（v891）', !/kyogiB|競技B/.test(HTML) && !ids.includes('kyogiB') && !fs.existsSync(path.join(ROOT, 'tohachi/img/real/s-kyogiB.webp')));
  const ng = ids.filter(i => NG.test(R[i].text)).map(i => i + ' ' + R[i].text.match(NG)[0]); ok('作る 人だけが わかる ことばが ない', !ng.length, ng.join(' / '));
  const dup = ids.filter(i => (R[i].text.match(/公式の数字は/g) || []).length > 1); ok('「公式の数字はありません」を 2回 言わない', !dup.length, dup.join(' '));
  // 初心者の ところ（はじめて・初級・家族の おすすめと プラン、初心者の おすすめルート、初級の 一覧）に センターB・Cを 出さない
  { const r = await g.evaluate(() => { const o = [], see = (n, s) => { const x = document.querySelector(s).textContent; if (x.length < 20) o.push(n + '：空'); const m = x.match(/センター[BC]/g); if (m) o.push(n + '：' + m.join()); };
      const sel = document.querySelector('#planLevel'); for (const l of ['first', 'beg', 'family']) { sel.value = l; sel.dispatchEvent(new Event('change', { bubbles: true })); see(l + ' おすすめ', '#recCards'); see(l + ' プラン', '#timeline'); see(l + ' 手順', '#lvpanel'); } see('ルート', '#stepRoute');
      document.querySelector('#lvTabs [data-lv="初級"]').click(); see('初級の 一覧', '#lvList'); return o; }); ok('センターB・Cは 初心者と 家族の ところに 出ない', !r.length, r.join(' / ')); }
  for (const [n, c] of [[1, '初心者コース'], [2, 'センターDコース'], [3, '東尾根コース']]) { await g.evaluate(n => document.querySelector(`#stepRoute [data-step="${n}"]`).click(), n); ok(`おすすめルートの STEP ${n} は ${c}`, await g.waitForFunction(c => document.querySelector('#mcName').textContent === c, c, { timeout: 5000 }).then(() => true, () => false), await g.evaluate(() => document.querySelector('#mcName').textContent)); }

  // 描いた コース：線の はじまり・おわりから 文が できる
  const L = GEO.lifts, line = (...p) => ({ pts: p.flat(), custom: true, name: 'ためし', lv: '中級', len: 500, avg: 10, max: 20, map: 'tohachi', at: 'x' });
  const h = await open({ my_aaa: line(L.lift2[1], L.lift3[0], L.lift1[0]), my_bbb: line(L.svl_bear[1], [600, 140], L.svl_bear[0]), my_ccc: line([300, 300], [330, 330]) }), Q = await read(h), t = i => (Q[i] || { text: 'なし' }).text;
  ok('描いた コース：どこから どこを 通って どこまで', /^東鉢の山頂から、.*カフェテリアのあたりを通って、ふもとの1号リフト乗り場まで下るコース。/.test(t('my_aaa')), t('my_aaa')); ok('同じ リフトの 上から 下まで', t('my_bbb').startsWith('ベアトリプルリフトの降り場から、乗り場まで下るコース。'), t('my_bbb'));
  ok('リフトから 遠い 線でも おかしな 文に ならない', t('my_ccc').startsWith('公式のコースではありません。') && !NG.test(t('my_ccc')), t('my_ccc'));
  ok('ページの エラー：なし', !errs.length, errs.slice(0, 3).join(' / ')); await br.close(); srv.close(); console.log(bad ? `通らなかった ${bad}` : 'ぜんぶ 通った'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
