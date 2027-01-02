#!/usr/bin/env node
/**
 * ビルド — 原本（src/ と tools/）から、配信する生成物を作る（リポジトリの根で npm run build:next）。
 *
 * 生成物（手で編集しない）:
 *   vendor/libs.js   … react / react-dom / peerjs / diff-match-patch / lean-qr
 *   vendor/icons.css … bootstrap-icons のうち、使っている分だけ
 *   css/app.css      … Tailwind が生成した CSS ＋ tools/extra.css
 *   js/app.js        … src/ の JSX・JS を 1 つにつないで、コンパイルした JS
 *   index.html       … CSP に書く 'sha256-…'（直接書いた script の印）だけを書きかえる。ほかは原本
 *
 * 原本（ここを直す）:
 *   src/ / tools/extra.css / tailwind.config.js / index.html
 *
 * ⚠️ 生成物をコミットしている。原本を直してビルドを走らせずに push すると、
 *    配信される画面だけが古いまま残る。tools/check-generated.mjs がそれを止める。
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { Script } from 'node:vm';
import { transformSync } from '@babel/core';
// アイコンの取りこみは、GAS 版と同じ正本の部品を使う（node_modules は、リポジトリの根に 1 つだけある）
import { loadConfig, collectIconNames, renderIconCss, ICON_PACKS } from '../../tools/vendor/build-vendor.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MODULES = join(ROOT, '..', 'node_modules');
const kb = (s) => (Buffer.byteLength(s, 'utf8') / 1024).toFixed(1) + ' KB';
const BANNER = '/* 生成物。手で編集しない（npm run build:next で作り直す） */\n';

// ── ① vendor/libs.js：実行コードは自分側に持つ ──
const VENDOR = [
  ['react', 'react/umd/react.production.min.js'],
  ['react-dom', 'react-dom/umd/react-dom.production.min.js'],
  // 先生と児童の端末をつなぐ P2P。仲介サーバー（PeerServer）だけは外にある
  ['peerjs', 'peerjs/dist/peerjs.min.js'],
];
mkdirSync(join(ROOT, 'vendor'), { recursive: true });
let libs = BANNER;
for (const [name, rel] of VENDOR) {
  const p = join(MODULES, rel);
  if (!existsSync(p)) throw new Error(`${name} が見つかりません: ${rel}（npm ci を実行してください）`);
  libs += `\n/* ${name} */\n` + readFileSync(p, 'utf8').replace(/\/\/#\s*sourceMappingURL=.*$/gm, '');
}
/* 添削の差分（diff_match_patch）。npm のものは CommonJS なので、そのまま読むと module が無くて落ちる。
   受け皿を用意して、画面が使う名前へ移す。 */
libs +=
  '\n/* diff-match-patch（CommonJS を素の script 向けに包んでいる） */\n' +
  '(function () {\n  var module = { exports: {} }, exports = module.exports;\n' +
  readFileSync(join(MODULES, 'diff-match-patch/index.js'), 'utf8') +
  '\n  window.diff_match_patch = module.exports.diff_match_patch;\n' +
  '  window.DIFF_DELETE = module.exports.DIFF_DELETE;\n' +
  '  window.DIFF_INSERT = module.exports.DIFF_INSERT;\n' +
  '  window.DIFF_EQUAL = module.exports.DIFF_EQUAL;\n})();\n';
/* 二次元コード（lean-qr）。先生の部屋へつなぐリンクを、教室のスクリーンに映すため。
   QR の画像を作ってくれる外のサービスは使わない（あいことばが外へ出てしまう）。 */
libs +=
  '\n/* lean-qr（CommonJS を素の script 向けに包んでいる） */\n' +
  '(function () {\n  var module = { exports: {} }, exports = module.exports;\n' +
  readFileSync(join(MODULES, 'lean-qr/index.js'), 'utf8').replace(/\/\/#\s*sourceMappingURL=.*$/gm, '') +
  '\n  window.makeQr = module.exports.generate || exports.generate;\n})();\n';
writeFileSync(join(ROOT, 'vendor/libs.js'), libs);

// ── vendor/icons.css：使っているアイコンだけ ──
const vendor = loadConfig(ROOT), target = vendor.targets[0], pack = ICON_PACKS[target.icons], lost = [];
const icons = renderIconCss(collectIconNames(ROOT, vendor, pack.prefix), {
  prefix: pack.prefix,
  baseClass: pack.baseClass,
  resolve: (name) => { const f = join(MODULES, pack.dir, `${pack.alias[name] || name}.svg`); if (existsSync(f)) return readFileSync(f, 'utf8'); lost.push(name); return null; },
});
if (lost.length) throw new Error(`アイコンが見つかりません: ${lost.join('、')}（名前のまちがいか、npm ci をしていません）`);
writeFileSync(join(ROOT, target.out), BANNER + icons.css + '\n');

// ── ② css/app.css：使うクラスだけを先に作る（ブラウザ内で CSS を生成しない） ──
const tmp = mkdtempSync(join(tmpdir(), 'opp-next-'));
const inCss = join(tmp, 'in.css');
const outCss = join(tmp, 'out.css');
writeFileSync(inCss, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
execFileSync(
  process.execPath,
  [join(MODULES, 'tailwindcss/lib/cli.js'), '-c', join(ROOT, 'tailwind.config.js'), '-i', inCss, '-o', outCss, '--minify'],
  { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] },       // tailwind.config.js の content は、ここから見た場所で書いてある
);
const css = readFileSync(outCss, 'utf8') + '\n' + readFileSync(join(ROOT, 'tools/extra.css'), 'utf8');
rmSync(tmp, { recursive: true, force: true });
mkdirSync(join(ROOT, 'css'), { recursive: true });
writeFileSync(join(ROOT, 'css/app.css'), BANNER + css);

// ── ③ js/app.js：JSX の翻訳はビルド時に 1 回だけ ──
// つなぐ順番。前のものが、後ろのものから使われる（const なので、順番を入れかえると動かない）
const SRC = ['shape.js', 'store.js', 'room.js', 'text.js', 'sync.js', 'shelf.js', 'particle.js', 'check.js', 'words.js', 'peer.js', 'pics.js', 'book.js', 'library.js', 'pack.js', 'samples.js', 'parts.jsx', 'paper.jsx', 'book.jsx', 'link.jsx', 'student.jsx', 'library.jsx', 'teacher.jsx', 'app.jsx'];
const code = SRC.map((f) => {
  // 先頭の import と export は、検査（tests/）から読むためのもの。画面では 1 つのスクリプトなので外す
  const src = readFileSync(join(ROOT, 'src', f), 'utf8')
    .replace(/^import [^;]*;$/gm, '')
    .replace(/^export (?=const |function |class )/gm, '');
  return transformSync(src, {
    filename: f,
    // useSpread … 別々に訳したファイルをつなぐので、下請けの関数（_extends）が何度も定義されないように
    presets: [['@babel/preset-react', { runtime: 'classic', useSpread: true }]],
    comments: false,
    compact: false,
    babelrc: false,
    configFile: false,
  }).code;
}).join('\n');
new Script(code, { filename: 'js/app.js' });       // 読めるかどうか。べつのファイルに同じ名前があると、ここで止まる（画面では、白いまま何も出ない）
mkdirSync(join(ROOT, 'js'), { recursive: true });
writeFileSync(join(ROOT, 'js/app.js'), BANNER + code);

// ── ④ index.html：直接書いた script の印（CSP）を書きかえる ──
// 1 文字でも直したのに印が前のままだと、ブラウザがその script を断る。画面は出るのに、
// 新しい版のお知らせやキーボードの高さ合わせだけが止まるので、気づきにくい。だから、ここで必ず作り直す
const page = join(ROOT, 'index.html');
const html = readFileSync(page, 'utf8');
const marks = [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
const locked = html.replace(/(<meta http-equiv="Content-Security-Policy" content="[^"]*?script-src 'self')[^;"]*/, (_, head) => [head, ...marks].join(' '));
if (!marks.every((m) => locked.includes(m))) throw new Error('index.html の CSP（script-src）が見つかりません');
if (locked !== html) writeFileSync(page, locked);

console.log('ビルド完了');
console.log('  vendor/libs.js', kb(libs));
console.log('  vendor/icons.css', kb(icons.css), `（${icons.count} 個）`);
console.log('  css/app.css   ', kb(css));
console.log('  js/app.js     ', kb(code));
console.log('  index.html     直接書いた script', marks.length, '個の印');
