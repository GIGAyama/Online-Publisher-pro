/* store.js — 端末にしまうもの（作品・設定・先生の合言葉）の名前と形。画面は持たない。
 *
 * 先頭の import と export は、検査（tests/）から読むためのもの。組み立てるとき（tools/build.mjs）に外す。 */
import { str, capText, normalizePics, normalizeBook, normalizePub, normalizeVoices, normalizeDropped, TEXT_MAX, WORDS_MAX } from './shape.js';

export const TEACHER_DB_KEY = 'shuppan_pro_teacher_db_v1';
export const STUDENT_DB_KEY = 'shuppan_pro_student_db_v1';
export const CLIENT_ID_KEY = 'shuppan_pro_client_id_v1';
export const SETTINGS_KEY = 'shuppan_pro_settings_v1';
export const AUTOSAVE_KEY = 'shuppan_pro_autosave_v1';
export const READ_RECEIPTS_KEY = 'shuppan_pro_read_receipts_v1';

export const HISTORY_KEY = 'shuppan_pro_history_v1';     // 前の文（まちがって消したときに、もどすための控え）
export const PHRASES_KEY = 'shuppan_pro_phrases_v1';     // 先生が足した、いつもの言葉
export const CLASS_KEY = 'shuppan_pro_class_v1';         // 先生がクラスに配る、お題・めあて・用紙
export const LIBRARY_KEY = 'shuppan_pro_library_v1';     // みんなの本だなの決まり（感想の出し方・名前を出すか）

// ここから下は sessionStorage。このタブを閉じると消える（開き直しただけなら残る）
export const ROOM_KEY = 'shuppan_pro_room';              // 先生が開いている部屋の、あいことば
export const JOIN_KEY = 'shuppan_pro_join';              // 児童がつないでいる部屋の、あいことば
export const MODE_KEY = 'shuppan_pro_mode';              // 先生用の画面を開いていたか
export const LIBRARY_OPEN_KEY = 'shuppan_pro_library_open';   // 本だなを開いていたか。授業のはじめは、いつも閉じたところから
export const SEEN_KEY = 'shuppan_pro_seen';              // 児童が、この授業で読んだ本

/* 行のはじめに「、」「。」が来るときの置き方。
     school     … 前の行のいちばん下のマスに、いっしょに書く（国語の教科書の決まり）
     oidashi    … 前の行の終わりの字といっしょに、次の行へ送る（前の版の、はじめの設定）
     burasagari … マスの外に小さく出す */
export const KINSOKU = ['school', 'oidashi', 'burasagari'];
export const TEXT_SIZES = ['m', 'l', 'xl'];
export const DEFAULT_SETTINGS = { charsPerLine: 20, kinsokuMode: 'school', goal: 0, textSize: 'm', voiceRate: 1 };
export const DRAFT_STATUSES = ['draft', 'submitted', 'rework', 'completed', 'returned'];
export const RETURNED_STATUSES = ['rework', 'completed', 'returned'];
export const STAMPS = ['hanamaru', 'sakura', 'star', 'seen'];

/* ------------------------------------------------------------------
   先生用の合言葉の持ち方

   そのままの文字では、しまわない。合言葉を読めるということは、先生用の画面に
   入れるということなので、SHA-256 のハッシュだけを置く。元の文字には戻せない。
   ------------------------------------------------------------------ */
export const TEACHER_PASS_HASH_KEY = 'shuppan_pro_teacher_password_hash';

// crypto.subtle はセキュアコンテキスト（https / localhost）でしか使えない。
// 使えない環境では合言葉を安全にしまえないので、黙って平文に戻さず、はっきり断る。
export const sha256Hex = async (text) => {
    const c = window.crypto;
    if (!c || !c.subtle) {
        throw new Error('この環境ではパスワードを安全に保存できません。https で開いてください。');
    }
    const buf = await c.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
    return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
};

export const hasTeacherPassword = () => !!localStorage.getItem(TEACHER_PASS_HASH_KEY);


// crypto.randomUUID はセキュアコンテキスト限定。校内のhttp配信やfile://でも
// 起動時に落ちないようフォールバックを用意する。
export const uuid = () => {
    const c = window.crypto || window.msCrypto;
    if (c && typeof c.randomUUID === 'function') return c.randomUUID();
    const bytes = new Uint8Array(16);
    if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
    else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
};

export const safeParse = (raw, fallback) => {
    if (raw === null || raw === undefined) return fallback;
    try {
        const parsed = JSON.parse(raw);
        return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (e) { return fallback; }
};

// localStorage・読み込みファイル・P2P受信データは壊れている可能性があるため、
// 常に同じ形へ整えてから使う（undefinedのままだと入力欄が非制御化して値が消える）。
//
// 作品（draft）の中身：
//   だれが書くか  … 児童：title・class・name・content・memo（組み立て）・checks（見なおしの印）・deletedAt（ごみ箱）
//                  pics（さし絵。pics.js）・book（表紙の色・本の字の大きさ。book.js）
//                  （paper は、児童が書いた用紙。先生の画面でも、同じ行・同じマスに見えるように）
//                  先生：correction（赤ペン）・note（ひとこと）・stamp・returnedAt・returnedText・returnedNo・teacherAt・gotAt
//                  pub（出版の印。みんなの本だなに出した）・voices（読んだ人の感想）・dropped（消した感想の番号）。library.js
//   status        … draft 下書き → submitted 提出ずみ → rework 再提出 / completed 完了（returned は、前の版の名残り）
//   correction    … { baseText, items: [{ id, start, end, comment, originalText, status: active | resolved, kind? }] } の JSON。
//                  位置は baseText の中の位置。いまの本文に合わせるのは text.js の marksOf
//   returnedText  … 前に返したときの本文。baseText と同じなら持たない（同じ文を 2 つしまわない）
//   returnedNo    … 返したときの、中身の数（先生が見た作品かどうかを見分ける。返したあとで、つづきが届くことがある。sync.js の sawIn）
//   teacherAt     … 先生が、赤ペン・ひとこと・スタンプを最後にさわった時刻      shelfAt … 本だなのもの（出版の印・感想）が最後に変わった時刻
//                  2 つに分けてあるのは、感想が 1 つ届いただけで、べつの端末で入れた赤ペンより新しい、とみなさないため（sync.js）
//   pubAt         … 本だなに出した・はずした時刻
//   updatedTimestamp … 児童が文を書いた時刻（前の版では、先生が赤ペンを入れた時刻のこともある）
//   elsewhere     … 先生が見た作品は、ここにあるものとちがう。べつの端末でつくったものなら、そのときに先生がつけた status、この端末で前に出したものなら 'before'（児童の端末だけが持つ。sync.js の acceptReturn）
//   handed        … 先生に出したとき・返ってきたときの、中身の数（児童の端末だけが持つ。いまの作品が、もう出したものかを見分ける。sync.js の handNo）
//   clientId      … 書いた端末の番号      sourceId … 先生の一覧で番号をつけ直した作品の、もとの番号（sync.js の claim）
//   fileFrom      … この作品を、ファイルで受けとった。そのファイルを書いた端末の番号（返却をどの端末に届けるかを決めるとき、だれの作品の写しかを見分ける。sync.js の devicesOf）
const TIMES = ['deletedAt', 'returnedAt', 'teacherAt', 'shelfAt', 'pubAt', 'gotAt', 'updatedTimestamp'], isTime = (v) => typeof v === 'number' && v >= 0 && v <= 8.64e15;      // 日づけにできる数
export const normalizeDraft = (raw) => {
    const d = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    const memo = (d.memo && typeof d.memo === 'object') ? { a: str(d.memo.a), b: str(d.memo.b), c: str(d.memo.c) } : undefined;
    const out = {
        ...d,
        id: (typeof d.id === 'string' && d.id) ? d.id : uuid(),
        title: str(d.title),
        class: str(d.class),
        name: str(d.name),
        content: str(d.content),
        status: DRAFT_STATUSES.includes(d.status) ? d.status : 'draft',
        correction: typeof d.correction === 'string' ? d.correction : d.correction && typeof d.correction === 'object' ? JSON.stringify(d.correction) : '',
        note: str(d.note),
        stamp: STAMPS.includes(d.stamp) ? d.stamp : '',
        checks: Array.isArray(d.checks) ? d.checks.filter(x => typeof x === 'string') : [],
    };
    if (memo && (memo.a || memo.b || memo.c)) out.memo = memo; else delete out.memo;
    if (d.paper && typeof d.paper === 'object') out.paper = paperOf(d.paper); else delete out.paper;
    // さし絵と本は、あるときだけ持つ（書いていない作品まで、長くならないように）
    for (const [k, tidy] of [['pics', normalizePics], ['book', normalizeBook], ['pub', normalizePub], ['voices', normalizeVoices], ['dropped', normalizeDropped]]) { const v = tidy(d[k]); if (v && (v.length !== 0 || (k === 'voices' && Array.isArray(d[k])))) out[k] = v; else delete out[k]; }      // 感想が空の並びなのは「ぜんぶ消した」。無いのは「知らない」（sync.js）
    for (const k of TIMES) if (!isTime(out[k])) delete out[k];
    for (const k of ['returnedText', 'clientId', 'fileFrom', 'sourceId', 'elsewhere']) if (typeof out[k] !== 'string') delete out[k];
    if (!Number.isInteger(out.returnedNo)) delete out.returnedNo;
    return out;
};

/** よその端末や、ファイルから来た作品。この端末にあるもの（normalizeDraft）とちがって、決めた項目だけを通し、長さもおさえる。
 *  知らない項目に大きなものをつけたり、改行を何万も入れたりして、この端末をいっぱいにしたり、止めたりできないように */
const COMES = ['id', 'title', 'class', 'name', 'content', 'status', 'correction', 'note', 'stamp', 'checks', 'memo', 'paper', 'pics', 'book', 'pub', 'voices', 'dropped', 'returnedText', 'returnedNo', 'clientId', 'fileFrom', 'sourceId', 'updatedAt', 'sample', ...TIMES];
export const admitDraft = (raw) => {
    const d = normalizeDraft(raw && typeof raw === 'object' ? Object.fromEntries(COMES.filter(k => k in raw).map(k => [k, raw[k]])) : null), cut = (k, n) => { if (d[k] !== undefined) d[k] = str(d[k], n); };
    for (const [k, n] of [['id', 200], ['title', 200], ['class', 60], ['name', 60], ['note', WORDS_MAX], ['clientId', 200], ['fileFrom', 200], ['sourceId', 200], ['updatedAt', 40]]) cut(k, n);
    for (const k of ['content', 'returnedText']) if (d[k] !== undefined) d[k] = capText(d[k]);
    if (d.correction.length > TEXT_MAX * 5) d.correction = '';         // 赤ペンは、もとの文と、コメント。これより長いものは、赤ペンではない
    if (d.memo) d.memo = { a: d.memo.a.slice(0, 2000), b: d.memo.b.slice(0, 2000), c: d.memo.c.slice(0, 2000) };
    d.checks = d.checks.slice(0, 40).map(x => x.slice(0, 40));
    if (d.sample !== true) delete d.sample;
    return d;
};

export const createEmptyDraft = () => normalizeDraft({ id: uuid() });

/** 何か書いてある作品か（空の新しい紙は、一覧に残さない） */
export const hasWriting = (d) => !!(d && (d.content.trim() || d.title.trim() || d.memo || d.pics));

export const normalizeSettings = (raw) => {
    const s = (raw && typeof raw === 'object') ? raw : {};
    const goal = Math.round(Number(s.goal));
    return {
        charsPerLine: s.charsPerLine === 15 ? 15 : 20,
        kinsokuMode: KINSOKU.includes(s.kinsokuMode) ? s.kinsokuMode : DEFAULT_SETTINGS.kinsokuMode,
        goal: goal > 0 && goal <= 20000 ? goal : 0,
        textSize: TEXT_SIZES.includes(s.textSize) ? s.textSize : 'm',
        voiceRate: [0.7, 1].includes(s.voiceRate) ? s.voiceRate : 1,
    };
};

/** 用紙の形だけを取り出す */
export const paperOf = (s) => { const n = normalizeSettings(s); return { charsPerLine: n.charsPerLine, kinsokuMode: n.kinsokuMode }; };

/** 前の文の控え（消してしまったときに、もどすためのもの）に 1 つ足す。新しいものが前。
 *  1 つの作品で 10 まで、ぜんぶで 60 まで・12 万字まで。古いものから捨てる。pics … 題名・さし絵・本の見た目もいっしょに控えたもの
 *  elsewhere … 先生が見た作品（べつの端末のもの・前に出したもの）。いちばん新しいものは、10 に数えない（書きつづけていると、30 分ほどで、えらべなくなってしまう） */
export const addHistory = (list, item) => {
    const same = (k, x) => JSON.stringify(x[k]) === JSON.stringify(item[k]);
    const all = (Array.isArray(list) ? list : []).filter(x => x && typeof x.text === 'string' && !(x.id === item.id && x.text === item.text && (!x.pics || ['title', 'pics', 'book'].every(k => same(k, x)))));
    const out = [], per = {}, seen = {};
    let sum = 0;
    for (const x of item.text.trim() || (item.pics && item.pics.length) ? [item, ...all] : all) {
        const first = x.elsewhere && !seen[x.id];
        if (first) seen[x.id] = true; else per[x.id] = (per[x.id] || 0) + 1;
        sum += x.text.length;
        if ((first || per[x.id] <= 10) && out.length < 60 && sum <= 120000) out.push(x);
    }
    return out;
};

/** 先生がクラスに配るもの。paper が無いときは、用紙は児童が選んだままにする */
export const normalizeClassInfo = (raw) => {
    const s = (raw && typeof raw === 'object') ? raw : {};
    const goal = normalizeSettings(s).goal;
    return { theme: typeof s.theme === 'string' ? s.theme.slice(0, 200) : '', goal, paper: s.paper && typeof s.paper === 'object' ? paperOf(s.paper) : null };
};

/* ---- 端末への出し入れ。保存領域がいっぱいのときや、プライベートウィンドウでは、しまえないことがある ---- */
export const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } };
export const load = (key, fallback) => { try { return safeParse(localStorage.getItem(key), fallback); } catch (e) { return fallback; } };
/** このタブだけで覚えておくもの（value が null なら忘れる） */
export const tabSet = (key, value) => { try { if (value === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value); } catch (e) { /* 使えない環境では、開き直すと忘れるだけ */ } };
export const tabGet = (key) => { try { return sessionStorage.getItem(key); } catch (e) { return null; } };

/** いまの時刻。ただし、前につけた時刻 last より、かならず後にする（端末の時計が進んでいて、あとで直ったり、時計の進んだ端末からうつしてきたりしても、あとのものが新しくなるように） */
export const timeAfter = (last) => Math.min(8.64e15, Math.max(Date.now(), (last || 0) + 1));
export const stampTime = (d) => ({ updatedAt: new Date().toLocaleString('ja-JP'), updatedTimestamp: timeAfter(d.updatedTimestamp) });
