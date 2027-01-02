/* 作品を、たて書きの本に組むところ（src/book.js）。画面でも印刷でも、同じところでページが変わること・文が 1 字も消えないことを見る */
import test from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { dice } from './setup.mjs';
import { makeBook, spreadsOf, coverTitle, Reel, BOOK_GRID } from '../src/book.js';
import { normalizeDraft } from '../src/store.js';
import { splitChars } from '../src/text.js';

const mark = (n) => String(n).padStart(64, '0');
const pic = (n, page, size = 'm') => ({ id: 'p' + n, pic: mark(n), page, size, shape: 'rectangle', words: '', w: 800, h: 600 });
const work = (o) => normalizeDraft({ id: 'w', title: 'うみ', name: 'さくら', content: 'あ'.repeat(700), ...o });
const all = (b) => b.pages.flatMap((p) => p.lines).join('');
const tight = (s) => s.replace(/\n/g, '');

test('文は、1 字も消えない・ふえない。入れた絵は、かならず 1 回だけ出る', () => {
  const r = dice(7), bits = ['あ', 'い', '漢', '、', '。', '「', '」', '\n', '\n\n', 'ゃ', 'っ', '！', '？', '12', 'A', '𠮟', '👨‍👩‍👧', '（', '）', '　', 'ー'];
  for (let i = 0; i < 400; i++) {
    const content = Array.from({ length: Math.floor(r() * 400) }, () => bits[Math.floor(r() * bits.length)]).join('');
    const pics = Array.from({ length: Math.floor(r() * 6) }, (_, k) => pic(k + 1, 1 + Math.floor(r() * 12), ['s', 'm', 'l', 'full'][Math.floor(r() * 4)]));
    const d = work({ content, pics, book: { color: 'red', text: ['s', 'm', 'l'][Math.floor(r() * 3)] } }), b = makeBook(d);
    assert.equal(all(b), tight(content.replace(/\s+$/, '')), JSON.stringify(content));
    assert.deepEqual(b.pages.flatMap((p) => p.pics.map((x) => x.id)).sort(), (d.pics || []).map((x) => x.id).sort());
    for (const p of b.pages) for (const line of p.lines) assert.ok(splitChars(line).length <= (p.chars || 0) + 1, `${line} ${p.chars}`);      // ぶら下げの 1 字まで
    for (const p of b.pages) assert.ok(p.lines.length <= BOOK_GRID[b.pages[0].kind ? (d.book || { text: 'm' }).text : 'm'].rows);
    assert.deepEqual([b.pages[0].kind, b.pages.at(-1).kind], ['cover', 'end']);
    b.pages.forEach((p, k) => assert.equal(p.no, k + 1));
  }
});

test('行のはじめに「。」「っ」が来ない。行のおわりに「「」が来ない', () => {
  for (const s of ['あ'.repeat(28) + '。い', 'あ'.repeat(27) + '「い」', 'あ'.repeat(28) + 'っと', 'あ'.repeat(28) + '」と', 'あ'.repeat(28) + '。」と']) {
    const reel = new Reel(s), lines = [];
    for (let l = reel.next(28); l !== null; l = reel.next(28)) lines.push(l);
    assert.equal(lines.join(''), s);
    for (const l of lines.slice(1)) assert.ok(!/^[。、」っ]/.test(l), JSON.stringify(lines));
    for (const l of lines.slice(0, -1)) assert.ok(!/「$/.test(l), JSON.stringify(lines));
  }
});

test('絵は、言われたページに出る。文が先に終わったら、うしろに絵だけのページがつく', () => {
  const b = makeBook(work({ content: 'あ'.repeat(700), pics: [pic(1, 1), pic(2, 3), pic(3, 50, 'full')] }));
  assert.equal(b.placed.p1, 1); assert.equal(b.placed.p2, 3);
  assert.equal(b.placed.p3, b.pages.length - 1);               // 50 ページめは無いので、文のすぐうしろ
  assert.deepEqual(b.pages[b.placed.p3 - 1].lines, []);
});

test('何も書いていなくても、表紙とおわりのページがある', () => {
  for (const c of ['', '\n\n', '　']) { const b = makeBook(work({ content: c })); assert.deepEqual([b.pages[0].kind, b.pages.at(-1).kind], ['cover', 'end']); }
});

test('見開き：表紙は 1 まい。どのページも 1 回だけ出る', () => {
  for (let n = 1; n < 30; n++) for (const two of [true, false]) { const s = spreadsOf(n, two); assert.deepEqual(s.flat(), Array.from({ length: n }, (_, i) => i)); assert.deepEqual(s[0], [0]); assert.ok(s.every((x) => x.length <= (two ? 2 : 1))); }
});

test('表紙の題名は、長くても 4 行まで。題名が無ければ、無いと書く', () => {
  assert.deepEqual(coverTitle('').lines, ['だいめい なし']); assert.deepEqual(coverTitle('うみ').lines, ['うみ']);
  const long = coverTitle('むかしむかし、あるところに'.repeat(20)); assert.equal(long.lines.length, 4); assert.ok(long.lines[3].endsWith('…'));
  assert.equal(coverTitle('ぼくと、なつやすみのおもいで').lines.join(''), 'ぼくと、なつやすみのおもいで');
});
