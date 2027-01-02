/* book.jsx — さし絵と、本の形（画面・読む窓・印刷）。組み方は book.js、形と色は tools/extra.css の「本」。
 * 大きさは、どれも 1 ページのはばを 100 とした数で書き、CSS の --u（1 のぶんの長さ）をかける。画面でも印刷でも、同じ形になる。 */
const PICS = new Pics(openBox(), { shrink: smallPic });
const U = (n) => `calc(var(--u) * ${Math.round(n * 1000) / 1000})`;

/* ---- 絵も入ったファイル（中身の形は pack.js） ---- */
/** えらんだファイルを読む。絵は、読みながら端末にしまう → [{ name, pack, full, lost }]（読めないものは pack が null。full … 絵をしまいきれなかった　lost … ファイルに入っていなかった絵の数） */
const openPacks = async (files) => {
    const out = [];
    for (const f of files) {
        let full = false;
        const keep = async ({ id, data }) => {
            if (isPicId(id) && isOurPic(data) && await markOf(data) === id && !await PICS.add({ id, mime: 'image/jpeg', data })) full = true;
        };
        const pack = await readPack(f, keep).catch(() => null), pics = pack ? picIdsOf(...[...pack.drafts, ...pack.books].map(d => ({ pics: normalizePics(d.pics) }))) : [];
        out.push({ name: f.name, pack, full, lost: full ? 0 : (await PICS.missing(pics)).length });
    }
    return out;
};
/** ファイルにして保存する → 入れられなかった絵の数（いっしょに入れる「先生が見たほう」（seen）の絵は、この端末にあるぶんだけでよいので、数えない） */
const savePack = async (name, head, { drafts = [], books = [] }) => {
    const pics = picIdsOf(...drafts, ...books), lost = (await PICS.missing(pics)).length, more = picIdsOf(...drafts.map(d => d.seen || {}));
    downloadParts(name, await makePack(head, { drafts, books, pics: [...new Set([...pics, ...more])] }, id => PICS.get(id)));
    return lost;
};

/** 絵のアドレス。まだ読めていなければ空で返し、読めたら描き直す。small … 本だなにならべる、小さい絵でよい */
const usePic = (id, small) => {
    const [, draw] = useState(0);
    useEffect(() => { if (!id) return undefined; const off = PICS.watch(id, () => draw(n => n + 1)); PICS.load(id, small); return off; }, [id, small]);
    return id ? PICS.at(id, small) || PICS.at(id, true) : '';
};
/** さし絵 1 まい（形に切りぬく）。p … 作品の中のさし絵 */
const Pic = ({ p, small, style, on, onClick }) => {
    const url = usePic(p.pic, small), name = p.words || 'さし絵';
    return (
        <span className={`pic-box ${on ? 'pic-on' : ''}`} style={style} onClick={onClick}>
            <span className={`pic pic-${p.shape}`}>
                {url ? <img src={url} alt={name} draggable={false} decoding="async" /> : <span className="pic-wait" role="img" aria-label={`${name}（まだ とどいていません）`}><i className="bi bi-image" aria-hidden="true"></i></span>}
            </span>
        </span>
    );
};
const picStyle = (p) => ({ width: U(p.bw), height: U(p.bh) });

const COLOR_NAMES = { orange: 'オレンジ', red: '赤', yellow: '黄色', green: 'みどり', sky: '水色', navy: '青', purple: 'むらさき', brown: '茶色' };
/** 本をならべるときの日づけ（おくづけ用） */
const dayOf = (at) => { const d = new Date(at || Date.now()); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; };

/** 表紙。d … 作品か、本だなの本（title・name・class・pics・book） */
const CoverPage = ({ d, pics, small, on, onPic }) => {
    const { lines, size } = coverTitle(d.title), plate = lines.length * size * 1.3 + 6, back = pics.find(p => p.size === 'full'), front = pics.filter(p => p !== back);
    // 左下の、学年・組と名前の札（たてに 2 行）。絵は、札と題名にかからない所に置く
    const who = [d.class, d.name].map(x => (x || '').trim()).filter(Boolean), most = Math.max(0, ...who.map(x => splitChars(x).length)), ws = Math.min(5.4, 50 / Math.max(1, most));
    const high = Math.min(88, 136 - 12 - (who.length ? 9 + most * ws + 3 + 4 : 24)), wide = 100 - 13 - plate - 5 - 8, tall = (high - PIC_GAP * (front.length - 1)) / Math.max(1, front.length);
    return (
        <div className={`leaf cover cover-${bookOf(d).color}`}>
            {back && <Pic p={{ ...back, shape: 'rectangle' }} small={small} on={on === back.id} onClick={onPic && (() => onPic(back))} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', borderRadius: 0 }} />}
            <span className="cover-line" aria-hidden="true"></span>
            <div className="cover-title font-genko" style={{ top: U(9), right: U(13), width: U(plate), fontSize: U(size) }}><span>{lines.map((x, i) => <span key={i} className="block">{upright(x)}</span>)}</span></div>
            {front.length > 0 && <div className="cover-pics" style={{ left: U(8), top: U(12), width: U(wide), height: U(high), gap: U(PIC_GAP) }}>
                {front.map(p => { const [x] = fitPics([p], wide * { s: 0.64, m: 0.84, l: 1 }[p.size], tall); return <Pic key={p.id} p={p} small={small} on={on === p.id} onClick={onPic && (() => onPic(p))} style={picStyle(x)} />; })}
            </div>}
            {who.length > 0 && <p className="cover-name font-genko" style={{ left: U(8), bottom: U(9), fontSize: U(ws), padding: `${U(1.5)} ${U(1.2)}` }}>{who.map((x, i) => <span key={i} className="block">{upright(x)}</span>)}</p>}
        </div>
    );
};
const TextPage = ({ page, book, on, onPic }) => (
    <div className="leaf paper-leaf font-genko">
        {page.pics.length > 0 && <div className="leaf-pics" style={{ top: U(10), left: U(9), width: U(TEXT_W), height: U(page.tall), gap: U(PIC_GAP) }}>
            {fitPics(page.pics, TEXT_W, page.tall).map(p => <Pic key={p.id} p={p} on={on === p.id} onClick={onPic && (() => onPic(p))} style={picStyle(p)} />)}
        </div>}
        {page.chars > 0 && <p className="leaf-text" style={{ top: U(page.tall ? 10 + page.tall + PIC_GAP : 10), right: U(9), fontSize: U(book.size), lineHeight: U(TEXT_W / page.rows) }}>{page.lines.map((x, i) => <span key={i} className="block">{upright(x) || '\u3000'}</span>)}</p>}
        <p className="leaf-no" style={{ bottom: U(4), fontSize: U(3.2) }} aria-hidden="true">{page.no}</p>
    </div>
);
const EndPage = ({ d }) => (
    <div className="leaf paper-leaf font-genko">
        <div className="leaf-end" style={{ left: U(14), bottom: U(16), fontSize: U(4), padding: U(5), lineHeight: 2, maxHeight: U(100) }}>
            <b>{upright((d.title || '').trim() || 'だいめい なし')}</b>
            {d.name && <span>{upright(`作　${[d.class, d.name].filter(Boolean).join('　')}`)}</span>}
            <span>{upright(dayOf(d.pub ? d.pub.at : d.at || d.updatedTimestamp))}　はっこう</span>
            <span>オンライン出版社</span>
        </div>
    </div>
);
const BookPage = ({ d, book, i, small, on, onPic }) => {
    const page = book.pages[i];
    return page.kind === 'cover' ? <CoverPage d={d} pics={page.pics} small={small} on={on} onPic={onPic} /> : page.kind === 'end' ? <EndPage d={d} /> : <TextPage page={page} book={book} on={on} onPic={onPic} />;
};
const useBook = (d) => useMemo(() => makeBook(d), [d.content, d.pics, d.book]);

/** 本を、見開き（はばが足りなければ 1 ページずつ）で見せて、めくる。at … 見ているページの場所（0 = 表紙） */
const BookStage = ({ d, at, onAt, on, onPic, kid, className = '', children }) => {
    const book = useBook(d), box = useRef(null), [look, setLook] = useState({ u: 0, two: false }), from = useRef(null), more = React.Children.toArray(children).length;
    useLayoutEffect(() => {
        const el = box.current;
        const fit = () => {
            const w = el.clientWidth - 24, h = el.clientHeight - 16, one = Math.min(w / 100, h / 136), pair = Math.min(w / 200, h / 136);
            setLook({ wide: el.clientWidth, two: pair >= one * 0.82, u: Math.max(1, pair >= one * 0.82 ? pair : one) });
        };
        const ro = new ResizeObserver(fit);
        ro.observe(el); fit();
        return () => ro.disconnect();
    }, []);
    const spreads = spreadsOf(book.pages.length, look.two), now = Math.max(0, spreads.findIndex(s => s.includes(Math.min(at, book.pages.length - 1)))), show = spreads[now];
    const slim = look.wide < 290 + 52 * more;        // ボタンが 1 行にならばないときは、「つぎ」「まえ」を矢印だけにする
    const go = (step) => { const s = spreads[now + step]; if (s) onAt(s[0]); };
    const turn = useRef(go); turn.current = go;
    // 左へはらうと、つぎのページ（たて書きの本は、左へすすむ）
    const down = (e) => { from.current = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; };
    const up = (e) => { const f = from.current; from.current = null; if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) turn.current(dx > 0 ? 1 : -1); };
    return (
        <div className={`book-stage flex flex-col min-w-0 min-h-0 ${className}`}>
            <div ref={box} className="flex-1 min-h-0 relative overflow-hidden touch-pan-y" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { from.current = null; }}>
                <div className="absolute inset-0 flex items-center justify-center" style={{ '--u': `${look.u}px`, visibility: look.u ? 'visible' : 'hidden' }}>
                    <div key={show[0]} className={`open-book ${show.length > 1 ? 'two' : ''}`} role="group" aria-label={show.map(i => (i ? (i === book.pages.length - 1 ? 'おくづけ' : `${i + 1}ページ`) : '表紙')).join('と')}>
                        {show.map(i => <BookPage key={i} d={d} book={book} i={i} on={on} onPic={onPic} />)}
                    </div>
                </div>
            </div>
            <div className="shrink-0 flex items-center justify-center gap-2 px-2 pb-2">
                <Btn tone="soft" icon="bi-chevron-left" label="つぎのページ" disabled={now >= spreads.length - 1} onClick={() => go(1)} className={`turn-next whitespace-nowrap ${look.wide > 420 ? 'min-w-[6rem]' : ''}`}>{!slim && 'つぎ'}</Btn>
                <p className="min-w-[5.5rem] text-center font-bold text-slate-800 whitespace-nowrap" role="status">{now === 0 ? (kid ? furi : plainText)('{表紙|ひょうし}') : `${show.map(i => i + 1).join('・')}`}<span className="text-sm font-normal text-slate-700"> / {book.pages.length}</span></p>
                <Btn tone="soft" label="まえのページ" disabled={now === 0} onClick={() => go(-1)} className={`turn-back whitespace-nowrap ${look.wide > 420 ? 'min-w-[6rem]' : ''}`}>{!slim && 'まえ'}<i className={`bi bi-chevron-right ${slim ? '' : 'ml-1'}`} aria-hidden="true"></i></Btn>
                {children}
            </div>
        </div>
    );
};

/* ---- 本だなにならべる 1 さつ ---- */
/** 画面に近づいてから、絵を読む（何十さつならんでいても、いちどに読まない） */
const useNear = () => {
    const ref = useRef(null), [near, setNear] = useState(false);
    useEffect(() => {
        if (near || !ref.current) return undefined;
        const io = new IntersectionObserver(list => { if (list.some(x => x.isIntersecting)) setNear(true); }, { rootMargin: '300px' });
        io.observe(ref.current);
        return () => io.disconnect();
    }, [near]);
    return [ref, near];
};
/** card: { id, title, name, book, pics（表紙の絵だけ）, voices 数, mine } */
const BookCard = ({ card, marks, onOpen, children }) => {
    const [ref, near] = useNear(), who = card.name || '';
    return (
        <li ref={ref} className="book-card flex flex-col items-center gap-1 min-w-0">
            <button type="button" onClick={onOpen} className="shelf-book" aria-label={`「${card.title || 'だいめい なし'}」${who ? `${who}さんの本` : ''}を読む。感想 ${card.voices}こ`}>
                <CoverPage d={card} pics={near ? (card.pics || NONE).filter(p => p.page === 1) : NONE} small />
            </button>
            <p className="w-full text-center leading-snug" aria-hidden="true"><b className="block truncate text-slate-900">{card.title || 'だいめい なし'}</b>{who && <span className="block truncate text-sm text-slate-700">{who}</span>}</p>
            <p className="flex flex-wrap items-center justify-center gap-1 text-xs font-bold text-slate-800">
                {marks}<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-300"><i className="bi bi-chat-heart-fill text-rose-700" aria-hidden="true"></i>{card.voices}</span>
                {children}
            </p>
        </li>
    );
};

/* ---- 読む窓 ---- */
const SAY_WORDS = ['「　　」のところが、すきです。', 'ようすが、目に うかびました。', 'わたしも、「　　」と 思いました。', 'さいごの 一文が、心に のこりました。', 'どうして「　　」と 思ったのですか？'];
const typed = new Map();       // 書きかけの感想（本の番号 → 文）。本を閉じて、また開いても、つづきから書けるように
/** 感想の一覧と、書くところ。say: 'check'|'now'|'off'（null なら、書けない）   onSay(text) → 送れたか   tools(v) … 先生だけのボタン */
const Voices = ({ id, voices, waiting = NONE, say, onSay, tools, kid, className = '' }) => {
    const [text, putText] = useState(() => typed.get(id) || ''), setText = (v) => { typed.set(id, v); putText(v); }, [busy, setBusy] = useState(false), area = useRef(null), head = useRef(null), t = kid ? furi : plainText;
    const add = (w) => { const next = text ? `${text}${/[。！？]\s*$/.test(text) ? '' : '。'}${w}` : w, at = next.indexOf('　　', text.length); setText(next.slice(0, VOICE_MAX)); setTimeout(() => { const a = area.current; if (!a) return; a.focus(); if (at >= 0) a.setSelectionRange(at, at + 2); }, 0); };
    const send = async (e) => { e.preventDefault(); const w = text.trim(); if (!w || busy) return; setBusy(true); if (await onSay(w)) { setText(''); setTimeout(stay, 60); } setBusy(false); };
    // 送ると「おくる」が押せなくなり、キーボードで使っている子の居場所が、ページのはじめにもどってしまう
    const stay = () => { const a = document.activeElement; if (head.current && (!a || a === document.body || a.disabled)) head.current.focus({ preventScroll: true }); };
    return (
        <section aria-label="感想" className={`flex flex-col min-h-0 bg-white ${className}`}>
            <h3 ref={head} tabIndex={-1} className="shrink-0 px-3 pt-3 font-bold text-slate-900"><i className="bi bi-chat-heart-fill text-rose-700 mr-2" aria-hidden="true"></i>{t('{感想|かんそう}')} {voices.length}</h3>
            <ul className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
                {!voices.length && !waiting.length && <li className="text-slate-700 leading-loose">{t(say && say !== 'off' ? 'さいしょの {感想|かんそう}を {書|か}いてみよう。' : 'まだ {感想|かんそう}は ありません。')}</li>}
                {voices.map(v => (
                    <li key={v.id} className={`p-2.5 rounded-xl border ${v.ok === false ? 'border-amber-400 bg-amber-50' : 'border-slate-300'}`}>
                        <p className="leading-relaxed text-slate-900 whitespace-pre-line break-words">{v.text}</p>
                        <p className="flex items-center gap-2 text-sm text-slate-600"><span className="flex-1 min-w-0 truncate">{v.name}{v.name && '　'}{ago(v.at)}</span>{tools && tools(v)}</p>
                    </li>
                ))}
                {waiting.map(v => <li key={v.id} className="p-2.5 rounded-xl border border-dashed border-slate-400 bg-slate-50"><p className="leading-relaxed text-slate-800 whitespace-pre-line break-words">{v.text}</p><p className="text-sm text-slate-700">{t('{先生|せんせい}が 見ています')}</p></li>)}
            </ul>
            {say && say !== 'off' && <form onSubmit={send} className="shrink-0 p-3 pt-2 border-t border-slate-200 space-y-2">
                <div className="flex flex-wrap gap-1.5 max-h-[6.6rem] overflow-y-auto kb-hide">{SAY_WORDS.map(w => <Btn key={w} onClick={() => add(w)} className="!px-2.5 !font-medium text-sm !text-left">{w}</Btn>)}</div>
                <textarea ref={area} rows={2} maxLength={VOICE_MAX} value={text} onChange={e => setText(e.target.value)} aria-label="感想を書く" placeholder="よいと思ったところを 書こう" className="field leading-relaxed" />
                <div className="flex items-center gap-2">
                    <p className="flex-1 text-sm text-slate-700 leading-snug">{t(say === 'check' ? '{先生|せんせい}が 見てから、みんなに 出ます' : 'すぐに、みんなに 出ます')}</p>
                    <Btn tone="main" type="submit" icon="bi-send" disabled={!text.trim() || busy}>{t(busy ? 'おくっています' : 'おくる')}</Btn>
                </div>
            </form>}
            {say === 'off' && <p className="shrink-0 p-3 border-t border-slate-200 text-sm text-slate-700">{t('いまは、{感想|かんそう}を {受|う}けつけて いません。')}</p>}
        </section>
    );
};
/** 本を画面いっぱいに開いて読む。d … 本（まだ届いていなければ null）   lost … もう読めない */
const BookReader = ({ d, title, lost, onClose, kid, voices = NONE, ...talk }) => {
    const [at, setAt] = useState(0), [side, setSide] = useState('book'), wide = useMedia('(min-width: 1000px)'), t = kid ? furi : plainText;
    const root = useLayer(onClose, (e) => {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        const b = root.current.querySelector(e.key === 'ArrowLeft' ? '.turn-next' : '.turn-back');
        if (b) { e.preventDefault(); b.click(); }
    });
    return (
        <div ref={root} role="dialog" aria-modal="true" aria-label={`「${title || 'だいめい なし'}」を読む`} tabIndex={-1} className="reader shelf-room fixed inset-0 z-[90] bg-emerald-50 flex flex-col no-print outline-none">
            <div className="shrink-0 flex items-center gap-2 px-2 sm:px-3 py-1 bg-white border-b-[3px] border-emerald-700 kb-hide">
                <p className="flex-1 min-w-0 leading-tight"><b className="block truncate text-lg text-slate-900">{title || 'だいめい なし'}</b>{d && d.name && <span className="block truncate text-sm text-slate-700">{d.name}</span>}</p>
                <Btn icon="bi-x-lg" label="本を閉じる" onClick={onClose} className="shrink-0" />
            </div>
            {d && !wide && <Tabs label="本と感想" tone="green" value={side} onChange={setSide} items={[['book', <><i className="bi bi-book" aria-hidden="true"></i><span>{t('{本|ほん}')}</span></>], ['voices', <><i className="bi bi-chat-heart" aria-hidden="true"></i><span>{t('{感想|かんそう}')} {voices.length}</span></>]]} className="shrink-0 m-1.5 kb-hide" />}
            {!d ? <p className="m-auto p-6 text-center text-lg font-bold text-slate-800 leading-loose" role="status">{t(lost ? 'この{本|ほん}は、いま {読|よ}めません。' : '{本|ほん}を ひらいています…')}</p>
                : <div className="flex-1 min-h-0 flex">
                    {(wide || side === 'book') && <BookStage d={d} at={at} onAt={setAt} kid={kid} className="flex-1" />}
                    {/* せまい画面で本にもどっても、書きかけの感想が消えないように、かくすだけにする */}
                    <Voices id={d.id} voices={voices} kid={kid} {...talk} className={wide ? 'w-[340px] shrink-0 border-l border-slate-300' : side === 'voices' ? 'flex-1' : '!hidden'} />
                </div>}
        </div>
    );
};

/* ---- 印刷（本の形）。A4 よこに 2 ページずつ。たて書きなので、右が先 ---- */
const PrintBook = ({ draft, opt }) => {
    const d = opt.hideName ? { ...draft, name: '', class: '' } : draft, book = makeBook(d), sheets = [];
    for (let i = 0; i < book.pages.length; i += 2) sheets.push([i, i + 1].filter(k => k < book.pages.length));
    return sheets.map(s => <div key={s[0]} className="print-page print-book" style={{ '--u': '1.25mm' }}>{s.map(i => <BookPage key={i} d={d} book={book} i={i} />)}</div>);
};
