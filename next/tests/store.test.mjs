/* 端末にしまうものの形（src/store.js）と、あいことば（src/room.js） */
import test from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { normalizeDraft, normalizeSettings, normalizeClassInfo, addHistory, hasWriting, createEmptyDraft, safeParse, save, load } from '../src/store.js';
import { generateRoomCode, normalizeRoomCode, formatRoomCode, peerIdForRoomCode, ROOM_CODE_ALPHABET } from '../src/room.js';

test('こわれた作品でも、同じ形にそろえる（入力欄がこわれない）', () => {
  for (const raw of [null, 3, 'x', [], {}, { id: 5, title: null, content: undefined, status: 'なぞ', stamp: 'x', checks: 'a', memo: 3, paper: 'x', returnedAt: 'きのう' }]) {
    const d = normalizeDraft(raw);
    for (const k of ['id', 'title', 'class', 'name', 'content', 'note', 'stamp']) assert.equal(typeof d[k], 'string', k);
    assert.equal(d.status, 'draft'); assert.deepEqual(d.checks, []); assert.ok(d.id && !('memo' in d) && !('paper' in d) && !('returnedAt' in d));
  }
});

test('前の版の作品は、中身を変えずに読める', () => {
  const old = { id: 'x', title: '題', class: '3-1', name: 'な', content: '文', status: 'returned', correction: '{"baseText":"文","items":[]}', updatedAt: '2026/1/1', updatedTimestamp: 5, createdAt: '2026/1/1', peerId: 'p' };
  const d = normalizeDraft(old);
  for (const k of Object.keys(old)) assert.deepEqual(d[k], old[k], k);
});

test('設定は、決めた値だけを通す', () => {
  assert.deepEqual(normalizeSettings({ charsPerLine: 99, kinsokuMode: 'x', goal: -5, textSize: 'z', voiceRate: 9 }), { charsPerLine: 20, kinsokuMode: 'school', goal: 0, textSize: 'm', voiceRate: 1 });
  assert.equal(normalizeSettings({ kinsokuMode: 'oidashi' }).kinsokuMode, 'oidashi');
  assert.equal(normalizeSettings({ goal: '400' }).goal, 400);
  assert.deepEqual(normalizeClassInfo({ theme: 'あ'.repeat(500), goal: 300, paper: { charsPerLine: 15 } }), { theme: 'あ'.repeat(200), goal: 300, paper: { charsPerLine: 15, kinsokuMode: 'school' } });
  assert.deepEqual(normalizeClassInfo(null), { theme: '', goal: 0, paper: null });
});

test('前の文の控えは、10 まで・同じ文は 1 つ・空は入れない', () => {
  let h = [];
  for (let i = 0; i < 15; i++) h = addHistory(h, { id: 'a', at: i, text: '文' + i });
  assert.equal(h.length, 10); assert.equal(h[0].text, '文14');
  assert.equal(addHistory(h, { id: 'a', at: 99, text: '文10' }).filter((x) => x.text === '文10').length, 1);
  assert.equal(addHistory(h, { id: 'a', at: 99, text: '  ' }).length, 10);
  for (let i = 0; i < 20; i++) h = addHistory(h, { id: 'b' + i, at: i, text: 'あ'.repeat(10000) });
  assert.ok(h.reduce((n, x) => n + x.text.length, 0) <= 120000);
  assert.deepEqual(addHistory('こわれた', { id: 'a', at: 1, text: 'x' }).length, 1);
});

test('何も書いていない紙は、作品として残さない', () => {
  assert.equal(hasWriting(createEmptyDraft()), false);
  assert.equal(hasWriting(normalizeDraft({ memo: { a: 'メモ' } })), true);
});

test('しまったものを、読み出せる。こわれていたら、代わりのものを返す', () => {
  save('k', { a: 1 }); assert.deepEqual(load('k', null), { a: 1 });
  localStorage.setItem('k', '{'); assert.deepEqual(load('k', []), []); assert.equal(safeParse('null', 7), 7);
});

test('あいことば：見まちがえる字を使わない。小文字でも、「-」が無くても通る', () => {
  assert.ok(!/[01OIL]/.test(ROOM_CODE_ALPHABET));
  const seen = new Set(Array.from({ length: 300 }, () => generateRoomCode()));
  assert.equal(seen.size, 300);
  for (const c of seen) { assert.equal(c.length, 10); assert.equal(normalizeRoomCode(formatRoomCode(c).toLowerCase()), c); }
  assert.equal(normalizeRoomCode(' abc23 - km7pq '), 'ABC23KM7PQ'); assert.equal(formatRoomCode('abc23km7pq'), 'ABC23-KM7PQ'); assert.equal(peerIdForRoomCode('abc23-km7pq'), 'shuppan-pro-ABC23KM7PQ');
});
