/* student.jsx — 児童の画面。
 * 書いているものは、1 文字ごとに端末へしまう（AUTOSAVE_KEY）。少し手が止まったら、一覧に入れて、つながっていれば先生へも送る。 */

const TRASH_DAYS = 30;
const isLocked = (d) => d.status === 'submitted' || d.status === 'completed';
const movedAt = (d) => Math.max(d.updatedTimestamp || 0, d.returnedAt || 0);        // さいごに書いたか、返ってきた時刻
/** 見なおしのきまり（AI添削と同じもの）。はじめて使うときに読む。端末にしまってあるので、オフラインでも動く */
let checker = null;
const loadChecker = () => checker || (checker = Promise.all([import(new URL('./ai/rules.js', document.baseURI).href), fetch('./ai/words.json').then(r => r.json())])
    .then(([rules, words]) => ({ rules, words })).catch(e => { checker = null; throw e; }));

/* ---- 道具のならび ---- */
const Tool = ({ icon, text, on, badge, onClick }) => (
    <button type="button" aria-pressed={on} onClick={onClick} className="tool">
        <i className={`bi ${icon}`} aria-hidden="true"></i><span>{furi(text)}</span>{badge > 0 && <b className="tool-no">{badge}</b>}
    </button>
);
/** 道具の中身。ふだんは書くところの上に、低い画面（beside）では原稿用紙の場所に出す */
/* beside … 横にならべる（背の低い画面）   fill … のこりを ぜんぶ使う   half … 下の半分 */
const Panel = ({ label, onClose, beside, fill, half, bare, children }) => (
    <section aria-label={plainText(label)} className={`min-h-0 flex flex-col bg-slate-50 animate-modal ${beside ? 'flex-1 min-w-0 rounded-2xl border border-slate-300 overflow-hidden' : fill ? 'flex-1 border-b border-slate-200' : half ? 'shrink max-h-[52%] border-t-2 border-slate-300' : 'shrink max-h-[52%] max-md:max-h-[58%] border-b border-slate-200'}`}>
        {/* bare … 小さい画面で、中身に自分の見出しがあるとき。閉じるのは、上の道具をもう一度おす */}
        {!bare && <div className="shrink-0 flex items-center pl-3 pr-1 pt-1">
            <h2 className="flex-1 font-bold text-slate-800">{furi(label)}</h2>
            <Btn tone="ghost" icon={beside ? 'bi-x-lg' : 'bi-chevron-up'} onClick={onClose} className="text-sm">とじる</Btn>
        </div>}
        <div className={`min-h-0 overflow-y-auto px-3 pb-3 ${bare ? 'pt-2' : ''}`}>{children}</div>
    </section>
);

// note は、ひとことと、スタンプ。赤ペンより先に、1 まい目として見せる
const KIND_WORDS = { note: ['ひとこと', null], fix: ['{直|なお}そう', 'なおした'], ask: ['{先生|せんせい}からの{問|と}いかけ', '{書|か}きたした'], good: ['ここが すてき！', null], hint: ['もう一度 {読|よ}んでみよう', 'これで いい'] };
/** 赤ペンや、見なおしの手がかりを、1 つずつ見る */
const MarkCard = ({ marks, at, onAt, text, onDone, onGo, locked }) => {
    const m = marks[Math.min(at, marks.length - 1)], i = marks.indexOf(m), [name, done] = KIND_WORDS[m.kind], note = m.kind === 'note';
    return (
        <div className="rounded-xl border border-slate-300 bg-white">
            <div className="flex items-center gap-2 pl-3 border-b border-slate-200">
                {note ? <i className="bi bi-chat-heart-fill text-rose-700" aria-hidden="true"></i> : <b className={`no-badge bg-${m.kind}`}>{m.no}</b>}
                <span className="flex-1 min-w-0 font-bold text-sm">{furi(name)}</span>
                <span className="text-sm text-slate-700 whitespace-nowrap">{i + 1} / {marks.length}</span>
                <Btn tone="ghost" icon="bi-chevron-left" label="前のコメント" disabled={i <= 0} onClick={() => onAt(i - 1)} className="!px-0" />
                <Btn tone="ghost" icon="bi-chevron-right" label="次のコメント" disabled={i >= marks.length - 1} onClick={() => onAt(i + 1)} className="!px-0" />
            </div>
            {note ? <div className="flex items-center gap-3 px-3 py-2" aria-live="polite">
                {m.stamp && <Stamp id={m.stamp} size={64} />}{m.text && <p className="font-bold text-slate-900 leading-relaxed whitespace-pre-line">{m.text}</p>}
            </div> : <div className="px-3 py-2 space-y-1" aria-live="polite">
                <p className="text-sm text-slate-700 leading-relaxed"><Snippet text={text} start={m.start} end={m.end} /></p>
                <p className="font-bold text-slate-900 leading-relaxed whitespace-pre-line">{cleanComment(m.comment)}</p>
            </div>}
            {!locked && !note && (
                <div className="flex gap-2 px-3 pb-2">
                    {m.kind !== 'good' && <Btn icon="bi-pencil" onClick={() => onGo(m)} className="flex-1">{furi('ここを {直|なお}す')}</Btn>}
                    {done && <Btn tone={m.kind === 'hint' ? 'plain' : 'good'} icon="bi-check-lg" onClick={() => onDone(m)} className="flex-1">{furi(done)}</Btn>}
                </div>
            )}
        </div>
    );
};

/** 先生が見たのが、ここにあるものとちがう作品（べつの端末でつくったもの・前に出したもの）のとき。おすと「前の文にもどす」が開く（onOpen が無ければ、知らせるだけ） */
const Elsewhere = ({ d, onOpen }) => {
    const Row = onOpen ? 'button' : 'p';
    return (
        <Row {...(onOpen && { type: 'button', onClick: onOpen })} className={`w-full min-h-[48px] flex items-center gap-2 px-3 py-1 rounded-xl bg-amber-50 border border-amber-300 text-left text-sm font-bold text-amber-950 leading-loose ${onOpen ? 'hover:bg-amber-100' : ''}`}>
            <span className="flex-1 min-w-0">{furi(`{先生|せんせい}が ${doneApart(d) ? '「{完了|かんりょう}」に した' : '見た'}のは、${d.elsewhere === 'before' ? '{前|まえ}に {出|だ}した' : 'べつの{端末|たんまつ}の'} {作品|さくひん}です。`)}</span>
            {onOpen && <span className="shrink-0 underline underline-offset-4">見る</span>}
        </Row>
    );
};

/** 組み立てメモ（はじめ・中・終わり） */
const PlanPanel = ({ memo, onChange, onInsert, locked }) => (
    <div className="space-y-2">
        <p className="text-sm text-slate-700 leading-loose">{furi('{書|か}く前に、かんたんに メモしよう。ここは 作文には 入りません。')}</p>
        {PLAN_PARTS.map(([k, name, hint]) => (
            <div key={k} className="flex gap-2 items-start">
                <label className="flex-1 min-w-0 font-bold text-slate-800">{furi(name)}
                    <textarea rows={2} readOnly={locked} maxLength={2000} value={memo[k]} onChange={e => onChange({ ...memo, [k]: e.target.value })} placeholder={plainText(hint)} className="field block leading-relaxed resize-y" />
                </label>
                {!locked && memo[k].trim() && <Btn tone="soft" icon="bi-arrow-down" label={`「${plainText(name)}」のメモを、作文に入れる`} onClick={() => onInsert(memo[k].trim())} className="mt-7" />}
            </div>
        ))}
    </div>
);

/** ことばの引き出し。おすと、いま書いているところに入る */
const WordPanel = ({ onInsert, locked }) => {
    const [tab, setTab] = useState(WORD_BOX[0].id), box = WORD_BOX.find(b => b.id === tab);
    return (
        <div>
            <Tabs label="ことばの種類" value={tab} onChange={setTab} items={WORD_BOX.map(b => [b.id, <span className="text-xs min-[360px]:text-sm whitespace-nowrap">{furi(b.name)}</span>, plainText(b.name)])} className="[&>button]:!px-0 !gap-0.5" />
            {box.groups.map(([name, words]) => (
                <div key={name} className="mt-2">
                    <h3 className="text-sm font-bold text-slate-700">{furi(name)}</h3>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                        {words.map(w => <Btn key={w} disabled={locked} onClick={() => onInsert(plainText(w))} className="!px-3 !font-medium">{furi(w)}</Btn>)}
                    </div>
                </div>
            ))}
        </div>
    );
};

/** 自分で見なおす。たしかめることに印をつけながら、手がかりを 1 つずつ見る */
const CheckPanel = ({ draft, checks, hints, state, at, onAt, onGo, onSkip, onCheck, band, locked }) => (
    <div className="space-y-3">
        {state === 'fail' ? <p role="alert" className="font-bold text-rose-800">{furi('{調|しら}べる{部品|ぶひん}を {読|よ}みこめませんでした。ネットに つないで、もう一度 ためしてください。')}</p>
            : state !== 'ready' ? <p className="text-slate-700">{furi('{調|しら}べています…')}</p>
            : !draft.content.trim() ? <p className="text-slate-700 leading-loose">{furi('作文を {書|か}いてから、つかってね。')}</p>
            : hints.length ? <MarkCard marks={hints} at={at} onAt={onAt} text={draft.content} onGo={onGo} onDone={onSkip} locked={locked} />
            : <p className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 font-bold text-emerald-900 leading-loose"><i className="bi bi-check-circle-fill mr-2" aria-hidden="true"></i>{furi('{気|き}になるところは 見つかりませんでした。下の たしかめも やってみよう。')}</p>}
        <fieldset>
            <legend className="font-bold text-slate-800">{furi('{自分|じぶん}で たしかめよう')}</legend>
            {CHECKLIST[band].map(([id, text]) => (
                <label key={id} className="flex items-center gap-3 min-h-[48px] cursor-pointer text-slate-800">
                    <input type="checkbox" disabled={locked} checked={checks.includes(id)} onChange={e => onCheck(id, e.target.checked)} className="w-6 h-6 accent-emerald-700 shrink-0" />
                    <span className="leading-loose">{furi(text)}</span>
                </label>
            ))}
        </fieldset>
    </div>
);

/** 読み上げの声。外のサーバーで読む声（localService が false）は、作文が端末の外へ出るので使わない */
const localVoice = () => {
    const all = window.speechSynthesis ? window.speechSynthesis.getVoices().filter(v => v.localService && /^ja/i.test(v.lang)) : [];
    return all.find(v => v.default) || all[0] || null;
};
/** 作文を 1 文ずつ読む。声の入っていない端末でも、読んでいる文に色がつくので、自分で声に出して読み返せる */
const ReadPanel = ({ content, tapped, rate, onRate, onSpot }) => {
    const sents = useMemo(() => sentencesOf(content), [content]);
    const [voice, setVoice] = useState(localVoice), [i, setI] = useState(0), [playing, setPlaying] = useState(false);
    const now = sents[Math.min(i, sents.length - 1)] || null, talk = useRef(null), first = useRef(true);
    useEffect(() => {
        const s = window.speechSynthesis;
        if (!s || !s.addEventListener) return undefined;
        const on = () => setVoice(localVoice());
        s.addEventListener('voiceschanged', on);
        return () => s.removeEventListener('voiceschanged', on);
    }, []);
    // 原稿用紙をおしたら、その文から読む
    useEffect(() => { if (first.current) { first.current = false; return; } const k = sents.findIndex(x => tapped < x.end); if (tapped !== null && k >= 0) setI(k); }, [tapped]); // eslint-disable-line
    useEffect(() => { onSpot(now ? [now.start, now.end] : null); }, [now && now.start, now && now.end]); // eslint-disable-line
    useEffect(() => () => onSpot(null), []); // eslint-disable-line
    useEffect(() => { setPlaying(false); }, [content]);
    useEffect(() => {
        if (!playing || !voice || !now) return undefined;
        const s = window.speechSynthesis, u = talk.current = new SpeechSynthesisUtterance(content.slice(now.start, now.end));
        let alive = true;
        u.lang = voice.lang; u.voice = voice; u.rate = rate;
        u.onend = () => { if (alive) { if (i + 1 < sents.length) setI(i + 1); else { setPlaying(false); setI(0); } } };
        u.onerror = () => { if (alive) setPlaying(false); };
        s.cancel(); s.speak(u);
        return () => { alive = false; s.cancel(); };
    }, [playing, i, rate, voice]); // eslint-disable-line
    if (!now) return <p className="text-slate-700 leading-loose">{furi('作文を {書|か}いてから、つかってね。')}</p>;
    return (
        <div className="space-y-2">
            {!voice && <p className="text-sm text-slate-700 leading-loose">{furi('この{端末|たんまつ}には、{読|よ}み上げの{声|こえ}が 入っていません。色のついた文を、{自分|じぶん}で {声|こえ}に出して {読|よ}んでみよう。')}</p>}
            <p className="p-3 rounded-xl bg-white border border-slate-300 font-bold leading-loose" aria-live="off">{content.slice(now.start, now.end)}</p>
            <div className="flex flex-wrap items-center gap-2">
                <Btn icon="bi-chevron-left" label="前の文" disabled={i <= 0} onClick={() => setI(i - 1)} />
                {voice && <Btn tone="main" icon={playing ? 'bi-stop-fill' : 'bi-play-fill'} onClick={() => setPlaying(p => !p)} className="flex-1 min-w-[7rem]">{playing ? 'とめる' : furi('{読|よ}む')}</Btn>}
                <Btn icon="bi-chevron-right" label="次の文" disabled={i >= sents.length - 1} onClick={() => setI(i + 1)} className={voice ? '' : 'flex-1'}>{voice ? null : furi('つぎの文')}</Btn>
                <span className="text-sm text-slate-700">{Math.min(i, sents.length - 1) + 1} / {sents.length}</span>
                {voice && <Btn aria-pressed={rate < 1} onClick={() => onRate(rate < 1 ? 1 : 0.7)}>ゆっくり</Btn>}
            </div>
        </div>
    );
};

/* ---- 本づくり ---- */
const PIC_SIZE_NAMES = [['s', '小さい'], ['m', 'ふつう'], ['l', '大きい'], ['full', 'いっぱい']];
const PIC_SHAPE_NAMES = { rectangle: 'しかく', rounded: 'かどまる', circle: 'まる', blob: 'ふわふわ', rhombus: 'ひしがた', star: 'ほしがた', octagon: 'はっかくけい', ticket: 'チケット' };
const BOOK_TEXT_NAMES = [['s', '小さい'], ['m', 'ふつう'], ['l', '大きい']];
const pageName = (no) => (no === 1 ? '表紙' : `${no}ページ`);
/** さし絵を入れる・うごかす・形をかえる。book … 組んだ本（makeBook）   on … えらんでいる さし絵の番号
 *  ⚠️ draft には、打ったばかりの作品を渡すこと。おくらせたもの（useDeferredValue）を渡すと、入力の欄が 1 つ前の字にもどされて、日本語の変換とぶつかり、字が重なる。book は、1 つ前の形のことがある */
const BookPanel = ({ draft, book, on, onPick, onFiles, onPics, onBook, busy, lasting, locked }) => {
    const pics = draft.pics || NONE, look = bookOf(draft), p = pics.find(x => x.id === on), file = useRef(null), room = PIC_MAX - pics.length;
    const set = (patch) => onPics(list => list.map(x => (x.id === on ? { ...x, ...patch } : x))), where = (x) => book.placed[x.id] || x.page;
    const page = p ? where(p) : 0, last = book.pages[book.pages.length - 2], alone = p && last.no === page && last.pics.length === 1 && !last.lines.length;     // alone … 文のあとの、絵だけのページ（これより後ろは無い）
    const drop = () => { onPics(list => list.filter(x => x.id !== on)); onPick(null); };
    return (
        <div className="space-y-2.5">
            <input ref={file} type="file" accept="image/*" multiple hidden onChange={e => { const list = Array.from(e.target.files); e.target.value = ''; if (list.length) onFiles(list); }} />
            {!pics.length && !locked && <Btn tone="main" icon={busy ? 'bi-arrow-repeat animate-spin' : 'bi-image'} disabled={busy} onClick={() => file.current.click()} className="w-full">{busy ? 'いれています…' : furi('さし{絵|え}を {入|い}れる')}</Btn>}
            {!lasting && <p role="alert" className="p-2 rounded-xl bg-amber-50 border border-amber-400 font-bold text-amber-950 leading-loose">{furi('このブラウザでは、{絵|え}を しまっておけません。とじる{前|まえ}に「ファイルに する」を おしましょう。')}</p>}
            {pics.length > 0 && <ul aria-label="さし絵" className="flex gap-2 overflow-x-auto p-1 -mx-1">
                {!locked && <li className="shrink-0"><button type="button" aria-label={room > 0 ? 'さし絵を 入れる' : 'さし絵は いっぱいです'} disabled={busy || room <= 0} onClick={() => file.current.click()} className="flex flex-col items-center justify-center w-[72px] h-full min-h-[82px] rounded-xl bg-orange-700 text-white disabled:bg-slate-200 disabled:text-slate-600">
                    <i className={`bi text-2xl ${busy ? 'bi-arrow-repeat animate-spin' : 'bi-plus-lg'}`} aria-hidden="true"></i><span className="text-xs font-bold whitespace-nowrap">{room > 0 ? `あと ${room}まい` : 'いっぱい'}</span></button></li>}
                {pics.map(x => <li key={x.id} className="shrink-0"><button type="button" aria-pressed={x.id === on} aria-label={`${pageName(where(x))}の さし絵${x.words ? `「${x.words}」` : ''}を えらぶ`} onClick={() => onPick(x.id === on ? null : x.id)} className={`block w-[72px] p-1 rounded-xl border-2 ${x.id === on ? 'border-orange-700 bg-orange-50' : 'border-slate-300 bg-white'}`}>
                    <Pic p={x} small style={{ height: 52, width: '100%' }} /><span className="block mt-0.5 text-xs font-bold text-slate-800">{pageName(where(x))}</span></button></li>)}
            </ul>}
            {p ? <div className="p-2.5 rounded-xl border-2 border-orange-700 bg-white space-y-2">
                <div className="flex items-center gap-1.5" role="group" aria-label="さし絵のページ">
                    <Btn icon="bi-chevron-left" disabled={locked || alone} onClick={() => set({ page: page + 1 })} className="!px-2.5 text-sm whitespace-nowrap"><span className="max-[359px]:sr-only [@media(max-height:560px)]:sr-only">うしろへ</span></Btn>
                    <b className="flex-1 text-center text-slate-900 whitespace-nowrap" role="status">{page === 1 ? furi('{表紙|ひょうし}') : `${page}ページ`}</b>
                    <Btn disabled={locked || page <= 1} onClick={() => set({ page: page - 1 })} className="!px-2.5 text-sm whitespace-nowrap"><span className="max-[359px]:sr-only [@media(max-height:560px)]:sr-only">まえへ</span><i className="bi bi-chevron-right ml-1" aria-hidden="true"></i></Btn>
                    <Btn tone="danger" icon="bi-trash3" label="この絵を けす" disabled={locked} onClick={drop} />
                </div>
                <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="さし絵の大きさ">{PIC_SIZE_NAMES.map(([v, t]) => <Btn key={v} disabled={locked} aria-pressed={p.size === v} onClick={() => set({ size: v })} className="!px-0.5 text-sm whitespace-nowrap">{t}</Btn>)}</div>
                <div className="grid grid-cols-4 min-[520px]:max-md:grid-cols-8 min-[1180px]:grid-cols-8 gap-1.5" role="group" aria-label="さし絵の形">{PIC_SHAPES.map(v => <Btn key={v} disabled={locked} aria-pressed={p.shape === v} label={PIC_SHAPE_NAMES[v]} onClick={() => set({ shape: v })} className="!px-0"><span className={`block w-7 h-7 mx-auto bg-orange-600 pic-${v}`} style={{ '--u': '1px' }} aria-hidden="true"></span></Btn>)}</div>
                <label className="block text-sm font-bold text-slate-800">{furi('{絵|え}の せつめい（{読|よ}み上げに つかいます）')}
                    <span className="flex gap-1.5 mt-0.5"><input type="text" readOnly={locked} maxLength={80} value={p.words} onChange={e => set({ words: e.target.value })} placeholder="れい：海で ひろった 貝がら" autoComplete="off" className="field flex-1 min-w-0 !font-normal" /><Btn onClick={() => onPick(null)}>OK</Btn></span></label>
            </div> : <>
            {!locked && <p className="text-sm text-slate-700 leading-loose">{furi(pics.length ? '{絵|え}を おすと、ページや {大|おお}きさ、{形|かたち}を かえられます。' : '{絵|え}や{写真|しゃしん}を えらべます。')}{furi('人の{顔|かお}や{名前|なまえ}が うつった{写真|しゃしん}は、{入|い}れないように しよう。')}</p>}
            <fieldset disabled={locked}><legend className="text-sm font-bold text-slate-800">{furi('{表紙|ひょうし}の{色|いろ}')}</legend>
                <div className="grid grid-cols-4 min-[480px]:max-md:grid-cols-8 min-[1060px]:grid-cols-8 gap-1">{BOOK_COLORS.map(v => <button key={v} type="button" aria-pressed={look.color === v} aria-label={COLOR_NAMES[v]} title={COLOR_NAMES[v]} onClick={() => onBook({ ...look, color: v })} className={`swatch cover-${v}`}>{look.color === v && <i className="bi bi-check-lg" aria-hidden="true"></i>}</button>)}</div>
            </fieldset>
            <fieldset disabled={locked}><legend className="text-sm font-bold text-slate-800">{furi('{本|ほん}の 字の大きさ')}</legend>
                <div className="flex gap-1.5">{BOOK_TEXT_NAMES.map(([v, t]) => <Btn key={v} aria-pressed={look.text === v} onClick={() => onBook({ ...look, text: v })} className="flex-1 !px-1 text-sm">{t}</Btn>)}</div>
            </fieldset></>}
        </div>
    );
};

/* ---- 作品の一覧 ---- */
const WorksModal = ({ isOpen, onClose, list, currentId, isNew, onOpen, onRead, onNew, onCopy, onExport, onTrash, onRestore, onEmpty, onFiles }) => {
    const [pick, setTab] = useState('works'), [q, setQ] = useState(''), file = useRef(null);
    useEffect(() => { if (isOpen) { setTab('works'); setQ(''); } }, [isOpen]);
    const alive = list.filter(d => !d.deletedAt), trash = list.filter(d => d.deletedAt), tab = trash.length ? pick : 'works';     // ごみ箱が空になったら、作品の一覧にもどる
    const word = q.trim().toLowerCase();
    const rows = (tab === 'works' ? alive : trash).filter(d => !word || `${d.title}\n${d.content}`.toLowerCase().includes(word))
        .sort((a, b) => (tab === 'works' ? movedAt(b) - movedAt(a) : b.deletedAt - a.deletedAt));
    return (
        <Modal isOpen={isOpen} onClose={onClose} title={furi('わたしの {作品|さくひん}')} maxWidth="max-w-xl" foot={<>
            <input ref={file} type="file" accept=".json,application/json" multiple hidden onChange={e => { const files = Array.from(e.target.files); e.target.value = ''; if (files.length) onFiles(files); }} />
            <Btn icon="bi-file-earmark-arrow-up" onClick={() => file.current.click()} className="flex-1 !px-2">{furi('ファイルを {開|ひら}く')}</Btn>
            <Btn tone="main" icon="bi-plus-lg" onClick={onNew} className="flex-1 !px-2">{furi('{新|あたら}しく {書|か}く')}</Btn>
        </>}>
            {trash.length > 0 && <Tabs label="作品とごみ箱" value={tab} onChange={setTab} items={[['works', <span>{furi(`{作品|さくひん}（${alive.length}）`)}</span>], ['trash', <span>{furi(`ごみ{箱|ばこ}（${trash.length}）`)}</span>]]} className="mb-3" />}
            {alive.length > 5 && tab === 'works' && <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="題名や、中の言葉でさがす" aria-label="作品をさがす" className="field mb-3" />}
            {rows.length === 0 && <p className="py-8 text-center text-slate-700 leading-loose">{word ? furi('見つかりませんでした') : tab === 'works' ? furi('まだ {作品|さくひん}が ありません。{書|か}いたものは、ここに ならびます。') : furi('ごみ{箱|ばこ}は からっぽです')}</p>}
            <ul className="space-y-2">
                {rows.map(d => (
                    <li key={d.id} className={`flex items-center gap-1 rounded-xl border pr-1 ${d.id === currentId ? 'border-orange-700 bg-orange-50' : 'border-slate-300'}`}>
                        <button type="button" disabled={tab === 'trash'} onClick={() => onOpen(d)} className="flex-1 min-w-0 flex items-center gap-3 px-3 py-2 text-left rounded-xl enabled:hover:bg-orange-50">
                            <span className="mini-book" aria-hidden="true"><CoverPage d={d} pics={(d.pics || NONE).filter(p => p.page === 1)} small /></span>
                            <span className="flex-1 min-w-0">
                            <span className="flex items-center gap-2 flex-wrap">
                                <b className="text-slate-900 text-lg break-all">{d.title || 'だいめい なし'}</b><StatusChip draft={d} />
                                {isNew(d) && <b className="px-2 py-0.5 rounded-full bg-rose-700 text-white text-xs">NEW</b>}
                                {d.pub && <b className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-xs whitespace-nowrap"><i className="bi bi-collection-fill mr-1" aria-hidden="true"></i>{furi('{本|ほん}だな')}{d.voices ? `・${d.voices.length}` : ''}</b>}
                            </span>
                            <span className="block text-sm text-slate-700 truncate">{countChars(d.content)}字　{d.content.trim().slice(0, 30)}</span>
                            <span className="block text-sm text-slate-600">{tab === 'trash' ? `あと${Math.max(1, TRASH_DAYS - Math.floor((Date.now() - d.deletedAt) / 86400000))}日で消えます` : ago(movedAt(d))}</span>
                            </span>
                        </button>
                        {tab === 'trash' ? <Btn onClick={() => onRestore(d)}>もどす</Btn> : <Menu label={`「${d.title || 'だいめい なし'}」の ほかの操作`} tone="ghost" items={[
                            { icon: 'bi-book', text: d.voices ? '{本|ほん}で {読|よ}む・{感想|かんそう}を 見る' : '{本|ほん}で {読|よ}む', run: () => onRead(d) },
                            { icon: 'bi-files', text: 'コピーして {新|あたら}しく {書|か}く', run: () => onCopy(d) },
                            { icon: 'bi-download', text: 'ファイルに する', run: () => onExport(d) },
                            { icon: 'bi-trash3', text: 'ごみ{箱|ばこ}に 入れる', tone: 'danger', run: () => onTrash(d) },
                        ]} />}
                    </li>
                ))}
            </ul>
            {tab === 'trash' && trash.length > 0 && <Btn tone="danger" icon="bi-trash3" onClick={onEmpty} className="w-full mt-3">{furi('ごみ{箱|ばこ}を からに する')}</Btn>}
        </Modal>
    );
};

/** 前の文の控え x をえらんだときに、変わるところ（題名・さし絵・本の見た目も控えてあれば、それも）。wholeOf … それを、作品から控える形 */
const partOf = (x) => ({ content: x.text, ...(x.pics && { title: x.title, pics: x.pics.length ? x.pics : undefined, book: x.book || undefined }) });
const wholeOf = (d) => ({ title: d.title, pics: d.pics || NONE, book: d.book || null });
/** 先生がいちばんあとに見た、ちがう作品の控え（by・written … その作品を書いた端末と時刻） */
const seenItem = (d, all = load(HISTORY_KEY, [])) => (d.elsewhere ? all.find(x => x.id === d.id && x.elsewhere) : undefined);
/** 作品 d の、前の文の控え → えらべるもの。seen … 先生がいちばんあとに見た、ちがう作品（提出ずみ・完了のときは、これだけ） */
const oldOnes = (d, locked) => {
    const all = load(HISTORY_KEY, []).filter(x => x.id === d.id), top = seenItem(d, all);
    return all.map(x => (x === top ? { ...x, seen: true, done: doneApart(d) } : x)).filter(x => (x.seen || !locked) && !sameWork({ ...d, ...partOf(x) }, d, SEEN_KEYS));
};
/** 作品 d が、先生がいちばんあとに見た作品と同じになったら、知らせ（elsewhere）をとる。状態も、そちらに合わせる（「完了」したものを、もう一度出して置きかえないように） */
const meet = (d) => {
    const x = seenItem(d);
    return x && sameWork({ ...d, ...partOf(x) }, d, SEEN_KEYS) ? { ...d, elsewhere: undefined, status: metStatus(d) } : d;
};
/** 前の文にもどす。まとめて消したとき・3 分ごと・提出するときに、控えがとってある。locked … 先生が見た作品を、見るだけ（えらぶことはできる） */
const HistoryModal = ({ isOpen, onClose, items, onPick, locked }) => (
    <Modal isOpen={isOpen} onClose={onClose} title={furi(locked ? '{先生|せんせい}が 見た {作品|さくひん}' : '{前|まえ}の文に もどす')} maxWidth="max-w-lg">
        {items.length === 0 ? <p className="py-6 text-center text-slate-700 leading-loose">{furi('まだ {控|ひか}えが ありません。{書|か}いていると、ときどき じどうで とっておきます。')}</p> : <>
            <p className="mb-3 text-slate-700 leading-loose">{furi(locked ? 'えらぶと、この{端末|たんまつ}の {作品|さくひん}も、{先生|せんせい}が 見た ほうに なります。' : 'えらぶと、作文が そのときの文に もどります。いまの文も、ここに のこります。')}</p>
            <ul className="space-y-2">
                {items.map((x, i) => (
                    <li key={i}><button type="button" onClick={() => onPick(x)} className="w-full min-h-[48px] px-3 py-2 text-left rounded-xl border border-slate-300 hover:bg-orange-50">
                        <b>{x.elsewhere ? furi(x.elsewhere === 'before' ? '{前|まえ}に {出|だ}した {作品|さくひん}' : 'べつの{端末|たんまつ}の {作品|さくひん}') : ago(x.at)}</b><span className="ml-2 text-sm">{countChars(x.text)}字{x.pics && x.pics.length ? furi(`・さし{絵|え} ${x.pics.length}まい`) : ''}</span>
                        {x.pics && <span className="block text-sm font-bold break-all">{x.title || 'だいめい なし'}</span>}
                        {x.done && !locked && <span className="block text-sm font-bold text-emerald-900">{furi('えらぶと「{完了|かんりょう}」に なります。いまの ぶんは「{作品|さくひん}」に のこります。')}</span>}
                        <span className="block text-sm text-slate-700 line-clamp-2">…{x.text.trim().slice(-70)}</span>
                    </button></li>
                ))}
            </ul>
        </>}
    </Modal>
);

const StudentSettings = ({ isOpen, onClose, settings, onChange, byTeacher, install }) => (
    <Modal isOpen={isOpen} onClose={onClose} title={<><i className="bi bi-gear mr-2 text-slate-600" aria-hidden="true"></i>{furi('{設定|せってい}')}</>} maxWidth="max-w-lg" foot={<Btn tone="main" onClick={onClose} className="flex-1">{furi('とじる')}</Btn>}>
        <div className="space-y-6">
            <fieldset>
                <legend className="font-bold text-slate-800 mb-1">{furi('{書|か}くところの 字の大きさ')}</legend>
                <div className="flex gap-2">{[['m', 'ふつう', 'text-lg'], ['l', '大きい', 'text-2xl'], ['xl', 'とても大きい', 'text-3xl']].map(([v, t, c]) => <Btn key={v} aria-pressed={settings.textSize === v} onClick={() => onChange({ textSize: v })} className="flex-1 !px-1"><span className="block h-9 flex items-center justify-center" aria-hidden="true"><span className={c}>あ</span></span><span className="block text-xs whitespace-nowrap">{t}</span></Btn>)}</div>
            </fieldset>
            {byTeacher ? <p className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-orange-900 font-bold leading-loose">{furi('いまは、{先生|せんせい}が えらんだ {用紙|ようし}を {使|つか}っています。')}</p>
                : <PaperChoice value={settings} onChange={onChange} />}
            <fieldset>
                <legend className="font-bold text-slate-800 mb-1">{furi('めあての{字数|じすう}')}</legend>
                <GoalPicker value={settings.goal} onChange={goal => onChange({ goal })} />
            </fieldset>
            {install && <div>
                <p className="font-bold text-slate-800 mb-1">{furi('ホーム{画面|がめん}に {置|お}く')}</p>
                <Btn tone="soft" icon="bi-download" onClick={install.add} className="w-full">{furi('アプリとして {入|い}れる')}</Btn>
            </div>}
        </div>
    </Modal>
);

/** 赤ペンの、いまの位置。長い作文をほとんど書き直したときは、もとの文とくらべるのに時間がかかる（1 字打つたびに止まって見える）。
 *  そのときだけ、打っているあいだは 1 つ前の位置からずらしておき、手が止まってから、くらべ直す */
const useMarks = (d) => {
    const last = useRef(null), [turn, again] = useState(0);
    const marks = useMemo(() => {
        const p = last.current, quick = p && p.slow && p.turn === turn && p.id === d.id && p.correction === d.correction, t = performance.now();
        const now = quick ? getAdjustedCorrections(p.content, d.content, p.marks) : marksOf(d);
        last.current = { id: d.id, correction: d.correction, content: d.content, marks: now, turn, slow: quick || performance.now() - t > 30, moved: quick };
        return now;
    }, [d.id, d.correction, d.content, turn]);
    useEffect(() => {
        if (!last.current.moved) return undefined;
        const t = setTimeout(() => again(n => n + 1), 900);
        return () => clearTimeout(t);
    }, [d.content]);
    return marks;
};

const LINK_LOOK = {
    off: ['main', 'bi-link-45deg', '{先生|せんせい}と つなぐ', 'つなぐ'], calling: ['soft', 'bi-arrow-repeat animate-spin', 'つないでいます', 'つなぎ{中|ちゅう}'],
    on: ['on', 'bi-check-circle-fill', 'つながっています', 'つながった'], again: ['ai', 'bi-arrow-repeat animate-spin', 'つなぎ{直|なお}しています', 'つなぎ{直|なお}し'],
};

const StudentApp = ({ hidden, settings, setSettings, toast, print, printTarget, goTeacher, clientId, linkCode, onLinkUsed }) => {
    const [shelf] = useState(() => new Shelf(STUDENT_DB_KEY, withReturnTime));
    const [s, put, now] = useBox(() => {
        const list = shelf.load().filter(d => !d.deletedAt || Date.now() - d.deletedAt < TRASH_DAYS * 86400000);
        // 1 文字ごとにしまっている控え。べつのタブで書いたり、返ってきたりして、一覧のほうが新しければ、そちらを使う
        const kept = load(AUTOSAVE_KEY, null), last = kept && withReturnTime(normalizeDraft(kept)), mine = last && list.find(x => x.id === last.id);
        const draft = mine ? { ...joinCopies(last, mine), deletedAt: undefined } : last || createEmptyDraft();
        // saved: false … 一覧に入れる前に閉じてしまったもの。開いてすぐ、一覧にも入れる（同じものまで入れ直すと、書いた時刻だけが新しくなってしまう）   full … この端末に、しまえていない
        return { list, draft, saved: !hasWriting(draft) || (!!mine && sameWork(draft, mine)), full: false };
    });
    const { draft, list } = s;
    const [klass, setKlass] = useState(() => normalizeClassInfo(null));
    const [open, setOpen] = useState(null);         // 開いている窓：works | history | settings | connect | library
    const [panel, setPanel] = useState(() => (isReturned(draft) ? 'marks' : null));       // 開いている道具：marks | plan | words | check | read | book。返ってきた作品なら、赤ペンを出しておく
    const [tab, setTab] = useState('write');        // せまい画面で、書くところ（write）・原稿用紙（paper）・本（book）のどれを見ているか
    const [look, setLook] = useState('paper');      // 広い画面の右がわで、原稿用紙（paper）と本（book）のどちらを見ているか
    const [bookAt, setBookAt] = useState(0), [picOn, setPicOn] = useState(null), [picBusy, setPicBusy] = useState(false), [sendLeft, setSendLeft] = useState(0), [lasting, setLasting] = useState(true);
    const [caret, setCaret] = useState(null), [tapped, setTapped] = useState(null), [at, setAt] = useState(0), [spot, setSpot] = useState(null);
    const [forSubmit, setForSubmit] = useState(false), [sending, setSending] = useState(false), [who, setWho] = useState(false);
    const [receipts, setReceipts] = useState(() => { const r = load(READ_RECEIPTS_KEY, {}); return r && typeof r === 'object' && !Array.isArray(r) ? r : {}; });
    const [rules, setRules] = useState({ state: 'none' }), [skipped, setSkipped] = useState([]);
    // wide … 書くところと原稿用紙を、横にならべる   flat … 横に長くて低い画面（スマホの横向き、大きく拡大した Chromebook）
    const roomy = useMedia('(min-width: 768px)'), flat = useMedia('(min-width: 560px) and (max-height: 560px)'), short = useMedia('(max-height: 720px)'), wide = roomy || flat, slim = useMedia('(max-width: 639px)'), tiny = useMedia('(max-width: 374px)'), install = useInstall();
    const area = useRef(null), nameBox = useRef(null), titleBox = useRef(null), goTo = useRef(null);
    const sel = useRef([draft.content.length, draft.content.length]);      // 言葉を入れる場所。まだ本文にさわっていないときは、文の終わり
    const picLost = useRef(0), timer = useRef(0), dirtyAt = useRef(0), waiting = useRef(null), busy = useRef('');        // busy … 提出したものを送っている（その作品の番号）
    const past = useRef({ back: [], fwd: [], at: 0 });

    const paper = useMemo(() => ({ ...settings, ...(klass.paper || {}) }), [settings, klass]);
    const locked = isLocked(draft) || sending, goal = klass.goal || settings.goal;
    const isNew = (d) => isReturned(d) && !d.deletedAt && receipts[d.id] !== d.returnedAt;
    const news = list.filter(isNew);

    /* ---- しまう・送る ---- */
    const setFull = (full) => { if (now.current.full !== full) put({ full }); };
    const keepDraft = () => { if (!save(AUTOSAVE_KEY, now.current.draft)) setFull(true); };
    /** べつのタブのぶんを合わせた一覧を、この画面にも出す。打っている最中の作品は、文はそのままにして、赤ペンだけを受けとる */
    const adopt = (list) => {
        const d = now.current.draft, x = list.find(y => y.id === d.id);
        put({ list, draft: !x || x === d ? d : now.current.saved ? { ...x, deletedAt: undefined } : joinCopies({ ...d, updatedTimestamp: timeAfter(x.updatedTimestamp) }, x) });
    };
    const store = () => {
        const r = shelf.save(now.current.list);
        if (r.list !== now.current.list) adopt(r.list);
        setFull(!(save(AUTOSAVE_KEY, now.current.draft) && r.ok));
    };
    useOtherTabs(STUDENT_DB_KEY, () => { const list = shelf.pull(now.current.list); if (list) { adopt(list); if (shelf.owed) store(); } });
    const remember = (text, id = now.current.draft.id, more) => { save(HISTORY_KEY, addHistory(load(HISTORY_KEY, []), { id, at: Date.now(), text, ...more })); };
    /** 先生が見た作品 d を、えらべるように控える（elsewhere … acceptReturn を見る）。文だけにすると、えらんで出し直したときに、絵がぬけてしまう */
    const rememberSeen = (d, elsewhere) => remember(d.content, d.id, { elsewhere, ...wholeOf(d), by: d.clientId, written: d.updatedTimestamp });
    /** いまの作品を、一覧に入れて、先生へも送る */
    const commit = () => {
        clearTimeout(timer.current); dirtyAt.current = 0;
        if (now.current.saved) return;
        const d = { ...now.current.draft, ...stampTime(now.current.draft), clientId, paper: paperOf(paper), deletedAt: undefined };
        put({ draft: d, list: hasWriting(d) || now.current.list.some(x => x.id === d.id) ? upsert(now.current.list, d) : now.current.list, saved: true });
        store();
        const last = load(HISTORY_KEY, []).find(x => x.id === d.id);
        if (d.content.length > 20 && (!last || (Date.now() - last.at > 180000 && last.text !== d.content))) remember(d.content);
        sendLive();
    };
    /** 書いているとちゅうのものを、先生の画面にも出す。
     *  前の版の先生の端末には送らない（届いたもので、入れたばかりの赤ペンごと、まるごと置きかえてしまうため）。
     *  提出したもの・完了したものも送らない（先生が一覧から消したものが、つなぐたびにもどってしまうため）。友だちの作品を開いただけのものも、送らない（justLooking）。
     *  書いた端末の番号は、そのまま送る（ファイルを開いただけなら、先生の端末でそうと分かるように。sync.js の admitLive） */
    const sendLive = () => {
        const d = now.current.draft;
        if (guest.v < 2 || busy.current || isLocked(d) || !(hasWriting(d) || d.name) || justLooking(now.current.list, d, clientId)) return;
        guest.send({ type: 'submission', data: { ...forTeacher(now.current.list, d, clientId), clientId: d.clientId || clientId, paper: paperOf(paper), updatedTimestamp: d.updatedTimestamp || Date.now() } });
    };
    /** open … 提出ずみ・完了したものでも（先生が見た作品をえらぶときだけ） */
    const edit = (patch, open) => {
        const d = now.current.draft;
        if ((isLocked(d) && !open) || busy.current) return;
        put({ draft: { ...d, ...patch }, saved: false });
        keepDraft();
        dirtyAt.current = dirtyAt.current || Date.now();
        clearTimeout(timer.current);
        timer.current = setTimeout(commit, Math.min(600, Math.max(0, dirtyAt.current + 4000 - Date.now())));   // 打ちつづけていても、4 秒に 1 回は送る
    };
    /** more … 文といっしょに変えるもの */
    const write = (content, more, open) => {
        const before = now.current.draft.content;
        // 長すぎて入りきらないときは、何も変えない（うしろの文が、だまって切れないように）
        if (content.length > before.length && capText(content) !== content) { toast('{長|なが}すぎて、{入|はい}りませんでした', 'error'); return; }
        const p = past.current, t = Date.now(), last = p.back[p.back.length - 1];
        // もどす の 1 歩分。1 字ずつではなく、手が止まったところか、20 字くらいまとめて
        if (last === undefined || t - p.at > 1200 || Math.abs(before.length - last.length) >= 20 || before.length - content.length >= 10) { if (last !== before) p.back.push(before); if (p.back.length > 200) p.back.shift(); }
        p.at = t; p.fwd = [];
        if (before.length - content.length >= 30) remember(before);
        edit({ content, ...more }, open);
    };
    /** もどす（from が back）・やり直す（from が fwd） */
    const step = (from, to) => {
        const p = past.current, text = p[from].pop();
        if (text === undefined || isLocked(now.current.draft)) return;
        const cur = now.current.draft.content;
        p[to].push(cur); p.at = 0;
        let z = 0;
        while (z < Math.min(text.length, cur.length) && text[text.length - 1 - z] === cur[cur.length - 1 - z]) z++;
        moveCaret(text.length - z);
        edit({ content: text });
    };
    const moveCaret = (a, z = a, focus = false) => { sel.current = [a, z]; setCaret(a); goTo.current = { a, z, focus }; };
    // 本文を書きかえたあとで、カーソルを置き直す（React が値を入れると、おわりへ飛んでしまうため）
    useLayoutEffect(() => {
        const g = goTo.current, el = area.current;
        if (!g || !el) return;
        goTo.current = null;
        const has = document.activeElement === el;
        if (g.focus && !has) el.focus({ preventScroll: true });
        if (g.focus || has) el.setSelectionRange(g.a, g.z);
        // 見えるところまで動かす（行の数は、はじめからそこまでの文の割合で見つもる）
        if (g.focus) el.scrollTop = Math.max(0, el.scrollHeight * (g.a / Math.max(1, el.value.length)) - el.clientHeight / 2);
    });
    /** いま書いているところに、言葉を入れる。「　　」のある書き方は、そこを選んでおく */
    const insert = (word) => {
        const text = now.current.draft.content, [a, z] = [Math.min(sel.current[0], text.length), Math.min(sel.current[1], text.length)];
        const blank = word.indexOf('　　');
        moveCaret(a + (blank < 0 ? word.length : blank), a + (blank < 0 ? word.length : blank + 2), wide && window.matchMedia('(pointer: fine)').matches);
        write(text.slice(0, a) + word + text.slice(z));
    };

    /* ---- 作品の出し入れ ---- */
    const show = (d, keepPanel) => {
        commit();
        past.current = { back: [], fwd: [], at: 0 };
        put({ draft: d, saved: true }); keepDraft();
        setCaret(null); sel.current = [d.content.length, d.content.length]; setAt(0); setSkipped([]); setOpen(null); setTab('write'); setBookAt(0); setPicOn(null);
        if (!keepPanel) setPanel(isReturned(d) ? 'marks' : null);
    };
    const read = (d) => { if (!isReturned(d) || receipts[d.id] === d.returnedAt) return; setReceipts(r => { const n = { ...r, [d.id]: d.returnedAt }; save(READ_RECEIPTS_KEY, n); return n; }); };
    const openWork = (d) => { show(d); read(d); };
    useEffect(() => { if (!hidden) read(now.current.draft); }, []);      // 開いたときから出ている作品は、もう見たことにする
    const startNew = () => {
        const from = now.current.draft;
        if (!hasWriting(from)) { setOpen(null); setTab('write'); setTimeout(() => titleBox.current && titleBox.current.focus(), 50); return; }
        show({ ...createEmptyDraft(), class: from.class, name: from.name });      // 学年・組・名前は、毎回打つと手間なので引きつぐ
        toast('{新|あたら}しい {用紙|ようし}です。さっきの {作品|さくひん}は「{作品|さくひん}」に あります。', 'success', { label: 'もどる', run: () => { const d = now.current.list.find(x => x.id === from.id); if (d) openWork(d); } });
        setTimeout(() => titleBox.current && titleBox.current.focus(), 50);
    };
    /** 知らせの「もどす」。その作品 id を開いていなければ、開いてから、もどす（おすまでのあいだに、べつの作品を開いていることがある） */
    const revert = (id, run, open) => {
        if (now.current.draft.id !== id) { const d = now.current.list.find(x => x.id === id && !x.deletedAt); if (!d) return; openWork(d); }
        if ((isLocked(now.current.draft) && !open) || busy.current) toast('いまは {直|なお}せないので、もどせませんでした', 'info'); else run(now.current.draft);
    };
    /** 作品 id を変える（開いていなくても）→ 変えられたか。make(作品) … 変えるところ。null なら変えない */
    const alter = (id, make) => {
        const mine = now.current.draft.id === id, d = mine ? now.current.draft : now.current.list.find(x => x.id === id && !x.deletedAt), patch = d && !isLocked(d) && !(mine && busy.current) && make(d);
        if (!patch) return false;
        if (mine) edit(patch); else { put({ list: upsert(now.current.list, { ...d, ...patch, ...stampTime(d), clientId }) }); store(); }
        return true;
    };
    /** 取り消すとき：べつの作品として残しておいたもの（keepOld）を、一覧から外す。もう書きたしていたら、そのまま */
    const unkeep = (x) => { const y = x && !x.deletedAt && now.current.list.find(z => z.id === x.id); if (y && sameWork(y, x, OWN_KEYS)) { put({ list: now.current.list.filter(z => z !== y) }); store(); } };
    /** 前の文の控え x にする */
    const pickOld = (d, x) => {
        const next = meet({ ...d, ...partOf(x) }), met = next.elsewhere !== d.elsewhere, part = { ...partOf(x), ...(met && { elsewhere: undefined, status: next.status }) }, old = keepOld(d, next, clientId);
        if (old) { put({ list: [old, ...now.current.list] }); store(); }
        moveCaret(x.text.length); write(x.text, part, met);
        remember(d.content, d.id, x.pics && wholeOf(d));
        // 取り消すときは、変えたところだけを、もとにもどす
        toast(met ? `{先生|せんせい}が 見た ほうに しました。${old ? `さっきの {作品|さくひん}は${old.deletedAt ? '、ごみ{箱|ばこ}' : '「{作品|さくひん}」'}に あります。` : ''}` : '{前|まえ}の文に もどしました', 'success', { label: '{取|と}り{消|け}す', run: () => revert(d.id, () => { write(d.content, Object.fromEntries(Object.keys(part).map(k => [k, d[k]])), met); unkeep(old); }, met) });
    };
    const copy = (d) => {
        const c = twinOf(d);
        show(c); put({ saved: false }); commit();
        toast('コピーしました。{新|あたら}しい {作品|さくひん}として {書|か}けます。');
    };
    const setList = (id, patch) => { put({ list: now.current.list.map(x => (x.id === id ? { ...x, ...patch } : x)) }); store(); };
    const trash = (d) => {
        commit();
        setList(d.id, { deletedAt: Date.now() });
        if (now.current.draft.id === d.id) { const o = open; show({ ...createEmptyDraft(), class: d.class, name: d.name }); setOpen(o); }
        toast(`「${d.title || 'だいめい なし'}」を ごみ{箱|ばこ}に 入れました`, 'success', { label: 'もどす', run: () => setList(d.id, { deletedAt: undefined }) });
    };
    const emptyTrash = async () => {
        if (!await ask({ title: 'ごみ{箱|ばこ}を からに しますか？', text: '{中|なか}の {作品|さくひん}は、もう もどせません。', yes: 'からに する', tone: 'red' })) return;
        put({ list: now.current.list.filter(d => !d.deletedAt) }); store();
    };
    /** さし絵を入れている とちゅうか。とちゅうなら知らせる（いま出すと、入れている絵が ぬけてしまう） */
    const picsComing = () => { if (picBusy) toast('さし{絵|え}を {入|い}れている とちゅうです。おわってから、もう一度 おしてください。', 'info'); return picBusy; };
    /** ファイルにする。先生が見たのが、この作品でなければ、見たほうも入れる（ほかの端末で開いたときに、この作品が返ってきたことにならないように。sync.js の admitFile） */
    const exportWork = async (d) => {
        if (picsComing()) return;
        const s = seenItem(d), data = { ...forTeacher(now.current.list, d, clientId), ...(s && { seen: { ...partOf(s), clientId: s.by, updatedTimestamp: s.written } }) };
        const lost = await savePack(`${d.name || 'なまえなし'}_${d.title || '作文'}.json`, { kind: 'work' }, { drafts: [data] });
        toast(lost ? `ファイルに しました。でも、さし{絵|え}が ${lost}まい 見つからず、{入|い}っていません。` : 'ファイルに しました。ダウンロードの フォルダーに あります。', lost ? 'error' : 'success');
    };
    const takeFiles = async (files) => {
        const packs = (await openPacks(files)).filter(x => x.pack), shelfs = packs.filter(x => x.pack.head && x.pack.head.kind === 'library');
        const lost = packs.reduce((n, x) => n + x.lost, 0), short = packs.some(x => x.full) ? 'この{端末|たんまつ}が いっぱいで、{絵|え}を ぜんぶは しまえませんでした。' : lost ? `{絵|え}が ${lost}まい、ファイルに {入|はい}っていませんでした。` : '';
        // 絵が足りないときは、読めたことといっしょに知らせる（べつべつに出すと、あとの知らせで消えてしまう）
        const tell = (text, type = 'success', act) => toast(short ? `${text}　ただ、${short}` : text, short ? 'error' : type, act);
        const how = [];
        for (const x of shelfs) how.push(await lib.addLib(x.pack));
        if (how.includes('ok')) { openLibrary('libs'); tell('{学級文庫|がっきゅうぶんこ}を {入|い}れました。ネットが なくても {読|よ}めます。'); }
        else if (how.includes('full')) toast('この{端末|たんまつ}が いっぱいで、{学級文庫|がっきゅうぶんこ}を しまえませんでした', 'error');
        if (how.some(x => x !== 'none') && packs.length === shelfs.length) return;
        const works = packs.flatMap(x => x.pack.drafts).filter(d => typeof d.content === 'string').map(admitFile);
        if (!works.length) { toast('この ファイルは {開|ひら}けませんでした', 'error'); return; }
        commit();
        const from = now.current.draft, done = [], kept = [], undo = [], spare = [];
        let list = now.current.list;
        for (const [d, seen] of works) {
            const mine = list.find(x => x.id === d.id);
            // 名前の無いファイルは、先生がクラスに配った「書き出し」。みんな同じ番号なので、この子の作品として、番号をつけ直す
            let x = mine ? openCopy(mine, d, clientId, seen) : d.status === 'draft' && !d.name.trim() && !teacherTime(d) ? { ...d, id: uuid(), class: d.class || from.class, name: from.name } : d;
            if (x === mine && !mine.deletedAt) kept.push(d);        // この端末のもののほうが新しい（か、同じ）
            if (mine && !sameWork(x, mine, OWN_KEYS)) {
                if (!sameWork(x, mine, SEEN_KEYS)) remember(mine.content, mine.id, wholeOf(mine));
                undo.push(mine);
            }
            const shown = seenBy(mine, x, d, seen);
            if (shown) rememberSeen(shown, x.elsewhere);
            x = meet(x);
            const old = mine && keepOld(mine, x, clientId);
            if (old) { spare.push(old); list = [old, ...list]; }
            const next = { ...x, deletedAt: undefined, fileFrom: d.clientId && d.clientId !== clientId ? d.clientId : x.fileFrom };
            list = upsert(list, next); done.push(next);
        }
        put({ list }); store();
        openWork(done[0]);
        if (guest.state === 'on') for (const m of guest.greet()) guest.send(m);         // 開いた作品を持っていることを、つながっている先生の端末に知らせる（もう返してあるものが、届くように）
        if (kept.length === works.length) toast('この{端末|たんまつ}の {作品|さくひん}のほうが {新|あたら}しいか、同じでした。そのままに しました。', 'info', { label: 'べつの{作品|さくひん}で {開|ひら}く', run: () => { const w = kept[0]; copy(w); } });
        else if (undo.length) tell(`ファイルの {作品|さくひん}に しました。${spare.length ? `この{端末|たんまつ}に あった ほうは${spare.every(x => x.deletedAt) ? '、ごみ{箱|ばこ}' : '「{作品|さくひん}」'}に あります。` : undo.some(d => { const x = list.find(y => y.id === d.id); return !isLocked(x) && d.content !== x.content; }) ? 'この{端末|たんまつ}に あった文は「{前|まえ}の文に もどす」に あります。' : ''}`, 'success',
            works.length === 1 ? { label: 'もどす', run: () => revert(undo[0].id, () => { write(undo[0].content, Object.fromEntries([...OWN_KEYS, 'elsewhere', 'status', 'handed'].map(k => [k, undo[0][k]])), true); unkeep(spare[0]); }, true) } : undefined);
        else tell(works.length > 1 ? `${works.length}こ {読|よ}みこみました。` : '{読|よ}みこみました。');
    };

    /* ---- さし絵・本だな ---- */
    /** この絵は、わたしの作品（前の文の控えも）のものか。しまっておくのも、先生の端末に渡すのも、わたしの作品の絵だけ */
    const isMine = (id) => picIdsOf(now.current.draft, ...now.current.list, ...load(HISTORY_KEY, [])).includes(id);
    const mails = useRef(null);
    if (!mails.current) mails.current = new PicMail({
        send: m => guest.send(m), clear: () => lineClear(guest.conn), give: id => (isMine(id) ? PICS.get(id) : null),
        take: ({ small, ...r }) => { if (!small) return PICS.add(r, isMine(r.id)); PICS.addSmall(r.id, r.data, r.mime); return true; },
    });
    const mail = mails.current;
    const [libFirst, setLibFirst] = useState(null), openLibrary = (first) => { commit(); toast(); setLibFirst(first); setOpen('library'); };
    const lib = useLibrary({ send: m => guest.send(m), toast, who: () => now.current.draft.name, looking: open === 'library', onLook: () => openLibrary('class') });
    useEffect(() => {
        const ask = (id, small) => { if (guest.state === 'on') mail.need([id], small); };
        PICS.askers.add(ask);
        PICS.box.then(b => setLasting(b.lasting));
        return () => { PICS.askers.delete(ask); mail.stop(); };
    }, []); // eslint-disable-line

    /* ---- 先生とのやりとり ---- */
    const takeReturn = (raw) => {
        // 前の版の先生の端末は、返した時刻を書かない。作品に残っているのは前の時刻なので、見ない（2 回めの返却が、もう見たものになってしまう）
        if (!raw || typeof raw !== 'object' || !str(raw.id)) return;
        if (now.current.draft.id === raw.id) commit();       // 打っている最中なら、ここまでの文をしまって、先生の端末にも送っておく（「完了」でよいかを、どちらの端末でも、同じ文と時刻でくらべられるように。sync.js の justTyped）
        const theirs = withReturnTime(admitDraft(guest.v < 2 ? { ...raw, returnedAt: undefined, teacherAt: undefined } : raw)), mine = now.current.draft.id === theirs.id ? now.current.draft : now.current.list.find(x => x.id === theirs.id);
        if (!isMyWork(now.current.list, mine, theirs, clientId)) return;
        const active = now.current.draft.id === theirs.id, d = acceptReturn(mine, theirs, clientId);
        // 先生が見たのが、この端末にあるものとちがっても、この端末の文と絵は、そのまま。先生が見たものは「前の文にもどす」に入れて、えらべるようにする
        if (d.elsewhere) rememberSeen(theirs, d.elsewhere);
        const back = isReturned(d) && d.returnedAt !== (mine && mine.returnedAt);
        if (back) d.deletedAt = undefined;
        const more = parseCorrectionData(d.correction, '').items.length > parseCorrectionData(mine && mine.correction, '').items.length;
        put({ list: upsert(now.current.list, d), ...(active ? { draft: d } : {}) }); store();
        PICS.missing(picIdsOf(d, d.elsewhere ? theirs : null)).then(ids => mail.need(ids));       // べつの端末で書いた作品なら、絵はまだ無い
        const heard = (d.voices || NONE).length - ((mine && mine.voices) || NONE).length;
        if (d.returnedAt) guest.send({ type: 'got', id: d.id, at: theirs.returnedAt || 0 });
        // さいごの数文字ごと「完了」になった（justTyped）。切れているあいだに打っていたなら、先生の端末には、その数文字がまだ無い（いま「提出する」をおして、送っているなら、そちらが届く）
        if (guest.v >= 2 && busy.current !== d.id && back && mine && d.status === 'completed' && !d.elsewhere && !sameWork(d, theirs, SEEN_KEYS)) guest.send({ type: 'submission', data: { ...forTeacher(now.current.list, d, clientId), clientId } });
        if (back && active) { setPanel('marks'); setAt(0); read(d); toast(d.status === 'completed' ? '{先生|せんせい}が 見おわりました。「{完了|かんりょう}」です！' : '{先生|せんせい}から {返|かえ}ってきました。赤ペンを 見てみよう。', 'info'); }
        else if (back) toast(`「${d.title || 'だいめい なし'}」が {先生|せんせい}から {返|かえ}ってきました`, 'info', { label: '見る', run: () => { const x = now.current.list.find(y => y.id === d.id); if (x) openWork(x); } });
        else if (heard > 0) toast(`「${d.title || 'だいめい なし'}」に、{感想|かんそう}が とどきました`, 'info', { label: '見る', run: () => { setOpen(null); lib.open('mine', d.id); } });
        else if (active && more && panel !== 'marks') toast('{先生|せんせい}が 赤ペンを {入|い}れました', 'info', { label: '見る', run: () => setPanel('marks') });
    };
    const { host, guest } = useGuest(clientId, {
        greet: () => {
            commit();
            // ごみ箱からも消した作品は、消した時刻を伝える（そのあとで先生がさわったものだけが、もどってくる）
            const info = shelf.gone(), teacherInfo = { ...info };
            for (const x of now.current.list) { teacherInfo[x.id] = teacherTime(x); info[x.id] = Math.max(x.updatedTimestamp || 0, teacherInfo[x.id]); }      // info … 前の版の先生の端末が、もう届いた返却かどうかを見るもの
            return [{ type: 'sync_request', clientId, draftsInfo: info, teacherInfo, works: holding(now.current.list, clientId) }];       // works … べつの端末で出した作品でも、返したものが、この端末に届くように
        },
        onMessage: (m) => {
            if (mail.receive(m) || lib.receive(m)) return;
            if (m.type === 'return') takeReturn(m.data);
            else if (m.type === 'pics') toast('さし{絵|え}も、ぜんぶ とどきました！');
            else if (m.type === 'room') { setKlass(normalizeClassInfo(m)); if (m.hi) { if (waiting.current) waiting.current.again(); else if (now.current.saved) sendLive(); else commit(); } }      // 打っている最中なら、しまってから送る（前に書いた時刻のまま送ると、先生の端末では、同じ時刻の、ちがう文になる）
            else if (!waiting.current || waiting.current.id !== m.id) return;
            else if (m.type === 'part') waiting.current.more(Math.max(0, Number(m.left) || 0));       // 文は とどいた。絵を、じゅんばんに とりに来ている
            else if (m.type === 'ack' || m.type === 'full') waiting.current.done(m.type === 'ack' ? '' : 'full', Number(m.lost) || 0);
        },
        onHost: (h, before) => {
            if (h.state === 'on') {
                mail.again(); lib.resume();
                for (const [id, small] of PICS.lost) mail.need([id], small);
                if (forSubmit) { setForSubmit(false); setOpen(null); sendWork(); } else if (before.state === 'calling') { setOpen(null); toast('{先生|せんせい}と つながりました！'); }
            } else if (h.state === 'again' && before.state === 'on') toast('つながりが {切|き}れました。つなぎ{直|なお}しています。そのまま {書|か}いていて だいじょうぶです。', 'info');
            else if (h.state === 'off') lib.forget();
            if (h.state === 'off' && h.why && open !== 'connect') toast(WHY[h.why] || WHY.lost, h.why === 'closed' || h.why === 'moved' ? 'info' : 'error');
        },
    });
    /** 提出したものを送って、先生の端末の返事を待つ → とどかなかったわけ（とどいたら空） */
    const deliver = async (d) => {
        const m = { type: 'submission', data: forTeacher(now.current.list, d, clientId) };
        // つないだばかりなら、先生の端末が返事をする版かどうか（room が届くか）を、少し待つ
        while (guest.v < 2 && guest.state === 'on' && Date.now() - guest.since < 1500) await new Promise(r => setTimeout(r, 50));
        if (!guest.send(m)) return 'silent';
        if (guest.v < 2) return '';                 // 前の版の先生の端末は、返事をしない
        return new Promise(done => {
            const again = setTimeout(() => guest.send(m), 4000);
            let end = setTimeout(() => finish('silent'), 10000);
            // とちゅうで切れて、つなぎ直した：もう一度送る（先生の端末は、いなくなった児童に返す返事を、もう持っていないことがある。同じ作品なので、2 つにはならない）
            const resend = () => { clearTimeout(end); end = setTimeout(() => finish('silent'), 20000); guest.send(m); };
            const finish = (why, lost = 0) => { clearTimeout(again); clearTimeout(end); waiting.current = null; setSendLeft(0); picLost.current = lost; done(why); };
            // 絵の順番を待っているあいだは、先生の端末が 3 秒ごとに「あと何まい」と言ってくる。それが 20 秒とだえたら、あきらめる
            const more = (left) => { clearTimeout(again); clearTimeout(end); end = setTimeout(() => finish('silent'), 20000); setSendLeft(left); };
            waiting.current = { id: d.id, done: finish, more, again: resend };
        });
    };
    const sendWork = async () => {
        commit();
        const d = { ...now.current.draft, status: 'submitted', ...stampTime(now.current.draft), clientId, paper: paperOf(paper), elsewhere: undefined };
        busy.current = d.id; setSending(true); setPanel(null);
        const why = await deliver(d);
        busy.current = ''; setSending(false);
        if (why === 'full') { toast('{先生|せんせい}の {端末|たんまつ}が いっぱいで、しまえませんでした。{先生|せんせい}に 知らせてください。', 'error'); return; }
        if (why) { guest.nudge(); toast('{先生|せんせい}から {返事|へんじ}が ありません。少し まってから、もう一度「{提出|ていしゅつ}する」を おしてください。', 'error'); return; }
        // 返事を待つあいだに赤ペンが届いていたら、それも残す。べつのタブで文が書きかわっていたら、そちらはまだ出していないので、「提出ずみ」にしない
        const active = now.current.draft.id === d.id, cur = (active ? now.current.draft : now.current.list.find(x => x.id === d.id)) || d;
        const same = sameWork(cur, d, OWN_KEYS);
        if (same) { const done = { ...cur, status: 'submitted', clientId, elsewhere: undefined, handed: handNo(d), paper: d.paper, updatedAt: d.updatedAt, updatedTimestamp: d.updatedTimestamp }; put({ list: upsert(now.current.list, done), ...(active ? { draft: done } : {}) }); store(); }
        remember(d.content, d.id);
        if (!same) toast('おくっている あいだに、べつの ところで {書|か}きかわりました。もう一度「{提出|ていしゅつ}する」を おしてください。', 'info');
        else if (picLost.current) toast(`作文は とどきました。さし{絵|え}が ${picLost.current}まい まだなので、もう少し このまま つないでおいてください。`, 'info');
        else toast('{先生|せんせい}に とどきました！');
    };
    const submit = async () => {
        if (picsComing()) return;
        commit();
        const d = now.current.draft;
        if (!d.name.trim()) { setPanel(null); setWho(true); setTab('write'); setTimeout(() => nameBox.current && nameBox.current.focus(), 50); toast('{名前|なまえ}を {書|か}いてから {提出|ていしゅつ}しよう', 'error'); return; }
        if (!d.content.trim()) { toast('作文が まだ {書|か}かれていません', 'error'); return; }
        const rest = marksOf(d).filter(m => m.status !== 'resolved' && m.kind === 'fix').length;
        if (!await ask({ title: '{提出|ていしゅつ}しますか？', text: `${rest ? `「なおした」を おしていない 赤ペンが ${rest}こ あります。\n` : ''}{先生|せんせい}が 見おわるまで、{直|なお}せなくなります。\n（「{取|と}り{消|け}す」を おせば、また {直|なお}せます）`, yes: '{提出|ていしゅつ}する', no: 'まだ' })) return;
        if (guest.state === 'on') sendWork(); else { setForSubmit(true); setOpen('connect'); }
    };
    const takeBack = async () => {
        if (!await ask({ title: '{提出|ていしゅつ}を {取|と}り{消|け}しますか？', text: 'また {書|か}き{直|なお}せるように なります。{直|なお}したら、もう一度 {提出|ていしゅつ}しましょう。', yes: '{取|と}り{消|け}す', no: 'そのまま' })) return;
        const d = now.current.draft;
        if (d.status !== 'submitted') return;
        put({ draft: { ...d, status: d.returnedAt ? 'rework' : 'draft' }, saved: false }); commit();
        toast('{直|なお}せるように なりました');
    };

    /* ---- 赤ペン・見なおし ---- */
    const shown = useDeferredValue(draft), shownCaret = useDeferredValue(caret);
    const marks = useMarks(shown);
    const cards = useMemo(() => marks.filter(m => m.status !== 'resolved'), [marks]), todo = cards.filter(m => m.kind !== 'good').length;     // todo … まだ「なおした」にしていない数（「よいところ」は、読むだけなので数えない）
    const checking = panel === 'check' && rules.state === 'ready';
    const hints = useMemo(() => (checking && shown.content.trim() ? selfCheck({ klass: shown.class, content: shown.content }, rules.rules, rules.words) : [])
        .filter(h => !skipped.includes(h.comment + shown.content.slice(h.start, h.end))).map((h, i) => ({ ...h, no: i + 1 })), [checking, shown.content, shown.class, skipped]);
    const band = rules.state === 'ready' ? rules.rules.bandOf(rules.rules.gradeOf(draft.class)) : '中';
    useEffect(() => {
        if (panel !== 'check' || rules.state === 'ready') return;
        setRules({ state: 'load' });
        loadChecker().then(r => setRules({ state: 'ready', ...r }), () => setRules({ state: 'fail' }));
    }, [panel]); // eslint-disable-line
    const deck = useMemo(() => (isReturned(shown) && (shown.note || shown.stamp) ? [{ id: 'note', kind: 'note', text: shown.note, stamp: shown.stamp }, ...cards] : cards), [cards, shown.note, shown.stamp, shown.status]);
    const seen = panel === 'check' ? hints : deck, card = panel === 'check' || panel === 'marks' ? seen[Math.min(at, seen.length - 1)] : null;
    const lit = card && card.kind !== 'note' ? card : null;       // 原稿用紙の上で、色をつけて見せるもの
    const fixMark = (m) => {
        const { id } = now.current.draft, mark = (done) => { const d = now.current.draft, pc = parseCorrectionData(d.correction, d.content); edit({ correction: JSON.stringify({ baseText: pc.baseText, items: pc.items.map(x => (x.id === m.id ? { ...x, status: done ? 'resolved' : 'active' } : x)) }) }); };
        mark(true);
        toast(todo > 1 ? '「なおした」に しました' : 'ぜんぶ 見ました！ もう一度 {提出|ていしゅつ}しましょう。', 'success', { label: 'もどす', run: () => revert(id, () => mark(false)) });
    };
    const goMark = (m) => { setTab('write'); moveCaret(m.start, m.end, true); };
    const twice = useTwice();
    const choose = (p) => { const again = twice(); if (again && panel === p) return; const next = panel === p ? null : p; setPanel(next); setAt(0); setPicOn(null); if (next === 'book') { setLook('book'); setTab('book'); } else { if (next && tab === 'book') setTab('write'); if (['marks', 'check', 'read'].includes(next)) setLook('paper'); } };

    /* ---- 本づくり ---- */
    const book = useMemo(() => makeBook(shown), [shown.content, shown.pics, shown.book]);
    /** さし絵を、本に入れる。はじめの 1 まいは表紙に。つぎからは、いま見ているページ（もう絵があれば、まだ絵の無い、はじめのページ） */
    const addPics = async (files) => {
        const id = now.current.draft.id, free = PIC_MAX - (now.current.draft.pics || NONE).length;
        let bad = 0, late = 0, full = false, first = null;
        setPicBusy(true);
        for (const f of files.slice(0, free)) {
            let r;
            try { r = await shrinkPic(f); } catch (e) { bad++; continue; }
            if (!await PICS.add(r)) { full = true; break; }
            // 絵を小さくしているあいだに、べつの作品を開いていても、えらんだときの作品に入れる
            const one = { id: uuid(), pic: r.id, page: 1, size: 'm', shape: 'rectangle', words: '', w: r.w, h: r.h };
            const added = alter(id, d => {
                const pics = d.pics || NONE, b = makeBook(d), text = b.pages.filter(p => p.kind === 'text'), here = now.current.draft.id === id && b.pages[bookAt];
                const page = !pics.some(p => p.page === 1) ? 1 : here && here.kind === 'text' && !here.pics.length ? here.no : (text.find(p => !p.pics.length) || { no: text.length + 2 }).no;
                return pics.length < PIC_MAX ? { pics: [...pics, { ...one, page }] } : null;
            });
            if (added) first = first || one.id; else late++;
        }
        setPicBusy(false);
        if (first && now.current.draft.id === id) setPicOn(first);
        if (!/firefox/i.test(navigator.userAgent) && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});      // 端末の空きが減っても、ブラウザが絵を片づけないように、たのんでおく（Firefox は、たずねる窓が出るので、たのまない）
        if (full) toast('この{端末|たんまつ}が いっぱいで、{絵|え}を しまえませんでした。いらない {作品|さくひん}を へらしてください。', 'error');
        else if (late) toast(`さし{絵|え}が ${late}まい {入|はい}りませんでした。もう一度 えらんでください。`, 'error');
        else if (bad) toast(`${bad}まいは、{開|ひら}けない {絵|え}でした。べつの {絵|え}で ためしてください。`, 'error');
        else if (files.length > free) toast(`さし{絵|え}は、1つの {作品|さくひん}に ${PIC_MAX}まいまでです`, 'info');
    };
    /** さし絵を変える。make … いまの さし絵 → 新しい さし絵 */
    const setPics = (make) => {
        const { id, pics = NONE } = now.current.draft, next = make(pics), gone = pics.find(p => !next.some(x => x.id === p.id)), place = pics.indexOf(gone);
        edit({ pics: next.length ? next : undefined });
        // もどすのは、けした 1 まいだけ（そのあとで入れた絵や、打った せつめいは、そのまま）
        if (gone) toast('さし{絵|え}を けしました', 'success', { label: 'もどす', run: () => revert(id, d => {
            const rest = (d.pics || NONE).filter(p => p.id !== gone.id);
            if (rest.length >= PIC_MAX) toast(`さし{絵|え}は、1つの {作品|さくひん}に ${PIC_MAX}まいまでです`, 'info'); else edit({ pics: [...rest.slice(0, place), gone, ...rest.slice(place)] });
        }) });
    };
    // えらんだ絵のページを、本のほうでも開く
    const picPage = picOn ? book.placed[picOn] : 0;
    useEffect(() => { if (picPage) setBookAt(picPage - 1); }, [picPage]);
    const bookPrint = () => { commit(); print({ drafts: [now.current.draft], settings: paper, opt: { book: true } }); };

    /* ---- 端末のできごと ---- */
    const latest = useRef({}); latest.current = { commit, step };
    useEffect(() => {
        if (!now.current.saved) latest.current.commit();
        const flush = () => latest.current.commit(), away = () => { if (document.visibilityState === 'hidden') latest.current.commit(); };
        window.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', away);
        return () => { window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', away); };
    }, []); // eslint-disable-line
    useEffect(() => { if (hidden) commit(); }, [hidden]); // eslint-disable-line
    useEffect(() => { if (linkCode) setOpen('connect'); }, [linkCode]);
    // onBook … いま、本の形で見ている   making … 本づくりのあいだ。書くところをたたんで、道具と本だけにする（書いている文は、消えずにそのまま）
    const onBook = wide ? look === 'book' : tab === 'book', making = panel === 'book';
    printTarget.current.student = () => ({ drafts: [{ ...now.current.draft, paper: paperOf(paper) }], settings: paper, opt: { book: onBook } });      // いま画面に出ている形で

    const keys = (e) => {
        if (e.nativeEvent.isComposing || !(e.ctrlKey || e.metaKey) || e.altKey) return;
        const k = e.key.toLowerCase();
        if (k === 'z' || k === 'y') { e.preventDefault(); if (k === 'y' || e.shiftKey) step('fwd', 'back'); else step('back', 'fwd'); }
    };
    useEffect(() => {
        if (hidden) return undefined;
        const on = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); latest.current.commit(); toast('ほぞんしました（{書|か}いたものは、いつも じどうで ほぞんされます）'); } };
        window.addEventListener('keydown', on);
        return () => window.removeEventListener('keydown', on);
    }, [hidden]); // eslint-disable-line

    const count = useMemo(() => countChars(shown.content), [shown.content]);
    const size = useMemo(() => sheetsOf(parseGenkoPaper(shown.title, shown.class, shown.name, shown.content, paper).used, linesPerPageOf(paper.charsPerLine)), [shown.title, shown.class, shown.name, shown.content, paper]);
    const paperPane = useMemo(() => (
        <PaperPane draft={shown} settings={paper} marks={panel === 'check' ? hints : cards} on={lit ? lit.id : null} pick={spot} look={lit ? lit.start : spot ? spot[0] : null}
            caret={isLocked(shown) ? null : shownCaret} label={`原稿用紙。題名「${shown.title}」`}
            onMark={m => { const p = panel === 'check' ? 'check' : 'marks'; setPanel(p); setAt(seen.findIndex(x => x.id === m.id)); }}
            onTap={p => { if (p === 'title') { if (titleBox.current) titleBox.current.focus(); else { setPanel(null); setTab('write'); setTimeout(() => titleBox.current && titleBox.current.focus(), 50); } return; } setTapped(p); moveCaret(p, p, wide && panel !== 'read'); }}
            tools={<><Btn icon="bi-printer" label="印刷する" onClick={() => print(printTarget.current.student())} className="shadow-md" />{wide && <Btn tone="shelf" icon="bi-book" onClick={() => setLook('book')} className="shadow-md">{furi('{本|ほん}で 見る')}</Btn>}</>}
            className={wide ? 'flex-1 rounded-2xl border border-slate-300' : 'flex-1'} />
    ), [shown, paper, seen, lit, spot, shownCaret, panel, wide]); // eslint-disable-line
    const bookPane = onBook && (
        <section aria-label="本の形で見るところ" className={`flex-1 min-w-0 min-h-0 flex flex-col bg-emerald-50 ${wide ? 'rounded-2xl border border-slate-300 overflow-hidden' : ''}`}>
            <BookStage kid d={shown} at={bookAt} onAt={i => { setBookAt(i); setPicOn(null); }} on={picOn} onPic={locked ? undefined : p => { setPicOn(p.id); setPanel('book'); }} className="flex-1">
                {(roomy || !making) && <Btn icon="bi-arrows-fullscreen" label="大きく読む" onClick={() => { commit(); lib.open('mine', draft.id); }} />}
                {roomy && <Btn icon="bi-printer" label="本の形で印刷する" onClick={bookPrint} />}
                {wide && !making && <Btn tone="soft" icon="bi-grid-3x3" label="原稿用紙で見る" onClick={() => setLook('paper')} />}
            </BookStage>
        </section>
    );
    if (hidden) return null;

    // いま開いて読んでいる本：クラスの本だな（class）・学級文庫（lib）・自分の作品（mine）
    const reading = (() => {
        const r = lib.reading;
        if (!r) return null;
        if (r.from === 'mine') { const d = draft.id === r.id ? draft : list.find(x => x.id === r.id); return d ? { ...r, d, title: d.title } : null; }
        if (r.from === 'lib') { const x = (lib.libs || NONE).find(y => y.id === r.lib), d = x && x.books.find(b => b.id === r.id); return d ? { ...r, d, title: d.title } : null; }
        const card = lib.room && lib.room.list.find(c => c.id === r.id), d = lib.books[r.id];
        return { ...r, d, title: (d || card || {}).title, lost: d === null, talk: card && !card.mine ? { say: lib.room.say, onSay: text => lib.say(r.id, text), waiting: lib.waiting.filter(v => v.book === r.id) } : {} };
    })();
    // せまい画面では、上のボタンの文字を短くする（bell … 返ってきた作品のベルも出ている）
    const [linkTone, linkIcon, linkText, linkShort] = LINK_LOOK[host.state], bell = list.some(d => isReturned(d) && !d.deletedAt);
    const linkWord = !slim ? linkText : host.state !== 'off' ? (tiny ? null : linkShort) : tiny || bell ? linkShort : linkText;
    const more = [
        { icon: 'bi-printer', text: '{原稿用紙|げんこうようし}で {印刷|いんさつ}する', run: () => print({ ...printTarget.current.student(), opt: {} }) },
        { icon: 'bi-book', text: '{本|ほん}の{形|かたち}で {印刷|いんさつ}する', run: bookPrint },
        { icon: 'bi-download', text: 'ファイルに する', run: () => { commit(); exportWork(now.current.draft); } },
        { icon: 'bi-copy', text: '文を コピーする', off: !draft.content, run: async () => toast(await copyText(`${draft.title}\n${draft.content}`) ? '文を コピーしました' : 'コピーできませんでした') },
        { icon: 'bi-files', text: 'コピーして {新|あたら}しく {書|か}く', off: !hasWriting(draft), run: () => { commit(); copy(now.current.draft); } },
        !locked && { icon: 'bi-clock-history', text: '{前|まえ}の文に もどす', run: () => { commit(); setOpen('history'); } },
        { icon: 'bi-trash3', text: 'ごみ{箱|ばこ}に 入れる', tone: 'danger', off: !hasWriting(draft), run: () => { commit(); trash(now.current.draft); } },
    ];
    // small … 道具を開いているあいだ、せまい画面では、題名の行をたたむ   fold … 学年・組と名前を、ボタン 1 つにまとめる
    const writing = (wide || tab === 'write') && !making, small = !!panel && (!wide || short), fold = !wide || flat;
    const tools = {
        marks: () => <Panel beside={flat} bare={small && !flat && deck.length > 0} label="{先生|せんせい}から" onClose={() => setPanel(null)}>
            <div className="space-y-2">
                {draft.elsewhere && <Elsewhere d={draft} onOpen={sending || draft.status === 'submitted' ? null : () => { commit(); setOpen('history'); }} />}
                {deck.length > 0 && <MarkCard marks={deck} at={at} onAt={setAt} text={shown.content} onDone={fixMark} onGo={goMark} locked={locked} />}
                {!todo && (!cards.length || marks.length > cards.length) && <p className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-300 font-bold text-emerald-900 leading-loose">{furi(marks.length ? '赤ペンは ぜんぶ 見ました！' : '赤ペンは ありません')}</p>}
            </div>
        </Panel>,
        plan: () => <Panel beside={flat} label="{組|く}み{立|た}てメモ" onClose={() => setPanel(null)}><PlanPanel memo={draft.memo || { a: '', b: '', c: '' }} onChange={memo => edit({ memo })} onInsert={insert} locked={locked} /></Panel>,
        words: () => <Panel beside={flat} label="ことばを さがす" onClose={() => setPanel(null)}><WordPanel onInsert={insert} locked={locked} /></Panel>,
        check: () => <Panel beside={flat} label="{自分|じぶん}で 見なおす" onClose={() => setPanel(null)}><CheckPanel draft={shown} checks={draft.checks} hints={hints} state={rules.state} at={at} onAt={setAt} onGo={goMark} band={band} locked={locked}
            onSkip={m => setSkipped(x => [...x, m.comment + shown.content.slice(m.start, m.end)])} onCheck={(id, on) => edit({ checks: on ? [...draft.checks, id] : draft.checks.filter(x => x !== id) })} /></Panel>,
        book: () => <Panel fill={wide} half={!wide} label="{本|ほん}づくり" onClose={() => { setPanel(null); setPicOn(null); }}><BookPanel draft={draft} book={book} on={picOn} onPick={setPicOn} onFiles={addPics} onPics={setPics} onBook={b => edit({ book: normalizeBook(b) || undefined })} busy={picBusy} lasting={lasting} locked={locked} /></Panel>,
        read: () => <Panel beside={flat} label="{読|よ}みかえす" onClose={() => setPanel(null)}><ReadPanel content={shown.content} tapped={tapped} rate={settings.voiceRate} onRate={voiceRate => setSettings({ ...settings, voiceRate })} onSpot={setSpot} /></Panel>,
    };
    const tool = panel && <React.Fragment key={panel}>{tools[panel]()}</React.Fragment>;
    return (
        <div className="flex-1 min-h-0 flex flex-col">
            <header className="shrink-0 flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 h-14 bg-white border-b-[3px] border-orange-700 kb-hide">
                <h1 className="flex items-center gap-2 min-w-0 font-bold text-orange-800 mr-auto">
                    <span className={`shrink-0 w-9 h-9 rounded-xl bg-orange-700 text-white text-xl flex items-center justify-center ${slim && bell ? 'hidden' : ''}`}><i className="bi bi-book-half" aria-hidden="true"></i></span>
                    <span className="truncate text-lg max-sm:sr-only">オンライン出版社</span>{TRIAL && <span className="shrink-0 px-2 py-0.5 rounded-full bg-orange-100 text-orange-900 text-xs max-lg:hidden">ためし版</span>}
                </h1>
                <Btn tone="shelf" icon="bi-collection-fill" onClick={() => openLibrary(null)} className={`whitespace-nowrap ${tiny ? 'text-sm !px-2' : ''}`}>{furi('{本|ほん}だな')}</Btn>
                <Btn tone={linkTone === 'on' ? 'plain' : linkTone} icon={linkIcon} label={plainText(linkText)} onClick={() => setOpen('connect')} className={`whitespace-nowrap ${tiny ? 'text-sm !px-2' : ''} ${linkTone === 'on' ? '!bg-emerald-50 !border-emerald-600 !text-emerald-900' : ''}`}>{linkWord && furi(linkWord)}</Btn>
                {bell && (
                    <Btn tone="ghost" label={news.length ? `先生から返ってきた作品が ${news.length}こ あります` : '先生から返ってきた作品'} icon="bi-bell-fill" onClick={() => (news.length === 1 ? openWork(news[0]) : setOpen('works'))} className="relative text-xl !text-amber-700 !px-0">
                        {news.length ? <b className="absolute top-0 right-0 min-w-[20px] h-5 px-1 rounded-full bg-rose-700 text-white text-xs flex items-center justify-center">{news.length}</b> : null}
                    </Btn>
                )}
                {roomy ? <>
                    <Btn tone="ghost" icon="bi-gear" onClick={() => setOpen('settings')}>{furi('{設定|せってい}')}</Btn>
                    <Btn tone="plain" icon="bi-person-gear" onClick={goTeacher}>{furi('{先生用|せんせいよう}')}</Btn>
                </> : <Menu label="メニュー" icon="bi-list" tone="ghost" className="text-2xl !px-0" items={[
                    { icon: 'bi-gear', text: '{設定|せってい}', run: () => setOpen('settings') },
                    { icon: 'bi-person-gear', text: '{先生用|せんせいよう}の {画面|がめん}', run: goTeacher },
                ]} />}
            </header>
            {s.full && <FullBar text="この{端末|たんまつ}に しまえていません。とじると {消|き}えます。ファイルに しておきましょう。">
                <Btn tone="main" icon="bi-download" onClick={() => { commit(); exportWork(now.current.draft); }}>ファイルに する</Btn>
                <Btn icon="bi-folder2-open" onClick={() => { commit(); setOpen('works'); }} className="max-sm:!hidden">{furi('{作品|さくひん}を へらす')}</Btn>
            </FullBar>}
            {klass.theme && <p className="shrink-0 px-3 sm:px-4 py-1.5 bg-amber-100 border-b border-amber-300 text-amber-950 font-bold leading-relaxed whitespace-pre-line max-h-24 overflow-auto kb-hide"><i className="bi bi-megaphone-fill mr-2" aria-hidden="true"></i>{klass.theme}</p>}
            {!wide && <Tabs label="書くところ・原稿用紙・本" value={tab} onChange={v => { setTab(v); if (making) setPanel(null); }} items={[['write', <><i className="bi bi-pencil" aria-hidden="true"></i><span>{furi('{書|か}く')}</span></>], ['paper', <><i className="bi bi-grid-3x3" aria-hidden="true"></i><span>{furi('{原稿用紙|げんこうようし}')}</span></>], ['book', <><i className="bi bi-book" aria-hidden="true"></i><span>{furi('{本|ほん}')}</span></>]]} className="shrink-0 m-1.5 mb-1 whitespace-nowrap [&>button]:!px-1 kb-hide" />}

            <main className={`flex-1 min-h-0 flex ${flat ? 'gap-2 p-1.5' : wide ? 'gap-3 p-3' : ''}`}>
                <section aria-label="作文を書くところ" className={`flex flex-col min-h-0 min-w-0 bg-white ${wide ? `${flat ? 'w-1/2' : 'w-[44%] min-w-[350px]'} max-w-[600px] rounded-2xl border border-slate-300 ${flat ? 'overflow-y-auto' : 'overflow-hidden'}` : 'flex-1'}`}>
                    {draft.status !== 'draft' && !small && (
                        <p className={`shrink-0 flex items-center gap-2 px-3 py-1.5 text-sm font-bold leading-loose kb-hide ${draft.status === 'submitted' ? 'bg-orange-50 text-orange-900' : draft.status === 'completed' ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-950'}`}>
                            <StatusChip draft={draft} />
                            <span className="min-w-0">{furi(draft.status === 'submitted' ? '{先生|せんせい}が 見るのを まっています' : draft.status === 'completed' ? 'よく がんばりました！' : doneApart(draft) ? 'この{作品|さくひん}は、まだ {出|だ}していません' : '赤ペンを 見て、{直|なお}そう')}</span>
                        </p>
                    )}
                    {writing && !small && (
                        <div className="shrink-0 px-3 pt-2 flex flex-wrap gap-2 kb-hide">
                            <div className={`flex-[1_1_200px] min-w-0 flex gap-2 ${flat && who ? 'hidden' : ''}`}>
                                <input ref={titleBox} type="text" readOnly={locked} maxLength={200} value={draft.title} onChange={e => edit({ title: e.target.value })} aria-label="題名" placeholder="だいめい" autoComplete="off" className="field font-bold text-lg flex-1 min-w-0" />
                                {fold && !who && <Btn icon="bi-person-fill" onClick={() => setWho(true)} className={`max-w-[42%] text-sm ${draft.name ? '' : '!border-rose-400 !text-rose-800'}`}><span className="block truncate">{draft.name || furi('{名前|なまえ}')}</span></Btn>}
                            </div>
                            {(!fold || who) && (
                                <div className="flex-[1_1_230px] flex gap-2">
                                    <input type="text" readOnly={locked} maxLength={60} value={draft.class} onChange={e => edit({ class: e.target.value })} aria-label="学年・組" placeholder="3年1組" autoComplete="off" className="field !w-[40%]" />
                                    <input ref={nameBox} type="text" readOnly={locked} maxLength={60} value={draft.name} onChange={e => edit({ name: e.target.value })} aria-label="名前" placeholder="なまえ" autoComplete="off" className="field flex-1 min-w-0" />
                                    {fold && <Btn onClick={() => setWho(false)}>OK</Btn>}
                                </div>
                            )}
                        </div>
                    )}
                    <div role="group" aria-label="書くときの道具" className={`shrink-0 flex gap-[3px] px-2 py-1.5 border-b border-slate-200 ${small || flat ? 'kb-hide' : ''} ${!roomy && (making || (s.full && short)) ? 'hidden' : ''}`}>
                        {(marks.length > 0 || draft.note || draft.stamp || draft.elsewhere) && <Tool icon="bi-chat-left-text-fill" text="{先生|せんせい}から" badge={draft.status === 'completed' ? 0 : todo} on={panel === 'marks'} onClick={() => choose('marks')} />}
                        <Tool icon="bi-list-ol" text="{組|く}み{立|た}て" on={panel === 'plan'} onClick={() => choose('plan')} />
                        <Tool icon="bi-chat-quote" text="ことば" on={panel === 'words'} onClick={() => choose('words')} />
                        <Tool icon="bi-search-heart" text="見なおす" on={panel === 'check'} onClick={() => choose('check')} />
                        <Tool icon="bi-volume-up" text="{読|よ}む" on={panel === 'read'} onClick={() => choose('read')} />
                        <Tool icon="bi-palette" text="{本|ほん}づくり" on={panel === 'book'} onClick={() => choose('book')} />
                    </div>
                    {(making ? wide : !flat) && tool}
                    <div className={`write-area flex-1 shrink-0 min-h-0 flex ${flat ? 'basis-[82px] p-1.5 pb-0' : 'basis-[96px] p-3 pb-0'} ${writing ? '' : 'hidden'}`}>
                        <textarea ref={area} readOnly={locked} value={draft.content} aria-label="作文の本文" placeholder={wide ? 'ここに 書きましょう。右の 原稿用紙に、たて書きで 出ます。' : 'ここに 書きましょう。「原稿用紙」を おすと、たて書きで 見られます。'}
                            onChange={e => { sel.current = [e.target.selectionStart, e.target.selectionEnd]; setCaret(e.target.selectionStart); write(e.target.value); }}
                            onSelect={e => { sel.current = [e.target.selectionStart, e.target.selectionEnd]; setCaret(e.target.selectionStart); }} onKeyDown={keys}
                            className={`lined-textarea flex-1 min-w-0 size-${settings.textSize}`} />
                    </div>
                    {!wide && !writing && (tab === 'book' ? bookPane : paperPane)}
                    {making && !wide && tool}
                    {goal > 0 && !making && <div className="shrink-0 mx-3 mt-2 h-2 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true"><div className={`h-full ${count >= goal ? 'bg-emerald-600' : 'bg-orange-600'}`} style={{ width: `${Math.min(100, (count / goal) * 100)}%` }}></div></div>}
                    <div className={`shrink-0 flex items-center gap-1 pl-3 pr-2 min-h-[48px] ${making ? 'hidden' : ''}`}>
                        <p className="flex-1 min-w-0 text-sm text-slate-700 leading-snug">
                            <b className="text-lg text-slate-900">{count}</b>字
                            {goal > 0 ? <b className={count >= goal ? 'ml-2 text-emerald-800' : 'ml-2 text-orange-900'}>{count >= goal ? `めあての ${goal}字を こえました！` : `めあてまで あと ${goal - count}字`}</b>
                                : <span className="ml-2">{size.sheets > 0 && `${size.sheets}まいと `}{size.rows}行</span>}
                        </p>
                        {!small && <span className={`text-xs whitespace-nowrap ${s.full ? 'font-bold text-rose-800' : 'text-slate-600'}`} role="status">{s.full ? 'ほぞんできていません' : s.saved ? <><i className="bi bi-check-lg" aria-hidden="true"></i> ほぞんずみ</> : 'ほぞんしています'}</span>}
                        <Btn tone="ghost" icon="bi-arrow-counterclockwise" label="もどす" disabled={locked || !past.current.back.length} onClick={() => step('back', 'fwd')} className="!px-0 text-lg" />
                        <Btn tone="ghost" icon="bi-arrow-clockwise" label="やり直す" disabled={locked || !past.current.fwd.length} onClick={() => step('fwd', 'back')} className="!px-0 text-lg" />
                    </div>
                    <div className={`shrink-0 flex gap-2 p-2 border-t border-slate-200 bg-slate-50 kb-hide ${making && !roomy ? 'hidden' : ''}`}>
                        <Btn icon="bi-folder2-open" onClick={() => { commit(); setOpen('works'); }}>{furi('{作品|さくひん}')}</Btn>
                        <Menu label="ほかの操作" items={more} />
                        {draft.status === 'completed' ? <Btn tone="good" icon="bi-files" onClick={() => copy(draft)} className="flex-1">{furi('コピーして {新|あたら}しく {書|か}く')}</Btn>
                            : draft.status === 'submitted' ? <Btn tone="soft" icon="bi-arrow-return-left" onClick={takeBack} className="flex-1">{furi('{提出|ていしゅつ}を {取|と}り{消|け}す')}</Btn>
                            : <Btn tone="main" icon="bi-send" onClick={submit} disabled={sending} className="flex-1 text-lg">{sending ? (sendLeft ? furi(`{絵|え}を おくっています（あと ${sendLeft}まい）`) : 'おくっています…') : furi(draft.returnedAt ? 'もう一度 {提出|ていしゅつ}する' : '{提出|ていしゅつ}する')}</Btn>}
                    </div>
                </section>
                {flat && tool && !making ? tool : wide && (onBook ? bookPane : paperPane)}
            </main>

            <ConnectModal isOpen={open === 'connect'} onClose={() => { setOpen(null); setForSubmit(false); onLinkUsed(); }} host={host} guest={guest} firstCode={linkCode} forSubmit={forSubmit}
                onExport={() => { commit(); exportWork({ ...now.current.draft, status: 'submitted', clientId }); }} />
            <WorksModal isOpen={open === 'works'} onClose={() => setOpen(null)} list={list} currentId={draft.id} isNew={isNew} onOpen={openWork} onRead={d => { setOpen(null); lib.open('mine', d.id); }} onNew={startNew} onCopy={copy} onExport={exportWork} onTrash={trash}
                onRestore={d => setList(d.id, { deletedAt: undefined })} onEmpty={emptyTrash} onFiles={takeFiles} />
            <HistoryModal isOpen={open === 'history'} onClose={() => setOpen(null)} locked={locked} items={open === 'history' ? oldOnes(draft, locked) : NONE}
                onPick={x => { setOpen(null); revert(draft.id, d => pickOld(d, x), x.seen); }} />
            <StudentSettings isOpen={open === 'settings'} onClose={() => setOpen(null)} settings={settings} onChange={v => setSettings({ ...settings, ...v })} byTeacher={!!klass.paper} install={install} />
            <InstallHelp install={install} />
            {open === 'library' && <LibraryWindow key={libFirst || 'any'} lib={lib} first={libFirst} linked={host.state === 'on' || host.state === 'again'} onConnect={() => setOpen('connect')} onClose={() => setOpen(null)} onFiles={takeFiles} />}
            {reading && <BookReader key={`${reading.from}${reading.id}`} kid d={reading.d} title={reading.title} lost={reading.lost} onClose={lib.close} voices={reading.d ? reading.d.voices : undefined} {...reading.talk} />}
        </div>
    );
};
