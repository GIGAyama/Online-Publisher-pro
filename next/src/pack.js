/* pack.js — 絵も入ったファイル（作品・控え・学級文庫）を、作る・読む。画面は持たない。
 *
 * 中身は、ふつうの JSON。ただし、作品・本・絵を、かならず 1 つ 1 行で書く。40 人ぶんの絵が入ると 10MB をこえるので、
 * 読むときは 1 行ずつ読んで、絵は 1 まいずつ端末にしまう（まるごと広げると、メモリの少ない Chromebook で、ページが落ちることがある）。
 *   {"head":{"app":"shuppan-pro","kind":"work"|"backup"|"library","v":1,…},
 *   "drafts":[ …作品… ],
 *   "books":[ …学級文庫の本… ],
 *   "pics":[ {"id":"…","mime":"image/jpeg","data":"…"} ]}
 * オンライン原稿用紙 Pro が書き出したファイル（絵は無い）も読める。 */
export const PACK_APP = 'shuppan-pro';

/** ArrayBuffer → base64（長いものを、いちどに広げない） */
export const toBase64 = (data) => {
    const b = new Uint8Array(data), out = [];
    for (let i = 0; i < b.length; i += 0x6000) out.push(btoa(String.fromCharCode.apply(null, b.subarray(i, i + 0x6000))));      // 0x6000 は 3 で割り切れる
    return out.join('');
};
export const fromBase64 = (s) => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b.buffer; };

/** ファイルの中身を作る → 文字列の並び（Blob にそのまま渡す）。pics … 印の一覧、read(id) … 絵を読む。読めない絵は、とばす */
export const makePack = async (head, { drafts = [], books = [], pics = [] }, read) => {
    const out = [`{"head":${JSON.stringify({ app: PACK_APP, v: 1, at: Date.now(), ...head })},\n`], row = (x, i) => `${i ? ',\n' : ''}${JSON.stringify(x)}`;
    out.push('"drafts":[\n', ...drafts.map(row), '\n],\n"books":[\n', ...books.map(row), '\n],\n"pics":[\n');
    let n = 0;
    for (const id of pics) { const r = await read(id); if (r) out.push(row({ id, mime: r.mime, data: toBase64(r.data) }, n++)); }
    out.push('\n]}\n');
    return out;
};

/** 大きなファイルを、1 行ずつ読む */
async function* linesOf(blob, step = 1 << 20) {
    const dec = new TextDecoder();
    let rest = '';
    for (let at = 0; at < blob.size; at += step) {
        const part = (rest + dec.decode(await blob.slice(at, at + step).arrayBuffer(), { stream: true })).split('\n');
        rest = part.pop();
        yield* part;
    }
    rest += dec.decode();
    if (rest) yield rest;
}
const parse = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
const isThing = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
/** ファイルを読む → { head, drafts, books, data（ほかのアプリや、前の版の形のとき） }。読めなければ null。onPic({ id, mime, data }) は、絵 1 まいごとに呼ぶ */
export const readPack = async (blob, onPic = async () => {}) => {
    const out = { head: null, drafts: [], books: [] }, pic = async (x) => { if (isThing(x) && typeof x.data === 'string') { let data = null; try { data = fromBase64(x.data); } catch (e) { return; } await onPic({ id: x.id, data }); } };
    const first = (await new Blob([blob.slice(0, 4096)]).text()).split('\n')[0];
    if (first.startsWith('{"head":{') && first.trimEnd().endsWith('},')) {
        let box = '';
        for await (const raw of linesOf(blob)) {
            const line = raw.trim().replace(/,$/, '');
            if (!out.head) { out.head = parse(line.slice('{"head":'.length)); if (!isThing(out.head) || out.head.app !== PACK_APP) return null; continue; }
            const open = /^"(drafts|books|pics)":\[$/.exec(line);
            if (open) { box = open[1]; continue; }
            if (!line || line === ']' || line === ']}') continue;
            const x = parse(line);
            if (!isThing(x)) { if (box === 'pics') continue; return null; }       // こわれている。絵 1 まいだけなら、とばして、文は読む
            if (box === 'pics') await pic(x); else if (box) out[box].push(x);
        }
        return out;
    }
    const all = parse(await blob.text());
    if (!isThing(all)) return null;
    if (isThing(all.head) && all.head.app === PACK_APP) {      // ほかの道具で、行を直したもの
        for (const box of ['drafts', 'books']) if (Array.isArray(all[box])) out[box] = all[box].filter(isThing);
        for (const x of Array.isArray(all.pics) ? all.pics : []) await pic(x);
        return { ...out, head: all.head };
    }
    return { ...out, head: {}, data: all, drafts: Array.isArray(all.drafts) ? all.drafts.filter(isThing) : typeof all.content === 'string' ? [all] : [] };
};
