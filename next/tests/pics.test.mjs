/* さし絵の中身を、しまう・渡す・受けとるところ（src/pics.js） */
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { Pics, PicMail, Turns, memoryBox, markOf, mimeOf, lineClear, PIC_BYTES } from '../src/pics.js';

const tick = async (n = 30) => { for (let i = 0; i < n; i++) await new Promise((ok) => setImmediate(ok)); };
/** そうなるまで待つ（印を作るのは、べつの糸の仕事なので、回数では決められない） */
const until = async (fn) => { for (let i = 0; i < 20000 && !fn(); i++) await tick(1); await tick(3); };
/** 中身のちがう、にせの JPEG */
const jpeg = async (n, size = 400) => { const b = new Uint8Array(size).fill(n); b.set([0xff, 0xd8, 0xff]); return { id: await markOf(b.buffer), mime: 'image/jpeg', data: b.buffer }; };
const store = (o) => { let n = 0; return new Pics(Promise.resolve(memoryBox()), { url: () => 'u' + ++n, ...o }); };
/** 先生と児童の、線の両はし。net.up = false で切れる。change(m) で、とちゅうで中身を変える */
const pair = (from, to, { mayGive = () => true, change = (m) => m, patience = 1000 } = {}) => {
  const net = { up: true, sent: [], drop: null }, log = [];
  const link = (get) => (m) => { if (!net.up) return false; net.sent.push(m); if (!(net.drop && net.drop(m))) setImmediate(() => get().receive(change(m))); return true; };
  const a = new PicMail({ send: link(() => b), take: (r) => to.add(r), give: (id, small) => (small ? to.smallOf(id) : to.get(id)), done: (id, how) => log.push([id, how]), patience });
  const b = new PicMail({ send: link(() => a), take: (r) => from.add(r), give: async (id, small) => (mayGive(id) ? (small ? from.smallOf(id) : from.get(id)) : null), patience });
  return { net, a, b, log };
};

test('絵のふりをした、ほかのものを見分ける', async () => {
  const of = (...v) => mimeOf(new Uint8Array(v).buffer);
  assert.equal(of(0xff, 0xd8, 0xff, 0xe0), 'image/jpeg'); assert.equal(of(0x89, 0x50, 0x4e, 0x47), 'image/png'); assert.equal(of(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50), 'image/webp');
  assert.equal(mimeOf(new TextEncoder().encode('<svg onload="alert(1)">').buffer), ''); assert.equal(mimeOf(new TextEncoder().encode('<html>').buffer), ''); assert.equal(of(), ''); assert.equal(of(0xff), '');
});

test('足りない絵を、たのんで、受けとって、しまう。つないで読むだけの本の絵は、しまわない', async () => {
  const from = store(), to = store(), p = await jpeg(1), { a, log } = pair(from, to);
  await from.add(p); assert.deepEqual(await to.missing([p.id]), [p.id]);
  a.need([p.id, p.id, 'x', null]); await until(() => log.length);
  assert.deepEqual(log, [[p.id, 'ok']]); assert.deepEqual(await to.missing([p.id]), []); assert.deepEqual(new Uint8Array((await to.get(p.id)).data), new Uint8Array(p.data));
  const q = await jpeg(2), box = memoryBox(), view = new Pics(Promise.resolve(box), { url: () => 'u' });
  await view.add(q, false); assert.equal(await view.has(q.id), true); assert.deepEqual(await box.keys('pics'), []);
});

test('とちゅうで変わった絵・大きすぎる絵・たのんでいない絵は、受けとらない', async () => {
  const from = store(), p = await jpeg(1), big = await jpeg(3, PIC_BYTES + 1), other = await jpeg(4);
  for (const change of [(m) => (m.type === 'pic' ? { ...m, data: other.data } : m), (m) => (m.type === 'pic' ? { ...m, data: 'x' } : m), (m) => (m.type === 'pic' ? { ...m, data: new TextEncoder().encode('<svg/>').buffer } : m)]) {
    const to = store(), { a, log } = pair(from, to, { change }); await from.add(p);
    a.need([p.id]); await until(() => log.length); assert.deepEqual(log, [[p.id, 'bad']]); assert.equal(await to.has(p.id), false);
  }
  const to = store(), { a, log } = pair(from, to); await from.add(big);
  a.need([big.id]); await until(() => log.length); assert.deepEqual(log, [[big.id, 'bad']]);
  a.receive({ type: 'pic', id: other.id, mime: 'image/jpeg', data: other.data }); await tick(); assert.equal(await to.has(other.id), false);
});

test('見せてよい絵だけを渡す（印を知っていても、ほかの子の絵はもらえない）', async () => {
  const from = store(), to = store(), p = await jpeg(1), { a, log } = pair(from, to, { mayGive: () => false }); await from.add(p);
  a.need([p.id]); await until(() => log.length); assert.deepEqual(log, [[p.id, 'none']]); assert.equal(await to.has(p.id), false);
});

test('とちゅうで線が切れても、つなぎ直したら、つづきをたのむ', async () => {
  const from = store(), to = store(), p = await jpeg(1), { net, a, log } = pair(from, to); await from.add(p);
  net.up = false; a.need([p.id]); await tick(); assert.deepEqual(log, []);
  net.up = true; a.again(); await until(() => log.length); assert.deepEqual(log, [[p.id, 'ok']]);
});

test('来ないときは、3 回まで たのみ直して、あきらめる', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const from = store(), to = store(), p = await jpeg(1), { net, a, log } = pair(from, to, { patience: 1000 }); await from.add(p);
    net.drop = (m) => m.type === 'pic'; a.need([p.id]);
    for (let i = 0; i < 4; i++) { await tick(); mock.timers.tick(1001); }
    await tick(); assert.deepEqual(log, [[p.id, 'late']]); assert.equal(net.sent.filter((m) => m.type === 'want').length, 3);
    net.drop = null; a.need([p.id]); await until(() => log.length > 1); assert.deepEqual(log[1], [p.id, 'ok']);      // あとで、もう一度たのめる
  } finally { mock.timers.reset(); }
});

test('部屋を出たら、待っていたものは「切れた」で終わる（いつまでも待たない）', async () => {
  const from = store(), to = store(), p = await jpeg(1), { net, a, log } = pair(from, to); net.up = false; a.need([p.id]); await tick(); a.stop(); await tick(); assert.deepEqual(log, [[p.id, 'gone']]);
});

test('順番待ち：いちどに決めた数まで。1 つがだめでも、つぎへ進む', async () => {
  const t = new Turns(2); let now = 0, most = 0; const done = [];
  const job = (i) => async () => { now++; most = Math.max(most, now); await tick(2); now--; if (i === 1) throw new Error('だめ'); done.push(i); return i; };
  const r = await Promise.all([0, 1, 2, 3, 4].map((i) => t.run(job(i))));
  assert.equal(most, 2); assert.deepEqual(r, [0, null, 2, 3, 4]); assert.deepEqual(done, [0, 2, 3, 4]);
});

test('しまえなくても、この時間は見られる。いっぱいだと分かる', async () => {
  const box = { ...memoryBox(), put: async () => { throw new Error('QuotaExceeded'); } }, pics = new Pics(Promise.resolve(box), { url: () => 'u' }), p = await jpeg(1);
  assert.equal(await pics.add(p), false); assert.equal(pics.full, true); assert.equal(await pics.has(p.id), true); assert.ok((await pics.get(p.id)).data);
});

test('画面に出しているところへ、絵が来たことを知らせる。無いときは、たのむ', async () => {
  const pics = store(), p = await jpeg(1), asked = []; let told = 0; pics.askers.add((id, small) => asked.push([id, small]));
  const off = pics.watch(p.id, () => told++); await pics.load(p.id, true); assert.deepEqual(asked, [[p.id, true]]);
  await pics.load(p.id, false); await pics.load(p.id, true); assert.deepEqual(asked.slice(1), [[p.id, false], [p.id, false]]);      // 大きい絵がほしいところが 1 つでもあれば、大きい絵
  await pics.add(p); assert.ok(told >= 1); assert.ok(pics.at(p.id)); off();
  const q = await jpeg(2); await pics.add(q); assert.equal(pics.at(q.id), '');       // だれも見ていない絵は、画面用のアドレスを作らない（大きなファイルで、ためこまない）
});

test('使っていない絵だけを片づける。入れたばかりのものは残す', async () => {
  const pics = store(), a = await jpeg(1), b = await jpeg(2), c = await jpeg(3), day = 86400000, now = Date.now();
  for (const x of [a, b, c]) await pics.add(x);
  assert.equal(await pics.sweep(new Set([a.id]), now), 0);      // 1 日たつまでは、だれの絵も消さない
  assert.equal(await pics.sweep(new Set([a.id]), now + day * 2), 2); assert.equal(await pics.has(a.id), true); assert.equal(await pics.has(b.id), false);
});

test('小さい絵は、1 度だけ作って使い回す', async () => {
  let n = 0; const pics = store({ shrink: async (r) => { n++; return r.data; } }), p = await jpeg(1); await pics.add(p);
  await Promise.all(Array.from({ length: 40 }, () => pics.smallOf(p.id))); assert.equal(n, 1);
  assert.equal(await pics.smallOf('0'.repeat(64)), null); const q = await jpeg(2); assert.equal(await pics.smallOf(q.id), null); await pics.add(q); assert.ok(await pics.smallOf(q.id));       // 無かった絵が、あとで来たとき
});

test('送りきるまで待つ：線が、まだかかえているかを見る', () => {
  assert.equal(lineClear(null), true); assert.equal(lineClear({ bufferSize: 0, dataChannel: { readyState: 'open', bufferedAmount: 0 } }), true);
  assert.equal(lineClear({ bufferSize: 3, dataChannel: { readyState: 'open', bufferedAmount: 0 } }), false); assert.equal(lineClear({ bufferSize: 0, dataChannel: { readyState: 'open', bufferedAmount: 1e6 } }), false);
  assert.equal(lineClear({ bufferSize: 3, dataChannel: { readyState: 'closed', bufferedAmount: 1e6 } }), true);
});

test('いちどにたくさんたのまれても、みんなの 1 まいめを先に渡す（1 人ぶんを渡しきるまで、ほかの人を待たせない）', async () => {
  const gives = new Turns(1), order = [], mail = (who) => new PicMail({ gives, send: (m) => { order.push(who + m.id.slice(-1)); return true; }, give: async () => ({ mime: 'image/jpeg', data: new ArrayBuffer(4) }) }), id = (n) => String(n).padStart(64, '0');
  const a = mail('A'), b = mail('B'), c = mail('C');
  for (const m of [a, b, c]) m.receive({ type: 'want', pics: [id(1), id(2), id(3)], small: false });
  await until(() => order.length === 9); assert.deepEqual(order, ['A1', 'B1', 'C1', 'A2', 'B2', 'C2', 'A3', 'B3', 'C3']);
});
