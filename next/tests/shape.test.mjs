/* さし絵・本の見た目・感想の形（src/shape.js）。ファイルや、よその端末から来たものは、ここを通ってから使う */
import test from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { normalizePics, normalizeBook, bookOf, normalizePub, normalizeVoices, normalizeDropped, normalizeLibraryRule, capText, isPicId, PIC_MAX, VOICE_MAX, VOICES_MAX, TEXT_MAX, WORDS_MAX, LINES_MAX } from '../src/shape.js';
import { normalizeDraft, admitDraft, hasWriting } from '../src/store.js';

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

test('長すぎる文は、入るところまで。改行だけが何万も来ても、行の数をおさえる', () => {
  assert.equal(capText('あ\nい\n'), 'あ\nい\n'); assert.equal(capText(5), ''); assert.equal(capText('あ'.repeat(99999)).length, TEXT_MAX);
  const s = capText('あ\n'.repeat(5000)); assert.equal(s.split('\n').length, LINES_MAX + 1); assert.equal(s.replace(/\n/g, ''), 'あ'.repeat(5000));       // 字は消さない
});

test('よその端末やファイルから来た作品：決めた項目だけを、決めた長さまで', () => {
  const big = 'あ'.repeat(900000), d = admitDraft({ id: 'x', title: big, class: big, name: big, content: big, note: big, correction: big, returnedText: big, memo: { a: big, b: big, c: big }, checks: Array(999).fill(big), clientId: big, fileFrom: big, sourceId: big, updatedAt: { toString: 1 }, junk: big, peerId: 'p', sample: 'yes', pics: Array.from({ length: 99 }, () => pic()), voices: [{ id: 'v', text: big, name: big, from: big, also: big }], dropped: Array(9999).fill(0).map((_, i) => 'd' + i), updatedTimestamp: 5, teacherAt: Infinity, returnedAt: 9e15, gotAt: -1, pubAt: '3' });
  assert.ok(JSON.stringify(d).length < 400000, String(JSON.stringify(d).length)); for (const k of ['junk', 'peerId', 'sample']) assert.ok(!(k in d), k);
  assert.equal(d.updatedTimestamp, 5); for (const k of ['teacherAt', 'returnedAt', 'gotAt', 'pubAt']) assert.ok(!(k in d), k);       // 日づけにできない時刻は、無いものとする
  assert.equal(typeof d.updatedAt, 'string'); assert.equal(d.dropped.length, VOICES_MAX); for (const k of ['clientId', 'fileFrom', 'sourceId']) assert.equal(d[k].length, 200, k);
  for (const raw of [null, 3, 'x', [], undefined]) assert.equal(admitDraft(raw).status, 'draft'); for (const k of ['clientId', 'fileFrom', 'sourceId']) assert.ok(!(k in admitDraft({ [k]: { toString: 1 } })), k);
  // この端末にあるもの（normalizeDraft）では、知らない項目も消さない（新しい版が足したものを、古い版のタブが消してしまわないように）
  assert.equal(normalizeDraft({ id: 'x', later: 1 }).later, 1);
  const own = { id: 'x', title: '題', class: '3-1', name: 'な', content: '文', status: 'rework', note: 'ひとこと', stamp: 'star', correction: '{"baseText":"文","items":[]}', updatedAt: '2026/1/1', updatedTimestamp: 5, clientId: 'c', fileFrom: 'f', sourceId: 's', sample: true }; for (const k of Object.keys(own)) assert.deepEqual(admitDraft(own)[k], own[k], k);
  assert.equal(admitDraft({ note: 'あ'.repeat(2000) }).note.length, 2000); assert.equal(WORDS_MAX, 2000);       // 先生のひとことは、書けるところまで、そのまま届く
  assert.ok(!('elsewhere' in admitDraft({ ...own, elsewhere: 'rework' }))); assert.ok(!('handed' in admitDraft({ ...own, handed: 7 }))); assert.equal(normalizeDraft({ elsewhere: 'rework' }).elsewhere, 'rework'); assert.ok(!('elsewhere' in normalizeDraft({ elsewhere: true })));       // その端末だけの印は、ほかの端末へうつらない
});

test('消した感想の番号：形と数をおさえる', () => { assert.deepEqual(normalizeDropped('x'), []); assert.deepEqual(normalizeDropped(['a', 'a', '', 3, null, 'b']), ['a', 'b']); assert.deepEqual(normalizeDraft({ id: 'x', dropped: [] }).dropped, undefined); });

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
