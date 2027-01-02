/* parts.jsx — どの画面でも使う部品（ふりがな・ボタン・窓・お知らせ・スタンプ）。
 * 形や色の決まりは tools/extra.css にある（React が動く前から効かせるため）。 */
const { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useDeferredValue, useId, memo } = React;

/** ためし版の印を出す。本番（いまの GAS 版の場所）へ移すときに false にする */
const TRIAL = true;

/** ふりがな。読み上げソフトが同じ言葉を 2 回読まないように、よみのほうは読ませない */
const Rb = ({ t, r }) => <ruby>{t}<rt aria-hidden="true">{r}</rt></ruby>;

/** '{先生|せんせい}と つなぐ' のように書いた文に、ふりがなをつける */
const furi = (s) => String(s).split(/(\{[^{}|]+\|[^{}|]+\})/).map((x, i) => {
    const m = /^\{([^|]+)\|(.+)\}$/.exec(x);
    return m ? <Rb key={i} t={m[1]} r={m[2]} /> : x;
});
/** ふりがなの印を取った、ただの文（ボタンの名前や、作文に入れる言葉に） */
const plainText = (s) => String(s).replace(/\{([^{}|]+)\|[^{}|]+\}/g, '$1');

const TONES = {
    main: 'bg-orange-700 border-orange-700 text-white hover:bg-orange-800',
    red: 'bg-rose-700 border-rose-700 text-white hover:bg-rose-800',
    good: 'bg-emerald-700 border-emerald-700 text-white hover:bg-emerald-800',
    shelf: 'bg-emerald-50 border-emerald-600 text-emerald-900 hover:bg-emerald-100',
    dark: 'bg-slate-800 border-slate-800 text-white hover:bg-slate-700',
    plain: 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50',
    soft: 'bg-orange-50 border-orange-300 text-orange-900 hover:bg-orange-100',
    ai: 'bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200',
    danger: 'bg-white border-rose-300 text-rose-700 hover:bg-rose-50',
    ghost: 'bg-transparent border-transparent text-slate-600 hover:bg-slate-100',
};
/** ボタン。文字の無いボタンには、かならず label をつける（読み上げソフトと、マウスを乗せたときのため） */
const Btn = ({ tone = 'plain', icon, label, children, className = '', ...rest }) => (
    <button type="button" aria-label={label} title={label} {...rest} className={`btn ${TONES[tone]} ${className}`}>
        {icon && <i className={`bi ${icon}`} aria-hidden="true"></i>}
        {children !== undefined && children !== null && <span className="min-w-0">{children}</span>}
    </button>
);

/** 画面のはばなどが、条件に合っているか（'(min-width: 768px)' など） */
const useMedia = (query) => {
    const [ok, setOk] = useState(() => window.matchMedia(query).matches);
    useEffect(() => {
        const m = window.matchMedia(query), on = () => setOk(m.matches);
        on(); m.addEventListener('change', on);
        return () => m.removeEventListener('change', on);
    }, [query]);
    return ok;
};
/** 画面に出すものと、いつでも読める「いまの値」（box.current）を、いっしょに持つ。
 *  通信やタイマーが、1 つ前の値をつかんで書きもどしてしまわないようにするため */
const useBox = (init) => {
    const [, draw] = useState(0), box = useRef(null);
    if (!box.current) box.current = init();
    const put = useCallback((patch) => { box.current = { ...box.current, ...patch }; draw(n => n + 1); }, []);
    return [box.current, put, box];
};
/** 同じアプリを、べつのタブでも開いているとき：あちらでしまったものを、ここにも出す（key が変わったときと、この画面を見に来たときに run） */
const useOtherTabs = (key, run) => {
    const now = useRef(run); now.current = run;
    useEffect(() => {
        const wrote = (e) => { if (e.key === key || e.key === null) now.current(); }, look = () => { if (document.visibilityState === 'visible') now.current(); };
        window.addEventListener('storage', wrote); document.addEventListener('visibilitychange', look); window.addEventListener('focus', look); window.addEventListener('pageshow', look);
        return () => { window.removeEventListener('storage', wrote); document.removeEventListener('visibilitychange', look); window.removeEventListener('focus', look); window.removeEventListener('pageshow', look); };
    }, [key]);
};
const upsert = (list, d) => (list.some(x => x.id === d.id) ? list.map(x => (x.id === d.id ? d : x)) : [d, ...list]);
const isReturned = (d) => RETURNED_STATUSES.includes(d.status);

/* ---- 窓 ---- */
const modalStack = [];
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex="0"]';
/** 二度おし（低学年の子に多い）の 2 回目か。開いたものが、2 回目ですぐ閉じないように */
const useTwice = () => { const last = useRef(0); return () => { const t = Date.now(), twice = t - last.current < 400; last.current = t; return twice; }; };
/** 窓の外（うしろの画面）へ、フォーカスを出さない */
const keepInside = (box, e) => {
    const all = Array.from(box.querySelectorAll(FOCUSABLE)).filter(x => x.offsetParent !== null);
    if (!all.length) { e.preventDefault(); return; }
    const first = all[0], last = all[all.length - 1], now = document.activeElement;
    if (!box.contains(now)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && (now === first || now === box)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && now === last) { e.preventDefault(); first.focus(); }
};
/** 画面いっぱいに開くもの（本だな・本）。いちばん上のものだけがキーを受けとり、Esc で閉じて、もとの場所へもどる → ref */
const useLayer = (onClose, onKey) => {
    const box = useRef(null), now = useRef(null); now.current = { onClose, onKey };
    useEffect(() => {
        const me = {}, from = document.activeElement;
        modalStack.push(me);
        if (box.current) box.current.focus({ preventScroll: true });
        const on = (e) => {
            if (modalStack[modalStack.length - 1] !== me || e.isComposing) return;
            if (e.key === 'Escape') { if (document.querySelector('[role="menu"]')) return; e.preventDefault(); e.stopPropagation(); now.current.onClose(); }
            else if (e.key === 'Tab') { if (box.current) keepInside(box.current, e); }
            else if (now.current.onKey) now.current.onKey(e);
        };
        window.addEventListener('keydown', on, true);
        return () => { window.removeEventListener('keydown', on, true); modalStack.splice(modalStack.indexOf(me), 1); if (from && from.isConnected && from !== document.body) from.focus({ preventScroll: true }); };
    }, []);
    return box;
};
/* keepOpen … 窓の外をさわっても閉じない（読んでいる途中や、たしかめている途中のものが、さわっただけで消えないように）
   foot … 窓の下に、いつも見えているボタン */
const Modal = ({ isOpen, onClose, title, children, foot, maxWidth = 'max-w-2xl', keepOpen = false }) => {
    const box = useRef(null), id = useId(), born = useRef(0);
    const close = useRef(onClose); close.current = onClose;
    useEffect(() => {
        if (!isOpen) return undefined;
        const me = {}, from = document.activeElement, el = box.current;
        born.current = Date.now();
        modalStack.push(me);
        if (el && !el.contains(document.activeElement)) (el.querySelector('[data-first]') || el).focus({ preventScroll: true });
        const onKey = (e) => {
            if (modalStack[modalStack.length - 1] !== me || e.isComposing) return;     // 変換中の Esc は、変換を取り消すだけ
            if (e.key === 'Escape') { if (document.querySelector('[role="menu"]')) return; e.preventDefault(); e.stopPropagation(); close.current(); }     // 窓の中のメニューが開いていれば、先にそちらを閉じる
            else if (e.key === 'Tab' && box.current) keepInside(box.current, e);
        };
        window.addEventListener('keydown', onKey, true);
        return () => {
            window.removeEventListener('keydown', onKey, true);
            modalStack.splice(modalStack.indexOf(me), 1);
            if (from && from.isConnected && from !== document.body) from.focus({ preventScroll: true });
        };
    }, [isOpen]);
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 no-print modal-area" onMouseDown={keepOpen ? undefined : () => { if (Date.now() - born.current > 400) onClose(); }}>
            <div ref={box} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}
                className={`bg-white rounded-2xl shadow-2xl w-full ${maxWidth} flex flex-col max-h-full overflow-hidden animate-modal outline-none`} onMouseDown={e => e.stopPropagation()}>
                <div className="flex justify-between items-center gap-2 pl-4 sm:pl-5 pr-2 py-2 border-b border-slate-200 bg-slate-50 shrink-0">
                    <h2 id={id} className="font-bold text-lg text-slate-800 min-w-0 py-1">{title}</h2>
                    <Btn tone="ghost" icon="bi-x-lg" label="閉じる" onClick={onClose} className="shrink-0 text-lg" />
                </div>
                <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-5">{children}</div>
                {foot && <div className="shrink-0 flex flex-wrap justify-end gap-2 px-4 sm:px-5 py-3 border-t border-slate-200 bg-white">{foot}</div>}
            </div>
        </div>
    );
};

/* ---- はい・いいえ ---- */
let askNow = null;
/** たずねる窓を出す → はい なら true。{ title, text, yes, no（null なら はい だけ）, tone } 。文には {漢字|よみ} が使える */
const ask = (q) => new Promise(done => { if (askNow) askNow({ ...q, done }); else done(window.confirm(plainText(`${q.title}\n${q.text || ''}`))); });
const AskHost = () => {
    const [q, setQ] = useState(null);
    useEffect(() => { askNow = setQ; return () => { askNow = null; }; }, []);
    const answer = (v) => { const done = q && q.done; setQ(null); if (done) done(v); };
    if (!q) return null;
    return (
        <Modal isOpen={true} onClose={() => answer(false)} title={furi(q.title)} maxWidth="max-w-md" foot={<>
            {q.no !== null && <Btn onClick={() => answer(false)} className="flex-1">{furi(q.no || 'やめる')}</Btn>}
            <Btn tone={q.tone || 'main'} data-first onClick={() => answer(true)} className="flex-1">{furi(q.yes || 'はい')}</Btn>
        </>}>
            <p className="text-slate-700 leading-loose whitespace-pre-line">{furi(q.text || '')}</p>
        </Modal>
    );
};

/* ---- お知らせ（下に出て、しばらくすると消える） ---- */
/** toast: { id, message, type: 'success'|'error'|'info', act?: { label, run } } */
const Toast = ({ toast, onClose }) => {
    // 長い文は、読み終わるまで消さない。id を見ないと、続けて出たお知らせが、前のタイマーですぐ消える
    const text = toast ? plainText(toast.message) : '';
    useEffect(() => {
        if (!toast) return undefined;
        const t = setTimeout(onClose, (toast.type === 'error' || toast.act ? 5500 : 2800) + text.length * 60);
        return () => clearTimeout(t);
    }, [toast && toast.id]); // eslint-disable-line
    return (
        <div role="status" aria-live="polite" className="fixed inset-x-0 z-[150] flex justify-center px-3 pointer-events-none no-print toast-area">
            {toast && (
                <div key={toast.id} className={`pointer-events-auto flex items-center gap-3 pl-4 pr-2 py-1.5 rounded-2xl shadow-xl text-white font-bold max-w-[34rem] animate-toast ${toast.type === 'error' ? 'bg-rose-700' : toast.type === 'info' ? 'bg-blue-800' : 'bg-slate-800'}`}>
                    <i className={`bi ${toast.type === 'error' ? 'bi-exclamation-triangle-fill' : toast.type === 'info' ? 'bi-info-circle-fill' : 'bi-check-circle-fill text-emerald-300'} text-lg shrink-0`} aria-hidden="true"></i>
                    <span className="min-w-0 py-1.5 leading-relaxed">{furi(toast.message)}</span>
                    {toast.act && <button type="button" onClick={() => { const { act } = toast; onClose(); act.run(); }} className="shrink-0 min-h-[48px] px-3 rounded-xl bg-white text-slate-900 font-bold">{furi(toast.act.label)}</button>}
                    <button type="button" onClick={onClose} aria-label="お知らせを閉じる" className="shrink-0 w-12 h-12 rounded-xl text-white hover:bg-white/20"><i className="bi bi-x-lg" aria-hidden="true"></i></button>
                </div>
            )}
        </div>
    );
};

/** 中の画面を描けなくなっても、アプリ全体をまっ白にしないで、かわりのもの（instead）を出す */
class Guard extends React.Component {
    constructor(p) { super(p); this.state = { bad: false }; }
    static getDerivedStateFromError() { return { bad: true }; }
    render() { return this.state.bad ? this.props.instead : this.props.children; }
}
/** 画面を描けなくなったときに出すもの。作品は、もう端末にしまってある。開き直してもだめなときのために、控えをとれるようにしておく。keep … 控えをとる */
const Broken = ({ kid, keep }) => {
    const t = kid ? furi : plainText;
    return (
        <div role="alert" className="flex-1 flex"><div className="m-auto max-w-md p-6 text-center">
            <i className="bi bi-exclamation-triangle-fill text-5xl text-amber-700" aria-hidden="true"></i>
            <p className="mt-3 text-lg font-bold text-slate-900 leading-loose">{t('{画面|がめん}を うまく 出せませんでした。{作品|さくひん}は、この{端末|たんまつ}に のこっています。')}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Btn tone="dark" icon="bi-arrow-clockwise" onClick={() => window.location.reload()}>{t('{開|ひら}き{直|なお}す')}</Btn>
                <Btn icon="bi-download" onClick={keep}>{t('{作品|さくひん}を ファイルに する')}</Btn>
            </div>
        </div></div>
    );
};

/** 端末にしまえていないあいだ、ずっと出しておく知らせ。消えるお知らせだと、見のがして、書きつづけてしまう */
const FullBar = ({ text, children }) => (
    <div role="alert" className="shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 sm:px-4 py-1.5 bg-rose-50 border-b-2 border-rose-700 text-rose-950 no-print kb-hide [&_.btn]:!px-3 max-sm:[&_.btn]:text-sm">
        <p className="flex-[1_1_240px] min-w-0 font-bold leading-relaxed max-sm:text-sm max-sm:leading-loose"><i className="bi bi-exclamation-triangle-fill mr-2 text-rose-700" aria-hidden="true"></i>{furi(text)}</p>
        <div className="flex gap-2">{children}</div>
    </div>
);

/* ---- 開いて選ぶ、小さなメニュー ---- */
/** items: [{ icon, text, run, tone?, off? }]（false や null は、とばす）。
 *  一覧や窓の中でも切れないように、画面に固定して、ボタンのすぐ近く（入らなければ反対側）に出す */
const Menu = ({ label, icon = 'bi-three-dots', items, tone = 'plain', className = '', children }) => {
    const [open, setOpen] = useState(false), [spot, setSpot] = useState(null), twice = useTwice();
    const root = useRef(null), list = useRef(null);
    useLayoutEffect(() => {
        if (!open) { setSpot(null); return; }
        const b = root.current.getBoundingClientRect(), m = list.current.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, down = H - b.bottom > m.height + 8 || H - b.bottom > b.top;
        setSpot({ left: Math.max(8, Math.min(b.left + b.width / 2 < W / 2 ? b.left : b.right - m.width, W - m.width - 8)), ...(down ? { top: b.bottom + 4, maxHeight: H - b.bottom - 12 } : { bottom: H - b.top + 4, maxHeight: b.top - 12 }) });
        const first = list.current.querySelector('[role="menuitem"]:not([disabled])');
        if (first) first.focus({ preventScroll: true });
    }, [open]);
    useEffect(() => {
        if (!open) return undefined;
        const shut = () => setOpen(false), away = (e) => { if (root.current && !root.current.contains(e.target)) shut(); };
        const slid = (e) => { if (!list.current || !list.current.contains(e.target)) shut(); };
        const key = (e) => {
            if (e.key === 'Tab') { shut(); return; }
            if (!['Escape', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
            e.preventDefault(); e.stopPropagation();
            if (e.key === 'Escape') { shut(); const b = root.current.querySelector('button'); if (b) b.focus(); return; }
            const all = Array.from(list.current.querySelectorAll('[role="menuitem"]:not([disabled])')), at = all.indexOf(document.activeElement);
            const next = all[(at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length];
            if (next) next.focus();
        };
        document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', key, true);
        document.addEventListener('scroll', slid, true); window.addEventListener('resize', shut);
        return () => { document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', key, true); document.removeEventListener('scroll', slid, true); window.removeEventListener('resize', shut); };
    }, [open]);
    return (
        <div ref={root} className="shrink-0 flex">
            <Btn tone={tone} icon={icon} label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => { if (!twice()) setOpen(v => !v); }} className={className}>{children}</Btn>
            {open && (
                <div ref={list} role="menu" aria-label={label} style={spot || { visibility: 'hidden' }} className="fixed z-[120] w-max max-w-[calc(100vw-16px)] overflow-y-auto py-1 bg-white border border-slate-300 rounded-xl shadow-xl">
                    {items.filter(Boolean).map((x, i) => (
                        <button key={i} type="button" role="menuitem" disabled={x.off} onClick={() => { setOpen(false); const b = root.current.querySelector('button'); if (b) b.focus({ preventScroll: true }); x.run(); }}
                            className={`w-full min-h-[48px] px-4 py-2 flex items-center gap-3 text-left font-bold enabled:hover:bg-slate-100 focus:bg-slate-100 disabled:text-slate-500 ${x.tone === 'danger' ? 'text-rose-700' : 'text-slate-700'}`}>
                            <i className={`bi ${x.icon} text-lg`} aria-hidden="true"></i><span>{furi(x.text)}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

/* ---- 切りかえ（1 つだけ選ぶ） ---- */
/** items: [[値, 見せるもの, 読み上げの名前], …] */
const TAB_ON = { orange: 'bg-white text-orange-900 shadow-sm', rose: 'bg-white text-rose-800 shadow-sm', green: 'bg-white text-emerald-900 shadow-sm' };
const Tabs = ({ value, onChange, items, label, tone = 'orange', className = '' }) => (
    <div role="tablist" aria-label={label} className={`flex p-1 gap-1 rounded-xl bg-slate-200 ${className}`}>
        {items.map(([v, show, name]) => (
            <button key={v} type="button" role="tab" aria-selected={value === v} aria-label={name} onClick={() => onChange(v)}
                className={`flex-1 min-h-[48px] px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 ${value === v ? TAB_ON[tone] : 'text-slate-700 hover:bg-slate-100'}`}>{show}</button>
        ))}
    </div>
);

/* 入力欄の高さを、中の文の行数に合わせる（狭い画面で、コメントの終わりが隠れないように） */
const fitHeight = (el) => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; } };

/** 作文の一部を、前後の言葉といっしょに見せる */
const Snippet = ({ text, start, end, around = 12 }) => (
    <>
        {start > around ? '…' : ''}{text.slice(Math.max(0, start - around), start).replace(/\n/g, ' ')}
        <mark className="bg-amber-200 text-slate-900 font-bold rounded px-0.5">{text.slice(start, end).replace(/\n/g, ' ')}</mark>
        {text.slice(end, end + around).replace(/\n/g, ' ')}{end + around < text.length ? '…' : ''}
    </>
);

const STATUS = {
    draft: ['{下書|したが}き', 'bg-slate-200 text-slate-800'],
    submitted: ['{提出|ていしゅつ}ずみ', 'bg-blue-100 text-blue-900'],
    rework: ['{再提出|さいていしゅつ}', 'bg-amber-200 text-amber-950'],
    completed: ['{完了|かんりょう}', 'bg-emerald-100 text-emerald-900'],
};
const statusOf = (d) => STATUS[d.status] || STATUS.rework;
const StatusChip = ({ draft, plain }) => { const [text, color] = statusOf(draft); return <span className={`inline-flex items-center shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${color}`}>{plain ? plainText(text) : furi(text)}</span>; };

/* ---- 先生のスタンプ（このアプリのために描いた絵） ---- */
const STAMP_NAMES = { hanamaru: 'はなまる', sakura: 'よくできました', star: 'がんばったね', seen: '見ました' };
const ring = (n, r, at) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return at(50 + r * Math.cos(a), 50 + r * Math.sin(a), (i * 360) / n, i); });
const Stamp = ({ id, size = 56 }) => {
    if (!STAMP_NAMES[id]) return null;
    const red = '#d11f45';
    const word = (t, y, s) => <text x="50" y={y} textAnchor="middle" fontSize={s} fontWeight="700" fill={red} fontFamily='"Zen Maru Gothic", sans-serif'>{t}</text>;
    return (
        <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`スタンプ：${STAMP_NAMES[id]}`} className="shrink-0">
            <g fill="none" stroke={red} strokeLinecap="round" strokeLinejoin="round" transform={id === 'seen' ? 'rotate(-8 50 50)' : undefined}>
                {id === 'hanamaru' && <>
                    <path strokeWidth="4.5" d="M50 52c-3-1-3-7 2-8 7-1 11 6 9 12-2 8-12 11-19 7-9-5-10-17-4-25 7-9 21-10 30-3 10 9 10 25 2 34-10 11-28 11-38 1-6-6-8-15-6-23" />
                    <path strokeWidth="4" d={ring(8, 0, (_x, _y, _d, i) => { const p = (k, r) => { const a = ((i + k) / 8) * Math.PI * 2; return `${(50 + r * Math.cos(a)).toFixed(1)} ${(52 + r * Math.sin(a)).toFixed(1)}`; }; return `${i ? '' : `M${p(0, 35)}`}Q${p(0.5, 57)} ${p(1, 35)}`; }).join('')} />
                </>}
                {id === 'sakura' && <>
                    <g strokeWidth="3">{ring(5, 22, (x, y, d, i) => <path key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${d})`} d="M0 21C-15 15-21-3-12-18Q-6-24 0-15Q6-24 12-18C21-3 15 15 0 21Z" fill="#fff1f3" />)}</g>
                    <circle cx="50" cy="50" r="25" fill="#fff" stroke="none" />
                </>}
                {id === 'star' && <path strokeWidth="4" fill="#fff7e0" d={ring(10, 1, (_x, _y, _d, i) => { const r = i % 2 ? 23 : 46, a = (i / 10) * Math.PI * 2 - Math.PI / 2; return `${i ? 'L' : 'M'}${(50 + r * Math.cos(a)).toFixed(1)} ${(52 + r * Math.sin(a)).toFixed(1)}`; }).join('') + 'Z'} />}
                {id === 'seen' && <><rect x="8" y="24" width="84" height="52" rx="12" strokeWidth="4.5" /><rect x="14" y="30" width="72" height="40" rx="8" strokeWidth="1.5" /></>}
            </g>
            {id === 'sakura' && <>{word('よく', 47, 14)}{word('できました', 61, 9.5)}</>}
            {id === 'star' && <>{word('がんばっ', 54, 10)}{word('たね', 66, 11)}</>}
            {id === 'seen' && word('見ました', 57.5, 18)}
        </svg>
    );
};

/* ---- ホーム画面への追加と、新しい版のお知らせ ---- */
// すでに「アプリとして」開いているか。ホーム画面から開いている人に「追加」をすすめても意味がない
const isStandaloneApp = () =>
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
    || window.navigator.standalone === true;
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** ホーム画面に追加できる端末なら { add, help, closeHelp }。もう追加してある・できない端末なら null。
 *  合図（beforeinstallprompt）は index.html の先頭で捕まえてある。iOS の Safari は合図を出さないので、手順を見せる */
const useInstall = () => {
    const [can, setCan] = useState(!!window.__deferredInstallPrompt), [done, setDone] = useState(isStandaloneApp()), [help, setHelp] = useState(false);
    useEffect(() => {
        const ready = () => setCan(true), ok = () => { setCan(false); setDone(true); };
        window.addEventListener('pwa-installable', ready); window.addEventListener('pwa-installed', ok);
        return () => { window.removeEventListener('pwa-installable', ready); window.removeEventListener('pwa-installed', ok); };
    }, []);
    if (done || (!can && !isIos())) return null;
    const add = async () => {
        const p = window.__deferredInstallPrompt;
        if (!p) { setHelp(true); return; }
        window.__deferredInstallPrompt = null; setCan(false);
        try { await p.prompt(); } catch (e) { /* 使う人が閉じただけ */ }
    };
    return { add, help, closeHelp: () => setHelp(false) };
};
const InstallHelp = ({ install }) => (
    <Modal isOpen={!!(install && install.help)} onClose={install ? install.closeHelp : () => {}} title={furi('ホーム{画面|がめん}に{追加|ついか}するには')} maxWidth="max-w-sm">
        <ol className="list-decimal pl-6 space-y-2 leading-loose text-slate-700">
            <li>がめんの 下（または 上）にある <i className="bi bi-box-arrow-up" aria-label="共有"></i> を おす</li>
            <li>「ホーム画面に追加」を えらぶ</li>
            <li>右上の「追加」を おす</li>
        </ol>
    </Modal>
);

// 新しい版が用意できたことを知らせる帯。「あとで」を選べるようにしてあるのは、作文の途中で
// かってに読みこみ直すと、書きかけが飛んだように見えて不安になるため。
const UpdateBanner = () => {
    // 知らせは、この画面の用意より先に飛ぶことがある。回数（index.html の __pwaUpdateNo）を見れば、取りこぼさない
    const [no, setNo] = useState(0), [closed, setClosed] = useState(0);
    useEffect(() => {
        const look = () => setNo(window.__pwaUpdateNo || 0);
        look(); window.addEventListener('pwa-update-ready', look);
        return () => window.removeEventListener('pwa-update-ready', look);
    }, []);
    if (no <= closed) return null;
    return (
        <div role="status" className="shrink-0 flex items-center gap-2 px-3 sm:px-4 py-1 bg-slate-800 text-white no-print kb-hide">
            <i className="bi bi-arrow-clockwise text-lg shrink-0" aria-hidden="true"></i>
            <span className="text-sm font-bold flex-1 min-w-0">あたらしい バージョンが あります</span>
            <button type="button" onClick={() => window.__pwaApplyUpdate()} className="shrink-0 min-h-[48px] px-4 rounded-xl bg-white text-slate-900 text-sm font-bold hover:bg-slate-100">さいしんに する</button>
            <button type="button" onClick={() => setClosed(no)} aria-label="あとにする" className="shrink-0 w-12 h-12 rounded-xl text-white hover:bg-white/20"><i className="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>
    );
};

/* ---- ファイルの出し入れ ---- */
/** ファイルにして保存する（parts … 文字の並び）。名前に使えない字は「_」にする */
const downloadParts = (name, parts, type = 'application/json') => {
    const url = URL.createObjectURL(new Blob(parts, { type }));
    const a = document.createElement('a');
    a.href = url; a.download = name.replace(/[\\/:*?"<>|\n\r\t]/g, '_');
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 20000);      // 大きなファイルは、書き終わるまで少しかかる
};
const today = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
/** 「3分前」のような、だいたいの時間 */
const ago = (ts, now = Date.now()) => {
    const m = Math.floor((now - (ts || 0)) / 60000);
    if (!ts || m < 0) return '';
    return m < 1 ? 'たったいま' : m < 60 ? `${m}分前` : m < 1440 ? `${Math.floor(m / 60)}時間前` : m < 43200 ? `${Math.floor(m / 1440)}日前` : new Date(ts).toLocaleDateString('ja-JP');
};
