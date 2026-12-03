// 東鉢ガイド（tohachi/）の 3D で 読む 絵の しるし（中身の sha256 の 先 8文字）と 大きさ。
//   ページは 絵の URL に「?v=しるし」を つける。絵を 新しくすると しるしも かわるので、
//   古い 控え（キャッシュ）の 絵が 新しい プログラムと まざらない（まざると まわりの 山が ずれて 壁が できた）。
//   大きさは 読んだ 絵が 今の 絵か どうかの たしかめに つかう（ちがえば 読みなおす。それでも ちがえば つかわない）。
//   node tests/tohachi-imgver.js          … 今の 表を 出す
//   node tests/tohachi-imgver.js --write  … tohachi/index.html の「const IMGV={…};」を 書きかえる
//   テスト（packaging）は、ページの 表が 今の 絵と 合っているかを 見る
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIR = path.join(__dirname, '..', 'tohachi'), IMG = path.join(DIR, 'img');
// 1枚ずつ しるしと 大きさを もつ 絵（地形の 高さ・光・林・木・写真）→ ["しるし", 横, 縦]
const FILES = ['terrain.png', 'terrain_l.png', 'forest.png', 'trees.png', 'sat3d.jpg', 'map.jpg',
  'near3d.jpg', 'near3d_h.png', 'near3d_l.png', 'mid3d.jpg', 'mid3d_h.png', 'mid3d_l.png', 'far3d.jpg', 'far3d_h.png', 'far3d_l.png',
  'ext/ext_h.png', 'ext/ext_l.png', 'ext/ext_f.png', 'ext/ext_t.png'];
// フォルダごとに 1つの しるし（中の 絵 ぜんぶ。細かい 写真の かたまり。大きさは まちまち）→ "しるし"
const DIRS = ['d18/', 'ext/d17/'];
const RE = /const IMGV=\{[^}]*\};/;

// PNG・JPEG の 横・縦を 見出しから 読む
function imgSize(b) {
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  throw new Error('大きさが 読めない 絵');
}

function imgVer() {
  const o = {}, h8 = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 8);
  for (const f of FILES) { const b = fs.readFileSync(path.join(IMG, f)); o[f] = [h8(b), ...imgSize(b)]; }
  for (const d of DIRS) {
    const H = crypto.createHash('sha256');
    for (const f of fs.readdirSync(path.join(IMG, d)).sort()) { H.update(f + '\0'); H.update(fs.readFileSync(path.join(IMG, d, f))); }
    o[d] = H.digest('hex').slice(0, 8);
  }
  return o;
}
const line = o => 'const IMGV=' + JSON.stringify(o) + ';';
function pageVer(html) { const m = html.match(RE); return m ? JSON.parse(m[0].slice('const IMGV='.length, -1)) : null; }

module.exports = { imgVer, pageVer, imgSize, FILES, DIRS };

if (require.main === module) {
  const o = imgVer();
  if (process.argv.includes('--write')) {
    const f = path.join(DIR, 'index.html'), html = fs.readFileSync(f, 'utf8');
    if (!RE.test(html)) { console.error('index.html に const IMGV={…}; が ありません'); process.exit(1); }
    fs.writeFileSync(f, html.replace(RE, () => line(o)));
    console.log('書きかえました:', line(o));
  } else console.log(line(o));
}
