/* 先生の端末と児童の端末で、作品が食いちがったときの合わせ方（src/sync.js）
 * ⚠️ ここがこわれると、書いた文や赤ペンが、だまって消える。いちばん大事な検査。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { normalizeDraft, stampTime } from '../src/store.js';
import { marksOf, parseCorrectionData } from '../src/text.js';
import { publish, unpublish, addVoice, showVoice, dropVoice, isOut } from '../src/library.js';
import { admitWork, admitLive, OWN_KEYS, fromTeacher, fromStudent, devicesOf, owing, lacks, holding, worksOf, timesOf, forTeacher, justLooking, isMyWork, acceptReturn, doneApart, metStatus, handMark, admitFile, openCopy, seenBy, twinOf, keepOld, handNo, fromFile, editMarks, giveBack, lastSeenText, mergeLists, joinCopies, joinDesk, sameWork, claim, forStudent, withReturnTime, withTeacherTime, teacherTime, penTime, touchTime } from '../src/sync.js';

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
  // ファイルを開いただけで、まだ何も書いていない端末。書いた端末は、前のまま（つぎの返却が、そちらへ行ってしまわないように）
  for (const status of ['draft', 'rework']) { const mine = at({ clientId: 'pc2', updatedTimestamp: 500, status }); assert.equal(fromStudent(mine, { ...mine, clientId: 'pc1', fileFrom: 'pc2' }), mine); assert.notEqual(fromStudent(mine, { ...mine }), mine); }
  // 開いただけの端末のほうが、先に届いていたときは、あとからつないだ、もとの端末のものにする（ほかの端末のものには、しない。古い写しにも、しない）
  { const first = at({ clientId: 'pc1', fileFrom: 'pc2', updatedTimestamp: 500 }), own = at({ clientId: 'pc2', updatedTimestamp: 500 }); assert.equal(fromStudent(first, own).clientId, 'pc2'); assert.equal(fromStudent(first, own).fileFrom, undefined); assert.equal(fromStudent(first, { ...own, clientId: 'pc3' }), first); assert.equal(fromStudent(first, { ...own, updatedTimestamp: 499 }), first);
    // 提出ずみ・完了のものでも。変わるのは、書いた端末の番号だけ
    for (const status of ['submitted', 'completed', 'rework']) { const d = fromStudent({ ...first, status, returnedAt: status === 'submitted' ? undefined : 700 }, own); assert.deepEqual([d.clientId, d.fileFrom, d.status, d.content], ['pc2', undefined, status, T]); } }
  // 前の端末で、つづきを書きはじめた：書いている途中のものなら、あとで書いたほう。提出ずみのものは、もう一度「提出する」をおすまで、動かない
  const more = { ...old, content: '前の端末でつづきを書いた', updatedTimestamp: 900 };
  assert.equal(fromStudent(at({ clientId: 'pc2', updatedTimestamp: 500 }), more).content, more.content);
  for (const status of ['submitted', 'completed']) { const mine = at({ clientId: 'pc2', content: '家で書いた文', updatedTimestamp: 500, status, returnedAt: status === 'completed' ? 600 : undefined }); assert.equal(fromStudent(mine, more), mine); assert.equal(fromStudent(mine, { ...more, status: 'submitted' }).content, more.content); }
  // 時計のおくれた端末からでも、「提出する」をおしたものは届く。同じ端末なら、いつものとおり
  assert.equal(fromStudent(at({ clientId: 'pc2', updatedTimestamp: 500, status: 'submitted' }), { ...old, status: 'submitted' }).content, '前の写し');
  const back = fromStudent(at({ clientId: 'pc1', updatedTimestamp: 500, status: 'submitted' }), old); assert.equal(back.content, '前の写し'); assert.equal(back.status, 'draft');
  // 端末の番号の無い作品（前の版のもの・ファイルから入れたもの）では、これまでどおり
  assert.equal(fromStudent(at({ updatedTimestamp: 500, status: 'submitted' }), old).content, '前の写し');
});

test('提出したあとで端末をかえた児童にも、赤ペンと返却が届く。ほかの子の端末へは、送らない', () => {
  // g … つながっている端末。has … その端末にある作品。児童の端末が知らせるもの（holding）を、先生の端末で受けとった形（worksOf）
  const g = (key, ...has) => ({ key, works: worksOf(JSON.parse(JSON.stringify(holding(has, key)))) }), d = work({ clientId: 'pc1' }), copy = (o) => work({ clientId: 'pc2', fileFrom: 'pc1', ...o });
  const to = (x, ...guests) => devicesOf(x, [x], guests, key => !guests.some(y => y.key === key));
  assert.deepEqual(to(d), ['pc1']);                                       // つながっていなくても、書いた端末はいつも（つながったときに届く）
  assert.deepEqual(to(d, g('pc2', copy())), ['pc1', 'pc2']); assert.deepEqual(to(d, g('pc2', copy({ name: 'さ くら', content: '書きはじめた' }))), ['pc1', 'pc2']);
  assert.deepEqual(to(d, g('pc2', d)), ['pc1', 'pc2']);                   // 前の版で開いたファイルで、まだ書いていない（書いた端末の番号が、そのまま残っている）
  assert.deepEqual(to(copy(), g('pc1', d)), ['pc2', 'pc1']);              // 家で書いて、ファイルで先生に渡した。学校の端末は、前の文のまま
  assert.deepEqual(to(copy({ id: 'w@pc2', sourceId: 'w' }), g('pc1', d)), ['pc2', 'pc1']);      // 番号をつけ直した作品は、児童の端末での番号で見分ける
  // 書いた端末がつながっているあいだは、そこだけ（ファイルをもらった友だちの端末へは、行かない）。そういう端末が 2 台以上あるときも
  assert.deepEqual(to(d, g('pc2', copy()), g('pc1', d)), ['pc1']); assert.deepEqual(to(d, g('pc2', copy()), g('pc3', copy({ clientId: 'pc3' }))), ['pc1']);
  // 切れたばかりで、つなぎ直しているところかもしれないあいだも、書いた端末だけ（ほかの端末がいるかどうかは、聞かない）
  const asked = []; assert.deepEqual(devicesOf(d, [d], [g('pc2', copy())], (key) => { asked.push(key); return false; }), ['pc1']); assert.deepEqual(asked, ['pc1']);
  // もとの端末（そこで書いた作品として、同じ名前で持っている）だけは、いつでも。ほかにも候補の端末がいても。友だちの端末で開いただけのものが、先に届いていることがあるため
  assert.deepEqual(to(copy(), g('pc2', copy()), g('pc1', d)), ['pc2', 'pc1']); assert.deepEqual(to(copy(), g('pc1', d), g('pc3', copy({ clientId: 'pc3', fileFrom: 'pc2' }))), ['pc2', 'pc1']);
  for (const x of [work({ clientId: 'pc1', fileFrom: 'pc2' }), work({ clientId: 'pc1', name: 'はると' }), work({ clientId: 'pc1', deletedAt: 5 })]) assert.deepEqual(to(copy(), g('pc2', copy()), g('pc1', x)), ['pc2']);      // たがいのファイルを開いた・名前がちがう・ごみ箱に入れた
  assert.deepEqual(to(copy(), g('pc2', copy()), g('pc1', d, work({ id: 'a', name: 'はると', clientId: 'pc1' }))), ['pc2']); assert.deepEqual(to(copy({ name: '' }), g('pc2', copy({ name: '' })), g('pc1', work({ clientId: 'pc1', name: '' }))), ['pc2']);      // 何人かで使っている端末・名前が無い
  // クラスに配ったファイルで、2 人とも名前を直していない。番号も名前も同じでも、たがいの端末のファイルを開いたものではない
  const hand = (key) => work({ name: 'れい', clientId: key, fileFrom: 'sensei' }); assert.deepEqual(to(hand('pc1'), g('pc2', hand('pc2'))), ['pc1']);
  // 名前がちがう・名前が無い・べつの作品しか無い・ごみ箱に入れた・もとの端末が分からない・何も知らせてこない（前の版の児童）端末へは、送らない
  for (const x of [{ name: 'はると' }, { name: ' ' }, { id: 'x' }, { deletedAt: 5 }, { fileFrom: undefined }, { fileFrom: 'pc9' }]) assert.deepEqual(to(d, g('pc2', copy(x))), ['pc1'], JSON.stringify(x));
  assert.deepEqual(to(d, { key: 'pc2' }), ['pc1']); assert.deepEqual(to({ ...d, name: '' }, g('pc2', copy())), ['pc1']);
  for (const clientId of [undefined, '']) assert.deepEqual(to({ ...d, clientId, fileFrom: 'pc2' }, g('pc2', copy({ fileFrom: '' }))), []);      // だれが書いたか分からない
  assert.deepEqual(devicesOf(d, [d, copy({ id: 'w@pc2', sourceId: 'w' })], [g('pc2', copy())], () => true), ['pc1']);      // その端末のぶんが、一覧にべつにある（claim）
  const none = [...'w\n'].reduce((n, c) => (Math.imul(n, 31) + c.codePointAt(0)) | 0, 0); assert.deepEqual(to({ ...d, name: '' }, { key: 'pc2', works: worksOf({ w: [none, 'pc1'] }) }), ['pc1']);      // 名前の無いもの同士は、同じ名前とみない
  // こわれたものを知らせてきても、落ちない。受けとるのは 3000 作品まで
  for (const x of ['abc', 5, [1], null, { w: null }, { w: 'さくら' }, { w: [] }, { w: [{}, {}] }, { w: [NaN, 'pc1'] }]) assert.deepEqual(to(d, { key: 'pc2', works: worksOf(x) }), ['pc1'], JSON.stringify(x));
  assert.equal(worksOf(Object.fromEntries(Array.from({ length: 4000 }, (_, i) => ['w' + i, [1, 'pc1']]))).size, 3000);
});

test('児童の端末が知らせるのは、その子の作品だけ。名前そのものは、送らない', () => {
  const mine = (id, name, o) => work({ id, name, clientId: 'pc2', ...o }), friend = work({ clientId: 'pc1' }), ids = (...list) => Object.entries(holding(list, 'pc2')).filter(([, [no]]) => no !== null).map(([id]) => id).sort();
  assert.deepEqual(ids(friend), ['w']); assert.deepEqual(ids(friend, mine('a', 'さくら')), ['a', 'w']);
  // この端末で書いた作品が、みんなべつの名前なら、友だちの作品を開いただけ。書きこんでしまっていても
  assert.deepEqual(ids(friend, mine('a', 'はると')), ['a']); assert.deepEqual(ids({ ...friend, clientId: 'pc2', fileFrom: 'pc1' }, mine('a', 'はると'), mine('b', 'はると')), []);
  // ほかの名前の作品が 1 つでもあれば、だれの端末か分からない（何人かで使っている端末・友だちの作品を見ながら「新しく書く」や「コピーして新しく書く」をして、友だちの名前の作品ができた端末）
  assert.deepEqual(ids(friend, mine('a', 'さくら'), mine('b', 'はると')), []); assert.deepEqual(ids(friend, mine('a', 'はると'), mine('b', 'はると'), mine('c', 'さくら'), mine('d', 'さくら'), mine('e', 'さくら')), []); assert.deepEqual(ids(friend, mine('a', 'さ くら'), mine('b', '')), ['w']);
  assert.deepEqual(ids(friend, mine('a', 'はると', { clientId: undefined })), ['a']); assert.deepEqual(ids(friend, mine('a', 'はると', { deletedAt: 5 })), []);      // 前の版で書いたもの・ごみ箱のものも、手がかりにする
  // 名前をまだ書いていない作品も、ほかの子が書いたものかもしれない。何も書いていない紙は、数えない（名前だけ書いた紙は、数える）
  const blank = { title: '', content: '' }; assert.deepEqual(ids(friend, mine('a', '')), []); assert.deepEqual(ids({ ...friend, clientId: 'pc2', fileFrom: 'pc1' }, mine('a', ' ')), []); assert.deepEqual(ids(friend, mine('a', '', blank)), ['w']); assert.deepEqual(ids(friend, mine('a', 'はると', blank)), ['a']);
  const sent = JSON.stringify(holding([friend, mine('a', 'さくら', { fileFrom: 'pc3', teacherAt: 7 }), mine('b', 'さくら')], 'pc2')), [w, a, b] = Object.values(JSON.parse(sent)); assert.ok(!sent.includes('さくら')); assert.deepEqual([w[1], a[1], b[1]], ['pc1', 'pc3', '']); assert.deepEqual([w[2], a[2]], [0, 7]); assert.notEqual(w[0], a[0]);      // 同じ名前でも、作品ごとにちがう数
  // だれのものか分からない作品は、赤ペンと返却を、いつのぶんまで持っているかだけ。この端末で書いたものに、家で赤ペンを入れた控えを、感想より後で読みこんでも、届くように
  const shared = [{ ...friend, teacherAt: 4 }, mine('a', 'はると', { teacherAt: 5, returnedAt: 6, fileFrom: 'pc3', shelfAt: 99 }), mine('b', 'さくら')], all = holding(shared, 'pc2'); assert.deepEqual(all, { w: [null, '', 4], a: [null, '', 6], b: [null, '', 0] });
  const a5 = giveBack({ ...shared[1], returnedAt: 6 }, 'rework', []), g = { key: 'pc2', works: worksOf(all), times: timesOf({ a: 99 }) }, late = { ...a5, returnedAt: 50, teacherAt: 50 }; assert.equal(lacks(late, 99, g.works.get('a')), true); assert.deepEqual(owing([late], [g], () => false).map(([key, x, back]) => [key, x.id, back]), [['pc2', 'a', true]]);
  assert.deepEqual(devicesOf(work({ clientId: 'pc1' }), [], [g], () => true), ['pc1']);      // ほかの端末の作品は、やっぱり送らない
});

test('返却が届いても、児童の端末にある文も絵も、けっして変わらない。ほかの子の作品は、受けとらない', () => {
  const here = work({ clientId: 'pc1', content: '学校で書いた文', memo: { a: 'メモ', b: '', c: '' }, pics: [PIC(1)], book: { color: 'red', text: 'm' }, status: 'draft', updatedTimestamp: 100 }), home = work({ clientId: 'home', title: '家の題', content: '家で書いた文', pics: [PIC(2)], updatedTimestamp: 900 });
  const back = giveBack(pen(home, [item('a', 0, 1)]), 'rework', [item('a', 0, 1)]), got = fromTeacher(here, back);
  for (const k of [...OWN_KEYS, 'clientId', 'updatedTimestamp']) assert.deepEqual(got[k], here[k], k); assert.deepEqual([got.status, items(got).length, lastSeenText(got)], ['rework', 1, home.content]);
  const ok = (x, y, ...more) => isMyWork([...(x ? [x] : []), ...more], x, y, 'pc1'), other = (name) => work({ id: 'a', name, clientId: 'pc1' });
  assert.ok(ok(here, back)); assert.ok(ok({ ...here, name: 'さ くら' }, back)); assert.ok(ok(here, back, other('さくら'))); assert.ok(!ok(here, back, other('はると'), other('さくら')));
  for (const more of [[], [other('はると')]]) { assert.ok(ok(undefined, { ...back, clientId: 'pc1' }, ...more)); assert.ok(ok({ ...here, name: '山田 さくら' }, { ...back, clientId: 'pc1' }, ...more)); assert.ok(ok(here, { ...back, clientId: undefined, name: '' }, ...more)); }      // この端末で書いたものなら、名前を直したあとでも、消したあとでも
  assert.ok(!ok({ ...here, name: 'はると' }, back)); assert.ok(!ok(undefined, back));
  for (const name of ['はると', '']) assert.ok(!ok(here, back, other(name)));      // つないだあとで、その子の作品ができた（開いていたのは、友だちの作品だった）
  // もとの端末（fileFrom）は、その端末のもの。返却や、べつの端末からの提出にあるものと、まざらない
  assert.equal(fromTeacher(here, { ...back, fileFrom: 'pc1' }).fileFrom, undefined); assert.equal(fromStudent(work({ clientId: 'pc3', fileFrom: 'pc9' }), work({ clientId: 'pc1' })).fileFrom, undefined); assert.equal(fromStudent(here, { ...home, fileFrom: 'pc1' }).fileFrom, 'pc1');
});

test('友だちの作品を開いて、書きかえて出しても、先生の言葉は、その友だちには届かない', () => {
  const mine = (id, name) => work({ id, name, clientId: 'pc2' }), opened = work({ clientId: 'pc2', fileFrom: 'pc1', content: '書きかえた文' });
  for (const list of [[opened], [opened, mine('a', 'さくら')]]) assert.equal(forTeacher(list, opened, 'pc2'), opened);      // 端末をかえた、その子のもの
  for (const name of ['はると', '']) { const { fileFrom, ...rest } = forTeacher([opened, mine('a', name)], opened, 'pc2'); assert.equal(fileFrom, undefined); assert.deepEqual(rest, (({ fileFrom, ...x }) => x)(opened)); }
  const plain = mine('a', 'はると'); assert.equal(forTeacher([opened, plain], plain, 'pc2'), plain);
  // 友だちの作品を開いただけなら、書いている途中のものとしては送らない。書きかえたもの・自分のもの・端末をかえた子のもの・名前の無いものは、送る
  const just = work({ clientId: 'pc1', fileFrom: 'pc1' }), look = (d, ...more) => justLooking([d, ...more], d, 'pc2');
  for (const name of ['はると', '']) assert.equal(look(just, mine('a', name)), true);
  for (const [d, ...more] of [[opened, plain], [plain, just], [just], [just, mine('a', 'さくら')], [{ ...just, name: '' }, plain], [{ ...just, clientId: '' }, plain]]) assert.equal(look(d, ...more), false, `${d.name}|${d.clientId}|${more.length}`);
  // 先生に届いたあと：はると の端末がいなくなっても、さくら の端末へは行かない
  const sakura = work({ clientId: 'pc1' }), guest = { key: 'pc1', works: worksOf(holding([sakura], 'pc1')) }, got = (list) => admitWork(JSON.parse(JSON.stringify(forTeacher(list, opened, 'pc2'))));
  assert.deepEqual(devicesOf(got([opened, mine('a', 'はると')]), [], [guest], () => true), ['pc2']); assert.deepEqual(devicesOf(got([opened]), [], [guest], () => true), ['pc2', 'pc1']);
});

test('返したのに、まだ届いていない端末には、あとから、1 回だけ届ける', () => {
  const d = giveBack(work({ clientId: 'pc1' }), 'rework', []), copy = work({ clientId: 'pc2', fileFrom: 'pc1' }), guest = (key, ...list) => ({ key, works: worksOf(holding(list, key)), times: timesOf(Object.fromEntries(list.map(x => [x.id, teacherTime(x)]))) }), pc2 = guest('pc2', copy);
  const ids = (list, guests, away = () => true) => owing(list, guests, away).map(([key, x, back]) => { assert.equal(back, true); return [key, x.id]; });
  assert.deepEqual(ids([d], [pc2]), [['pc2', 'w']]); assert.deepEqual(ids([d], [pc2], () => false), []); assert.deepEqual(ids([d], []), []);
  assert.deepEqual(ids([{ ...d, id: 'w@pc1', sourceId: 'w' }], [pc2]), [['pc2', 'w@pc1']]);      // 番号をつけ直した作品
  for (const x of [work({ clientId: 'pc1' }), editMarks(work({ clientId: 'pc1' }), [], l => l), { ...d, status: 'submitted' }]) assert.deepEqual(ids([x], [pc2]), [], x.status);      // まだ返していない（ひとことは、書いている途中かもしれない）・また提出された
  // 返したあとで、いま使っている端末がつづきを書きはじめて、書いた端末になった。書いた端末がもう持っている・何も知らせてこない（前の版の児童）なら、送らない
  const moved = { ...d, clientId: 'pc2', fileFrom: 'pc1' }; assert.deepEqual(ids([moved], [pc2], () => false), [['pc2', 'w']]); for (const g of [{ key: 'pc2' }, { key: 'pc2', works: pc2.works }]) assert.deepEqual(ids([moved], [g]), []); assert.deepEqual(ids([moved], [guest('pc2', moved)]), []);
  assert.deepEqual(ids([{ ...moved, name: '' }], [guest('pc2', { ...moved, name: '', returnedAt: 0, teacherAt: 0 })]), [['pc2', 'w']]); assert.deepEqual(ids([moved], [guest('pc2')], () => false), [['pc2', 'w']]); assert.deepEqual(ids([moved], [{ ...guest('pc2'), times: timesOf({ w: moved.returnedAt }) }], () => false), []);      // 名前の無い作品。その端末に無い作品（ごみ箱からも消した）は、消した時刻とくらべる
  for (const x of [d, { ...d, id: 'w@pc1', sourceId: 'w' }]) assert.deepEqual(ids([x], [guest('pc2', acceptReturn(copy, d, 'pc2'))]), []);      // もう持っている
  // 本だなのもの（出版の印・感想）も。送ったあとは、もう送らない。ひとことを書いている途中のもの（まだ返していない）は、送らない
  const shelf = (x) => owing([x], [pc2], () => true).map(([key, , back]) => [key, back]), out = publish(work({ clientId: 'pc1' })); assert.deepEqual(shelf(out), [['pc2', false]]); assert.deepEqual(shelf({ ...out, shelfAt: undefined, teacherAt: Date.now() }), []); assert.deepEqual(shelf({ ...d, shelfAt: 1, status: 'submitted' }), [['pc2', false]]);
  pc2.times.set('w', out.shelfAt); assert.deepEqual(shelf(out), []); assert.deepEqual(shelf(heard(out, 'v1')), [['pc2', false]]); assert.deepEqual([...timesOf({ a: 5, b: 'x', c: null })], [['a', 5], ['b', 0], ['c', 0]]);
  pc2.works.get('w').at = teacherTime(d); assert.deepEqual(ids([d], [pc2]), []); assert.deepEqual(ids([editMarks(d, [], l => l)], [pc2]), []); assert.deepEqual(ids([giveBack(d, 'completed', [])], [pc2]), [['pc2', 'w']]);      // 送ったあと。また赤ペンを入れているところ。また返した
});

test('先生が見たのが、べつの端末でつくったものなら、「完了」でも、この端末の、まだ出していないものは、書けるまま', () => {
  const home = work({ clientId: 'home', content: '家で書いた文', updatedTimestamp: 900 }), here = (o) => work({ clientId: 'pc1', content: '学校で書いた文', status: 'draft', ...o });
  const got = (mine, back) => { const d = acceptReturn(mine, back, 'pc1'); if (mine) for (const k of OWN_KEYS) assert.deepEqual(d[k], mine[k], k); return [d.status, d.elsewhere]; };
  for (const status of ['draft', 'rework']) assert.deepEqual(got(here({ status }), giveBack(home, 'completed', [])), ['rework', 'completed'], status);
  // この端末のぶんも出してあって、そのあとで、べつの端末のつづきを出したのなら、「完了」。前の文を、もう一度出せるようにはしない。返されただけなら、直せる
  const sent = (at, status) => got(here({ status: 'submitted', updatedTimestamp: at }), giveBack(home, status, [])); assert.deepEqual([sent(100, 'completed'), sent(100, 'rework')], [['completed', 'completed'], ['rework', 'rework']]);
  assert.deepEqual(sent(950, 'completed'), ['rework', 'completed']);      // この端末で、あとから出したものを、先生の端末が知らない（前の控えにもどした）
  assert.deepEqual(got(here(), giveBack(home, 'rework', [])), ['rework', 'rework']); assert.deepEqual(got(here(), giveBack({ ...home, content: '' }, 'completed', [])), ['rework', 'completed']);
  assert.deepEqual(got(here(), editMarks(home, [], l => l)), ['draft', 'submitted']);            // まだ返していない。赤ペンだけ
  assert.deepEqual(got(here({ status: 'completed', returnedAt: 5 }), giveBack(home, 'completed', [])), ['completed', 'completed']);      // この端末の文も、もう見てもらっている
  // 先生が見たのが、この端末の文のときは、「完了」。この端末で、あとから出したもの（ここには残っていない）なら、それを、えらべるように知らせる
  assert.deepEqual(got(here({ content: home.content }), giveBack(home, 'completed', [])), ['completed', undefined]);
  for (const clientId of ['pc1', undefined]) assert.deepEqual(got(here({ status: 'submitted' }), giveBack({ ...home, clientId }, 'completed', [])), ['completed', 'before'], String(clientId));
  assert.deepEqual(got(undefined, giveBack({ ...home, clientId: 'pc1' }, 'completed', [])), ['completed', undefined]);
  // 文が同じでも、絵・題名・本の見た目がちがえば、まだ見てもらっていない。メモと学年・組は、くらべない
  const drawn = (...n) => ({ content: home.content, pics: n.map(PIC) }); assert.deepEqual(got(here(drawn(1)), giveBack({ ...home, ...drawn(1, 2) }, 'completed', [])), ['rework', 'completed']); assert.deepEqual(got(here(drawn(1)), giveBack({ ...home, ...drawn() }, 'completed', [])), ['rework', 'completed']);
  for (const o of [{ title: '新しい題' }, { book: { color: 'red', text: 'm' } }]) assert.deepEqual(got(here({ ...drawn(1), ...o }), giveBack({ ...home, ...drawn(1) }, 'completed', [])), ['rework', 'completed']);
  assert.deepEqual(got(here({ ...drawn(1), memo: { a: 'メモ', b: '', c: '' }, class: '4年1組' }), giveBack({ ...home, ...drawn(1) }, 'completed', [])), ['completed', undefined]);
  // もう受けとった返却が、もう一度届いても、状態は動かない
  const back = giveBack(home, 'completed', []); assert.deepEqual(got({ ...acceptReturn(here(), back, 'pc1'), status: 'submitted' }, back), ['submitted', 'completed']);
  // 2 つのタブで開いていても、知らせは消えない
  const tab = { ...here(), elsewhere: undefined }, one = joinCopies(tab, acceptReturn(here(), back, 'pc1')); assert.deepEqual([one.status, one.elsewhere, one.content], ['rework', 'completed', tab.content]);
});

test('先生が返したファイルを開いたときも、この端末の文のほうが新しければ、文はそのままで、「完了」で閉じない', () => {
  const home = work({ clientId: 'home', content: '家で書いた文', updatedTimestamp: 300 }), here = work({ clientId: 'pc1', content: '学校で書いた文', status: 'draft', updatedTimestamp: 900 }), back = { ...giveBack(home, 'completed', []), gotAt: 7 };
  const a = openCopy({ ...here, gotAt: 3 }, back, 'pc1'); assert.deepEqual([a.status, a.elsewhere, a.content, a.gotAt], ['rework', 'completed', here.content, 7]); assert.equal(openCopy(here, home, 'pc1'), here);
  // この端末のぶんは、もう出してあるなら、「提出」のまま（前の文への返却。「完了」でも「再提出」でも）。返ってきたのが、この文なら、そのとおりになる
  for (const status of ['completed', 'rework']) for (const clientId of ['home', 'pc1']) { const sent = { ...here, status: 'submitted' }, d = openCopy(sent, giveBack({ ...home, clientId }, status, []), 'pc1'); assert.deepEqual([d.status, d.content, d.returnedAt > 0], ['submitted', here.content, true], status + clientId); assert.equal(openCopy(sent, giveBack({ ...here, clientId }, status, []), 'pc1').status, status); }
  const b = openCopy({ ...here, updatedTimestamp: 100 }, back, 'pc1'); assert.deepEqual([b.status, b.elsewhere, b.content], ['completed', undefined, home.content]);      // ファイルのほうが新しい。先生が見た文そのもの
  const c = openCopy({ ...here, content: home.content }, back, 'pc1'); assert.deepEqual([c.status, c.elsewhere, c.content], ['completed', undefined, home.content]);
});

test('この端末の作品が「完了」になっていても、べつの端末で書いた、新しいつづきのファイルを開いたら、つづきを書ける', () => {
  const done = giveBack(work({ clientId: 'pc1', updatedTimestamp: 100 }), 'completed', []), next = (o) => work({ clientId: 'home', content: '家で書いたつづき', status: 'draft', updatedTimestamp: 300, ...o }), is = (d) => [d.status, d.elsewhere, d.content];
  for (const status of ['draft', 'rework']) { const d = openCopy(done, next({ status }), 'pc1'); assert.deepEqual(is(d), ['rework', 'before', '家で書いたつづき']); assert.equal(d.returnedAt, done.returnedAt); assert.equal(openCopy({ ...done, elsewhere: 'completed' }, next({ status }), 'pc1').elsewhere, 'completed'); }
  assert.deepEqual(is(openCopy(done, next({ content: T }), 'pc1')), ['completed', undefined, T]);      // 同じ文
  // 同じ文でも、「完了」が、ちがう文へのものだったなら（前のファイルを開いただけの端末）、出し直したものは、まだ見てもらっていない。この端末の文が「完了」になったあとで、ちがうものに赤ペンが入っただけなら、「完了」のまま
  for (const [elsewhere, want] of [['completed', 'rework'], ['before', 'rework'], ['submitted', 'completed'], ['rework', 'completed']]) assert.deepEqual(is(openCopy({ ...done, elsewhere }, next({ content: T }), 'pc1')), [want, elsewhere, T], elsewhere);
  assert.equal(openCopy(done, next({ updatedTimestamp: 50 }), 'pc1'), done);      // ファイルのほうが前のもの
  assert.deepEqual(is(openCopy({ ...done, status: 'rework' }, next(), 'pc1')), ['rework', undefined, '家で書いたつづき']);      // 直すところがある作品なら、いつもどおり
  const seen = giveBack(next(), 'completed', []); assert.deepEqual(is(openCopy(done, seen, 'pc1')), ['completed', undefined, '家で書いたつづき']);      // 先生が見たもの
});

test('提出を取り消して書いたつづきは、前に出した文への「完了」では、とじない。先生の一覧の「完了」も、先生が見た文のまま', () => {
  const done = giveBack(work({ clientId: 'pc1', updatedTimestamp: 100000 }), 'completed', []), at = done.returnedAt, more = (o) => work({ clientId: 'pc1', status: 'draft', content: T + 'つづき', updatedTimestamp: 200000, ...o }), is = (d) => [d.status, d.elsewhere, d.content], text = T + 'つづき';
  // 児童の端末。「再提出」と、同じ文なら、いつもどおり
  const kept = acceptReturn(more(), done, 'pc1'); assert.deepEqual(is(kept), ['rework', 'before', text]); assert.equal(kept.returnedAt, at); assert.ok(doneApart(kept) && doneApart({ elsewhere: 'completed' }) && !doneApart({ elsewhere: 'rework' }) && !doneApart({}));
  assert.deepEqual(is(acceptReturn(more(), giveBack(done, 'rework', []), 'pc1')), ['rework', undefined, text]); assert.deepEqual(is(acceptReturn(more({ content: T }), done, 'pc1')), ['completed', undefined, T]);
  // そのあと、赤ペンが足されても・もう一度「完了」にしても、つづきは書ける。もう見た返却が、もう一度届いただけなら、何も変わらない
  for (const back of [editMarks(done, [], l => l), giveBack(done, 'completed', [])]) assert.deepEqual(is(acceptReturn(kept, back, 'pc1')), ['rework', 'before', text]);
  // べつの端末の文が「完了」になったあとで、この端末の前の文（ファイルで渡したもの）も「完了」になったときも
  assert.deepEqual(is(acceptReturn({ ...kept, elsewhere: 'completed' }, giveBack(done, 'completed', []), 'pc1')), ['rework', 'before', text]);
  const again = more({ status: 'submitted', returnedAt: at, teacherAt: at }); assert.deepEqual(is(acceptReturn(again, done, 'pc1')), ['submitted', undefined, text]);
  // 出してあるものなのに、先生の端末が前の文を返してきた（先生が、べつの端末を使っている）：もう一度出せるように
  for (const t of [200000, 103000]) assert.deepEqual(is(acceptReturn(more({ status: 'submitted', updatedTimestamp: t }), done, 'pc1')), ['rework', 'before', text], t);
  // 先生の端末。まだ出していない文は、返却がもう届いているかどうかに、かかわらず、受けとらない。提出したものなら、受けとる
  for (const o of [{}, { status: 'rework', returnedAt: 5 }, { status: 'rework', returnedAt: at, teacherAt: at }, { status: 'completed', returnedAt: at, teacherAt: at }]) assert.equal(fromStudent(done, more(o)), done, JSON.stringify(o));
  for (const o of [{}, { returnedAt: at }]) { const d = fromStudent(done, more({ ...o, status: 'submitted' })); assert.deepEqual([d.status, d.content], ['submitted', text]); }
  // 先生が見たのは、べつの作品だと知っている端末からも、受けとらない（打ってすぐのものでも・先生がべつの端末であとから返したものでも）。その印は、先生の端末にはしまわない
  for (const elsewhere of ['before', 'completed']) for (const o of [{ returnedAt: 5 }, { returnedAt: 5, updatedTimestamp: 103000 }, { returnedAt: at + 9 }]) assert.equal(fromStudent(done, admitWork({ ...more(o), elsewhere }, at + 99)), done, JSON.stringify(o));
  const said = admitWork({ ...more(), elsewhere: 'before'.repeat(9) }); assert.equal(said.elsewhere.length, 20); assert.ok(!('elsewhere' in admitWork(more())));
  for (const x of [fromStudent(undefined, said), fromStudent(giveBack(done, 'rework', []), said), fromFile(undefined, said), fromFile(done, said), fromFile(work({ clientId: 'pc1', updatedTimestamp: 900000 }), admitWork({ ...more(), teacherAt: 50, returnedAt: 50, elsewhere: 'before' })), mergeLists([], [said], true).list[0], mergeLists([done], [said], true).list[0]]) assert.ok(!x.elsewhere);
  // 前の版で返した作品（同じ時刻の写し）が、つないだだけで、「完了」でなくならない
  assert.equal(fromStudent(done, work({ clientId: 'pc1', status: 'rework', updatedTimestamp: 100000, returnedAt: at, teacherAt: at })).status, 'completed');
  const rework = giveBack(done, 'rework', []); assert.deepEqual([fromStudent(rework, more())].map(d => [d.status, d.content]), [['rework', text]]);      // 直すところがある作品なら、書いているところも見える
  for (const clientId of ['pc1', 'home']) { const other = fromStudent(done, more({ clientId, status: 'rework', returnedAt: at + 9 })); assert.deepEqual([other.status, other.content, other.clientId], ['rework', text, clientId]); }      // 先生が、べつの端末で、あとから返したもの
});

test('打っている最中に「完了」になったときは、ちがいが数文字だけなら、そのまま「完了」。先生の一覧にも、その数文字が入る', () => {
  const done = giveBack(work({ clientId: 'pc1', status: 'draft', updatedTimestamp: 100000 }), 'completed', []), at = done.returnedAt, next = (o) => work({ clientId: 'pc1', status: 'draft', content: T + 'あと数文字', updatedTimestamp: 103000, ...o }), is = (d) => [d.status, d.elsewhere, d.content], text = next().content;
  const shut = (o) => { const a = acceptReturn(next(o), done, 'pc1'), b = fromStudent(done, next(o)), c = fromStudent(done, next({ ...o, status: 'completed', returnedAt: at, teacherAt: at })); assert.equal(b === done, c === done); assert.equal(a.status === 'completed', b !== done, '先生の端末と、児童の端末で、同じ決まり'); return b === done ? [a.status, a.elsewhere] : is(b).concat(lastSeenText(b) === T && b.returnedAt === at && is(c).join() === is(b).join()); };
  assert.deepEqual(is(acceptReturn(next(), done, 'pc1')), ['completed', undefined, text]); assert.deepEqual(is(acceptReturn(next({ updatedTimestamp: 100000 }), done, 'pc1')), ['completed', undefined, text]);      // しまう前（書いた時刻は、まだ前のまま）
  assert.deepEqual(shut({}), ['completed', undefined, text, true]); assert.equal(shut({ updatedTimestamp: 109999 })[3], true); assert.equal(shut({ content: T + 'あ'.repeat(60) })[3], true); assert.equal(shut({ content: 'がっこうへ行きました。楽しかったです。', title: '題名' })[3], true);
  // 10 秒よりあと・60 字より多い・絵や本の見た目も変えた・時計がもどった → 先生が見たものとは、ちがう
  for (const o of [{ updatedTimestamp: 110000 }, { content: T + 'あ'.repeat(61) }, { title: '題', content: 'い' + T + 'あ'.repeat(45) }, { pics: [PIC(1)] }, { book: { color: 'red', text: 'm' } }, { updatedTimestamp: 99999 }]) assert.deepEqual(shut(o), ['rework', 'before'], JSON.stringify(o));
  assert.deepEqual(is(acceptReturn(next({ clientId: 'home' }), done, 'home')), ['rework', 'completed', text]); assert.equal(fromStudent(done, next({ clientId: 'home' })), done);      // べつの端末のもの
  // 長い文のまんなかに打っていても
  { const long = (s) => 'あ'.repeat(90) + s + 'い'.repeat(90), seen = giveBack(work({ clientId: 'pc1', content: long(''), updatedTimestamp: 100000 }), 'completed', []), d = next({ content: long('うえ') }); assert.equal(fromStudent(seen, d).content, d.content); assert.equal(acceptReturn(d, seen, 'pc1').status, 'completed'); }
  assert.deepEqual(shut({ content: T, title: 'あ'.repeat(70) }), ['rework', 'before']);
  // 先生が前に見たのが、べつの端末の「再提出」でも、同じ。べつの端末の「完了」だったなら、まだ見ていないつづきなので、とじない
  { const was = (elsewhere) => [is(acceptReturn(next({ status: 'rework', elsewhere }), done, 'pc1')).slice(0, 2), fromStudent(done, admitWork({ ...next({ status: 'rework' }), elsewhere })) !== done]; assert.deepEqual(was('rework'), [['completed', undefined], true]); for (const x of ['completed', 'before']) assert.deepEqual(was(x), [['rework', 'before'], false]); }
  // どの端末で書いたか分からないもの・べつの端末のものは、すぐあとに書いたものでも、見たことにしない
  for (const [p, q] of [[undefined, undefined], ['pc1', 'home'], [undefined, 'pc1']]) assert.equal(joinDesk({ ...done, clientId: p }, next({ clientId: q })).status, 'draft'); assert.equal(fromStudent({ ...done, clientId: undefined }, next({ clientId: undefined })).content, T);
  // 受けとったあとで、また届いたものは、受けとったものではなく、先生が見た文とくらべる
  const one = fromStudent(done, next({ content: T + 'あ'.repeat(40) })), two = (n) => fromStudent(one, next({ content: T + 'あ'.repeat(n), updatedTimestamp: 106000 })); assert.equal(two(60).content.length, T.length + 60); assert.equal(two(61), one);
  // 先生が 2 つのタブで開いていても
  assert.deepEqual([joinDesk(done, next()).status, joinDesk(next(), done).status, joinDesk(next({ updatedTimestamp: 200000 }), done).status], ['completed', 'completed', 'draft']);
});

test('先生がまだ見ていない文は、家の控えを読みこんでも「完了」にならない', () => {
  const old = work({ clientId: 'pc1', updatedTimestamp: 100000 }), done = giveBack(pen(old, [item('a', 0, 1)]), 'completed', [item('a', 0, 1)]), back = giveBack(pen(old, [item('a', 0, 1)]), 'rework', [item('a', 0, 1)]);
  for (const status of ['draft', 'rework', 'submitted']) for (const how of [(x, y) => joinDesk(x, y), (x, y) => joinDesk(y, x), (x, y) => mergeLists([x], [y]).list[0], (x, y) => fromFile(x, y)]) {
    const mine = work({ clientId: 'pc1', status, content: '新しい文', updatedTimestamp: 200000 }), d = how(mine, done); assert.deepEqual([d.status, d.content, items(d).length, d.returnedAt], [status, '新しい文', 1, done.returnedAt], status);
    assert.equal(how(mine, back).status, status === 'submitted' ? 'submitted' : 'rework'); assert.equal(how({ ...mine, content: T }, done).status, 'completed');      // 直すところがあるのは、新しい文でも同じ。同じ文なら、もう見ている
  }
  // 新しい文のほうが、もう「完了」なら、前の文を読みこんでも、何も変わらない（同じものを返す。変わったことにすると、タブどうしで、しまい合いつづける）
  const seen = giveBack(work({ clientId: 'pc1', content: '新しい文', updatedTimestamp: 200000 }), 'completed', []); for (const x of [old, { ...done, returnedAt: 5, teacherAt: 5 }]) { assert.equal(joinDesk(seen, x), seen); assert.equal(joinDesk(x, seen), seen); assert.deepEqual([mergeLists([seen], [x]).same, mergeLists([seen], [x]).renewed], [1, 0]); }
});

test('もう出したことのある前の作品は、べつの端末のつづきが「完了」になったら、いっしょに「完了」。もう一度出して、置きかえてしまわないように', () => {
  const first = giveBack(work({ clientId: 'pc1', updatedTimestamp: 100000 }), 'rework', []), home = (o) => giveBack(work({ clientId: 'home', content: '家で書いたつづき', updatedTimestamp: 900000, teacherAt: first.returnedAt, ...o }), 'completed', []), got = (mine, back = home(), me = 'pc1') => { const d = acceptReturn(mine, back, me); return [d.status, d.elsewhere]; }, shut = ['completed', 'completed'], open = ['rework', 'completed'];
  const back = acceptReturn(work({ clientId: 'pc1', status: 'submitted', updatedTimestamp: 100000 }), first, 'pc1'); assert.equal(back.handed, handNo(back)); assert.deepEqual(got(back), shut);      // 「再提出」で返ってきたまま
  const { handed, returnedNo, ...before } = back; assert.deepEqual(got(before), shut); assert.deepEqual([got({ ...before, returnedNo }), got({ ...before, returnedNo, updatedTimestamp: back.returnedAt + 5 }, home({ updatedTimestamp: back.returnedAt + 9 })), got({ ...before, updatedTimestamp: back.returnedAt + 5 }, home({ updatedTimestamp: back.returnedAt + 9 }))], [shut, shut, open]);      // 前の版で返ってきたもの（handed が無い）
  assert.deepEqual(got({ ...work({ clientId: 'pc1', status: 'draft', updatedTimestamp: 100000 }), handed: handNo(work()) }), shut);      // 提出を取り消しただけ
  const draw = (n) => ({ pics: [PIC(n)] }); { const a = acceptReturn(work({ clientId: 'pc1', status: 'draft', ...draw(1), updatedTimestamp: 100000 }), giveBack(work({ clientId: 'home', ...draw(2), updatedTimestamp: 200000 }), 'rework', []), 'pc1'); assert.deepEqual([a.handed, a.elsewhere], [0, 'rework']); assert.deepEqual(got(a, home({ teacherAt: a.returnedAt })), open); }      // べつの端末の、文は同じで、絵がちがうものが返ってきていた
  assert.deepEqual(got({ ...before, updatedTimestamp: before.returnedAt + 1, title: '新しい題' }, home({ updatedTimestamp: before.returnedAt + 9 })), open);      // 前の版で返ってきたあとで、題名だけを直した
  { const old = acceptReturn(work({ clientId: 'pc1', status: 'submitted', updatedTimestamp: 100000 }), giveBack(work({ clientId: 'home', content: '家の文', updatedTimestamp: 200000 }), 'rework', []), 'pc1'); assert.deepEqual([old.status, old.elsewhere, old.handed], ['rework', 'rework', handNo(old)]); assert.deepEqual(got(old, home({ teacherAt: old.returnedAt })), shut); }      // 前の版で提出したままのもの
  // べつの端末で、絵だけを変えて出し直したもの（まだ返していない）が、先に届いていた。文は同じでも、この端末の絵は、まだ出していない
  { const a = acceptReturn(work({ clientId: 'pc1', status: 'draft', pics: [PIC(1)], updatedTimestamp: 100 }), { ...first, clientId: 'home', pics: [PIC(2)], status: 'submitted', updatedTimestamp: 900 }, 'pc1'); assert.deepEqual([a.status, a.elsewhere, a.handed], ['draft', 'submitted', 0]); assert.deepEqual(got(a, home({ teacherAt: a.returnedAt, pics: [PIC(2)], content: T })), open); }
  { const a = acceptReturn(work({ clientId: 'home', status: 'rework', updatedTimestamp: 100000 }), work({ clientId: 'home', updatedTimestamp: 200000, teacherAt: 5 }), 'pc1'); assert.equal(a.handed, handNo(a)); }      // 同じものが、べつの端末から出してある
  // 返してもらったファイルを、時計がおくれている端末で開いて、絵だけを変えた（書いた時刻が、返した時刻より前になる）
  { const { handed, ...file } = first, kept = { ...file, handed: handMark(file) }; assert.equal(kept.handed, handNo(first)); assert.deepEqual(got({ ...kept, clientId: 'pc2' }, home(), 'pc2'), shut); assert.deepEqual(got({ ...kept, clientId: 'pc2', pics: [PIC(1)], updatedTimestamp: 100001 }, home(), 'pc2'), open); }
  assert.deepEqual([work(), work({ status: 'draft' }), { ...work({ status: 'draft' }), handed: 7 }].map(handMark), [handNo(work()), 0, 7]);
  assert.deepEqual(got(work({ clientId: undefined, status: 'draft' })), open);      // どの端末で書いたか分からないものは、この子の文
  // 書き直したもの（文でも、題名でも、絵でも）・一度も出していないもの・先生が見たのが、それより前の文のときは、書ける
  for (const o of [{ content: '直した文' }, { title: '新しい題' }, { pics: [PIC(1)] }]) assert.deepEqual(got({ ...back, ...o }), open, JSON.stringify(o)); assert.deepEqual(got({ ...before, content: '直した文' }), open); assert.deepEqual(got(work({ clientId: 'pc1', status: 'draft' })), open); assert.deepEqual(got(back, home({ updatedTimestamp: 50000 })), open);
  // ファイルを開いただけの端末（書いたのは、べつの端末）
  const copy = work({ clientId: 'pc1', fileFrom: 'pc1', status: 'rework' }); assert.deepEqual(got(copy, home(), 'pc2'), shut); assert.deepEqual(got({ ...copy, clientId: 'pc2' }, home(), 'pc2'), open);
  assert.equal(acceptReturn(back, home(), 'pc1').handed, back.handed); assert.equal(acceptReturn(undefined, first, 'pc1').handed, handNo(first)); assert.ok(!('handed' in acceptReturn(work({ status: 'draft' }), work({ status: 'draft' }), 'pc1')));
  for (const [a, b] of [[work(), work({ memo: { a: 'メモ', b: '', c: '' }, class: '4年1組', name: 'x', updatedTimestamp: 5 })]]) assert.equal(handNo(a), handNo(b)); assert.equal(new Set([work(), work({ content: 'x' }), work({ title: 'x' }), work({ pics: [PIC(1)] }), work({ pics: [PIC(2)] }), work({ book: { color: 'red', text: 'm' } })].map(handNo)).size, 6);
  assert.ok(!('handed' in admitWork({ ...back }))); assert.equal(normalizeDraft(back).handed, back.handed);      // ほかの端末のものは、信じない
});

test('先生が見たほうをえらんで「完了」になるとき、まだ見てもらっていない文は、べつの作品として残る', () => {
  const mine = work({ clientId: 'pc1', fileFrom: 'pc9', status: 'rework', content: 'まだ出していない文', updatedTimestamp: 500, memo: { a: 'メモ', b: '', c: '' } }), done = (o) => ({ ...mine, content: '先生が見た文', status: 'completed', ...o });
  const x = keepOld(mine, done(), 'pc1'); for (const k of [...OWN_KEYS, 'clientId', 'fileFrom', 'updatedTimestamp']) assert.deepEqual(x[k], mine[k], k); assert.notEqual(x.id, mine.id); assert.deepEqual([x.status, x.deletedAt], ['draft', undefined]);
  // 「完了」にならない・もう「完了」だった・同じ文・何も書いていない → 何も残さない（前の文は「前の文にもどす」にある）
  for (const [a, b] of [[mine, done({ status: 'rework' })], [{ ...mine, status: 'completed' }, done()], [mine, { ...mine, status: 'completed' }], [{ ...mine, title: '', content: ' ', memo: undefined }, done()]]) assert.equal(keepOld(a, b, 'pc1'), null);
  // ファイルを開いて「完了」になるとき。もう出したことのある前の文・開いただけの文なら、残さない
  const file = done({ updatedTimestamp: 900 }); assert.ok(keepOld(mine, file, 'pc1')); for (const old of [{ ...mine, status: 'submitted' }, { ...mine, handed: handNo(mine) }, { ...mine, clientId: 'pc9' }]) assert.equal(keepOld(old, file, 'pc1'), null); assert.ok(keepOld({ ...mine, handed: handNo(mine) }, done({ updatedTimestamp: 400 }), 'pc1'));
  assert.equal(keepOld({ ...mine, deletedAt: 77 }, file, 'pc1').deletedAt, 77);      // ごみ箱にあったものは、ごみ箱に
});

test('「完了」にした作品に、先生がまだ見ていない文のファイルが来たら、提出として受けとる。児童の端末で「完了」になっていても', () => {
  const done = giveBack(work({ clientId: 'pc1', updatedTimestamp: 100 }), 'completed', []), at = done.returnedAt, file = (o) => work({ clientId: 'pc1', content: 'つづき', updatedTimestamp: 300, returnedAt: at, teacherAt: at, ...o }), is = (d) => [d.status, d.content];
  for (const o of [{ status: 'rework', elsewhere: 'before' }, { status: 'rework' }, { status: 'completed' }, { status: 'draft', returnedAt: undefined }, { status: 'submitted' }]) assert.deepEqual(is(fromFile(done, file(o))), ['submitted', 'つづき'], JSON.stringify(o));
  assert.deepEqual(is(fromFile(done, file({ status: 'completed', content: T }))), ['completed', T]); assert.deepEqual(is(fromFile(done, file({ status: 'completed', returnedAt: at + 9 }))), ['completed', 'つづき']);      // 同じ文・先生がべつの端末で見たもの
  // 「再提出」で返した作品：返したあとで書き直したものと、先生が見たのが、べつの作品だったもの。返したときのままなら、提出にはしない
  const rework = giveBack(work({ clientId: 'pc1', updatedTimestamp: 100 }), 'rework', []), back = { status: 'rework', returnedAt: rework.returnedAt }; assert.equal(fromFile(rework, file(back)).status, 'rework'); assert.equal(fromFile(rework, file({ ...back, elsewhere: 'before' })).status, 'submitted'); assert.equal(fromFile(rework, file({ ...back, updatedTimestamp: rework.returnedAt + 5 })).status, 'submitted');
});

test('端末の時計が進んでいても、あとから書いたもの・あとから返したものが、かならず新しくなる', () => {
  const ahead = Date.now() + 3600000, d = work({ clientId: 'home', updatedTimestamp: ahead, returnedAt: ahead, teacherAt: ahead });
  assert.ok(stampTime(d).updatedTimestamp > ahead); assert.ok(Math.abs(stampTime({}).updatedTimestamp - Date.now()) < 1000);
  const back = giveBack(d, 'rework', []); assert.ok(back.returnedAt > ahead && back.teacherAt > ahead); assert.ok(editMarks(d, [], l => l).teacherAt > ahead);
  for (const k of ['teacherAt', 'returnedAt', 'shelfAt']) { const x = work({ [k]: ahead }); assert.ok(touchTime(x) > ahead, k); assert.ok(giveBack(x, 'rework', []).returnedAt > ahead, k); assert.ok(editMarks(x, [], l => l).teacherAt > ahead, k); assert.ok(teacherTime(publish(x)) > ahead, k); assert.ok(teacherTime(heard(x, 'v1')) > ahead, k); }      // 感想が来たあとの赤ペンも、赤ペンのあとの感想も
  assert.equal(fromTeacher({ ...d, status: 'submitted' }, back).status, 'rework');      // 先生の端末の時計が直ったあとの返却も、新しい返却として届く
  assert.equal(normalizeDraft({ ...d, ...stampTime({ updatedTimestamp: 8.64e15 }) }).updatedTimestamp, 8.64e15);      // 日づけにできる数を、こえない
});

test('児童の端末で、作品をぜんぶファイルにしたものを読みこんでも、ちがう子の作品は、たがいに消し合わない', () => {
  const file = (name, clientId, more) => [work({ name, clientId, content: `${name}の文`, ...more }), work({ id: clientId, name, clientId, content: `${name}の、べつの作品` })];
  let list = mergeLists([], file('さくら', 'pc1'), true).list; list = mergeLists(list, file('はると', 'pc2', { updatedTimestamp: 900 }), true).list;
  assert.deepEqual(list.map(d => d.content).sort(), ['さくらの文', 'さくらの、べつの作品', 'はるとの文', 'はるとの、べつの作品'].sort());
  const again = mergeLists(list, file('はると', 'pc2', { updatedTimestamp: 900 }), true); assert.deepEqual([again.added, again.renewed, again.same], [0, 0, 2]);
});

test('児童の端末で、作品をぜんぶファイルにしたものに、先生がまだ見ていない新しい文があったら、「完了」にせず、提出として受けとる', () => {
  const done = giveBack(work({ clientId: 'pc1' }), 'completed', []), open = (o) => { const r = mergeLists([done], [work({ clientId: 'pc1', content: '新しい文', updatedTimestamp: 900, ...o })], true), [d] = r.list; return [d.status, d.content, r.renewed, r.same]; };
  for (const status of ['draft', 'rework', 'submitted']) assert.deepEqual(open({ status }), ['submitted', '新しい文', 1, 0], status);
  assert.deepEqual(open({ status: 'draft', updatedTimestamp: 50 }), ['completed', T, 0, 1]);      // 前の文
  // まだ出していない作品は、出していないまま（2 回開いても）。いちど本だなに出してから、提出を取り消した作品なら、本だなのものも、そのまま
  const kept = work({ status: 'draft', clientId: 'pc1' }), twice = mergeLists(mergeLists([], [kept], true).list, [kept], true); assert.deepEqual([twice.list[0].status, twice.renewed, twice.same], ['draft', 0, 1]);
  const out = { ...heard(publish(work({ clientId: 'pc1' })), 'v1'), status: 'draft' }, [d] = mergeLists([out], [work({ status: 'draft', clientId: 'pc1', content: '直した文', updatedTimestamp: 900 })], true).list; assert.deepEqual([d.status, d.content, d.pub, d.voices], ['draft', '直した文', out.pub, out.voices]);
});

test('先生が家で前の文を返していても、学校で出し直された文は「提出」のまま。まだ見ていないものを「完了」にしない', () => {
  const back = (status) => giveBack(pen(work({ clientId: 'pc1' }), [item('a', 0, 1)]), status, [item('a', 0, 1)]), newer = (o) => work({ clientId: 'pc1', content: '出し直した文', updatedTimestamp: 300, ...o });
  for (const status of ['completed', 'rework']) for (const [x, y] of [[newer(), back(status)], [back(status), newer()]]) { const d = joinDesk(x, y); assert.deepEqual([d.status, d.content, items(d).length], ['submitted', '出し直した文', 1], status); assert.equal(joinDesk(d, back(status)).status, 'submitted'); }
  assert.equal(joinDesk(newer({ content: T }), back('completed')).status, 'completed'); assert.equal(joinDesk(newer({ status: 'draft' }), back('rework')).status, 'rework');      // 同じ文・まだ出していないもの
  // 児童が持ってきたファイル（1 つずつでも、ぜんぶまとめてでも）と、先生の控えから読みこんだときも
  for (const status of ['completed', 'rework']) for (const d of [fromFile(newer(), back(status)), mergeLists([newer()], [back(status)], true).list[0], mergeLists([newer()], [back(status)]).list[0]]) assert.deepEqual([d.status, d.content, items(d).length], ['submitted', '出し直した文', 1], status);
  const seen = giveBack(newer(), 'completed', []); assert.equal(joinDesk(newer(), seen).status, 'completed'); assert.equal(joinDesk(seen, newer()), seen);      // 先生が見た文そのもの（2 つのタブ）
});

test('赤ペンと本だなは、べつべつにくらべる：返したファイルを開いても、もらった感想は消えない。感想が来ただけでは、返却が届いたことにも、届いていないことにも、ならない', () => {
  const t = (d, teacherAt, returnedAt) => ({ ...d, teacherAt, returnedAt }), here = (o) => work({ clientId: 'pc1', status: 'rework', updatedTimestamp: 900000, returnedAt: 100, teacherAt: 100, note: '前のひとこと', voices: [voice('v1')], shelfAt: 500, ...o });
  const file = (o) => ({ ...t(giveBack(work({ clientId: 'pc1', content: '前に出した文', note: '新しいひとこと', updatedTimestamp: 300 }), 'completed', []), 400, 400), ...o }), is = (d) => [d.note, d.status, ids(d).join(), d.shelfAt];
  // 返却は新しい・感想は前のまま → 返却だけ    どちらも新しい → どちらも    感想だけ新しい → 感想だけ    どちらも前のもの → 何も変わらない
  assert.deepEqual(is(openCopy(here(), file(), 'pc1')), ['新しいひとこと', 'rework', 'v1', 500]); assert.equal(openCopy(here(), file(), 'pc1').elsewhere, 'before'); assert.deepEqual(is(openCopy(here(), file({ voices: [voice('v1'), voice('v2')], shelfAt: 600 }), 'pc1')), ['新しいひとこと', 'rework', 'v1,v2', 600]);
  assert.deepEqual(is(openCopy(here(), t(file({ voices: [], shelfAt: 600 }), 50, 50), 'pc1')), ['前のひとこと', 'rework', '', 600]); const mine = here(); assert.equal(openCopy(mine, t(file(), 50, 50), 'pc1'), mine);
  assert.ok(!openCopy(here(), file({ clientId: 'home' }), 'pc1').pub); assert.equal(openCopy(here(), file({ clientId: 'home' }), 'pc1').elsewhere, 'completed');
  // 知らせるのは、赤ペンと返却の時刻（感想が、あとから届いていても）
  const copy = (o) => work({ clientId: 'pc2', fileFrom: 'pc1', ...o }), pc2 = (x) => ({ key: 'pc2', works: worksOf(holding([x], 'pc2')), times: timesOf({ w: teacherTime(x) }) }), d = { ...t(giveBack(work({ clientId: 'pc1' }), 'rework', []), 400, 400), voices: [voice('v1')], shelfAt: 700 };
  assert.equal(holding([copy({ teacherAt: 7, shelfAt: 99 })], 'pc2').w[2], 7); assert.deepEqual([penTime(d), teacherTime(d)], [400, 700]);
  assert.equal(owing([d], [pc2(copy({ teacherAt: 100, shelfAt: 700 }))], () => true).length, 1);      // 感想は届いたが、返却はまだ（先生の控えを、あとから読みこんだ）
  assert.equal(owing([d], [pc2(copy({ teacherAt: 400, returnedAt: 400, shelfAt: 700 }))], () => true).length, 0);      // どちらも届いている
  assert.deepEqual(owing([d], [pc2(copy({ teacherAt: 400, returnedAt: 400, shelfAt: 300 }))], () => true).map(([, , back]) => back), [false]);      // 返却は届いているが、感想はまだ
  // つながってきたときに送るもの：感想の時刻は先でも、赤ペンがまだなら送る。どちらも届いていれば、送らない。作品を知らせてこない端末（前の版）へは、時刻だけでくらべる
  const has = (at) => ({ no: 0, from: '', at }); assert.deepEqual([lacks(d, 700, has(100)), lacks(d, 700, has(400)), lacks(d, 699, has(400)), lacks(d, 700), lacks(d, 699), lacks(d), lacks(work({}))], [true, false, true, false, true, true, false]);
});

test('絵が消えるときに、ごみ箱へ入れておくもの。友だちの作品だったときに、この端末で書いたものに見えないようにする', () => {
  const old = work({ clientId: 'pc1', fileFrom: 'pc9', pics: [PIC(1), PIC(2)], memo: { a: 'メモ', b: '', c: '' }, book: { color: 'red', text: 'm' }, note: 'ひとこと', returnedAt: 5, pub: PUB, voices: [voice('v1')] }), x = keepOld(old, { ...old, pics: [PIC(2)] }, 'pc1');
  for (const k of [...OWN_KEYS, 'clientId', 'fileFrom', 'updatedTimestamp']) assert.deepEqual(x[k], old[k], k); assert.ok(x.deletedAt > 0); assert.notEqual(x.id, old.id); assert.deepEqual([x.status, x.note], ['draft', '']); for (const k of ['returnedAt', 'pub', 'voices', 'elsewhere']) assert.ok(!(k in x), k);
  for (const next of [old, { ...old, pics: [PIC(2), PIC(3), PIC(1)] }, { ...old, content: 'べつの文' }]) assert.equal(keepOld(old, next, 'pc1'), null); assert.equal(keepOld(work({}), old, 'pc1'), null); assert.ok(keepOld(old, { ...old, pics: undefined }, 'pc1'));
  const friend = work({ clientId: 'pc1', pics: [PIC(1)] }), mine = work({ id: 'a', name: 'はると', clientId: 'pc2' }), bin = keepOld(friend, { ...friend, pics: undefined }, 'pc2');
  assert.deepEqual(Object.values(holding([bin, friend, mine], 'pc2')).map(([no]) => no !== null), [false, false, true]); assert.equal(isMyWork([bin, friend, mine], friend, friend, 'pc2'), false); assert.equal(justLooking([bin, friend, mine], friend, 'pc2'), true);
  const twin = twinOf(old); assert.deepEqual([twin.clientId, twin.status, twin.deletedAt], [undefined, 'draft', undefined]); assert.deepEqual(twin.pics, old.pics);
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
  // 同じ子が、べつの端末から出したときは、同じ作品（書き直していれば、そちらの文になる。開いただけなら、もとのまま）
  send({ clientId: 'c9', name: 'さ くら', content: 'さくらの文。つづき' }); assert.equal(list.length, 2); assert.equal(list[0].clientId, 'c1');
  send({ clientId: 'c9', name: 'さ くら', content: '家の端末から', updatedTimestamp: 900 }); assert.equal(list.length, 2); assert.equal(list[0].content, '家の端末から'); assert.equal(list[0].clientId, 'c9');
  // 名前をまだ書いていない 2 人も、まざらない
  list = []; send({ clientId: 'c1', name: '', content: 'あ' }); send({ clientId: 'c2', name: '', content: 'い' }); assert.equal(list.length, 2);
  // ファイルで出したもの（端末の番号が無いこともある）は、名前で見分ける
  // 番号をつけ直した子が、ファイルで端末をかえたら、前の端末のぶんと同じ作品。書いた端末が替わったあとも、前の端末にもどっても、はじめの子の作品を先生が消したあとも
  { const haruto = work({ name: 'はると', clientId: 'z' }), sakura = work({ id: 'w@a', sourceId: 'w', clientId: 'a' }), from = (o) => work({ clientId: 'b', fileFrom: 'a', ...o }), is = (l, x) => { const c = claim(l, x); return [c.id, c.sourceId]; }, all = [haruto, sakura];
    assert.deepEqual(is(all, from()), ['w@a', 'w']); assert.deepEqual(is([sakura], from()), ['w@a', 'w']); assert.deepEqual(is([haruto, { ...sakura, clientId: 'b', fileFrom: 'a' }], from({ fileFrom: undefined })), ['w@a', 'w']); assert.deepEqual(is([haruto, { ...sakura, clientId: 'b', fileFrom: 'a' }], work({ clientId: 'a' })), ['w@a', 'w']);
    assert.deepEqual(is([haruto, { ...sakura, clientId: 'b', id: 'w@b', fileFrom: 'a' }], work({ clientId: 'a' })), ['w@b', 'w']);      // 家で書いたものを、先に渡した
    // この端末で書いたもの・ファイルを受けわたした端末のもの・番号が同じもの、の順
    assert.deepEqual(is([work({ clientId: 'c' }), sakura], from()), ['w@a', 'w']); assert.deepEqual(is([sakura, work({ clientId: 'b' })], from()), ['w', undefined]); assert.deepEqual(is([work({ clientId: 'c' }), sakura], from({ fileFrom: undefined })), ['w', undefined]);
    // 友だち（b）が、さくらのファイルを開いて、自分の名前で書きはじめた。先に届いた、開いただけのものは、いまは、さくらの端末のもの → まぜない。さくらのものも、みおのものも、つぎからも同じ番号
    { const l = [haruto, { ...sakura, id: 'w@b' }], mio = claim(l, from({ name: 'みお' })); assert.deepEqual([mio.id, mio.sourceId], ['w@b@みお', 'w']);
      assert.deepEqual(is([...l, mio], from({ name: 'みお', content: 'つづき' })), ['w@b@みお', 'w']); assert.deepEqual(is([...l, mio], work({ clientId: 'a' })), ['w@b', 'w']); assert.deepEqual(is([{ ...sakura, id: 'w@b' }], from({ name: 'みお' })), ['w', undefined]); }
    assert.deepEqual(is([haruto, work({ id: 'w@b', sourceId: 'w', clientId: 'b' })], from({ name: 'みお' })), ['w@b', 'w']); assert.deepEqual(is([haruto, work({ id: 'w@さくら', sourceId: 'w', name: 'みお' })], work()), ['w@さくら', 'w']);      // 同じ端末で、名前を直した・端末の番号が無い
    // 名前がちがう・どの端末のファイルか分からない・端末の番号が無いなら、いままでどおり
    for (const x of [{ name: 'みお' }, { fileFrom: undefined }, { fileFrom: 'c' }]) assert.deepEqual(is(all, from(x)), ['w@b', 'w'], JSON.stringify(x)); assert.deepEqual(is(all, from({ clientId: undefined, fileFrom: undefined })), ['w@さくら', 'w']); }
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

test('児童の端末で、作品をぜんぶファイルにしたものを読みこんでも、先生の端末の感想と、出版の印は、そのまま', () => {
  const evil = { pub: { id: 'にせ', at: 9 }, pubAt: 999, voices: [voice('にせ')], dropped: ['v1'], shelfAt: 999 }, mine = work({ clientId: 'pc1', pub: PUB, voices: [voice('v1')], shelfAt: 50, teacherAt: 200 });
  const r = mergeLists([mine], [work({ clientId: 'pc1', content: '新しい文', updatedTimestamp: 900, ...evil }), work({ id: 'x', clientId: 'pc1', ...evil })], true); assert.deepEqual([r.added, r.renewed], [1, 1]);
  assert.equal(r.list[0].content, '新しい文'); for (const k of ['pub', 'voices', 'shelfAt']) assert.deepEqual(r.list[0][k], mine[k], k); for (const d of r.list) assert.ok(!JSON.stringify(d).includes('にせ')); for (const k of Object.keys(evil)) assert.ok(!(k in r.list[1]), k);
  assert.equal(mergeLists([mine], [work({ clientId: 'pc1', ...evil })], true).renewed, 0);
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

test('先生が見たほうと同じになったときの状態は、先生が見たほうに合わせる', () => {
  const met = (status, elsewhere) => metStatus({ status, elsewhere });
  assert.deepEqual([met('draft', 'completed'), met('rework', 'before'), met('completed', 'completed')], ['completed', 'completed', 'completed']);
  assert.deepEqual([met('completed', 'submitted'), met('completed', 'rework'), met('completed', 'draft')], ['submitted', 'rework', 'draft']);      // べつの端末から、もう一度出したもの・そのあと「再提出」になったもの
  assert.deepEqual([met('rework', 'rework'), met('draft', 'rework'), met('rework', 'submitted'), met('draft', 'draft')], ['rework', 'draft', 'rework', 'draft']);
});

test('前に返した文は、赤ペンと組でうつる。べつべつにすると、もっと前の文とくらべてしまう', () => {
  const desk = { ...pen(work({ content: 'い'.repeat(9) }), [item('a', 0, 1)]), returnedText: '先生の端末の、前の文', teacherAt: 500 }, kid = (teacherAt) => ({ ...work({ clientId: 'pc1', content: 'う'.repeat(9), updatedTimestamp: 300, returnedText: '児童の端末の、前の文', teacherAt }), correction: pen(work(), [item('b', 0, 1)]).correction });
  assert.deepEqual([500, 900].map(t => { const d = fromStudent(desk, kid(t)); return [d.returnedText, items(d)[0].id]; }), [['先生の端末の、前の文', 'a'], ['児童の端末の、前の文', 'b']]);
});

test('ファイルの作品には、先生が見たほうも入れる。べつの端末の文への返却が、その文への返却に見えないように', () => {
  // 学校の端末（pc1）に前の文、家の端末（home）から新しい文。先生が家の文を見たあと、学校の端末で保存したファイルを、家の端末で開く
  const long = (s) => s.repeat(9), here = work({ clientId: 'pc1', status: 'draft', title: '前の題', content: long('学校で書いた文'), updatedTimestamp: 100000 }), sent = work({ clientId: 'home', content: long('家で書いた文'), pics: [PIC(2)], book: { color: 'red', text: 'm' }, updatedTimestamp: 900000 });
  const file = (d, seen) => JSON.parse(JSON.stringify({ ...d, ...(seen && { seen: { ...Object.fromEntries(SEEN.map(k => [k, seen[k]])), clientId: seen.clientId, updatedTimestamp: seen.updatedTimestamp } }) })), SEEN = ['title', 'content', 'pics', 'book'];
  const is = (d) => [d.status, d.elsewhere, d.title, d.content, d.returnedAt, d.note];
  for (const verdict of ['completed', 'rework']) {
    const back = { ...giveBack(sent, verdict, []), note: 'ひとこと' }, mine = acceptReturn(here, back, 'pc1'), [d, seen] = admitFile(file(mine, back)); assert.deepEqual([mine.status, mine.elsewhere, d.content, d.elsewhere, seen.content, seen.title, seen.clientId, seen.status], ['rework', verdict, here.content, verdict, sent.content, sent.title, 'home', verdict]); assert.ok(!('seen' in d) && !('seen' in seen));
    // 先生の端末から、じかに届いたときと、同じになる（提出したまま・つづきを書いていた・そのあとで出し直した・もっと前の文のまま）
    for (const o of [{}, { status: 'draft', content: sent.content + long('つづき'), updatedTimestamp: 990000 }, { content: sent.content + long('つづき'), updatedTimestamp: 990000 }, { content: long('家で先に出した文'), updatedTimestamp: 300000 }, { status: 'draft', content: long('家で先に書いた文'), updatedTimestamp: 300000 }]) {
      const at = { ...sent, ...o }, want = acceptReturn(at, back, 'home'), got = openCopy(at, d, 'home', seen), keep = at.status === 'submitted' && at.updatedTimestamp > sent.updatedTimestamp; assert.deepEqual(is(got), keep ? ['submitted', ...is(want).slice(1)] : is(want), verdict + JSON.stringify(o)); }
    // 前の版のファイル（見たほうが入っていない）なら、先に書いた文への返却だとは、みなさない。あとから、先生の端末から届く
    const old = admitFile(file(mine)); assert.equal(old[1], null); assert.ok(!old[0].elsewhere); assert.equal(openCopy(sent, old[0], 'home', null), sent);
    // ファイルの文のほうが新しい・この端末に、まだ無い → その文と、知らせ
    const next = admitFile(file({ ...mine, content: long('学校で直した文'), updatedTimestamp: 950000 }, back)), x = openCopy(sent, next[0], 'home', next[1]); assert.deepEqual([x.content, x.status, x.elsewhere], [long('学校で直した文'), 'rework', verdict]);
  }
  // いつものファイルは、その作品が、先生が見たもの。「提出」の印は、とる
  for (const [o, status] of [[{}, 'draft'], [{ returnedAt: 5 }, 'rework'], [{ status: 'completed', returnedAt: 5 }, 'completed'], [{ status: 'draft' }, 'draft']]) { const [d, seen] = admitFile(file(work(o))); assert.equal(seen, d); assert.deepEqual([d.status, d.handed, d.elsewhere], [status, o.status ? 0 : handNo(work()), undefined]); }
  // この端末で前に出した文（'before'）なら「完了」。赤ペンだけで、まだ返していないものは、「完了」にも「再提出」にもしない
  assert.equal(admitFile(file({ ...here, elsewhere: 'before' }, sent))[1].status, 'completed'); { const [d, seen] = admitFile(file({ ...here, teacherAt: 7, elsewhere: 'submitted' }, sent)); assert.equal(openCopy({ ...sent, status: 'draft' }, d, 'home', seen).status, 'draft'); }
  // 先生が見たほうに、さし絵も本の見た目も無ければ、無いまま（ファイルの絵を、まぜない）
  { const [d, seen] = admitFile(file({ ...here, pics: [PIC(1)], book: { color: 'red', text: 'm' }, elsewhere: 'completed' }, { ...sent, pics: undefined, book: undefined })); assert.deepEqual([d.pics.length, seen.pics, seen.book, seen.content], [1, undefined, undefined, sent.content]); }
  // おかしなファイルでも、止まらない。長すぎるものは切る
  for (const seen of ['x', 7, null, true]) assert.equal(admitFile({ ...here, elsewhere: 'completed', seen })[1], null); assert.deepEqual(['x', 7, undefined].map(clientId => admitFile({ ...here, elsewhere: 'completed', seen: { content: 'x', clientId } })[1]).map(x => x && x.title), ['', null, null]);      // どの端末のものか書いていないもの（前の版で控えたもの）は、使わない
  for (const elsewhere of ['constructor', 'toString', '__proto__', 'x'.repeat(99), 'returned ', 7, {}, ['completed']]) { const [d, seen] = admitFile({ ...here, elsewhere, seen: { ...sent } }); assert.deepEqual([d.elsewhere, seen, d.content], [undefined, null, here.content], String(elsewhere)); }      // 知らない言葉
  { const seen = admitFile({ ...here, elsewhere: 'completed', seen: { content: 'あ'.repeat(70000), title: {}, clientId: 'home', updatedTimestamp: 'x', memo: 7 } })[1]; assert.deepEqual([seen.content.length, seen.title, seen.clientId, seen.updatedTimestamp], [60000, '', 'home', undefined]); }
});

test('返したあとで届いた、まだ出していないつづきは、返却がついてもどってきても、「出した」ことにしない', () => {
  // 学校の端末（pc1）で出したものが返ってきた。家の端末（home）でつづきを書いて、「提出する」をおさずに、つないだ。先生の一覧では、そのつづきに、前の作品への返却がついている
  const first = giveBack(work({ clientId: 'pc1', updatedTimestamp: 100000 }), 'rework', []), done = giveBack(work({ clientId: 'pc1', content: T + '学校で直した。', updatedTimestamp: 900000, returnedAt: first.returnedAt, teacherAt: first.returnedAt }), 'completed', []), file = admitFile(JSON.parse(JSON.stringify(done)));
  for (const o of [{ content: T + 'つづき' }, { title: '新しい題' }, { pics: [PIC(1)] }, { book: { color: 'red', text: 'm' } }]) {
    const mine = work({ clientId: 'home', fileFrom: 'pc1', status: 'draft', updatedTimestamp: 300000, ...o }), desk = fromStudent(first, mine), got = acceptReturn(mine, desk, 'home'), why = JSON.stringify(o);
    assert.deepEqual([desk.status, handNo(desk), desk.returnedNo], ['rework', handNo(mine), handNo(first)], why); assert.deepEqual([got.status, got.elsewhere, got.handed, got.returnedNo], ['rework', undefined, 0, handNo(first)], why);
    assert.equal(acceptReturn(undefined, desk, 'pc3').handed, 0, why); assert.equal(handMark(admitFile(JSON.parse(JSON.stringify(got)))[0]), 0, why);      // はじめてもらった端末・そこで保存したファイルを開いた端末でも
    // そのあとで、学校の端末のものが「完了」になっても、つづきは書けるまま。そのファイルを開いても、なくならない
    const next = acceptReturn(got, done, 'home'); assert.deepEqual([next.status, next.elsewhere, handNo(next)], ['rework', 'completed', handNo(mine)], why); { const x = openCopy(got, file[0], 'home', file[1]); assert.equal(x.status, 'completed'); assert.equal(handNo(keepOld(got, x, 'home')), handNo(mine), why); }
    // 先生が、そのつづきを見て返したなら、「出した」もの。べつの端末のものが「完了」になったら、いっしょに「完了」
    const seen = acceptReturn(got, giveBack(desk, 'rework', []), 'home'); assert.equal(seen.handed, handNo(mine), why); assert.deepEqual([acceptReturn(seen, { ...done, returnedAt: seen.returnedAt + 9 }, 'home')].map(d => [d.status, d.elsewhere]), [['completed', 'completed']], why);
    assert.equal(acceptReturn(mine, { ...desk, status: 'submitted' }, 'home').handed, handNo(mine), why);      // 出してあると、先生の端末が知っているもの
  }
  // 前の版の先生の端末から返ってきたもの（returnedNo が無い）も、文章がちがえば、分かる
  { const mine = work({ clientId: 'home', fileFrom: 'pc1', status: 'draft', content: T + 'つづき', updatedTimestamp: 300000 }), { returnedNo, ...desk } = fromStudent(first, mine); assert.deepEqual([acceptReturn(mine, desk, 'home').handed, acceptReturn(mine, { ...desk, correction: '' }, 'home').handed, acceptReturn({ ...mine, content: T }, { ...desk, content: T }, 'home').handed], [0, handNo(mine), handNo({ ...mine, content: T })]); }
});

test('返したときの数（returnedNo）は、いつも、新しいほうの返却のもの。おかしな数は受けとらない。写しには、つけない', () => {
  const a = giveBack(work({ clientId: 'pc1' }), 'rework', []), b = giveBack({ ...a, content: '直した文', updatedTimestamp: 900 }, 'rework', []), { returnedNo, ...old } = b; assert.deepEqual([a.returnedNo, b.returnedNo, b.returnedAt > a.returnedAt], [handNo(work()), handNo(b), true]);
  for (const d of [fromTeacher(a, b), fromTeacher(b, a), fromStudent(a, b), fromStudent(b, a)]) assert.equal(d.returnedNo, returnedNo);
  for (const d of [fromTeacher(a, old), fromStudent(a, old)]) assert.equal(d.returnedNo, undefined);      // 前の版で、あとから返したもの。前の返却の数を、つけたままにしない
  for (const x of ['7', 1.5, NaN, Infinity, {}, null, true]) assert.ok(!('returnedNo' in normalizeDraft({ ...a, returnedNo: x })), String(x)); assert.deepEqual([normalizeDraft(a).returnedNo, admitWork(a).returnedNo, 'returnedNo' in twinOf(a), 'handed' in twinOf({ ...a, handed: 5 })], [a.returnedNo, a.returnedNo, false, false]);
});

test('返したあとでつづきが届いている作品の写しと合わせても、出し直したものは「提出」のまま', () => {
  // 先生の端末：前の作品を返したあとで、つづきが届いた（b）。べつのタブや控えでは、そのつづきを、もう出してある（a）。中身は同じでも、先生は、まだ見ていない
  for (const o of [{ content: T + 'つづき' }, { title: '新しい題' }, { pics: [PIC(1)] }, { book: { color: 'red', text: 'm' } }]) for (const verdict of ['rework', 'completed']) {
    const first = giveBack(work({ clientId: 'pc1', updatedTimestamp: 100000 }), verdict, []), b = { ...first, ...o, updatedTimestamp: 300000 }, a = work({ clientId: 'pc1', ...o, updatedTimestamp: 300001 }), why = verdict + JSON.stringify(o);
    for (const d of [joinDesk(a, b), joinDesk(b, a), openCopy(a, ...[admitFile(b)].map(x => x[0]), 'pc1'), fromFile(a, b)]) assert.deepEqual([d.status, handNo(d), d.returnedAt], ['submitted', handNo(a), first.returnedAt], why);
    const seen = giveBack({ ...b, status: 'submitted' }, verdict, []); assert.deepEqual([joinDesk(a, seen).status, openCopy(a, admitFile(seen)[0], 'pc1').status], [verdict, verdict], why);      // 見て返したもの
  }
  // 前の版の先生の端末で返したもの（returnedNo が無い）も、題名だけを直して出し直したものを、見たことにしない。見たのが、べつの端末のものだと分かっているファイルでも
  for (const verdict of ['rework', 'completed']) {
    const sent = work({ clientId: 'home', updatedTimestamp: 100000 }), { returnedNo, ...old } = giveBack(sent, verdict, []), a = { ...sent, title: '新しい題', updatedTimestamp: 300000 }, seen = Object.fromEntries(['title', 'content', 'pics', 'book', 'clientId', 'updatedTimestamp'].map(k => [k, sent[k]]));
    const file = admitFile({ ...old, clientId: 'pc1', content: 'べつの端末の作品', updatedTimestamp: 200000, status: 'rework', elsewhere: verdict, seen });
    assert.deepEqual([joinDesk(a, old).status, openCopy(a, file[0], 'home', file[1]).status, openCopy({ ...sent, updatedTimestamp: 300000 }, file[0], 'home', file[1]).status], ['submitted', 'submitted', verdict], verdict);
  }
});

test('「完了」にした作品は、同じ時刻の、ちがう中身や、ファイルを開いただけの端末のものでは、置きかわらない', () => {
  const done = giveBack(work({ clientId: 'pc1', updatedTimestamp: 100000 }), 'completed', []), next = (o) => work({ clientId: 'pc1', status: 'draft', updatedTimestamp: 100000, ...o }), few = T + 'あと数文字';
  // まだしまっていない文が、前に書いた時刻のまま届いた。打ったばかりの数文字だけは、いつもどおり受けとる
  for (const o of [{ content: T + 'あ'.repeat(61) }, { title: '題'.repeat(62) }, { pics: [PIC(1)] }]) for (const status of ['draft', 'rework']) assert.equal(fromStudent(done, next({ status, ...o })), done, JSON.stringify(o)); assert.deepEqual([fromStudent(done, next({ content: few }))].map(d => [d.status, d.content]), [['completed', few]]);
  assert.deepEqual([fromStudent(done, next({ memo: { a: 'メモ', b: '', c: '' } }))].map(d => [d.status, d.memo.a]), [['completed', 'メモ']]); assert.deepEqual([fromStudent(done, next({ status: 'submitted', content: '出し直した文' }))].map(d => [d.status, d.content]), [['submitted', '出し直した文']]);
  // 書いた端末（pc1）が、つないでいる端末とちがう（ファイルを開いただけ）なら、そこで打った数文字ではない
  const live = (clientId) => admitLive(next({ clientId, content: few, updatedTimestamp: 103000 }), 'pc1'); assert.deepEqual([live('pc1').opened, live('home').opened], [undefined, true]); assert.equal(fromStudent(done, live('pc1')).content, few); assert.equal(fromStudent(done, live('home')), done);
});

test('提出を取り消したら、まだ見ていない返却があっても、先生の一覧でも「提出」でなくなる', () => {
  // 先生が返したのを知らずに、もう一度出してから、取り消した
  const desk = work({ clientId: 'pc1', content: '出し直した文', updatedTimestamp: 300, returnedAt: 200, teacherAt: 200 }), mine = (o) => work({ clientId: 'pc1', content: '出し直した文', updatedTimestamp: 300, ...o });
  for (const status of ['draft', 'rework']) for (const o of [{}, { returnedAt: 50 }, { updatedTimestamp: 400, content: '書き直した文' }]) assert.deepEqual([fromStudent(desk, mine({ status, ...o }))].map(d => [d.status, d.returnedAt]), [[status, 200]], status + JSON.stringify(o));
  assert.equal(fromStudent({ ...desk, clientId: 'home', fileFrom: 'pc1' }, mine({ status: 'draft' })).status, 'submitted');      // 出したのが、べつの端末なら、取り消したのではない
  for (const status of ['rework', 'completed']) assert.equal(fromStudent({ ...desk, status }, mine({ status: 'draft' })).status, status);      // 返してあるものは、まだ見ていないので、そのまま
});

test('ファイルを行き来させても、文を書いた端末を、開いただけの端末に入れかえない', () => {
  // さくらさん（pc1）のファイルを、はるとさん（pc2）が開いてつづきを書き、そのファイルを、さくらさんが開いた
  const live = (d, key) => admitLive(JSON.parse(JSON.stringify(d)), key), got = work({ clientId: 'pc2', fileFrom: 'pc1', content: 'はるとさんが書いたつづき', updatedTimestamp: 5000 });
  for (const status of ['draft', 'submitted', 'rework']) {
    const mine = { ...got, status }, opened = live({ ...got, status: 'draft', fileFrom: 'pc2' }, 'pc1'); assert.deepEqual([opened.clientId, opened.opened], ['pc1', true]); assert.equal(fromStudent(mine, opened), mine, status);
    // さくらさんの端末で書いたものを、はるとさんが開いただけだったなら、さくらさんの端末のものにする（前から同じ）
    const wrote = live({ ...got, status: 'draft', clientId: 'pc1', fileFrom: 'pc2' }, 'pc1'); assert.ok(!('opened' in wrote)); assert.equal(fromStudent(mine, wrote).clientId, 'pc1');
  }
  // はじめて届いたもの・もっと新しい文は、開いただけの端末からでも受けとる。しるしは、しまわない
  for (const mine of [undefined, { ...got, status: 'draft', updatedTimestamp: 4000, content: '前の文' }]) { const d = fromStudent(mine, live({ ...got, status: 'draft' }, 'pc3')); assert.deepEqual([d.content, d.clientId, 'opened' in d], [got.content, 'pc3', false]); }
  // 番号の無いもの（前の版）・自分の番号のものは、その端末で書いたもの。ファイルの中の opened は、信じない
  for (const clientId of [undefined, 7, 'pc1']) assert.ok(!('opened' in live({ ...got, clientId, opened: true }, 'pc1')));
});

test('ファイルを開いたときに控えておくのは、先生がほんとうに見たほう。出し直して、まだ見ていないものではない', () => {
  // 前の文が「完了」になって（r 400）、つづきを書いている端末。そのあとで出し直したファイルを開く。返却は同じ
  const old = work({ clientId: 'pc1', title: '前の題', content: '前に出した文', status: 'completed', returnedAt: 400, teacherAt: 400, updatedTimestamp: 100 }), mine = work({ clientId: 'home', content: '家で書いた、つづきのつづき', status: 'rework', elsewhere: 'before', returnedAt: 400, teacherAt: 400, updatedTimestamp: 900 });
  const again = work({ clientId: 'pc1', content: '出し直した、まだ見ていない文', status: 'submitted', returnedAt: 400, teacherAt: 400, updatedTimestamp: 700, shelfAt: 800, pub: { rev: 1 } }), [d, seen] = admitFile(again);
  const x = openCopy(mine, d, 'home', seen); assert.deepEqual([x.content, x.elsewhere, x.status], [mine.content, 'before', 'rework']); assert.equal(x.shelfAt, 800);
  assert.equal(seenBy(mine, { ...x }, d, seen), null); assert.equal(seenBy(mine, mine, d, seen), null);
  // 知らせがファイルから来た（この端末に、まだ無い・返却が新しい・返却は同じで、文が新しい） → ファイルに入っていたもの。この端末にも、べつの知らせがあったときも（まだ見ていない作品が届いていて、そちらが控えてあると、それが「完了」に見えてしまう）
  const told = { ...again, status: 'rework', elsewhere: 'completed' }, now = { ...told, updatedTimestamp: 950 }; for (const [m, f] of [[undefined, told], [mine, { ...told, returnedAt: 950 }], [{ ...mine, elsewhere: undefined, returnedAt: undefined, teacherAt: undefined }, told], [{ ...mine, elsewhere: undefined }, now], [{ ...mine, status: 'completed', elsewhere: 'submitted' }, now]]) assert.equal(seenBy(m, { ...f }, f, old), old);
  // この端末のほうが新しい。知らせが無かったのは、この端末のものが「完了」だったから → この端末のもの。知らせがあれば、もう控えてある。知らせが無ければ、控えない
  const late = { ...told, returnedAt: 300, teacherAt: 300, elsewhere: undefined, updatedTimestamp: 990 }; assert.equal(seenBy(old, { ...late, elsewhere: 'before' }, late, late), old); assert.equal(seenBy(mine, { ...late, elsewhere: 'before' }, late, late), null); assert.equal(seenBy(old, { ...late }, late, late), null);
});
