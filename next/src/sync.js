/* sync.js — 同じ作品が、先生の端末と児童の端末で食いちがったときの合わせ方。画面は持たない。
 *
 * きまりは 1 つ：書いた人のものは、書いた人の端末が正しい。
 *   本文・題名・名前・メモ・「なおした」の印・さし絵・本の見た目 … 児童   赤ペン・ひとこと・スタンプ・返却・出版の印・感想 … 先生
 *
 * ⚠️ 前の版は、届いた作品でまるごと置きかえていた。すると
 *      ・児童が直している最中に、先生が赤ペンを 1 つ足すと、打ったばかりの文が消える
 *      ・先生が赤ペンを入れたあとで、児童の端末から古い写しが届くと、赤ペンが消える
 *    の両方が起きた。 */
import { RETURNED_STATUSES, admitDraft } from './store.js';
import { parseCorrectionData } from './text.js';
import { withOpenVoices, publish, shelfPart, laterShelf, bothShelves } from './library.js';

/** 赤ペンに、相手の端末の「なおした」の印を写す。コメントが書きかわっていたら、写さない（もう一度見てもらう） */
const withDone = (items, other) => {
    const map = new Map(other.map(x => [x.id, x]));
    return items.map(x => { const y = map.get(x.id); return y && y.comment === x.comment && y.status !== x.status ? { ...x, status: y.status } : x; });
};
/** 書いた人のもののうち、無くてもよいもの。無いのは「外した」なので、相手の端末に残っていても、もどさない */
const ownOf = ({ memo, pics, book }) => ({ memo, pics, book });
const later = (a, b) => Math.max(a || 0, b || 0) || undefined;
/** 児童が、文を書いた時刻 */
const written = (d) => d.updatedTimestamp || 0;
/** 先生が、赤ペン・ひとこと・スタンプ・返却で、最後にさわった時刻 */
const penTime = (d) => Math.max((d && d.teacherAt) || 0, (d && d.returnedAt) || 0);
/** 本だなのもの（出版の印・感想）も入れて、先生の端末で最後に変わった時刻。児童の端末に、新しいものを送るかどうかは、これで決める */
export const teacherTime = (d) => Math.max(penTime(d), (d && d.shelfAt) || 0);

/** 前の版で返した作品に、返した時刻を足す（前の版は、返した時刻を持っていない） */
export const withReturnTime = (d) => (RETURNED_STATUSES.includes(d.status) && !d.returnedAt ? { ...d, returnedAt: d.updatedTimestamp || 1 } : d);
/** 先生の端末で：前の版で赤ペンを入れた作品にも、さわった時刻を足す（無いと、つぎに児童がつないだときに、赤ペンが届かない） */
export const withTeacherTime = (raw) => {
    const d = withReturnTime(raw);
    return !teacherTime(d) && d.correction && parseCorrectionData(d.correction, '').items.length ? { ...d, teacherAt: d.updatedTimestamp || 1 } : d;
};

/** 児童の端末で：先生から届いた作品 theirs を、手もとの作品 mine に合わせる */
export const fromTeacher = (mine, theirs) => {
    if (!mine) return { ...theirs, deletedAt: undefined };
    const a = parseCorrectionData(mine.correction, mine.content), b = parseCorrectionData(theirs.correction, theirs.content);
    // もう見た返却が、もう一度届いただけなら、状態は動かさない（出し直したあとに「再提出」へもどらないように）
    const fresh = RETURNED_STATUSES.includes(theirs.status) && (!theirs.returnedAt || theirs.returnedAt > (mine.returnedAt || 0));
    // ⚠️ updatedTimestamp は、児童が文を書いた時刻のまま動かさない。返された時刻にすると、家で書き直して持ってきたファイルのほうが、古く見えてしまう
    return {
        ...theirs, ...mine, ...ownOf(mine),
        correction: b.items.length || theirs.correction ? JSON.stringify({ baseText: b.baseText, items: withDone(b.items, a.items) }) : '',
        note: theirs.note, stamp: theirs.stamp, pub: theirs.pub,
        voices: theirs.voices || mine.voices,       // 無いのは、先生がべつの端末に替えて、感想を知らないとき。もらった感想を消さない（先生が消したときは、空の並びで来る）
        teacherAt: theirs.teacherAt, shelfAt: theirs.shelfAt, returnedText: theirs.returnedText,
        returnedAt: later(mine.returnedAt, theirs.returnedAt),
        status: fresh ? theirs.status : mine.status,
    };
};

/** 先生の端末で：児童から来た作品（つないで届いたもの・児童のファイル）を、受けとれる形にする。
 *  つけ直した番号（sourceId）は、先生の端末だけが決める。児童が書いて送ったものを信じると、ほかの子の作品を置きかえられてしまう。
 *  赤ペンの時刻が、いまより先なら、いまにする（その子の写しの赤ペンが、いつまでも先生のものより新しくならないように） */
export const admitWork = (raw, now = Date.now()) => {
    const { sourceId, ...d } = admitDraft(raw);
    for (const k of ['teacherAt', 'returnedAt']) if (d[k] > now) d[k] = now;
    return d;
};
/** 先生の端末で：児童から届いた作品 theirs を、手もとの作品 mine に合わせる */
export const fromStudent = (mine, { pub, pubAt, voices, dropped, shelfAt, ...theirs }) => {
    // 本だなに出すものと感想は、先生の端末だけが決める。児童の端末から来たものでは、けっして変えない
    if (!mine) return theirs;
    // 前に使った端末に残っていた写しが、つないだだけで、ほかの端末で書いた新しい文や、提出したものを、置きかえないように。
    // 「提出する」をおしたものは、いつでも受けとる（端末の時計は、ずれていることがある）
    if (mine.clientId && theirs.clientId && mine.clientId !== theirs.clientId && theirs.status !== 'submitted' && (written(theirs) < written(mine) || mine.status === 'submitted' || mine.status === 'completed')) return mine;
    // 赤ペン・ひとこと・スタンプは、先生の端末のものを使う（先生が消したものが、児童の端末の古い写しでもどらないように）。先生が端末を替えたときだけは、児童の写しのほうが新しい
    const word = (theirs.teacherAt || 0) > (mine.teacherAt || 0) ? theirs : mine;
    let correction = theirs.correction;
    if (word === mine && mine.correction) {
        const a = parseCorrectionData(mine.correction, mine.content), b = parseCorrectionData(theirs.correction, theirs.content);
        correction = JSON.stringify({ baseText: a.baseText, items: withDone(a.items, b.items) });
    }
    // 児童がまだ見ていない返却があるうちは、提出のほかでは、状態を動かさない（児童の端末が submitted を送るのは、「提出する」をおしたときだけ）
    const unseen = (mine.returnedAt || 0) > (theirs.returnedAt || 0) && theirs.status !== 'submitted';
    return {
        ...mine, ...theirs, ...ownOf(theirs), correction,
        note: word.note, stamp: word.stamp,
        teacherAt: later(mine.teacherAt, theirs.teacherAt), returnedAt: later(mine.returnedAt, theirs.returnedAt),
        returnedText: mine.returnedText !== undefined ? mine.returnedText : theirs.returnedText, gotAt: mine.gotAt,
        status: unseen ? mine.status : theirs.status,
    };
};

/** 同じ作品の写しが 2 つあるとき（2 つのタブ・ファイル・書きかけの控え）、1 つにする。
 *  文は、あとで書いたほう。赤ペン・ひとこと・返却は、先生があとでさわったほう。本だなのものは、shelves で合わせる。y に新しいものが無ければ、x をそのまま返す */
export const joinCopies = (x, y, shelves = laterShelf) => {
    const [a, b] = written(y) > written(x) ? [y, x] : [x, y], pen = penTime(b) > penTime(a), shelf = shelves(a, b);
    return pen || shelf ? { ...(pen ? { ...fromTeacher(a, b), gotAt: b.gotAt } : a), ...(shelf || shelfPart(a)) } : a;
};
/** 先生の端末での、合わせ方（控えを読みこむとき・2 つのタブ） */
export const joinDesk = (x, y) => joinCopies(x, y, bothShelves);
/** 児童が書いたもの */
export const OWN_KEYS = ['title', 'class', 'name', 'content', 'memo', 'pics', 'book'];
/** くらべるための文字。中の項目の順は、気にしない（端末やタブによって、ならびがちがう） */
const signOf = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x));
/** 中身が同じか（書いた時刻だけがちがうものは、同じ） */
export const sameWork = (a, b, keys = [...OWN_KEYS, 'checks', 'status', 'correction', 'note', 'stamp', 'pub', 'voices', 'returnedAt']) => keys.every(k => a[k] === b[k] || signOf(a[k]) === signOf(b[k]));

/** 先生の端末で：児童が書き出したファイル d を読みこむ。手もとのほうが新しければ、文はそのまま（前のファイルを開いて、新しい提出を消さないように） */
export const fromFile = (mine, d) => {
    if (mine && !(written(d) > written(mine) || (written(d) === written(mine) && mine.status === 'draft'))) return joinCopies(mine, d, () => null);
    // 書きかけのまま書き出していても、先生に渡したのなら、提出として受けとる（返した作品は、そのあとで書き直していれば）
    return fromStudent(mine, d.status === 'draft' || (d.status === 'rework' && written(d) > (d.returnedAt || 0)) ? { ...d, status: 'submitted' } : d);
};

/* ---- 同じ番号の、ちがう子の作品 ----
   先生が書き出しのファイルをクラスに配ると、みんなの作品が同じ番号になる。番号だけで合わせると、あとの子の作品で、前の子の作品が消える。
   先生の端末では、端末の番号を足して分ける（sourceId … 児童の端末での、もとの番号） */
const bare = (s) => String(s || '').replace(/\s/g, '');
const samePerson = (a, b) => (!!a.clientId && a.clientId === b.clientId) || (bare(a.name) && bare(b.name) ? bare(a.name) === bare(b.name) : !a.clientId || !b.clientId);
/** 児童から来た作品 d に、先生の一覧の中での番号をつける */
export const claim = (list, d) => {
    const id = d.sourceId || d.id, own = `${id}@${d.clientId || bare(d.name)}`, same = list.find(x => x.id === id);
    return list.some(x => x.id === own) || (same && !samePerson(same, d)) ? { ...d, id: own, sourceId: id } : d;
};
/** 児童へ渡すとき：番号を、児童の端末でのものにもどす。感想は、先生が出したものだけにする。names … 感想を書いた人の名前も渡すか */
export const forStudent = (raw, names = true) => { const { sourceId, ...d } = withOpenVoices(raw, names); return sourceId ? { ...d, id: sourceId } : d; };

/** 前に返したときの本文（くらべて見るときの、もとの文）。まだ返していなければ空 */
export const lastSeenText = (d) => (typeof d.returnedText === 'string' ? d.returnedText : parseCorrectionData(d.correction, '').baseText);

/** 赤ペンを、しまう形にする（番号は、見せるときに数え直すので持たない） */
const pack = (baseText, items) => JSON.stringify({ baseText, items: items.map(({ no, ...x }) => x) });

/** 先生が、赤ペンを足す・直す・消す。change は、いまの本文に合わせた赤ペンの一覧を受けとって、新しい一覧を返す */
export const editMarks = (draft, adjusted, change) => {
    const before = parseCorrectionData(draft.correction, '').baseText;
    const out = { ...draft, correction: pack(draft.content, change(adjusted)), teacherAt: Date.now() };
    // 赤ペンの土台は、いまの本文に替わる。児童が何を書きかえたかを見られるように、前に返した本文は別に残す
    if (before && before !== draft.content && out.returnedText === undefined) out.returnedText = before;
    return out;
};

/** 先生が、作品を返す（再提出・完了） */
export const giveBack = (draft, status, adjusted) => {
    const out = { ...draft, status, returnedAt: Date.now(), teacherAt: Date.now(), gotAt: undefined };
    // 赤ペンが無いまま返すときも、つぎに出し直されたときにくらべられるように、いまの本文を残す
    out.correction = pack(draft.content, draft.correction ? adjusted : []);
    out.returnedText = undefined;
    // 出してある作品が、書き直されてもどってきたとき：「完了」にしたなら、先生は、いまの文を見ている
    return status === 'completed' && out.pub ? publish(out) : out;
};

/** 控え（バックアップ）を、いまの一覧に足す。同じ作品は、文も赤ペンも、それぞれ新しいほうを残す → { list, added, renewed } */
export const mergeLists = (mine, theirs) => {
    const map = new Map(mine.map(d => [d.id, d]));
    let added = 0, renewed = 0;
    for (const d of theirs) {
        const m = map.get(d.id), one = m ? joinDesk(m, d) : d;
        if (one === m) continue;
        map.set(d.id, one);
        if (m) renewed++; else added++;
    }
    return { list: Array.from(map.values()), added, renewed };
};
