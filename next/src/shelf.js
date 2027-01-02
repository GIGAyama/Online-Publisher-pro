/* shelf.js — 作品の一覧を、端末（localStorage）にしまう係。画面は持たない。
 *
 * 配ったリンクをもう一度開くと、同じアプリが 2 つのタブで開く。前の版は、どちらのタブも「自分が覚えている一覧」を
 * まるごとしまっていたので、
 *     ・古いタブで 1 字打つと、新しいタブに届いた提出が、まるごと消える
 *     ・古いタブに返却が届くと、新しいタブで書きはじめた作品が消える
 * が起きた。ここでは、しまう前にかならず端末の中身を読み、ほかのタブが変えたぶんを合わせてからしまう。
 *
 *   base … 前に端末の中身とそろえたときの、1 つ 1 つの作品 { raw 端末にあった文字, kept このタブの作品 }。
 *          そこから、このタブが変えたのか（kept とちがう）、ほかのタブが変えたのか（raw とちがう）を見分ける。
 *   gone … 消した作品の番号と時刻（key + '_gone' に、およそ 1 年しまう）。端末に無いだけでは「消した」とはみなさない。
 *          前の版のまま開いているタブが、こちらの作品を知らずに、まるごと上書きすることがあるため。
 *          児童の端末では、消した作品が、先生とつなぐたびに先生の端末からもどってこないように、あいさつでも使う。
 *   owed … 端末に無いものを、このタブが持っている。早めに save してほしい。
 *
 * ⚠️ 作品は、しまったあとで中身を書きかえないこと。変えるときは、かならず新しく作る（json が、作品ごとに文字を覚えているため）。 */
import { normalizeDraft, safeParse } from './store.js';
import { joinCopies } from './sync.js';

const GONE_DAYS = 370;

export class Shelf {
    /** tidy … 読んだ作品を、ととのえる（前の版の作品に、足りないものを足すなど）   join … 両方のタブで変わった作品の、合わせ方（先生の端末では joinDesk） */
    constructor(key, tidy = (d) => d, join = joinCopies) { this.key = key; this.tidy = (x) => tidy(normalizeDraft(x)); this.join = join; this.raw = null; this.base = new Map(); this.text = new WeakMap(); this.owed = false; }
    read(more = '') { try { return localStorage.getItem(this.key + more); } catch (e) { return null; } }
    parse(raw) { const l = safeParse(raw, []); return Array.isArray(l) ? l.filter(x => x && typeof x === 'object' && !Array.isArray(x)) : []; }
    gone() { const g = safeParse(this.read('_gone'), {}); return typeof g === 'object' && !Array.isArray(g) ? g : {}; }
    /** 作品 1 つぶんの文字。変わっていない作品は、前に作ったものを使う（一覧が長くても、1 字打つたびに全部を作り直さない） */
    json(d) { let s = this.text.get(d); if (!s) this.text.set(d, s = JSON.stringify(d)); return s; }

    load() {
        this.raw = this.read(); this.base = new Map();
        return this.parse(this.raw).map(x => {
            const d = this.tidy(x);
            if (d.id === x.id) this.base.set(d.id, { raw: JSON.stringify(x), kept: d });      // 番号の無いものは、いま番号をつけた。まだしまっていない
            return d;
        });
    }
    /** ほかのタブが端末の中身を変えていたら、このタブの一覧 mine と合わせて返す。変わっていなければ null */
    pull(mine) {
        const raw = this.read();
        if (raw === this.raw) return null;
        const base = this.base; this.raw = raw; this.base = new Map();
        if (raw === null) return null;          // ブラウザのほうで消された。いま開いているものは手ばなさず、つぎにしまうときに書く
        const gone = this.gone(), theirs = new Map(this.parse(raw).filter(x => typeof x.id === 'string' && x.id).map(x => [x.id, x])), out = [], more = [];
        for (const m of mine) {
            const b = base.get(m.id), t = theirs.get(m.id), here = !b || b.kept !== m;
            theirs.delete(m.id);
            // 端末に無い。ほかのタブで消したもの（こちらで書きかえていれば、残す）のほかは、だれかが知らずに上書きしたもの
            if (!t) { if (here || !gone[m.id]) { out.push(m); this.owed = true; } continue; }
            const text = JSON.stringify(t);
            if (b && b.raw === text) { out.push(m); this.base.set(m.id, { raw: text, kept: here ? null : m }); continue; }
            const d = this.tidy(t), one = here ? this.join(m, d) : d;
            out.push(one); this.base.set(m.id, { raw: text, kept: one === d ? d : null });
        }
        for (const [id, t] of theirs) {
            const b = base.get(id), text = JSON.stringify(t);
            if (b && b.raw === text) { this.base.set(id, { raw: text, kept: null }); continue; }       // このタブで消したもの（まだしまっていない）
            const d = this.tidy(t); more.push(d); this.base.set(id, { raw: text, kept: d });
        }
        return [...more, ...out];
    }
    /** しまう → { ok, list（ほかのタブのぶんを合わせたあとの一覧） }。ok が false なら、しまえていない（いっぱい・プライベートウィンドウ） */
    save(mine) {
        const list = this.pull(mine) || mine, raw = `[${list.map(d => this.json(d)).join(',')}]`, ids = new Set(list.map(d => d.id)), out = Array.from(this.base.keys()).filter(id => !ids.has(id));
        const noted = this.note(out, ids);      // 一覧より先に書く。あとにすると、そのすきに読んだほかのタブが、消したものをもどしてしまう
        try { localStorage.setItem(this.key, raw); } catch (e) { return { ok: false, list }; }
        if (!noted) this.note(out, ids);        // 消したぶんだけ、あきができた
        this.raw = raw; this.base = new Map(list.map(d => [d.id, { raw: this.json(d), kept: d }])); this.owed = false;
        return { ok: true, list };
    }
    /** 消した作品の番号を書きとめる。「もどす」でもどした作品は、そこから外す */
    note(out, ids) {
        const g = this.gone(), back = Object.keys(g).filter(id => ids.has(id));
        if (!out.length && !back.length) return true;
        for (const id of back) delete g[id];
        for (const id of out) g[id] = Date.now();
        try { localStorage.setItem(`${this.key}_gone`, JSON.stringify(Object.fromEntries(Object.entries(g).filter(([, at]) => Date.now() - at < GONE_DAYS * 86400000)))); return true; } catch (e) { return false; }
    }
}
