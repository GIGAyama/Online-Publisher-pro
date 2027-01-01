// 添削データの検査。
//
// 守っているのは 3 つ。
//   1. 友だちの添削を、ほかの子の端末へ送らない
//   2. AI の案（pending）は、先生が確かめて出すまで、児童の端末へ送らない
//   3. 先生の保存が、児童の書き直しを消さない（児童の保存が、先生の添削を消さない）
// どれも、画面では分からない（届いてしまえば開発者ツールで読める／消えたことに気づくのは後日）ので、
// 本物の code.gs に偽物のシートを渡して確かめる。
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';

const TEACHER = 'teacher@school.example.jp';
const WRITER = 'writer@school.example.jp';
const FRIEND = 'friend@school.example.jp';
let activeEmail = TEACHER;
let geminiReplies = [];
const geminiCalls = [];

const store = (map) => ({ getProperty: (k) => map.get(k) ?? null, setProperty: (k, v) => { map.set(k, String(v)); } });
const signed = (buffer) => [...buffer].map((v) => (v > 127 ? v - 256 : v));
const bytes = (v) => (typeof v === 'string' ? Buffer.from(v) : Buffer.from(v.map((b) => (b < 0 ? b + 256 : b))));

/** 値をしまうだけの偽物のシート */
const makeSheet = (width) => {
  const rows = [Array(width).fill('見出し')];
  return {
    rows,
    getLastRow: () => rows.length,
    appendRow: (row) => { rows.push(row.slice()); },
    getRange: (a, b, height = 1, cols = 1) => (typeof a === 'string'
      ? { createTextFinder: (text) => ({ matchEntireCell() { return this; }, findNext() {
          const at = rows.findIndex((r) => String(r[0]) === String(text));
          return at < 0 ? null : { getRow: () => at + 1 };
        } }) }
      : {
          getValues: () => Array.from({ length: height }, (_, i) => Array.from({ length: cols }, (_, j) => rows[a - 1 + i]?.[b - 1 + j] ?? '')),
          setValue: (value) => { rows[a - 1][b - 1] = value; },
        }),
  };
};

const scriptProperties = new Map();
const userProperties = new Map();
const sheets = { 作文データ: makeSheet(13), 交流コメントデータ: makeSheet(8) };
const book = { getSheetByName: (name) => sheets[name] || null };
const sandbox = {
  console: { log() {}, warn() {}, error() {} },
  PropertiesService: { getScriptProperties: () => store(scriptProperties), getUserProperties: () => store(userProperties) },
  Session: { getActiveUser: () => ({ getEmail: () => activeEmail }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  SpreadsheetApp: { openById: () => book, openByUrl: () => book },
  UrlFetchApp: {
    fetch(url, options) {
      geminiCalls.push({ url, options });
      const reply = geminiReplies.shift();
      return { getResponseCode: () => reply.code, getContentText: () => reply.body, getHeaders: () => ({}) };
    },
  },
  Utilities: {
    Charset: { UTF_8: 'UTF-8' }, DigestAlgorithm: { SHA_256: 'SHA_256' },
    computeDigest: (_a, v) => signed(crypto.createHash('sha256').update(String(v)).digest()),
    computeHmacSha256Signature: (v, secret) => signed(crypto.createHmac('sha256', String(secret)).update(String(v)).digest()),
    base64EncodeWebSafe: (v) => bytes(v).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
    base64DecodeWebSafe: (v) => signed(Buffer.from(v, 'base64url')),
    newBlob: (v) => ({ getDataAsString: () => bytes(v).toString('utf8') }),
    getUuid: () => crypto.randomUUID(), sleep() {}, formatDate: () => '2027/01/01 09:00',
  },
};
vm.createContext(sandbox);
for (const file of ['Gemini.gs', 'code.gs']) {
  vm.runInContext(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), sandbox, { filename: file });
}

// 学級を 1 つ作り、3 人ぶんの入場証を出す
const teacher = sandbox.getActiveUser_();
const tenant = { classCode: '7K3M9P2R', spreadsheetId: 'sheet-1', folderId: 'folder-1', ownerHash: teacher.emailHash, domain: teacher.domain };
scriptProperties.set('TENANT_' + tenant.classCode, JSON.stringify(tenant));
const tokens = {};
for (const email of [TEACHER, WRITER, FRIEND]) {
  activeEmail = email;
  tokens[email] = sandbox.createContextToken_(tenant, email === TEACHER ? 'teacher' : 'student', sandbox.getActiveUser_().emailHash);
}
/** email の人として、サーバーの関数を呼ぶ（画面と同じく、JSON を通す） */
const as = (email, name, ...args) => {
  activeEmail = email;
  const sent = args.map((a) => (a === undefined ? undefined : JSON.parse(JSON.stringify(a))));
  return JSON.parse(JSON.stringify(sandbox[name](...sent, tokens[email]) ?? null));
};
const [CONTENT, STATUS, CORRECTION] = [4, 5, 7];
const mark = (id, status, extra = {}) => ({ id, start: 0, end: 2, comment: id, originalText: 'きの', status, ...extra });

const TEXT = 'きのう、ぼくはこうえんえいきました。';
const draft = { title: 'サッカー', class: '4年1組', name: 'あおい', content: TEXT, illustrations: [] };
const { id } = as(WRITER, 'saveOrSubmitDraft', { ...draft, correction: [mark('自分で書いた赤', 'active')] }, true);
const row = () => sheets.作文データ.rows.find((r) => r[0] === id);
const stored = () => JSON.parse(row()[CORRECTION]);
const listOf = (email, mode) => as(email, 'getDraftList', mode);
const seenBy = (email, mode) => listOf(email, mode).data.find((d) => d.id === id);

// ── 書きはじめの作品に、添削は付けられない（児童の画面から赤を送っても入らない）
assert.deepEqual(stored(), []);

// ── 先生の保存は、添削と状態だけを書く
const REWRITTEN = TEXT.replace('こうえんえ', 'おおきなこうえんへ');
as(TEACHER, 'saveTeacherReview', id, { status: 'rework' });
as(WRITER, 'saveOrSubmitDraft', { ...draft, id, content: REWRITTEN, status: 'rework' }, false);
const review = {
  baseText: TEXT,
  items: [mark('出した赤', 'active'), mark('AIの案', 'pending'), mark('直した赤', 'active')],
};
// 先生の画面は、書き直される前のまま。本文や名前をいっしょに送ってきても、書かない
const saved = as(TEACHER, 'saveTeacherReview', id, { ...draft, content: TEXT, name: '別の名前', correction: JSON.stringify(review) });
assert.equal(saved.status, 'success');
assert.equal(row()[CONTENT], REWRITTEN, '先生の保存で、児童の書き直しが消えた');
assert.equal(row()[3], 'あおい', '先生の保存で、名前が書きかわった');
assert.equal(row()[STATUS], 'rework', '送っていない状態が変わった');
assert.equal(stored().items.length, 3);

// ── だれに、何が届くか（本だなに出るように、もういちど提出してから見る）
as(WRITER, 'saveOrSubmitDraft', { ...draft, id, content: REWRITTEN }, true);
assert.deepEqual(seenBy(TEACHER, 'teacher').correction.items.map((i) => i.id), ['出した赤', 'AIの案', '直した赤']);
assert.deepEqual(seenBy(WRITER, 'student').correction.items.map((i) => i.id), ['出した赤', '直した赤'], '確かめる前の AI の案が、本人に届いている');
assert.equal(seenBy(WRITER, 'student').correction.baseText, TEXT, '赤線の位置を合わせるための、もとの本文が届いていない');
assert.equal(seenBy(FRIEND, 'student'), undefined, 'ほかの子の作品が「自分の作品」に出ている');
const inGallery = seenBy(FRIEND, 'gallery');
assert.equal(inGallery.content, REWRITTEN);
assert.ok(!('correction' in inGallery) && !('teacherCmt' in inGallery), '友だちの添削・先生のコメントが、本だなに入っている');
assert.ok(!JSON.stringify(listOf(FRIEND, 'gallery')).includes('出した赤'));

// ── 知らない種類の一覧・先生用の一覧は、児童には渡さない
for (const mode of ['teacher', 'all', '', undefined, 'constructor']) {
  const res = listOf(WRITER, mode);
  assert.equal(res.status, 'error', `mode=${mode} で一覧が返った`);
  assert.ok(!('data' in res));
}

// ── 児童から受けとるのは「修正完了」の印だけ
as(WRITER, 'saveOrSubmitDraft', {
  ...draft, id, content: REWRITTEN, status: 'completed', // 自分で「完了」にはできない
  correction: JSON.stringify({ baseText: REWRITTEN, items: [mark('直した赤', 'resolved'), mark('AIの案', 'resolved'), mark('にせの赤', 'active')] }),
}, false);
assert.deepEqual(stored().items.map((i) => [i.id, i.status]), [['出した赤', 'active'], ['AIの案', 'pending'], ['直した赤', 'resolved']]);
assert.equal(stored().baseText, TEXT, '先生の「差分」のもとになる本文が入れかわった');
assert.equal(row()[STATUS], 'draft');

// 添削を送ってこない保存（書いている途中の自動保存）では、添削にさわらない
as(WRITER, 'saveOrSubmitDraft', { ...draft, id, content: REWRITTEN }, true);
assert.equal(stored().items.length, 3);
assert.equal(row()[STATUS], 'submitted');

// ── 先生の画面が前のままでも、児童の「修正完了」は消えない
as(TEACHER, 'saveTeacherReview', id, { correction: JSON.stringify({ baseText: REWRITTEN, items: [...review.items, mark('あとの赤', 'active')] }) });
assert.deepEqual(stored().items.map((i) => i.status), ['active', 'pending', 'resolved', 'active']);

// ── 更新の前から開いたままの先生の画面は、作品をまるごと送ってくる。本文は書かない
as(TEACHER, 'saveOrSubmitDraft', { ...draft, id, content: TEXT, status: 'completed', correction: { baseText: TEXT, items: [mark('古い画面の赤', 'active')] } }, false);
assert.equal(row()[CONTENT], REWRITTEN, '古い先生の画面の保存で、児童の書き直しが消えた');
assert.equal(row()[STATUS], 'completed');
assert.deepEqual(stored().items.map((i) => i.id), ['古い画面の赤']);
as(TEACHER, 'saveOrSubmitDraft', { ...draft, id, content: TEXT, status: 'submitted' }, false);
assert.deepEqual(stored().items.map((i) => i.id), ['古い画面の赤'], '添削の入っていない保存で、添削が消えた');

// ── 先生の保存は、先生だけ。状態は決まった 3 つだけ
assert.throws(() => as(WRITER, 'saveTeacherReview', id, { status: 'completed' }), /先生のみ/);
assert.throws(() => as(TEACHER, 'saveTeacherReview', id, { status: '合格' }), /状態が正しくありません/);
assert.throws(() => as(TEACHER, 'saveTeacherReview', id, { correction: 'あ'.repeat(45001) }), /大きすぎます/);
assert.equal(as(TEACHER, 'saveTeacherReview', 'ない作品', { status: 'completed' }).status, 'error');
assert.equal(as(FRIEND, 'saveOrSubmitDraft', { ...draft, id, content: 'いたずら' }, false).status, 'error');
assert.equal(row()[CONTENT], REWRITTEN);

// ── AI の添削。キーは URL に入れない。名前は送らない。本文が空なら呼ばない
userProperties.set('GEMINI_API_KEY', 'test-key');
const reply = (value) => ({ code: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] }) });
const good = { quote: 'こうえんえ', comment: '「こうえんへ」と書きます。' };
geminiReplies = [reply({ items: [good, { quote: '', comment: 'ことばだけ' }, { quote: 'ぼく' }, null] })];
assert.deepEqual(as(TEACHER, 'analyzeEssayWithGemini', '題', '4年1組', TEXT), [good]);
assert.ok(!geminiCalls[0].url.includes('test-key'), 'APIキーが URL に入っている');
assert.equal(geminiCalls[0].options.headers['x-goog-api-key'], 'test-key');
assert.doesNotMatch(geminiCalls[0].url, /gemini-\d/, '終わりの日が来る版を、名指しで呼んでいる');
geminiReplies = [{ code: 400, body: JSON.stringify({ error: { message: 'bad' } }) }];
assert.throws(() => as(TEACHER, 'analyzeEssayWithGemini', '題', '4年1組', TEXT), /AI添削の実行に失敗しました/);
geminiReplies = Array(3).fill({ code: 429, body: '{}' });
assert.throws(() => as(TEACHER, 'analyzeEssayWithGemini', '題', '4年1組', TEXT), (e) => /混み合っています/.test(e.message) && !/AI_BUSY/.test(e.message));
const before = geminiCalls.length;
assert.throws(() => as(TEACHER, 'analyzeEssayWithGemini', '題', '4年1組', ''), /本文/);
assert.throws(() => as(WRITER, 'analyzeEssayWithGemini', '題', '4年1組', TEXT), /先生のみ/);
assert.equal(geminiCalls.length, before);

// ── 画面の側: AI の答えは、かならず「確かめる前」で足す
const appSource = fs.readFileSync(new URL('../src/app.jsx', import.meta.url), 'utf8');
const aiItems = [...appSource.matchAll(/comment: AI_MARK \+ ai\.comment[^}]*status: '(\w+)'/g)].map((m) => m[1]);
assert.deepEqual(aiItems, ['pending'], 'AI の答えを、先生が確かめないまま児童に出している');

console.log('correction tests: ok');
