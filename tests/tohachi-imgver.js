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
const FILES = ['terrain.png', 'terrain_l.png', 'forest.png', 'trees.png', 'grove.webp', 'sat3d.jpg', 'map.jpg',
  'sat3d_s.jpg', 'road3d.jpg', 'road3d_s.jpg', 'cafe3d.jpg', 'cafe3d_s.jpg', 'near3d_s.jpg', 'mid3d_s.jpg', 'start3d.webp', 'start3dv.webp', 'start3dn.webp', 'near3d.jpg', 'near3d_h.png', 'near3d_l.png', 'mid3d.jpg', 'mid3d_h.png', 'mid3d_l.png', 'far3d.jpg', 'far3d_h.png', 'far3d_l.png',
  'ext/ext_h.png', 'ext/ext_l.png', 'ext/ext_f.png', 'ext/ext_t.png'];
// フォルダごとに 1つの しるし（中の 絵 ぜんぶ。細かい 写真の かたまり。大きさは まちまち）→ "しるし"
const DIRS = ['d18/', 'ext/d17/', 'ext/relief/'];  // ext/relief：氷ノ山側の 1m 標高（v780）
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
  if (b.toString('latin1', 8, 12) === 'WEBP') {   // WebP（VP8・VP8X）
    const k = b.toString('latin1', 12, 16); if (k === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; if (k === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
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

// 絵の ほかに、あとから 読む ファイル（えらんだ ときだけ 読む デザインの CSS など）も「ファイル名?v=しるし」で 読む。
//   中身を かえたら しるしも かわるので、古い 控えの ファイルが 新しい ページと まざらない
const ASSETS = ['skins.css', 'map3d.js'];
const h8 = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 8);
function assetVer() { const o = {}; for (const f of ASSETS) o[f] = h8(fs.readFileSync(path.join(DIR, f))); return o; }
const esc = f => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// ページの 中の「ファイル名?v=しるし」を ぜんぶ 集める（同じ ファイルに ちがう しるしが あれば 両方 出る）
function pageAssetVer(html) { const o = {}; for (const f of ASSETS) { const s = new Set(); for (const m of html.matchAll(new RegExp(esc(f) + '\\?v=([0-9a-f]{8})', 'g'))) s.add(m[1]); o[f] = [...s].join(',') || null; } return o; }

module.exports = { imgVer, pageVer, imgSize, FILES, DIRS, ASSETS, assetVer, pageAssetVer };

if (require.main === module) {
  const o = imgVer();
  if (process.argv.includes('--write')) {
    const f = path.join(DIR, 'index.html'), html = fs.readFileSync(f, 'utf8');
    if (!RE.test(html)) { console.error('index.html に const IMGV={…}; が ありません'); process.exit(1); }
    const a = assetVer(); let out = html.replace(RE, () => line(o));
    for (const [k, v] of Object.entries(a)) out = out.replace(new RegExp(esc(k) + '\\?v=[0-9a-f]{8}', 'g'), k + '?v=' + v);
    fs.writeFileSync(f, out);
    console.log('書きかえました:', line(o), JSON.stringify(a));
  } else console.log(line(o), JSON.stringify(assetVer()));
}
