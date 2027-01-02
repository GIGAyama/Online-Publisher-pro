/* 先生の端末と児童の端末で、作品が食いちがったときの合わせ方（src/sync.js）
 * ⚠️ ここがこわれると、書いた文や赤ペンが、だまって消える。いちばん大事な検査。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { normalizeDraft } from '../src/store.js';
import { marksOf, parseCorrectionData } from '../src/text.js';
import { fromTeacher, fromStudent, fromFile, editMarks, giveBack, lastSeenText, mergeLists, joinCopies, sameWork, claim, forStudent, withReturnTime, withTeacherTime, teacherTime } from '../src/sync.js';

const T = 'がっこうえ行きました。楽しかったです。';
const work = (o) => normalizeDraft({ id: 'w', title: '題', class: '3年1組', name: 'さくら', content: T, status: 'submitted', updatedTimestamp: 100, ...o });
const pen = (d, items) => editMarks(d, marksOf(d), (l) => [...l, ...items]);
const item = (id, start, end, comment = id) => ({ id, start, end, comment, originalText: T.slice(start, end), status: 'active' });
const items = (d) => parseCorrectionData(d.correction, d.content).items;

test('児童が直している最中に赤ペンが届いても、打ったばかりの文は消えない', () => {
  const back = giveBack(pen(work(), [item('a', 4, 5)]), 'rework', marksOf(pen(work(), [item('a', 4, 5)])));
  const mine = work({ status: 'rework', content: 'がっこうへ行きました。すごく楽しかったです。', title: '新しい題' });
  const got = fromTeacher(mine, back);
  assert.equal(got.content, mine.content); assert.equal(got.title, '新しい題'); assert.equal(got.status, 'rework');
  assert.deepEqual(marksOf(got).map((m) => got.content.slice(m.start, m.end)).length, 1);
});

test('先生が赤ペンを入れたあとに、児童の端末から古い写しが届いても、赤ペンは消えない', () => {
  const mine = pen(work({ note: 'よく書けました', stamp: 'star' }), [item('a', 4, 5)]);
  const got = fromStudent(mine, work({ content: T + '終わり。', correction: '' }));
  assert.equal(got.content, T + '終わり。'); assert.deepEqual(items(got).map((x) => x.id), ['a']); assert.equal(got.note, 'よく書けました'); assert.equal(got.stamp, 'star');
});

test('先生が消した「ひとこと」とスタンプは、児童の端末から古い写しが届いても、もどらない', () => {
  const mine = work({ note: '', stamp: '', teacherAt: 300 });
  const got = fromStudent(mine, work({ content: T + '終わり。', note: '前のひとこと', stamp: 'star', teacherAt: 200 }));
  assert.equal(got.content, T + '終わり。'); assert.equal(got.note, ''); assert.equal(got.stamp, '');
});

test('先生が別の端末で入れた赤ペンとひとことは、児童の写しから受けとれる', () => {
  const mine = { ...pen(work({ note: '古い' }), [item('a', 4, 5)]), teacherAt: 100 };
  const got = fromStudent(mine, { ...pen(work({ note: '新しい' }), [item('b', 0, 2)]), teacherAt: 200 });
  assert.deepEqual(items(got).map((x) => x.id), ['b']); assert.equal(got.note, '新しい');
});

test('もう見た返却がもう一度届いても、「提出ずみ」から「再提出」へもどらない', () => {
  const back = giveBack(work(), 'rework', []), first = fromTeacher(work(), back);
  assert.equal(first.status, 'rework');
  const again = { ...first, status: 'submitted' };
  assert.equal(fromTeacher(again, back).status, 'submitted');
  // 新しい返却なら、変わる
  assert.equal(fromTeacher(again, { ...back, status: 'completed', returnedAt: back.returnedAt + 1 }).status, 'completed');
});

test('前の版の先生の返却（時刻が無い）も、受けとれる', () => {
  assert.equal(fromTeacher(work(), work({ status: 'rework', returnedAt: undefined })).status, 'rework');
});

test('児童がまだ返却を見ていないあいだは、書きかけの写しで状態が動かない。提出なら動く', () => {
  const mine = giveBack(work(), 'rework', []);
  assert.equal(fromStudent(mine, work({ status: 'draft' })).status, 'rework');
  assert.equal(fromStudent(mine, work({ status: 'submitted' })).status, 'submitted');
});

test('「なおした」の印は、両方の端末に伝わる。先生がコメントを書きかえたら、もう一度見てもらう', () => {
  const mine = pen(work(), [item('a', 4, 5), item('b', 11, 14)]);
  const done = { ...mine, correction: JSON.stringify({ baseText: T, items: items(mine).map((x) => ({ ...x, status: 'resolved' })) }) };
  assert.deepEqual(items(fromStudent(mine, done)).map((x) => x.status), ['resolved', 'resolved']);
  const again = editMarks(mine, marksOf(mine), (l) => l.map((x) => (x.id === 'b' ? { ...x, comment: '書きかえた' } : x)));
  assert.deepEqual(items(fromTeacher(done, again)).map((x) => x.status), ['resolved', 'active']);
});

test('返したあとで児童が書きかえたら、前に返した文とくらべられる', () => {
  const back = giveBack(work(), 'rework', []);
  const redo = fromStudent(back, work({ content: 'がっこうへ行きました。', status: 'submitted', returnedAt: back.returnedAt }));
  assert.equal(lastSeenText(redo), T);
  // そこへ赤ペンを足しても、くらべるもとは、前に返した文のまま
  assert.equal(lastSeenText(pen(redo, [item('c', 0, 2)])), T);
  // もう一度返したら、くらべるもとは、返した文になる
  const p = pen(redo, [item('c', 0, 2)]);
  assert.equal(lastSeenText(giveBack(p, 'completed', marksOf(p))), 'がっこうへ行きました。');
  assert.equal(lastSeenText(work()), '');
});

test('控えを読みこむと、文も赤ペンも、それぞれ新しいほうが残る', () => {
  const a = work({ id: 'a', content: '手もと', updatedTimestamp: 200, note: '手もと', teacherAt: 210 }), b = work({ id: 'b', content: '手もと', updatedTimestamp: 200, teacherAt: 210 }), c = work({ id: 'c', content: '手もと', updatedTimestamp: 100, note: '手もと', teacherAt: 300 });
  const r = mergeLists([a, b, c], [work({ id: 'a', content: '控え', updatedTimestamp: 100, note: '控え', teacherAt: 150 }), work({ id: 'b', content: '控え', updatedTimestamp: 100, note: '控え', teacherAt: 400 }), work({ id: 'c', content: '控え', updatedTimestamp: 200, note: '控え', teacherAt: 150 }), work({ id: 'd' })]);
  assert.deepEqual(r.list.map((d) => [d.id, d.content, d.note]), [['a', '手もと', '手もと'], ['b', '手もと', '控え'], ['c', '控え', '手もと'], ['d', T, '']]);
  assert.equal(r.added, 1); assert.equal(r.renewed, 2); assert.equal(r.list[0], a);
});

test('家で書き直したファイルを持ってきたら、その文になる。学校で返された赤ペンは残る', () => {
  // 学校で提出（100）→ 家へ持ち帰って書き直す（150）→ その間に、学校の端末に返却（200）が届いていた
  const back = giveBack(pen(work({ updatedTimestamp: 100 }), [item('a', 4, 5)]), 'rework', marksOf(pen(work(), [item('a', 4, 5)])));
  const school = fromTeacher(work({ updatedTimestamp: 100 }), { ...back, returnedAt: 200, teacherAt: 200 });
  assert.equal(school.updatedTimestamp, 100);                      // 書いた時刻は、返されても動かない
  const home = work({ content: 'がっこうへ行きました。とても楽しかったです。', status: 'draft', updatedTimestamp: 150 }), got = joinCopies(school, home);
  assert.equal(got.content, home.content); assert.equal(got.status, 'rework'); assert.equal(got.returnedAt, 200); assert.equal(items(got).length, 1);
  // 先生からもらった赤ペンのファイル（文は前のまま）を開いても、書き直した文は消えない
  const more = joinCopies(got, { ...back, note: 'もう少し', returnedAt: 300, teacherAt: 300 });
  assert.equal(more.content, home.content); assert.equal(more.note, 'もう少し');
  assert.equal(joinCopies(more, home), more);                      // 新しいものが無ければ、そのまま
});

test('先生が前のファイルを開いても、あとから届いた提出は消えない', () => {
  const now = work({ content: '新しい文', updatedTimestamp: 200 });
  assert.equal(fromFile(now, work({ content: '前の文', updatedTimestamp: 100, status: 'draft' })), now);
  // 同じファイルを 2 回開いても、完了にした作品が「提出」にもどらない
  const done = giveBack(now, 'completed', []);
  assert.equal(fromFile(done, work({ content: '新しい文', updatedTimestamp: 200 })), done);
  // 新しいファイルは、提出として受けとる。書いている途中のものが先に届いていても、同じ
  assert.deepEqual([undefined, work({ status: 'draft', updatedTimestamp: 100 }), work({ status: 'draft', updatedTimestamp: 200 })].map((m) => { const r = fromFile(m, work({ content: '新しい文', updatedTimestamp: 200, status: 'draft' })); return [r.status, r.content]; }), Array(3).fill(['submitted', '新しい文']));
  // 返した作品のファイルは、書き直してあれば提出。先生が自分で書き出したものなら、返したまま
  assert.equal(fromFile(done, { ...done, content: '直した文', status: 'rework', returnedAt: 300, updatedTimestamp: 400 }).status, 'submitted');
  assert.equal(fromFile(undefined, { ...done, status: 'rework', returnedAt: 300, updatedTimestamp: 200 }).status, 'rework');
});

test('先生が同じファイルをクラスに配っても、ちがう子の作品が、たがいに消し合わない', () => {
  let list = [];
  const send = (x) => { const d = claim(list, work({ status: 'draft', ...x })), mine = list.find((y) => y.id === d.id), next = fromStudent(mine, d); list = mine ? list.map((y) => (y === mine ? next : y)) : [...list, next]; return next; };
  send({ clientId: 'c1', name: 'さくら', content: 'さくらの文' }); const b = send({ clientId: 'c2', name: 'はると', content: 'はるとの文' });
  send({ clientId: 'c1', name: 'さくら', content: 'さくらの文。つづき' }); send({ clientId: 'c2', name: 'はると', content: 'はるとの文。つづき' });
  assert.deepEqual(list.map((d) => [d.name, d.content]), [['さくら', 'さくらの文。つづき'], ['はると', 'はるとの文。つづき']]);
  assert.notEqual(b.id, 'w'); assert.equal(forStudent(b).id, 'w'); assert.equal('sourceId' in forStudent(b), false); assert.deepEqual(forStudent(list[0]), list[0]);
  // 同じ子が、べつの端末から出したときは、同じ作品
  send({ clientId: 'c9', name: 'さ くら', content: '家の端末から' }); assert.equal(list.length, 2); assert.equal(list[0].content, '家の端末から');
  // 名前をまだ書いていない 2 人も、まざらない
  list = []; send({ clientId: 'c1', name: '', content: 'あ' }); send({ clientId: 'c2', name: '', content: 'い' }); assert.equal(list.length, 2);
  // ファイルで出したもの（端末の番号が無いこともある）は、名前で見分ける
  list = [work({ name: 'さくら' })]; assert.equal(claim(list, work({ name: 'さくら' })).id, 'w'); assert.notEqual(claim(list, work({ name: 'はると' })).id, 'w');
});

test('前の版で返した作品にも、返した時刻がつく（無いと、つぎにつないだときに届かない）', () => {
  assert.equal(withReturnTime(work({ status: 'rework', updatedTimestamp: 100 })).returnedAt, 100); assert.equal(withReturnTime(work()).returnedAt, undefined);
  assert.equal(teacherTime(withTeacherTime(work({ correction: JSON.stringify({ baseText: T, items: [item('a', 4, 5)] }) }))), 100);
  assert.equal(teacherTime(withTeacherTime(work())), 0); assert.equal(teacherTime(withTeacherTime(work({ status: 'completed', returnedAt: 70 }))), 70);
});

test('書いた時刻だけがちがうものは、同じ作品とみなす（開き直しただけで、書き直したことにならないように）', () => {
  assert.equal(sameWork(work(), work({ updatedTimestamp: 999, updatedAt: 'きのう', clientId: 'x' })), true);
  for (const x of [{ content: 'ちがう' }, { title: 'ちがう' }, { memo: { a: 'は' } }, { status: 'draft' }, { checks: ['a'] }, { stamp: 'star' }]) assert.equal(sameWork(work(), work(x)), false);
});

/* ---- さし絵・本だな・感想（オンライン出版社 Pro で足したもの） ---- */
const voice = (id, o) => ({ id, name: 'はると', text: 'いいね', at: 1, ok: true, from: 'c9', ...o });
const PUB = { id: 'book-1', at: 5 }, PIC = (n) => ({ id: 'p' + n, pic: String(n).padStart(64, '0'), page: 1, size: 'm', shape: 'star', words: '', w: 8, h: 6 });

test('児童の端末から、本だなに出すことも、感想を足すことも、消すこともできない', () => {
  const mine = work({ pub: PUB, voices: [voice('v1', { ok: false })], pics: [PIC(1)] });
  for (const evil of [{ pub: { id: 'x', at: 1 } }, { pub: undefined, voices: [] }, { voices: [voice('v1'), voice('にせ')] }]) {
    const got = fromStudent(mine, work({ content: '新しい', ...evil })); assert.equal(got.content, '新しい'); assert.deepEqual(got.pub, PUB); assert.deepEqual(got.voices, mine.voices);
  }
  const first = fromStudent(null, work({ pub: PUB, voices: [voice('にせ')] })); assert.ok(!first.pub && !first.voices);
});

test('絵と本の見た目は、書いた児童のものが正しい', () => {
  const got = fromStudent(work({ pics: [PIC(1)], book: { color: 'red', text: 'm' } }), work({ pics: [PIC(2), PIC(3)], book: { color: 'sky', text: 'l' } })); assert.deepEqual(got.pics.map((p) => p.id), ['p2', 'p3']); assert.equal(got.book.color, 'sky');
  const back = fromTeacher(work({ pics: [PIC(5)], book: { color: 'navy', text: 'm' } }), giveBack(work({ pics: [PIC(1)] }), 'completed', [])); assert.deepEqual(back.pics.map((p) => p.id), ['p5']); assert.equal(back.book.color, 'navy');
});

test('児童が絵をぜんぶ外したら、先生の端末でも外れる', () => {
  const mine = work({ pics: [PIC(1)], book: { color: 'red', text: 'm' } }), got = normalizeDraft(fromStudent(mine, normalizeDraft(JSON.parse(JSON.stringify(work({}))))));
  assert.ok(!got.pics, '絵がのこっている'); assert.ok(!got.book, '色がのこっている');
});

test('児童が外した絵や、消したメモは、先生の返却が届いても、もどらない', () => {
  const back = giveBack(work({ pics: [PIC(1)], book: { color: 'red', text: 'm' }, memo: { a: '前のメモ', b: '', c: '' } }), 'rework', []), got = normalizeDraft(JSON.parse(JSON.stringify(fromTeacher(work({}), back))));
  assert.equal(got.status, 'rework'); for (const k of ['pics', 'book', 'memo']) assert.ok(!(k in got), k);
});

test('児童へ返すのは、先生が出した感想だけ。書いた端末の番号は、つけない', () => {
  const x = forStudent(work({ pub: PUB, voices: [voice('v1'), voice('v2', { ok: false, text: 'まだ' })] })), s = JSON.stringify(x);
  assert.deepEqual(x.voices.map((v) => v.id), ['v1']); assert.ok(!s.includes('c9') && !s.includes('まだ')); assert.ok(!JSON.stringify(forStudent(work({ voices: [voice('v1')] }), false)).includes('はると'));
});

test('先生が感想をぜんぶ消したら、児童の端末からも消える。先生が端末を替えて知らないだけなら、消えない', () => {
  const mine = work({ voices: [voice('v1')] }), wire = (d) => normalizeDraft(JSON.parse(JSON.stringify(forStudent(d))));
  assert.deepEqual(fromTeacher(mine, wire(work({ voices: [] }))).voices, []);
  assert.deepEqual(fromTeacher(mine, wire(work({}))).voices.map((v) => v.id), ['v1']);
});

test('児童が書き出したファイルを読みこんでも、先生の端末の感想と、出版の印は、そのまま', () => {
  const mine = work({ pub: PUB, voices: [voice('v1'), voice('v2', { ok: false })], teacherAt: 200 });
  for (const at of [50, 100, 300]) { const got = fromFile(mine, work({ updatedTimestamp: at, pub: undefined, voices: [voice('v1', { from: undefined })], teacherAt: 999, note: 'x' })); assert.deepEqual(got.pub, PUB, String(at)); assert.deepEqual(got.voices, mine.voices, String(at)); }
});

test('先生の控えをもどすと、出版の印も感想ももどる', () => {
  const kept = work({ pub: PUB, voices: [voice('v1')], teacherAt: 500 }), r = mergeLists([work({ teacherAt: 10 })], [kept]); assert.deepEqual(r.list[0].pub, PUB); assert.equal(r.list[0].voices.length, 1); assert.equal(r.renewed, 1);
  assert.deepEqual(mergeLists([], [kept]).list[0].pub, PUB);
});
