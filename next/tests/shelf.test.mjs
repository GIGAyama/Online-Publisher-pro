/* 作品の一覧を端末にしまう係（src/shelf.js）。同じアプリを 2 つのタブで開いていても、作品が消えないことを確かめる。
 * タブ 1 つを Shelf 1 つに見立てて、同じ localStorage を読み書きさせる。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { normalizeDraft } from '../src/store.js';
import { Shelf } from '../src/shelf.js';
import { joinDesk } from '../src/sync.js';

const KEY = 'shuppan_pro_test_db', real = globalThis.localStorage;
const work = (id, content = id, o = {}) => normalizeDraft({ id, content, title: '題', name: 'さくら', status: 'draft', updatedTimestamp: 100, ...o });
/** 1 つのタブ。list は、そのタブが覚えている一覧 */
const tab = (join) => {
  const shelf = new Shelf(KEY, undefined, join), t = { shelf, list: shelf.load() };
  t.save = () => { const r = shelf.save(t.list); t.list = r.list; return r.ok; };
  t.put = (d) => { t.list = t.list.some((x) => x.id === d.id) ? t.list.map((x) => (x.id === d.id ? d : x)) : [d, ...t.list]; return t.save(); };
  t.drop = (id) => { t.list = t.list.filter((x) => x.id !== id); return t.save(); };
  t.look = () => { const l = shelf.pull(t.list); if (l) t.list = l; };
  t.texts = () => Object.fromEntries(t.list.map((d) => [d.id, d.content]));
  return t;
};
const stored = () => Object.fromEntries(JSON.parse(real.getItem(KEY)).map((d) => [d.id, d.content]));
const fresh = (list = []) => { globalThis.localStorage = real; real.removeItem(KEY); real.removeItem(`${KEY}_gone`); if (list.length) real.setItem(KEY, JSON.stringify(list)); };

test('古いタブで書いても、新しいタブで増えた作品は消えない', () => {
  fresh([work('a')]); const old = tab(), now = tab();
  now.put(work('b', '新しいタブで書いた')); old.put(work('a', '古いタブで書いた', { updatedTimestamp: 200 }));
  assert.deepEqual(stored(), { b: '新しいタブで書いた', a: '古いタブで書いた' }); assert.deepEqual(old.texts(), stored());
  now.look(); assert.deepEqual(now.texts(), stored());
});

test('両方のタブで同じ作品を書いたら、あとで書いた文と、あとで入った赤ペンが残る', () => {
  fresh([work('a', 'はじめ')]); const x = tab(), y = tab();
  x.put(work('a', 'x で書いた', { updatedTimestamp: 200 })); y.list = [work('a', 'y で書いた', { updatedTimestamp: 300 })]; y.save();
  assert.deepEqual(stored(), { a: 'y で書いた' });
  x.look(); x.put({ ...x.list[0], status: 'rework', note: 'よく書けました', returnedAt: 400, teacherAt: 400 });
  y.list = [{ ...y.list[0], content: 'y のつづき', updatedTimestamp: 500 }]; y.save();
  assert.deepEqual([y.list[0].content, y.list[0].note, y.list[0].status], ['y のつづき', 'よく書けました', 'rework']);
});

test('先生の 2 つのタブ：片方で前の文を「完了」にしているあいだに、もう片方に新しい文が提出されたら、「提出」のまま', () => {
  const sent = { status: 'submitted' }, done = { status: 'completed', note: 'よく書けました', returnedAt: 400, teacherAt: 400 };
  for (const first of ['x', 'y']) {
    fresh([work('a', '前の文', sent)]); const x = tab(joinDesk), y = tab(joinDesk), close = () => x.put({ ...x.list[0], ...done }), come = () => y.put(work('a', '出し直した文', { ...sent, updatedTimestamp: 300 }));
    if (first === 'x') { close(); come(); x.look(); } else { come(); close(); y.look(); }
    for (const t of [x, y]) assert.deepEqual([t.list[0].content, t.list[0].status, t.list[0].note], ['出し直した文', 'submitted', 'よく書けました'], first);
  }
});

test('消した作品は、ほかのタブが何かしまっても、もどってこない。「もどす」を押したら、もどる', () => {
  fresh([work('a'), work('b')]); const x = tab(), y = tab(), a = x.list.find((d) => d.id === 'a');
  x.drop('a'); y.put(work('c')); assert.deepEqual(Object.keys(stored()).sort(), ['b', 'c']); assert.deepEqual(Object.keys(y.texts()).sort(), ['b', 'c']);
  x.look(); x.put(a); y.look(); assert.deepEqual(Object.keys(y.texts()).sort(), ['a', 'b', 'c']);
  y.put(work('d')); assert.deepEqual(Object.keys(stored()).sort(), ['a', 'b', 'c', 'd']);
});

test('消したはずの作品を、ほかのタブで書いていたら、書いたものを残す', () => {
  fresh([work('a')]); const x = tab(), y = tab();
  x.drop('a'); y.put(work('a', 'つづきを書いた', { updatedTimestamp: 200 })); assert.deepEqual(stored(), { a: 'つづきを書いた' });
  x.look(); assert.deepEqual(x.texts(), stored());
});

test('前の版のまま開いているタブが、まるごと上書きしても、このタブの作品は残る', () => {
  fresh([work('a')]); const now = tab(), old = JSON.parse(real.getItem(KEY));
  now.put(work('b', '新しい版で書いた')); old[0].content = '前の版で書いた'; old[0].updatedTimestamp = 200; real.setItem(KEY, JSON.stringify(old));
  now.look(); assert.deepEqual(now.texts(), { a: '前の版で書いた', b: '新しい版で書いた' }); assert.equal(now.shelf.owed, true);
  now.save(); assert.deepEqual(stored(), now.texts()); assert.equal(now.shelf.owed, false);
});

test('端末の中身がこわれていても、消されていても、開いているタブの作品は手ばなさない', () => {
  for (const bad of ['{こわれた', '[null,3,"x"]', '{"a":1}', null]) {
    fresh([work('a')]); const t = tab(); if (bad === null) real.removeItem(KEY); else real.setItem(KEY, bad);
    t.look(); assert.deepEqual(t.texts(), { a: 'a' }); t.put(work('b')); assert.deepEqual(stored(), { b: 'b', a: 'a' });
  }
  fresh(); real.setItem(KEY, '[null,{"content":"番号の無い作品"}]'); const t = tab(); assert.equal(t.list.length, 1); t.save(); assert.equal(tab().list[0].id, t.list[0].id);
});

test('いっぱいでしまえないときは、しまえていないと返す。あきができたら、しまえる', () => {
  fresh([work('a')]); const t = tab(), other = tab(); let room = 0;
  globalThis.localStorage = { getItem: (k) => real.getItem(k), setItem: (k, v) => { if (v.length > room) throw new Error('QuotaExceededError'); real.setItem(k, v); }, removeItem: (k) => real.removeItem(k) };
  assert.equal(t.put(work('b')), false); assert.deepEqual(stored(), { a: 'a' }); assert.deepEqual(t.texts(), { b: 'b', a: 'a' });
  room = 1e6; other.put(work('c')); assert.equal(t.save(), true); assert.deepEqual(Object.keys(stored()).sort(), ['a', 'b', 'c']);
  globalThis.localStorage = { getItem() { throw new Error('使えない'); }, setItem() { throw new Error('使えない'); } };
  const none = tab(); assert.deepEqual(none.list, []); assert.equal(none.put(work('x')), false); assert.deepEqual(none.texts(), { x: 'x' }); fresh();
});

test('消した印は、およそ 1 年でなくなる（いつまでもたまらない）', () => {
  fresh([work('a'), work('b')]); real.setItem(`${KEY}_gone`, JSON.stringify({ old: Date.now() - 371 * 86400000, near: Date.now() - 300 * 86400000 }));
  tab().drop('a'); assert.deepEqual(Object.keys(JSON.parse(real.getItem(`${KEY}_gone`))).sort(), ['a', 'near']); fresh();
});

test('何百回かきまぜても、どちらのタブで書いたものも消えない', async () => {
  const { dice } = await import('./setup.mjs');
  for (let seed = 1; seed <= 40; seed++) {
    fresh(); const r = dice(seed), tabs = [tab(), tab(), tab()], want = new Map(); let at = 1000;
    for (let i = 0; i < 60; i++) {
      const t = tabs[Math.floor(r() * 3)], what = r();
      // 新しく書くのは、ほかのタブのことを知らないまま。直す・消すのは、いま見えているもの
      if (what < 0.35) { const id = `w${i}`; want.set(id, `${id} はじめ`); t.put(work(id, want.get(id), { updatedTimestamp: ++at })); continue; }
      t.look(); const d = t.list[Math.floor(r() * t.list.length)];
      if (d && what < 0.75) { want.set(d.id, `${d.id} ${i}`); t.put({ ...d, content: want.get(d.id), updatedTimestamp: ++at }); }
      else if (d && what < 0.85) { want.delete(d.id); t.drop(d.id); }
    }
    for (const t of tabs) { t.look(); assert.deepEqual(new Map(Object.entries(t.texts()).sort()), new Map([...want].sort()), `seed ${seed}`); }
    assert.deepEqual(new Map(Object.entries(stored()).sort()), new Map([...want].sort()));
  }
  fresh();
});
