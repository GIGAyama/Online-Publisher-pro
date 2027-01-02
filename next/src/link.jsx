/* link.jsx — 先生の端末と児童の端末をつなぐ画面。つなぎ方そのものは peer.js */
/** つなぐためのかぎを、先に作っておく。
 *  ⚠️ 部品にまかせると、線ごとに作る。ほかの児童とやりとりしている最中だと、Chromium は、まれにかぎができる前に先へ進んで、つなぐのに失敗する
 *     （「Fingerprint provided but no identity available」。そのままで 1 万回に 3〜6 回。先に作ったかぎを渡すと 0 回）。失敗した線は、やり直しても直らない */
let linkKey = null;
const makeLinkKey = async () => {
    try {
        const k = await window.RTCPeerConnection.generateCertificate({ name: 'ECDSA', namedCurve: 'P-256' });
        new window.RTCPeerConnection({ certificates: [k] }).close();      // このブラウザが、受けとるかぎか
        linkKey = k;
    } catch (e) { /* 作れないブラウザでは、これまでどおり、部品にまかせる */ }
};
makeLinkKey();
/** vendor/libs.js の Peer（使うときに読む）。かぎの期限は 30 日。切れたものを渡すと、つなげなくなるので、近ければ使わずに作り直す */
const PeerJs = function (id) {
    const good = linkKey && linkKey.expires > Date.now() + 86400000;
    if (!good) makeLinkKey();
    return new window.Peer(id, { config: { ...window.peerjs.util.defaultConfig, ...(good ? { certificates: [linkKey] } : {}) } });
};

/** 先生の部屋。h: { onMessage(data, guest), onBeat(), hello(), onRoom(room) } は、いつも新しいものを使う */
const useRoom = (h) => {
    const now = useRef(h); now.current = h;
    const [room, setRoom] = useState({ state: 'off', code: '', why: '', changed: false });
    const [guests, setGuests] = useState([]);
    const host = useRef(null);
    if (!host.current) host.current = new RoomHost({
        Peer: PeerJs, onGuests: setGuests,
        onRoom: (r) => { setRoom(r); if (r.state === 'open') tabSet(ROOM_KEY, r.code); now.current.onRoom(r); },
        onMessage: (d, g) => now.current.onMessage(d, g), onBeat: () => now.current.onBeat(), hello: () => now.current.hello(),
    });
    useEffect(() => {
        const r = host.current, code = tabGet(ROOM_KEY);
        if (code) r.open(code);              // このタブで開いていた部屋。開き直しても、あいことばは変えない
        const bye = () => r.close(true);     // すぐに切れたと分かるように、だまって消えない
        const back = (e) => { const c = tabGet(ROOM_KEY); if (e.persisted && c) r.open(c); };      // ブラウザの「もどる」で、閉じたときのまま出てきた
        window.addEventListener('pagehide', bye); window.addEventListener('pageshow', back);
        return () => { window.removeEventListener('pagehide', bye); window.removeEventListener('pageshow', back); r.close(true); };
    }, []);
    return { room, guests, host: host.current, open: () => { tabSet(ROOM_KEY, null); host.current.open(); }, close: () => { tabSet(ROOM_KEY, null); host.current.close(); } };
};

/** 児童の側。h: { onMessage(data), greet(), onHost(host, before) } */
const useGuest = (clientId, h) => {
    const now = useRef(h); now.current = h;
    const [host, setHost] = useState({ state: 'off', code: '', why: '' });
    const last = useRef(host), guest = useRef(null);
    if (!guest.current) guest.current = new RoomGuest({
        Peer: PeerJs, clientId, onMessage: (d) => now.current.onMessage(d), greet: () => now.current.greet(),
        onState: (s) => {
            const before = last.current; last.current = s; setHost(s);
            if (s.state === 'on') tabSet(JOIN_KEY, s.code); else if (s.state === 'off' && s.why !== 'moved') tabSet(JOIN_KEY, null);
            now.current.onHost(s, before);
        },
    });
    useEffect(() => {
        const g = guest.current, code = tabGet(JOIN_KEY);
        if (code) g.resume(code);
        const nudge = () => { if (document.visibilityState === 'visible') g.nudge(); };
        const bye = () => { const code2 = tabGet(JOIN_KEY); g.leave(true); tabSet(JOIN_KEY, code2); };   // 開き直したときに、続きからつなげるように残す
        const back = (e) => { const c = tabGet(JOIN_KEY); if (e.persisted && c) g.resume(c); };    // ブラウザの「もどる」で、閉じたときのまま出てきた
        window.addEventListener('online', nudge); document.addEventListener('visibilitychange', nudge); window.addEventListener('pagehide', bye); window.addEventListener('pageshow', back);
        return () => { window.removeEventListener('online', nudge); document.removeEventListener('visibilitychange', nudge); window.removeEventListener('pagehide', bye); window.removeEventListener('pageshow', back); g.leave(true); };
    }, []);
    return { host, guest: guest.current };
};

const WHY = {
    nobody: '{先生|せんせい}の{画面|がめん}が 見つかりません。あいことばを たしかめて、もう一度 おしてください。',
    silent: '{返事|へんじ}が ありません。学校のネットワークが 止めているのかもしれません。{先生|せんせい}に 知らせてください。',
    net: 'つなぐための サーバーに とどきません。インターネットに つながっているか、たしかめてください。つながっていたら、{先生|せんせい}に 知らせてください。',
    browser: 'このブラウザでは つなげません。Chrome・Edge・Safari で 開いてください。',
    lost: '{先生|せんせい}との つながりが 切れました。もう一度 つないでください。',
    closed: '{先生|せんせい}が {部屋|へや}を とじました。{書|か}いたものは、この{端末|たんまつ}に のこっています。',
    moved: 'べつの {画面|がめん}で {先生|せんせい}と つながったので、こちらの つながりは {切|き}れました。',
};

/** 児童が、先生とつなぐ窓。forSubmit … 「提出する」から来たとき（つながったら、そのまま提出する） */
const ConnectModal = ({ isOpen, onClose, host, guest, firstCode, forSubmit, onExport }) => {
    // 打った文字はその場で整える（小文字→大文字、「-」やスペースは無視）。黒板の写しを見ながら打つので、どちらでも通るようにする
    const [code, setCode] = useState('');
    // raw … 日本語入力で変換しているあいだの文字（その間に書きかえると、変換がこわれる）   kana … ひらがなで打っている
    const [raw, setRaw] = useState(null), [kana, setKana] = useState(false);
    const type = (v, composing) => { setCode(normalizeRoomCode(v)); setRaw(composing ? v : null); setKana(/[\u3041-\u30ff\u4e00-\u9fff]/.test(v)); };
    const ready = code.length === ROOM_CODE_LENGTH;
    useEffect(() => { if (isOpen) type(firstCode || (host.why === 'moved' ? host.code : ''), false); }, [isOpen, firstCode]); // eslint-disable-line
    const busy = host.state === 'calling' || host.state === 'again';
    const join = () => { if (ready && !busy) guest.join(code); };
    if (!isOpen) return null;
    return (
        <Modal isOpen={true} onClose={onClose} title={<><i className="bi bi-link-45deg text-orange-700 mr-1" aria-hidden="true"></i>{furi('{先生|せんせい}と つなぐ')}</>} maxWidth="max-w-md">
            {host.state === 'on' ? (
                <div className="space-y-4 text-center">
                    <p className="text-lg font-bold text-emerald-800 leading-loose"><i className="bi bi-check-circle-fill mr-2" aria-hidden="true"></i>{furi('{先生|せんせい}と つながっています')}</p>
                    <p className="text-slate-700 leading-loose">{furi('{書|か}いている文は、{先生|せんせい}の{画面|がめん}にも とどきます。')}</p>
                    <Btn onClick={() => { guest.leave(); onClose(); }} className="w-full">つなぐのを やめる</Btn>
                </div>
            ) : busy ? (
                <div className="space-y-4 text-center" role="status">
                    <p className="text-lg font-bold text-orange-900 leading-loose"><i className="bi bi-arrow-repeat inline-block mr-2 animate-spin" aria-hidden="true"></i>{host.state === 'calling' ? 'つないでいます…' : furi('つなぎ{直|なお}しています…')}</p>
                    <p className="text-2xl font-mono font-bold tracking-widest text-slate-700">{formatRoomCode(host.code)}</p>
                    {host.state === 'again' && <p className="text-slate-700 leading-loose">{furi('そのまま {書|か}いていて だいじょうぶです。')}</p>}
                    <Btn onClick={() => guest.leave()} className="w-full">やめる</Btn>
                </div>
            ) : (
                <form className="space-y-4" onSubmit={e => { e.preventDefault(); join(); }}>
                    {forSubmit && <p className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-orange-900 font-bold leading-loose">{furi('{提出|ていしゅつ}するには、{先生|せんせい}と つなぎます。つながったら、そのまま{提出|ていしゅつ}できます。')}</p>}
                    {host.why && WHY[host.why] && <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-bold leading-loose">{furi(WHY[host.why])}</p>}
                    <label className="block text-slate-800 font-bold leading-loose">
                        {furi(`{先生|せんせい}の{画面|がめん}に 出ている あいことば（${ROOM_CODE_LENGTH}{文字|もじ}）`)}
                        {/* inputMode="url" … 画面のキーボードを、はじめから英字で出す */}
                        <input data-first type="text" inputMode="url" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false}
                            value={raw === null ? formatRoomCode(code) : raw} onChange={e => type(e.target.value, e.nativeEvent.isComposing)} onCompositionEnd={e => type(e.target.value, false)} aria-label="あいことば"
                            className="field mt-1 !min-h-[64px] text-center text-2xl sm:text-3xl font-mono font-bold tracking-[0.12em]" placeholder="ABC23-KM7PQ" />
                    </label>
                    {kana && <p role="alert" className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-bold leading-loose">{furi('ひらがなでは {入|はい}りません。キーボードの「英数」や「ABC」を おして、{英語|えいご}の{文字|もじ}で {入|い}れてください。')}</p>}
                    <p className="text-sm text-slate-700 leading-loose">
                        {furi('{小|ちい}さい{文字|もじ}でも、「-」が なくても だいじょうぶ。')}<b>0 と O、1 と I と L は {furi('{使|つか}いません')}。</b>
                        {!ready && <span className="ml-1 text-orange-900 font-bold">あと {ROOM_CODE_LENGTH - code.length} {furi('{文字|もじ}')}</span>}
                    </p>
                    <Btn tone="main" type="submit" disabled={!ready} className="w-full !min-h-[52px] text-lg">つなぐ</Btn>
                    {forSubmit && <p className="pt-3 border-t border-slate-200 text-sm text-slate-700 leading-loose">
                        {furi('つながらないときは、ファイルにして {先生|せんせい}に わたせます。')}
                        <Btn icon="bi-download" onClick={onExport} className="w-full mt-1">ファイルに する</Btn>
                    </p>}
                </form>
            )}
        </Modal>
    );
};

/* ---- 先生の側 ---- */
const QrCode = ({ text, className }) => {
    const { size, d } = useMemo(() => {
        const q = window.makeQr(text);
        let path = '';
        for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.get(x, y)) path += `M${x} ${y}h1v1h-1z`;
        return { size: q.size, d: path };
    }, [text]);
    return (
        <svg viewBox={`-4 -4 ${size + 8} ${size + 8}`} shapeRendering="crispEdges" role="img" aria-label="つなぐための二次元コード" className={className}>
            <rect x="-4" y="-4" width={size + 8} height={size + 8} fill="#fff" /><path d={d} fill="#000" />
        </svg>
    );
};
/** 児童に配るリンク。開くと、あいことばが入った「先生と つなぐ」が出る */
const roomLink = (code) => `${window.location.origin}${window.location.pathname}#room=${code}`;
/** リンクで開いたときの、あいことば（読んだら、アドレスからは消す。お気に入りに、前の授業のものが残らないように） */
const takeRoomFromLink = () => {
    const m = /^#room=([A-Za-z0-9-]+)$/.exec(window.location.hash || ''), code = m ? normalizeRoomCode(m[1]) : '';
    if (m) window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return code.length === ROOM_CODE_LENGTH ? code : '';
};
const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* 許可が無い・http で開いている */ }
    const a = document.createElement('textarea');
    a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { /* 使えないブラウザ */ }
    a.remove();
    return ok;
};

/** 教室のスクリーンに、あいことばを大きく映す */
const RoomBoard = ({ code, opening, stuck, count, theme, onStop, onClose, toast }) => {
    const link = roomLink(code), root = useRef(null);
    useEffect(() => { if (root.current) root.current.focus(); const k = (e) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
    return (
        <div ref={root} role="dialog" aria-modal="true" aria-label="あいことばを大きく映す" tabIndex={-1} className="fixed inset-0 z-[110] bg-white flex flex-col p-4 sm:p-8 overflow-auto no-print outline-none">
            <div className="flex items-start gap-3">
                <p className="flex-1 min-w-0 text-xl sm:text-3xl font-bold text-slate-900 leading-relaxed">{stuck ? '部屋を開けていません' : theme || <>「{furi('{先生|せんせい}と つなぐ')}」を おして、この あいことばを 入れましょう</>}</p>
                <Btn icon="bi-x-lg" label="閉じる" onClick={onClose} className="shrink-0" />
            </div>
            <div className="board flex-1 flex flex-col items-center justify-center gap-6 py-4">
                <div className="text-center">
                    {theme && !stuck && <p className="mb-2 text-lg sm:text-2xl font-bold text-slate-700">「{furi('{先生|せんせい}と つなぐ')}」を おして、あいことばを 入れましょう</p>}
                    <p className={`board-code font-mono font-bold leading-none whitespace-nowrap ${opening ? 'text-slate-500' : 'text-orange-900'}`}>{formatRoomCode(code)}</p>
                    {opening && !stuck && <p role="status" className="mt-3 text-lg font-bold text-slate-700"><i className="bi bi-arrow-repeat inline-block mr-2 animate-spin" aria-hidden="true"></i>部屋を開いています…</p>}
                    {stuck && <div role="alert" className="mt-4 mx-auto max-w-xl p-4 rounded-2xl bg-rose-50 border border-rose-300 text-left text-rose-950 leading-relaxed">
                        <p className="font-bold"><i className="bi bi-exclamation-triangle-fill mr-2" aria-hidden="true"></i>つなぐためのサーバー（0.peerjs.com）に届きません。</p>
                        <p className="mt-2">インターネットにつながっているか、学校のネットワークがこのサーバーを止めていないか、たしかめてください。届くまで、つづけてためしています。</p>
                        <p className="mt-2">つながらないときは、児童は「提出する」の中の「ファイルに する」、先生は「設定」の中の「控え・児童のファイルを読みこむ」で、受けわたしができます。</p>
                        <Btn onClick={onStop} className="mt-3">開くのをやめる</Btn>
                    </div>}
                    {!stuck && <p className="mt-5 text-base sm:text-xl text-slate-700">0 と O、1 と I と L は使っていません</p>}
                </div>
                {!stuck && <div className="text-center shrink-0">
                    <QrCode text={link} className="board-qr mx-auto border border-slate-300 rounded-xl" />
                    <p className="mt-2 text-base sm:text-lg font-bold text-slate-700">カメラで 読みとっても つなげます</p>
                </div>}
            </div>
            {!stuck && <div className="flex flex-wrap items-center justify-center gap-4">
                <p className="text-2xl sm:text-3xl font-bold text-emerald-800" role="status"><i className="bi bi-people-fill mr-2" aria-hidden="true"></i>{count}人 つながっています</p>
                <Btn icon="bi-copy" onClick={async () => toast(await copyText(link) ? 'つなぐためのリンクをコピーしました。クラスルームなどに貼れます' : 'コピーできませんでした', 'info')}>リンクをコピー</Btn>
            </div>}
        </div>
    );
};

const GOALS = [0, 100, 200, 300, 400, 600, 800, 1200, 1600];
/** めあての字数をえらぶ。0 は「なし」 */
const GoalPicker = ({ value, onChange, plain }) => {
    const [own, setOwn] = useState(value && !GOALS.includes(value) ? String(value) : '');
    return (
        <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
                {GOALS.map(n => <Btn key={n} aria-pressed={value === n} onClick={() => { setOwn(''); onChange(n); }} className="flex-1 !min-w-[84px] !px-1 whitespace-nowrap">{n ? `${n}${plain ? '字' : ''}` : 'なし'}</Btn>)}
            </div>
            <label className="flex items-center gap-2 text-slate-700 font-bold">
                {plain ? 'ほかの字数' : furi('ほかの{字数|じすう}')}
                <input type="number" inputMode="numeric" min="1" max="20000" value={own} onChange={e => { setOwn(e.target.value); onChange(normalizeSettings({ goal: e.target.value }).goal); }} className="field !w-28" />
                字
            </label>
        </div>
    );
};

/** お題・めあて・用紙を、つながっている児童みんなに配る */
const ClassModal = ({ isOpen, onClose, info, settings, count, onSend }) => {
    const [form, setForm] = useState(info);
    useEffect(() => { if (isOpen) setForm(info); }, [isOpen]); // eslint-disable-line
    const paper = form.paper;
    const set = (v) => setForm(f => ({ ...f, ...v }));
    return (
        <Modal isOpen={isOpen} onClose={onClose} title="クラスへ配る（お題・めあて・用紙）" maxWidth="max-w-lg" foot={<>
            <Btn onClick={() => { const none = normalizeClassInfo(null); setForm(none); onSend(none); onClose(); }} className="flex-1">配るのをやめる</Btn>
            <Btn tone="red" onClick={() => { onSend(normalizeClassInfo(form)); onClose(); }} className="flex-1">{count > 0 ? `${count}人に配る` : 'これで配る'}</Btn>
        </>}>
            <div className="space-y-5">
                <label className="block font-bold text-slate-800">お題・お知らせ（児童の画面の上に出ます）
                    <textarea data-first rows={2} maxLength={200} value={form.theme} onChange={e => set({ theme: e.target.value })} placeholder="例：いちばん心に残ったことを、くわしく書こう" className="field mt-1 leading-relaxed" />
                </label>
                <div><p className="font-bold text-slate-800 mb-1">めあての字数</p><GoalPicker value={form.goal} onChange={goal => set({ goal })} plain /></div>
                <div>
                    <label className="flex items-center gap-3 min-h-[48px] font-bold text-slate-800 cursor-pointer">
                        <input type="checkbox" checked={!!paper} onChange={e => set({ paper: e.target.checked ? { charsPerLine: settings.charsPerLine, kinsokuMode: settings.kinsokuMode } : null })} className="w-6 h-6 accent-rose-700" />
                        用紙を、みんな同じにする
                    </label>
                    {paper && <div className="mt-2"><PaperChoice value={paper} onChange={v => set({ paper: { ...paper, ...v } })} plain /></div>}
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">あとからつないだ児童にも、同じものが届きます。</p>
            </div>
        </Modal>
    );
};
