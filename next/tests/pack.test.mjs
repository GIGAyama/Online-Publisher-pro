/* 絵も入ったファイル（src/pack.js）。作品を持ち帰る・控えを取る・学級文庫をくばる。どれも、読めなければ作品をなくす */
import test from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { dice } from './setup.mjs';
import { makePack, readPack, toBase64, fromBase64, PACK_APP } from '../src/pack.js';

const mark = (n) => String(n).padStart(64, '0');
const bytes = (n, seed = 1) => { const r = dice(seed), b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = Math.floor(r() * 256); return b.buffer; };
const box = { [mark(1)]: bytes(50000, 1), [mark(2)]: bytes(70001, 2), [mark(3)]: bytes(1, 3) };
const read = async (id) => (box[id] ? { mime: 'image/jpeg', data: box[id] } : null);
const open = async (parts) => { const pics = [], r = await readPack(new Blob(parts), async (p) => { pics.push(p); }); return r && { ...r, pics }; };
const WORK = { id: 'a', title: '「うみ」\n"引用"', content: '1 行め\n  ],\n"pics":[\n🌊', name: '𠮷田' };

test('絵を文字にして、もとにもどせる（どの長さでも）', () => {
  for (const n of [0, 1, 2, 3, 4, 0x5fff, 0x6000, 0x6001, 100000]) assert.deepEqual(new Uint8Array(fromBase64(toBase64(bytes(n)))), new Uint8Array(bytes(n)), String(n));
});

test('書き出して読みこむと、文も絵も、そのまま', async () => {
  const r = await open(await makePack({ kind: 'library', name: '3年1組 文庫' }, { drafts: [WORK, { id: 'b' }], books: [{ id: 'k', content: '本' }], pics: [mark(1), mark(9), mark(2), mark(3)] }, read));
  assert.equal(r.head.app, PACK_APP); assert.equal(r.head.kind, 'library'); assert.equal(r.head.name, '3年1組 文庫');
  assert.deepEqual(r.drafts, [WORK, { id: 'b' }]); assert.deepEqual(r.books, [{ id: 'k', content: '本' }]);
  assert.deepEqual(r.pics.map((p) => p.id), [mark(1), mark(2), mark(3)]);       // 読めなかった絵は、とばす
  for (const p of r.pics) assert.deepEqual(new Uint8Array(p.data), new Uint8Array(box[p.id]));
});

test('ふつうの JSON としても読める（ほかの道具で開ける）', async () => {
  const text = (await makePack({ kind: 'work' }, { drafts: [WORK], pics: [mark(3)] }, read)).join(''), x = JSON.parse(text);
  assert.deepEqual(x.drafts, [WORK]); assert.equal(x.pics.length, 1);
  const r = await open([JSON.stringify(x, null, 2)]);            // 行を組み直したもの
  assert.deepEqual(r.drafts, [WORK]); assert.equal(r.pics.length, 1); assert.equal(r.head.kind, 'work');
  assert.deepEqual((await open([text.replace(/\n/g, '\r\n')])).drafts, [WORK]);       // 改行の種類が変わったもの
});

test('長いファイルを、どこで区切って読んでも、文字がこわれない', async () => {
  const drafts = Array.from({ length: 300 }, (_, i) => ({ id: 'd' + i, content: '海🌊𠮷'.repeat(1500) + i })), r = await open(await makePack({ kind: 'backup' }, { drafts }, read));
  assert.equal(r.drafts.length, 300); assert.deepEqual(r.drafts[299], drafts[299]); assert.ok(!r.drafts.some((d) => d.content.includes('\ufffd')));
});

test('こわれたファイルは、読めないと分かる。絵 1 まいだけなら、とばして、文は読む', async () => {
  const text = (await makePack({ kind: 'work' }, { drafts: [WORK], pics: [mark(3), mark(1)] }, read)).join('');
  for (const bad of ['', 'こんにちは', '[]', '3', 'null', '{"head":{"app":"ほか"},\n"drafts":[\n\n],\n', text.replace('"app":"shuppan-pro"', '"app":"x"'), text.replace(/"id":"a"/, '"id":"a')]) assert.equal(await open([bad]), null, bad.slice(0, 40));
  const r = await open([text.replace('"data":"', '"data":"%%')]); assert.deepEqual(r.drafts, [WORK]); assert.deepEqual(r.pics.map((p) => p.id), [mark(1)]);
  const cut = await open([text.slice(0, text.length - 30000)]); assert.deepEqual(cut.drafts, [WORK]);       // とちゅうで切れたダウンロードでも、文は助かる
});

test('オンライン原稿用紙 Pro のファイルも読める', async () => {
  const one = await open([JSON.stringify(WORK)]); assert.deepEqual(one.drafts, [WORK]); assert.deepEqual(one.head, {});
  const many = await open([JSON.stringify({ drafts: [WORK, null, 3], phrases: ['いいね'] })]); assert.deepEqual(many.drafts, [WORK]); assert.deepEqual(many.data.phrases, ['いいね']);
});
