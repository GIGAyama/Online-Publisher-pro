/* book.js — 作品を、たて書きの本の形に組む。画面は持たない（tests/ から確かめられる）。
 *
 * 1 ページのはばを 100 として、場所と大きさを決める。画面でも印刷でも、同じところで改行し、同じところでページが変わる
 * （ブラウザにまかせると、端末や書体でページがずれて、「3 ページめの絵」が、べつの文の上に来てしまう）。 */
import { splitChars } from './text.js';
import { bookOf } from './shape.js';

export const PAGE_W = 100, PAGE_H = 136;         // 印刷では、よこ 125mm・たて 170mm
export const TEXT_W = 82, TEXT_H = 114;          // 文の入るところ
export const PIC_GAP = 4;
/** 本の字の大きさごとの、1 行の字数と、1 ページの行数 */
export const BOOK_GRID = { l: { chars: 20, rows: 8 }, m: { chars: 28, rows: 10 }, s: { chars: 35, rows: 13 } };
const PIC_TALL = { s: 32, m: 46, l: 66 };
const SQUARE = new Set(['circle', 'blob', 'rhombus', 'star', 'octagon']);       // たてとよこを、同じ長さに切りぬく形

// 行のはじめに置かない字・行のおわりに置かない字（本の組み方。原稿用紙の決まりとは、少しちがう）
const HEAD_NO = new Set('、。，．」』）〕】］｝〉》？！‼⁇⁉々ー・：；っゃゅょぁぃぅぇぉッャュョァィゥェォヮヵヶ,.)]}>?!'.split(''));
const TAIL_NO = new Set('「『（〔【［｛〈《([{<'.split(''));
const HANG = new Set(['、', '。', '，', '．']);   // 行の下に、ぶら下げてよい字

/** 本文を、行に切っていく。next(chars) を呼ぶたびに、つぎの 1 行を返す（おわりは null）。1 行の字数は、ページごとに変えられる */
export class Reel {
    constructor(content) { this.paras = String(content || '').replace(/\s+$/, '').split('\n').map(splitChars); this.p = 0; this.i = 0; }
    get done() { return this.p >= this.paras.length || (this.paras.length === 1 && !this.paras[0].length); }
    next(chars) {
        if (this.done) return null;
        const p = this.paras[this.p];
        let z = Math.min(p.length, this.i + chars);
        if (z < p.length) {
            // 「、」「。」は、行の下に出す。そのあとに「」」が来るときは、前の字といっしょに、つぎの行へ送る
            if (HANG.has(p[z]) && !HEAD_NO.has(p[z + 1])) z++;
            else {
                let k = z;
                while (k > this.i + 1 && z - k < 4 && (HEAD_NO.has(p[k]) || TAIL_NO.has(p[k - 1]))) k--;
                if (k > this.i && !HEAD_NO.has(p[k]) && !TAIL_NO.has(p[k - 1])) z = k;
            }
        }
        const line = p.slice(this.i, z).join('');
        this.i = z;
        if (z >= p.length) { this.p++; this.i = 0; }
        return line;
    }
}

/** さし絵を、はば wide・高さ tall の中に置いたときの、ひとつひとつの大きさ → [{ ...絵, bw, bh }] */
export const fitPics = (pics, wide, tall) => {
    const each = (wide - PIC_GAP * (pics.length - 1)) / pics.length;
    return pics.map((p) => {
        if (SQUARE.has(p.shape)) { const side = Math.min(each, tall); return { ...p, bw: side, bh: side }; }
        const k = Math.min(each / p.w, tall / p.h);
        return { ...p, bw: p.w * k, bh: p.h * k };
    });
};

/** 作品を本にする → { pages: [{ kind: 'cover'|'text'|'end', no, pics, tall, chars, rows, lines }], grid, color, placed }
 *    kind … 表紙・本文・おくづけ     tall … さし絵の場所の高さ     placed … さし絵の番号ごとの、ほんとうに置いたページ
 *  さし絵のページが、文のおわりより後ろなら、文のすぐあとのページに置く（文を短くしても、絵が消えないように） */
export const makeBook = (draft) => {
    const look = bookOf(draft), grid = BOOK_GRID[look.text], size = TEXT_H / grid.chars, all = draft.pics || [], placed = {};
    const at = (no) => all.filter((p) => p.page === no);
    const cover = at(1), pages = [{ kind: 'cover', no: 1, pics: cover, lines: [] }];
    for (const p of cover) placed[p.id] = 1;
    const reel = new Reel(draft.content), rest = all.filter((p) => p.page > 1).sort((a, b) => a.page - b.page);
    for (let no = 2; !reel.done || rest.length; no++) {
        const pics = [];
        if (reel.done) { const first = rest[0].page; while (rest.length && rest[0].page === first) pics.push(rest.shift()); }
        else while (rest.length && rest[0].page <= no) pics.push(rest.shift());
        for (const p of pics) placed[p.id] = no;
        const full = pics.some((p) => p.size === 'full') || (reel.done && pics.length > 0), tall = full ? TEXT_H : pics.length ? Math.max(...pics.map((p) => PIC_TALL[p.size])) : 0;
        const chars = full ? 0 : pics.length ? Math.floor((TEXT_H - tall - PIC_GAP) / size) : grid.chars, lines = [];
        while (!full && lines.length < grid.rows && !reel.done) {
            const line = reel.next(chars);
            if (lines.length || line) lines.push(line);       // ページのはじめの、からの行は、とばす
        }
        pages.push({ kind: 'text', no, pics, tall, chars, rows: grid.rows, lines });
    }
    pages.push({ kind: 'end', no: pages.length + 1, pics: [], lines: [] });
    return { pages, grid, size, color: look.color, placed };
};

/** ひらいた形（見開き）に分ける。表紙は 1 まいだけ。そのあとは、右・左の順に 2 まいずつ → [[ページの場所, …], …] */
export const spreadsOf = (count, two) => {
    if (!two) return Array.from({ length: count }, (_, i) => [i]);
    const out = [[0]];
    for (let i = 1; i < count; i += 2) out.push(i + 1 < count ? [i, i + 1] : [i]);
    return out;
};

/** 表紙の題名。長いときは、行を分けて小さくする。分けるところは、できるだけ、空白や「、」のあとにする → { lines, size } */
export const coverTitle = (title) => {
    const c = splitChars((title || '').replace(/\s+/g, ' ').trim() || 'だいめい なし'), [per, size] = c.length <= 7 ? [7, 12] : c.length <= 10 ? [10, 9.6] : c.length <= 24 ? [12, 8] : [15, 6.4], lines = [];
    let i = 0;
    while (i < c.length && lines.length < 4) {
        let z = Math.min(c.length, i + per);
        if (z < c.length) { let k = z; while (k > i + per - 6 && !(c[k] === ' ' || c[k] === '　' || /[、。！？]/.test(c[k - 1]))) k--; if (k > i + per - 6) z = k; }
        lines.push(c.slice(i, z).join('').trim());
        i = z;
        while (c[i] === ' ' || c[i] === '　') i++;
    }
    if (i < c.length) lines[3] = `${splitChars(lines[3]).slice(0, per - 1).join('')}…`;
    return { lines, size };
};
