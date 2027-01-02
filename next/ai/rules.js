/* きまりで分かること（AI を使わずに言い切れること）と、赤ペンの言葉づくり。
 * ここに書いてあるのは、だれが見ても同じ答えになるものだけ。迷うものは AI の係にまかせる。 */

export const gradeOf = (s) => {
  // 「3年1組」「小6」などから学年を読む。読めなければ 0
  const t = String(s || '').normalize('NFKC'),
    m = t.match(/([1-6一二三四五六])\s*(?:年|ねん)/) || t.match(/小\s*([1-6一二三四五六])/) || t.match(/^\s*([1-6])\s*[-−ー・の]/);
  return m ? '一二三四五六'.indexOf(m[1]) + 1 || +m[1] : 0;
};
export const bandOf = (g) => (g >= 1 && g <= 2 ? '低' : g >= 5 ? '高' : '中');

const KANJI = /[一-龠々]/,
  one = (s) => Array.from(s).length === 1;

export class Rules {
  /** list: [[まちがい, 正しい, 前の条件, 後ろの条件], …]（words.json。もとの表は tools/gemma/data-src/words.tsv） */
  constructor(list) {
    this.first = new Map();
    for (const [w, r, b, a] of list) {
      const k = w[0];
      if (!this.first.has(k)) this.first.set(k, []);
      this.first.get(k).push({ w, r, b: b ? new RegExp(`(?:${b})$`) : null, a: a ? new RegExp(`^(?:${a})`) : null });
    }
    for (const v of this.first.values()) v.sort((x, y) => y.w.length - x.w.length); // 長いものから当てる
  }
  /** 1 文の中の、言い切れるまちがい → [{ a, z, right }]（位置は s の中） */
  scan(s) {
    const o = [];
    for (let i = 0; i < s.length; i++)
      for (const x of this.first.get(s[i]) || [])
        if (s.startsWith(x.w, i) && (!x.b || x.b.test(s.slice(0, i))) && (!x.a || x.a.test(s.slice(i + x.w.length)))) {
          o.push({ a: i, z: i + x.w.length, right: x.r });
          i += x.w.length - 1;
          break;
        }
    for (const m of s.matchAll(/、{2}(?!、)|、。|。、|。。(?!。)/g))
      if (s[m.index - 1] !== '。' && s[m.index - 1] !== '、') o.push({ a: m.index, z: m.index + 2, right: m[0].includes('。') ? '。' : '、' });
    return o.sort((x, y) => x.a - y.a);
  }
}

/** 直したあとの文と、その中の位置を元の文の位置にもどす道具 */
export function applied(s, hits) {
  let t = '',
    p = 0;
  const seg = [];
  for (const h of hits) {
    t += s.slice(p, h.a);
    seg.push([t.length, t.length + h.right.length, h.a, h.z]);
    t += h.right;
    p = h.z;
  }
  t += s.slice(p);
  const back = (i, end) => {
    let d = 0;
    for (const [a, b, x, y] of seg) {
      if (i <= a && !(end && i > a)) break;
      if (i < b || (end && i === b)) return end ? y : x;
      d = y - b;
    }
    return i + d;
  };
  /** もとの文の位置 → 直した文の位置 */
  const to = (i) => {
    let d = 0;
    for (const [, b, , y] of seg) if (y <= i) d = b - y;
    return i + d;
  };
  return { text: t, back, to };
}

/* ---- 赤ペンの言葉 ---- */
const SMALL = {
  っ: 'つ',
  ゃ: 'や',
  ゅ: 'ゆ',
  ょ: 'よ',
  ッ: 'ツ',
  ャ: 'ヤ',
  ュ: 'ユ',
  ョ: 'ヨ',
  ぁ: 'あ',
  ぃ: 'い',
  ぅ: 'う',
  ぇ: 'え',
  ぉ: 'お',
  ァ: 'ア',
  ィ: 'イ',
  ゥ: 'ウ',
  ェ: 'エ',
  ォ: 'オ',
};
const big = (c) => SMALL[c] || c,
  mark = (c) => c.normalize('NFD').slice(1),
  bare = (c) => c.normalize('NFD')[0];
/** 音が同じで取りちがえやすい助詞（正しい字 → まちがいの字） */
export const JOSHI = { は: 'わ', を: 'お', へ: 'え' };
const say = (band, low, mid, high) => (band === '低' ? low : band === '高' ? (high ?? mid) : mid);

/** 言葉と言葉をつなぐ助詞 */
const TSUNAGU = 'はがをにでとのへも';
/** 漢字のすぐあとの、動く部分のまちがいか（「行ました」「短かい」「曲る」など）。助詞のぬけや重なりとは分ける */
function okuri(a, b, before, after) {
  if (!/^[ぁ-ん]{0,2}$/.test(a) || !/^[ぁ-ん]{0,2}$/.test(b)) return false;
  const x = a || b;
  if ((!a || !b) && TSUNAGU.includes(x))
    return /[一-龠々]$/.test(before) && ((x === 'が' && (a ? /^[いるっりらろれ]/ : /^[るっりらろれ]/).test(after)) || /死$/.test(before));
  if (/[一-龠々]$/.test(before)) return !!b || !/^[一-龠々ァ-ヶ]/.test(after);
  // 「終わました」「分かました」のように、漢字の 2 つあとがぬけたとき
  return (
    /[一-龠々][ぁ-ん]$/.test(before) &&
    !TSUNAGU.includes(before.slice(-1)) &&
    /^[いきぎしちにびみりえけげせてねべめれっんるうくすつ]{0,2}$/.test(a + b) &&
    /^[またてるなばれ]/.test(after)
  );
}
/** まちがい w と、直した形 r をくらべて、赤ペンの言葉にする */
export function explain(w, r, band = '中') {
  let p = 0;
  while (p < w.length && p < r.length && w[p] === r[p]) p++;
  let q = 0;
  while (q < w.length - p && q < r.length - p && w[w.length - 1 - q] === r[r.length - 1 - q]) q++;
  const a = w.slice(p, w.length - q),
    b = r.slice(p, r.length - q),
    before = r.slice(0, p),
    S = (l, m, h) => say(band, l, m, h);
  const why = () => {
    if (a && b && a.length === b.length && [...a].every((c, i) => c === b[i] || big(c) === big(b[i]))) {
      const i = [...a].findIndex((c, k) => c !== b[k]),
        c = b[i];
      return SMALL[c]
        ? S(`小さい「${c}」にしよう。`, `小さい「${c}」にしよう。`, `小さい「${c}」にしましょう。`)
        : S(`ここは、ふつうの大きさの「${c}」だよ。`, `ここは、ふつうの大きさの「${c}」だよ。`, `ここは、ふつうの大きさの「${c}」です。`);
    }
    if (JOSHI[b] === a && (before || b === 'を'))
      return S(`くっつきの「${b}」をつかおう。`, `くっつきの「${b}」を使おう。`, `助詞の「${b}」を使いましょう。`);
    if (JOSHI[a] === b) return S(`ここは「${b}」とかくよ。`, `ここは「${b}」と書くよ。`, `ここは「${b}」と書きます。`);
    if (one(a) && one(b)) {
      if (('ずづ'.includes(a) && 'ずづ'.includes(b)) || ('じぢ'.includes(a) && 'じぢ'.includes(b)))
        return S(`「${b}」をつかうことばだよ。`, `「${b}」を使う言葉だよ。`, `「${b}」を使う言葉です。`);
      if (bare(a) === bare(b) && a !== b && /[ぁ-んァ-ヶ]/.test(a)) {
        const x = mark(a),
          y = mark(b),
          n = (m) => (m === '\u309a' ? 'まる（゜）' : 'てんてん（゛）');
        return !y
          ? S(`「${b}」に、${n(x)}はいらないよ。`, `「${b}」に、${n(x)}はいらないよ。`, `「${b}」に、${n(x)}はいりません。`)
          : !x
            ? S(`「${b}」に、${n(y)}をつけよう。`, `「${b}」に、${n(y)}をつけよう。`, `「${b}」に、${n(y)}をつけましょう。`)
            : S(`ここは「${b}」だよ。`, `ここは「${b}」だよ。`, `ここは「${b}」です。`);
      }
      if ('あいうえおー'.includes(a) && 'あいうえおー'.includes(b))
        return S(`のばすところは「${b}」とかくよ。`, `のばす音は「${b}」と書くよ。`, `のばす音は「${b}」と書きます。`);
    }
    if (!a && /^[、。]$/.test(b)) return S(`「${b}」をいれよう。`, `「${b}」を入れよう。`, `「${b}」を入れましょう。`);
    if (!b && /^[、。]+$/.test(a)) return S(`「${a}」が一つおおいよ。`, `「${a}」が一つ多いよ。`, `「${a}」が一つ多いです。`);
    if (a === 'ゆ' && (b === 'い' || b === '言'))
      return S('「ゆう」は「いう」とかくよ。', '「ゆう」は「言う」と書くよ。', '「ゆう」は「言う」と書きます。');
    if (a.length > 1 && [...a].sort().join() === [...b].sort().join())
      return S('字のじゅんばんが、入れかわっているみたい。', '字のじゅんばんが、入れかわっているみたい。', '字の順番が入れかわっているようです。');
    if (!a && (b === 'っ' || SMALL[b]))
      return S(`小さい「${b}」がぬけているよ。`, `小さい「${b}」がぬけているよ。`, `小さい「${b}」がぬけています。`);
    if (one(a) && one(b) && TSUNAGU.includes(a) && TSUNAGU.includes(b))
      return S(`「${b}」のほうが、つながるよ。`, `「${b}」のほうが、うまくつながるよ。`, `「${b}」のほうが、うまくつながります。`);
    const kw = [...w].filter((c) => KANJI.test(c)).join(''),
      kr = [...r].filter((c) => KANJI.test(c)).join('');
    if (kw && kw === kr && okuri(a, b, r.slice(0, p), r.slice(p + b.length)))
      return S('おくりがなをたしかめよう。', '送りがなをたしかめよう。', '送りがなを確かめましょう。');
    if (!a) return S(`「${b}」がぬけているみたい。`, `「${b}」がぬけているみたい。`, `「${b}」がぬけているようです。`);
    if (!b) return S(`「${a}」が、よけいにはいっているみたい。`, `「${a}」が、よけいに入っているみたい。`, `「${a}」が余分なようです。`);
    if (kw !== kr && kr && [...a].some((c) => KANJI.test(c))) return S('かん字をたしかめよう。', '漢字をたしかめよう。', '漢字を確かめましょう。');
    if (kw && !kr) return S('このかん字は、いみがちがうよ。', 'この漢字は、意味がちがうよ。', 'この漢字は、意味がちがいます。');
    return S('読みなおして、たしかめよう。', '読み直して、たしかめよう。', '読み直して、確かめましょう。');
  };
  return `「${w}」→「${r}」　${why()}`;
}

/** 直し方までは言い切れないとき */
export const lookAgain = (w, band) =>
  say(
    band,
    `「${w}」のところを、こえに出して読みなおしてみよう。`,
    `「${w}」のところを、声に出して読み直してみよう。`,
    `「${w}」のところを、声に出して読み直してみましょう。`,
  );

/* ---- 作文ぜんたいの決まり ---- */
const DESU = /(です|ます|ました|でした|ません|ましょう|でしょう)[。！]$/,
  DEARU = /(だ|だった|である|た|ない|なかった|る|う|く|い)[。！]$/;
/** 段落・かぎかっこ・文の終わり・話し方のそろい。sents は splitSentences の結果 */
export function formChecks(content, sents, band) {
  const o = [],
    S = (l, m, h) => say(band, l, m, h),
    put = (start, end, comment, sure = 0.9) => o.push({ start, end, comment, kind: 'form', sure });
  const paras = [];
  {
    let p = 0;
    for (const l of content.split('\n')) {
      if (l.trim()) paras.push([p, p + l.length, l]);
      p += l.length + 1;
    }
  }
  // 段落のはじめの 1 マス（会話文と、会話文の次の行の「と言いました」は、下げなくてよい）。1 か所だけ知らせる
  const flat = paras.filter(([, , l], i) => !/^[　 ]/.test(l) && !/^[「『（(・]/.test(l) && l.length > 12 && !(i && /[」』]$/.test(paras[i - 1][2]) && CITE.test(l)));
  if (flat.length) {
    const [a] = flat[0],
      many = flat.length > 1;
    put(
      a,
      a + Math.min(2, content.length - a),
      S(
        `だんらくのはじめは、一マスあけよう。${many ? 'ほかのだんらくも、見てみよう。' : ''}`,
        `だんらくの始めは、一マスあけよう。${many ? 'ほかのだんらくも、見てみよう。' : ''}`,
        `段落の始めは、一マスあけましょう。${many ? 'ほかの段落も、確かめましょう。' : ''}`,
      ),
    );
  }
  // かぎかっこの組
  for (const [x, y] of [
    ['「', '」'],
    ['『', '』'],
  ])
    for (const [a, , l] of paras) {
      const st = [];
      for (let i = 0; i < l.length; i++) {
        if (l[i] === x) st.push(i);
        else if (l[i] === y) {
          if (st.length) st.pop();
          else
            put(a + i, a + i + 1, S(`「${x}」がないよ。どこから話しているかな。`, `はじまりの「${x}」がないよ。`, `始まりの「${x}」がありません。`));
        }
      }
      for (const i of st)
        if (
          a + l.length >= content.length ||
          !content
            .slice(a + l.length, a + l.length + 200)
            .split('\n')
            .slice(0, 2)
            .join('')
            .includes(y)
        )
          put(
            a + i,
            a + i + 1,
            S(`おわりの「${y}」をわすれていないかな。`, `終わりの「${y}」をわすれていないかな。`, `終わりの「${y}」が抜けています。`),
          );
    }
  // 段落の終わりの「。」
  for (const [a, b, l] of paras) {
    const t = l.replace(/[　 ]+$/, '');
    if (t.length >= 10 && /[ぁ-ん]$/.test(t) && !/[「『（]/.test(t[0]) && content.includes('。'))
      put(
        a + Math.max(0, t.length - 2),
        a + t.length,
        S('文のおわりに「。」をつけよう。', '文の終わりに「。」をつけよう。', '文の終わりに「。」をつけましょう。'),
      );
  }
  // です・ます と だ・である のまざり（会話文はのぞく）
  const d = [],
    e = [];
  for (const x of sents) {
    const t = x.s;
    if (x.talk || /[「『]/.test(t[0]) || /[」』]/.test(t)) continue;
    if (DESU.test(t)) d.push(x);
    else if (DEARU.test(t)) e.push(x);
  }
  if (d.length >= 3 && e.length && e.length * 3 <= d.length) {
    const x = e[0];
    put(
      x.end - Math.min(4, x.s.length),
      x.end,
      S(
        'ほかの文は「です・ます」でかいているよ。そろえてみよう。',
        'ほかの文は「です・ます」で書いているよ。そろえてみよう。',
        'ほかの文は「です・ます」で書いています。そろえましょう。',
      ),
      0.6,
    );
  }
  if (e.length >= 4 && d.length && d.length * 3 <= e.length) {
    const x = d[0];
    put(
      x.end - Math.min(4, x.s.length),
      x.end,
      S(
        'ほかの文は「だ・た」でかいているよ。そろえてみよう。',
        'ほかの文は「だ・た」で書いているよ。そろえてみよう。',
        'ほかの文は「だ・である」で書いています。そろえましょう。',
      ),
      0.6,
    );
  }
  // 長すぎる文（「〜て、〜て、〜て」と続くものは、少し短くても知らせる）
  for (const x of sents) {
    const ten = (x.s.match(/、/g) || []).length;
    if ((x.s.length > 90 && ten >= 3) || (x.s.length > 65 && ten >= 5)) {
      put(
        x.start,
        x.start + 6,
        S(
          'この文は長いね。どこかで「。」にして、二つに分けられるかな。',
          'この文は長いね。どこかで「。」にして、二つに分けられるかな。',
          '一つの文が長くなっています。二つに分けると読みやすくなります。',
        ),
        0.6,
      );
      break;
    }
  }
  // 同じつなぎ言葉のくり返し
  for (const c of ['そして', 'それから', 'でも', 'だから']) {
    const u = sents.filter((x) => x.s.replace(/^[　 ]+/, '').startsWith(c));
    if (u.length >= 3) {
      const x = u[2],
        i = x.start + x.s.indexOf(c);
      put(
        i,
        i + c.length,
        S(
          `「${c}」が${u.length}回出てきたよ。ほかのつなぎことばも、つかってみよう。`,
          `「${c}」が${u.length}回出てきたよ。ほかのつなぎ言葉も使ってみよう。`,
          `「${c}」が${u.length}回出てきます。ほかのつなぎ言葉も使ってみましょう。`,
        ),
        0.6,
      );
    }
  }
  return o;
}

/** 作文を文に分ける → [{ s, start, end, para }]。かぎかっこの中の「。」では切らない */
// 「」のあとに続く「と言いました」「って教えてくれました」。「とても」「ところが」などで始まる、つぎの文ではないもの
const CITE =
  /^、?(って|と(?!ても|ころ|うとう|つぜん|つ然|もだち|もに|にかく|ちゅう|なりの|おく[のにへ]|くに|しょ|んぼ|けい|きどき|き々|り(あえず|[がをはに])|び(ばこ|ら)))/;
/** 作文を文に分ける。かぎかっこの中の「。」では切らない → [{ s, start, end, para: 何番めの段落か, talk: 話した言葉かもしれない文か }, …]
 *  閉じわすれた「 のあとは、かっこが無いものとして切る。「…だよ。と教えてくれました。」と続いていたら、そこまでを 1 つの文にする */
export function splitSentences(content) {
  const o = [];
  let base = 0,
    para = 0;
  for (const l of content.split('\n')) {
    const st = [],
      closed = new Set(); // 組になるかっこがある「
    for (let i = 0; i < l.length; i++)
      if ('「『（'.includes(l[i])) st.push(i);
      else if ('」』）'.includes(l[i]) && st.length) closed.add(st.pop());
    let a = 0,
      depth = 0,
      talk = false;
    const push = (z) => {
      let x = a,
        y = z;
      while (x < y && /[　 \t]/.test(l[x])) x++;
      while (y > x && /[　 \t]/.test(l[y - 1])) y--;
      if (y > x) o.push({ s: l.slice(x, y), start: base + x, end: base + y, para, talk });
      a = z;
    };
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if ('「『（'.includes(c)) {
        if (closed.has(i)) depth++;
        else talk = true;
      } else if ('」』）'.includes(c)) depth = Math.max(0, depth - 1);
      else if ('。！？'.includes(c) && !depth) {
        while ('。！？」』）'.includes(l[i + 1] || ' ')) i++;
        if ((talk || '」』'.includes(l[i])) && CITE.test(l.slice(i + 1))) talk = false;
        else push(i + 1);
      }
    }
    push(l.length);
    base += l.length + 1;
    if (l.trim()) para++;
  }
  return o;
}
