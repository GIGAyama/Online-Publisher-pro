/* sync.js — 同じ作品が、先生の端末と児童の端末で食いちがったときの合わせ方。画面は持たない。
 *
 * きまりは 1 つ：書いた人のものは、書いた人の端末が正しい。
 *   本文・題名・名前・メモ・「なおした」の印・さし絵・本の見た目 … 児童   赤ペン・ひとこと・スタンプ・返却・出版の印・感想 … 先生
 *
 * ⚠️ 前の版は、届いた作品でまるごと置きかえていた。すると
 *      ・児童が直している最中に、先生が赤ペンを 1 つ足すと、打ったばかりの文が消える
 *      ・先生が赤ペンを入れたあとで、児童の端末から古い写しが届くと、赤ペンが消える
 *    の両方が起きた。 */
import { str } from './shape.js';
import { DRAFT_STATUSES, RETURNED_STATUSES, admitDraft, hasWriting, normalizeDraft, timeAfter, uuid } from './store.js';
import { parseCorrectionData } from './text.js';
import { withOpenVoices, publish, shelfPart, laterShelf, bothShelves, picIdsOf } from './library.js';

/** 赤ペンに、相手の端末の「なおした」の印を写す。コメントが書きかわっていたら、写さない（もう一度見てもらう） */
const withDone = (items, other) => {
    const map = new Map(other.map(x => [x.id, x]));
    return items.map(x => { const y = map.get(x.id); return y && y.comment === x.comment && y.status !== x.status ? { ...x, status: y.status } : x; });
};
/** 書いた人のもののうち、無くてもよいもの。無いのは「外した」なので、相手の端末に残っていても、もどさない */
const ownOf = ({ memo, pics, book, fileFrom }) => ({ memo, pics, book, fileFrom });
const later = (a, b) => Math.max(a || 0, b || 0) || undefined;
/** 先生の返却 theirs は、手もとの mine がまだ受けとっていないものか */
const isFresh = (mine, theirs) => RETURNED_STATUSES.includes(theirs.status) && (!theirs.returnedAt || theirs.returnedAt > (mine.returnedAt || 0));
/** 児童が、文を書いた時刻 */
const written = (d) => d.updatedTimestamp || 0;
/** 先生が、赤ペン・ひとこと・スタンプ・返却で、最後にさわった時刻 */
export const penTime = (d) => Math.max((d && d.teacherAt) || 0, (d && d.returnedAt) || 0);
/** 本だなのもの（出版の印・感想）も入れて、先生の端末で最後に変わった時刻。児童の端末に、新しいものを送るかどうかは、これで決める */
export const teacherTime = (d) => Math.max(penTime(d), (d && d.shelfAt) || 0);

/** 先生が、いまさわった時刻。前にさわったどの時刻よりも、かならず後にする（端末の時計が直ったあとでも、つぎにつないだときに、新しいものだと分かるように） */
export const touchTime = (d) => timeAfter(teacherTime(d));

/** 前の版で返した作品に、返した時刻を足す（前の版は、返した時刻を持っていない） */
export const withReturnTime = (d) => (RETURNED_STATUSES.includes(d.status) && !d.returnedAt ? { ...d, returnedAt: d.updatedTimestamp || 1 } : d);
/** 先生の端末で：前の版で赤ペンを入れた作品にも、さわった時刻を足す（無いと、つぎに児童がつないだときに、赤ペンが届かない） */
export const withTeacherTime = (raw) => {
    const d = withReturnTime(raw);
    return !teacherTime(d) && d.correction && parseCorrectionData(d.correction, '').items.length ? { ...d, teacherAt: d.updatedTimestamp || 1 } : d;
};

/** a と b のうち、あとで返したほうの returnedNo（同じなら a） */
const lastNo = (a, b) => ((b.returnedAt || 0) > (a.returnedAt || 0) ? b : a).returnedNo;
/** 児童の端末で：先生から届いた作品 theirs を、手もとの作品 mine に合わせる */
export const fromTeacher = (mine, theirs) => {
    if (!mine) return { ...theirs, deletedAt: undefined };
    const a = parseCorrectionData(mine.correction, mine.content), b = parseCorrectionData(theirs.correction, theirs.content);
    // もう見た返却が、もう一度届いただけなら、状態は動かさない（出し直したあとに「再提出」へもどらないように）
    const fresh = isFresh(mine, theirs);
    // ⚠️ updatedTimestamp は、児童が文を書いた時刻のまま動かさない。返された時刻にすると、家で書き直して持ってきたファイルのほうが、古く見えてしまう
    return {
        ...theirs, ...mine, ...ownOf(mine),
        correction: b.items.length || theirs.correction ? JSON.stringify({ baseText: b.baseText, items: withDone(b.items, a.items) }) : '',
        note: theirs.note, stamp: theirs.stamp, pub: theirs.pub,
        voices: theirs.voices || mine.voices,       // 無いのは、先生がべつの端末に替えて、感想を知らないとき。もらった感想を消さない（先生が消したときは、空の並びで来る）
        teacherAt: theirs.teacherAt, shelfAt: theirs.shelfAt, returnedText: theirs.returnedText, returnedNo: lastNo(theirs, mine), elsewhere: theirs.elsewhere,
        returnedAt: later(mine.returnedAt, theirs.returnedAt),
        status: fresh ? theirs.status : mine.status,
    };
};

/** 先生の端末で：児童から来た作品（つないで届いたもの・児童のファイル）を、受けとれる形にする。
 *  つけ直した番号（sourceId）は、先生の端末だけが決める。児童が書いて送ったものを信じると、ほかの子の作品を置きかえられてしまう。
 *  赤ペンの時刻が、いまより先なら、いまにする（その子の写しの赤ペンが、いつまでも先生のものより新しくならないように）。
 *  elsewhere … 先生が見たのは、これとはちがう作品だと、児童の端末が知っているもの（acceptReturn）。合わせるときに見るだけで、先生の端末にはしまわない */
export const admitWork = (raw, now = Date.now()) => {
    const { sourceId, ...d } = admitDraft(raw);
    for (const k of ['teacherAt', 'returnedAt']) if (d[k] > now) d[k] = now;
    return raw && raw.elsewhere ? { ...d, elsewhere: str(raw.elsewhere, 20) } : d;
};
/** 先生の端末で：つないでいる端末 key から、じかに届いた作品。書いた端末は、いつも、その端末とする（書いてある番号は、信じない）。
 *  opened … 書いてある番号がちがうので、その端末では、ほかの端末のファイルを開いただけで、何も書いていない（合わせるときに見るだけ） */
export const admitLive = (raw, key) => { const d = admitWork(raw); return { ...d, clientId: key, ...(d.clientId && d.clientId !== key && { opened: true }) }; };
/** 先生の端末で：児童から届いた作品 theirs を、手もとの作品 mine に合わせる */
export const fromStudent = (mine, { pub, pubAt, voices, dropped, shelfAt, elsewhere, opened, ...theirs }) => {
    // 本だなに出すものと感想は、先生の端末だけが決める。児童の端末から来たものでは、けっして変えない
    if (!mine) return theirs;
    // 前に使った端末に残っていた写しや、ファイルを開いただけの写しが、つないだだけで、ほかの端末で書いた新しい文や、提出したものを、置きかえないように。
    // 「提出する」をおしたものは、いつでも受けとる（端末の時計は、ずれていることがある）
    const other = mine.clientId && theirs.clientId && mine.clientId !== theirs.clientId && theirs.status !== 'submitted';
    if (other) {
        if (written(theirs) < written(mine)) return mine;
        // 文が同じなら、どちらかは、ファイルを開いただけ。書いた端末の番号は、かえない（つぎの返却が、そちらへ行ってしまう）。手もとのものが、ファイルを開いたほうから先に届いていたときだけ、もとの端末のものにする（そちらも、つづきのファイルを開いただけなら（opened）、しない）
        if (written(theirs) === written(mine) ? opened || mine.fileFrom !== theirs.clientId : mine.status === 'submitted') return mine;
    }
    const back = mine.returnedAt || 0, seen = theirs.returnedAt || 0;
    // 「完了」にした作品は、同じ端末からでも、まだ出していない文では置きかえない（提出を取り消して書いたつづきなど。見ていない文が、「完了」になってしまう）。
    // 受けとるのは、先生が見た文に、数文字を打ちたしたばかりのものだけ（返却と入れちがいになった。児童の端末でも、そのまま「完了」になる。acceptReturn）。ほかの端末のファイルを開いただけのもの（opened）は、ここで打ったものではない
    const shut = mine.status === 'completed' && theirs.status !== 'submitted', known = seen <= back;
    if (shut && (written(theirs) !== written(mine) || !sameWork(theirs, mine, SEEN_KEYS)) && (doneApart({ elsewhere }) || (known && (opened || !justTyped(mine, theirs))))) return mine;
    // 赤ペン・ひとこと・スタンプは、先生の端末のものを使う（先生が消したものが、児童の端末の古い写しでもどらないように）。先生が端末を替えたときだけは、児童の写しのほうが新しい
    const word = (theirs.teacherAt || 0) > (mine.teacherAt || 0) ? theirs : mine;
    let correction = theirs.correction;
    if (word === mine && mine.correction) {
        const a = parseCorrectionData(mine.correction, mine.content), b = parseCorrectionData(theirs.correction, theirs.content);
        correction = JSON.stringify({ baseText: a.baseText, items: withDone(a.items, b.items) });
    }
    // 児童がまだ見ていない返却があるうちは、提出のほかでは、状態を動かさない（児童の端末が submitted を送るのは、「提出する」をおしたときだけ）。
    // 出してあるものは、ほかの端末から番号だけがもどるときは、そのまま。書いた端末から、提出でないものが来たなら、取り消したもの
    const still = (shut && known) || (mine.status === 'submitted' ? other : back > seen && theirs.status !== 'submitted');
    return {
        ...mine, ...theirs, ...ownOf(theirs), correction,
        note: word.note, stamp: word.stamp,
        teacherAt: later(mine.teacherAt, theirs.teacherAt), returnedAt: later(mine.returnedAt, theirs.returnedAt),
        returnedText: (word === mine && mine.correction ? mine : theirs).returnedText, returnedNo: lastNo(mine, theirs), gotAt: mine.gotAt,       // 前の文は、赤ペン（correction）と組にする。べつべつにすると、もっと前の文とくらべてしまう
        status: still ? mine.status : theirs.status,
    };
};

/** 同じ作品の写しが 2 つあるとき（2 つのタブ・ファイル・書きかけの控え）、1 つにする。
 *  文は、あとで書いたほう。赤ペン・ひとこと・返却は、先生があとでさわったほう。本だなのものは、shelves で合わせる。y に新しいものが無ければ、x をそのまま返す */
export const joinCopies = (x, y, shelves = laterShelf) => {
    const [a, b] = written(y) > written(x) ? [y, x] : [x, y], pen = penTime(b) > penTime(a), shelf = shelves(a, b);
    return pen || shelf ? { ...(pen ? { ...fromTeacher(a, b), gotAt: b.gotAt } : a), ...(shelf || shelfPart(a)) } : a;
};
/** 先生の端末での、合わせ方（控えやファイルを読みこむとき・2 つのタブ）。返したのが前の文で、そのあとに新しい文が届いていたら、その文はまだ見ていないので、
 *  出し直したものなら「提出」のまま、書いている途中のものなら、「完了」にはしない */
export const joinDesk = (x, y, shelves = bothShelves) => {
    const d = joinCopies(x, y, shelves), [a, b] = written(y) > written(x) ? [y, x] : [x, y];
    return d.status !== a.status && (a.status === 'submitted' || (d.status === 'completed' && !justTyped(b, a))) && !sawIn(b, a) ? { ...d, status: a.status } : d;
};
/** 児童が書いたもの */
export const OWN_KEYS = ['title', 'class', 'name', 'content', 'memo', 'pics', 'book'];
/** くらべるための文字。中の項目の順は、気にしない（端末やタブによって、ならびがちがう） */
const signOf = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x));
/** 文字を、同じかどうかだけが分かる数にする */
const numOf = (text) => { let n = 0; for (const c of text) n = (Math.imul(n, 31) + c.codePointAt(0)) | 0; return n; };
/** 中身が同じか（書いた時刻だけがちがうものは、同じ） */
export const sameWork = (a, b, keys = [...OWN_KEYS, 'checks', 'status', 'correction', 'note', 'stamp', 'pub', 'voices', 'returnedAt']) => keys.every(k => a[k] === b[k] || signOf(a[k]) === signOf(b[k]));

/** 文字 p と q の、ちがうところの長さ（はじめと終わりの、同じところをのぞく） */
const gapOf = (p, q) => {
    const n = Math.min(p.length, q.length); let i = 0, j = 0;
    while (i < n && p[i] === q[i]) i++;
    while (j < n - i && p[p.length - 1 - j] === q[q.length - 1 - j]) j++;
    return Math.max(p.length, q.length) - i - j;
};
const SOON = 10000, FEW = 60;
/** next は、先生が「完了」にした作品 done を書いた端末で、そのすぐあとに、数文字だけ打ちたした（消した）ものか。児童が打っている最中に「完了」にすると、こうなる。この数文字だけは、先生が見ていなくても、「完了」でよい。
 *  ⚠️ つながっているあいだに返したものか、では見分けられない。べつの作品を開いたままつないだときや、家で書いたファイルを開いたときは、つながっていても、先生に届いていない文がある */
const justTyped = (done, next) => {
    const t = written(next) - written(done);
    return !!done.clientId && done.clientId === next.clientId && t >= 0 && t < SOON && sameWork(done, next, ['pics', 'book']) && gapOf(done.title, next.title) + gapOf(lastSeenText(done) || done.content, next.content) <= FEW;
};

/** 先生の端末で：児童が書き出したファイル d を読みこむ。手もとのほうが新しければ、文はそのまま（前のファイルを開いて、新しい提出を消さないように） */
export const fromFile = (mine, { elsewhere, ...d }) => {
    if (mine && !(written(d) > written(mine) || (written(d) === written(mine) && mine.status === 'draft'))) return joinDesk(mine, d, () => null);
    // 書きかけのまま書き出していても、先生に渡したのなら、提出として受けとる（返した作品は、そのあとで書き直していれば。先生が見たのが、べつの作品だったものも）
    const wrote = d.status === 'draft' || (d.status === 'rework' && (written(d) > (d.returnedAt || 0) || elsewhere));
    // 「完了」にした作品に、先生がまだ見ていない文が来たときも（児童の端末では、もう「完了」になっていても）
    const unread = mine && mine.status === 'completed' && !(d.returnedAt > (mine.returnedAt || 0)) && !sameWork(d, mine, SEEN_KEYS);
    return fromStudent(mine, wrote || unread ? { ...d, status: 'submitted' } : d);
};

/* ---- 同じ番号の、ちがう子の作品 ----
   先生が書き出しのファイルをクラスに配ると、みんなの作品が同じ番号になる。番号だけで合わせると、あとの子の作品で、前の子の作品が消える。
   先生の端末では、端末の番号を足して分ける（sourceId … 児童の端末での、もとの番号） */
const bare = (s) => String(s || '').replace(/\s/g, '');
const samePerson = (a, b) => (!!a.clientId && a.clientId === b.clientId) || (bare(a.name) && bare(b.name) ? bare(a.name) === bare(b.name) : !a.clientId || !b.clientId);
/** 児童から来た作品 d に、先生の一覧の中での番号をつける */
export const claim = (list, d) => {
    const id = d.sourceId || d.id, own = `${id}@${d.clientId || bare(d.name)}`, to = (x) => ({ ...d, id: x, sourceId: id }), there = list.find(x => x.id === own);
    // 友だちのファイルを開いた端末からは、友だちの作品が先に来ていて、そのあとで、もとの端末のものになっていることがある。そのときは、この番号でも、ちがう子の作品
    if (there && (!d.clientId || samePerson(there, d))) return to(own);
    // もうあるなら、それと同じ作品。この端末で書いたもの・ファイルを受けわたした端末のもの（端末をかえた子。番号は、前の端末でつけ直してあることがある）・番号が同じもの、の順に見る。
    // べつの作品にすると、返したものが、いま使っている端末に届かない
    const mine = list.filter(x => (x.sourceId || x.id) === id && samePerson(x, d)), by = (f) => d.clientId && mine.find(f);
    const one = by(x => x.clientId === d.clientId) || by(x => x.clientId === d.fileFrom || x.fileFrom === d.clientId) || mine.find(x => x.id === id);
    return one ? (one.id === id ? d : to(one.id)) : list.some(x => x.id === id) ? to(there ? `${own}@${bare(d.name)}` : own) : d;
};
/** 児童へ渡すとき：番号を、児童の端末でのものにもどす。感想は、先生が出したものだけにする。names … 感想を書いた人の名前も渡すか */
export const forStudent = (raw, names = true) => { const { sourceId, ...d } = withOpenVoices(raw, names); return sourceId ? { ...d, id: sourceId } : d; };

/* ---- どの端末に届けるか ----
   書いた端末（clientId）だけに送ると、児童が提出したあとで端末をかえたとき、いま使っている端末には、赤ペンも返却も届かない。
   ただ、番号が同じでも、クラスに配ったファイルや、友だちのファイルを開いただけの、ほかの子の端末のことがある。
   その子あての言葉を、ほかの子に見せないように、つぎのぜんぶに当てはまるときだけ、その端末にも届ける。
     ・書いた端末が、しばらくつながっていない（peer.js の away）
     ・その端末の作品は、書いた端末のファイルを開いたもの（か、その逆）で、名前も同じ
     ・その端末で書いたほかの作品に、べつの名前のものが無い（ours）
     ・そういう端末が、1 台だけ
   もとの端末（書き出したほう）が、そこで書いた作品として、同じ名前で持っているときだけは、書いた端末がいても、そちらにも届ける。
   友だちの端末で開いただけのものが、先に届いていると、その端末が書いた端末になっているため（ほかに何も書いていない端末は、見分けられない。ours）。
   届けるのは赤ペンと返却だけで、児童の端末にある文は、けっして書きかえない */
/** 名前を、同じかどうかだけが分かる数にする。児童の端末にある名前（1 台を何人かで使っていることもある）を、そのまま送らなくてすむように */
const nameNo = (d) => numOf(`${d.sourceId || d.id}\n${bare(d.name)}`);
/** 児童の端末 me にある作品 d が、この端末を使っている子のものかを見分ける。
 *  この端末で書いたほかの作品に、べつの名前のものが 1 つでもあれば、友だちの作品を開いただけとみる（1 台を何人かで使っている端末も）。
 *  ⚠️ 同じ名前のものが「1 つでもある」だけでは足りない。友だちの作品を見ながら「新しく書く」と、友だちの名前のままの作品が、この端末で書いたものになる。
 *  名前をまだ書いていない作品しか無いときも、だれのものか分からないので、友だちの作品とみる。ほかに何も書いていない端末だけは、見分けられない */
const ours = (list, me) => {
    const here = new Map(), count = new Map();
    for (const d of list) if ((!d.clientId || d.clientId === me) && (bare(d.name) || hasWriting(d))) { const n = bare(d.name); here.set(d.id, n); count.set(n, (count.get(n) || 0) + 1); }
    return (d) => {
        const name = bare(d.name), rest = [...count].filter(([n, c]) => c > (here.get(d.id) === n ? 1 : 0)).map(([n]) => n), named = rest.filter(Boolean);
        return !d.deletedAt && !!name && (named.length ? named.every(n => n === name) : !rest.length);
    };
};
/** 児童の端末 me が、先生の端末に「持っている」と知らせる作品。番号 → [名前の数, もとの端末, 赤ペンと返却を、いつのぶんまで持っているか]。
 *  この端末を使っている子のものか分からない作品（ours）は、名前の数を null にする（この端末で書いたものなら、返却を届けるときに、時刻は要る） */
export const holding = (list, me) => { const is = ours(list, me); return Object.fromEntries(list.map(d => [d.id, [...(is(d) ? [nameNo(d), d.fileFrom || (d.clientId === me ? '' : d.clientId || '')] : [null, '']), penTime(d)]])); };
/** それを、受けとれる形にする */
export const worksOf = (raw) => new Map(Object.entries(raw && typeof raw === 'object' ? raw : {}).slice(0, 3000).filter(([, w]) => Array.isArray(w)).map(([id, w]) => [str(id, 200), { no: w[0], from: str(w[1], 200), at: Number(w[2]) || 0 }]));
/** 児童の端末が知らせてきた、先生の時刻（作品ごとに、いつのぶんまで持っているか。本だなのものもふくむ）を、受けとれる形にする */
export const timesOf = (raw) => new Map(Object.entries(raw).slice(0, 6000).map(([id, t]) => [str(id, 200), Number(t) || 0]));
/** 児童の端末 me にある作品 d は、友だちの作品のファイルを開いただけで、まだ何も書いていないものか。先生の端末へは送らない（送ると、この端末が書いた端末になって、返却が本人に届かない） */
export const justLooking = (list, d, me) => !!bare(d.name) && !!d.clientId && d.clientId !== me && !ours(list, me)(d);
/** 児童の端末 me から、先生に渡す形にする。友だちの作品を開いただけなら、もとの端末は知らせない（書きかえて出したものへの言葉が、その友だちに届かないように） */
export const forTeacher = (list, d, me) => (!d.fileFrom || ours(list, me)(d) ? d : { ...d, fileFrom: undefined });
/** 先生の端末で：作品 d の赤ペンと返却を届ける、児童の端末の番号。はじめの 1 つは、書いた端末。
 *  guests … いまつながっている端末 { key 番号, works その端末にある作品（worksOf）}　away(key) … その端末が、しばらくつながっていないか */
export const devicesOf = (d, list, guests, away) => {
    if (!d.clientId) return [];
    const gone = away(d.clientId);
    if (!bare(d.name) || (!gone && !d.fileFrom)) return [d.clientId];
    const id = d.sourceId || d.id, no = nameNo(d), more = guests.filter(g => {
        const w = g.works && g.works.get(id);
        // その端末のぶんが、一覧にべつにあるなら（claim）、ちがう子
        return !!w && w.no === no && (w.from === d.clientId || d.fileFrom === g.key) && !list.some(x => x !== d && x.clientId === g.key && (x.sourceId || x.id) === id);
    });
    const to = more.find(g => g.key === d.fileFrom && !g.works.get(id).from) || (gone && more.length === 1 && more[0]);
    return to ? [d.clientId, to.key] : [d.clientId];
};
/** 先生の端末で：つながってきた児童の端末へ、作品 d のものを送るか。have … その端末にあるぶんの、先生の時刻（本だなのものもふくむ）　w … その端末にある作品（worksOf の 1 つ）。
 *  感想だけが先に届いていても、赤ペンがまだなら送る（家で赤ペンを入れた控えを、あとから読みこんだとき） */
export const lacks = (d, have, w) => teacherTime(d) > (have || 0) || (!!w && penTime(d) > w.at);
/** 先生の端末で：返したものか、本だなのもの（出版の印・感想）が、つながっているのに、まだ届いていない端末 → [[端末の番号, 作品, 返したものか], …]
 *  （さわったときは、書いた端末が切れたばかりで、べつの端末には、まだ届けられなかった。返したあとで、べつの端末が、つづきを書きはじめた）。
 *  まだ返していない赤ペンとひとことは、書いている途中かもしれないので、ここでは数えない。guests の times … その端末が持っている、先生の時刻（timesOf）。前の版の児童の端末には無い */
export const owing = (list, guests, away) => list.filter(d => d.shelfAt || RETURNED_STATUSES.includes(d.status)).flatMap(d => devicesOf(d, list, guests, away).flatMap(key => {
    const g = guests.find(x => x.key === key), id = d.sourceId || d.id, w = g && g.works && g.works.get(id);
    if (!g || !g.times) return [];
    const have = g.times.get(id) || 0, back = RETURNED_STATUSES.includes(d.status) && d.returnedAt > (w ? w.at : have);
    return back || (d.shelfAt || 0) > have ? [[key, d, back]] : [];
}));
/** 児童の端末 me で：先生から届いた作品 theirs は、手もとの作品 mine のことか（番号が同じだけの、ほかの子の作品や、開いただけの友だちの作品なら、受けとらない） */
export const isMyWork = (list, mine, theirs, me) => !theirs.clientId || theirs.clientId === me || (!!mine && bare(mine.name) === bare(theirs.name) && ours(list, me)(mine));
/** 先生に見てもらうもの。べつの端末とここがちがえば、この端末のぶんは、まだ見てもらっていない */
export const SEEN_KEYS = ['title', 'content', 'pics', 'book'];
/** この作品の、先生に見てもらうところを、数にしたもの。児童の端末で、提出したとき・返ってきたとき・ファイルを開いたときに、handed にしまう */
export const handNo = (d) => numOf(signOf(SEEN_KEYS.map(k => d[k])));
/** 返してある作品 d で、先生が見ていたのは、作品 x か。⚠️ 返したあとで、つづきが届いていると、d の中身は、先生が見たものとはちがう。
 *  returnedNo … 返したときの、作品の数（giveBack）。前の版で返したものには無いので、そのときは、文でくらべる */
const sawIn = (d, x = d) => {
    if (d.returnedNo !== undefined) return d.returnedNo === handNo(x);
    const text = lastSeenText(d) || d.content;
    return text === x.content && (text !== d.content || sameWork(x, d, SEEN_KEYS));
};
/** 児童の端末で：この作品は、いまのまま、先生に出したことがあるか（先生が見て、返したものも）。handed の無いものは、ファイルや、前の版で返ってきたもの（先生が見たものと同じか。前の版のものなら、返ってから書きかえていなければ） */
const handedIn = (d) => d.status === 'submitted' || (d.handed !== undefined ? d.handed === handNo(d) : (d.returnedNo !== undefined || d.returnedAt > written(d)) && sawIn(d));
/** handed にしまう数。いまのまま出したことがあるなら、いまの数。無ければ、前に出したときの数（まだ出していなければ 0） */
export const handMark = (d) => (handedIn(d) ? handNo(d) : d.handed || 0);
/** 児童の端末 me で：手もとの mine は、「完了」になった done より前の文で、もう出したことがあるもの（か、ファイルを開いただけで、ここでは書いていないもの）か。
 *  なら、いっしょに「完了」でとじてよい（書けるようにすると、前の文をもう一度出して、完了したものを置きかえてしまう）。そうでないものは、まだ見てもらっていない、この子の文 */
const behind = (mine, done, me) => written(done) > written(mine) && (handedIn(mine) || (!!mine.clientId && mine.clientId !== me));
/** 児童の端末 me で：先生から届いた作品 theirs を受けとる。先生が見たのが、この端末にあるものとちがったら、elsewhere に入れて返す。
 *    'before' … 先生が「完了」にしたのは、この端末で前に出した作品（提出を取り消して、つづきを書いていた）　ほか … べつの端末でつくった作品の、そのときの状態
 *    いま打っていた数文字がちがうだけなら（justTyped）、そのまま「完了」にする。
 *  ⚠️ ちがう作品への「完了」では、この端末のぶんは、まだ見てもらっていないので、書けるままにする（出していないつづきが、出せなくなってしまう）。「完了」でとじてよいのは、behind のときだけ。
 *     出してあるものでも、「再提出」にする（先生の端末に、それが無い。べつの端末を使っているか、前の控えにもどした。もう一度出せるように） */
export const acceptReturn = (mine, theirs, me) => {
    const d = fromTeacher(mine, theirs), apart = !!mine && !sameWork(theirs, mine, SEEN_KEYS);
    const before = apart && theirs.status === 'completed' && (doneApart(mine) || (isFresh(mine, theirs) && (mine.status === 'submitted' || !justTyped(theirs, mine))));
    d.elsewhere = apart && theirs.clientId && theirs.clientId !== me ? theirs.status : before ? 'before' : undefined;
    // ⚠️ 中身が同じでも、先生が見たものとはかぎらない（返したあとで届いたつづきに、返却がついて、もどってくる）
    if (apart || theirs.status !== 'draft') d.handed = !apart && (theirs.status === 'submitted' || sawIn(theirs)) ? handNo(d) : handMark(mine || d);
    if (d.elsewhere && d.status === 'completed' && mine.status !== 'completed' && !behind(mine, theirs, me)) d.status = 'rework';
    return d;
};
/** 先生が「完了」にしたのが、この端末にあるものとは、ちがう作品か */
export const doneApart = (d) => d.elsewhere === 'completed' || d.elsewhere === 'before';
/** 先生が見たほうと、同じ作品になったときの状態。そちらが「完了」なら「完了」、こちらだけが「完了」なら、そちらの状態（まだ見ていないものや「再提出」を、「完了」と見せない） */
export const metStatus = (d) => (doneApart(d) ? 'completed' : d.status === 'completed' ? d.elsewhere : d.status);
/** 児童の端末で：ファイルの作品 raw を、受けとれる形にする → [作品, その返却で、先生が見たほうの作品]。
 *  先生に渡すために「提出」の印がついたファイルも、開いたら、つづきを書けるようにする（もう出したことは、handed に残す）。
 *  先生が見たほうは、いつもは、その作品。保存した端末で、ちがう作品への返却だと分かっていたもの（elsewhere）なら、いっしょに入っている seen のほう（student.jsx の exportWork）。
 *  前の版のファイルで、seen が入っていないか、どの端末のものか書いていなければ、分からないので null（ファイルの作品を、先生が見たことにしない） */
export const admitFile = (raw) => {
    const w = withReturnTime(admitDraft(raw)), d = { ...w, status: w.status !== 'submitted' ? w.status : w.returnedAt ? 'rework' : 'draft', handed: handMark(w) };
    if (!raw.elsewhere) return [d, d];
    const elsewhere = [...DRAFT_STATUSES, 'before'].find(x => x === raw.elsewhere);      // 知らない言葉を、状態にしない
    if (!elsewhere || !raw.seen || !str(raw.seen.clientId)) return [d, null];
    const part = (x) => Object.fromEntries([...SEEN_KEYS, 'clientId', 'updatedTimestamp'].map(k => [k, x[k]]));
    return [{ ...d, elsewhere }, { ...d, ...part(admitDraft({ ...raw, ...part(raw.seen) })), status: doneApart(raw) ? 'completed' : elsewhere }];
};
/** 児童の端末 me で：開いたファイルの作品 d（先生が見たのは seen。admitFile）を、手もとの作品 mine に合わせる。文は、あとで書いたほう。手もとの文のほうが新しくて、先生が返したファイルなら、返却だけを受けとる。
 *  それが前の文への返却で、手もとのものは、そのあとで出してあるなら、「提出」のまま（先生の端末での joinDesk と同じ） */
export const openCopy = (mine, d, me, seen = d) => {
    if (written(d) <= written(mine) && penTime(d) > penTime(mine)) {
        if (!seen) return mine;
        const x = acceptReturn(mine, seen, me), sent = mine.status === 'submitted' && written(seen) <= written(mine) && !sawIn(seen, mine);
        return { ...x, status: sent ? 'submitted' : x.status, gotAt: d.gotAt, ...(laterShelf(mine, d) || shelfPart(mine)) };
    }
    const one = joinCopies(mine, d);
    // 「完了」になったのは、手もとにあった前の文。べつの端末で書いた新しいつづきは、まだ見てもらっていない（ちがう文への「完了」だったなら（doneApart）、同じ文を出し直したものも）
    return one.status === 'completed' && mine.status === 'completed' && d.status !== 'completed' && written(d) > written(mine) && (doneApart(mine) || !sameWork(d, mine, SEEN_KEYS)) ? { ...one, status: 'rework', elsewhere: mine.elsewhere || 'before' } : one;
};

/** 児童の端末で：ファイルの作品 d を開いて、手もとの mine が x になった → 知らせ（elsewhere）といっしょに控えておく、先生が見たほうの作品（無ければ null）。
 *  知らせがファイルから来たのなら（返却が新しいか、返却は同じで、文が新しいとき）、ファイルに入っていたもの（seen）。そうでなければ、いままで「完了」になっていた、この端末のもの。
 *  この端末にあった知らせのままなら、しない（もう控えてある。ファイルの作品は、そのあとで出し直した、先生がまだ見ていないもののことがある） */
export const seenBy = (mine, x, d, seen) => {
    if (!x.elsewhere) return null;
    const lead = mine ? penTime(d) - penTime(mine) || written(d) - written(mine) : 1;
    return lead > 0 ? seen : mine.elsewhere ? null : mine;
};

/** 児童が書いたものだけを写した、べつの作品 */
export const twinOf = (d) => normalizeDraft({ id: uuid(), ...Object.fromEntries(OWN_KEYS.map(k => [k, d[k]])) });
/** 児童の端末 me で：作品 old が next に変わると、開けなくなるもの → べつの作品として残しておくもの（無ければ null）。
 *    ・next は「完了」なのに、old は、まだ見てもらっていない文（behind でない） → ふつうの作品として（「完了」した作品では「前の文にもどす」を開けないので、つづきが書けなくなってしまう）
 *    ・消える絵がある → ごみ箱に（文は「前の文にもどす」に残るが、絵は残らない）
 *  ⚠️ 書いた端末の番号は、消さないこと。友だちの作品だったとき、この端末で書いたものに見えて、その友だちへの返却が来てしまう（ours） */
export const keepOld = (old, next, me) => {
    const have = new Set(picIdsOf(next)), stay = next.status === 'completed' && old.status !== 'completed' && hasWriting(old) && !sameWork(old, next, SEEN_KEYS) && !behind(old, next, me);
    return stay || !picIdsOf(old).every(id => have.has(id)) ? { ...twinOf(old), clientId: old.clientId, fileFrom: old.fileFrom, updatedTimestamp: old.updatedTimestamp, deletedAt: stay ? old.deletedAt : Date.now() } : null;
};

/** 前に返したときの本文（くらべて見るときの、もとの文）。まだ返していなければ空 */
export const lastSeenText = (d) => (typeof d.returnedText === 'string' ? d.returnedText : parseCorrectionData(d.correction, '').baseText);

/** 赤ペンを、しまう形にする（番号は、見せるときに数え直すので持たない） */
const pack = (baseText, items) => JSON.stringify({ baseText, items: items.map(({ no, ...x }) => x) });

/** 先生が、赤ペンを足す・直す・消す。change は、いまの本文に合わせた赤ペンの一覧を受けとって、新しい一覧を返す */
export const editMarks = (draft, adjusted, change) => {
    const before = parseCorrectionData(draft.correction, '').baseText;
    const out = { ...draft, correction: pack(draft.content, change(adjusted)), teacherAt: touchTime(draft) };
    // 赤ペンの土台は、いまの本文に替わる。児童が何を書きかえたかを見られるように、前に返した本文は別に残す
    if (before && before !== draft.content && out.returnedText === undefined) out.returnedText = before;
    return out;
};

/** 先生が、作品を返す（再提出・完了） */
export const giveBack = (draft, status, adjusted) => {
    const at = touchTime(draft), out = { ...draft, status, returnedAt: at, teacherAt: at, gotAt: undefined, returnedNo: handNo(draft) };
    // 赤ペンが無いまま返すときも、つぎに出し直されたときにくらべられるように、いまの本文を残す
    out.correction = pack(draft.content, draft.correction ? adjusted : []);
    out.returnedText = undefined;
    // 出してある作品が、書き直されてもどってきたとき：「完了」にしたなら、先生は、いまの文を見ている
    return status === 'completed' && out.pub ? publish(out) : out;
};

/** 控え（バックアップ）を、いまの一覧に足す。同じ作品は、文も赤ペンも、それぞれ新しいほうを残す → { list, added, renewed, same … 変わらなかった数 }
 *  kid … 児童の端末で、作品をぜんぶファイルにしたもの。1 つずつ、だれの作品かを確かめて足す（ちがう子の作品が、同じ番号のことがある）。本だなのものは、受けとらない。
 *  もう出してある作品に、新しい文があったら、提出として受けとる（fromFile。先生が見ていないまま「完了」にしない）。まだ出していない作品は、そのまま（1 つずつのファイルとちがって、渡したい作品だけとはかぎらない） */
export const mergeLists = (mine, theirs, kid) => {
    const map = new Map(mine.map(d => [d.id, d]));
    let added = 0, renewed = 0, same = 0;
    for (const x of theirs) {
        const c = kid ? claim(Array.from(map.values()), x) : x, d = kid ? fromStudent(undefined, c) : c, m = map.get(d.id), one = !m ? d : kid && m.status !== 'draft' ? fromFile(m, c) : joinDesk(m, d);
        if (one === m) { same++; continue; }
        map.set(d.id, one);
        if (m) renewed++; else added++;
    }
    return { list: Array.from(map.values()), added, renewed, same };
};
