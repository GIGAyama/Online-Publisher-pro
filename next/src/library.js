/* library.js — みんなの本だな。何を、だれに見せてよいかは、ここだけで決める。画面は持たない。
 *
 * ほかの児童の端末へ行くものは、かならず cardOf か toBook を通す。作品には、赤ペン・先生のひとこと・組み立てメモ・
 * 見なおしの印・書いた端末の番号も入っている。どれも、友だちに見せるものではない。見せるものを 1 つずつ書き出す形にして、
 * 作品に何かを足しても、だまって広まらないようにしてある（tests/library.test.mjs が見ている）。
 *
 * やりとり（peer.js の線の上）
 *   先生 → 児童  books  { open, say, list: [カード] } … 本だなが変わるたびに、ぜんいんへ
 *                book   { id, book }   … 本 1 さつ（book が null なら、もう無い）
 *                voices { id, n, voices } … その本の感想が変わった（voices は、いま読んでいる人にだけ。ほかの人には数だけ）
 *                said   { id, how }    … 感想を受けとった（'wait' 先生が見てから・'shown' 出した・'no' 出せない・'gone' 先生が消した）
 *   児童 → 先生  read   { id }         … この本を読みたい            say  { id, book, text, name } … 感想 */
import { str, capText, normalizePics, normalizeBook, normalizeVoices, normalizeDropped, bookOf, VOICE_MAX, VOICES_MAX } from './shape.js';
import { uuid } from './store.js';

const looks = new WeakMap();
/** 友だちに見える中身（題名・名前・文・絵）を、短い印にしたもの。先生が見たときと、いまとで、中身が同じかをくらべる */
export const lookKey = (d) => {
    let k = looks.get(d);
    if (!k) {
        const s = JSON.stringify([d.title, d.name, d.content, (d.pics || []).map((p) => [p.pic, p.words])]);
        let a = 0xdeadbeef, b = 0x41c6ce57;
        for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
        looks.set(d, k = `${s.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`);
    }
    return k;
};
/** 出せる作品か（提出したもの・完了したもの）。書いている途中のものは、出さない */
export const canPut = (d) => d.status === 'submitted' || d.status === 'completed';
/** 本だなでのようす。'' 出していない・'out' 見えている・'redo' 書き直し中（とちゅうの文を、友だちに読まれないように、見せない）
 *  ・'again' 出したあとで中身が変わった。友だちに見えるのは、いつも先生が見たものだけ。出し直すか、「完了」にするまで、見せない */
export const shelfState = (d) => (!d || !d.pub ? '' : !canPut(d) ? 'redo' : d.pub.seen === lookKey(d) ? 'out' : 'again');
export const isOut = (d) => shelfState(d) === 'out';
export const outWorks = (db) => db.filter(isOut).sort((a, b) => a.pub.at - b.pub.at);
/** 本だなのものを変えた時刻。先生が前にさわったどの時刻よりも、後にする（sync.js の touchTime と同じ。つぎにつないだときに、新しいものだと分かるように） */
const shelfTime = (d, now) => Math.max(now, 1 + Math.max(d.shelfAt || 0, d.teacherAt || 0, d.returnedAt || 0));
/** 出版する（本だなに出す・出し直す）・本だなから はずす。出し直しても、本の番号はそのまま（読んでいる子の画面が切れない） */
export const publish = (d, now = Date.now()) => (isOut(d) ? d : setPub(d, { id: uuid(), at: now, ...d.pub, seen: lookKey(d) }, now));
export const unpublish = ({ pub, ...d }, now = Date.now()) => { const at = shelfTime(d, now); return pub ? { ...d, pubAt: at, shelfAt: at } : d; };
/** 出版の印を、決めたものにする（出し入れを「もどす」とき） */
export const setPub = (d, pub, now = Date.now()) => { const at = shelfTime(d, now); return { ...d, pub, pubAt: at, shelfAt: at }; };

/** その本の、みんなに見せてよい感想 */
export const voicesOf = (d, names = true) => (d.voices || []).filter((v) => v.ok).map((v) => ({ id: v.id, name: names ? v.name : '', text: v.text, at: v.at, ok: true }));
const coverOf = (d) => (d.pics || []).filter((p) => p.page === 1);
/** 本だなにならべる 1 さつぶん。mine … 見る児童の本か（自分の本の印がつき、感想は書けない） */
export const cardOf = (d, rule, mine = false) => ({ id: d.pub.id, title: d.title, name: rule.names ? d.name : '', look: bookOf(d), pics: coverOf(d), voices: (d.voices || []).filter((v) => v.ok).length, mine });
/** 開いて読む 1 さつぶん */
export const toBook = (d, rule) => ({ id: d.pub.id, title: d.title, name: rule.names ? d.name : '', content: d.content, at: d.pub.at, look: bookOf(d), pics: normalizePics(d.pics), voices: voicesOf(d, rule.names) });

/** 届いた本や、学級文庫のファイルの本を、ととのえる（児童の端末で） */
export const tidyBook = (raw) => {
    if (!raw || typeof raw !== 'object' || !str(raw.id, 60)) return null;
    return { id: str(raw.id, 60), title: str(raw.title, 200), name: str(raw.name, 60), content: capText(raw.content), at: Number(raw.at) > 0 ? Number(raw.at) : 0, book: normalizeBook(raw.look) || undefined, pics: normalizePics(raw.pics), voices: normalizeVoices(raw.voices).map((v) => ({ ...v, ok: true })) };
};
export const tidyCard = (raw) => {
    if (!raw || typeof raw !== 'object' || !str(raw.id, 60)) return null;
    return { id: str(raw.id, 60), title: str(raw.title, 200), name: str(raw.name, 60), book: normalizeBook(raw.look) || undefined, pics: normalizePics(raw.pics), voices: Math.max(0, Math.round(Number(raw.voices)) || 0), mine: raw.mine === true };
};

export const SAY_EACH = 10;                      // 1 人が、1 さつに書ける感想の数（同じものを何度も送るいたずらを止める）
const flat = (s) => s.replace(/\s/g, '');
/** 感想を書いた人の名前。その端末から届いた、いちばん新しい作品の名前を使う（ほかの人の名前で書けないように）。まだ何も届いていないときだけ、送ってきた名前 said。
 *  同じ端末から、ちがう名前で提出したことがあれば、also に書く（先生が気づけるように） */
export const writerOf = (db, from, said) => {
    const works = db.filter((d) => d.clientId === from && flat(d.name)).sort((a, b) => (b.updatedTimestamp || 0) - (a.updatedTimestamp || 0)), name = works.length ? works[0].name : str(said, 40);
    const other = works.find((d) => d.status !== 'draft' && flat(d.name) !== flat(name));
    return { name, also: other ? other.name : '' };
};
/** 先生の端末で：児童から来た感想を、作品に足す → { how, d }（足さなかったら d は null）。also のある感想は、「すぐに出す」の決まりでも、先生を待つ */
export const addVoice = (d, { id, text, name, also, from }, rule, now = Date.now()) => {
    const body = str(text, VOICE_MAX).trim(), who = str(from, 60), list = d.voices || [], old = list.find((v) => v.id === id);
    if (old) return { how: old.ok ? 'shown' : 'wait', d: null };      // 返事が届かずに、もう一度送ってきた
    if ((d.dropped || []).includes(id)) return { how: 'gone', d: null };
    // いっぱいのときは、ことわる（古いものを押し出すと、1 人がたくさん書いて、友だちの感想を消せてしまう）
    if (rule.say === 'off' || !body || !str(id) || id.length > 60 || list.length >= VOICES_MAX || list.filter((v) => v.from === who).length >= SAY_EACH) return { how: 'no', d: null };
    const ok = rule.say === 'now' && !also;
    return { how: ok ? 'shown' : 'wait', d: { ...d, voices: normalizeVoices([...list, { id, name: str(name, 40), also, text: body, at: now, ok, from: who }]), shelfAt: shelfTime(d, now) } };
};
/** 感想を、出す・消す・消したものをもどす */
export const showVoice = (d, id, now = Date.now()) => ({ ...d, voices: (d.voices || []).map((v) => (v.id === id ? { ...v, ok: true } : v)), shelfAt: shelfTime(d, now) });
export const dropVoice = (d, id, now = Date.now()) => ({ ...d, voices: (d.voices || []).filter((v) => v.id !== id), dropped: normalizeDropped([...(d.dropped || []), id]), shelfAt: shelfTime(d, now) });
export const undropVoice = (d, v, now = Date.now()) => ({ ...d, voices: normalizeVoices([...(d.voices || []), v].sort((a, b) => a.at - b.at)), dropped: (d.dropped || []).filter((id) => id !== v.id), shelfAt: shelfTime(d, now) });
/** まだ先生が見ていない感想 → [{ d, v }]（古いものから） */
export const waitingVoices = (db) => db.flatMap((d) => (d.voices || []).filter((v) => !v.ok).map((v) => ({ d, v }))).sort((a, b) => a.v.at - b.v.at);

/** 児童の端末へ返すときの作品。感想は、先生が出したものだけを、書いた端末の番号をとって渡す（消した感想の番号も、渡さない）。names … 感想を書いた人の名前も渡すか */
export const withOpenVoices = ({ dropped, pubAt, ...d }, names = true) => (d.voices ? { ...d, voices: voicesOf(d, names) } : d);

/* ---- 本だなのもの（出版の印・感想）を、2 つの写しから合わせる ---- */
export const shelfPart = ({ pub, pubAt, voices, dropped, shelfAt }) => ({ pub, pubAt, voices, dropped, shelfAt });
/** 児童の端末で：先生が、あとでさわったほう。a のほうが新しければ null */
export const laterShelf = (a, b) => ((b.shelfAt || 0) > (a.shelfAt || 0) ? { ...shelfPart(b), voices: b.voices || a.voices } : null);
/** 先生の端末で：控えを読みこんだときや、2 つのタブで開いているとき。感想は、どちらかにあれば残す（消したものは、もどさない）。出版の印は、あとで出し入れしたほう。
 *  ⚠️ 新しいほうを丸ごと選ぶと、家でとった控えを学校で読みこんだだけで、そのあとに来た感想が消える。a から変わらなければ null */
export const bothShelves = (a, b) => {
    const dropped = normalizeDropped([...(a.dropped || []), ...(b.dropped || [])]), gone = new Set(dropped), map = new Map(), when = (d) => d.pubAt || (d.pub ? d.pub.at : 0), p = when(b) > when(a) ? b : a;
    for (const v of [...(a.voices || []), ...(b.voices || [])]) { const w = map.get(v.id); if (!gone.has(v.id)) map.set(v.id, w ? { ...w, ok: w.ok || v.ok } : v); }
    const voices = a.voices || b.voices ? normalizeVoices(Array.from(map.values()).sort((x, y) => x.at - y.at)) : undefined, same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    return p === a && same(voices, a.voices) && same(dropped, a.dropped || []) ? null : { pub: p.pub, pubAt: p.pubAt, voices, dropped: dropped.length ? dropped : undefined, shelfAt: Math.max(a.shelfAt || 0, b.shelfAt || 0) || undefined };
};
/** 作品に出てくる絵の印（重なりはとる） */
export const picIdsOf = (...works) => Array.from(new Set(works.flatMap((d) => ((d && d.pics) || []).map((p) => p.pic))));
