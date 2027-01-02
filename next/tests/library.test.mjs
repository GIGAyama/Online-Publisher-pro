/* みんなの本だな（src/library.js）
 * ⚠️ いちばん大事な約束：友だちに見せないもの（赤ペン・先生のひとこと・組み立てメモ・端末の番号…）が、1 つも漏れない。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { normalizeDraft } from '../src/store.js';
import { VOICES_MAX } from '../src/shape.js';
import { isOut, shelfState, lookKey, outWorks, publish, unpublish, setPub, cardOf, toBook, tidyBook, tidyCard, addVoice, writerOf, showVoice, dropVoice, undropVoice, waitingVoices, withOpenVoices, voicesOf, bothShelves, picIdsOf, SAY_EACH } from '../src/library.js';

const mark = (n) => String(n).padStart(64, '0');
const RULE = { say: 'check', names: true };
/** 先生が、いまの中身を見て出したことにする */
const seen = (d) => (d.pub ? { ...d, pub: { ...d.pub, seen: lookKey(d) } } : d);
/** 持てるものを、ぜんぶ持った作品。見せてはいけないものには「ひみつ」と書いてある */
const full = (o) => seen(normalizeDraft({
  id: 'ひみつの番号', clientId: 'ひみつの端末', peerId: 'ひみつの線', sourceId: 'ひみつのもと', title: 'うみ', class: 'ひみつ組', name: 'さくら', content: '海へ行った。', status: 'completed',
  note: 'ひみつのひとこと', stamp: 'star', correction: '{"baseText":"ひみつの文","items":[{"id":"a","start":0,"end":1,"comment":"ひみつの赤ペン","originalText":"海","status":"active"}]}',
  memo: { a: 'ひみつのメモ' }, checks: ['ひみつの印'], paper: { charsPerLine: 15, kinsokuMode: 'school' }, returnedText: 'ひみつの前の文', returnedAt: 5, teacherAt: 5, gotAt: 5,
  pics: [{ id: 'p1', pic: mark(1), page: 1, size: 'm', shape: 'star', words: 'なみ', w: 8, h: 6 }, { id: 'p2', pic: mark(2), page: 2, size: 'm', shape: 'star', words: 'すな', w: 8, h: 6 }], book: { color: 'sky', text: 'l' },
  pub: { id: 'book-1', at: 9 }, voices: [{ id: 'v1', name: 'はると', text: 'いいね', at: 1, ok: true, from: 'ひみつの友だちの端末' }, { id: 'v2', name: 'ゆい', text: 'ひみつのまだ見ていない感想', at: 2, ok: false, from: 'ひみつの端末2', also: 'ひみつの名前' }], dropped: ['ひみつの番号2'], ...o,
}));

test('ほかの児童へ行くものに、見せないものが 1 つも入らない', () => {
  const d = full();
  for (const x of [cardOf(d, RULE, true), toBook(d, RULE), voicesOf(d)]) assert.ok(!JSON.stringify(x).includes('ひみつ'), JSON.stringify(x));
  // 項目そのものも、決めたものだけ（作品に何かを足しても、だまって広まらない）
  assert.deepEqual(Object.keys(toBook(d, RULE)).sort(), ['at', 'content', 'id', 'look', 'name', 'pics', 'title', 'voices']);
  assert.deepEqual(Object.keys(cardOf(d, RULE)).sort(), ['id', 'look', 'mine', 'name', 'pics', 'title', 'voices']);
  assert.deepEqual(Object.keys(voicesOf(d)[0]).sort(), ['at', 'id', 'name', 'ok', 'text']);
  assert.equal(toBook(d, RULE).id, 'book-1');                   // 作品の番号ではなく、本の番号
});

test('「名前を出さない」なら、書いた人も、感想を書いた人も、名前が出ない', () => {
  const quiet = { say: 'check', names: false }, s = JSON.stringify([cardOf(full(), quiet), toBook(full(), quiet)]);
  assert.ok(!/さくら|はると|ゆい/.test(s), s);
  assert.ok(!JSON.stringify(withOpenVoices(full(), false)).includes('はると'));
});

test('自分の本には印がつく。分からないときは、つけない。その印のために、端末の番号は送らない', () => {
  assert.equal(cardOf(full(), RULE, true).mine, true); assert.equal(cardOf(full(), RULE, false).mine, false); assert.equal(cardOf(full(), RULE).mine, false);
});

test('本だなのものを変えたら、先生が前にさわったどの時刻よりも、かならず後になる（端末の時計が直ったあとでも、つないだときに届く）', () => {
  const ways = { publish: (d, t) => publish({ ...d, pub: undefined }, t), again: (d, t) => publish({ ...d, content: '直した文' }, t), unpublish, setPub: (d, t) => setPub(d, undefined, t), addVoice: (d, t) => addVoice(d, { id: 'n', text: 'よい', name: 'はると', from: 'c9' }, RULE, t).d, showVoice: (d, t) => showVoice(d, 'v2', t), dropVoice: (d, t) => dropVoice(d, 'v1', t), undropVoice: (d, t) => undropVoice(d, { id: 'v9', name: 'は', text: 'よい', at: 3, ok: true }, t) };
  for (const [name, change] of Object.entries(ways)) {
    for (const k of ['shelfAt', 'teacherAt', 'returnedAt']) { const x = change(full({ shelfAt: 5, teacherAt: 5, returnedAt: 5, [k]: 5000 }), 100); assert.equal(x.shelfAt, 5001, `${name} ${k}`); if (/ub/.test(name) || name === 'again') assert.equal(x.pubAt, 5001, `${name} ${k}`); }
    assert.equal(change(full({ shelfAt: 5 }), 100).shelfAt, 100, name);
  }
  assert.equal(addVoice(full(), { id: 'n', text: 'よい', name: 'はると', from: 'c9' }, RULE, 3).d.voices.find((v) => v.id === 'n').at, 3);      // 感想を書いた時刻は、そのまま
});

test('本だなに出るのは、先生が出したものだけ。直しているあいだは出ない', () => {
  assert.equal(isOut(full()), true); assert.equal(isOut(full({ status: 'submitted' })), true);
  for (const status of ['draft', 'rework', 'returned']) assert.equal(isOut(full({ status })), false, status);
  assert.equal(isOut(full({ pub: undefined })), false); assert.equal(isOut(null), false);
  const a = publish(full({ pub: undefined, id: 'a' }), 20), b = publish(full({ pub: undefined, id: 'b' }), 10);
  assert.deepEqual(outWorks([a, b]).map((d) => d.id), ['b', 'a']);
  assert.equal(publish(a, 99), a);                             // 2 回おしても、本の番号は変わらない（読んでいる子の画面が切れない）
  assert.ok(!('pub' in unpublish(a, 30))); assert.equal(unpublish(a, 30).shelfAt, 30);
});

test('出したあとで中身が変わったら、先生が見るまで、友だちには見えない（書き直して出しただけでは、見えない）', () => {
  const d = full({ status: 'submitted' }); assert.equal(shelfState(d), 'out');
  for (const x of [{ content: '海へ行った。〇〇のばか。' }, { title: 'べつの題' }, { name: 'はると' }, { pics: undefined }, { pics: [{ ...d.pics[0], words: 'べつ' }] }]) assert.equal(shelfState({ ...d, ...x }), 'again', JSON.stringify(x));
  for (const x of [{ note: '新しいひとこと' }, { memo: { a: 'x' } }, { book: { color: 'red', text: 'm' } }, { updatedTimestamp: 999 }]) assert.equal(shelfState({ ...d, ...x }), 'out', JSON.stringify(x));        // 友だちに見えないものや、色が変わっただけなら、そのまま
  assert.equal(shelfState({ ...d, content: 'とちゅう', status: 'draft' }), 'redo'); assert.equal(shelfState(full({ pub: undefined })), ''); assert.equal(shelfState({ ...d, pub: { id: 'x', at: 1 } }), 'again');
  const again = publish({ ...d, content: '直した文。' }, 77); assert.equal(shelfState(again), 'out'); assert.equal(again.pub.id, d.pub.id); assert.equal(again.pub.at, d.pub.at); assert.equal(again.pubAt, 77);
});

test('感想：先生がたしかめるまで、だれにも見えない', () => {
  const d = full({ voices: undefined }), r = addVoice(d, { id: 'n1', text: ' すてき ', name: 'はると', from: 'c1' }, RULE, 50);
  assert.equal(r.how, 'wait'); assert.equal(r.d.voices[0].text, 'すてき'); assert.equal(r.d.voices[0].ok, false);
  assert.equal(toBook(r.d, RULE).voices.length, 0); assert.equal(cardOf(r.d, RULE).voices, 0); assert.deepEqual(withOpenVoices(r.d).voices, []);
  assert.equal(waitingVoices([r.d]).length, 1);
  const shown = showVoice(r.d, 'n1', 60);
  assert.equal(toBook(shown, RULE).voices.length, 1); assert.equal(waitingVoices([shown]).length, 0); assert.equal(shown.shelfAt, 60); assert.equal(shown.teacherAt, d.teacherAt);        // 赤ペンの時刻は、動かさない
  const gone = dropVoice(shown, 'n1', 70); assert.deepEqual(gone.voices, []);
  // 消したあとで、同じものがもう一度届いても、もどらない。「もどす」を押せば、もどる
  assert.deepEqual(addVoice(gone, { id: 'n1', text: 'すてき', name: 'はると', from: 'c1' }, RULE, 80), { how: 'gone', d: null });
  const back = undropVoice(gone, shown.voices[0], 90); assert.deepEqual(back.voices, shown.voices); assert.deepEqual(back.dropped, full().dropped); assert.ok(!JSON.stringify(withOpenVoices(full())).includes('ひみつの番号2'));
});

test('感想：1 人がたくさん書いても、ほかの人の感想は消えない。端末の番号が長くても、10 こまで', () => {
  const now = { say: 'now', names: true }; let d = full({ voices: undefined });
  for (let i = 0; i < 20; i++) d = addVoice(d, { id: 'ok' + i, text: 'すてき', name: 'は', from: 'c' + i }, now, i + 1).d;
  let n = 0; for (let i = 0; i < 400; i++) { const r = addVoice(d, { id: 'x' + i, text: 'あ', name: 'い', from: 'y'.repeat(99) }, now, 100 + i); if (r.d) { d = r.d; n++; } }
  assert.equal(n, SAY_EACH); assert.equal(d.voices.filter((v) => v.id.startsWith('ok')).length, 20);
  for (let i = 0; i < 400; i++) { const r = addVoice(d, { id: 'z' + i, text: 'あ', name: 'う', from: 'z' + i }, now, 900 + i); if (r.d) d = r.d; else assert.equal(r.how, 'no'); }
  assert.equal(d.voices.length, VOICES_MAX); assert.equal(d.voices[0].id, 'ok0');
  assert.equal(addVoice(full({ voices: undefined }), { id: 'x'.repeat(61), text: 'あ', name: 'い', from: 'c' }, now).how, 'no');
});

test('感想を書いた人の名前：その端末から届いた作品の名前。ちがう名前で提出していたら、先生が分かるようにして、先に見てもらう', () => {
  const w = (o) => normalizeDraft({ id: o.id || 'w', clientId: 'c1', name: 'さくら', status: 'submitted', updatedTimestamp: 10, ...o }), now = { say: 'now', names: true };
  assert.deepEqual(writerOf([w({})], 'c1', 'はると'), { name: 'さくら', also: '' }); assert.deepEqual(writerOf([w({ clientId: 'c2' })], 'c1', 'はると'), { name: 'はると', also: '' });
  assert.deepEqual(writerOf([w({}), w({ id: 'b', name: 'は ると', status: 'draft', updatedTimestamp: 20 })], 'c1', ''), { name: 'は ると', also: 'さくら' });       // 書きかけの名前を、友だちの名前にかえて書いたとき
  assert.deepEqual(writerOf([w({}), w({ id: 'b', name: 'さ くら', status: 'draft', updatedTimestamp: 20 })], 'c1', '').also, '');
  const r = addVoice(full({ voices: undefined }), { id: 'n', text: 'よい', name: 'はると', also: 'さくら', from: 'c1' }, now); assert.equal(r.how, 'wait'); assert.equal(r.d.voices[0].also, 'さくら'); assert.ok(!('also' in voicesOf(showVoice(r.d, 'n'))[0]));
});

test('本だなのものを合わせる：感想は、どちらの端末に来たものも残す。消したものは、もどらない', () => {
  const v = (id, o) => ({ id, name: 'は', text: 'よい', at: Number(id.slice(1)), ok: false, ...o }), a = full({ voices: [v('v1'), v('v3')], dropped: ['v2'], shelfAt: 30 }), b = full({ voices: [v('v1', { ok: true }), v('v2')], dropped: undefined, shelfAt: 20 }), r = bothShelves(a, b);
  assert.deepEqual(r.voices.map((x) => [x.id, x.ok]), [['v1', true], ['v3', false]]); assert.deepEqual(r.dropped, ['v2']); assert.equal(bothShelves(a, a), null); assert.equal(bothShelves(a, { ...b, voices: [v('v3')] }), null);
  // 出版の印は、あとで出し入れしたほう
  const out = publish(full({ pub: undefined }), 50), off = unpublish(out, 60); assert.equal(bothShelves(off, out), null); assert.equal(bothShelves(out, off).pub, undefined); assert.equal(bothShelves(full({ pub: undefined }), out).pub.at, 50);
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
  assert.equal(b.title, ''); assert.equal(b.content.length, 60000); assert.ok(tidyBook({ id: 'x', content: '\n'.repeat(50000) }).content.length < 3000); assert.deepEqual(b.pics, []); assert.equal(b.book, undefined); assert.deepEqual(b.voices, []); assert.ok(!('onclick' in b) && !('correction' in b));
  assert.equal(tidyCard({ id: 'x', mine: 'yes' }).mine, false);
  // 送る形 → 受けとる形で、見えるものが変わらない
  const t = tidyBook(JSON.parse(JSON.stringify(toBook(full(), RULE)))); assert.equal(t.content, '海へ行った。'); assert.equal(t.pics.length, 2); assert.deepEqual(t.book, { color: 'sky', text: 'l' }); assert.equal(t.voices.length, 1);
});

test('絵の印は、重なりをとって集める', () => { assert.deepEqual(picIdsOf(full(), full(), null, normalizeDraft({ id: 'z' })), [mark(1), mark(2)]); });
