/* shape.js — 作品に足したもの（さし絵・本・本だな・感想）の形。画面は持たない。
 *
 * ほかの端末・ファイル・前の版から来たものは、ここで必ず形をととのえてから使う（store.js の normalizeDraft が呼ぶ）。
 * 数・長さ・大きさの上限も、ここに書いたものだけ。 */
/** 文字だけを通す。n … 長さの上限 */
export const str = (v, n) => (typeof v === 'string' ? (n ? v.slice(0, n) : v) : '');
const pickOf = (list, v) => (list.includes(v) ? v : list[0]);
const whole = (v, low, high, other) => { const n = Math.round(Number(v)); return n >= low && n <= high ? n : other; };
const listOfThings = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object' && !Array.isArray(x)) : []);

/* ---- 作文の長さ ---- */
export const TEXT_MAX = 60000, LINES_MAX = 2000;        // 字の数と、行の数。原稿用紙は 1 字打つたびに組み直すので、これより長いと、画面が止まって見える
/** 長すぎる文を、入るところまでにする。改行だけが何万も来ても、止まらないように */
export const capText = (v) => { const s = str(v, TEXT_MAX); let n = 0; return s.split('\n', LINES_MAX + 2).length <= LINES_MAX + 1 ? s : s.replace(/\n/g, () => (++n > LINES_MAX ? '' : '\n')); };
/** 先生が書く、ひとこと・コメントの長さ。書くところの上限と、受けとるときの上限を、同じにする（ちがうと、あとで黙って切れる） */
export const WORDS_MAX = 2000;

/* ---- さし絵 ---- */
export const PIC_MAX = 10;                       // 1 つの作品に入れられる、さし絵の数
export const PIC_SIZES = ['m', 's', 'l', 'full'];        // ふつう・小さい・大きい・ページぜんぶ
export const PIC_SHAPES = ['rectangle', 'rounded', 'circle', 'blob', 'rhombus', 'star', 'octagon', 'ticket'];
/** 絵の印。中身の sha256 なので、ほかの文字は来ない（印を、そのまま名前や探す鍵に使うため、ここで止める） */
export const isPicId = (v) => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
/** さし絵の一覧。1 つは { id 作品の中の番号, pic 絵の印, page 何ページめ（1 = 表紙）, size, shape, words 絵の説明, w, h } */
export const normalizePics = (raw) => {
    const ids = new Set();
    return listOfThings(raw).filter((p) => isPicId(p.pic)).slice(0, PIC_MAX).map((p, i) => {
        let id = str(p.id).slice(0, 40) || `p${i}`;
        while (ids.has(id)) id += '-';
        ids.add(id);
        return { id, pic: p.pic, page: whole(p.page, 1, 99, 1), size: pickOf(PIC_SIZES, p.size), shape: pickOf(PIC_SHAPES, p.shape), words: str(p.words).slice(0, 80), w: whole(p.w, 1, 8000, 4), h: whole(p.h, 1, 8000, 3) };
    });
};

/* ---- 本の見た目 ---- */
export const BOOK_COLORS = ['orange', 'red', 'yellow', 'green', 'sky', 'navy', 'purple', 'brown'];
export const BOOK_TEXTS = ['m', 'l', 's'];       // ふつう・大きい・小さい
/** 表紙の色と、本の字の大きさ。はじめのままなら持たない（null） */
export const normalizeBook = (raw) => {
    const b = raw && typeof raw === 'object' ? raw : {}, out = { color: pickOf(BOOK_COLORS, b.color), text: pickOf(BOOK_TEXTS, b.text) };
    return out.color === BOOK_COLORS[0] && out.text === BOOK_TEXTS[0] ? null : out;
};
export const bookOf = (d) => normalizeBook(d && d.book) || { color: BOOK_COLORS[0], text: BOOK_TEXTS[0] };

/* ---- みんなの本だな（先生の端末だけが書く） ---- */
/** 出版の印（みんなの本だなに出した作品だけが持つ） { id 本の番号, at 出した時刻, seen 先生が見たときの中身の印（library.js の lookKey） }。
 *  ⚠️ 本の番号は、作品の番号（d.id）と別にする。作品の番号には、書いた端末の番号が入ることがあり（sync.js の claim）、
 *     それをほかの児童の端末へ送ると、なりすまして赤ペンを受けとれてしまう */
export const normalizePub = (raw) => (raw && typeof raw === 'object' && str(raw.id) && Number(raw.at) > 0 ? { id: str(raw.id, 60), at: Number(raw.at), ...(str(raw.seen) ? { seen: str(raw.seen, 40) } : {}) } : null);

export const VOICE_MAX = 200;                    // 感想 1 つの字数
export const VOICES_MAX = 300;                   // 1 さつにつけられる感想の数
/** 感想の一覧。1 つは { id, name 書いた人, text, at, ok 先生が出した, from 書いた端末の番号, also その端末から提出されている、べつの名前 }。from と also は、先生の端末だけが持つ */
export const normalizeVoices = (raw) => {
    const ids = new Set();
    return listOfThings(raw).filter((v) => str(v.text).trim() && str(v.id) && !ids.has(v.id) && ids.add(v.id)).slice(-VOICES_MAX).map((v) => {
        const out = { id: v.id.slice(0, 60), name: str(v.name).trim().slice(0, 40), text: str(v.text).trim().slice(0, VOICE_MAX), at: Number(v.at) > 0 ? Number(v.at) : 0, ok: v.ok === true };
        if (str(v.from)) out.from = v.from.slice(0, 60);
        if (str(v.also)) out.also = v.also.slice(0, 40);
        return out;
    });
};
/** 先生が消した感想の番号（先生の端末だけが持つ）。控えを読みこんだときや、もう一度届いたときに、もどってこないように */
export const normalizeDropped = (raw) => (Array.isArray(raw) ? Array.from(new Set(raw.filter((x) => str(x)).map((x) => x.slice(0, 60)))).slice(-VOICES_MAX) : []);
/** 本だなの決まり。say … 感想を、先生が見てから出す（check）・すぐ出す（now）・受けつけない（off）。names … 書いた人の名前を出す */
export const SAY_RULES = ['check', 'now', 'off'];
export const normalizeLibraryRule = (raw) => { const s = raw && typeof raw === 'object' ? raw : {}; return { say: pickOf(SAY_RULES, s.say), names: s.names !== false }; };
