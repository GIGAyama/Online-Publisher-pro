/* 検査の前じたく。src/ の部品は画面の中で動く前提なので、ブラウザの代わりをほんの少しだけ用意する。
 * npm の部品は使わない（テストだけなら、npm ci をしなくても走る）。 */
import { readFileSync } from 'node:fs';

const box = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, get size() { return m.size; } }; };
globalThis.window = { crypto: globalThis.crypto };
globalThis.localStorage = box();
globalThis.sessionStorage = box();

// 赤ペンの位置合わせに使う差分の部品は、画面が実際に読むもの（vendor/libs.js）から取り出す
const libs = readFileSync(new URL('../vendor/libs.js', import.meta.url), 'utf8');
const from = libs.indexOf('/* diff-match-patch'), to = libs.indexOf('/* lean-qr');
if (from < 0 || to < from) throw new Error('vendor/libs.js から diff-match-patch を取り出せません');
new Function('window', libs.slice(from, to))(globalThis.window);

/** いつも同じ並びになる乱数（失敗したときに、同じ文でもう一度ためせるように） */
export const dice = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
