/* さし絵・本の見た目・感想の形（src/shape.js）。ファイルや、よその端末から来たものは、ここを通ってから使う */
import test from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { normalizePics, normalizeBook, bookOf, normalizePub, normalizeVoices, normalizeLibraryRule, isPicId, PIC_MAX, VOICE_MAX, VOICES_MAX } from '../src/shape.js';
import { normalizeDraft, hasWriting } from '../src/store.js';

export const mark = (n) => String(n).padStart(64, '0');
const pic = (o) => ({ id: 'a', pic: mark(1), page: 2, size: 'l', shape: 'star', words: 'うみ', w: 800, h: 600, ...o });

test('さし絵：こわれたもの・あやしいものは捨てる。10 まいまで', () => {
  for (const bad of [null, 3, 'x', {}, [null, 3, {}], [pic({ pic: 'x' })], [pic({ pic: '../../etc' })], [pic({ pic: mark(1).toUpperCase().replace(/0/g, 'G') })]]) assert.deepEqual(normalizePics(bad), []);
  assert.equal(normalizePics(Array.from({ length: 30 }, (_, i) => pic({ id: 'p' + i }))).length, PIC_MAX);
  const [p] = normalizePics([pic({ page: 9999, size: '<b>', shape: 'url(x)', words: 'あ'.repeat(500), w: -5, h: 'x', onload: 'alert(1)' })]);
  assert.deepEqual(Object.keys(p).sort(), ['h', 'id', 'page', 'pic', 'shape', 'size', 'w', 'words']);      // 決めたものだけが残る
  assert.ok(p.page >= 1 && p.page <= 99); assert.equal(p.size, 'm'); assert.equal(p.shape, 'rectangle'); assert.ok(p.words.length <= 80); assert.ok(p.w > 0 && p.h > 0);
  assert.equal(isPicId(mark(7)), true); assert.equal(isPicId(mark(7) + '0'), false); assert.equal(isPicId(7), false);
});

test('さし絵の番号が重なっていても、べつべつに選べる', () => {
  const list = normalizePics([pic(), pic(), pic({ id: '' })]);
  assert.equal(new Set(list.map((p) => p.id)).size, list.length);
});

test('本の見た目：決めた色と字の大きさだけ。いつもの形なら、何も持たない', () => {
  assert.equal(normalizeBook({ color: 'orange', text: 'm' }), null); assert.equal(normalizeBook('x'), null); assert.equal(normalizeBook({ color: 'url(x)' }), null);
  assert.deepEqual(normalizeBook({ color: 'navy', text: 'z' }), { color: 'navy', text: 'm' });
  assert.deepEqual(bookOf({}), { color: 'orange', text: 'm' });
});

test('出版の印と感想：形をそろえ、数と長さをおさえる', () => {
  assert.equal(normalizePub(null), null); assert.equal(normalizePub({ id: '' }), null); assert.equal(normalizePub({ id: 'x', at: 5, evil: 1 }).evil, undefined);
  const v = normalizeVoices([{ id: 'a', name: 'さ', text: 'よ'.repeat(900), at: 5, ok: 'yes', x: 1 }, { id: '', text: 'x' }, null, { id: 'b', text: '   ' }]);
  assert.equal(v.length, 1); assert.equal(v[0].text.length, VOICE_MAX); assert.equal(v[0].ok, false); assert.equal(v[0].x, undefined);        // ok は、true のときだけ「出してよい」
  assert.equal(normalizeVoices(Array.from({ length: 999 }, (_, i) => ({ id: 'v' + i, text: 'x', at: i }))).length, VOICES_MAX);
});

test('本だなの決まり：分からないときは、先生がたしかめてから出す', () => {
  assert.equal(normalizeLibraryRule(null).say, 'check'); assert.equal(normalizeLibraryRule({ say: 'なに' }).say, 'check'); assert.equal(normalizeLibraryRule({ say: 'now' }).say, 'now');
  assert.equal(normalizeLibraryRule({ names: false }).names, false); assert.equal(normalizeLibraryRule({}).names, true);
});

test('作品としても、同じ形にそろう。絵だけの作品も、書いたものとして残す', () => {
  const d = normalizeDraft({ id: 'x', pics: [pic()], book: { color: 'red' }, pub: { id: 'p', at: 3 }, voices: [] });
  assert.equal(d.pics.length, 1); assert.equal(d.book.color, 'red'); assert.equal(d.pub.id, 'p'); assert.deepEqual(d.voices, []);
  assert.equal(hasWriting(d), true);
  const e = normalizeDraft({ id: 'x', pics: [], book: {}, pub: {}, voices: null });
  for (const k of ['pics', 'book', 'pub', 'voices']) assert.ok(!(k in e), k);
});
