/* library.jsx — みんなの本だなの画面（児童が読む画面と、先生が出し入れする画面）。何を見せてよいかの決まりは library.js */

/** 本だなが空のときなどの、ひとこと */
const ShelfNote = ({ icon, text, kid, children }) => (
    <div className="m-auto max-w-md p-6 text-center">
        <i className={`bi ${icon} text-5xl text-emerald-700`} aria-hidden="true"></i>
        <p className="mt-3 text-lg font-bold text-slate-800 leading-loose">{(kid ? furi : plainText)(text)}</p>
        {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
);
const SHELF_SORTS = [['few', '{感想|かんそう}が {少|すく}ない'], ['new', 'あたらしい'], ['name', '{名前|なまえ}']];
/** ならべる順。ならべたあとで感想がふえても、その場では動かさない（さがしている本が、目の前で動かないように） */
const useOrder = (cards, sort, turn) => {
    const ids = cards.map(c => c.id).join();
    const order = useMemo(() => {
        const at = new Map(cards.map((c, i) => [c.id, i]));
        const by = { few: (a, b) => a.voices - b.voices || at.get(a.id) - at.get(b.id), new: (a, b) => at.get(b.id) - at.get(a.id), name: (a, b) => a.name.localeCompare(b.name, 'ja', { numeric: true }) || at.get(a.id) - at.get(b.id) }[sort];
        return [...cards].sort(by).map(c => c.id);
    }, [ids, sort, turn]); // eslint-disable-line
    const map = new Map(cards.map(c => [c.id, c]));
    return order.map(id => map.get(id)).filter(Boolean);
};
const BookGrid = ({ cards, sort = 'new', turn, seen, kid, onOpen, tools }) => (
    <ul className="shelf-grid">
        {useOrder(cards, sort, turn).map(c => (
            <BookCard key={c.id} card={c} onOpen={() => onOpen(c)} marks={<>
                {c.mine && <span className="px-2 py-0.5 rounded-full bg-orange-700 text-white">{kid ? furi('{自分|じぶん}の本') : '自分の本'}</span>}
                {seen && seen.has(c.id) && <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white"><i className="bi bi-check-lg" aria-hidden="true"></i> {furi('{読|よ}んだ')}</span>}
            </>}>{tools && tools(c)}</BookCard>
        ))}
    </ul>
);

/* ==== 児童の側 ==== */
/** つないで読む本は、しまわない（友だちの作品を、この端末に残さない。このページを閉じるか、つながりを終えたら忘れる）。
 *  学級文庫のファイルは、先生が「持ち帰ってよい」と渡したものなので、しまって、ネットがなくても読める */
const useLibrary = ({ send, toast, who, looking, onLook }) => {
    const [room, setRoom] = useState(null), [books, setBooks] = useState({}), [reading, setReading] = useState(null), [waiting, setWaiting] = useState(NONE);
    const [libs, setLibs] = useState(null), [turn, setTurn] = useState(0);
    const [seen, setSeen] = useState(() => { const l = safeParse(tabGet(SEEN_KEY), []); return new Set(Array.isArray(l) ? l : []); });
    const answers = useRef(new Map()), last = useRef(null), now = useRef(null); now.current = { room, reading, looking };

    const readLibs = async () => { try { setLibs((await (await PICS.box).all('libs')).sort((a, b) => b.at - a.at)); } catch (e) { setLibs(NONE); } };
    const addLib = async (pack) => {
        const list = pack.books.map(tidyBook).filter(Boolean);
        if (!list.length) return 'none';
        try { await (await PICS.box).put('libs', { id: str(pack.head.id, 60) || uuid(), title: str(pack.head.title, 60) || '学級文庫', at: Date.now(), books: list }); } catch (e) { return 'full'; }
        await readLibs();
        return 'ok';
    };
    const dropLib = async (lib) => { await (await PICS.box).drop('libs', [lib.id]); await readLibs(); };

    const open = (from, id, lib) => {
        setReading({ from, id, lib });
        if (from !== 'class') return;
        send({ type: 'read', id });
        setSeen(s => { const n = new Set(s).add(id); tabSet(SEEN_KEY, JSON.stringify(Array.from(n))); return n; });
    };
    const close = () => { setReading(null); setTurn(n => n + 1); if (reading && reading.from === 'class') send({ type: 'read', id: '' }); };       // もう読んでいないと伝える（感想がふえても、数だけでよい）
    /** つなぎ直した：読んでいた本を、もう一度たのむ（先生の端末は、だれが何を読んでいるかを忘れている） */
    const resume = () => { const r = now.current.reading; if (r && r.from === 'class') send({ type: 'read', id: r.id }); for (const x of answers.current.values()) send(x.m); };
    const forget = () => { for (const x of Array.from(answers.current.values())) x.finish(''); setRoom(null); setBooks({}); setWaiting(NONE); if (now.current.reading && now.current.reading.from === 'class') setReading(null); };

    /** 線の上を来たもの → この係のものだったか */
    const receive = (m) => {
        if (m.type === 'books') {
            const list = (Array.isArray(m.list) ? m.list : []).slice(0, 500).map(tidyCard).filter(Boolean), rule = normalizeLibraryRule(m), was = now.current.room;
            setRoom({ open: m.open === true, say: rule.say, list });
            if (m.open === true) { if ((!was || !was.open) && !now.current.looking) toast('みんなの {本|ほん}だなが ひらきました', 'info', { label: '見る', run: onLook }); return true; }
            const r = now.current.reading;
            setBooks({});
            if (r && r.from === 'class') { setReading(null); toast('{先生|せんせい}が {本|ほん}だなを しめました', 'info'); }
            return true;
        }
        if (m.type === 'book') { const b = tidyBook(m.book); setBooks(x => ({ ...x, [str(m.id, 60)]: b })); return true; }
        if (m.type === 'voices') {
            const id = str(m.id, 60), list = Array.isArray(m.voices) ? normalizeVoices(m.voices).map(v => ({ ...v, ok: true })) : null, n = list ? list.length : Math.max(0, Math.round(Number(m.n)) || 0);
            setRoom(r => r && { ...r, list: r.list.map(c => (c.id === id ? { ...c, voices: n } : c)) });
            if (list) { setBooks(x => (x[id] ? { ...x, [id]: { ...x[id], voices: list } } : x)); const ids = new Set(list.map(v => v.id)); setWaiting(w => w.filter(v => !ids.has(v.id))); }
            return true;
        }
        if (m.type === 'said') {
            const x = answers.current.get(m.id);
            if (x) x.finish(m.how); else if (m.how !== 'wait') setWaiting(w => w.filter(v => v.id !== m.id));
            return true;
        }
        return false;
    };
    /** 感想を送る → 送れたか。切れているときは、つなぎ直すまで待つ（resume が、返事の来ていないものを送り直す） */
    const say = (book, text) => new Promise(done => {
        // 返事だけが届かなかったときに、もう一度おしても 2 つにならないように、同じ文なら、同じ番号で送る
        const old = last.current, m = old && old.book === book && old.text === text ? old : { type: 'say', id: uuid(), book, text, name: who() };
        last.current = m;
        const finish = (how) => {
            clearTimeout(again); clearTimeout(end); answers.current.delete(m.id);
            if (how) last.current = null;
            if (how === 'wait') setWaiting(w => [...w.filter(v => v.id !== m.id), { book, id: m.id, text, at: Date.now() }]);
            toast(how === 'wait' ? '{感想|かんそう}を {先生|せんせい}に おくりました' : how === 'shown' ? '{感想|かんそう}を みんなに 出しました' : how ? '{感想|かんそう}を おくれませんでした' : '{先生|せんせい}から {返事|へんじ}が ありません。もう一度 おしてください。', how === 'wait' || how === 'shown' ? 'success' : 'error');
            done(how === 'wait' || how === 'shown');
        };
        const again = setTimeout(() => send(m), 5000), end = setTimeout(() => finish(''), 20000);
        answers.current.set(m.id, { m, finish });
        send(m);
    });
    return { room, books, reading, waiting, libs, seen, turn, open, close, resume, forget, receive, say, addLib, dropLib, readLibs };
};

/** 児童の、本だなの窓 */
const LibraryWindow = ({ lib, linked, onConnect, onClose, onFiles, first }) => {
    const { room, libs, seen, turn } = lib, all = libs || NONE, [tab0, setTab] = useState(first), tab = tab0 || (linked || !all.length ? 'class' : 'libs'), [sort, setSort] = useState('few'), [pick, setPick] = useState(null), file = useRef(null);
    const root = useLayer(() => (pick && all.length > 1 && tab === 'libs' ? setPick(null) : onClose()));
    useEffect(() => { lib.readLibs(); }, []); // eslint-disable-line
    const now = all.length === 1 ? all[0] : all.find(x => x.id === pick);
    const drop = async (x) => { if (await ask({ title: 'この {文庫|ぶんこ}を けしますか？', text: `「${x.title}」を、この{端末|たんまつ}から けします。ファイルが あれば、また {入|い}れられます。`, yes: 'けす', no: 'やめる', tone: 'red' })) { setPick(null); lib.dropLib(x); } };
    return (
        <div ref={root} role="dialog" aria-modal="true" aria-label="みんなの本だな" tabIndex={-1} className="shelf-room fixed inset-0 z-[80] bg-emerald-50 flex flex-col no-print outline-none">
            <div className="shrink-0 flex items-center gap-2 px-2 sm:px-3 h-14 bg-white border-b-[3px] border-emerald-700">
                <h2 className="flex-1 min-w-0 flex items-center gap-2 font-bold text-lg text-emerald-900"><span className="shrink-0 w-9 h-9 rounded-xl bg-emerald-700 text-white text-xl flex items-center justify-center"><i className="bi bi-collection-fill" aria-hidden="true"></i></span><span className="truncate">{furi('みんなの{本|ほん}だな')}</span></h2>
                <Btn icon="bi-x-lg" onClick={onClose}>とじる</Btn>
            </div>
            <div className="shrink-0 px-2 sm:px-3 pt-2 flex flex-wrap items-center gap-2">
                <Tabs label="本だなの種類" tone="green" value={tab} onChange={setTab} items={[['class', <><i className="bi bi-people-fill" aria-hidden="true"></i><span>いまの クラス</span></>], ['libs', <><i className="bi bi-archive-fill" aria-hidden="true"></i><span>{furi('{学級文庫|がっきゅうぶんこ}')}</span></>]]} className="flex-[1_1_18rem] max-w-md" />
                {tab === 'class' && room && room.open && room.list.length > 1 && <label className="flex items-center gap-2 text-sm font-bold text-slate-800"><span>{furi('ならべ{方|かた}')}</span>
                    <select value={sort} onChange={e => setSort(e.target.value)} className="field !w-auto">{SHELF_SORTS.map(([v, t]) => <option key={v} value={v}>{plainText(t)}</option>)}</select></label>}
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 flex flex-col">
                {tab === 'class' ? (
                    !linked ? <ShelfNote kid icon="bi-link-45deg" text="{先生|せんせい}と つなぐと、クラスの {本|ほん}だなが 見られます。"><Btn tone="main" icon="bi-link-45deg" onClick={onConnect}>{furi('{先生|せんせい}と つなぐ')}</Btn></ShelfNote>
                        : !room || !room.open ? <ShelfNote kid icon="bi-door-closed" text="いまは、{本|ほん}だなが しまっています。{先生|せんせい}が ひらくと、ここに 友だちの{本|ほん}が ならびます。" />
                        : !room.list.length ? <ShelfNote kid icon="bi-book" text="まだ {本|ほん}が ありません。" />
                        : <BookGrid kid cards={room.list} sort={sort} turn={turn} seen={seen} onOpen={c => lib.open('class', c.id)} />
                ) : !all.length ? <ShelfNote kid icon="bi-archive" text="{先生|せんせい}から もらった{学級文庫|がっきゅうぶんこ}の ファイルを {入|い}れると、ネットが なくても {読|よ}めます。"><Btn tone="good" icon="bi-file-earmark-arrow-up" onClick={() => file.current.click()}>{furi('ファイルを {入|い}れる')}</Btn></ShelfNote>
                    : now ? <>
                        <div className="flex flex-wrap items-center gap-2 mb-4">
                            {all.length > 1 && <Btn icon="bi-chevron-left" onClick={() => setPick(null)}>もどる</Btn>}
                            <h3 className="flex-1 min-w-[8rem] font-bold text-lg text-slate-900">{now.title}<span className="ml-2 text-sm font-normal">{now.books.length}さつ</span></h3>
                            <Menu label="この文庫の ほかの操作" items={[{ icon: 'bi-file-earmark-arrow-up', text: 'べつの ファイルを {入|い}れる', run: () => file.current.click() }, { icon: 'bi-trash3', text: 'この{文庫|ぶんこ}を けす', tone: 'danger', run: () => drop(now) }]} />
                        </div>
                        <BookGrid kid cards={now.books.map(b => ({ ...b, voices: b.voices.length }))} onOpen={c => lib.open('lib', c.id, now.id)} />
                    </> : <ul className="space-y-2 w-full max-w-xl mx-auto">
                        {all.map(x => <li key={x.id}><button type="button" onClick={() => setPick(x.id)} className="w-full min-h-[56px] flex items-center gap-3 px-4 py-2 rounded-xl border border-emerald-600 bg-white text-left hover:bg-emerald-100"><i className="bi bi-archive-fill text-2xl text-emerald-700" aria-hidden="true"></i><span className="flex-1 min-w-0"><b className="block truncate text-lg text-slate-900">{x.title}</b><span className="text-sm text-slate-700">{x.books.length}さつ</span></span><i className="bi bi-chevron-right" aria-hidden="true"></i></button></li>)}
                        <li><Btn icon="bi-file-earmark-arrow-up" onClick={() => file.current.click()} className="w-full">{furi('ファイルを {入|い}れる')}</Btn></li>
                    </ul>}
            </div>
            <input ref={file} type="file" accept=".json,application/json" multiple hidden onChange={e => { const list = Array.from(e.target.files); e.target.value = ''; if (list.length) onFiles(list); }} />
        </div>
    );
};

/* ==== 先生の側 ==== */
const SAY_NAMES = { check: '先生がたしかめてから出す', now: 'すぐに出す', off: '受けつけない' };
/** 本だなの窓（先生）。works … 出している作品   ready … 出せるのに、まだ出していない作品   hold … 出しているが、書き直し中で見えない作品
 *  again … 出したあとで書き直されて、先生がまだ見ていない作品（児童には見えない）   waiting … たしかめを待っている感想 */
const ShelfDesk = ({ works, ready, hold, again, waiting, isOn, rule, count, onSwitch, onRule, onPut, onTake, onRead, onShow, onDrop, onPack, onPrint, onClose }) => {
    const root = useLayer(onClose), [names, setNames] = useState(rule.names), [talk, setTalk] = useState(true), [set, setSet] = useState(false);
    const Head = ({ children }) => <h3 className="font-bold text-slate-900 text-lg">{children}</h3>;
    return (
        <div ref={root} role="dialog" aria-modal="true" aria-label="みんなの本だな" tabIndex={-1} className="shelf-room fixed inset-0 z-[80] bg-emerald-50 flex flex-col no-print outline-none">
            <div className="shrink-0 flex items-center gap-2 px-2 sm:px-3 h-14 bg-white border-b-[3px] border-emerald-700">
                <h2 className="flex-1 min-w-0 flex items-center gap-2 font-bold text-lg text-emerald-900"><span className="shrink-0 w-9 h-9 rounded-xl bg-emerald-700 text-white text-xl flex items-center justify-center"><i className="bi bi-collection-fill" aria-hidden="true"></i></span><span className="truncate"><span className="max-[399px]:hidden">みんなの</span>本だな</span></h2>
                <Btn icon="bi-sliders" aria-expanded={set} onClick={() => setSet(v => !v)}>きまり</Btn>
                <Btn icon="bi-x-lg" label="本だなの画面を閉じる" onClick={onClose} />
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5"><div className="max-w-5xl mx-auto space-y-6">
                <section className={`p-4 rounded-2xl border-2 ${isOn ? 'bg-emerald-100 border-emerald-700' : 'bg-white border-slate-300'} flex flex-wrap items-center gap-3`}>
                    <p className="flex-[1_1_16rem] leading-relaxed text-slate-800" role="status"><b className="block text-lg text-slate-900">{isOn ? '本だなを ひらいています' : '本だなは しまっています'}</b>
                        {isOn ? `つながっている児童（${count}人）が、下の ${works.length}さつを読めます。` : 'ひらくと、つながっている児童が、下の本を読み合えます。このタブを閉じると、しまります。'}</p>
                    <Btn tone={isOn ? 'dark' : 'good'} icon={isOn ? 'bi-door-closed' : 'bi-door-open'} onClick={onSwitch} className="text-lg !px-5">{isOn ? '本だなを しめる' : '本だなを ひらく'}</Btn>
                </section>

                {set && <section className="p-4 rounded-2xl border border-slate-300 bg-white space-y-4">
                    <fieldset><legend className="font-bold text-slate-900 mb-1">友だちの感想</legend>
                        <div className="flex flex-wrap gap-2">{SAY_RULES.map(v => <Btn key={v} aria-pressed={rule.say === v} onClick={() => onRule({ say: v })} className="flex-[1_1_9rem]">{SAY_NAMES[v]}</Btn>)}</div>
                        <p className="mt-1 text-sm text-slate-700 leading-relaxed">「すぐに出す」にすると、書いたものがそのまま、みんなの画面に出ます。</p></fieldset>
                    <label className="flex items-center gap-3 min-h-[48px] font-bold text-slate-900 cursor-pointer"><input type="checkbox" checked={rule.names} onChange={e => onRule({ names: e.target.checked })} className="w-6 h-6 accent-emerald-700 shrink-0" />書いた人と、感想を書いた人の名前を出す</label>
                </section>}

                {waiting.length > 0 && <section className="p-4 rounded-2xl border-2 border-amber-400 bg-amber-50">
                    <div className="flex flex-wrap items-center gap-2 mb-2"><Head><i className="bi bi-chat-heart-fill text-rose-700 mr-2" aria-hidden="true"></i>たしかめを待っている感想 {waiting.length}</Head>{waiting.length > 1 && <Btn tone="good" icon="bi-check2-all" onClick={() => onShow(waiting)} className="ml-auto">ぜんぶ出す</Btn>}</div>
                    <ul className="space-y-2">{waiting.map(({ d, v }) => <li key={v.id} className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-slate-300 bg-white">
                        <p className="flex-[1_1_14rem] min-w-0"><span className="block text-slate-900 leading-relaxed whitespace-pre-line break-words">{v.text}</span><span className="block text-sm text-slate-600">{v.name || '名前なし'} → {d.name || '名前なし'}「{d.title || '無題'}」　{ago(v.at)}</span>
                            {v.also && <span className="block text-sm font-bold text-rose-800"><i className="bi bi-exclamation-circle mr-1" aria-hidden="true"></i>この端末からは、「{v.also}」の作品も提出されています</span>}</p>
                        <div className="flex gap-2 ml-auto"><Btn tone="danger" icon="bi-trash3" label="この感想を消す" onClick={() => onDrop(d, v)} /><Btn tone="good" icon="bi-check-lg" onClick={() => onShow([{ d, v }])}>出す</Btn></div>
                    </li>)}</ul>
                </section>}

                {again.length > 0 && <section className="p-4 rounded-2xl border-2 border-amber-400 bg-amber-50">
                    <Head><i className="bi bi-arrow-clockwise mr-2 text-amber-800" aria-hidden="true"></i>出したあとで書き直された作品 {again.length}</Head>
                    <p className="mt-1 text-sm text-slate-800 leading-relaxed">中身を見て「出し直す」か「完了」にするまで、児童には見えません。</p>
                    <ul className="mt-2 space-y-2">{again.map(d => <li key={d.id} className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-slate-300 bg-white">
                        <p className="flex-[1_1_12rem] min-w-0 text-slate-900 break-words">{d.name || '名前なし'}「{d.title || '無題'}」</p>
                        <div className="flex gap-2 ml-auto"><Btn icon="bi-book" label={`「${d.title || '無題'}」を読む`} onClick={() => onRead(d)}>読む</Btn><Btn tone="good" icon="bi-arrow-clockwise" label={`「${d.title || '無題'}」を出し直す`} onClick={() => onPut([d])}>出し直す</Btn></div>
                    </li>)}</ul>
                </section>}

                {ready.length > 0 && <section className="p-4 rounded-2xl border border-slate-300 bg-white flex flex-wrap items-center gap-3">
                    <p className="flex-[1_1_16rem] text-slate-800 leading-relaxed"><b>「完了」にした作品で、まだ出していないものが {ready.length}件 あります。</b><span className="block text-sm text-slate-700 truncate">{ready.slice(0, 6).map(d => d.name || '名前なし').join('、')}{ready.length > 6 ? ' ほか' : ''}</span></p>
                    <Btn tone="good" icon="bi-plus-lg" onClick={() => onPut(ready)}>まとめて 本だなに 出す</Btn>
                </section>}

                <section>
                    <Head>出している本 {works.length}さつ</Head>
                    {hold.length > 0 && <p className="mt-1 text-sm text-slate-700">{hold.map(d => `${d.name || '名前なし'}「${d.title || '無題'}」`).join('、')}は、書き直し中なので、いまは見えません。</p>}
                    {works.length ? <div className="mt-3"><BookGrid cards={works.map(d => ({ id: d.pub.id, title: d.title, name: d.name, book: d.book, pics: d.pics || NONE, voices: (d.voices || NONE).filter(v => v.ok).length }))} onOpen={c => onRead(works.find(d => d.pub.id === c.id))}
                        tools={c => <Btn tone="ghost" label={`「${c.title || '無題'}」を本だなからはずす`} onClick={() => onTake(works.find(d => d.pub.id === c.id))} className="text-sm !px-2">はずす</Btn>} /></div>
                        : <p className="mt-2 text-slate-800 leading-relaxed">まだありません。作品を「完了」にしてから、「本だなに出す」を押すと、ここにならびます。</p>}
                </section>

                {works.length > 0 && <section className="p-4 rounded-2xl border border-slate-300 bg-white space-y-3">
                    <Head><i className="bi bi-archive-fill text-emerald-700 mr-2" aria-hidden="true"></i>家でも読めるようにする（学級文庫のファイル）</Head>
                    <p className="text-sm text-slate-700 leading-relaxed">出している {works.length}さつを、1 つのファイルにします。Google Classroom などで配ると、児童はこのアプリの「本だな」→「学級文庫」に入れて、ネットがなくても読めます。<b>ファイルは、受けとった人がほかの人にも渡せます。</b>名前を入れるかどうかを、先に決めてください。</p>
                    <div className="flex flex-wrap gap-x-6">
                        <label className="flex items-center gap-3 min-h-[48px] font-bold text-slate-900 cursor-pointer"><input type="checkbox" checked={names} onChange={e => setNames(e.target.checked)} className="w-6 h-6 accent-emerald-700 shrink-0" />名前と学級を入れる</label>
                        <label className="flex items-center gap-3 min-h-[48px] font-bold text-slate-900 cursor-pointer"><input type="checkbox" checked={talk} onChange={e => setTalk(e.target.checked)} className="w-6 h-6 accent-emerald-700 shrink-0" />感想も入れる</label>
                    </div>
                    <div className="flex flex-wrap gap-2"><Btn tone="good" icon="bi-download" onClick={() => onPack(works, names, talk)}>学級文庫のファイルにする</Btn><Btn icon="bi-printer" onClick={() => onPrint(works)}>本の形で ぜんぶ印刷する</Btn></div>
                </section>}
            </div></div>
        </div>
    );
};
