import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';

const scriptProperties = new Map();
const userProperties = new Map();
let activeEmail = 'teacher@school.example.jp';

const propertyStore = (map) => ({
  getProperty: (key) => map.get(key) ?? null,
  setProperty: (key, value) => { map.set(key, String(value)); return propertyStore(map); },
  deleteProperty: (key) => map.delete(key)
});

const toSignedBytes = (buffer) => [...buffer].map((value) => value > 127 ? value - 256 : value);
const base64WebSafe = (value) => Buffer.from(value).toString('base64url') + (Buffer.from(value).toString('base64').endsWith('==') ? '==' : Buffer.from(value).toString('base64').endsWith('=') ? '=' : '');

const sandbox = {
  console,
  Date,
  Math,
  JSON,
  String,
  Error,
  PropertiesService: {
    getScriptProperties: () => propertyStore(scriptProperties),
    getUserProperties: () => propertyStore(userProperties)
  },
  Session: {
    getActiveUser: () => ({ getEmail: () => activeEmail })
  },
  LockService: {
    getScriptLock: () => ({ waitLock() {}, releaseLock() {} })
  },
  Utilities: {
    Charset: { UTF_8: 'UTF-8' },
    DigestAlgorithm: { SHA_256: 'SHA_256' },
    computeDigest: (_algorithm, value) => toSignedBytes(crypto.createHash('sha256').update(String(value)).digest()),
    computeHmacSha256Signature: (value, secret) => toSignedBytes(crypto.createHmac('sha256', String(secret)).update(String(value)).digest()),
    base64EncodeWebSafe: (value) => base64WebSafe(typeof value === 'string' ? Buffer.from(value) : Buffer.from(value.map((byte) => byte < 0 ? byte + 256 : byte))),
    base64DecodeWebSafe: (value) => [...Buffer.from(value, 'base64url')],
    newBlob: (bytes) => ({ getDataAsString: () => Buffer.from(bytes).toString('utf8') }),
    getUuid: () => crypto.randomUUID()
  }
};

vm.createContext(sandbox);
const serverSource = fs.readFileSync(new URL('../code.gs', import.meta.url), 'utf8');
// 画面の中身は src/app.jsx（原本）にある。2026-08-28 まで index.html に
// 直に書いてあったが、JSX の事前ビルドを入れたときに移した。
// index.html を読んだままにすると、差し込みだけの 73 行を見ることになり、
// 「文言が消えた」と誤って落ちる。
const appSource = fs.readFileSync(new URL('../src/app.jsx', import.meta.url), 'utf8');
const vendorSource = fs.readFileSync(new URL('../vendor.html', import.meta.url), 'utf8');
const pwaSource = fs.readFileSync(new URL('../pwa/index.html', import.meta.url), 'utf8');
vm.runInContext(serverSource, sandbox, { filename: 'code.gs' });

const teacher = sandbox.getActiveUser_();
const tenant = {
  classCode: '7K3M9P2R',
  spreadsheetId: 'sheet-1',
  folderId: 'folder-1',
  ownerHash: teacher.emailHash,
  domain: teacher.domain
};
scriptProperties.set('TENANT_' + tenant.classCode, JSON.stringify(tenant));

const teacherToken = sandbox.createContextToken_(tenant, 'teacher', teacher.emailHash);
assert.equal(sandbox.verifyContext_(teacherToken, 'teacher').tenant.spreadsheetId, 'sheet-1');

activeEmail = 'student@school.example.jp';
const student = sandbox.getActiveUser_();
const studentToken = sandbox.createContextToken_(tenant, 'student', student.emailHash);
assert.equal(sandbox.verifyContext_(studentToken).role, 'student');
assert.throws(() => sandbox.verifyContext_(studentToken, 'teacher'), /先生のみ/);

activeEmail = 'student@other-school.example.jp';
assert.throws(() => sandbox.verifyContext_(studentToken), /アカウントが変わりました|学校アカウント専用/);

activeEmail = 'student@school.example.jp';
const tamperedToken = teacherToken.slice(0, -1) + (teacherToken.endsWith('A') ? 'B' : 'A');
assert.throws(() => sandbox.verifyContext_(tamperedToken), /確認できません/);

assert.equal(sandbox.normalizeClassCode_(' 7k3m-9p2r '), '7K3M9P2R');
assert.equal(
  sandbox.buildStudentEntryUrl_('https://online-publisher-pro.giga-school.com/pwa/?source=pwa', '7K3M9P2R'),
  'https://online-publisher-pro.giga-school.com/pwa/?class=7K3M9P2R'
);
assert.equal(sandbox.buildStudentEntryUrl_('javascript:alert(1)', '7K3M9P2R'), '');
assert.equal(sandbox.safeCellText_('=IMPORTXML("x")', 100).startsWith("'="), true);
assert.equal(sandbox.isConsumerGoogleDomain_('gmail.com'), true);
assert.equal(sandbox.isConsumerGoogleDomain_('googlemail.com'), true);
assert.doesNotThrow(() => sandbox.assertSameDomain_('googlemail.com', 'gmail.com'));
assert.equal(
  sandbox.buildSpreadsheetUrl_({ spreadsheetId: 'sheet-1', spreadsheetResourceKey: 'key+1' }),
  'https://docs.google.com/spreadsheets/d/sheet-1/edit?resourcekey=key%2B1'
);

const sharingCalls = [];
const spreadsheetFile = {
  setSharing: (access, permission) => sharingCalls.push(['file', access, permission]),
  getResourceKey: () => 'sheet-key'
};
const imageFolder = {
  setSharing: (access, permission) => sharingCalls.push(['folder', access, permission]),
  getResourceKey: () => 'folder-key'
};
sandbox.DriveApp = {
  Access: { ANYONE_WITH_LINK: 'anyone-link', DOMAIN_WITH_LINK: 'domain-link' },
  Permission: { EDIT: 'edit' },
  getFileById: () => spreadsheetFile
};

const personalSharing = sandbox.shareTenantStorage_('sheet-1', imageFolder, 'gmail.com');
assert.deepEqual(sharingCalls, [
  ['file', 'anyone-link', 'edit'],
  ['folder', 'anyone-link', 'edit']
]);
assert.equal(personalSharing.spreadsheetResourceKey, 'sheet-key');
assert.equal(personalSharing.folderResourceKey, 'folder-key');
assert.equal(personalSharing.sharingMode, 'link');

assert.match(pwaSource, /searchParams\.set\('entry', location\.origin \+ location\.pathname\)/);
assert.match(appSource, /児童を招待/);
// QR は画面の中で作る（児童に配る URL を外部の QR 生成サービスへ送らない）。
// 以前は「cdnjs の qrcodejs を読んでいること」を見ていたが、自己ホストにしたので
// **取りこんだ実体が vendor に入っていること**を見る。
// ⚠️ 「外から読んでいない」だけを見ると、読むのをやめただけで QR が出なくなっても通る。
assert.match(vendorSource, /QRCode\.CorrectLevel/);
assert.doesNotMatch(appSource, /cdnjs\.cloudflare\.com|unpkg\.com|cdn\.jsdelivr\.net/);

// 公開アドレスの一番上（index.html をそのまま開いた人）は、入口の /pwa/ へ送る。
// ⚠️ 囲みの外に出ると、GAS の画面まで /pwa/ へ飛ばされ、だれもアプリを開けなくなる。
//    そこで、型紙を GAS と同じ順に読み、囲みの中が出力されないことまで見る。
const entrySource = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const onGas = entrySource.replace(/<\? if \(false\) \{ \?>[\s\S]*?<\? \} \?>/g, '');
assert.match(entrySource, /location\.replace\('pwa\/'\)/);
assert.doesNotMatch(onGas, /location\.replace/);
assert.doesNotMatch(onGas.replace(/<\?!?=[\s\S]*?\?>/g, ''), /<\?|\?>/, '差し込みのほかに、型紙の命令が残っている');

console.log('multi-tenant security tests: ok');
