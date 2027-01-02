/* samples.js — おためし用の作品。児童がいなくても、先生が赤ペンや本だなをためせるように。
 * 名前も中身も絵も、この画面のために作ったもの。印刷や書き出しで本物とまざらないよう、sample の印をつけてある。 */
import { normalizeDraft } from './store.js';
import { shrinkPic } from './pics.js';
import { lookKey } from './library.js';

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">${body}</svg>`;
const PICTURES = {
    sprout: svg('<rect width="800" height="600" fill="#dff3ff"/><circle cx="660" cy="110" r="62" fill="#ffd34d"/><path d="M0 470h800v130H0z" fill="#bfe3a0"/><path d="M250 380h300l-44 180H294z" fill="#d9773f"/><path d="M232 340h336v52H232z" fill="#c2612b"/><path d="M262 340h276v16H262z" fill="#6b4226"/><path d="M400 342C398 300 404 270 400 226" stroke="#4d9a3a" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M400 232c-20-62-86-74-118-46 14 46 74 70 118 46z" fill="#66b84c"/><path d="M400 232c20-62 86-74 118-46-14 46-74 70-118 46z" fill="#7cc95f"/>'),
    river: svg('<rect width="800" height="600" fill="#cdeaff"/><path d="M0 250 180 110l150 130 130-90 180 130 160-70v200H0z" fill="#86b98a"/><path d="M0 300h800v300H0z" fill="#9fd07a"/><path d="M330 300c60 60-40 110-90 170s-10 130-10 130h390s30-90-40-150-90-90-60-150z" fill="#58a9dd"/><path d="M360 380q40-16 80 0M330 470q50-18 100 0M400 540q50-18 100 0" stroke="#d8f0ff" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M640 400h90l-12 130h-66z" fill="#fff"/><path d="M640 400q45-50 90 0z" fill="#e2e8f0"/><path d="M110 430v-70m-16 26h32" stroke="#7c4a21" stroke-width="10" stroke-linecap="round"/><circle cx="110" cy="346" r="26" fill="#ffd9b3"/><path d="M84 400h52v90H84z" fill="#f97316"/>'),
    reading: svg('<rect width="800" height="600" fill="#fff1dc"/><path d="M90 420q310-70 310 40 0-110 310-40V190Q400 120 400 230 400 120 90 190z" fill="#fff"/><path d="M90 420q310-70 310 40 0-110 310-40v34q-310-70-310 46 0-116-310-46z" fill="#c2410c"/><path d="M400 232v226" stroke="#cbd5e1" stroke-width="6"/><path d="M140 236q110-26 210 6M140 286q110-26 210 6M140 336q110-26 210 6" stroke="#94a3b8" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M560 200c-40-46-104 4-58 58l58 54 58-54c46-54-18-104-58-58z" fill="#f43f5e"/><circle cx="200" cy="110" r="14" fill="#f97316"/><circle cx="640" cy="96" r="20" fill="#34d399"/><circle cx="420" cy="80" r="12" fill="#60a5fa"/>'),
};
/** おためし用の絵を作って、しまう → { 名前: さし絵 }。add … しまう働き（pics.js の add） */
export const samplePics = async (add) => {
    const out = {};
    for (const [name, text] of Object.entries(PICTURES)) { try { const r = await shrinkPic(new Blob([text], { type: 'image/svg+xml' })); await add(r); out[name] = { pic: r.id, w: r.w, h: r.h }; } catch (e) { /* 絵が作れなくても、作文はためせる */ } }
    return out;
};

const WORKS = [
    ['見本 さくら', 'れい2年1組', 'あさがおの め', '　きのう、あさがおの めが 出ました。\nぼくは うれしくて、おかあさんお よびました。\n「見て見て。小さい めが 出たよ。と言いました。\n　おかあさんわ、「よかったね。」と 言いました。\n　はっぱは、ハートみたいな かたちでした。さわると、ちょとざらざらしていました。\n　はやく 花が さくといいなと 思いました。',
        { status: 'submitted', book: { color: 'green', text: 'l' }, pics: [['sprout', 1, 'l', 'circle', 'うえきばちから 出た、あさがおの め']] }],
    ['見本 はると', 'れい4年1組', '川のそうじ', '　土曜日に、町の人たちと川のそうじをしました。\n　川に着くと、草むらにペットボトルやビニールぶくろがたくさん落ちていて、ぼくはこんなにごみがあるとはしらなかったので、びっくりして、どこから拾えばいいのか分からなくて、しばらく立っていました。すると、となりのおじさんが、\n「まずは、自分の足もとからだよ。」\nと教えてくれました。そして、ぼくはふくろを持って歩きました。そして、空きかんを七つ拾いました。そして、さいごにみんなで集めたごみをならべました。\n　ごみは、ふくろに二十もありました。来月も参加したいと思いました。',
        { status: 'completed', out: 1, book: { color: 'sky', text: 'm' }, pics: [['river', 1, 'l', 'rounded', '川と、ごみぶくろ'], ['river', 2, 'm', 'ticket', '川のそうじを しているところ']], voices: [['見本 ゆい', '「自分の足もとからだよ。」という言葉が、心にのこりました。', true], ['見本 さくら', 'ごみが二十もあって、びっくりしました。', false]] }],
    ['見本 ゆい', 'れい6年1組', '伝えるということ', '　私は、一年生に本の読み聞かせをする活動で、伝えることのむずかしさを知った。\n　初めて読んだ日、私は練習した通りに、すらすらと読むことができた。しかし、一年生は途中からよそ見を始めました。私は、何がいけなかったのか分からなかった。\n　次の週、私は読む速さを落とし、ページをめくる前に、一人一人の顔を見るようにした。すると、一番前の子が身を乗り出して、「それで、どうなるの。」と聞いてくれた。その一言が、今でも心に残っている。\n　伝えるとは、自分が上手に話すことではない。相手が受け取れるように、相手を見ることだ。私は、これからもこの気持ちを大切にしたい。',
        { status: 'completed', out: 2, book: { color: 'navy', text: 's' }, pics: [['reading', 1, 'm', 'rectangle', 'ひらいた本と ハート']], voices: [['見本 はると', '一人一人の顔を見るところが、すてきだと思いました。', true]] }],
];
/** 本だなに出してある見本。先生が、いまの中身を見て出したことにする */
const onShelf = (d, at) => ({ ...d, pub: { id: `book-${d.id}`, at, seen: lookKey(d) } });
/** pics … samplePics が作った絵 */
export const sampleDrafts = (pics = {}, now = Date.now()) => WORKS.map(([name, klass, title, content, x], i) => [x.out, normalizeDraft({
    id: `sample-${i + 1}`, name, class: klass, title, content, status: x.status, sample: true, book: x.book,
    pics: x.pics.filter(([k]) => pics[k]).map(([k, page, size, shape, words], n) => ({ id: `s${n}`, ...pics[k], page, size, shape, words })),
    voices: (x.voices || []).map(([who, text, ok], n) => ({ id: `sample-voice-${i}-${n}`, name: who, text, ok, at: now - 120000 + n * 1000 })),
    ...(x.status === 'completed' ? { returnedAt: now - 60000, teacherAt: now - 60000 } : {}),
    updatedAt: new Date(now - i * 60000).toLocaleString('ja-JP'), updatedTimestamp: now - (i + 2) * 60000,
})]).map(([out, d]) => (out ? onShelf(d, now - 1000 + out) : d));
