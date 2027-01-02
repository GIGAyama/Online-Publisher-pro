#!/usr/bin/env node
/**
 * 品質ゲート（next/ の中だけを見る）
 *
 * next/ は、GAS を使わない「オンライン出版社 Pro」を作っている場所。いまの GAS 版の検査
 * （../scripts/check-project.mjs・../scripts/check-standard.mjs）は、GAS の部品が在ることを
 * 前提にしているので、こちらは別に見る。中身は、土台にしたオンライン原稿用紙 Pro の検査と同じ考え方：
 * 「一度直したことを、次の改修で静かに壊し戻していないか」を、実際に効く形になっているかで確かめる。
 *
 * 依存パッケージなしで動く（node next/scripts/check-project.mjs）。
 * 検査をゆるめたいときはコードを消さず、quality.config.json の securityExceptions に
 * 理由を書いて明示的に許可すること。
 */
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KANJI_BY_GRADE } from '../../tools/fonts/chars.mjs';
import { collectSources, loadConfig } from '../../tools/fonts/build-fonts.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(ROOT, 'quality.config.json'), 'utf8'));
const allowed = new Set((cfg.securityExceptions || []).map((e) => e.rule));

const results = [];
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const has = (p) => existsSync(join(ROOT, p));
const sizeOf = (p) => statSync(join(ROOT, p)).size;
const kb = (n) => `${(n / 1024).toFixed(1)}KB`;

function check(id, label, fn) {
  let ok = false;
  let detail = '';
  try {
    const r = fn();
    ok = r === true || (r && r.ok === true);
    detail = (r && r.detail) || '';
  } catch (e) {
    ok = false;
    detail = e.message;
  }
  results.push({ id, label, ok, detail, waived: !ok && allowed.has(id) });
}

// ---- A. 法務・配布 -------------------------------------------------------
// LICENSE・.gitignore・dependabot.yml は、リポジトリの根（1 つ上）のものを使う
check('license', 'LICENSE がある', () => has('../LICENSE'));
check('docs', 'README.md がある', () => has('README.md'));
check('legal', 'プライバシーと利用規約が、このアプリのことを書いている', () => {
  // 土台からの写しのままだと、無い機能（AI添削）や、しまう場所のちがう説明が残る
  const bad = ['privacy.html', 'terms.html'].filter((f) => { const t = read(f); return /online-manuscript-paper|Gemma|スプレッドシート/.test(t) || !t.includes('オンライン出版社 Pro') || !/絵/.test(t); });
  return { ok: !bad.length, detail: bad.join(' / ') };
});

// ---- B/C. セキュリティ・堅牢性 -------------------------------------------
/* 画面に出るものは entry だけに書いてあるとはかぎらない。
   2026-08-28 に JSX の事前ビルドを入れたとき、index.html の中身は
   src/（画面と動き）と tools/extra.css（CSS）へ移った。
   entry だけを読むと、**配信物にはちゃんと入っているのに 8 項目が不合格**になる。
   逆に、生成物だけを読むと原本の取りこぼしに気づけない。だから原本も一緒に読む。
   「src/」のように / で終わるものは、中のファイルをぜんぶ読む（ファイルを足したとき、一覧に書き忘れないように）。 */
const sources = (cfg.entrySources || []).flatMap((f) => (f.endsWith('/') ? readdirSync(join(ROOT, f)).filter((n) => /\.jsx?$/.test(n)).map((n) => f + n) : [f]));
const html = [cfg.entry, ...sources]
  .filter((f) => existsSync(join(ROOT, f)))
  .map(read)
  .join('\n');
const sw = read(cfg.serviceWorker);

check('no-localstorage-clear', 'localStorage.clear() を使っていない',
  () => !/localStorage\s*\.\s*clear\s*\(/.test(html));

check('no-wildcard-postmessage', "postMessage の宛先が '*' でない",
  () => !/postMessage\s*\([^)]*['"]\*['"]/.test(html));

check('no-hardcoded-secret', 'APIキーらしき文字列が直書きされていない', () => {
  // Google API キーは AIza で始まる39文字。ソースに現れたら即アウト。
  const hit = html.match(/AIza[0-9A-Za-z_-]{20,}/);
  return { ok: !hit, detail: hit ? '疑わしい文字列を検出' : '' };
});

// コメントは判定から外す。「localStorage には触れない」と説明文に書いただけで
// 違反扱いになると、正しい注意書きを消す方向に力が働いてしまう。
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

check('sw-no-localstorage', 'sw.js が localStorage に触れていない',
  () => !/localStorage/.test(stripComments(sw)));

check('sw-scoped-cache-delete', 'sw.js が自アプリ接頭辞のキャッシュだけを削除する', () => {
  if (!/caches\.keys\s*\(/.test(sw)) return { ok: true, detail: 'caches.keys() を使っていない' };
  // caches.keys() を使うなら、必ず接頭辞での絞り込みが同居していること。
  // これが無い＝同一オリジンの他アプリのキャッシュまで消している。
  return /startsWith\s*\(\s*CACHE_PREFIX/.test(sw);
});

check('pagehide-flush', 'pagehide で保存を確定している（Chromebook のタブ破棄対策）',
  () => /addEventListener\(\s*['"]pagehide['"]/.test(html));

const csp = (() => {
  const m = read(cfg.entry).replace(/<!--[\s\S]*?-->/g, '').match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i);
  return Object.fromEntries(((m && m[1]) || '').split(';').map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([k, ...v]) => [k, v]));
})();
check('csp-present', 'CSP が効いている（決めた script だけが動く）', () => {
  const s = csp['script-src'] || [];
  if (!s.length) return { ok: false, detail: 'CSP が無い' };
  // ここに unsafe-inline や unsafe-eval が入ると、書いてあるだけで何も止めない CSP になる
  const loose = s.filter((x) => x === "'unsafe-inline'" || x === "'unsafe-eval'" || x === '*' || /^https?:/.test(x));
  const inline = [...read(cfg.entry).replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  const lost = inline.filter((h) => !s.includes(h)).length;
  const old = s.filter((x) => x.startsWith("'sha256-") && !inline.includes(x)).length;
  const open = ['object-src', 'base-uri', 'form-action'].filter((k) => (csp[k] || []).join() !== "'none'");
  return {
    ok: !loose.length && !lost && !old && !open.length,
    detail: [loose.length && `ゆるすぎる: ${loose.join(' ')}`, (lost || old) && '直接書いた script と印が合わない（npm run build:next）', open.length && `${open.join('・')} が 'none' でない`].filter(Boolean).join(' / ') || `直接書いた script ${inline.length} 個`,
  };
});
check('csp-connect', '画面がつなぐ先が、決めた場所だけ（作文を外へ出さない）', () => {
  const want = new Set(["'self'", ...(cfg.connectHosts || []).flatMap((h) => [`https://${h}`, `wss://${h}`])]);
  const got = csp['connect-src'] || [];
  const extra = got.filter((x) => !want.has(x));
  return { ok: got.length > 0 && !extra.length, detail: extra.length ? `決めていない場所: ${extra.join(' ')}` : (cfg.connectHosts || []).join(' ') };
});

// ---- D. 表示 -------------------------------------------------------------
check('viewport-fit', 'viewport に viewport-fit=cover がある',
  () => /name=["']viewport["'][^>]*viewport-fit=cover/.test(html));

check('viewport-zoomable', '拡大が禁止されていない（user-scalable=no / maximum-scale が無い）', () => {
  const m = html.match(/<meta[^>]*name=["']viewport["'][^>]*>/);
  if (!m) return false;
  return !/user-scalable\s*=\s*no/.test(m[0]) && !/maximum-scale/.test(m[0]);
});

check('dvh', '100vh の単独使用がない（dvh のフォールバックとして書かれている）', () => {
  const lines = html.split('\n');
  const bad = [];
  lines.forEach((line, i) => {
    if (!/100vh/.test(line)) return;
    // 同じ行、または直後の行に dvh があればフォールバックとして正しい
    const near = line + '\n' + (lines[i + 1] || '');
    if (!/dvh/.test(near)) bad.push(i + 1);
  });
  return { ok: bad.length === 0, detail: bad.length ? `行 ${bad.join(', ')}` : '' };
});

check('safe-area', 'safe-area-inset を使っている',
  () => /safe-area-inset/.test(html));

check('visual-viewport', 'visualViewport でソフトキーボードに追従している',
  () => /visualViewport/.test(html));

check('fluid-type', 'clamp() による可変文字サイズがある',
  () => /clamp\(/.test(html));

check('reduced-motion', 'prefers-reduced-motion に対応している',
  () => /prefers-reduced-motion/.test(html));

check('touch-action', 'touch-action を指定している',
  () => /touch-action/.test(html));

check('tap-target', 'さわる所は 48px 以上（px で決めている）', () => {
  // 新しく作るアプリは 48px（.agents/rules/gigaschool-standards.md）。小さい値が 1 つでも残っていれば不合格
  const small = [...stripComments(html).matchAll(/min-(?:height|h-)[:\[]\s*(4[0-7]|3\d)px/g)].map((m) => m[0]);
  return { ok: /\.btn \{[^}]*min-height:\s*48px/.test(html) && !small.length, detail: small.join(' / ') };
});

check('print-css', '印刷用CSSがある',
  () => /@media\s+print/.test(html));

check('canvas-dpr', 'Canvas を画面に出すなら devicePixelRatio 補正がある', () => {
  // src/pics.js の Canvas は、写真を小さくするためだけのもの（画面には出さない）。画面の部品（.jsx）で使いはじめたら見る
  const screens = sources.filter((f) => f.endsWith('.jsx')).map(read).join('\n');
  return /<canvas|getContext\(/.test(screens) ? /devicePixelRatio/.test(screens) : { ok: true, detail: '画面には出していない' };
});

// ---- E. PWA --------------------------------------------------------------
const manifest = JSON.parse(read(cfg.manifest));

check('manifest-path', 'manifest の id/scope/start_url が配信場所と合っている', () => {
  // 同じドメインに、いまの GAS 版の入口（/pwa/）もある。id を ./ にすると「ドメインの直下」と読まれて、
  // あちらと取りちがえるので、置き場所を絶対パスで書く。scope と start_url は、manifest の場所から数えるので ./ でよい
  const bad = [['id', cfg.servedAt], ['scope', './'], ['start_url', './']].filter(([k, v]) => typeof manifest[k] !== 'string' || !(k === 'id' ? manifest[k] === v : manifest[k].startsWith(v))).map(([k, v]) => `${k}=${manifest[k]}（期待: ${v}）`);
  return { ok: !bad.length, detail: bad.join(' / ') || cfg.servedAt };
});

check('manifest-icons', 'アイコン4種（any 192/512・maskable 192/512）が揃っている', () => {
  const need = ['192x192 any', '512x512 any', '192x192 maskable', '512x512 maskable'];
  const got = (manifest.icons || []).map((i) => `${i.sizes} ${i.purpose || 'any'}`);
  const missing = need.filter((n) => !got.includes(n));
  return { ok: missing.length === 0, detail: missing.join(' / ') };
});

check('apple-touch-icon', 'apple-touch-icon がある（iOS は maskable 非対応）',
  () => has(join(cfg.iconDir, 'apple-touch-icon.png')) && /apple-touch-icon/.test(html));

check('install-prompt-early', 'beforeinstallprompt を head の最上部で捕まえている', () => {
  const at = html.indexOf('beforeinstallprompt');
  if (at < 0) return { ok: false, detail: '捕捉していない' };
  // 外部スクリプト（CDN）の読み込みより前にあること。
  // 後ろだと通信が遅い端末で合図を取りこぼし、インストールボタンが出なくなる。
  const firstScript = html.search(/<script[^>]+src=/);
  return {
    ok: firstScript < 0 || at < firstScript,
    detail: firstScript >= 0 && at > firstScript ? '外部スクリプトより後ろにある' : '',
  };
});

check('install-button', 'アプリ内にインストールボタンがある',
  () => /pwa-installable/.test(html) && /__deferredInstallPrompt/.test(html));

check('update-toast', '更新の通知を出している',
  () => /あたらしい\s*バージョン/.test(html));

check('sw-skip-waiting-message', 'SKIP_WAITING メッセージで更新を適用できる',
  () => /SKIP_WAITING/.test(sw) && /SKIP_WAITING/.test(html));

check('offline-page', 'offline.html があり、sw.js が先読みしている',
  () => has(cfg.offlinePage) && sw.includes('offline.html'));

check('app-version', 'sw.js に APP_VERSION がある',
  () => /APP_VERSION\s*=\s*['"][^'"]+['"]/.test(sw));

check('ios-install-doc', 'iPad・iPhone のホーム画面への足し方を、アプリの中で説明している',
  () => /ホーム画面に追加/.test(sources.filter((f) => f.endsWith('.jsx')).map(read).join('\n')));

// ---- F. 性能 -------------------------------------------------------------
check('entry-size', `${cfg.entry} が ${cfg.limits.maxFileLines}行 / ${kb(cfg.limits.maxFileBytes)} 以内`, () => {
  const lines = html.split('\n').length;
  const bytes = sizeOf(cfg.entry);
  return {
    ok: lines <= cfg.limits.maxFileLines && bytes <= cfg.limits.maxFileBytes,
    detail: `${lines}行 / ${kb(bytes)}`,
  };
});

check('icon-size', 'アイコン画像が目安のサイズ以内', () => {
  const bad = [];
  const icon512 = join(cfg.iconDir, 'icon-512.png');
  const maskable512 = join(cfg.iconDir, 'maskable-512.png');
  for (const p of [icon512, maskable512]) {
    if (has(p) && sizeOf(p) > cfg.limits.maxIcon512Bytes) bad.push(`${p} ${kb(sizeOf(p))}`);
  }
  if (has('favicon.png') && sizeOf('favicon.png') > cfg.limits.maxFaviconBytes) {
    bad.push(`favicon.png ${kb(sizeOf('favicon.png'))}`);
  }
  return { ok: bad.length === 0, detail: bad.join(' / ') };
});

check('image-size', `画像が ${kb(cfg.limits.maxImageBytes)} 以内`, () => {
  const bad = [];
  const walk = (dir) => {
    for (const name of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
      const rel = join(dir, name.name);
      if (name.isDirectory()) {
        if (['.git', 'node_modules', '.assets-original'].includes(name.name)) continue;
        walk(rel);
      } else if (/\.(png|jpe?g|gif|webp)$/i.test(name.name)) {
        if (sizeOf(rel) > cfg.limits.maxImageBytes) bad.push(`${rel} ${kb(sizeOf(rel))}`);
      }
    }
  };
  walk('.');
  return { ok: bad.length === 0, detail: bad.join(' / ') };
});

check('initial-js-budget', '初回JSが 300KB 以内', () => {
  // 画面を開くときに読む script の合計（通信で縮んだあとの大きさ）。外の script は 1 本でもあれば不合格
  const src = [...read(cfg.entry).replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script[^>]+src=["']([^"']+)["']/g)].map((m) => m[1]);
  const cdn = src.filter((x) => /^(https?:)?\/\//.test(x));
  if (cdn.length) return { ok: false, detail: `外部スクリプト ${cdn.length} 本` };
  const sum = src.reduce((n, x) => n + gzipSync(readFileSync(join(ROOT, x))).length, 0);
  return { ok: sum <= 300 * 1024, detail: `${src.length} 本 / ${kb(sum)}（圧縮後）` };
});

// ---- 作品と絵を、外へ出さない ---------------------------------------------
check('no-outside-api', '作品・絵・感想を、外のサーバーへ送る道がない', () => {
  // つなぎ役（connectHosts）のほかへ送るには、fetch や XHR・sendBeacon・form がいる。自分の部品（./ で始まるもの）を読む fetch だけを許す
  const bad = [];
  for (const f of sources.filter((x) => /\.jsx?$/.test(x))) for (const line of stripComments(read(f)).split('\n')) if (/\b(?:XMLHttpRequest|sendBeacon|EventSource|WebSocket)\b|<form[^>]+action=|\bfetch\((?!'\.\/)/.test(line)) bad.push(`${f}: ${line.trim().slice(0, 60)}`);
  return { ok: !bad.length, detail: bad.join(' / ') };
});
check('no-script-url', '届いた文や絵を、HTML として読ませていない', () => {
  const bad = sources.filter((f) => /\.jsx?$/.test(f) && /dangerouslySetInnerHTML|\.innerHTML\s*=|insertAdjacentHTML|document\.write|\beval\(|new Function\(/.test(stripComments(read(f))));
  return { ok: !bad.length, detail: bad.join(' / ') };
});
check('fonts-offline', 'sw.js があとから控える書体が、ぜんぶ在る', () => {
  const list = [...(/const FONTS = \[([^\]]*)\]/.exec(sw)?.[1] || '').matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]), lost = list.filter((f) => !has(f));
  return { ok: list.length > 0 && !lost.length, detail: lost.join(' / ') || `${list.length} 面` };
});
check('fonts-kanji', '小学校で習う漢字と、画面の言葉の字が、配る書体に入っている', () => {
  // どの束にも無い字は、そこだけ端末の別の書体になる（原稿用紙の中で「授業」だけ形が違う）。□にはならないので、気づきにくい
  const faces = [...read('css/fonts.css').matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, b]) => ({
    family: /font-family: '([^']+)'/.exec(b)[1], soon: sw.includes(`'./fonts/${/fonts\/([^']+)'/.exec(b)[1]}'`),
    range: /unicode-range: ([^;]+)/.exec(b)[1].split(',').map((x) => x.trim().slice(2).split('-').map((h) => parseInt(h, 16))).map(([a, z = a]) => [a, z]),
  }));
  const inside = (list, c) => list.some((f) => f.range.some(([a, z]) => a <= c.codePointAt(0) && c.codePointAt(0) <= z));
  const taught = [...Object.values(KANJI_BY_GRADE).join('')], shown = [...new Set(collectSources(ROOT, loadConfig(ROOT)))].filter((c) => c > '\u3000' && c !== '\ufe0f'), bad = [];
  for (const family of new Set(faces.map((f) => f.family))) {
    const mine = faces.filter((f) => f.family === family), lost = taught.filter((c) => !inside(mine, c)), late = shown.filter((c) => !inside(mine.filter((f) => f.soon), c));
    if (lost.length) bad.push(`${family} のどの束にも無い: ${lost.join('')}`);
    if (late.length) bad.push(`${family} の、はじめに読む束に無い（ネットなしで形が変わる）: ${late.join('')}`);
  }
  return { ok: taught.length > 1000 && faces.length > 0 && !bad.length, detail: bad.join(' / ') || `習う漢字 ${taught.length} 字・画面の字 ${shown.length} 字` };
});
check('parts-offline', '見なおす手がかりの部品（ai/ の .js と .json）が、ぜんぶ先に取りこまれる', () => {
  // 1 つでも抜けると、ネットがないときだけ「見なおす」が止まる。つながっているときは動くので、気づけない
  const lost = readdirSync(join(ROOT, 'ai')).filter((f) => /\.(js|json)$/.test(f) && !sw.includes(`'./ai/${f}'`));
  return { ok: !lost.length, detail: lost.length ? `sw.js の一覧に無い: ${lost.join('、')}` : '' };
});

// ---- 出力 ---------------------------------------------------------------
const pad = (s, n) => s + ' '.repeat(Math.max(0, n - [...s].reduce((a, c) => a + (c.charCodeAt(0) > 0x2e80 ? 2 : 1), 0)));
let failed = 0;
let waived = 0;

console.log(`\n品質ゲート: ${cfg.appName}\n${'='.repeat(64)}`);
for (const r of results) {
  let mark;
  if (r.ok) mark = '[32m OK [0m';
  else if (r.waived) { mark = '[33m 免除[0m'; waived++; }
  else { mark = '[31m NG [0m'; failed++; }
  console.log(`${mark} ${pad(r.label, 52)}${r.detail}`);
}

if (waived) {
  console.log(`\n免除した項目（quality.config.json に理由を明記済み）:`);
  for (const e of cfg.securityExceptions) {
    if (results.some((r) => r.id === e.rule && r.waived)) console.log(`  - ${e.rule}: ${e.reason}`);
  }
}

console.log(`${'='.repeat(64)}`);
console.log(`合格 ${results.filter((r) => r.ok).length} / 免除 ${waived} / 不合格 ${failed}\n`);
process.exit(failed > 0 ? 1 : 0);
