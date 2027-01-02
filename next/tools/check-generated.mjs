#!/usr/bin/env node
/**
 * 生成物が原本と食い違っていないか確かめる。
 *
 * 原本（src/・tools/extra.css・tailwind.config.js・index.html に直接書いた script）を直したのに
 * npm run build:next を忘れて push すると、配信される画面だけが古いまま残る。
 * 構文検査も通ってしまい、開いてみるまで気づけない。
 *
 * ⚠️ 比べる相手は「コミットされている中身」であって、作業ツリーのファイルではない。
 *    前の版は作業ツリーを控えてから作り直して比べていたので、先に
 *    `npm run build:next` が走っているだけで、何を壊しても必ず緑になった
 *    （2026-08-28 に実測）。比べ方は正本 tools/vendor/verify-generated.mjs に
 *    1 つだけ置き、順番で結果が変わらないようにしてある。
 */
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { verifyAgainstCommitted } from '../../tools/vendor/verify-generated.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// index.html は原本だが、CSP に書く script の印（sha256）だけはビルドが作る
const FILES = ["vendor/libs.js","vendor/icons.css","css/app.css","js/app.js","index.html"];

const code = await verifyAgainstCommitted(ROOT, FILES, () =>
  execFileSync(process.execPath, [join(ROOT, 'tools', 'build.mjs')], { stdio: 'pipe' }),
);
process.exit(code);
