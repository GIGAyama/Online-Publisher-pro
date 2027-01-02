/* 原稿用紙の組み方と、赤ペンの位置合わせ（src/text.js） */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dice } from './setup.mjs';
import { parseGenkoPaper, cellOf, placeOf, marksOf, sentencesOf, splitChars, countChars, upright, sheetsOf, correctionAt, marksAt, diffTexts, endOf, parseCorrectionData, cleanComment } from '../src/text.js';
import { normalizeDraft } from '../src/store.js';
import { WORDS_MAX } from '../src/shape.js';

const set = (charsPerLine, kinsokuMode) => ({ charsPerLine, kinsokuMode });
const show = (line) => line.map((x) => (x.c || '□') + (x.tail || '')).join('');
const SETS = [15, 20].flatMap((n) => ['school', 'oidashi', 'burasagari'].map((m) => set(n, m)));

test('題名は 3 マス目から、名前は下に 1 マスあけて、本文はその次の行から', () => {
  const { lines, head } = parseGenkoPaper('大根ほり', '3年1組', 'さくら', '　日曜日に、行きました。', set(20, 'school'));
  assert.equal(show(lines[0]), '□□大根ほり' + '□'.repeat(14));
  assert.equal(show(lines[1]), '□'.repeat(11) + '3年1組 さくら□');
  assert.equal(head, 2);
  assert.equal(show(lines[2]).slice(0, 12), '　日曜日に、行きました。');
});

test('教科書の決まり：行のはじめに来る「。」「、」「」」は、前の行の最後のマスに入れる', () => {
  const s = set(20, 'school'), a = 'あ'.repeat(20);
  assert.equal(show(parseGenkoPaper('', '', '', a + '。い', s).lines[1]), 'あ'.repeat(20) + '。');
  assert.equal(show(parseGenkoPaper('', '', '', a + '。」い', s).lines[1]), 'あ'.repeat(20) + '。」');
  // 小さい「っ」や「ー」は、行のはじめに来てもよい
  assert.equal(parseGenkoPaper('', '', '', a + 'った', s).lines[2][0].c, 'っ');
  // 「「」は、行のおわりに置かない
  assert.equal(parseGenkoPaper('', '', '', 'あ'.repeat(19) + '「い」', s).lines[2][0].c, '「');
});

test('どんな文でも、字がぬけない・ふえない・順番が変わらない（600 とおり）', () => {
  const r = dice(7), PARTS = ['あ', 'い', '日', '行', 'っ', 'ゃ', 'ー', '、', '。', '「', '」', '。」', '！', '？', '…', '𠮟', '👨‍👩‍👧', 'が', '1', 'A', '　', '\n', '（', '）', '・'];
  for (let k = 0; k < 600; k++) {
    const text = Array.from({ length: 1 + Math.floor(r() * 90) }, () => PARTS[Math.floor(r() * PARTS.length)]).join(''), s = SETS[k % SETS.length];
    const { lines, head, paras } = parseGenkoPaper('題', '1組', '名', text, s), layout = { lines, head, paras };
    const cells = lines.slice(head).flat().filter((x) => x.idx !== null);
    assert.equal(cells.map((x) => x.c + (x.tail || '')).join(''), text.replace(/\n/g, ''), JSON.stringify([text, s]));
    for (const x of cells) assert.equal(text.slice(x.idx, x.idx + x.c.length), x.c, JSON.stringify([text, s]));
    for (const l of lines) assert.equal(l.length, s.charsPerLine, JSON.stringify([text, s]));
    // 字のあるマスをおせば、その字のところが選ばれる。逆に、本文の位置からもマスが分かる
    lines.forEach((l, i) => l.forEach((x, row) => {
      if (i < head || x.idx === null) return;
      assert.equal(placeOf(layout, i, row, text.length), x.idx);
      for (let at = x.idx; at < endOf(x); at++) assert.deepEqual(cellOf(layout, at, s.charsPerLine), { line: i, row });
    }));
    for (let at = 0; at <= text.length; at++) { const c = cellOf(layout, at, s.charsPerLine); assert.ok(c.row >= 0 && c.row < s.charsPerLine && c.line >= head, JSON.stringify([text, s, at])); }
  }
});

test('絵文字や、2 つの番号でできた漢字も、1 マスに 1 つ', () => {
  assert.deepEqual(splitChars('𠮟る👨‍👩‍👧'), ['𠮟', 'る', '👨‍👩‍👧']);
  assert.equal(countChars('　𠮟る。\n 👨‍👩‍👧'), 4);
  assert.equal(upright('3年A組'), '３年Ａ組');
});

test('字数は、空いたマスと改行を数えない。まい数と行数', () => {
  assert.equal(countChars('　今日は、\n　はれ。'), 7);
  assert.deepEqual(sheetsOf(43, 20), { sheets: 2, rows: 3 });
});

test('文の切れ目：会話の「。」」までを 1 つにし、空白だけの行は入れない', () => {
  const t = '　「行こう。」と言った。\n\n　はい！それから';
  assert.deepEqual(sentencesOf(t).map((x) => t.slice(x.start, x.end)), ['「行こう。」', 'と言った。', 'はい！', 'それから']);
  assert.deepEqual(sentencesOf(''), []);
});

const mark = (id, text, word, more = {}) => ({ id, start: text.indexOf(word), end: text.indexOf(word) + word.length, comment: id, originalText: word, status: 'active', ...more });
test('児童が書き足しても消しても、赤ペンは同じ言葉についていく', () => {
  const base = '日曜日に、がっこうえ行きました。とても楽しかったです。';
  const correction = JSON.stringify({ baseText: base, items: [mark('b', base, '楽しかった'), mark('a', base, 'え')] });
  const at = (content) => marksOf({ content, correction }).map((m) => [m.id, m.no, content.slice(m.start, m.end)]);
  assert.deepEqual(at(base), [['a', 1, 'え'], ['b', 2, '楽しかった']]);
  assert.deepEqual(at('きのうの' + base), [['a', 1, 'え'], ['b', 2, '楽しかった']]);
  assert.deepEqual(at('がっこうえ行きました。とても楽しかったです。'), [['a', 1, 'え'], ['b', 2, '楽しかった']]);
  // その言葉ごと消したら、はばの無い印になる（ほかの字には、つかない）
  assert.deepEqual(at('日曜日に、がっこうえ行きました。')[1], ['b', 2, '']);
});

test('こわれた赤ペンのデータでも、落ちない', () => {
  for (const correction of ['', null, undefined, '{', '[]', '{"items":3}', 'null', '"\\"[]\\""', '{"items":[{"id":"x"}]}', '{"items":[null,null]}', '{"baseText":5,"items":[3,"x",{"id":"y","start":"0","end":null}]}']) assert.ok(marksOf({ content: 'あ', correction }).every((m) => m && m.no > 0), String(correction));
});

test('赤ペンの形をした、字でないもの・長すぎるもの・多すぎるものが来ても、字と数だけになる', () => {
  const evil = { toString: 1, valueOf: 1 }, good = { id: 'a', start: 0, end: 1, comment: 'よい', originalText: 'あ', status: 'resolved', kind: 'good' };
  const list = parseCorrectionData({ baseText: evil, items: [{ id: evil, start: evil, end: '9', comment: evil, originalText: evil, status: evil, kind: evil, x: 1 }, { id: 'b', start: -5, end: 1.5, comment: 'あ'.repeat(9999) }, { id: 'c', start: 5, end: 2 }, good] }, 'あいう');
  assert.equal(list.baseText, 'あいう'); assert.deepEqual(list.items[0], { id: 'm0', start: 0, end: 0, comment: '', originalText: '', status: 'active' }); assert.equal(list.items[1].comment.length, WORDS_MAX);      // 先生が書けるところまでは、切れない
  assert.deepEqual([list.items[2].start, list.items[2].end], [5, 5]); assert.deepEqual(list.items[3], good);
  assert.equal(parseCorrectionData({ items: Array(5000).fill(good) }, '').items.length, 500);
  for (const correction of [{ baseText: 'あいう', items: [{ comment: evil }] }, [evil]]) { const d = normalizeDraft({ content: 'あいう', correction }); assert.equal(typeof d.correction, 'string'); for (const m of marksOf(d)) assert.equal(`${m.id}${cleanComment(m.comment)}`, 'm0'); }
});

test('赤ペンが重なるところは、いちばんせまいものを選ぶ。すんだものは、児童には出さない', () => {
  const list = [{ id: 'wide', start: 0, end: 10 }, { id: 'one', start: 3, end: 4, status: 'resolved' }], at = { c: 'あ', idx: 3 };
  assert.equal(correctionAt(list, at, true).id, 'one');
  assert.equal(correctionAt(list, at, false).id, 'wide');
  assert.deepEqual(marksAt(list, at, true).map((m) => m.id), ['one', 'wide']);
  assert.equal(correctionAt(list, { c: '', idx: null }, true), null);
});

test('同じところに 2 つの赤ペンがあるときは、開いているほうを見せる', () => {
  const list = [{ id: 'a', start: 2, end: 5 }, { id: 'b', start: 2, end: 5 }, { id: 'wide', start: 0, end: 9 }], at = { c: 'あ', idx: 3 };
  assert.equal(correctionAt(list, at, true, null).id, 'a');
  assert.equal(correctionAt(list, at, true, 'b').id, 'b');
  assert.equal(correctionAt(list, at, true, 'wide').id, 'a');
});

test('1 マスに「。」と「」」が入っていても、どちらの字への赤ペンも見える', () => {
  const t = '「行こう。」と言った。', cells = parseGenkoPaper('', '', '', t, set(20, 'school')).lines[1], pair = cells.find((x) => x.c === '。」');
  for (const w of ['。', '」']) assert.equal(correctionAt([mark(w, t, w)], pair, true).id, w);
  assert.equal(correctionAt([mark('と', t, 'と')], pair, true), null);
  // 言葉ごと消されて、はばの無くなった赤ペンは、どのマスにも出さない
  assert.equal(correctionAt([{ id: 'x', start: pair.idx + 1, end: pair.idx + 1 }], pair, true), null);
  // マスの外に出した「。」への赤ペンは、いちばん下のマスで見える
  const u = 'あ'.repeat(20) + '。い', last = parseGenkoPaper('', '', '', u, set(20, 'burasagari')).lines[1][19];
  assert.deepEqual([last.c, last.tail, last.out], ['あ', '。', true]);
  assert.equal(correctionAt([mark('。', u, '。')], last, true).id, '。');
});

test('赤ペンのついた文のうしろに書き足しても、赤ペンは広がらない', () => {
  const base = '海へ行きました。とても楽しかったです。', correction = JSON.stringify({ baseText: base, items: [mark('all', base, 'とても楽しかったです。'), mark('w', base, '海')] });
  const words = (content) => marksOf({ content, correction }).map((m) => content.slice(m.start, m.end));
  assert.deepEqual(words(base + 'また行きたいです。'), ['海', 'とても楽しかったです。']);
  assert.deepEqual(words(base.replace('海へ', '海のうえへ')), ['海', 'とても楽しかったです。']);
  // 言葉そのものを書きかえたときは、書きかえた言葉につく
  assert.deepEqual(words(base.replace('海', '山')), ['山', 'とても楽しかったです。']);
});

test('長い名前も、消えない。1 行に入らなければ、2 行に分ける', () => {
  const top = (klass, name, n) => { const { lines, head } = parseGenkoPaper('題', klass, name, '本文', set(n, 'school')); return lines.slice(1, head).map((l) => show(l)); };
  assert.deepEqual(top('1ねん1くみ', 'ささき りゅうのすけ', 15), ['□'.repeat(8) + '1ねん1くみ□', '□'.repeat(4) + 'ささき りゅうのすけ□']);
  assert.deepEqual(top('3年1組', '日本 一', 15), ['□'.repeat(5) + '3年1組 日本 一□']);
  for (const n of [15, 20]) for (const name of ['あ'.repeat(13), 'い'.repeat(19), 'う'.repeat(41)]) assert.equal(top('6年1組', name, n).join('').replace(/□/g, '').replace(/ /g, ''), '6年1組' + name);
});

test('マスの外に出す字は、2 つまで', () => {
  const { lines } = parseGenkoPaper('', '', '', 'わ'.repeat(20) + 'ー'.repeat(30), set(20, 'burasagari'));
  assert.equal(lines[1][19].tail, 'ーー');
  assert.equal(lines[2][0].c, 'ー');
});

test('くらべるときに、絵文字や「𠮟」を半分に切らない', () => {
  for (const [a, b] of [['楽しい😀です', '楽しい😁です'], ['𠮟る', '𠮷る'], ['👨‍👩‍👧と行く', '👨‍👩‍👦と行く'], ['あ', '😀あ'], ['', '😀'], ['同じ', '同じ']]) {
    const d = diffTexts(a, b);
    assert.equal(d.filter((x) => x[0] !== 1).map((x) => x[1]).join(''), a);
    assert.equal(d.filter((x) => x[0] !== -1).map((x) => x[1]).join(''), b);
    for (const [, t] of d) assert.ok(t.isWellFormed ? t.isWellFormed() : !/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(t), JSON.stringify([a, b, d]));
  }
});
