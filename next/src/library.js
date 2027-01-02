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
 *   児童 → 先生  read   { id }         … この本を読みたい            say  { id, book, text } … 感想 */
import { str, normalizePics, normalizeBook, normalizeVoices, bookOf, VOICE_MAX } from './shape.js';
import { uuid } from './store.js';

/** 本だなにならぶか。書き直しているあいだは、出さない（とちゅうの文を、友だちに読まれないように） */
export const isOut = (d) => !!(d && d.pub) && (d.status === 'submitted' || d.status === 'completed');
export const outWorks = (db) => db.filter(isOut).sort((a, b) => a.pub.at - b.pub.at);
/** 出版する（本だなに出す）・本だなから はずす */
export const publish = (d, now = Date.now()) => (d.pub ? d : { ...d, pub: { id: uuid(), at: now }, teacherAt: now });
export const unpublish = ({ pub, ...d }, now = Date.now()) => (pub ? { ...d, teacherAt: now } : d);

/** その本の、みんなに見せてよい感想 */
export const voicesOf = (d, names = true) => (d.voices || []).filter((v) => v.ok).map((v) => ({ id: v.id, name: names ? v.name : '', text: v.text, at: v.at, ok: true }));
const coverOf = (d) => (d.pics || []).filter((p) => p.page === 1);
/** 本だなにならべる 1 さつぶん。key … 見る児童の端末の番号（自分の本に印をつけるため。番号は送らない） */
export const cardOf = (d, rule, key) => ({ id: d.pub.id, title: d.title, name: rule.names ? d.name : '', look: bookOf(d), pics: coverOf(d), voices: (d.voices || []).filter((v) => v.ok).length, mine: !!key && d.clientId === key });
/** 開いて読む 1 さつぶん */
export const toBook = (d, rule) => ({ id: d.pub.id, title: d.title, name: rule.names ? d.name : '', content: d.content, at: d.pub.at, look: bookOf(d), pics: normalizePics(d.pics), voices: voicesOf(d, rule.names) });

/** 届いた本や、学級文庫のファイルの本を、ととのえる（児童の端末で） */
export const tidyBook = (raw) => {
    if (!raw || typeof raw !== 'object' || !str(raw.id, 60)) return null;
    return { id: str(raw.id, 60), title: str(raw.title, 200), name: str(raw.name, 60), content: str(raw.content, 60000), at: Number(raw.at) > 0 ? Number(raw.at) : 0, book: normalizeBook(raw.look) || undefined, pics: normalizePics(raw.pics), voices: normalizeVoices(raw.voices).map((v) => ({ ...v, ok: true })) };
};
export const tidyCard = (raw) => {
    if (!raw || typeof raw !== 'object' || !str(raw.id, 60)) return null;
    return { id: str(raw.id, 60), title: str(raw.title, 200), name: str(raw.name, 60), book: normalizeBook(raw.look) || undefined, pics: normalizePics(raw.pics), voices: Math.max(0, Math.round(Number(raw.voices)) || 0), mine: raw.mine === true };
};

export const SAY_EACH = 10;                      // 1 人が、1 さつに書ける感想の数（同じものを何度も送るいたずらを止める）
/** 先生の端末で：児童から来た感想を、作品に足す → { how, d }（足さなかったら d は null） */
export const addVoice = (d, { id, text, name, from }, rule, now = Date.now()) => {
    const body = str(text, VOICE_MAX).trim(), list = d.voices || [], mine = list.filter((v) => v.from === from);
    if (list.some((v) => v.id === id)) return { how: list.find((v) => v.id === id).ok ? 'shown' : 'wait', d: null };      // 返事が届かずに、もう一度送ってきた
    if (rule.say === 'off' || !body || !str(id, 60) || mine.length >= SAY_EACH) return { how: 'no', d: null };
    const ok = rule.say === 'now';
    return { how: ok ? 'shown' : 'wait', d: { ...d, voices: normalizeVoices([...list, { id, name: str(name, 40), text: body, at: now, ok, from }]), teacherAt: now } };
};
/** 感想を、出す・消す */
export const showVoice = (d, id, now = Date.now()) => ({ ...d, voices: (d.voices || []).map((v) => (v.id === id ? { ...v, ok: true } : v)), teacherAt: now });
export const dropVoice = (d, id, now = Date.now()) => ({ ...d, voices: (d.voices || []).filter((v) => v.id !== id), teacherAt: now });
/** まだ先生が見ていない感想 → [{ d, v }]（古いものから） */
export const waitingVoices = (db) => db.flatMap((d) => (d.voices || []).filter((v) => !v.ok).map((v) => ({ d, v }))).sort((a, b) => a.v.at - b.v.at);

/** 児童の端末へ返すときの作品。感想は、先生が出したものだけを、書いた端末の番号をとって渡す。names … 感想を書いた人の名前も渡すか */
export const withOpenVoices = (d, names = true) => (d.voices ? { ...d, voices: voicesOf(d, names) } : d);
/** 作品に出てくる絵の印（重なりはとる） */
export const picIdsOf = (...works) => Array.from(new Set(works.flatMap((d) => ((d && d.pics) || []).map((p) => p.pic))));
