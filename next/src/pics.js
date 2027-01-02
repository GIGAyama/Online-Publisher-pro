/* pics.js — さし絵の中身を、しまう・渡す・受けとる。画面は持たない。
 *
 * 絵の中身は、作品の一覧（localStorage）には入れない。あちらは 5MB ほどしか入らず、写真 3 まいの作品が 20 あれば、いっぱいになる。
 * 作品に書くのは「どの絵を・何ページに・どんな形で」だけ。中身は IndexedDB に、印（中身の sha256）を名前にしてしまう。
 *   ・同じ絵は、いくつの作品で使っても 1 つ
 *   ・とちゅうで欠けた絵や、すりかえられた絵は、印が合わないので受けとらない
 *
 * やりとり（peer.js の線の上。どちらの向きでも同じ。足りないほうが、たのむ）
 *   want { pics: [印], small }  … この絵をください（small … 本だなにならべる、小さい絵）
 *   pic  { id, small, mime, data } … 絵 1 まい       none { pics: [印], small } … 持っていない・渡せない */
import { isPicId } from './shape.js';

export const PIC_BYTES = 600 * 1024;             // これより大きいものは、受けとらない（このアプリが作る絵は、150KB くらいまで）
export const PIC_DB = 'shuppan_pro';

const toHex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
/** 絵の印（中身の sha256） */
export const markOf = async (data) => toHex(await window.crypto.subtle.digest('SHA-256', data));
/** 線の上を来たものを、ArrayBuffer にそろえる（部品の版や、ブラウザによって、形がちがう） */
const toBuffer = async (v) => {
    if (v instanceof ArrayBuffer) return v;
    if (ArrayBuffer.isView(v)) return v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength);
    return v && typeof v.arrayBuffer === 'function' ? v.arrayBuffer() : null;
};
/** JPEG の、よことたて（中身のはじめのほうに書いてある） → { w, h }。JPEG でなければ null */
export const sizeOf = (data) => {
    const b = new Uint8Array(data);
    if (b[0] !== 0xff || b[1] !== 0xd8) return null;
    for (let i = 2; i + 8 < b.length;) {
        const m = b[i + 1];
        if (b[i] !== 0xff || m === 0xd9 || m === 0xda) return null;      // 大きさが書いてあるところより先に、絵の中身が始まった
        if (m === 0xff) { i++; continue; }
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: b[i + 7] * 256 + b[i + 8], h: b[i + 5] * 256 + b[i + 6] };
        i += m === 0x01 || (m >= 0xd0 && m <= 0xd8) ? 2 : 2 + b[i + 2] * 256 + b[i + 3];
    }
    return null;
};
/** このアプリが作った絵の形か。名のっている種類は信じないで、中身を見る（絵のふりをした、ほかのものを画面に出さない）。
 *  このアプリは、どの絵も 長いほうが 960 の JPEG に描き直す。小さなファイルでも、広げると何億ものマスになる絵があり、出したとたんに画面が落ちるので、大きさも見る */
export const isOurPic = (data) => { const s = data.byteLength <= PIC_BYTES && sizeOf(data); return !!s && s.w > 0 && s.h > 0 && Math.max(s.w, s.h) <= 1600; };

/* ---- しまう場所。IndexedDB が使えないところ（一部のプライベートウィンドウ）では、このページを閉じるまで覚えておくだけにする ---- */
export const memoryBox = () => {
    const boxes = { pics: new Map(), libs: new Map() };
    return {
        lasting: false,
        get: async (box, id) => boxes[box].get(id) || null, put: async (box, x) => { boxes[box].set(x.id, x); },
        drop: async (box, ids) => { ids.forEach((id) => boxes[box].delete(id)); }, keys: async (box) => Array.from(boxes[box].keys()), all: async (box) => Array.from(boxes[box].values()),
    };
};
export const openBox = (idb = window.indexedDB) => new Promise((done) => {
    let r;
    try { r = idb.open(PIC_DB, 1); } catch (e) { done(memoryBox()); return; }
    r.onupgradeneeded = () => { for (const name of ['pics', 'libs']) r.result.createObjectStore(name, { keyPath: 'id' }); };
    r.onerror = () => done(memoryBox());
    r.onsuccess = () => {
        let db = r.result, opening = null;
        // 閉じられても（ブラウザの片づけや、べつのタブの版上げで）、つぎに使うときに開き直す
        const watch = () => { db.onversionchange = () => { db.close(); db = null; }; db.onclose = () => { db = null; }; };
        const ready = () => db || opening || (opening = new Promise((ok, no) => { const q = idb.open(PIC_DB); q.onsuccess = () => { db = q.result; opening = null; watch(); ok(db); }; q.onerror = () => { opening = null; no(q.error); }; }));
        const run = async (box, mode, job) => {
            const d = await ready();
            return new Promise((ok, no) => {
                const t = d.transaction(box, mode), q = job(t.objectStore(box));
                t.oncomplete = () => ok(q ? q.result : undefined);
                t.onabort = t.onerror = () => no(t.error || new Error('しまえませんでした'));
            });
        };
        watch();
        done({
            lasting: true,
            get: async (box, id) => (await run(box, 'readonly', (s) => s.get(id))) || null, put: (box, x) => run(box, 'readwrite', (s) => { s.put(x); }),
            drop: (box, ids) => run(box, 'readwrite', (s) => { ids.forEach((id) => s.delete(id)); }), keys: (box) => run(box, 'readonly', (s) => s.getAllKeys()), all: (box) => run(box, 'readonly', (s) => s.getAll()),
        });
    };
});

/** この端末にある絵の、置き場所。keep … しまっておく絵（自分の作品・届いた作品・学級文庫）。ほかは、このページを閉じるまでの絵（つないで読んでいる、友だちの本） */
export class Pics {
    constructor(box, { url = (data, mime) => URL.createObjectURL(new Blob([data], { type: mime })), shrink = null } = {}) {
        // held … しまわずに持っている絵   urls・small … 画面に出すアドレス   lost … 画面に出したいのに、この端末に無い絵   askers … 無いときに、たのむ先
        Object.assign(this, { box, url, shrink, held: new Map(), known: new Set(), urls: new Map(), small: new Map(), busy: new Map(), eyes: new Map(), lost: new Map(), askers: new Set(), full: false });
    }
    /* 見せる */
    watch(id, fn) {
        if (!this.eyes.has(id)) this.eyes.set(id, new Set());
        this.eyes.get(id).add(fn);
        return () => { const s = this.eyes.get(id); if (!s) return; s.delete(fn); if (!s.size) { this.eyes.delete(id); this.lost.delete(id); } };
    }
    tell(id) { for (const fn of Array.from(this.eyes.get(id) || [])) fn(); }
    /** 画面に出すためのアドレス。まだ読んでいなければ空（load が終わると、watch に知らせる） */
    at(id, small) { return (small && this.small.get(id)) || this.urls.get(id) || ''; }
    async load(id, small) {
        if (this.at(id, small)) return;
        const r = await (small ? this.smallOf(id) : this.get(id));
        if (r) { const to = small ? this.small : this.urls; if (!to.has(id)) to.set(id, this.url(r.data, r.mime)); this.tell(id); return; }
        if (!this.eyes.has(id)) return;
        this.lost.set(id, !!small && this.lost.get(id) !== false);      // 大きい絵がほしいところが 1 つでもあれば、大きい絵をたのむ
        for (const ask of this.askers) ask(id, this.lost.get(id));
    }
    /* しまう */
    async get(id) { if (this.held.has(id)) return this.held.get(id); try { return await (await this.box).get('pics', id); } catch (e) { return null; } }
    async has(id) { if (this.held.has(id) || this.known.has(id)) return true; const yes = !!(await this.get(id)); if (yes) this.known.add(id); return yes; }
    async missing(ids) { const no = []; for (const id of ids) if (!await this.has(id)) no.push(id); return no; }
    /** → しまえたか（しまえなくても、このページを閉じるまでは見られる） */
    async add(rec, keep = true) {
        let ok = true;
        if (keep) {
            try { await (await this.box).put('pics', { id: rec.id, mime: rec.mime, data: rec.data, at: Date.now() }); this.full = false; this.held.delete(rec.id); this.known.add(rec.id); }
            catch (e) { ok = false; this.full = true; this.held.set(rec.id, rec); }
        } else if (!await this.has(rec.id)) this.held.set(rec.id, rec);
        this.lost.delete(rec.id); this.busy.delete(rec.id);
        if (this.eyes.has(rec.id) && !this.urls.has(rec.id)) this.urls.set(rec.id, this.url(rec.data, rec.mime));       // アドレスを作るのは、画面に出しているときだけ（大きなファイルを読みこむときに、ためこまない）
        this.tell(rec.id);
        return ok;
    }
    addSmall(id, data, mime) { if (!this.small.has(id)) this.small.set(id, this.url(data, mime)); if (this.lost.get(id)) this.lost.delete(id); this.tell(id); }
    /** ならべて見せるための、小さい絵。1 度作ったら、ページを閉じるまで覚えておく（40 人が、いっせいにたのむ） */
    smallOf(id) {
        if (!this.busy.has(id)) this.busy.set(id, this.get(id).then(async (r) => (r && this.shrink ? { mime: 'image/jpeg', data: await this.shrink(r) } : r)).catch(() => null).then((r) => { if (!r) this.busy.delete(id); return r; }));
        return this.busy.get(id);
    }
    /** もう使っていない絵を、片づける。used … いま使っている絵の印。入れたばかりのもの（1 日）は、べつのタブで使いはじめているかもしれないので残す */
    async sweep(used, now = Date.now()) {
        try {
            const box = await this.box, gone = [];
            for (const id of await box.keys('pics')) if (!used.has(id)) { const r = await box.get('pics', id); if (r && now - (r.at || 0) > 86400000) gone.push(id); }
            if (gone.length) { await box.drop('pics', gone); for (const id of gone) this.known.delete(id); }
            return gone.length;
        } catch (e) { return 0; }
    }
}

/** 順番待ち。いちどに max こまで、先に来たものから */
export class Turns {
    constructor(max) { this.max = max; this.busy = 0; this.line = []; }
    run(job) { return new Promise((ok) => { this.line.push(async () => { try { ok(await job()); } catch (e) { ok(null); } }); this.next(); }); }
    next() { while (this.busy < this.max && this.line.length) { this.busy++; this.line.shift()().finally(() => { this.busy--; this.next(); }); } }
}

const PATIENCE = 40000, HOLD = 8000;              // PATIENCE … これだけ待って来なければ、もう一度たのむ   HOLD … これだけ待っても来なければ、みんなの順番（asks）は、つぎの人にゆずる
/** 1 本の線の上で、足りない絵をたのみ、たのまれた絵を渡す係。
 *    send(m) → 送れたか     take({ id, small, mime, data }) → しまえたか     give(id, small) → { mime, data } か null（渡してよいものだけ）
 *    done(id, how) … 1 まい終わった。how … 'ok' しまえた・'none' 相手も持っていない・'full' しまえない・'bad' こわれている・'late' 来ない・'gone' 線が切れた
 *    asks・gives … 何本もの線で分けあう順番（先生の端末は、40 本をいちどにさばく。1 まいずつ早く終わらせたほうが、みんなを待たせない）
 *    own・lane … この線の中での順番（渡すほう・たのむほう）。1 まい渡してから、つぎの 1 まいを gives にならべるので、1 人が 10 まいたのんでも、ほかの人の 1 まいめが先になる
 *    lanes … この線に、いちどにたのむ数。先生の端末では 2 にして、返事をしない端末が 1 台あっても、みんなの順番（asks）を ふさがないようにする
 *    clear() … 送ったものが、ぜんぶ出ていったか */
export class PicMail {
    constructor(o) { Object.assign(this, { done() {}, clear: () => true, asks: new Turns(6), gives: new Turns(4), patience: PATIENCE, hold: HOLD, lanes: 6, ...o }); this.list = new Map(); this.stopped = false; this.own = new Turns(1); this.lane = new Turns(this.lanes); }
    /** この絵がほしい。もうたのんであるものは、二重にはたのまない */
    need(ids, small = false) {
        for (const id of ids) {
            const k = (small ? 's' : 'b') + id;
            if (!isPicId(id) || this.list.has(k) || this.stopped) continue;
            const x = { id, small, ok: null, free: null, timer: 0 };
            this.list.set(k, x);
            this.lane.run(() => this.chase(x)).then((how) => { this.list.delete(k); this.done(id, how || 'late', small); });
        }
    }
    /** 1 まい分：来るまで、3 回までたのむ */
    async chase(x) {
        let how = 'gone';
        for (let i = 0; i < 3 && !this.stopped; i++) {
            how = await new Promise((ok) => {
                x.ok = ok; x.free = null;
                this.asks.run(() => new Promise((free) => { if (x.ok !== ok || this.stopped) { free(); return; } x.free = free; x.held = setTimeout(free, this.hold); this.ask(x); }));
            });
            clearTimeout(x.timer); clearTimeout(x.held); x.ok = null;
            if (x.free) x.free();
            if (how !== 'late' && how !== 'bad') break;
        }
        return how;
    }
    /** つながっていなければ、つながる（again）まで待つ */
    ask(x) { clearTimeout(x.timer); if (this.send({ type: 'want', pics: [x.id], small: x.small })) x.timer = setTimeout(() => x.ok && x.ok('late'), this.patience); }
    /** つなぎ直した：たのんだままのものを、たのみ直す */
    again() { for (const x of this.list.values()) if (x.ok && x.free) this.ask(x); }
    stop() { this.stopped = true; for (const x of this.list.values()) { clearTimeout(x.timer); if (x.ok) x.ok('gone'); } }
    /** 線の上を来たものを受けとる → この係のものだったか */
    receive(m) {
        if (m.type === 'want') { for (const id of (Array.isArray(m.pics) ? m.pics : []).filter(isPicId).slice(0, 12)) this.own.run(() => this.gives.run(() => this.hand(id, !!m.small))); return true; }
        if (m.type === 'pic') { this.got(m); return true; }
        if (m.type === 'none') { for (const id of (Array.isArray(m.pics) ? m.pics : []).filter(isPicId)) { const x = this.list.get((m.small ? 's' : 'b') + id); if (x && x.ok) x.ok('none'); } return true; }
        return false;
    }
    async hand(id, small) {
        if (this.stopped) return;
        const r = await this.give(id, small);
        if (!r) { this.send({ type: 'none', pics: [id], small }); return; }
        if (!this.send({ type: 'pic', id, small, mime: r.mime, data: r.data })) return;
        for (let i = 0; i < 600 && !this.stopped && !this.clear(); i++) await new Promise((ok) => setTimeout(ok, 50));
    }
    async got(m) {
        const x = isPicId(m.id) && this.list.get((m.small ? 's' : 'b') + m.id);
        if (!x || !x.ok) return;                 // たのんでいないものは、受けとらない
        clearTimeout(x.timer);
        const data = await toBuffer(m.data);
        // 小さい絵は、先生の端末が作るもの。もとの絵の印とは合わないので、そのことは見られない
        const good = data && isOurPic(data) && (x.small || await markOf(data) === x.id), how = good ? (await this.take({ id: x.id, small: x.small, mime: 'image/jpeg', data }) ? 'ok' : 'full') : 'bad';
        if (x.ok) x.ok(how);
    }
}
/** PeerJS の線に、まだ送りきっていないものが残っていないか */
export const lineClear = (conn) => { const ch = conn && conn.dataChannel; return !ch || ch.readyState !== 'open' || (!conn.bufferSize && ch.bufferedAmount < 65536); };

/* ---- 端末の写真や絵を、本に入れる大きさにする ---- */
const LONG = 960, ENOUGH = 150 * 1024;           // 長いほうの辺（ページぜんぶに刷っても、ぼやけないくらい）と、めざす重さ
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const jpegOf = (c, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b.arrayBuffer()) : no(new Error('絵にできませんでした'))), 'image/jpeg', q));
const draw = (src, w, h, long) => { const k = Math.min(1, long / Math.max(w, h)), c = canvasOf(w * k, h * k), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c; };
const openImage = (blob) => new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(blob); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('開けない絵です')); }; i.src = u; });
/** えらんだファイル → { id, mime, data, w, h }。描き直すので、写真に書きこまれている場所や日時も、ここで消える */
export const shrinkPic = async (file) => {
    const i = await openImage(file);
    if (!i.naturalWidth || !i.naturalHeight) throw new Error('開けない絵です');
    let long = LONG, c = draw(i, i.naturalWidth, i.naturalHeight, long), data = await jpegOf(c, 0.82);
    for (const q of [0.72, 0.62]) if (data.byteLength > ENOUGH) data = await jpegOf(c, q);
    while (data.byteLength > ENOUGH * 1.4 && long > 480) { long *= 0.8; c = draw(i, i.naturalWidth, i.naturalHeight, long); data = await jpegOf(c, 0.7); }
    return { id: await markOf(data), mime: 'image/jpeg', data, w: c.width, h: c.height };
};
/** 本だなにならべる、小さい絵 */
export const smallPic = async ({ data, mime }) => { const i = await openImage(new Blob([data], { type: mime })); return jpegOf(draw(i, i.naturalWidth, i.naturalHeight, 240), 0.7); };
