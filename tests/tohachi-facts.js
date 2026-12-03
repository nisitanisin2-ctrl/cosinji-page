// 東鉢ガイド（tohachi/）の 料金・営業時間・シーズンは、index.html の「const FACTS={…};」1か所に まとめて ある（v726〜）。
// ページの 文字の うち data-fact="形:場所" の ついた ところは、FACTS から 作る（例：data-fact="yen:kids" → 600円）。
// 公式サイトで 確かめて FACTS を なおしたら（checked も その日に）：
//   node tests/tohachi-facts.js --write  … data-fact の 中身を FACTS から 書きなおす
//   node tests/tohachi-facts.js          … ずれて いる ところを 出す（packaging の テストも 同じ ことを 見る）
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILE = path.join(__dirname, '..', 'tohachi', 'index.html');

// FACTS は ページの スクリプトの 中の ふつうの オブジェクト（コメントも 書ける）。この リポジトリの ファイルなので vm で 読む
function facts(html) {
  const m = html.match(/^const FACTS=(\{[\s\S]*?\n\});[ \t]*$/m);
  if (!m) throw new Error('index.html に「const FACTS={…};」が 見つからない');
  return vm.runInNewContext('(' + m[1] + ')', {}, { timeout: 1000 });
}

const num = n => { if (typeof n !== 'number' || !isFinite(n)) throw new Error('数で ない: ' + n); return n.toLocaleString('en-US'); };
const yen = n => num(n) + '円';
const ymd = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); if (!m) throw new Error('日付は YYYY-MM-DD: ' + s); return m.slice(1).map(Number); };
const md = s => { const [m, d] = s.split('-').map(Number); const last = new Date(Date.UTC(2001, m, 0)).getUTCDate(); return m + '月' + (d === last ? '末' : d + '日'); };
const hours = v => { if (!Array.isArray(v) || v.length !== 2 || !v.every(x => /^\d{1,2}:\d\d$/.test(x))) throw new Error('時間は ["8:30","16:40"]: ' + JSON.stringify(v)); return v; };
// 形 → 文字（HTML）。新しい 形を ふやしたら ここに
const FMT = {
  text: v => { if (typeof v !== 'string') throw new Error('文字で ない'); return v; },
  yen,                                                                        // 600円
  yenmark: v => '¥' + num(v),                                                 // ¥4,000
  wdhd: v => v.wd === v.hd ? yen(v.wd) : `${yen(v.wd)}<br><small>特定日 ${yen(v.hd)}</small>`,
  hdmark: v => `特定日 ¥${num(v.hd)}`,
  hours: v => hours(v).join('–'),                                             // 8:30–16:40
  hoursbr: v => hours(v).join('–<br>'),
  tilde: v => hours(v).join('〜'),                                            // 9:00〜17:00
  date: v => { const [y, m, d] = ymd(v); return `${y}年${m}月${d}日`; },
  parking: v => `平日 ${yen(v.wd)}／土日祝 ${yen(v.hd)}`,
  pass: v => `大人 ${yen(v.adult)}・小学生 ${yen(v.child)}`,
  early: v => `大人 ${yen(v.early)}は${md(v.earlyUntil)}まで`,
};
function render(spec, F) {
  const [f, p] = spec.split(':');
  if (!FMT[f] || !p) throw new Error('data-fact の 形が わからない: ' + spec);
  const v = p.split('.').reduce((o, k) => (o == null ? undefined : o[k]), F);
  if (v === undefined) throw new Error('FACTS.' + p + ' が ない（' + spec + '）');
  return FMT[f](v);
}
// <tag … data-fact="形:場所" …>中身</tag>（中に 同じ タグを 入れない）
const RE = /(<([a-z][a-z0-9]*)\b[^>]*\sdata-fact="([^"]+)"[^>]*>)([\s\S]*?)(<\/\2>)/g;
function sync(html) {
  const F = facts(html), bad = [], specs = [];
  const out = html.replace(RE, (all, open, tag, spec, inner, close) => {
    if (new RegExp('<' + tag + '\\b').test(inner)) throw new Error('data-fact="' + spec + '" の 中に <' + tag + '> が ある');
    const want = render(spec, F); specs.push(spec);
    if (inner !== want) bad.push([spec, inner, want]);
    return open + want + close;
  });
  return { out, bad, specs, F };
}
module.exports = { FILE, facts, render, sync };

if (require.main === module) {
  const html = fs.readFileSync(FILE, 'utf8'), r = sync(html);
  if (process.argv.includes('--write')) {
    if (r.bad.length) fs.writeFileSync(FILE, r.out);
    console.log((r.bad.length ? r.bad.length + 'か所を 書きなおした' : 'ずれは ない') + '（data-fact ' + r.specs.length + 'か所・確かめた 日 ' + r.F.checked + '）');
  } else {
    for (const [s, a, b] of r.bad) console.log(s + '\n  いま: ' + a + '\n  FACTS: ' + b);
    console.log(r.bad.length ? r.bad.length + 'か所 ずれて いる（--write で なおす）' : 'ずれは ない（data-fact ' + r.specs.length + 'か所）');
    process.exitCode = r.bad.length ? 1 : 0;
  }
}
