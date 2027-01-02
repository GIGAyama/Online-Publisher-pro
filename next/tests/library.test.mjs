/* みんなの本だな（src/library.js）
 * ⚠️ いちばん大事な約束：友だちに見せないもの（赤ペン・先生のひとこと・組み立てメモ・端末の番号…）が、1 つも漏れない。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { normalizeDraft } from '../src/store.js';
import { isOut, outWorks, publish, unpublish, cardOf, toBook, tidyBook, tidyCard, addVoice, showVoice, dropVoice, waitingVoices, withOpenVoices, voicesOf, picIdsOf, SAY_EACH } from '../src/library.js';

const mark = (n) => String(n).padStart(64, '0');
const RULE = { say: 'check', names: true };
/** 持てるものを、ぜんぶ持った作品。見せてはいけないものには「ひみつ」と書いてある */
const full = (o) => normalizeDraft({
  id: 'ひみつの番号', clientId: 'ひみつの端末', peerId: 'ひみつの線', sourceId: 'ひみつのもと', title: 'うみ', class: 'ひみつ組', name: 'さくら', content: '海へ行った。', status: 'completed',
  note: 'ひみつのひとこと', stamp: 'star', correction: '{"baseText":"ひみつの文","items":[{"id":"a","start":0,"end":1,"comment":"ひみつの赤ペン","originalText":"海","status":"active"}]}',
  memo: { a: 'ひみつのメモ' }, checks: ['ひみつの印'], paper: { charsPerLine: 15, kinsokuMode: 'school' }, returnedText: 'ひみつの前の文', returnedAt: 5, teacherAt: 5, gotAt: 5,
  pics: [{ id: 'p1', pic: mark(1), page: 1, size: 'm', shape: 'star', words: 'なみ', w: 8, h: 6 }, { id: 'p2', pic: mark(2), page: 2, size: 'm', shape: 'star', words: 'すな', w: 8, h: 6 }], book: { color: 'sky', text: 'l' },
  pub: { id: 'book-1', at: 9 }, voices: [{ id: 'v1', name: 'はると', text: 'いいね', at: 1, ok: true, from: 'ひみつの友だちの端末' }, { id: 'v2', name: 'ゆい', text: 'ひみつのまだ見ていない感想', at: 2, ok: false, from: 'ひみつの端末2' }], ...o,
});

test('ほかの児童へ行くものに、見せないものが 1 つも入らない', () => {
  const d = full();
  for (const x of [cardOf(d, RULE, 'だれか'), toBook(d, RULE), voicesOf(d)]) assert.ok(!JSON.stringify(x).includes('ひみつ'), JSON.stringify(x));
  // 項目そのものも、決めたものだけ（作品に何かを足しても、だまって広まらない）
  assert.deepEqual(Object.keys(toBook(d, RULE)).sort(), ['at', 'content', 'id', 'look', 'name', 'pics', 'title', 'voices']);
  assert.deepEqual(Object.keys(cardOf(d, RULE, 'x')).sort(), ['id', 'look', 'mine', 'name', 'pics', 'title', 'voices']);
  assert.deepEqual(Object.keys(voicesOf(d)[0]).sort(), ['at', 'id', 'name', 'ok', 'text']);
  assert.equal(toBook(d, RULE).id, 'book-1');                   // 作品の番号ではなく、本の番号
});

test('「名前を出さない」なら、書いた人も、感想を書いた人も、名前が出ない', () => {
  const quiet = { say: 'check', names: false }, s = JSON.stringify([cardOf(full(), quiet, 'x'), toBook(full(), quiet)]);
  assert.ok(!/さくら|はると|ゆい/.test(s), s);
  assert.ok(!JSON.stringify(withOpenVoices(full(), false)).includes('はると'));
});

test('自分の本には印がつく。その印のために、端末の番号は送らない', () => {
  assert.equal(cardOf(full(), RULE, 'ひみつの端末').mine, true); assert.equal(cardOf(full(), RULE, 'ほか').mine, false); assert.equal(cardOf(full({ clientId: '' }), RULE, '').mine, false);
});

test('本だなに出るのは、先生が出したものだけ。直しているあいだは出ない', () => {
  assert.equal(isOut(full()), true); assert.equal(isOut(full({ status: 'submitted' })), true);
  for (const status of ['draft', 'rework', 'returned']) assert.equal(isOut(full({ status })), false, status);
  assert.equal(isOut(full({ pub: undefined })), false); assert.equal(isOut(null), false);
  const a = publish(full({ pub: undefined, id: 'a' }), 20), b = publish(full({ pub: undefined, id: 'b' }), 10);
  assert.deepEqual(outWorks([a, b]).map((d) => d.id), ['b', 'a']);
  assert.equal(publish(a, 99), a);                             // 2 回おしても、本の番号は変わらない（読んでいる子の画面が切れない）
  assert.ok(!('pub' in unpublish(a, 30))); assert.equal(unpublish(a, 30).teacherAt, 30);
});

test('感想：先生がたしかめるまで、だれにも見えない', () => {
  const d = full({ voices: undefined }), r = addVoice(d, { id: 'n1', text: ' すてき ', name: 'はると', from: 'c1' }, RULE, 50);
  assert.equal(r.how, 'wait'); assert.equal(r.d.voices[0].text, 'すてき'); assert.equal(r.d.voices[0].ok, false);
  assert.equal(toBook(r.d, RULE).voices.length, 0); assert.equal(cardOf(r.d, RULE, 'x').voices, 0); assert.deepEqual(withOpenVoices(r.d).voices, []);
  assert.equal(waitingVoices([r.d]).length, 1);
  const shown = showVoice(r.d, 'n1', 60);
  assert.equal(toBook(shown, RULE).voices.length, 1); assert.equal(waitingVoices([shown]).length, 0); assert.equal(shown.teacherAt, 60);
  assert.deepEqual(dropVoice(shown, 'n1', 70).voices, []);
});

test('感想：同じものがもう一度届いても、ふえない。「受けつけない」・からっぽ・書きすぎは、ことわる', () => {
  const d = full({ voices: undefined }), say = (x, id, o = {}, rule = RULE) => addVoice(x, { id, text: 'よい', name: 'は', from: 'c1', ...o }, rule, 1);
  const one = say(d, 'n1').d;
  assert.deepEqual(say(one, 'n1'), { how: 'wait', d: null }); assert.equal(say(d, 'n1', {}, { say: 'now', names: true }).how, 'shown');
  assert.equal(say(d, 'n2', {}, { say: 'off', names: true }).how, 'no'); assert.equal(say(d, 'n2', { text: '  ' }).how, 'no'); assert.equal(say(d, '', {}).how, 'no'); assert.equal(say(d, 7, {}).how, 'no');
  let x = d; for (let i = 0; i < SAY_EACH; i++) x = say(x, 'm' + i).d;
  assert.equal(say(x, 'over').how, 'no'); assert.equal(say(x, 'other', { from: 'c2' }).how, 'wait');
});

test('届いた本：こわれたもの・あやしいものを、そのまま使わない', () => {
  for (const bad of [null, 3, 'x', [], {}, { id: '' }]) { assert.equal(tidyBook(bad), null); assert.equal(tidyCard(bad), null); }
  const b = tidyBook({ id: 'x', title: 5, name: null, content: 'あ'.repeat(99999), look: { color: 'url(x)' }, pics: [{ pic: 'javascript:1' }], voices: 'x', onclick: 'x', correction: 'x' });
  assert.equal(b.title, ''); assert.equal(b.content.length, 60000); assert.deepEqual(b.pics, []); assert.equal(b.book, undefined); assert.deepEqual(b.voices, []); assert.ok(!('onclick' in b) && !('correction' in b));
  assert.equal(tidyCard({ id: 'x', mine: 'yes' }).mine, false);
  // 送る形 → 受けとる形で、見えるものが変わらない
  const t = tidyBook(JSON.parse(JSON.stringify(toBook(full(), RULE)))); assert.equal(t.content, '海へ行った。'); assert.equal(t.pics.length, 2); assert.deepEqual(t.book, { color: 'sky', text: 'l' }); assert.equal(t.voices.length, 1);
});

test('絵の印は、重なりをとって集める', () => { assert.deepEqual(picIdsOf(full(), full(), null, normalizeDraft({ id: 'z' })), [mark(1), mark(2)]); });
