/* 先生と児童をつなぐ部品（src/peer.js）。本物の通信はせず、仲だちのサーバーと回線をまねた、小さな代わりでためす。
 * 時計もまねる（つなぎ直しは、何秒も間をあけるため）。 */
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
import { RoomHost, RoomGuest } from '../src/peer.js';

/** 代わりの PeerJS。net.up = false で、仲だちのサーバーが落ちたことになる（net.mute も true なら、エラーさえ返ってこない）
 *  net.deaf … 返事を作れずに終わる回数（先生の端末）　net.trip … 呼びかけを作れずに終わる回数（児童の端末）　net.stuck … 返事は来るのに、線が通らない　net.late … 返事が届くまでの時間
 *  ⚠️ 知らせる順番は、本物（1.5.2）に合わせてある：だめだったとき、先に error を知らせて、そのあとで destroy する。
 *     ここが逆だと、「まだ一度も開けていない」の見分けがこわれていても、この検査は通ってしまう */
const network = () => {
  const net = { up: true, ids: new Map(), all: new Set(), n: 0, calls: 0, deaf: 0, trip: 0, stuck: false, late: 10, cut() { net.up = false; for (const p of net.all) p.offline(); } };
  class Hub { constructor() { this.h = {}; } on(e, f) { (this.h[e] = this.h[e] || []).push(f); return this; } emit(e, ...a) { for (const f of this.h[e] || []) f(...a); } }
  class Conn extends Hub {
    constructor(peer, metadata) { super(); this.peer = peer; this.metadata = metadata; this.open = false; }
    send(d) { if (!this.open) throw new Error('閉じている'); const o = this.other, s = JSON.stringify(d); setTimeout(() => o.open && o.emit('data', JSON.parse(s)), 5); }
    close() { this.dead = true; if (!this.open) return; this.open = false; const o = this.other; setTimeout(() => { if (o.open) { o.open = false; o.emit('close'); } }, 5); this.emit('close'); }
  }
  net.Peer = class extends Hub {
    constructor(id) { super(); net.n++; this.id = id || 'guest-' + net.n; this.last = null; this.open = false; this.disconnected = false; this.destroyed = false; this.conns = []; net.all.add(this); this.enter(); }
    enter() {
      setTimeout(() => {
        if (this.destroyed || this.disconnected) return;
        if (!net.up) { if (!net.mute) this.abort('network'); return; }
        if (net.ids.has(this.id) && net.ids.get(this.id) !== this) { this.abort('unavailable-id'); return; }
        net.ids.set(this.id, this); this.open = true; this.emit('open', this.id);
      }, 10);
    }
    abort(type) { this.emit('error', { type }); if (this.last) this.disconnect(); else this.destroy(); }
    disconnect() { if (this.disconnected) return; if (net.ids.get(this.id) === this && !net.stale) net.ids.delete(this.id); this.last = this.id; this.id = null; this.disconnected = true; this.open = false; this.emit('disconnected', this.last); }
    reconnect() { this.disconnected = false; this.id = this.last; this.enter(); }
    offline() { if (this.destroyed || this.disconnected) return; this.emit('error', { type: 'network' }); this.disconnect(); }
    connect(id, o) {
      if (this.disconnected || this.destroyed) return undefined;
      const a = new Conn(id, o.metadata), b = new Conn(this.id, o.metadata); a.other = b; b.other = a; this.conns.push(a); net.calls++; a.peerConnection = { signalingState: 'stable' };
      if (net.trip > 0) { net.trip--; setTimeout(() => this.emit('error', { type: 'webrtc' }), 5); return a; }
      a.peerConnection.signalingState = 'have-local-offer';
      setTimeout(() => { const t = net.ids.get(id); if (!t || t.destroyed) { this.emit('error', { type: 'peer-unavailable' }); return; }       // もういない相手（サーバーに名前だけ残っている）は、返事をしない
        if (net.deaf > 0) { net.deaf--; return; }
        a.peerConnection.signalingState = 'stable'; if (net.stuck) return;
        if (a.dead) return; t.conns.push(b); t.emit('connection', b); a.open = b.open = true; b.emit('open'); a.emit('open'); }, net.late);
      return a;
    }
    destroy() { if (this.destroyed) return; this.disconnect(); for (const c of this.conns) c.close(); this.destroyed = true; net.all.delete(this); this.emit('close'); }
  };
  return net;
};
const scene = (t, more = {}) => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_000_000 });
  t.after(() => mock.timers.reset());
  const net = network(), log = { room: [], guests: [], got: [], state: [], back: [] };
  const host = new RoomHost({ Peer: net.Peer, onRoom: (x) => log.room.push(x), onGuests: (x) => log.guests.push(x), onMessage: (m, g) => log.got.push([m.type, g.key]), hello: () => ({ type: 'room', v: 2 }), ...more });
  const guest = (id = 'c1') => new RoomGuest({ Peer: net.Peer, clientId: id, onState: (x) => log.state.push(x), onMessage: (m) => log.back.push(m.type), greet: () => [{ type: 'sync_request', clientId: id }] });
  return { net, host, guest, log, wait: (ms) => { for (let i = 0; i < ms; i += 50) mock.timers.tick(50); }, last: (l) => l[l.length - 1] };
};

test('あいことばで入ると、つながって、あいさつが届く', (t) => {
  const { host, guest, log, wait, last } = scene(t); host.open(); wait(100);
  assert.equal(last(log.room).state, 'open'); assert.match(last(log.room).code, /^[A-HJKMNP-Z2-9]{10}$/);
  const g = guest(); g.join(host.code.toLowerCase()); wait(200);
  assert.equal(g.state, 'on'); assert.deepEqual(log.got, [['sync_request', 'c1']]); assert.deepEqual(log.back, ['room']); assert.deepEqual(last(log.guests), [{ key: 'c1', v: 2 }]);
  assert.equal(host.send('c1', { type: 'return' }), true); wait(50); assert.equal(last(log.back), 'return');
});

test('あいことばをまちがえたら、わけを知らせて止まる（ずっとためし続けない）', (t) => {
  const { net, guest, log, wait, last } = scene(t); const g = guest(); g.join('ABCDEFGHJK'); wait(300);
  assert.equal(last(log.state).state, 'off'); assert.equal(last(log.state).why, 'nobody');
  const n = net.n; wait(60000); assert.equal(net.n, n);
});

test('先生の端末のブラウザが返事を作れなかったら、5 秒で自分からかけ直して、つながる（15 秒待たせて「学校のネットワークが」と言わない）', (t) => {
  const { net, host, guest, log, wait, last } = scene(t); host.open(); wait(100);
  net.deaf = 1; const g = guest(); g.join(host.code); wait(4800); assert.equal(g.state, 'calling'); assert.equal(net.calls, 1);
  wait(400); assert.equal(g.state, 'on'); assert.equal(net.calls, 2); assert.deepEqual(log.got, [['sync_request', 'c1']]); assert.equal(last(log.guests).length, 1); assert.ok(!log.state.some(s => s.why));
  wait(20000); assert.equal(g.state, 'on'); assert.equal(net.calls, 2);      // つながったあとで、かけ直さない
});
test('かけ直しても返事が無ければ、そこから 15 秒で、わけを知らせて止まる。返事は来ていて線が通らないだけなら、かけ直さない', (t) => {
  const { net, host, guest, log, wait, last } = scene(t); host.open(); wait(100);
  net.deaf = 9; const g = guest(); g.join(host.code); wait(19900); assert.equal(g.state, 'calling'); wait(300); assert.equal(last(log.state).state, 'off'); assert.equal(last(log.state).why, 'silent'); assert.equal(net.calls, 2);
  net.deaf = 0; net.stuck = true; g.join(host.code); wait(15200); assert.equal(last(log.state).why, 'silent'); assert.equal(net.calls, 3);
  net.stuck = false; g.join(host.code); wait(200); assert.equal(g.state, 'on');      // もう一度おせば、つながる
});
test('仲だちのサーバーとのやりとりが遅いだけのときも、かけ直したせいで、間に合わなくならない', (t) => {
  for (const late of [4000, 8000, 11000, 14000]) { const { net, host, guest, log, wait } = scene(t); host.open(); wait(100); net.late = late; const g = guest(); g.join(host.code); wait(late + 5300); assert.equal(g.state, 'on', `${late}ミリ秒`); assert.ok(!log.state.some(s => s.why)); mock.timers.reset(); }
});
test('児童の端末のブラウザが呼びかけを作れなかったら、すぐに新しい線でかけ直す。なんどやってもだめなら、知らせて止まる', (t) => {
  const { net, host, guest, log, wait, last } = scene(t); host.open(); wait(100);
  net.trip = 2; const g = guest(); g.join(host.code); wait(200); assert.equal(g.state, 'on'); assert.equal(net.calls, 3);
  g.leave(); net.trip = 99; net.calls = 0; g.join(host.code); wait(300); assert.equal(last(log.state).state, 'off'); assert.equal(last(log.state).why, 'net'); assert.equal(net.calls, 3); wait(60000); assert.equal(net.calls, 3);
});

test('仲だちのサーバーに届かないときは、わけを 1 回だけ知らせて、ためし続ける。届いたら、部屋が開く', (t) => {
  const { net, host, log, wait, last } = scene(t); net.up = false; host.open(); const code = host.code; wait(200);
  assert.deepEqual([last(log.room).state, last(log.room).why], ['opening', '']); wait(60000);
  assert.deepEqual(log.room.filter((x) => x.why), [{ state: 'opening', code, why: 'net', changed: false }]);
  net.up = true; wait(45000); assert.deepEqual([last(log.room).state, last(log.room).why, last(log.room).code], ['open', '', code]);
  assert.equal([...net.all].length, 1);       // ためしたぶんは、残さない
});

test('通信が止められて、エラーさえ返ってこないときも、12 秒でわけを知らせる', (t) => {
  const { net, host, log, wait, last } = scene(t); net.up = false; net.mute = true; host.open(); wait(11000); assert.equal(last(log.room).why, ''); wait(2000); assert.deepEqual([last(log.room).state, last(log.room).why], ['opening', 'net']);
  host.close(); wait(100); assert.equal(last(log.room).state, 'off'); wait(60000); assert.equal(last(log.room).state, 'off');
});

test('前のあいことばが、ずっと使えないときは、新しいあいことばで開いて、変わったことを知らせる', (t) => {
  const { net, host, log, wait, last } = scene(t); net.ids.set('shuppan-pro-ABCDEFGHJK', {}); host.open('ABCDEFGHJK'); wait(20000); assert.equal(host.code, 'ABCDEFGHJK'); assert.equal(last(log.room).why, '');
  wait(20000); assert.equal(last(log.room).state, 'open'); assert.equal(last(log.room).changed, true); assert.notEqual(host.code, 'ABCDEFGHJK');
});

test('先生がページを開き直しても、同じあいことばで、児童は自分でもどってくる', (t) => {
  const { net, host, guest, log, wait } = scene(t); host.open(); wait(100); const code = host.code, g = guest(); g.join(code); wait(200);
  net.stale = true; host.close(true); wait(100); assert.equal(g.state, 'again');                // サーバーには、前の自分がまだ残っている
  host.open(code); wait(3000); net.stale = false; net.ids.delete('shuppan-pro-' + code); wait(40000);
  assert.equal(host.code, code); assert.equal(host.state, 'open'); assert.equal(host.changed, false); assert.equal(g.state, 'on'); assert.equal(log.got.length, 2);
});

test('先生が部屋を閉じたら、児童はつなぎ直そうとしない', (t) => {
  const { net, host, guest, log, wait, last } = scene(t); host.open(); wait(100); const g = guest(); g.join(host.code); wait(200);
  host.close(); wait(1000); assert.deepEqual([last(log.state).state, last(log.state).why], ['off', 'closed']);
  const n = net.n; wait(60000); assert.equal(net.n, n); assert.equal(last(log.room).state, 'off');
});

test('仲だちのサーバーが落ちても、つながっている児童はそのまま。もどれば、新しい児童も入れる', (t) => {
  const { net, host, guest, wait } = scene(t); host.open(); wait(100); const code = host.code, a = guest('a'); a.join(code); wait(200);
  net.cut(); wait(5000); assert.equal(a.state, 'on'); assert.equal(host.has('a'), true); assert.equal(a.send({ type: 'submission', data: {} }), true);
  net.up = true; wait(45000); const b = guest('b'); b.join(code); wait(300); assert.equal(b.state, 'on'); assert.equal(host.code, code);
});

test('ふたを閉じた Chromebook：返事がなくなったら切れたとみなし、先生の一覧からも外れる', (t) => {
  const { host, guest, log, wait, last } = scene(t); host.open(); wait(100); const g = guest(); g.join(host.code); wait(200);
  g.conn.other.send = () => {}; g.conn.send = () => {};           // どちらの字も届かない
  wait(70000); assert.notEqual(g.state, 'off'); assert.ok(log.state.some((x) => x.state === 'again' && x.why === 'lost') || g.state === 'again');
  wait(40000); assert.equal(g.state, 'on'); assert.equal(last(log.guests).length, 1);
});

test('いつからつながっているかは、つなぎ直したときだけ変わる（つながっていないあいだに返したものかを、これで見分ける）', (t) => {
  const { host, guest, wait } = scene(t), at = () => host.guests.get('c1').since; host.open(); wait(100); const g = guest(); g.join(host.code); wait(200);
  const first = at(); assert.ok(first > 1_000_000 && first <= Date.now()); wait(60000); assert.equal(at(), first); assert.ok(host.guests.get('c1').at > first + 30000);
  g.conn.other.close(); wait(20000); assert.equal(g.state, 'on'); assert.ok(at() > first + 60000);
});
test('児童の端末が「もういない」とみるのは、1 分たってから。つなぎ直せていないだけかもしれないあいだは、まだ', (t) => {
  let beats = 0; const { net, host, guest, wait } = scene(t, { onBeat: () => beats++ }), gone = () => host.away('c1'), minute = () => { wait(59000); assert.equal(gone(), false); wait(1500); assert.equal(gone(), true); };
  assert.equal(gone(), false); host.open(); wait(50); const code = host.code; minute(); assert.equal(beats, 4);      // 部屋を開いてから
  const g = guest(); g.join(code); wait(200); assert.equal(gone(), false); wait(90000); assert.equal(gone(), false); assert.equal(host.away('c2'), true);      // つながっているあいだは、いる。一度も来ていない端末は、いない
  g.leave(); wait(50); minute();                                                                // 切れてから
  const p = new net.Peer(); wait(50); p.connect('shuppan-pro-' + code, { metadata: { clientId: 'c1', v: 2 } }); wait(100); assert.ok(host.has('c1'));
  while (host.guests.size) { assert.equal(gone(), false); wait(50); } minute();                  // だまっていなくなった。返事がないと分かってから
  net.cut(); wait(50); assert.equal(gone(), false); wait(90000); assert.equal(gone(), false);      // 仲だちのサーバーと切れているあいだは、だれも入ってこられない
  net.up = true; while (host.peer.disconnected || !host.peer.open) wait(50); minute();          // もどってから
  mock.timers.tick(600000); assert.equal(gone(), false); minute();                              // 先生の端末が眠っていた
  host.close(true); assert.equal(gone(), false); host.open(code); wait(50); minute();             // ページを開き直した
  beats = 0; host.close(); assert.equal(gone(), false); wait(60000); assert.equal(beats, 0);
});

test('同じ児童が 2 つの線でつながっても、1 人として数える', (t) => {
  const { host, guest, log, wait, last } = scene(t); host.open(); wait(100); guest('same').join(host.code); wait(200); guest('same').join(host.code); wait(200);
  assert.deepEqual(last(log.guests), [{ key: 'same', v: 2 }]);
});

test('同じ児童が 2 つのタブを開いても、取り合いにならない。見ているほうのタブが、つながる', (t) => {
  const { net, host, guest, log, wait, last } = scene(t); host.open(); wait(100);
  const a = guest('same'); a.join(host.code); wait(200); const b = guest('same'); b.join(host.code); wait(1000);
  assert.deepEqual([a.state, b.state], ['off', 'on']); assert.deepEqual(log.state.filter((x) => x.why), [{ state: 'off', code: host.code, why: 'moved' }]);
  const n = net.n; wait(120000); assert.equal(net.n, n); assert.equal(b.state, 'on');           // 前のタブは、勝手にはつなぎ直さない
  a.nudge(); wait(1000); assert.deepEqual([a.state, b.state], ['on', 'off']); assert.equal(last(log.guests).length, 1);       // 前のタブを見に来た
  b.leave(); b.nudge(); wait(1000); assert.deepEqual([a.state, b.state], ['on', 'off']);           // 「やめる」をおしたら、もどらない
});

test('前の版の児童（名札が無い）は、あいさつの中の名前で覚える', (t) => {
  const { net, host, log, wait, last } = scene(t); host.open(); wait(100);
  const p = new net.Peer(); wait(50); const c = p.connect('shuppan-pro-' + host.code, {}); wait(50); c.send({ type: 'sync_request', clientId: 'old-1', draftsInfo: {} }); wait(50);
  assert.deepEqual(last(log.guests), [{ key: 'old-1', v: 1 }]); assert.equal(host.send('old-1', { type: 'return' }), true);
});

test('名札や、あいさつの中の名前は、60 字まで。字でないものは、名前にしない（その字のまま、作品 1 つずつに書きこまれるため）', (t) => {
  const { net, host, log, wait, last } = scene(t); host.open(); wait(100); const enter = (metadata) => { const p = new net.Peer(); wait(50); const c = p.connect('shuppan-pro-' + host.code, { metadata }); wait(50); return [p.id, c]; }, name = () => last(last(log.guests)).key;
  enter({ clientId: 'な'.repeat(9999), v: 2 }); assert.equal(name(), 'な'.repeat(60));
  for (const clientId of [{ toString: 1 }, 5, '']) { const [id, c] = enter({ clientId, v: 2 }); assert.equal(name(), id); c.send({ type: 'sync_request', clientId }); wait(50); assert.equal(name(), id); }
  const [, c] = enter({}); c.send({ type: 'sync_request', clientId: 'ま'.repeat(9999) }); wait(50); assert.equal(name(), 'ま'.repeat(60));
});

test('提出には、前の版の先生が返すときに使う番号（peerId）をつける', (t) => {
  let seen; const { net, host, guest, wait } = scene(t, { onMessage: (m) => { if (m.type === 'submission') seen = m.data; } }); host.open(); wait(100); const g = guest(); g.join(host.code); wait(200);
  const me = g.peer.id; g.send({ type: 'submission', data: { id: 'w' } }); wait(50); assert.deepEqual(seen, { id: 'w', peerId: me });
  // 仲だちのサーバーとだけ切れると、PeerJS の id は空になる。そのあとの提出にも、番号はつける
  net.cut(); wait(50); assert.equal(g.peer.id, null); g.send({ type: 'submission', data: { id: 'w' } }); wait(50); assert.equal(seen.peerId, me);
});

test('前の版の先生の端末には、返された時刻を渡さない（つぎの返却が、もう見たものに見えてしまう）', (t) => {
  let seen; const { host, guest, wait } = scene(t, { hello: () => null, onMessage: (m) => { if (m.type === 'submission') seen = m.data; } }); host.open(); wait(100); const g = guest(); g.join(host.code); wait(200);
  const data = { id: 'w', content: '文', returnedAt: 5, teacherAt: 6, returnedText: '前' }; g.send({ type: 'submission', data }); wait(50); assert.deepEqual(seen, { id: 'w', content: '文', peerId: g.id }); assert.equal(data.returnedAt, 5);
});

test('こわれたものが届いても、落ちない', (t) => {
  const { host, guest, log, wait } = scene(t); host.open(); wait(100); const g = guest(); g.join(host.code); wait(200); const n = log.got.length;
  for (const x of [null, 3, 'x', '{', [], { type: 5 }, {}]) { g.conn.send(x); host.guests.get('c1').conn.send(x); } wait(100);
  assert.equal(log.got.length, n); assert.equal(g.state, 'on');
});
