/* 先生の端末と児童の端末で、作品が食いちがったときの合わせ方（src/sync.js）
 * ⚠️ ここがこわれると、書いた文や赤ペンが、だまって消える。いちばん大事な検査。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { normalizeDraft } from '../src/store.js';
import { marksOf, parseCorrectionData } from '../src/text.js';
import { publish, unpublish, addVoice, showVoice, dropVoice, isOut } from '../src/library.js';
import { admitWork, OWN_KEYS, fromTeacher, fromStudent, fromFile, editMarks, giveBack, lastSeenText, mergeLists, joinCopies, joinDesk, sameWork, claim, forStudent, withReturnTime, withTeacherTime, teacherTime } from '../src/sync.js';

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

test('児童から来た作品：つけ直した番号は信じない（ほかの子の作品を、置きかえられない）。先の時刻の赤ペンは、いまの時刻にする', () => {
  const raw = { id: 'mine', sourceId: 'x', clientId: 'evil', name: 'いたずら', content: 'のっとり', status: 'submitted', peerId: 'p', junk: 'あ'.repeat(999), teacherAt: 9e12, returnedAt: 9e12, updatedTimestamp: 9e12 }, d = admitWork({ ...raw, sourceId: 'friend' }, 5000);
  for (const k of ['sourceId', 'peerId', 'junk']) assert.ok(!(k in d), k);
  assert.equal(claim([work({ id: 'friend', clientId: 'ok', name: 'さくら' })], d).id, 'mine');
  assert.deepEqual([d.teacherAt, d.returnedAt, d.updatedTimestamp], [5000, 5000, 9e12]);       // 書いた時刻は、そのまま（時計のずれた端末でも、その子の作品どうしの順は正しい）
  // 先生が、そのあとで入れた赤ペンは、消されない
  const mine = at(pen(work({}), [item('t', 0, 1)]), 6000); assert.equal(items(fromStudent(mine, d)).length, 1);
});

test('前に使った端末に残っていた写しは、つないだだけでは、ほかの端末で書いた新しい文や、提出したものを、置きかえない', () => {
  const at = (o) => work({ status: 'draft', ...o }), old = at({ clientId: 'pc1', content: '前の写し', updatedTimestamp: 100 });
  // 家の端末で書きすすめたあとで、学校の端末をつないだ
  for (const status of ['draft', 'rework', 'submitted', 'completed']) { const mine = at({ clientId: 'pc2', content: '家で書いた文', updatedTimestamp: 500, status, pub: { id: 'b', at: 1 } }); assert.equal(fromStudent(mine, old), mine, status); }
  // 前の端末で、つづきを書きはじめた：書いている途中のものなら、あとで書いたほう。提出ずみのものは、もう一度「提出する」をおすまで、動かない
  const more = { ...old, content: '前の端末でつづきを書いた', updatedTimestamp: 900 };
  assert.equal(fromStudent(at({ clientId: 'pc2', updatedTimestamp: 500 }), more).content, more.content);
  for (const status of ['submitted', 'completed']) { const mine = at({ clientId: 'pc2', content: '家で書いた文', updatedTimestamp: 500, status }); assert.equal(fromStudent(mine, more), mine); assert.equal(fromStudent(mine, { ...more, status: 'submitted' }).content, more.content); }
  // 時計のおくれた端末からでも、「提出する」をおしたものは届く。同じ端末なら、いつものとおり
  assert.equal(fromStudent(at({ clientId: 'pc2', updatedTimestamp: 500, status: 'submitted' }), { ...old, status: 'submitted' }).content, '前の写し');
  assert.equal(fromStudent(at({ clientId: 'pc1', updatedTimestamp: 500 }), old).content, '前の写し');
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
  const first = fromStudent(null, work({ pub: PUB, voices: [voice('にせ')], dropped: ['x'], pubAt: 9, shelfAt: 9 })); for (const k of ['pub', 'voices', 'dropped', 'pubAt', 'shelfAt']) assert.ok(!(k in first), k);
  const kept = fromStudent({ ...mine, dropped: ['v9'], shelfAt: 5 }, work({ dropped: [], shelfAt: 999 })); assert.deepEqual(kept.dropped, ['v9']); assert.equal(kept.shelfAt, 5);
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
  const again = mergeLists(r.list, [kept]); assert.equal(again.renewed + again.added, 0); assert.equal(again.list[0], r.list[0]);       // 2 回読みこんでも、変わらない
});

/* 学校で控えをとる → 家で赤ペンを入れて、控えをとる → 学校で読みこむ。その間に、学校でも動いている */
const RULE = { say: 'check', names: true }, at = (d, teacherAt) => ({ ...d, teacherAt }), heard = (d, id, t) => addVoice(d, { id, text: 'よい', name: 'はると', from: 'c9' }, RULE, t).d, ids = (d) => (d.voices || []).map((v) => v.id);
test('家で入れた赤ペンは、そのあと学校で感想が来ていても、消えない。学校で来た感想も、本だなに出したことも、消えない', () => {
  const base = at(work({ status: 'completed', pub: { ...PUB, seen: 'x' }, voices: [voice('v0')] }), 1000), home = at(pen(base, [item('home', 4, 5)]), 2000);
  for (const t of [1500, 3000]) { const got = mergeLists([heard(base, 'v1', t)], [home]).list[0]; assert.deepEqual(items(got).map((x) => x.id), ['home'], String(t)); assert.deepEqual(ids(got).sort(), ['v0', 'v1'].sort(), String(t)); }
  // 控えをとったあとで、本だなに出した・はずした
  const plain = at(work({ status: 'completed' }), 1000), later1 = at(pen(plain, [item('home', 4, 5)]), 5000);
  const out = mergeLists([publish(plain, 3000)], [later1]).list[0]; assert.ok(isOut(out)); assert.equal(items(out).length, 1);
  assert.ok(!mergeLists([unpublish(publish(plain, 3000), 4000)], [at(publish(plain, 3000), 5000)]).list[0].pub);
  // 控えをとったあとで、先生が消した感想は、もどらない。出した感想は、出したまま
  const shown = showVoice(heard(base, 'v1', 1500), 'v1', 1600), r = mergeLists([dropVoice(shown, 'v0', 1700)], [home]).list[0]; assert.deepEqual(r.voices.map((v) => [v.id, v.ok]), [['v1', true]]);
  // 学校で入れた赤ペンのほうが新しければ、そちらが残る
  const school = at(pen(heard(base, 'v1', 1500), [item('school', 0, 2)]), 4000), s = mergeLists([school], [home]).list[0]; assert.deepEqual(items(s).map((x) => x.id), ['school']); assert.equal(s, mergeLists([school], [home]).list[0]);
});

test('先生が 2 つのタブで開いていて、べつべつに感想を消したり、受けとったりしても、どちらも残る', () => {
  const base = work({ status: 'completed', pub: { ...PUB, seen: 'x' }, voices: [voice('v0'), voice('v1')] }), a = heard(base, 'v2', 50), b = dropVoice(base, 'v0', 60);
  for (const r of [joinDesk(a, b), joinDesk(b, a)]) assert.deepEqual(ids(r).sort(), ['v1', 'v2']);
  assert.equal(joinDesk(a, a), a);
});

test('中身が同じか：児童が書いたものだけを、くらべられる', () => {
  const a = work({ pics: [{ id: 'p', pic: 'a'.repeat(64) }] }); assert.ok(sameWork(a, { ...a, note: 'ひとこと', status: 'completed', updatedTimestamp: 1 }, OWN_KEYS)); assert.ok(!sameWork(a, { ...a, note: 'ひとこと' }));
  for (const k of OWN_KEYS) assert.ok(!sameWork(a, { ...a, [k]: k === 'pics' ? undefined : 'かえた' }, OWN_KEYS), k);
  // 中の項目の順がちがうだけなら、同じ（べつのタブがしまったものは、順がちがう）
  const b = { ...a, memo: { a: '1', b: '2' }, pics: [{ id: 'p', page: 1, words: 'x' }, { id: 'q', page: 2, words: '' }] }, c = { ...b, memo: { b: '2', a: '1' }, pics: [{ words: 'x', page: 1, id: 'p' }, { page: 2, id: 'q', words: '' }] };
  assert.ok(sameWork(b, c)); assert.ok(!sameWork(b, { ...c, pics: [...c.pics].reverse() }));       // 絵のならびは、中身のうち
});

test('感想が来ただけのときも、児童の端末に届ける（赤ペンは、そのまま）', () => {
  const d = at(work({ status: 'completed', returnedAt: 90 }), 100), h = heard(d, 'v1', 300); assert.equal(teacherTime(h), 300); assert.equal(h.teacherAt, 100);
  const kid = fromTeacher(work({}), normalizeDraft(JSON.parse(JSON.stringify(forStudent(showVoice(h, 'v1', 400)))))); assert.equal(teacherTime(kid), 400); assert.deepEqual(ids(kid), ['v1']); assert.ok(!('dropped' in kid) && !('pubAt' in kid));
  // 児童の 2 つのタブ：あとで届いたほうの感想（先生が消したものが、もどらない）
  const old = { ...kid, voices: [voice('v1'), voice('v2')], shelfAt: 350 }; assert.deepEqual(ids(joinCopies(old, kid)), ['v1']); assert.deepEqual(ids(joinCopies(kid, old)), ['v1']);
});

test('出してある作品が書き直されたら、見えなくなる。先生が「完了」にしたら、また見える', () => {
  const out = publish(work({ status: 'completed' }), 10), back = giveBack(out, 'rework', []); assert.equal(isOut(back), false);
  const redo = fromStudent(back, work({ content: '直した文。', status: 'submitted', updatedTimestamp: 200, returnedAt: back.returnedAt })); assert.ok(redo.pub); assert.equal(isOut(redo), false);
  const done = giveBack(redo, 'completed', []); assert.equal(isOut(done), true); assert.equal(done.pub.id, out.pub.id);
  const same = fromStudent(back, work({ status: 'submitted', updatedTimestamp: 200, returnedAt: back.returnedAt })); assert.equal(isOut(same), true);        // 何も変えずに出し直したなら、先生が見たもの
  assert.ok(!giveBack(work({}), 'completed', []).pub);       // 出していない作品は、完了にしても、出ない
});
