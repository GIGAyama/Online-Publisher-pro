// ==========================================================================
// app.jsx — アプリの骨組み（どちらの画面を出すか・お知らせ・印刷）と、始まりのところ。
//
// 画面の原本は src/ の中に、役割ごとに分けて置いてある。どれも tools/build.mjs が
// 1 つにつないで js/app.js を作る（つなぐ順番も、あちらに書いてある）。
//   画面を持たないもの（tests/ から確かめられる）
//     shape.js   さし絵・本・感想の形      store.js    端末にしまうものの形
//     room.js    あいことば                text.js     原稿用紙の組み方
//     sync.js    先生と児童の食いちがいの合わせ方
//     shelf.js   作品の一覧のしまい方（2 つのタブで開いていても、消えないように）
//     pics.js    さし絵のしまい方と受けわたし
//     book.js    たて書きの本の組み方      library.js  みんなの本だなの決まり
//     pack.js    絵も入ったファイル        peer.js     つなぐ・つなぎ直す
//     check.js   自分で見なおす手がかり    words.js    ことばの引き出し
//     samples.js おためし用の作品
//   画面
//     parts.jsx  どこでも使う部品          paper.jsx   原稿用紙と印刷
//     book.jsx   さし絵と本                link.jsx    つなぐ画面
//     library.jsx みんなの本だな
//     student.jsx / teacher.jsx  それぞれの画面
//
// ⚠️ 生成物（js/app.js）を直さないこと。次のビルドで消える。
// ==========================================================================
/** このタブで先生用の画面を開いていたか。開き直したときに、もう一度パスワードを打たなくてよいように（3 時間まで） */
const wasTeacher = () => Date.now() - Number(tabGet(MODE_KEY) || 0) < 3 * 3600000;

/** 画面が動かなくなったときに、端末にしまってある作品を、ファイルにする（どちらの画面の「ファイルを開く」でも読める）。
 *  書きかけの控えは、もとの作品と 1 つにする。書いた時刻が同じなら、あとの鍵のほう（一覧に入れる前の、打ったばかりの文。時刻は、まだ前のまま） */
const rescue = (kind, name, ...keys) => {
    const all = new Map();
    for (const d of keys.flatMap(k => load(k, null) || []).filter(x => x && typeof x === 'object').map(normalizeDraft)) all.set(d.id, all.has(d.id) ? joinCopies(d, all.get(d.id)) : d);
    return savePack(`${name}_${today()}.json`, { kind }, { drafts: [...all.values()] });
};

function App() {
    const [linkCode, setLinkCode] = useState(takeRoomFromLink);
    const [mode, setMode] = useState(() => (!linkCode && wasTeacher() ? 'teacher' : 'student'));
    // 先生用の画面は、いちど開いたら、児童の画面を見ているあいだも動かしておく（部屋が閉じないように）
    const [teacherOn, setTeacherOn] = useState(mode === 'teacher' || !!tabGet(ROOM_KEY));
    const [auth, setAuth] = useState(false), [toastNow, setToast] = useState(null), [job, setJob] = useState(null);
    const [settings, setSettings] = useState(() => normalizeSettings(load(SETTINGS_KEY, DEFAULT_SETTINGS)));
    const [clientId] = useState(() => {
        let id = null;
        try { id = localStorage.getItem(CLIENT_ID_KEY); if (!id) { id = uuid(); localStorage.setItem(CLIENT_ID_KEY, id); } } catch (e) { id = id || uuid(); }
        return id;
    });
    const toastId = useRef(0), printTarget = useRef({}), printing = useRef(false), asked = useRef(false), modeNow = useRef(mode); modeNow.current = mode;

    // 何も書かずに呼ぶと、ボタンのついたお知らせ（「ひらきました／見る」）をしまう。見に行ったあとまで残ると、じゃまになる
    const toast = useCallback((message, type = 'success', act) => setToast(t => (message ? { id: ++toastId.current, message, type, act } : t && t.act ? null : t)), []);
    useEffect(() => { save(SETTINGS_KEY, settings); }, [settings]);

    // もうどの作品にも、前の文の控えにも使われていない絵を、落ちついたころに片づける
    useEffect(() => {
        const t = setTimeout(async () => {
            const works = [STUDENT_DB_KEY, TEACHER_DB_KEY, HISTORY_KEY].flatMap(k => { const l = load(k, []); return Array.isArray(l) ? l : []; }), kept = load(AUTOSAVE_KEY, null);
            try { const libs = await (await PICS.box).all('libs'); PICS.sweep(new Set(picIdsOf(...works, kept, ...libs.flatMap(x => x.books)))); } catch (e) { /* つぎに開いたときに、また ためす */ }
        }, 30000);
        return () => clearTimeout(t);
    }, []);
    useEffect(() => {
        const on = () => { const code = takeRoomFromLink(); if (code) { setMode('student'); setLinkCode(code); } };
        window.addEventListener('hashchange', on);
        return () => window.removeEventListener('hashchange', on);
    }, []);

    /* ---- 児童の画面と、先生の画面 ---- */
    const enter = () => { setTeacherOn(true); setMode('teacher'); setAuth(false); tabSet(MODE_KEY, String(Date.now())); };
    const goTeacher = () => { if (hasTeacherPassword()) setAuth(true); else enter(); };
    const goStudent = () => { setMode('student'); tabSet(MODE_KEY, null); };
    // 保存してあるのはハッシュだけ。入力された文字を同じ手順でハッシュにして比べる。
    const login = async (pass) => {
        try { if (await sha256Hex(pass) !== localStorage.getItem(TEACHER_PASS_HASH_KEY)) return false; enter(); return true; }
        catch (e) { toast(e.message || 'パスワードをたしかめられませんでした', 'error'); return true; }
    };
    useEffect(() => {
        const on = () => { if (modeNow.current === 'teacher') tabSet(MODE_KEY, String(Date.now())); };
        window.addEventListener('pagehide', on); document.addEventListener('visibilitychange', on);
        return () => { window.removeEventListener('pagehide', on); document.removeEventListener('visibilitychange', on); };
    }, []);

    /* ---- 印刷。印刷用の紙は、印刷のときにだけ作る（いつも作ると、1 字打つたびに全ページを作り直して重い） ---- */
    const print = useCallback(async (next) => {
        if (!next || printing.current) return;
        printing.current = true;
        // 本の形なら、さし絵を先に読んでおく（読みおわる前に印刷すると、絵のところが空白になる）
        if (next.opt.book) await Promise.race([Promise.all(picIdsOf(...next.drafts).map(id => PICS.load(id))), new Promise(r => setTimeout(r, 15000))]);
        ReactDOM.flushSync(() => setJob(next));
        if (next.opt.book) await Promise.race([Promise.all(Array.from(document.querySelectorAll('.print-only img'), i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 15000))]);
        // 書体は、使う字のぶんだけあとから届く。そろう前に印刷すると、紙だけ別の書体になる
        const text = next.drafts.map(d => d.title + d.class + d.name + d.content).join('').slice(0, 20000);
        asked.current = true;
        try { await Promise.race([Promise.all([document.fonts.load('16px "Shippori Mincho"', text), document.fonts.load('16px "Zen Maru Gothic"', text)]), new Promise(r => setTimeout(r, 3000))]); } catch (e) { /* 控えの書体で印刷する */ }
        window.print();
        setTimeout(() => { printing.current = false; }, 500);
    }, []);
    useEffect(() => {
        // メニューや Ctrl + P から印刷したときは、いま開いている作品を刷る。
        // iPad の Safari は、print() からもどったあとで印刷の用意（beforeprint）を始めることがある。
        // こちらで用意した紙を、そこで作り直さないように、つぎに画面をさわるまで覚えておく
        const on = () => { if (asked.current) return; const make = printTarget.current[modeNow.current]; ReactDOM.flushSync(() => setJob(make ? make() : null)); };
        const touched = () => { if (!printing.current) asked.current = false; }, TOUCH = ['pointerdown', 'pointermove', 'keydown'];
        window.addEventListener('beforeprint', on);
        for (const e of TOUCH) window.addEventListener(e, touched, true);
        return () => { window.removeEventListener('beforeprint', on); for (const e of TOUCH) window.removeEventListener(e, touched, true); };
    }, []);

    const shared = { settings, setSettings, toast, print, printTarget };
    return (
        <div className="h-full flex flex-col bg-slate-100 text-slate-800 font-sans">
            <UpdateBanner />
            <Guard instead={mode === 'student' && <Broken kid keep={() => rescue('work', 'わたしの作品', STUDENT_DB_KEY, AUTOSAVE_KEY)} />}><StudentApp {...shared} hidden={mode !== 'student'} goTeacher={goTeacher} clientId={clientId} linkCode={linkCode} onLinkUsed={() => setLinkCode('')} /></Guard>
            {teacherOn && <Guard instead={mode === 'teacher' && <Broken keep={() => rescue('backup', '出版社Pro_控え', TEACHER_DB_KEY)} />}><TeacherApp {...shared} hidden={mode !== 'teacher'} goStudent={goStudent} /></Guard>}

            {/* ⚠️ 1 行に収める（flex-nowrap と min-w-0 の 2 つが要る）。ここが太ると、そのぶん原稿用紙のマス目が狭くなる */}
            <footer className="app-footer kb-hide shrink-0 w-full flex flex-nowrap items-center justify-center gap-1 bg-white border-t border-slate-200 py-1 text-center text-xs text-slate-600 font-bold no-print">
                <span className="min-w-0 truncate">©2027 オンライン出版社 Pro <a href="https://giga-school.com" target="_blank" rel="noopener noreferrer" className="text-inherit no-underline hover:opacity-80">GIGA山</a></span>
                {/* いまの GAS 版と同じ場所に置いているあいだは、正本の部品（web/giga-app-links.js）を使わない。あれを入れると、GAS 版のつかいかたと規約へ行ってしまう */}
                {[['./privacy.html', 'プライバシー'], ['./terms.html', '利用規約']].map(([to, t]) => <a key={to} href={to} target="_blank" rel="noopener" className="foot-link shrink-0 px-1.5 inline-flex items-center justify-center text-slate-700 underline underline-offset-2">{t}</a>)}
            </footer>

            <TeacherAuthModal isOpen={auth} onClose={() => setAuth(false)} onSubmit={login} />
            <AskHost />
            <Toast toast={toastNow} onClose={() => setToast(null)} />
            <PrintArea job={job} />
        </div>
    );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
