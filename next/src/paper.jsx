/* paper.jsx — 原稿用紙そのもの（画面・くらべる表示・印刷）。升目の形と色は tools/extra.css。 */
const SEP = '\u0001', SUB = '\u0002', OUT = '\u0003';
const NONE = [];

/* 1 行（20 マス）。字も印も、文字列にして受けとる。変わらない行は描き直さないので、長い作文でも打つのが重くならない。
     text  … マスの字を SEP でつないだもの（同じマスに小さく入れる「。」は SUB のあと、マスの外に出す字は OUT のあと）
     flags … マスごとのクラス名と、赤ペンの番号（'m m-fix|3'）を , でつないだもの */
const PaperLine = memo(({ l, text, flags, chars }) => {
    const c = text ? text.split(SEP) : NONE, f = flags ? flags.split(',') : NONE;
    const cells = [];
    for (let r = 0; r < chars; r++) {
        const [body, out] = (c[r] || '').split(OUT), [ch, tail] = body.split(SUB), [cls, no] = (f[r] || '').split('|');
        cells.push(
            <div key={r} className={cls ? `gc ${cls}` : 'gc'} data-p={`${l}:${r}`}>
                {ch && <span className={ch.length > 1 && /[、。！？」』）]/.test(ch) ? 'two' : undefined}>{ch}</span>}
                {tail && <span className="tail">{tail}</span>}
                {out && <span className="out">{out}</span>}
                {no && <b className="mno">{no}</b>}
            </div>
        );
    }
    return <div className="gl">{cells}</div>;
});

const lineText = (line) => line.map(x => upright(x.c) + (x.tail ? (x.out ? OUT : SUB) + x.tail : '')).join(SEP).replace(/\u0001+$/, '');
/** 行ごとの flags。marks … text.js の marksOf の結果。pick … えらんでいる範囲 [a, z)。on … 開いている赤ペンの id。
 *  番号は、その赤ペンの色が見えている、はじめのマスにつける。ほかの赤ペンにかくれて見えないものも、はじめのマスに番号だけは出す（同じ言葉に 2 つつけたときなど） */
const flagsOf = (lines, marks, pick, on, showDone) => {
    if (!marks.length && !pick) return NONE;
    const tops = new Map(), nos = new Map(), left = new Map(marks.filter(m => showDone || m.status !== 'resolved').map(m => [m.id, m]));
    const label = (cell, m) => { nos.set(cell, [...(nos.get(cell) || NONE), m.no]); left.delete(m.id); };
    for (const line of lines) for (const x of line) {
        const m = x.idx === null ? null : correctionAt(marks, x, showDone, on);
        if (m) { tops.set(x, m); if (left.has(m.id)) label(x, m); }
    }
    for (const m of Array.from(left.values())) for (const x of tops.keys()) if (m.start < endOf(x) && m.end > x.idx && m.end > m.start) { label(x, m); break; }
    return lines.map(line => {
        const out = line.map(x => {
            const m = tops.get(x), picked = pick && x.idx !== null && x.idx < pick[1] && endOf(x) > pick[0];
            return `${m ? `m m-${m.status === 'resolved' ? 'done' : m.kind}${m.id === on ? ' m-on' : ''}` : ''}${picked ? ' m-pick' : ''}${nos.has(x) ? `|${nos.get(x).sort((a, b) => a - b).join('・')}` : ''}`;
        });
        return out.some(Boolean) ? out.join(',') : '';
    });
};

const MIN_CELL = 22, MAX_CELL = 46, EDGE = 14;
/* 画面の原稿用紙。
     onMark(mark)   … 赤ペンのあるマスをおした       onPick(a, z) … 先生が、なぞって範囲をえらんだ
     onTap(at)      … 児童がマスをおした（本文の中の位置。題名・名前の行なら 'title'）
     caret          … いま書いている位置（出さないときは null）    look … 見せたい位置（変わると、そこまで動く） */
const GenkoPaper = ({ draft, settings, marks = NONE, on = null, pick = null, caret = null, look = null, showDone = false, onMark, onPick, onTap, zoom = 1, hideName = false, label }) => {
    const chars = settings.charsPerLine, per = linesPerPageOf(chars);
    const box = useRef(null);
    const [cell, setCell] = useState(0);
    const layout = useMemo(() => parseGenkoPaper(draft.title, hideName ? '' : draft.class, hideName ? '' : draft.name, draft.content, settings),
        [draft.title, draft.class, draft.name, draft.content, hideName, chars, settings.kinsokuMode]);
    const texts = useMemo(() => layout.lines.map(lineText), [layout]);
    const [drag, setDrag] = useState(null);     // なぞっているあいだの [始め, いま]（マスの番号ではなく、本文の位置と長さ）
    const dragRef = useRef(null);

    // 見えている高さに、1 行分がちょうど入る大きさにする。小さすぎて読めないときは、たてにも動かせるようにする
    useLayoutEffect(() => {
        const el = box.current;
        const fit = () => {
            const outside = settings.kinsokuMode === 'burasagari' ? 0.8 : 0.1;
            const h = el.clientHeight - EDGE * 2 - 24;
            setCell(Math.round(Math.max(MIN_CELL, Math.min(MAX_CELL, Math.floor(h / (chars + outside)))) * zoom));
        };
        const ro = new ResizeObserver(fit);
        ro.observe(el); fit();
        return () => ro.disconnect();
    }, [chars, zoom, settings.kinsokuMode]);

    // 見せたい場所（書いている行・えらんだ赤ペン）が見えていなければ、そこまで動かす
    const target = look !== null ? look : caret;
    const spot = target === null ? null : cellOf(layout, target, chars);
    const spotKey = spot ? `${spot.line}:${spot.row}` : '';
    useEffect(() => {
        const el = box.current;
        if (!spot || !cell) return;
        const to = el.querySelector(`[data-p="${spot.line}:${Math.min(spot.row, chars - 1)}"]`);
        if (!to) return;
        const a = el.getBoundingClientRect(), b = to.getBoundingClientRect(), pad = cell * 1.5;
        let dx = 0, dy = 0;
        if (b.left < a.left + pad) dx = b.left - (a.left + a.width * 0.45); else if (b.right > a.right - cell * 0.5) dx = b.right - (a.right - a.width * 0.45);
        if (b.top < a.top) dy = b.top - a.top - pad; else if (b.bottom > a.bottom - 8) dy = b.bottom - a.bottom + pad;
        if (dx || dy) el.scrollBy({ left: dx, top: dy, behavior: 'auto' });
    }, [spotKey, cell]); // eslint-disable-line

    // マウスのホイールは、たてに回しても、よこに動くようにする（たてに動かせるときは、そのまま）
    useEffect(() => {
        const el = box.current;
        const wheel = (e) => {
            if (e.ctrlKey || e.shiftKey || e.altKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollHeight > el.clientHeight + 2) return;
            e.preventDefault();
            el.scrollLeft -= e.deltaY;
        };
        el.addEventListener('wheel', wheel, { passive: false });
        return () => el.removeEventListener('wheel', wheel);
    }, []);

    /** 画面の点 → そのマス { l, r, cell } */
    const hit = (e) => {
        const el = document.elementFromPoint(e.clientX, e.clientY), g = el && el.closest && el.closest('.gc');
        if (!g || !box.current.contains(g)) return null;
        const [l, r] = g.dataset.p.split(':').map(Number);
        return { l, r, cell: (layout.lines[l] || NONE)[r] || null };
    };
    const inText = (h) => h && h.cell && h.cell.idx !== null;

    /* 先生が、なぞってえらぶ。指でもできるように Pointer Events を使う。
       字の上では、よこの指の動きだけを、紙を送るのに使う（touch-action: pan-x）。大きくして下がはみ出しているときは、2 本の指か、字の無いマスで、上下に動かせる */
    const fingers = useRef(new Map()), pan = useRef(null);
    const down = (e) => {
        if (!onPick || (e.pointerType === 'mouse' && e.button !== 0)) return;
        if (e.pointerType === 'touch') {
            fingers.current.set(e.pointerId, e.clientY);
            if (fingers.current.size > 1) { drop(); pan.current = { top: box.current.scrollTop, moved: 0 }; return; }
        }
        const h = hit(e);
        if (!inText(h)) return;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* 用紙の外へ出ても追えないだけ */ }
        dragRef.current = [h.cell, h.cell]; setDrag(dragRef.current);
    };
    const move = (e) => {
        const f = fingers.current;
        if (pan.current && f.has(e.pointerId)) {
            pan.current.moved += (e.clientY - f.get(e.pointerId)) / f.size; f.set(e.pointerId, e.clientY);
            box.current.scrollTop = pan.current.top - pan.current.moved;
            return;
        }
        if (!dragRef.current) return;
        const h = hit(e);
        if (inText(h) && h.cell !== dragRef.current[1]) { dragRef.current = [dragRef.current[0], h.cell]; setDrag(dragRef.current); }
    };
    const drop = () => { dragRef.current = null; setDrag(null); };
    const lift = (e) => { fingers.current.delete(e.pointerId); if (!fingers.current.size) pan.current = null; };
    /** おしたマスの赤ペン。いくつも重なっているときは、おすたびに、つぎのものへ進む */
    const markOn = (cell) => { const all = marksAt(marks, cell, showDone); return all[(all.findIndex(m => m.id === on) + 1) % all.length] || null; };
    const up = (e) => {
        const d = dragRef.current;
        lift(e);
        if (!d) return;
        drop();
        const m = d[0] === d[1] && markOn(d[0]);
        if (m && onMark) { onMark(m); return; }
        const [a, z] = d[0].idx <= d[1].idx ? d : [d[1], d[0]];
        onPick(a.idx, endOf(z));
    };
    const cancel = (e) => { lift(e); drop(); };
    const click = (e) => {
        if (onPick) return;
        const h = hit(e);
        if (!h) return;
        const m = inText(h) && markOn(h.cell);
        if (m && onMark) onMark(m);
        else if (onTap) onTap(h.l < layout.head ? 'title' : placeOf(layout, h.l, h.r, draft.content.length));
    };

    const range = drag ? [Math.min(drag[0].idx, drag[1].idx), Math.max(endOf(drag[0]), endOf(drag[1]))] : pick;
    const flags = useMemo(() => flagsOf(layout.lines, marks, range, on, showDone), [layout, marks, range && range[0], range && range[1], on, showDone]);
    const pages = Math.max(1, Math.ceil(Math.max(layout.used, layout.head, spot && caret !== null ? spot.line + 1 : 0) / per));
    const caretAt = caret !== null && look === null ? spot : caret !== null ? cellOf(layout, caret, chars) : null;

    return (
        <div ref={box} className={`paper-box absolute inset-0 ${onPick ? 'picking' : ''}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onClick={click}>
            <div className="font-genko w-max mx-auto flex flex-row-reverse gap-4 select-none" style={{ '--c': `${cell || MIN_CELL}px`, padding: EDGE, visibility: cell ? 'visible' : 'hidden' }} aria-hidden={label ? undefined : true} role={label ? 'img' : undefined} aria-label={label}>
                {Array.from({ length: pages }, (_, p) => (
                    <div key={p} className="relative">
                        <p className="h-6 text-xs font-sans font-bold text-emerald-900 text-right">{p + 1}まい目</p>
                        <div className="sheet relative shadow-md">
                            {Array.from({ length: per }, (_x, i) => { const l = p * per + i; return <PaperLine key={i} l={l} text={texts[l] || ''} flags={flags[l] || ''} chars={chars} />; })}
                            {caretAt && Math.floor(caretAt.line / per) === p && <div className="caret" style={{ width: cell - 6, right: (caretAt.line % per) * cell + 3, top: Math.min(caretAt.row, chars) * cell - 1 }}></div>}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

/** 原稿用紙の置き場所。大きさを変えるボタンつき。children は、上に重ねるもの */
const PaperPane = ({ children, tools, className = '', ...paper }) => {
    const [zoom, setZoom] = useState(1);
    return (
        <div className={`relative min-w-0 min-h-0 bg-slate-200/70 overflow-hidden ${className}`}>
            <GenkoPaper {...paper} zoom={zoom} />
            <div className="absolute left-2 bottom-4 z-10 flex gap-1.5">
                <Btn icon="bi-zoom-out" label="原稿用紙を小さくする" disabled={zoom <= 1} onClick={() => setZoom(z => Math.max(1, +(z - 0.35).toFixed(2)))} className="shadow-md" />
                <Btn icon="bi-zoom-in" label="原稿用紙を大きくする" disabled={zoom >= 2.4} onClick={() => setZoom(z => Math.min(2.4, +(z + 0.35).toFixed(2)))} className="shadow-md" />
                {tools}
            </div>
            {children}
        </div>
    );
};

/** 前に返したときの文と、いまの文をくらべる */
const DiffViewer = ({ before, now }) => {
    const parts = useMemo(() => { try { return diffTexts(before, now); } catch (e) { return [[0, now]]; } }, [before, now]);
    const box = useRef(null);
    return (
        <div className="absolute inset-0 flex flex-col bg-white">
            <p className="shrink-0 flex flex-wrap gap-x-5 gap-y-1 px-4 py-2 border-b border-slate-200 bg-slate-50 text-sm font-bold text-slate-700">
                <span><i className="inline-block w-4 h-4 align-[-3px] mr-1 bg-blue-100 border-r-[3px] border-blue-700" aria-hidden="true"></i>児童が書き足したところ</span>
                <span><i className="inline-block w-4 h-4 align-[-3px] mr-1 bg-rose-100 bg-[linear-gradient(transparent_45%,#881337_45%_58%,transparent_58%)]" aria-hidden="true"></i>児童が消したところ</span>
            </p>
            <div ref={box} className="paper-box relative flex-1 min-h-0 p-5">
                <div className="diff-text font-genko text-slate-800 h-full">
                    {parts.map(([op, text], i) => op === 1 ? <ins key={i}>{text}</ins> : op === -1 ? <del key={i}>{text}</del> : <span key={i}>{text}</span>)}
                </div>
            </div>
        </div>
    );
};

/* ---- 用紙のえらび方（児童の設定と、先生がクラスに配るものの、両方で使う） ---- */
/** えらび方の見本。本物の組み方で、行のおわりとはじめだけを小さく描く */
const KinsokuSample = ({ mode }) => {
    const { lines } = parseGenkoPaper('', '', '', '大きい木だ。つぎ', { charsPerLine: 5, kinsokuMode: mode });
    return (
        <span aria-hidden="true" className="font-genko shrink-0 inline-flex flex-row-reverse border border-green-800 bg-[#fffdf6] mb-1" style={{ '--c': '20px' }}>
            {[1, 2].map(i => <PaperLine key={i} l={i} text={lineText(lines[i] || NONE)} flags="" chars={5} />)}
        </span>
    );
};
const KINSOKU_TEXT = {
    school: ['{前|まえ}の行の いちばん下のマスに、いっしょに{書|か}く', '国語の{教科書|きょうかしょ}と同じ{書|か}き方'],
    oidashi: ['{前|まえ}の字と いっしょに、つぎの行へ {送|おく}る', ''],
    burasagari: ['マスの{外|そと}に、{小|ちい}さく出す', ''],
};
const PaperChoice = ({ value, onChange, plain }) => {
    const t = plain ? plainText : furi, name = useId();
    const row = 'flex items-center gap-3 min-h-[48px] px-3 py-1.5 rounded-xl border font-bold text-slate-800 cursor-pointer';
    const look = (on) => `${row} ${on ? 'border-orange-700 bg-orange-50' : 'border-slate-300 hover:bg-slate-50'}`;
    return (
        <div className="space-y-5">
            <fieldset className="space-y-2">
                <legend className="font-bold text-slate-800 mb-1">{t('{用紙|ようし}の大きさ')}</legend>
                {[[20, '20字 × 20行（400字）', '3年生から'], [15, '15字 × 16行（240字）', '1・2年生に']].map(([n, text, who]) => (
                    <label key={n} className={look(value.charsPerLine === n)}>
                        <input type="radio" name={`${name}c`} checked={value.charsPerLine === n} onChange={() => onChange({ charsPerLine: n })} className="w-5 h-5 accent-orange-700 shrink-0" />
                        <span>{text}<span className="ml-2 text-sm font-normal text-slate-600 whitespace-nowrap">{who}</span></span>
                    </label>
                ))}
            </fieldset>
            <fieldset className="space-y-2">
                <legend className="font-bold text-slate-800 mb-1">{t('行のはじめに「、」「。」が{来|く}るとき')}</legend>
                {KINSOKU.map(k => (
                    <label key={k} className={look(value.kinsokuMode === k)}>
                        <input type="radio" name={`${name}k`} checked={value.kinsokuMode === k} onChange={() => onChange({ kinsokuMode: k })} className="w-5 h-5 accent-orange-700 shrink-0" />
                        <span className="flex-1 min-w-0 leading-relaxed">{t(KINSOKU_TEXT[k][0])}{KINSOKU_TEXT[k][1] && <span className="block text-sm font-normal text-slate-600">{t(KINSOKU_TEXT[k][1])}</span>}</span>
                        <KinsokuSample mode={k} />
                    </label>
                ))}
            </fieldset>
        </div>
    );
};

/* ---- 印刷 ---- */
const KIND_NAMES = { fix: 'なおす', ask: '問いかけ', good: 'よいところ' };
const KIND_COLORS = { fix: '#d11f45', ask: '#1d4ed8', good: '#c2410c' };

const PrintHalf = ({ from, lines, chars, flags }) => (
    <div className={`print-half ${chars === 20 ? '' : 'few'}`}>
        {Array.from({ length: linesPerPageOf(chars) / 2 }, (_, i) => <PaperLine key={i} l={from + i} text={lineText(lines[from + i] || NONE)} flags={flags[from + i] || ''} chars={chars} />)}
    </div>
);
const layoutOf = (d, settings, opt) => parseGenkoPaper(d.title, opt.hideName ? '' : d.class, opt.hideName ? '' : d.name, d.content, settings);
const pagesOf = ({ used, head }, settings) => Math.max(1, Math.ceil(Math.max(used, head) / linesPerPageOf(settings.charsPerLine)));
/** 1 つの作品を印刷する形。opt: { marks 赤ペンもつける, hideName 名前を出さない }。first … はじめのページの番号（文集では、通し番号にする） */
const PrintWork = ({ draft, settings, opt, first = 1 }) => {
    const chars = settings.charsPerLine, per = linesPerPageOf(chars), layout = layoutOf(draft, settings, opt), { lines } = layout, pages = pagesOf(layout, settings);
    const marks = opt.marks ? marksOf(draft) : NONE, flags = flagsOf(lines, marks, null, null, true);
    const who = opt.hideName ? '' : `${draft.class} ${draft.name}`.trim();
    return (
        <>
            {Array.from({ length: pages }, (_, p) => (
                <div key={p} className="print-page font-genko">
                    <div className="print-grid">
                        <PrintHalf from={p * per + per / 2} lines={lines} chars={chars} flags={flags} />
                        <div className="print-mid"><div><i></i><span className="font-bold">{upright(splitChars(draft.title || '無題').slice(0, 14).join(''))}</span>{p > 0 && who && <span className="text-sm">{upright(who)}</span>}<span>{upright(String(first + p))}</span></div></div>
                        <PrintHalf from={p * per} lines={lines} chars={chars} flags={flags} />
                    </div>
                </div>
            ))}
            {opt.marks && (marks.length > 0 || draft.note || draft.stamp) && (
                <div className="print-page print-notes" style={{ height: 'auto', minHeight: '209mm', overflow: 'visible' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6mm', marginBottom: '6mm' }}>
                        <div style={{ flex: 1 }}>
                            <p style={{ fontSize: '14pt', fontWeight: 700 }}>「{draft.title || '無題'}」　{who}</p>
                            {draft.note && <p style={{ marginTop: '2mm', whiteSpace: 'pre-line' }}>{draft.note}</p>}
                        </div>
                        {draft.stamp && <Stamp id={draft.stamp} size={96} />}
                    </div>
                    <ol>{marks.map(m => <li key={m.id}><b className="no" style={{ background: KIND_COLORS[m.kind] }}>{m.no}</b><b>「{draft.content.slice(m.start, m.end)}」</b>（{KIND_NAMES[m.kind]}）　{cleanComment(m.comment)}</li>)}</ol>
                </div>
            )}
        </>
    );
};
const INDEX_ROWS = 22;       // もくじの 1 枚に入る作品の数
/** job: { drafts, settings, opt } 。opt.book なら、本の形（book.jsx の PrintBook） */
const PrintArea = memo(({ job }) => {
    if (!job) return null;
    const { drafts, opt } = job, paper = (d) => d.paper || job.settings, first = [];
    if (opt.index) drafts.reduce((at, d) => { first.push(at); return at + pagesOf(layoutOf(d, paper(d), opt), paper(d)); }, 1);
    return (
        <div className="print-only">
            {opt.index && Array.from({ length: Math.ceil(drafts.length / INDEX_ROWS) }, (_, p) => (
                <div key={p} className="print-page">
                    <div className="print-index">
                        <h2>もくじ</h2>
                        {drafts.slice(p * INDEX_ROWS, (p + 1) * INDEX_ROWS).map((d, i) => <p key={d.id}><span className="t">{upright(d.title || '無題')}</span><i></i>{!opt.hideName && <span>{d.name}</span>}<span>{upright(String(first[p * INDEX_ROWS + i]))}</span></p>)}
                    </div>
                </div>
            ))}
            {drafts.map((d, i) => (opt.book ? <PrintBook key={d.id} draft={d} opt={opt} /> : <PrintWork key={d.id} draft={d} settings={paper(d)} opt={opt} first={first[i]} />))}
        </div>
    );
});
