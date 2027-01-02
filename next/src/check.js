/* check.js — 児童が自分で見なおすときの手がかり。画面は持たない。
 *
 * ⚠️ 直した答えは出さない。「ここを、もう一度読んでみよう」と場所だけを知らせる。
 *    答えを見て写すのではなく、読み返して自分で気づくための道具だから。
 *    AI も使わない。ここで言うのは、きまりで言い切れることだけ（ai/rules.js・ai/words.json を借りている）。 */
import { particles } from './particle.js';

const say = (band, low, mid, high) => (band === '低' ? low : band === '高' ? (high ?? mid) : mid);

/** 同じ終わり方の文が続くところ・同じ言葉のくり返し → [{ start, end, comment }] */
export const habits = (content, sents, band) => {
    const out = [];
    const need = say(band, 99, 6, 4);
    let run = [];
    const close = () => {
        if (run.length >= need) {
            const x = run[run.length - 1];
            out.push({ start: x.end - x.tail.length - 1, end: x.end, comment: say(band, '', `「〜${x.tail}。」で終わる文が、${run.length}つ続いているよ。ちがう終わり方も、ためしてみよう。`, `「〜${x.tail}。」で終わる文が、${run.length}つ続いています。ちがう終わり方も、ためしてみましょう。`) });
        }
        run = [];
    };
    for (const x of sents) {
        const m = !x.talk && !/[「『」』]/.test(x.s) && /(ました|でした|ます|です|だった|した|った|だ|る)。$/.exec(x.s);
        if (!m) { close(); continue; }
        if (run.length && run[0].tail !== m[1]) close();
        run.push({ ...x, tail: m[1] });
    }
    close();
    for (const [re, name, low, mid, high] of [
        [/(と)?(思|おも)いました/g, '思いました', 'どんな気もちだったか、ほかのことばも さがしてみよう。', 'どんな気持ちだったか、ほかの言い方もさがしてみよう。', 'どんな気持ちだったのか、ほかの言い方もさがしてみましょう。'],
        [/(すごく|とても)/g, '', 'どれくらいだったか、くわしく かけるかな。', 'どれくらいだったか、くわしく書けるかな。', 'どのくらいだったのか、くわしく書けるでしょうか。'],
    ]) {
        const seen = {};
        for (const m of (content || '').matchAll(re)) {
            const key = name || m[1];
            (seen[key] = seen[key] || []).push(m);
        }
        for (const [key, list] of Object.entries(seen)) if (list.length >= 3) {
            const m = list[2];
            out.push({ start: m.index, end: m.index + m[0].length, comment: say(band, `「${key}」が ${list.length}回 出てきたよ。${low}`, `「${key}」が${list.length}回出てきたよ。${mid}`, `「${key}」が${list.length}回出てきます。${high}`) });
        }
    }
    return out;
};

/** 見なおしの手がかり。R は ai/rules.js、words は ai/words.json → 書いてある順の [{ id, start, end, comment }] */
export const selfCheck = ({ klass, content }, R, words) => {
    const band = R.bandOf(R.gradeOf(klass)), sents = R.splitSentences(content || '');
    const rules = new R.Rules(words), out = particles(content || '').map(x => ({ ...x, comment: say(band,
        '「くっつきの字」は、これで いいかな？　もう いちど、たしかめよう。', '言葉にくっつく字は、これでいいかな？　もう一度、たしかめよう。', '助詞の書き方は、これで正しいでしょうか。もう一度、確かめましょう。') }));
    const known = out.length;
    for (const x of sents) for (const h of rules.scan(x.s)) {
        if (out.slice(0, known).some(y => x.start + h.a < y.end && y.start < x.start + h.z)) continue;      // 同じところは、わけの分かる言い方のほうを残す
        const mark = /^[、。]+$/.test(x.s.slice(h.a, h.z));
        out.push({ start: x.start + h.a, end: x.start + h.z, comment: mark
            ? say(band, '「、」や「。」が、ならんでいるよ。', '「、」や「。」が、ならんでいるよ。', '「、」や「。」が、並んでいます。')
            : say(band, 'この字で いいかな？　こえに 出して、読みなおしてみよう。', 'この字でいいかな？　声に出して、読み直してみよう。', 'この字で正しいでしょうか。声に出して、読み直してみましょう。') });
    }
    for (const f of R.formChecks(content || '', sents, band)) out.push({ start: f.start, end: f.end, comment: f.comment });
    out.push(...habits(content || '', sents, band));
    out.sort((a, b) => a.start - b.start || a.end - b.end);
    // 同じ場所に重なるものは、先に見つけた 1 つだけにする
    return out.filter((x, i) => !out.slice(0, i).some(y => x.start < y.end && y.start < x.end)).map((x, i) => ({ ...x, id: 'k' + i, kind: 'hint', status: 'active' }));
};

/** 自分でたしかめること（学年で言葉を変える）。id は作品にしまうので、変えない */
export const CHECKLIST = {
    低: [['name', 'だいめいと {名前|なまえ}を かいた'], ['indent', 'だんらくの はじめを、一マス あけた'], ['kagi', '{話|はな}したことばに「　」を つけた'], ['wo', '「は」「を」「へ」を 正しく つかった'], ['read', 'こえに 出して 読んだ']],
    中: [['name', '{題名|だいめい}と {名前|なまえ}を書いた'], ['indent', 'だんらくの始めを、一マスあけた'], ['who', 'いつ・どこで・だれが・何をしたかが分かる'], ['kanji', '{習|なら}った{漢字|かんじ}を{使|つか}った'], ['read', '声に出して読み{返|かえ}した']],
    高: [['name', '{題名|だいめい}と名前を書いた'], ['indent', '話のまとまりごとに、{段落|だんらく}を分けた'], ['point', 'いちばん{伝|つた}えたいことが、はっきりしている'], ['repeat', '同じ言葉や、同じ終わり方が続いていない'], ['kanji', '{習|なら}った漢字を{使|つか}った'], ['read', '声に出して読み返した']],
};
