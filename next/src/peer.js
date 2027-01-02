/* peer.js — 先生の端末と児童の端末を、WebRTC（PeerJS）でつなぐ部品。画面は持たない。
 *
 * PeerJS は「切れたらつなぎ直す」ことも「相手がまだいるか」も見てくれない。授業では、
 *   ・ふたを閉じた Chromebook が、開いたあとも切れたままになる
 *   ・先生がページを開き直すと、全員が打ち直しになる
 *   ・「提出しました」と出たのに、先生には届いていない
 * が起きるので、つなぎ直し・生きているかの確かめを、ここで持つ。
 *
 * やりとり（どれも、知らない種類のものは読み飛ばす。前の版の端末とも、つながる）
 *   児童 → 先生  sync_request … つながったときのあいさつ（手もとの作品の番号と時刻）
 *                submission   … 作品（書いている途中のものも、提出したものも）
 *                got          … 返却を受けとった      ping … 生きている
 *   先生 → 児童  return       … 赤ペンの入った作品    ack  … 提出を受けとって、しまった（lost … 間に合わなかった絵の数）    full … しまえなかった
 *                part         … 文は受けとった。絵を、順番にとりに行っている（left … のこりの数）    pics … 間に合わなかった絵も、そろった
 *                room         … お題・めあて・用紙。v: 2（返事をする版）の印も兼ねる。hi … つながって、はじめのもの     pong
 *                bye          … 部屋を閉じた（児童が、いつまでもつなぎ直そうとしないように）。why: 'moved' … 同じ児童が、べつのタブでつながった
 *   絵のやりとり（want・pic・none）は pics.js、本だなのやりとり（books・book・voices・said・read・say）は library.js
 */
import { generateRoomCode, normalizeRoomCode, peerIdForRoomCode } from './room.js';
import { safeParse } from './store.js';
import { str } from './shape.js';

const LINK_VERSION = 2;
const PING = 15000;            // 児童が「生きている」と知らせる間かく
const SILENT = 45000;          // これだけ返事が無ければ、切れたとみなす
const AWAY = 60000;            // これだけつながっていなければ、その端末は、もう使っていないとみる（つなぎ直す間かくは、長くて 40 秒ほど）
const RING = 5000;             // 呼びかけて、これだけ返事が無ければ、1 回だけかけ直す
const WAITS = [1000, 2000, 4000, 8000, 15000, 30000];
const waitFor = (n) => WAITS[Math.min(n, WAITS.length - 1)] * (0.7 + Math.random() * 0.6);   // 全員が同じ瞬間に、つなぎ直さないように
const read = (raw) => { const d = typeof raw === 'string' ? safeParse(raw, null) : raw; return d && typeof d === 'object' && typeof d.type === 'string' ? d : null; };
const drop = (x, how) => { try { x && x[how](); } catch (e) { /* もう閉じている */ } };

/** 先生の側。部屋を開いて、児童を待つ
 *  onRoom({ state: 'off'|'opening'|'open', code, why, changed })   onGuests([{ key, v }])   onMessage(data, guest)   onBeat() … 部屋を開いているあいだ、15 秒ごと   hello() → つながった児童へ、はじめに送るもの
 *  state が opening で why が 'net' … 仲だちのサーバーに届かない。あきらめずに、ためし続けている */
export class RoomHost {
    constructor(o) { Object.assign(this, { onRoom() {}, onGuests() {}, onMessage() {}, onBeat() {}, hello: () => null, ...o }); this.guests = new Map(); this.reset(); }
    reset() { this.peer = null; this.code = ''; this.state = 'off'; this.why = ''; this.changed = false; this.tries = 0; this.since = 0; this.left = new Map(); clearTimeout(this.timer); clearTimeout(this.slow); clearInterval(this.beat); }
    say(state, why = '') { this.state = state; this.why = why; this.onRoom({ state, code: this.code, why, changed: this.changed }); }
    stuck() { if (this.state === 'opening' && !this.why) this.say('opening', 'net'); }
    tell() { this.onGuests(Array.from(this.guests.values(), g => ({ key: g.key, v: g.v }))); }

    /** 部屋を開く。code があれば、前と同じあいことばで開く（ページを開き直したとき） */
    open(code) {
        this.close(true);
        this.again = !!code;                    // 前の部屋を、開き直そうとしている
        this.code = code || generateRoomCode();
        this.say('opening');
        this.slow = setTimeout(() => this.stuck(), 12000);      // 通信が止められていると、エラーさえ返ってこないことがある
        this.start();
        this.swept = Date.now();
        this.beat = setInterval(() => this.sweep(), PING);
    }
    start() {
        const last = this.peer; this.peer = null; drop(last, 'destroy');
        const p = this.peer = new this.Peer(peerIdForRoomCode(this.code));
        const mine = () => this.peer === p;
        // 一度でも開けたか。⚠️ p.destroyed では見分けられない（PeerJS は、error を知らせたあとで destroy する）
        let opened = false;
        p.on('open', () => { if (mine()) { opened = true; this.tries = 0; this.since = Date.now(); clearTimeout(this.slow); this.say('open'); } });
        p.on('connection', c => { if (mine()) this.welcome(c); });
        // 仲だちのサーバーとだけ切れた。いまつながっている児童はそのまま。新しく来る児童のために、同じあいことばでつなぎ直す
        p.on('disconnected', () => { if (mine() && opened) this.retry(() => { if (p.destroyed) this.start(); else if (p.disconnected) p.reconnect(); }); });
        p.on('error', e => {
            // 開けたあとのものは、1 人ぶんの話（peer-unavailable・webrtc）か、disconnected のほうでつなぎ直すもの
            if (!mine() || opened) return;
            if (e.type === 'browser-incompatible') { this.close(true); this.say('off', 'browser'); }
            else if (e.type === 'unavailable-id') {
                clearTimeout(this.slow);        // サーバーには届いている
                // 開き直した直後は、前の自分がまだサーバーに残っている。しばらくは同じあいことばでためす
                if (this.again && this.tries < 12) { this.retry(() => this.start(), 2500); return; }
                if (this.again) this.changed = true;
                this.again = false; this.code = generateRoomCode(); this.retry(() => this.start(), 200);
            } else {
                // 仲だちのサーバーに届かない。3 回だめならわけを知らせて、そのままためし続ける
                this.retry(() => this.start());
                if (this.tries >= 3) this.stuck();
            }
        });
    }
    retry(fn, ms) { clearTimeout(this.timer); this.timer = setTimeout(fn, ms || waitFor(this.tries)); this.tries++; }
    welcome(conn) {
        const meta = conn.metadata || {}, g = { key: str(meta.clientId, 60) || conn.peer, v: Number(meta.v) || 1, conn, at: Date.now(), since: Date.now() };       // since … いつからつながっているか
        const enter = () => {
            const old = this.guests.get(g.key);
            this.guests.set(g.key, g);
            // 同じ児童がつなぎ直してきた。前の線は片づける。べつのタブだったときは、取り合いにならないように、わけを知らせてから切る
            if (old && old.conn !== conn) { this.post(old, { type: 'bye', why: 'moved' }); setTimeout(() => drop(old.conn, 'close'), 400); }
            this.tell();
        };
        conn.on('open', () => { enter(); const hi = this.hello(); if (hi) this.post(g, hi); });
        conn.on('data', raw => {
            g.at = Date.now();
            const d = read(raw);
            if (!d) return;
            if (d.type === 'ping') { this.post(g, { type: 'pong' }); return; }
            // 前の版の児童は、あいさつの中で名のる
            const name = d.type === 'sync_request' && str(d.clientId, 60);
            if (name && name !== g.key) { this.guests.delete(g.key); g.key = name; enter(); }
            this.onMessage(d, g);
        });
        const gone = () => { if (this.guests.get(g.key) === g) this.lose(g); };
        conn.on('close', gone);
        conn.on('error', gone);
    }
    /** しばらく何も言ってこない児童を、一覧から外す */
    sweep() {
        const now = Date.now(), late = now - this.swept > PING * 2;     // 先生の端末のほうが眠っていた。児童のせいではない
        this.swept = now;
        if (late) this.since = now;
        for (const g of this.guests.values()) if (late) g.at = now; else if (g.v >= 2 && now - g.at > SILENT) { this.lose(g); drop(g.conn, 'close'); }
        this.onBeat();
    }
    lose(g) { this.guests.delete(g.key); this.left.set(g.key, Date.now()); this.tell(); }
    /** 端末 key は、しばらくつながっていないか。部屋を開いた・開き直したばかりのとき（先生の端末が眠っていたときも）や、仲だちのサーバーと切れているときは、つなぎ直せていないだけかもしれないので、まだ「いない」とはみない */
    away(key) { const p = this.peer; return !this.guests.has(key) && !!p && p.open && !p.disconnected && Date.now() - Math.max(this.since, this.left.get(key) || 0) > AWAY; }
    post(g, data) { if (!g || !g.conn.open) return false; try { g.conn.send(data); return true; } catch (e) { return false; } }
    send(key, data) { return this.post(this.guests.get(key), data); }
    all(data) { let n = 0; for (const g of this.guests.values()) if (this.post(g, data)) n++; return n; }
    has(key) { const g = this.guests.get(key); return !!(g && g.conn.open); }
    versionOf(key) { const g = this.guests.get(key); return g ? g.v : 0; }
    /** quiet … ページを離れるときや、開き直すとき（児童には、つなぎ直して待ってもらう） */
    close(quiet) {
        const p = this.peer;
        if (!quiet) this.all({ type: 'bye' });
        this.reset(); this.guests.clear();
        if (quiet) drop(p, 'destroy'); else setTimeout(() => drop(p, 'destroy'), 400);      // すぐに切ると、「閉じた」が届かない
        this.tell();
        if (!quiet) this.say('off');
    }
}

/** 児童の側。あいことばの部屋へ入る。切れたら、自分でつなぎ直す
 *  onState({ state: 'off'|'calling'|'on'|'again', code, why })   onMessage(data)   greet() → つながったときに送るもの（配列）
 *  state が off で why が 'moved' … べつのタブがつながった。このタブを見に来たら（nudge）、こちらでつなぎ直す */
export class RoomGuest {
    constructor(o) { Object.assign(this, { onState() {}, onMessage() {}, greet: () => [], ...o }); this.peer = null; this.conn = null; this.want = null; this.state = 'off'; }
    say(state, why = '') { this.state = state; this.onState({ state, code: this.want ? this.want.code : '', why }); }
    /** はじめてつなぐ。だめなら理由を知らせて止まる（あいことばの打ちまちがいを、ずっとためし続けない） */
    join(code) { this.leave(true); this.want = { code: normalizeRoomCode(code), first: true, tries: 0, since: Date.now() }; this.call(); }
    /** 前の続き（ページを開き直したとき）。つながるまで、間をあけてためす */
    resume(code) { this.leave(true); this.want = { code: normalizeRoomCode(code), first: false, tries: 0, since: Date.now() }; this.call(); }
    leave(quiet) { this.want = null; this.hang(); drop(this.peer, 'destroy'); this.peer = null; if (!quiet) this.say('off'); }
    hang() { clearTimeout(this.timer); clearTimeout(this.wait); clearTimeout(this.ring); clearInterval(this.beat); const c = this.conn; this.conn = null; this.v = 1; drop(c, 'close'); }
    call() {
        const w = this.want;
        if (!w) return;
        this.hang();
        this.say(w.first ? 'calling' : 'again');
        this.clock(); this.dials = 0;
        const p = this.peer;
        if (p && p.open && !p.disconnected && !p.destroyed) { this.dial(p, w); return; }
        drop(p, 'destroy');
        const q = this.peer = new this.Peer();
        // id は覚えておく（仲だちのサーバーとだけ切れると、PeerJS は peer.id を null にする）
        q.on('open', id => { if (this.peer !== q) return; this.id = id; if (this.want === w && !this.conn) this.dial(q, w); });
        q.on('error', e => {
            if (this.peer !== q || !this.want) return;
            if (this.state === 'on' && this.conn && this.conn.open) return;      // 先生とはつながったまま。仲だちのサーバーとだけ切れた
            if (e.type === 'webrtc' && this.dials < 3) { this.redial(); return; }   // ブラウザが、呼びかけを作れなかった。新しい線で、もう一度
            this.fail(e.type === 'peer-unavailable' ? 'nobody' : e.type === 'browser-incompatible' ? 'browser' : 'net');
        });
    }
    dial(p, w) {
        const c = this.conn = p.connect(peerIdForRoomCode(w.code), { reliable: true, metadata: { clientId: this.clientId, v: LINK_VERSION } });
        if (!c) { this.fail('net'); return; }
        const mine = () => this.conn === c;
        // 先生の端末のブラウザが、返事を作れずに終わることがある（link.jsx の linkKey）。先生の側では、だれの分がだめだったのか分からないので、児童の側でかけ直す。
        // ⚠️ 返事は来ていて、線がまだ通らないだけのときは、かけ直さない（はじめからになって、かえって遅くなる）
        if (++this.dials < 2) this.ring = setTimeout(() => { const pc = c.peerConnection; if (mine() && !c.open && pc && pc.signalingState === 'have-local-offer') this.redial(); }, RING);
        c.on('open', () => {
            if (!mine()) return;
            clearTimeout(this.wait);
            w.first = false; w.tries = 0; this.heard = this.since = Date.now();
            this.say('on');
            for (const m of this.greet()) this.send(m);
            this.beat = setInterval(() => this.check(), PING);
        });
        c.on('data', raw => {
            if (!mine()) return;
            this.heard = Date.now();
            const d = read(raw);
            if (!d || d.type === 'pong') return;
            if (d.type === 'room') this.v = Number(d.v) || 1;
            if (d.type === 'bye' && d.why === 'moved') { this.hang(); drop(this.peer, 'destroy'); this.peer = null; this.say('off', 'moved'); return; }
            if (d.type === 'bye') { this.leave(true); this.say('off', 'closed'); return; }
            this.onMessage(d);
        });
        const lost = () => { if (mine()) { w.since = Date.now(); this.fail('lost'); } };
        c.on('close', lost);
        c.on('error', lost);
    }
    /** ここから 15 秒つながらなければ、わけを知らせる */
    clock() { clearTimeout(this.wait); this.wait = setTimeout(() => this.fail('silent'), 15000); }
    /** いまの線をやめて、新しい線でかけ直す。⚠️ 待つ時間も、はじめから数え直す（仲だちのサーバーとのやりとりが遅いだけのとき、かけ直したぶんだけ間に合わなくなる） */
    redial() {
        const c = this.conn, p = this.peer;
        clearTimeout(this.ring); this.conn = null; drop(c, 'close');
        if (this.want && p && p.open && !p.disconnected && !p.destroyed) { this.clock(); this.dial(p, this.want); }
    }
    fail(why) {
        const w = this.want;
        this.hang();
        if (!w) return;
        if (w.first || why === 'browser' || Date.now() - w.since > 40 * 60000) { this.want = null; drop(this.peer, 'destroy'); this.peer = null; this.say('off', why); return; }
        this.say('again', why);
        this.timer = setTimeout(() => this.call(), waitFor(w.tries++));
    }
    check() {
        if (this.v >= 2 && Date.now() - this.heard > SILENT) { if (this.want) this.want.since = Date.now(); this.fail('lost'); return; }
        this.send({ type: 'ping' });
    }
    /** ふたを開けた・電波がもどった・このタブを見に来た：待たずに、すぐ確かめる */
    nudge() {
        if (this.want && (this.state === 'again' || this.state === 'off')) { clearTimeout(this.timer); this.want.tries = 0; this.want.since = Date.now(); this.call(); }
        else if (this.state === 'on') {
            this.send({ type: 'ping' });
            if (this.v < 2) return;
            const c = this.conn, at = this.heard;
            setTimeout(() => { if (this.conn === c && this.heard === at && this.state === 'on') { if (this.want) this.want.since = Date.now(); this.fail('lost'); } }, 5000);
        }
    }
    send(data) {
        const c = this.conn;
        if (!c || !c.open) return false;
        let m = data;
        if (data.type === 'submission') {
            // 前の版の先生の端末は、作品に書いてある peerId をたよりに返す。返した時刻は持たないので、渡さない（つぎに返したとき、前の時刻のまま返ってきて、もう見た返却に見えてしまう）
            m = { ...data, data: { ...data.data, peerId: this.id } };
            if (this.v < 2) for (const k of ['returnedAt', 'teacherAt', 'returnedText']) delete m.data[k];
        }
        try { c.send(m); return true; } catch (e) { return false; }
    }
}
