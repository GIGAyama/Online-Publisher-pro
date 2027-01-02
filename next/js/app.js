/* 生成物。手で編集しない（npm run build:next で作り直す） */
const str = (v, n) => typeof v === 'string' ? n ? v.slice(0, n) : v : '';
const pickOf = (list, v) => list.includes(v) ? v : list[0];
const whole = (v, low, high, other) => {
  const n = Math.round(Number(v));
  return n >= low && n <= high ? n : other;
};
const listOfThings = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && !Array.isArray(x)) : [];
const TEXT_MAX = 60000,
  LINES_MAX = 2000;
const capText = v => {
  const s = str(v, TEXT_MAX);
  let n = 0;
  return s.split('\n', LINES_MAX + 2).length <= LINES_MAX + 1 ? s : s.replace(/\n/g, () => ++n > LINES_MAX ? '' : '\n');
};
const WORDS_MAX = 2000;
const PIC_MAX = 10;
const PIC_SIZES = ['m', 's', 'l', 'full'];
const PIC_SHAPES = ['rectangle', 'rounded', 'circle', 'blob', 'rhombus', 'star', 'octagon', 'ticket'];
const isPicId = v => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
const normalizePics = raw => {
  const ids = new Set();
  return listOfThings(raw).filter(p => isPicId(p.pic)).slice(0, PIC_MAX).map((p, i) => {
    let id = str(p.id).slice(0, 40) || `p${i}`;
    while (ids.has(id)) id += '-';
    ids.add(id);
    return {
      id,
      pic: p.pic,
      page: whole(p.page, 1, 99, 1),
      size: pickOf(PIC_SIZES, p.size),
      shape: pickOf(PIC_SHAPES, p.shape),
      words: str(p.words).slice(0, 80),
      w: whole(p.w, 1, 8000, 4),
      h: whole(p.h, 1, 8000, 3)
    };
  });
};
const BOOK_COLORS = ['orange', 'red', 'yellow', 'green', 'sky', 'navy', 'purple', 'brown'];
const BOOK_TEXTS = ['m', 'l', 's'];
const normalizeBook = raw => {
  const b = raw && typeof raw === 'object' ? raw : {},
    out = {
      color: pickOf(BOOK_COLORS, b.color),
      text: pickOf(BOOK_TEXTS, b.text)
    };
  return out.color === BOOK_COLORS[0] && out.text === BOOK_TEXTS[0] ? null : out;
};
const bookOf = d => normalizeBook(d && d.book) || {
  color: BOOK_COLORS[0],
  text: BOOK_TEXTS[0]
};
const normalizePub = raw => raw && typeof raw === 'object' && str(raw.id) && Number(raw.at) > 0 ? {
  id: str(raw.id, 60),
  at: Number(raw.at),
  ...(str(raw.seen) ? {
    seen: str(raw.seen, 40)
  } : {})
} : null;
const VOICE_MAX = 200;
const VOICES_MAX = 300;
const normalizeVoices = raw => {
  const ids = new Set();
  return listOfThings(raw).filter(v => str(v.text).trim() && str(v.id) && !ids.has(v.id) && ids.add(v.id)).slice(-VOICES_MAX).map(v => {
    const out = {
      id: v.id.slice(0, 60),
      name: str(v.name).trim().slice(0, 40),
      text: str(v.text).trim().slice(0, VOICE_MAX),
      at: Number(v.at) > 0 ? Number(v.at) : 0,
      ok: v.ok === true
    };
    if (str(v.from)) out.from = v.from.slice(0, 60);
    if (str(v.also)) out.also = v.also.slice(0, 40);
    return out;
  });
};
const normalizeDropped = raw => Array.isArray(raw) ? Array.from(new Set(raw.filter(x => str(x)).map(x => x.slice(0, 60)))).slice(-VOICES_MAX) : [];
const SAY_RULES = ['check', 'now', 'off'];
const normalizeLibraryRule = raw => {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    say: pickOf(SAY_RULES, s.say),
    names: s.names !== false
  };
};
const TEACHER_DB_KEY = 'shuppan_pro_teacher_db_v1';
const STUDENT_DB_KEY = 'shuppan_pro_student_db_v1';
const CLIENT_ID_KEY = 'shuppan_pro_client_id_v1';
const SETTINGS_KEY = 'shuppan_pro_settings_v1';
const AUTOSAVE_KEY = 'shuppan_pro_autosave_v1';
const READ_RECEIPTS_KEY = 'shuppan_pro_read_receipts_v1';
const HISTORY_KEY = 'shuppan_pro_history_v1';
const PHRASES_KEY = 'shuppan_pro_phrases_v1';
const CLASS_KEY = 'shuppan_pro_class_v1';
const LIBRARY_KEY = 'shuppan_pro_library_v1';
const ROOM_KEY = 'shuppan_pro_room';
const JOIN_KEY = 'shuppan_pro_join';
const MODE_KEY = 'shuppan_pro_mode';
const LIBRARY_OPEN_KEY = 'shuppan_pro_library_open';
const SEEN_KEY = 'shuppan_pro_seen';
const KINSOKU = ['school', 'oidashi', 'burasagari'];
const TEXT_SIZES = ['m', 'l', 'xl'];
const DEFAULT_SETTINGS = {
  charsPerLine: 20,
  kinsokuMode: 'school',
  goal: 0,
  textSize: 'm',
  voiceRate: 1
};
const DRAFT_STATUSES = ['draft', 'submitted', 'rework', 'completed', 'returned'];
const RETURNED_STATUSES = ['rework', 'completed', 'returned'];
const STAMPS = ['hanamaru', 'sakura', 'star', 'seen'];
const TEACHER_PASS_HASH_KEY = 'shuppan_pro_teacher_password_hash';
const sha256Hex = async text => {
  const c = window.crypto;
  if (!c || !c.subtle) {
    throw new Error('この環境ではパスワードを安全に保存できません。https で開いてください。');
  }
  const buf = await c.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
};
const hasTeacherPassword = () => !!localStorage.getItem(TEACHER_PASS_HASH_KEY);
const uuid = () => {
  const c = window.crypto || window.msCrypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = bytes[6] & 0x0f | 0x40;
  bytes[8] = bytes[8] & 0x3f | 0x80;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};
const safeParse = (raw, fallback) => {
  if (raw === null || raw === undefined) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch (e) {
    return fallback;
  }
};
const TIMES = ['deletedAt', 'returnedAt', 'teacherAt', 'shelfAt', 'pubAt', 'gotAt', 'updatedTimestamp'],
  isTime = v => typeof v === 'number' && v >= 0 && v <= 8.64e15;
const normalizeDraft = raw => {
  const d = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const memo = d.memo && typeof d.memo === 'object' ? {
    a: str(d.memo.a),
    b: str(d.memo.b),
    c: str(d.memo.c)
  } : undefined;
  const out = {
    ...d,
    id: typeof d.id === 'string' && d.id ? d.id : uuid(),
    title: str(d.title),
    class: str(d.class),
    name: str(d.name),
    content: str(d.content),
    status: DRAFT_STATUSES.includes(d.status) ? d.status : 'draft',
    correction: typeof d.correction === 'string' ? d.correction : d.correction && typeof d.correction === 'object' ? JSON.stringify(d.correction) : '',
    note: str(d.note),
    stamp: STAMPS.includes(d.stamp) ? d.stamp : '',
    checks: Array.isArray(d.checks) ? d.checks.filter(x => typeof x === 'string') : []
  };
  if (memo && (memo.a || memo.b || memo.c)) out.memo = memo;else delete out.memo;
  if (d.paper && typeof d.paper === 'object') out.paper = paperOf(d.paper);else delete out.paper;
  for (const [k, tidy] of [['pics', normalizePics], ['book', normalizeBook], ['pub', normalizePub], ['voices', normalizeVoices], ['dropped', normalizeDropped]]) {
    const v = tidy(d[k]);
    if (v && (v.length !== 0 || k === 'voices' && Array.isArray(d[k]))) out[k] = v;else delete out[k];
  }
  for (const k of TIMES) if (!isTime(out[k])) delete out[k];
  for (const k of ['returnedText', 'clientId', 'fileFrom', 'sourceId', 'elsewhere']) if (typeof out[k] !== 'string') delete out[k];
  if (!Number.isInteger(out.returnedNo)) delete out.returnedNo;
  return out;
};
const COMES = ['id', 'title', 'class', 'name', 'content', 'status', 'correction', 'note', 'stamp', 'checks', 'memo', 'paper', 'pics', 'book', 'pub', 'voices', 'dropped', 'returnedText', 'returnedNo', 'clientId', 'fileFrom', 'sourceId', 'updatedAt', 'sample', ...TIMES];
const admitDraft = raw => {
  const d = normalizeDraft(raw && typeof raw === 'object' ? Object.fromEntries(COMES.filter(k => k in raw).map(k => [k, raw[k]])) : null),
    cut = (k, n) => {
      if (d[k] !== undefined) d[k] = str(d[k], n);
    };
  for (const [k, n] of [['id', 200], ['title', 200], ['class', 60], ['name', 60], ['note', WORDS_MAX], ['clientId', 200], ['fileFrom', 200], ['sourceId', 200], ['updatedAt', 40]]) cut(k, n);
  for (const k of ['content', 'returnedText']) if (d[k] !== undefined) d[k] = capText(d[k]);
  if (d.correction.length > TEXT_MAX * 5) d.correction = '';
  if (d.memo) d.memo = {
    a: d.memo.a.slice(0, 2000),
    b: d.memo.b.slice(0, 2000),
    c: d.memo.c.slice(0, 2000)
  };
  d.checks = d.checks.slice(0, 40).map(x => x.slice(0, 40));
  if (d.sample !== true) delete d.sample;
  return d;
};
const createEmptyDraft = () => normalizeDraft({
  id: uuid()
});
const hasWriting = d => !!(d && (d.content.trim() || d.title.trim() || d.memo || d.pics));
const normalizeSettings = raw => {
  const s = raw && typeof raw === 'object' ? raw : {};
  const goal = Math.round(Number(s.goal));
  return {
    charsPerLine: s.charsPerLine === 15 ? 15 : 20,
    kinsokuMode: KINSOKU.includes(s.kinsokuMode) ? s.kinsokuMode : DEFAULT_SETTINGS.kinsokuMode,
    goal: goal > 0 && goal <= 20000 ? goal : 0,
    textSize: TEXT_SIZES.includes(s.textSize) ? s.textSize : 'm',
    voiceRate: [0.7, 1].includes(s.voiceRate) ? s.voiceRate : 1
  };
};
const paperOf = s => {
  const n = normalizeSettings(s);
  return {
    charsPerLine: n.charsPerLine,
    kinsokuMode: n.kinsokuMode
  };
};
const addHistory = (list, item) => {
  const same = (k, x) => JSON.stringify(x[k]) === JSON.stringify(item[k]);
  const all = (Array.isArray(list) ? list : []).filter(x => x && typeof x.text === 'string' && !(x.id === item.id && x.text === item.text && (!x.pics || ['title', 'pics', 'book'].every(k => same(k, x)))));
  const out = [],
    per = {},
    seen = {};
  let sum = 0;
  for (const x of item.text.trim() || item.pics && item.pics.length ? [item, ...all] : all) {
    const first = x.elsewhere && !seen[x.id];
    if (first) seen[x.id] = true;else per[x.id] = (per[x.id] || 0) + 1;
    sum += x.text.length;
    if ((first || per[x.id] <= 10) && out.length < 60 && sum <= 120000) out.push(x);
  }
  return out;
};
const normalizeClassInfo = raw => {
  const s = raw && typeof raw === 'object' ? raw : {};
  const goal = normalizeSettings(s).goal;
  return {
    theme: typeof s.theme === 'string' ? s.theme.slice(0, 200) : '',
    goal,
    paper: s.paper && typeof s.paper === 'object' ? paperOf(s.paper) : null
  };
};
const save = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
};
const load = (key, fallback) => {
  try {
    return safeParse(localStorage.getItem(key), fallback);
  } catch (e) {
    return fallback;
  }
};
const tabSet = (key, value) => {
  try {
    if (value === null) sessionStorage.removeItem(key);else sessionStorage.setItem(key, value);
  } catch (e) {}
};
const tabGet = key => {
  try {
    return sessionStorage.getItem(key);
  } catch (e) {
    return null;
  }
};
const timeAfter = last => Math.min(8.64e15, Math.max(Date.now(), (last || 0) + 1));
const stampTime = d => ({
  updatedAt: new Date().toLocaleString('ja-JP'),
  updatedTimestamp: timeAfter(d.updatedTimestamp)
});
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 10;
const PEER_ID_PREFIX = 'shuppan-pro-';
const generateRoomCode = () => {
  const n = ROOM_CODE_ALPHABET.length;
  const bytes = new Uint32Array(ROOM_CODE_LENGTH);
  const c = window.crypto;
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);else for (let i = 0; i < ROOM_CODE_LENGTH; i++) bytes[i] = Math.floor(Math.random() * 4294967296);
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += ROOM_CODE_ALPHABET[bytes[i] % n];
  return code;
};
const normalizeRoomCode = raw => String(raw || '').normalize('NFKC').toUpperCase().split('').filter(ch => ROOM_CODE_ALPHABET.indexOf(ch) >= 0).join('').slice(0, ROOM_CODE_LENGTH);
const formatRoomCode = code => {
  const c = normalizeRoomCode(code);
  return c.length > 5 ? `${c.slice(0, 5)}-${c.slice(5)}` : c;
};
const peerIdForRoomCode = code => PEER_ID_PREFIX + normalizeRoomCode(code);
const MARKS_MAX = 500;
const tidyMark = (x, i) => {
  const at = v => Number.isInteger(v) && v >= 0 ? v : 0,
    start = at(x.start);
  return {
    id: str(x.id, 60) || `m${i}`,
    start,
    end: Math.max(start, at(x.end)),
    comment: str(x.comment, WORDS_MAX),
    originalText: str(x.originalText, 2000),
    status: x.status === 'resolved' ? 'resolved' : 'active',
    ...(['fix', 'ask', 'good'].includes(x.kind) ? {
      kind: x.kind
    } : {})
  };
};
const parseCorrectionData = (raw, fallbackText) => {
  let parsed = raw;
  while (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch (e) {
      break;
    }
  }
  if (!parsed) return {
    baseText: fallbackText || '',
    items: []
  };
  const real = list => list.filter(x => x && typeof x === 'object').slice(0, MARKS_MAX).map(tidyMark);
  if (Array.isArray(parsed)) return {
    baseText: fallbackText || '',
    items: real(parsed)
  };
  if (Array.isArray(parsed.items)) return {
    baseText: typeof parsed.baseText === 'string' && parsed.baseText || fallbackText || '',
    items: real(parsed.items)
  };
  return {
    baseText: fallbackText || '',
    items: []
  };
};
const diffTexts = (before, now) => {
  const dmp = new window.diff_match_patch(),
    a = splitChars(before),
    b = splitChars(now),
    list = [],
    code = new Map();
  const pack = chars => chars.map(c => {
    if (!code.has(c)) {
      list.push(c);
      code.set(c, String.fromCharCode(list.length));
    }
    return code.get(c);
  }).join('');
  const plain = a.length === before.length && b.length === now.length;
  const diffs = plain ? dmp.diff_main(before, now) : dmp.diff_main(pack(a), pack(b));
  dmp.diff_cleanupSemantic(diffs);
  return diffs.map(([op, text]) => [op, plain ? text : text.split('').map(c => list[c.charCodeAt(0) - 1]).join('')]);
};
const mapIndex = (index, diffs, isEnd = false) => {
  if (typeof index !== 'number') return 0;
  let oldIndex = 0;
  let newIndex = 0;
  for (let i = 0; i < diffs.length; i++) {
    const [type, text] = diffs[i];
    const len = text.length;
    if (type === 0) {
      if (oldIndex + len > index || isEnd && oldIndex + len === index) return newIndex + (index - oldIndex);
      oldIndex += len;
      newIndex += len;
    } else if (type === -1) {
      if (oldIndex + len > index) return newIndex;
      oldIndex += len;
    } else if (type === 1) {
      newIndex += len;
    }
  }
  return newIndex;
};
const getAdjustedCorrections = (baseText, currentContent, items) => {
  const safeItems = Array.isArray(items) ? items : [];
  if (!baseText || safeItems.length === 0 || baseText === (currentContent || '')) return safeItems;
  if (typeof window === 'undefined' || typeof window.diff_match_patch !== 'function') return safeItems;
  try {
    const diffs = diffTexts(baseText, currentContent || '');
    return safeItems.map(item => {
      if (typeof item.start !== 'number' || typeof item.end !== 'number') return item;
      const newStart = mapIndex(item.start, diffs);
      const newEnd = mapIndex(item.end, diffs, true);
      if (Number.isNaN(newStart) || Number.isNaN(newEnd)) return item;
      return {
        ...item,
        start: newStart,
        end: Math.max(newStart, newEnd)
      };
    });
  } catch (error) {
    return safeItems;
  }
};
const marksOf = draft => {
  const pc = parseCorrectionData(draft?.correction, draft?.content);
  return getAdjustedCorrections(pc.baseText, draft?.content || '', pc.items).map((x, i) => ({
    x,
    i
  })).sort((a, b) => (a.x.start || 0) - (b.x.start || 0) || a.i - b.i).map(({
    x
  }, i) => ({
    ...x,
    kind: kindOf(x),
    no: i + 1
  }));
};
const cleanComment = c => String(c || '').replace('【AI】', '');
const kindOf = x => x && (x.kind === 'good' || x.kind === 'ask') ? x.kind : 'fix';
const endOf = cell => cell.idx + cell.c.length + (cell.tail || '').length;
const marksAt = (list, cell, isTeacher) => cell.idx === null ? [] : list.filter(m => m.start < endOf(cell) && m.end > cell.idx && m.end > m.start && (isTeacher || m.status !== 'resolved')).sort((a, b) => a.end - a.start - (b.end - b.start));
const correctionAt = (list, cell, isTeacher, on) => {
  const all = marksAt(list, cell, isTeacher),
    top = all[0];
  return all.find(m => m.id === on && m.end - m.start === top.end - top.start) || top || null;
};
const SEGMENTER = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ja', {
  granularity: 'grapheme'
}) : null;
const splitChars = s => {
  if (!/[\ud800-\udfff\u200d\ufe00-\ufe0f\u0300-\u036f\u3099\u309a]/.test(s)) return s.split('');
  return SEGMENTER ? Array.from(SEGMENTER.segment(s), x => x.segment) : Array.from(s);
};
const NO_START = new Set(['、', '。', '」', '』', '）', 'っ', 'ゃ', 'ゅ', 'ょ', 'ッ', 'ャ', 'ュ', 'ョ', 'ー', ',', '.', ']', '}', '>', 'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ', 'ァ', 'ィ', 'ゥ', 'ェ', 'ォ', 'ヮ', 'ヵ', 'ヶ', '・', '？', '！', '‼', '⁇', '々']);
const NO_START_SCHOOL = new Set(['、', '。', '，', '．', ',', '.', '」', '』', '）', ')', '】', '〕', '］', '}', '〉', '》', '？', '！', '?', '!', '‼', '⁇', '⁉']);
const NO_END = new Set(['「', '『', '（', '(', '[', '{', '<', '【', '〔', '［']);
const PAIRS = new Set(['。」', '。』', '。）', '、」', '、』', '、）', '！』', '！」', '？』', '？」']);
const linesPerPageOf = charsPerLine => charsPerLine === 20 ? 20 : 16;
const parseGenkoPaper = (title, className, name, content, settings) => {
  const chars = settings.charsPerLine;
  const mode = settings.kinsokuMode;
  const lines = [];
  const createEmptyLine = () => Array(chars).fill({
    c: '',
    idx: null
  });
  const titleParas = (title || '').split('\n');
  titleParas.forEach(p => {
    if (!p && lines.length === 0) return;
    let line = createEmptyLine();
    let cursor = 2;
    splitChars(p).forEach(char => {
      if (cursor >= chars) {
        lines.push(line);
        line = createEmptyLine();
        cursor = 0;
      }
      line[cursor++] = {
        c: char,
        idx: null
      };
    });
    lines.push(line);
  });
  if (lines.length === 0 && !title) lines.push(createEmptyLine());
  const both = splitChars(`${className || ''} ${name || ''}`.trim());
  for (const part of both.length < chars ? [both] : [className, name].map(x => splitChars((x || '').trim()))) {
    for (let k = 0; k < part.length; k += chars) {
      const line = createEmptyLine(),
        row = part.slice(k, k + chars),
        start = Math.max(0, chars - row.length - 1);
      row.forEach((char, i) => {
        line[start + i] = {
          c: char,
          idx: null
        };
      });
      lines.push(line);
    }
  }
  const head = lines.length;
  const paras = [];
  let used = head;
  let charGlobalIndex = 0;
  (content || '').split('\n').forEach(p => {
    paras.push({
      at: charGlobalIndex,
      line: lines.length
    });
    if (p === '') {
      lines.push(createEmptyLine());
      charGlobalIndex++;
      return;
    }
    const pChars = splitChars(p);
    let line = [];
    let i = 0;
    let at = charGlobalIndex;
    const next = () => {
      const pair = i < pChars.length - 1 ? pChars[i] + pChars[i + 1] : '';
      return PAIRS.has(pair) ? {
        char: pair,
        step: 2
      } : {
        char: pChars[i],
        step: 1
      };
    };
    const take = ({
      char,
      step
    }, to) => {
      to.push({
        c: char,
        idx: at
      });
      at += char.length;
      i += step;
    };
    while (i < pChars.length) {
      const cur = next();
      if (line.length === chars - 1 && NO_END.has(cur.char.charAt(0))) {
        line.push({
          c: '',
          idx: null
        });
        lines.push(line);
        line = [];
      }
      take(cur, line);
      if (line.length >= chars) {
        if (mode === 'oidashi') {
          if (i < pChars.length && NO_START.has(next().char.charAt(0))) {
            const kicked = line.pop();
            line.push({
              c: '',
              idx: null
            });
            lines.push(line);
            line = [kicked];
            continue;
          }
        } else {
          const out = mode === 'burasagari',
            bad = out ? NO_START : NO_START_SCHOOL,
            extra = [];
          while (i < pChars.length && extra.length < 2 && bad.has(next().char.charAt(0))) take(next(), extra);
          if (extra.length) line[chars - 1] = {
            ...line[chars - 1],
            tail: extra.map(x => x.c).join(''),
            out
          };
        }
        lines.push(line);
        line = [];
      }
    }
    if (line.length > 0) {
      while (line.length < chars) line.push({
        c: '',
        idx: null
      });
      lines.push(line);
    }
    if (/\S/.test(p)) used = lines.length;
    charGlobalIndex += p.length + 1;
  });
  if (lines.length === 0) lines.push(createEmptyLine());
  return {
    lines,
    head,
    paras,
    used
  };
};
const cellOf = ({
  lines,
  head,
  paras
}, at, chars) => {
  let k = 0;
  while (k + 1 < paras.length && paras[k + 1].at <= at) k++;
  if (!paras[k]) return {
    line: head,
    row: 0
  };
  let last = null;
  for (let l = paras[k].line; l < (paras[k + 1] ? paras[k + 1].line : lines.length); l++) for (let r = 0; r < lines[l].length; r++) {
    if (lines[l][r].idx === null) continue;
    if (endOf(lines[l][r]) > at) return {
      line: l,
      row: r
    };
    last = {
      line: l,
      row: r
    };
  }
  if (!last) return {
    line: paras[k].line,
    row: 0
  };
  return last.row + 1 < chars ? {
    line: last.line,
    row: last.row + 1
  } : {
    line: last.line + 1,
    row: 0
  };
};
const placeOf = ({
  lines,
  paras
}, line, row, length) => {
  const cells = lines[line];
  if (!cells) return length;
  if (cells[row] && cells[row].idx !== null) return cells[row].idx;
  for (let r = Math.min(row, cells.length) - 1; r >= 0; r--) if (cells[r].idx !== null) return endOf(cells[r]);
  const p = paras.find(x => x.line === line);
  return p ? p.at : length;
};
const upright = c => /[!-~]/.test(c) ? c.replace(/[!-~]/g, x => String.fromCharCode(x.charCodeAt(0) + 0xfee0)) : c;
const countChars = content => splitChars((content || '').replace(/[\s　]/g, '')).length;
const sheetsOf = (used, perPage) => ({
  sheets: Math.floor(used / perPage),
  rows: used % perPage
});
const sentencesOf = content => {
  const out = [];
  const re = /[^。！？!?\n]*(?:[。！？!?]+[」』）]*|\n|$)/g;
  let m;
  while ((m = re.exec(content || '')) && (m[0] || m.index < content.length)) {
    if (!m[0]) {
      re.lastIndex++;
      continue;
    }
    const lead = m[0].match(/^[\s　]*/)[0].length,
      body = m[0].replace(/[\s　]+$/, '');
    if (body.length > lead) out.push({
      start: m.index + lead,
      end: m.index + body.length
    });
  }
  return out;
};
const withDone = (items, other) => {
  const map = new Map(other.map(x => [x.id, x]));
  return items.map(x => {
    const y = map.get(x.id);
    return y && y.comment === x.comment && y.status !== x.status ? {
      ...x,
      status: y.status
    } : x;
  });
};
const ownOf = ({
  memo,
  pics,
  book,
  fileFrom
}) => ({
  memo,
  pics,
  book,
  fileFrom
});
const later = (a, b) => Math.max(a || 0, b || 0) || undefined;
const isFresh = (mine, theirs) => RETURNED_STATUSES.includes(theirs.status) && (!theirs.returnedAt || theirs.returnedAt > (mine.returnedAt || 0));
const written = d => d.updatedTimestamp || 0;
const penTime = d => Math.max(d && d.teacherAt || 0, d && d.returnedAt || 0);
const teacherTime = d => Math.max(penTime(d), d && d.shelfAt || 0);
const touchTime = d => timeAfter(teacherTime(d));
const withReturnTime = d => RETURNED_STATUSES.includes(d.status) && !d.returnedAt ? {
  ...d,
  returnedAt: d.updatedTimestamp || 1
} : d;
const withTeacherTime = raw => {
  const d = withReturnTime(raw);
  return !teacherTime(d) && d.correction && parseCorrectionData(d.correction, '').items.length ? {
    ...d,
    teacherAt: d.updatedTimestamp || 1
  } : d;
};
const lastNo = (a, b) => ((b.returnedAt || 0) > (a.returnedAt || 0) ? b : a).returnedNo;
const fromTeacher = (mine, theirs) => {
  if (!mine) return {
    ...theirs,
    deletedAt: undefined
  };
  const a = parseCorrectionData(mine.correction, mine.content),
    b = parseCorrectionData(theirs.correction, theirs.content);
  const fresh = isFresh(mine, theirs);
  return {
    ...theirs,
    ...mine,
    ...ownOf(mine),
    correction: b.items.length || theirs.correction ? JSON.stringify({
      baseText: b.baseText,
      items: withDone(b.items, a.items)
    }) : '',
    note: theirs.note,
    stamp: theirs.stamp,
    pub: theirs.pub,
    voices: theirs.voices || mine.voices,
    teacherAt: theirs.teacherAt,
    shelfAt: theirs.shelfAt,
    returnedText: theirs.returnedText,
    returnedNo: lastNo(theirs, mine),
    elsewhere: theirs.elsewhere,
    returnedAt: later(mine.returnedAt, theirs.returnedAt),
    status: fresh ? theirs.status : mine.status
  };
};
const admitWork = (raw, now = Date.now()) => {
  const {
    sourceId,
    ...d
  } = admitDraft(raw);
  for (const k of ['teacherAt', 'returnedAt']) if (d[k] > now) d[k] = now;
  return raw && raw.elsewhere ? {
    ...d,
    elsewhere: str(raw.elsewhere, 20)
  } : d;
};
const admitLive = (raw, key) => {
  const d = admitWork(raw);
  return {
    ...d,
    clientId: key,
    ...(d.clientId && d.clientId !== key && {
      opened: true
    })
  };
};
const fromStudent = (mine, {
  pub,
  pubAt,
  voices,
  dropped,
  shelfAt,
  elsewhere,
  opened,
  ...theirs
}) => {
  if (!mine) return theirs;
  const other = mine.clientId && theirs.clientId && mine.clientId !== theirs.clientId && theirs.status !== 'submitted';
  if (other) {
    if (written(theirs) < written(mine)) return mine;
    if (written(theirs) === written(mine) ? opened || mine.fileFrom !== theirs.clientId : mine.status === 'submitted') return mine;
  }
  const back = mine.returnedAt || 0,
    seen = theirs.returnedAt || 0;
  const shut = mine.status === 'completed' && theirs.status !== 'submitted',
    known = seen <= back;
  if (shut && (written(theirs) !== written(mine) || !sameWork(theirs, mine, SEEN_KEYS)) && (doneApart({
    elsewhere
  }) || known && (opened || !justTyped(mine, theirs)))) return mine;
  const word = (theirs.teacherAt || 0) > (mine.teacherAt || 0) ? theirs : mine;
  let correction = theirs.correction;
  if (word === mine && mine.correction) {
    const a = parseCorrectionData(mine.correction, mine.content),
      b = parseCorrectionData(theirs.correction, theirs.content);
    correction = JSON.stringify({
      baseText: a.baseText,
      items: withDone(a.items, b.items)
    });
  }
  const still = shut && known || (mine.status === 'submitted' ? other : back > seen && theirs.status !== 'submitted');
  return {
    ...mine,
    ...theirs,
    ...ownOf(theirs),
    correction,
    note: word.note,
    stamp: word.stamp,
    teacherAt: later(mine.teacherAt, theirs.teacherAt),
    returnedAt: later(mine.returnedAt, theirs.returnedAt),
    returnedText: (word === mine && mine.correction ? mine : theirs).returnedText,
    returnedNo: lastNo(mine, theirs),
    gotAt: mine.gotAt,
    status: still ? mine.status : theirs.status
  };
};
const joinCopies = (x, y, shelves = laterShelf) => {
  const [a, b] = written(y) > written(x) ? [y, x] : [x, y],
    pen = penTime(b) > penTime(a),
    shelf = shelves(a, b);
  return pen || shelf ? {
    ...(pen ? {
      ...fromTeacher(a, b),
      gotAt: b.gotAt
    } : a),
    ...(shelf || shelfPart(a))
  } : a;
};
const joinDesk = (x, y, shelves = bothShelves) => {
  const d = joinCopies(x, y, shelves),
    [a, b] = written(y) > written(x) ? [y, x] : [x, y];
  return d.status !== a.status && (a.status === 'submitted' || d.status === 'completed' && !justTyped(b, a)) && !sawIn(b, a) ? {
    ...d,
    status: a.status
  } : d;
};
const OWN_KEYS = ['title', 'class', 'name', 'content', 'memo', 'pics', 'book'];
const signOf = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => p < q ? -1 : 1)) : x);
const numOf = text => {
  let n = 0;
  for (const c of text) n = Math.imul(n, 31) + c.codePointAt(0) | 0;
  return n;
};
const sameWork = (a, b, keys = [...OWN_KEYS, 'checks', 'status', 'correction', 'note', 'stamp', 'pub', 'voices', 'returnedAt']) => keys.every(k => a[k] === b[k] || signOf(a[k]) === signOf(b[k]));
const gapOf = (p, q) => {
  const n = Math.min(p.length, q.length);
  let i = 0,
    j = 0;
  while (i < n && p[i] === q[i]) i++;
  while (j < n - i && p[p.length - 1 - j] === q[q.length - 1 - j]) j++;
  return Math.max(p.length, q.length) - i - j;
};
const SOON = 10000,
  FEW = 60;
const justTyped = (done, next) => {
  const t = written(next) - written(done);
  return !!done.clientId && done.clientId === next.clientId && t >= 0 && t < SOON && sameWork(done, next, ['pics', 'book']) && gapOf(done.title, next.title) + gapOf(lastSeenText(done) || done.content, next.content) <= FEW;
};
const fromFile = (mine, {
  elsewhere,
  ...d
}) => {
  if (mine && !(written(d) > written(mine) || written(d) === written(mine) && mine.status === 'draft')) return joinDesk(mine, d, () => null);
  const wrote = d.status === 'draft' || d.status === 'rework' && (written(d) > (d.returnedAt || 0) || elsewhere);
  const unread = mine && mine.status === 'completed' && !(d.returnedAt > (mine.returnedAt || 0)) && !sameWork(d, mine, SEEN_KEYS);
  return fromStudent(mine, wrote || unread ? {
    ...d,
    status: 'submitted'
  } : d);
};
const bare = s => String(s || '').replace(/\s/g, '');
const samePerson = (a, b) => !!a.clientId && a.clientId === b.clientId || (bare(a.name) && bare(b.name) ? bare(a.name) === bare(b.name) : !a.clientId || !b.clientId);
const claim = (list, d) => {
  const id = d.sourceId || d.id,
    own = `${id}@${d.clientId || bare(d.name)}`,
    to = x => ({
      ...d,
      id: x,
      sourceId: id
    }),
    there = list.find(x => x.id === own);
  if (there && (!d.clientId || samePerson(there, d))) return to(own);
  const mine = list.filter(x => (x.sourceId || x.id) === id && samePerson(x, d)),
    by = f => d.clientId && mine.find(f);
  const one = by(x => x.clientId === d.clientId) || by(x => x.clientId === d.fileFrom || x.fileFrom === d.clientId) || mine.find(x => x.id === id);
  return one ? one.id === id ? d : to(one.id) : list.some(x => x.id === id) ? to(there ? `${own}@${bare(d.name)}` : own) : d;
};
const forStudent = (raw, names = true) => {
  const {
    sourceId,
    ...d
  } = withOpenVoices(raw, names);
  return sourceId ? {
    ...d,
    id: sourceId
  } : d;
};
const nameNo = d => numOf(`${d.sourceId || d.id}\n${bare(d.name)}`);
const ours = (list, me) => {
  const here = new Map(),
    count = new Map();
  for (const d of list) if ((!d.clientId || d.clientId === me) && (bare(d.name) || hasWriting(d))) {
    const n = bare(d.name);
    here.set(d.id, n);
    count.set(n, (count.get(n) || 0) + 1);
  }
  return d => {
    const name = bare(d.name),
      rest = [...count].filter(([n, c]) => c > (here.get(d.id) === n ? 1 : 0)).map(([n]) => n),
      named = rest.filter(Boolean);
    return !d.deletedAt && !!name && (named.length ? named.every(n => n === name) : !rest.length);
  };
};
const holding = (list, me) => {
  const is = ours(list, me);
  return Object.fromEntries(list.map(d => [d.id, [...(is(d) ? [nameNo(d), d.fileFrom || (d.clientId === me ? '' : d.clientId || '')] : [null, '']), penTime(d)]]));
};
const worksOf = raw => new Map(Object.entries(raw && typeof raw === 'object' ? raw : {}).slice(0, 3000).filter(([, w]) => Array.isArray(w)).map(([id, w]) => [str(id, 200), {
  no: w[0],
  from: str(w[1], 200),
  at: Number(w[2]) || 0
}]));
const timesOf = raw => new Map(Object.entries(raw).slice(0, 6000).map(([id, t]) => [str(id, 200), Number(t) || 0]));
const justLooking = (list, d, me) => !!bare(d.name) && !!d.clientId && d.clientId !== me && !ours(list, me)(d);
const forTeacher = (list, d, me) => !d.fileFrom || ours(list, me)(d) ? d : {
  ...d,
  fileFrom: undefined
};
const devicesOf = (d, list, guests, away) => {
  if (!d.clientId) return [];
  const gone = away(d.clientId);
  if (!bare(d.name) || !gone && !d.fileFrom) return [d.clientId];
  const id = d.sourceId || d.id,
    no = nameNo(d),
    more = guests.filter(g => {
      const w = g.works && g.works.get(id);
      return !!w && w.no === no && (w.from === d.clientId || d.fileFrom === g.key) && !list.some(x => x !== d && x.clientId === g.key && (x.sourceId || x.id) === id);
    });
  const to = more.find(g => g.key === d.fileFrom && !g.works.get(id).from) || gone && more.length === 1 && more[0];
  return to ? [d.clientId, to.key] : [d.clientId];
};
const lacks = (d, have, w) => teacherTime(d) > (have || 0) || !!w && penTime(d) > w.at;
const owing = (list, guests, away) => list.filter(d => d.shelfAt || RETURNED_STATUSES.includes(d.status)).flatMap(d => devicesOf(d, list, guests, away).flatMap(key => {
  const g = guests.find(x => x.key === key),
    id = d.sourceId || d.id,
    w = g && g.works && g.works.get(id);
  if (!g || !g.times) return [];
  const have = g.times.get(id) || 0,
    back = RETURNED_STATUSES.includes(d.status) && d.returnedAt > (w ? w.at : have);
  return back || (d.shelfAt || 0) > have ? [[key, d, back]] : [];
}));
const isMyWork = (list, mine, theirs, me) => !theirs.clientId || theirs.clientId === me || !!mine && bare(mine.name) === bare(theirs.name) && ours(list, me)(mine);
const SEEN_KEYS = ['title', 'content', 'pics', 'book'];
const handNo = d => numOf(signOf(SEEN_KEYS.map(k => d[k])));
const sawIn = (d, x = d) => {
  if (d.returnedNo !== undefined) return d.returnedNo === handNo(x);
  const text = lastSeenText(d) || d.content;
  return text === x.content && (text !== d.content || sameWork(x, d, SEEN_KEYS));
};
const handedIn = d => d.status === 'submitted' || (d.handed !== undefined ? d.handed === handNo(d) : (d.returnedNo !== undefined || d.returnedAt > written(d)) && sawIn(d));
const handMark = d => handedIn(d) ? handNo(d) : d.handed || 0;
const behind = (mine, done, me) => written(done) > written(mine) && (handedIn(mine) || !!mine.clientId && mine.clientId !== me);
const acceptReturn = (mine, theirs, me) => {
  const d = fromTeacher(mine, theirs),
    apart = !!mine && !sameWork(theirs, mine, SEEN_KEYS);
  const before = apart && theirs.status === 'completed' && (doneApart(mine) || isFresh(mine, theirs) && (mine.status === 'submitted' || !justTyped(theirs, mine)));
  d.elsewhere = apart && theirs.clientId && theirs.clientId !== me ? theirs.status : before ? 'before' : undefined;
  if (apart || theirs.status !== 'draft') d.handed = !apart && (theirs.status === 'submitted' || sawIn(theirs)) ? handNo(d) : handMark(mine || d);
  if (d.elsewhere && d.status === 'completed' && mine.status !== 'completed' && !behind(mine, theirs, me)) d.status = 'rework';
  return d;
};
const doneApart = d => d.elsewhere === 'completed' || d.elsewhere === 'before';
const metStatus = d => doneApart(d) ? 'completed' : d.status === 'completed' ? d.elsewhere : d.status;
const admitFile = raw => {
  const w = withReturnTime(admitDraft(raw)),
    d = {
      ...w,
      status: w.status !== 'submitted' ? w.status : w.returnedAt ? 'rework' : 'draft',
      handed: handMark(w)
    };
  if (!raw.elsewhere) return [d, d];
  const elsewhere = [...DRAFT_STATUSES, 'before'].find(x => x === raw.elsewhere);
  if (!elsewhere || !raw.seen || !str(raw.seen.clientId)) return [d, null];
  const part = x => Object.fromEntries([...SEEN_KEYS, 'clientId', 'updatedTimestamp'].map(k => [k, x[k]]));
  return [{
    ...d,
    elsewhere
  }, {
    ...d,
    ...part(admitDraft({
      ...raw,
      ...part(raw.seen)
    })),
    status: doneApart(raw) ? 'completed' : elsewhere
  }];
};
const openCopy = (mine, d, me, seen = d) => {
  if (written(d) <= written(mine) && penTime(d) > penTime(mine)) {
    if (!seen) return mine;
    const x = acceptReturn(mine, seen, me),
      sent = mine.status === 'submitted' && written(seen) <= written(mine) && !sawIn(seen, mine);
    return {
      ...x,
      status: sent ? 'submitted' : x.status,
      gotAt: d.gotAt,
      ...(laterShelf(mine, d) || shelfPart(mine))
    };
  }
  const one = joinCopies(mine, d);
  return one.status === 'completed' && mine.status === 'completed' && d.status !== 'completed' && written(d) > written(mine) && (doneApart(mine) || !sameWork(d, mine, SEEN_KEYS)) ? {
    ...one,
    status: 'rework',
    elsewhere: mine.elsewhere || 'before'
  } : one;
};
const seenBy = (mine, x, d, seen) => {
  if (!x.elsewhere) return null;
  const lead = mine ? penTime(d) - penTime(mine) || written(d) - written(mine) : 1;
  return lead > 0 ? seen : mine.elsewhere ? null : mine;
};
const twinOf = d => normalizeDraft({
  id: uuid(),
  ...Object.fromEntries(OWN_KEYS.map(k => [k, d[k]]))
});
const keepOld = (old, next, me) => {
  const have = new Set(picIdsOf(next)),
    stay = next.status === 'completed' && old.status !== 'completed' && hasWriting(old) && !sameWork(old, next, SEEN_KEYS) && !behind(old, next, me);
  return stay || !picIdsOf(old).every(id => have.has(id)) ? {
    ...twinOf(old),
    clientId: old.clientId,
    fileFrom: old.fileFrom,
    updatedTimestamp: old.updatedTimestamp,
    deletedAt: stay ? old.deletedAt : Date.now()
  } : null;
};
const lastSeenText = d => typeof d.returnedText === 'string' ? d.returnedText : parseCorrectionData(d.correction, '').baseText;
const pack = (baseText, items) => JSON.stringify({
  baseText,
  items: items.map(({
    no,
    ...x
  }) => x)
});
const editMarks = (draft, adjusted, change) => {
  const before = parseCorrectionData(draft.correction, '').baseText;
  const out = {
    ...draft,
    correction: pack(draft.content, change(adjusted)),
    teacherAt: touchTime(draft)
  };
  if (before && before !== draft.content && out.returnedText === undefined) out.returnedText = before;
  return out;
};
const giveBack = (draft, status, adjusted) => {
  const at = touchTime(draft),
    out = {
      ...draft,
      status,
      returnedAt: at,
      teacherAt: at,
      gotAt: undefined,
      returnedNo: handNo(draft)
    };
  out.correction = pack(draft.content, draft.correction ? adjusted : []);
  out.returnedText = undefined;
  return status === 'completed' && out.pub ? publish(out) : out;
};
const mergeLists = (mine, theirs, kid) => {
  const map = new Map(mine.map(d => [d.id, d]));
  let added = 0,
    renewed = 0,
    same = 0;
  for (const x of theirs) {
    const c = kid ? claim(Array.from(map.values()), x) : x,
      d = kid ? fromStudent(undefined, c) : c,
      m = map.get(d.id),
      one = !m ? d : kid && m.status !== 'draft' ? fromFile(m, c) : joinDesk(m, d);
    if (one === m) {
      same++;
      continue;
    }
    map.set(d.id, one);
    if (m) renewed++;else added++;
  }
  return {
    list: Array.from(map.values()),
    added,
    renewed,
    same
  };
};
const GONE_DAYS = 370;
class Shelf {
  constructor(key, tidy = d => d, join = joinCopies) {
    this.key = key;
    this.tidy = x => tidy(normalizeDraft(x));
    this.join = join;
    this.raw = null;
    this.base = new Map();
    this.text = new WeakMap();
    this.owed = false;
  }
  read(more = '') {
    try {
      return localStorage.getItem(this.key + more);
    } catch (e) {
      return null;
    }
  }
  parse(raw) {
    const l = safeParse(raw, []);
    return Array.isArray(l) ? l.filter(x => x && typeof x === 'object' && !Array.isArray(x)) : [];
  }
  gone() {
    const g = safeParse(this.read('_gone'), {});
    return typeof g === 'object' && !Array.isArray(g) ? g : {};
  }
  json(d) {
    let s = this.text.get(d);
    if (!s) this.text.set(d, s = JSON.stringify(d));
    return s;
  }
  load() {
    this.raw = this.read();
    this.base = new Map();
    return this.parse(this.raw).map(x => {
      const d = this.tidy(x);
      if (d.id === x.id) this.base.set(d.id, {
        raw: JSON.stringify(x),
        kept: d
      });
      return d;
    });
  }
  pull(mine) {
    const raw = this.read();
    if (raw === this.raw) return null;
    const base = this.base;
    this.raw = raw;
    this.base = new Map();
    if (raw === null) return null;
    const gone = this.gone(),
      theirs = new Map(this.parse(raw).filter(x => typeof x.id === 'string' && x.id).map(x => [x.id, x])),
      out = [],
      more = [];
    for (const m of mine) {
      const b = base.get(m.id),
        t = theirs.get(m.id),
        here = !b || b.kept !== m;
      theirs.delete(m.id);
      if (!t) {
        if (here || !gone[m.id]) {
          out.push(m);
          this.owed = true;
        }
        continue;
      }
      const text = JSON.stringify(t);
      if (b && b.raw === text) {
        out.push(m);
        this.base.set(m.id, {
          raw: text,
          kept: here ? null : m
        });
        continue;
      }
      const d = this.tidy(t),
        one = here ? this.join(m, d) : d;
      out.push(one);
      this.base.set(m.id, {
        raw: text,
        kept: one === d ? d : null
      });
    }
    for (const [id, t] of theirs) {
      const b = base.get(id),
        text = JSON.stringify(t);
      if (b && b.raw === text) {
        this.base.set(id, {
          raw: text,
          kept: null
        });
        continue;
      }
      const d = this.tidy(t);
      more.push(d);
      this.base.set(id, {
        raw: text,
        kept: d
      });
    }
    return [...more, ...out];
  }
  save(mine) {
    const list = this.pull(mine) || mine,
      raw = `[${list.map(d => this.json(d)).join(',')}]`,
      ids = new Set(list.map(d => d.id)),
      out = Array.from(this.base.keys()).filter(id => !ids.has(id));
    const noted = this.note(out, ids);
    try {
      localStorage.setItem(this.key, raw);
    } catch (e) {
      return {
        ok: false,
        list
      };
    }
    if (!noted) this.note(out, ids);
    this.raw = raw;
    this.base = new Map(list.map(d => [d.id, {
      raw: this.json(d),
      kept: d
    }]));
    this.owed = false;
    return {
      ok: true,
      list
    };
  }
  note(out, ids) {
    const g = this.gone(),
      back = Object.keys(g).filter(id => ids.has(id));
    if (!out.length && !back.length) return true;
    for (const id of back) delete g[id];
    for (const id of out) g[id] = Date.now();
    try {
      localStorage.setItem(`${this.key}_gone`, JSON.stringify(Object.fromEntries(Object.entries(g).filter(([, at]) => Date.now() - at < GONE_DAYS * 86400000))));
      return true;
    } catch (e) {
      return false;
    }
  }
}
const particles = (() => {
  const K = '々一-龠',
    KA = `${K}ァ-ヶー`,
    SP = '[ 　]',
    H = '[ぁ-ん]';
  const WHO = 'ぼく|わたし|あたし|おれ|かれ|かのじょ|あなた|みんな|ともだち|せんせい|さん|ちゃん|くん|たち|いもうと|おとうと|かぞく|いぬ|ねこ|うさぎ';
  const THIS = 'これ|それ|あれ|どれ';
  const TIME = 'きょう|きのう|あした|こんど|つぎ|さいしょ|さいご|はじめ|ここ|そこ|あそこ|がっこう|きゅうしょく|いえ|うち|すき|なまえ|では|には|とは|からは';
  const WORK = 'しゅくだい|べんきょう|そうじ|おてつだい|りょうり|れんしゅう|なわとび|かけっこ|おにごっこ|さんぽ|しごと|けんか|かたづけ';
  const THING = `${WHO}|${THIS}|${WORK}|ほん|ごはん|おやつ|べんとう|おかし|おちゃ|みず|うた|かお|おなか|くつ|ふく|ぼうし|かばん|えんぴつ|かみ|むし|とり|さかな|やさい|くだもの|こと|もの|ところ|じ|ゆき|たね|どうぶつ|てがみ|えほん|おもちゃ|でんき|まど`;
  const PLACE = 'がっこう|こうえん|うみ|やま|かわ|いけ|もり|にわ|はたけ|たんぼ|いえ|うち|まち|むら|みせ|えき|そと|なか|おく|そば|ほう|ところ|とこ|きょうしつ|たいいくかん|としょかん|としょしつ|ゆうえんち|どうぶつえん|すいぞくかん|びょういん|かいしゃ|ほいくえん|ようちえん|こうてい|うんどうじょう|ろうか|げんかん|むこう|こちら|そちら|あちら|どちら|こっち|そっち|あっち|どっち|ここ|そこ|どこ|んち|りょこう|さんぽ|おふろ|さん|ちゃん|くん|せんせい';
  const OKURI = '考答教迎数支加植見聞覚変換代替越超燃冷生映消終構整伝与備添訴抱控衰栄据堪耐甘肥絶煮得飢憂震唱抑捕蓄貯踏喩例敢潰蹴怯癒萎捉殖増揃携凍冴戒従称讃萌萠';
  const END_O = 'なお|おお|あお|しお|かお|せお|ほお|のお|とお|さお|にお|うお|まお|みお|りお|ちお|きお|つお|ずお|るお';
  const END_E = 'ええ|まえ|いえ|ねえ|うえ|とえ|はえ|がえ|くえ|みえ|ゆえ|へえ|さえ|かえ|ちえ|こえ|おえ|ふえ|なえ|ひえ|たえ|つえ|しえ|らえ|わえ|りえ|きえ';
  const GO = '行[くきっかけこ]|い(った|って|きま|きた|くと|こう)|いか[なせれ]|来[たてまる]|きま[しす]|帰[りっるろ]|かえ(った|って|りま|る)|向[かけい]|むか(った|って|いま)|むい[たて]|出[たてかまる発]|で(かけ|ま|た|る)|入[りっる]|はい(った|って|りま)|着[いきく]|つ(いた|いて|きま)|もど(った|って|りま|る)|戻[りっる]|のぼ(った|って|りま)|登[りっる]|走[りっる]|はし(った|って|りま)|歩[いきく]|ある(いて|きま|く)|やって[きく]|つれて|連れ|はこ[びん]|運[びん]|あそび|遊び|おり[またて]|降り|下り|すす[みん]|進[みん]|とん|飛[びん]|まが(った|って|りま)|曲が';
  const V = (...w) => w.map(x => `${x}[またて]`).join('|');
  const DO = ['見(ま[しす]|た|て|る|つけ)|み(ました|ます|つけ|て[いきかも])|飲(みま|ん)|のみま|のん[だで]|読(みま|ん)|よみま|よん[だで]|よびま|呼(びま|ん)|書(きま|い)|かきま|かい[たて]|買(いま|っ)|かいま|かっ[たて]', '作(りま|っ|る)|つくりま|つくっ[たて]|使(いま|っ|う)|つかいま|つかっ[たて]|聞(きま|い)|ききま|きい[たて]|持(ちま|っ)|もちま|もって[いきか]|歌(いま|っ)|うたいま|うたっ[たて]|切(りま|っ)|きりま|取(りま|っ)|とりま', 'もらいま|もらっ[たて]|かぶりま|かぶっ[たて]|はきま|ぬぎま|ぬい[だで]|洗(いま|っ)|あらいま|あらっ[たて]|さが(しま|し[たて])|待(ちま|っ)|まちま|まって|つかまえ|けりま|けっ[たて]|たたい[たて]|やりま|やっ[たて]|がんば|ふりま|ふって|ひきま|ひい[たて]', '思い出|おもいだ|言(いま|っ)|いいま|うっ[たて]|うちま|打(ちま|っ)|おぼえ|覚え|おわら|終わら|おえ|楽しみ|たのしみ|そうじ|れんしゅう|べんきょう|てつだ(いま|っ)|手伝(いま|っ)|練習|勉強|飼(いま|っ)|たすけ|助け|見つけ|まもり|守(りま|っ)|ならべ', 'はこ[びん]|運(びま|ん)|たたみ|置(きま|い)|押(しま|し)|おしま|ひろ(いま|っ[たて])|拾(いま|っ)|つ(りま|っ[たて])|まわ(し[たて]|しま)|回し', V('食べ', 'たべ', '開け', 'あけ', '出し', 'だし', 'あげ', '見せ', 'みせ', 'すて', '育て', 'そだて', '植え', 'うえ', 'つけ', 'なげ', '投げ', '教え', 'おしえ', '入れ', 'いれ', '考え', 'かんがえ', 'かけ', 'なおし', '直し', 'しらべ', '調べ', 'おい')].join('|');
  const RULES = [['', `(?:[${KA}]|${WHO}|${TIME}|${THIS})わ`, `[、 　「『${KA}]`], ['', `(?:${WHO}|これ|それ|あれ|きょう|きのう|あした)わ`, '[うえおせそちつてとぬねのはひへほまみむもやゆよぎぐげじずぜぞでどばぶべぼぱ]'], [`${H}{2}`, '[おけげじぜそぞてでどねのばひぶべぼほむめもやゆらりれろゃゅょーち]わ', '[、 　]'], [`${H}{3}`, '[みうこきぎし]わ', '[、 　]'], ['', `(?:[ァ-ヶー]|(?![${OKURI}])[${K}]|${PLACE}|みぎ|ひだり|うえ|した|まえ|うしろ)え`, `${SP}*(?:${GO})`], [H, `(?!${END_E})${H}え`, `${SP}+(?:${GO})`], ['', `(?:[${KA}]|${THING}|[${K}][いきぎしちびみりえけげせねべめれつすむ])お`, `${SP}*(?:${DO})`], ['', `(?:${THING}|${PLACE})お`, SP], [H, `(?!${END_O})${H}お`, SP], [`${H}{2}`, `${H}お`, `${SP}+(?:${DO})`], ['^|[ 　、。「\\n]', `(?:[えてめはきひけか]|${H}{2})お`, `${SP}+(?:${DO})`], ['', `(?:[ァ-ヶー]|${WORK}|宿題|勉強|掃除|仕事|料理|練習|準備|用意|発表|旅行|電話|運動|試合|話)お`, `${SP}*(?:し(ました|ます|ています|ていま|た。|たり|て、|よう)|する)`]].map(([a, b, c]) => new RegExp(`(${a})(${b})(?=${c})`, 'g'));
  return text => {
    const ends = new Map();
    for (const re of RULES) for (const m of text.matchAll(re)) {
      const end = m.index + m[0].length;
      let start = end - m[2].length;
      for (const same of [/[々一-龠]/, /[ァ-ヶー]/]) while (start > 0 && end - start < 8 && same.test(text[start]) && same.test(text[start - 1])) start--;
      const kana = /[ぁ-ん]+$/.exec(text.slice(Math.max(0, end - 10), end));
      if (kana && kana[0].length < 10 && /^[ 　、。「\n]?$/.test(text.charAt(end - kana[0].length - 1))) start = Math.min(start, end - kana[0].length);
      if (!ends.has(end)) ends.set(end, {
        start,
        end
      });
    }
    return Array.from(ends.values()).sort((a, b) => a.start - b.start);
  };
})();
const say = (band, low, mid, high) => band === '低' ? low : band === '高' ? high ?? mid : mid;
const habits = (content, sents, band) => {
  const out = [];
  const need = say(band, 99, 6, 4);
  let run = [];
  const close = () => {
    if (run.length >= need) {
      const x = run[run.length - 1];
      out.push({
        start: x.end - x.tail.length - 1,
        end: x.end,
        comment: say(band, '', `「〜${x.tail}。」で終わる文が、${run.length}つ続いているよ。ちがう終わり方も、ためしてみよう。`, `「〜${x.tail}。」で終わる文が、${run.length}つ続いています。ちがう終わり方も、ためしてみましょう。`)
      });
    }
    run = [];
  };
  for (const x of sents) {
    const m = !x.talk && !/[「『」』]/.test(x.s) && /(ました|でした|ます|です|だった|した|った|だ|る)。$/.exec(x.s);
    if (!m) {
      close();
      continue;
    }
    if (run.length && run[0].tail !== m[1]) close();
    run.push({
      ...x,
      tail: m[1]
    });
  }
  close();
  for (const [re, name, low, mid, high] of [[/(と)?(思|おも)いました/g, '思いました', 'どんな気もちだったか、ほかのことばも さがしてみよう。', 'どんな気持ちだったか、ほかの言い方もさがしてみよう。', 'どんな気持ちだったのか、ほかの言い方もさがしてみましょう。'], [/(すごく|とても)/g, '', 'どれくらいだったか、くわしく かけるかな。', 'どれくらいだったか、くわしく書けるかな。', 'どのくらいだったのか、くわしく書けるでしょうか。']]) {
    const seen = {};
    for (const m of (content || '').matchAll(re)) {
      const key = name || m[1];
      (seen[key] = seen[key] || []).push(m);
    }
    for (const [key, list] of Object.entries(seen)) if (list.length >= 3) {
      const m = list[2];
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        comment: say(band, `「${key}」が ${list.length}回 出てきたよ。${low}`, `「${key}」が${list.length}回出てきたよ。${mid}`, `「${key}」が${list.length}回出てきます。${high}`)
      });
    }
  }
  return out;
};
const selfCheck = ({
  klass,
  content
}, R, words) => {
  const band = R.bandOf(R.gradeOf(klass)),
    sents = R.splitSentences(content || '');
  const rules = new R.Rules(words),
    out = particles(content || '').map(x => ({
      ...x,
      comment: say(band, '「くっつきの字」は、これで いいかな？　もう いちど、たしかめよう。', '言葉にくっつく字は、これでいいかな？　もう一度、たしかめよう。', '助詞の書き方は、これで正しいでしょうか。もう一度、確かめましょう。')
    }));
  const known = out.length;
  for (const x of sents) for (const h of rules.scan(x.s)) {
    if (out.slice(0, known).some(y => x.start + h.a < y.end && y.start < x.start + h.z)) continue;
    const mark = /^[、。]+$/.test(x.s.slice(h.a, h.z));
    out.push({
      start: x.start + h.a,
      end: x.start + h.z,
      comment: mark ? say(band, '「、」や「。」が、ならんでいるよ。', '「、」や「。」が、ならんでいるよ。', '「、」や「。」が、並んでいます。') : say(band, 'この字で いいかな？　こえに 出して、読みなおしてみよう。', 'この字でいいかな？　声に出して、読み直してみよう。', 'この字で正しいでしょうか。声に出して、読み直してみましょう。')
    });
  }
  for (const f of R.formChecks(content || '', sents, band)) out.push({
    start: f.start,
    end: f.end,
    comment: f.comment
  });
  out.push(...habits(content || '', sents, band));
  out.sort((a, b) => a.start - b.start || a.end - b.end);
  return out.filter((x, i) => !out.slice(0, i).some(y => x.start < y.end && y.start < x.end)).map((x, i) => ({
    ...x,
    id: 'k' + i,
    kind: 'hint',
    status: 'active'
  }));
};
const CHECKLIST = {
  低: [['name', 'だいめいと {名前|なまえ}を かいた'], ['indent', 'だんらくの はじめを、一マス あけた'], ['kagi', '{話|はな}したことばに「　」を つけた'], ['wo', '「は」「を」「へ」を 正しく つかった'], ['read', 'こえに 出して 読んだ']],
  中: [['name', '{題名|だいめい}と {名前|なまえ}を書いた'], ['indent', 'だんらくの始めを、一マスあけた'], ['who', 'いつ・どこで・だれが・何をしたかが分かる'], ['kanji', '{習|なら}った{漢字|かんじ}を{使|つか}った'], ['read', '声に出して読み{返|かえ}した']],
  高: [['name', '{題名|だいめい}と名前を書いた'], ['indent', '話のまとまりごとに、{段落|だんらく}を分けた'], ['point', 'いちばん{伝|つた}えたいことが、はっきりしている'], ['repeat', '同じ言葉や、同じ終わり方が続いていない'], ['kanji', '{習|なら}った漢字を{使|つか}った'], ['read', '声に出して読み返した']]
};
const WORD_BOX = [{
  id: 'join',
  name: 'つなぐ',
  groups: [['{順番|じゅんばん}に', ['はじめに', 'まず', 'つぎに', 'それから', 'そのあと', 'やがて', 'しばらくすると', 'さいごに']], ['だから', ['だから', 'そのため', 'それで', 'なぜなら', 'というのも', 'すると']], ['でも', ['でも', 'しかし', 'けれども', 'ところが', 'それなのに', 'とはいえ']], ['つけたす', ['また', 'さらに', 'そのうえ', 'しかも', 'それに', 'もうひとつ']], ['まとめる', ['たとえば', 'つまり', 'このように', 'だからこそ', 'いちばん{大切|たいせつ}なのは']]]
}, {
  id: 'heart',
  name: '{気|き}もち',
  groups: [['うれしい・楽しい', ['うれしい', '楽しい', 'わくわくする', 'むねがおどる', '心がはずむ', 'ほこらしい', 'ほっとする', '気もちがいい', 'まんぞくする', 'てれくさい']], ['かなしい・さびしい', ['かなしい', 'さびしい', 'せつない', '心{細|ぼそ}い', 'がっかりする', 'しょんぼりする', 'むねがいたむ', 'なみだがこぼれる']], ['くやしい・{腹|はら}が立つ', ['くやしい', 'はらが立つ', 'むっとする', 'いらいらする', 'もどかしい', 'なっとくできない', 'あきらめきれない']], ['こわい・{心配|しんぱい}', ['こわい', '{心配|しんぱい}する', '{不安|ふあん}になる', 'どきどきする', 'ひやひやする', 'おそるおそる', 'きんちょうする', 'あせる']], ['おどろく・{感動|かんどう}', ['びっくりする', 'おどろく', '目を丸くする', '{息|いき}をのむ', '{感動|かんどう}する', '心にのこる', 'むねがいっぱいになる', 'あっけにとられる']]]
}, {
  id: 'look',
  name: 'ようす',
  groups: [['見た目', ['きらきら光る', 'ぴかぴか', 'まっ青な', 'あざやかな', 'ふんわりした', 'ごつごつした', '{小|ちい}さくて丸い', '見上げるほど大きい', '{数|かぞ}えきれないほど']], ['音', ['しいんとした', 'ざわざわ', 'ぽつりぽつり', 'ざあざあ', 'がやがや', 'ひびきわたる', '耳をすます', 'かすかに聞こえる']], ['さわった{感|かん}じ', ['さらさら', 'ざらざら', 'つるつる', 'ふわふわ', 'ひんやり', 'ぬるぬる', 'ずっしり重い', 'びくともしない']], ['におい・{味|あじ}', ['あまい', 'すっぱい', 'こうばしい', 'つんとする', '口の中に広がる', 'ほんのりあまい', 'とろける', 'あつあつの']], ['{動|うご}き', ['そっと', 'ゆっくりと', 'いきおいよく', 'あわてて', '思いきり', 'いっせいに', 'じっと', 'くり{返|かえ}し']]]
}, {
  id: 'say',
  name: '言いかえ',
  groups: [['「言った」のかわりに', ['話した', 'たずねた', '答えた', 'さけんだ', 'つぶやいた', 'ささやいた', 'よびかけた', '{伝|つた}えた', 'うなずいた', 'はげましてくれた', '教えてくれた']], ['「思った」のかわりに', ['{感|かん}じた', '考えた', '気がついた', '心に決めた', '{願|ねが}った', 'なっとくした', 'ふしぎに思った', '{想像|そうぞう}した', '思い出した']], ['「すごい」のかわりに', ['すばらしい', 'みごとな', 'おどろくほど', '見たことがないほど', '思わず見とれるような', 'だれにも{負|ま}けない']], ['「楽しかった」のかわりに', ['{時間|じかん}をわすれた', 'わらいが止まらなかった', 'ずっと{続|つづ}けばいいのにと思った', 'もう一度やってみたくなった']]]
}, {
  id: 'frame',
  name: '書き方',
  groups: [['書き出し', ['「　　」と、声が聞こえました。', 'その日は、朝から', 'わたしには、わすれられない日があります。', 'ついに、この日がやってきました。', 'みなさんは、　　を知っていますか。', 'いちばん心にのこっているのは、']], ['くわしくする', ['まるで　　のように', '　　くらいの大きさの', 'なぜかというと、　　からです。', 'たとえば、　　です。', 'そのとき、わたしは']], ['おわり', ['この日のことを、ずっとわすれません。', 'これからは、　　したいです。', 'つぎは、　　にちょうせんします。', 'そう思うと、むねがいっぱいになりました。', 'みなさんも、ぜひ　　してみてください。']]]
}];
const PLAN_PARTS = [['a', 'はじめ', 'いつ・どこで・だれと。{何|なに}について書くか'], ['b', '{中|なか}', 'したこと・見たこと・聞いたこと・思ったことを、{順番|じゅんばん}に'], ['c', '{終|お}わり', 'いちばん思ったこと。これからのこと']];
const PHRASES = {
  fix: ['漢字で書けるかな？', '字をたしかめよう。', '一文が長いね。二つに分けてみよう。', 'ここで、だんらくを分けよう。', '「です・ます」にそろえよう。', 'だれがしたことか、書きたそう。', '同じ言葉が続いているよ。言いかえてみよう。'],
  ask: ['そのとき、どんな気持ちだった？', 'どうして、そう思ったの？', 'もう少し、くわしく教えて。', 'どんなようすだったか、思い出して書いてみよう。', 'だれが、何と言ったのかな？', '読む人に、いちばん伝えたいことは何かな？'],
  good: ['ようすが、よく伝わってくるよ！', '気持ちが、よく分かるね。', 'すてきな言葉をえらんだね。', '会話文が、生き生きしているね。', 'くわしく書けているね。', '書き出しが、すてきだね。', 'よく見て書いているね。']
};
const NOTES = ['最後まで、よくがんばって書けました。', '読んでいて、ようすが目にうかびました。', 'あなたらしい言葉が、たくさんありました。', '続きが読みたくなりました。', '直したところが、とてもよくなりました。', '赤ペンのところを直すと、もっとよくなります。'];
const LINK_VERSION = 2;
const PING = 15000;
const SILENT = 45000;
const AWAY = 60000;
const RING = 5000;
const WAITS = [1000, 2000, 4000, 8000, 15000, 30000];
const waitFor = n => WAITS[Math.min(n, WAITS.length - 1)] * (0.7 + Math.random() * 0.6);
const read = raw => {
  const d = typeof raw === 'string' ? safeParse(raw, null) : raw;
  return d && typeof d === 'object' && typeof d.type === 'string' ? d : null;
};
const drop = (x, how) => {
  try {
    x && x[how]();
  } catch (e) {}
};
class RoomHost {
  constructor(o) {
    Object.assign(this, {
      onRoom() {},
      onGuests() {},
      onMessage() {},
      onBeat() {},
      hello: () => null,
      ...o
    });
    this.guests = new Map();
    this.reset();
  }
  reset() {
    this.peer = null;
    this.code = '';
    this.state = 'off';
    this.why = '';
    this.changed = false;
    this.tries = 0;
    this.since = 0;
    this.left = new Map();
    clearTimeout(this.timer);
    clearTimeout(this.slow);
    clearInterval(this.beat);
  }
  say(state, why = '') {
    this.state = state;
    this.why = why;
    this.onRoom({
      state,
      code: this.code,
      why,
      changed: this.changed
    });
  }
  stuck() {
    if (this.state === 'opening' && !this.why) this.say('opening', 'net');
  }
  tell() {
    this.onGuests(Array.from(this.guests.values(), g => ({
      key: g.key,
      v: g.v
    })));
  }
  open(code) {
    this.close(true);
    this.again = !!code;
    this.code = code || generateRoomCode();
    this.say('opening');
    this.slow = setTimeout(() => this.stuck(), 12000);
    this.start();
    this.swept = Date.now();
    this.beat = setInterval(() => this.sweep(), PING);
  }
  start() {
    const last = this.peer;
    this.peer = null;
    drop(last, 'destroy');
    const p = this.peer = new this.Peer(peerIdForRoomCode(this.code));
    const mine = () => this.peer === p;
    let opened = false;
    p.on('open', () => {
      if (mine()) {
        opened = true;
        this.tries = 0;
        this.since = Date.now();
        clearTimeout(this.slow);
        this.say('open');
      }
    });
    p.on('connection', c => {
      if (mine()) this.welcome(c);
    });
    p.on('disconnected', () => {
      if (mine() && opened) this.retry(() => {
        if (p.destroyed) this.start();else if (p.disconnected) p.reconnect();
      });
    });
    p.on('error', e => {
      if (!mine() || opened) return;
      if (e.type === 'browser-incompatible') {
        this.close(true);
        this.say('off', 'browser');
      } else if (e.type === 'unavailable-id') {
        clearTimeout(this.slow);
        if (this.again && this.tries < 12) {
          this.retry(() => this.start(), 2500);
          return;
        }
        if (this.again) this.changed = true;
        this.again = false;
        this.code = generateRoomCode();
        this.retry(() => this.start(), 200);
      } else {
        this.retry(() => this.start());
        if (this.tries >= 3) this.stuck();
      }
    });
  }
  retry(fn, ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(fn, ms || waitFor(this.tries));
    this.tries++;
  }
  welcome(conn) {
    const meta = conn.metadata || {},
      g = {
        key: str(meta.clientId, 60) || conn.peer,
        v: Number(meta.v) || 1,
        conn,
        at: Date.now()
      };
    const enter = () => {
      const old = this.guests.get(g.key);
      this.guests.set(g.key, g);
      if (old && old.conn !== conn) {
        this.post(old, {
          type: 'bye',
          why: 'moved'
        });
        setTimeout(() => drop(old.conn, 'close'), 400);
      }
      this.tell();
    };
    conn.on('open', () => {
      enter();
      const hi = this.hello();
      if (hi) this.post(g, hi);
    });
    conn.on('data', raw => {
      g.at = Date.now();
      const d = read(raw);
      if (!d) return;
      if (d.type === 'ping') {
        this.post(g, {
          type: 'pong'
        });
        return;
      }
      const name = d.type === 'sync_request' && str(d.clientId, 60);
      if (name && name !== g.key) {
        this.guests.delete(g.key);
        g.key = name;
        enter();
      }
      this.onMessage(d, g);
    });
    const gone = () => {
      if (this.guests.get(g.key) === g) this.lose(g);
    };
    conn.on('close', gone);
    conn.on('error', gone);
  }
  sweep() {
    const now = Date.now(),
      late = now - this.swept > PING * 2;
    this.swept = now;
    if (late) this.since = now;
    for (const g of this.guests.values()) if (late) g.at = now;else if (g.v >= 2 && now - g.at > SILENT) {
      this.lose(g);
      drop(g.conn, 'close');
    }
    this.onBeat();
  }
  lose(g) {
    this.guests.delete(g.key);
    this.left.set(g.key, Date.now());
    this.tell();
  }
  away(key) {
    const p = this.peer;
    return !this.guests.has(key) && !!p && p.open && !p.disconnected && Date.now() - Math.max(this.since, this.left.get(key) || 0) > AWAY;
  }
  post(g, data) {
    if (!g || !g.conn.open) return false;
    try {
      g.conn.send(data);
      return true;
    } catch (e) {
      return false;
    }
  }
  send(key, data) {
    return this.post(this.guests.get(key), data);
  }
  all(data) {
    let n = 0;
    for (const g of this.guests.values()) if (this.post(g, data)) n++;
    return n;
  }
  has(key) {
    const g = this.guests.get(key);
    return !!(g && g.conn.open);
  }
  versionOf(key) {
    const g = this.guests.get(key);
    return g ? g.v : 0;
  }
  close(quiet) {
    const p = this.peer;
    if (!quiet) this.all({
      type: 'bye'
    });
    this.reset();
    this.guests.clear();
    if (quiet) drop(p, 'destroy');else setTimeout(() => drop(p, 'destroy'), 400);
    this.tell();
    if (!quiet) this.say('off');
  }
}
class RoomGuest {
  constructor(o) {
    Object.assign(this, {
      onState() {},
      onMessage() {},
      greet: () => [],
      ...o
    });
    this.peer = null;
    this.conn = null;
    this.want = null;
    this.state = 'off';
  }
  say(state, why = '') {
    this.state = state;
    this.onState({
      state,
      code: this.want ? this.want.code : '',
      why
    });
  }
  join(code) {
    this.leave(true);
    this.want = {
      code: normalizeRoomCode(code),
      first: true,
      tries: 0,
      since: Date.now()
    };
    this.call();
  }
  resume(code) {
    this.leave(true);
    this.want = {
      code: normalizeRoomCode(code),
      first: false,
      tries: 0,
      since: Date.now()
    };
    this.call();
  }
  leave(quiet) {
    this.want = null;
    this.hang();
    drop(this.peer, 'destroy');
    this.peer = null;
    if (!quiet) this.say('off');
  }
  hang() {
    clearTimeout(this.timer);
    clearTimeout(this.wait);
    clearTimeout(this.ring);
    clearInterval(this.beat);
    const c = this.conn;
    this.conn = null;
    this.v = 1;
    drop(c, 'close');
  }
  call() {
    const w = this.want;
    if (!w) return;
    this.hang();
    this.say(w.first ? 'calling' : 'again');
    this.clock();
    this.dials = 0;
    const p = this.peer;
    if (p && p.open && !p.disconnected && !p.destroyed) {
      this.dial(p, w);
      return;
    }
    drop(p, 'destroy');
    const q = this.peer = new this.Peer();
    q.on('open', id => {
      if (this.peer !== q) return;
      this.id = id;
      if (this.want === w && !this.conn) this.dial(q, w);
    });
    q.on('error', e => {
      if (this.peer !== q || !this.want) return;
      if (this.state === 'on' && this.conn && this.conn.open) return;
      if (e.type === 'webrtc' && this.dials < 3) {
        this.redial();
        return;
      }
      this.fail(e.type === 'peer-unavailable' ? 'nobody' : e.type === 'browser-incompatible' ? 'browser' : 'net');
    });
  }
  dial(p, w) {
    const c = this.conn = p.connect(peerIdForRoomCode(w.code), {
      reliable: true,
      metadata: {
        clientId: this.clientId,
        v: LINK_VERSION
      }
    });
    if (!c) {
      this.fail('net');
      return;
    }
    const mine = () => this.conn === c;
    if (++this.dials < 2) this.ring = setTimeout(() => {
      const pc = c.peerConnection;
      if (mine() && !c.open && pc && pc.signalingState === 'have-local-offer') this.redial();
    }, RING);
    c.on('open', () => {
      if (!mine()) return;
      clearTimeout(this.wait);
      w.first = false;
      w.tries = 0;
      this.heard = this.since = Date.now();
      this.say('on');
      for (const m of this.greet()) this.send(m);
      this.beat = setInterval(() => this.check(), PING);
    });
    c.on('data', raw => {
      if (!mine()) return;
      this.heard = Date.now();
      const d = read(raw);
      if (!d || d.type === 'pong') return;
      if (d.type === 'room') this.v = Number(d.v) || 1;
      if (d.type === 'bye' && d.why === 'moved') {
        this.hang();
        drop(this.peer, 'destroy');
        this.peer = null;
        this.say('off', 'moved');
        return;
      }
      if (d.type === 'bye') {
        this.leave(true);
        this.say('off', 'closed');
        return;
      }
      this.onMessage(d);
    });
    const lost = () => {
      if (mine()) {
        w.since = Date.now();
        this.fail('lost');
      }
    };
    c.on('close', lost);
    c.on('error', lost);
  }
  clock() {
    clearTimeout(this.wait);
    this.wait = setTimeout(() => this.fail('silent'), 15000);
  }
  redial() {
    const c = this.conn,
      p = this.peer;
    clearTimeout(this.ring);
    this.conn = null;
    drop(c, 'close');
    if (this.want && p && p.open && !p.disconnected && !p.destroyed) {
      this.clock();
      this.dial(p, this.want);
    }
  }
  fail(why) {
    const w = this.want;
    this.hang();
    if (!w) return;
    if (w.first || why === 'browser' || Date.now() - w.since > 40 * 60000) {
      this.want = null;
      drop(this.peer, 'destroy');
      this.peer = null;
      this.say('off', why);
      return;
    }
    this.say('again', why);
    this.timer = setTimeout(() => this.call(), waitFor(w.tries++));
  }
  check() {
    if (this.v >= 2 && Date.now() - this.heard > SILENT) {
      if (this.want) this.want.since = Date.now();
      this.fail('lost');
      return;
    }
    this.send({
      type: 'ping'
    });
  }
  nudge() {
    if (this.want && (this.state === 'again' || this.state === 'off')) {
      clearTimeout(this.timer);
      this.want.tries = 0;
      this.want.since = Date.now();
      this.call();
    } else if (this.state === 'on') {
      this.send({
        type: 'ping'
      });
      if (this.v < 2) return;
      const c = this.conn,
        at = this.heard;
      setTimeout(() => {
        if (this.conn === c && this.heard === at && this.state === 'on') {
          if (this.want) this.want.since = Date.now();
          this.fail('lost');
        }
      }, 5000);
    }
  }
  send(data) {
    const c = this.conn;
    if (!c || !c.open) return false;
    let m = data;
    if (data.type === 'submission') {
      m = {
        ...data,
        data: {
          ...data.data,
          peerId: this.id
        }
      };
      if (this.v < 2) for (const k of ['returnedAt', 'teacherAt', 'returnedText']) delete m.data[k];
    }
    try {
      c.send(m);
      return true;
    } catch (e) {
      return false;
    }
  }
}
const PIC_BYTES = 600 * 1024;
const PIC_DB = 'shuppan_pro';
const toHex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
const markOf = async data => toHex(await window.crypto.subtle.digest('SHA-256', data));
const toBuffer = async v => {
  if (v instanceof ArrayBuffer) return v;
  if (ArrayBuffer.isView(v)) return v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength);
  return v && typeof v.arrayBuffer === 'function' ? v.arrayBuffer() : null;
};
const sizeOf = data => {
  const b = new Uint8Array(data);
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 8 < b.length;) {
    const m = b[i + 1];
    if (b[i] !== 0xff || m === 0xd9 || m === 0xda) return null;
    if (m === 0xff) {
      i++;
      continue;
    }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return {
      w: b[i + 7] * 256 + b[i + 8],
      h: b[i + 5] * 256 + b[i + 6]
    };
    i += m === 0x01 || m >= 0xd0 && m <= 0xd8 ? 2 : 2 + b[i + 2] * 256 + b[i + 3];
  }
  return null;
};
const isOurPic = data => {
  const s = data.byteLength <= PIC_BYTES && sizeOf(data);
  return !!s && s.w > 0 && s.h > 0 && Math.max(s.w, s.h) <= 1600;
};
const memoryBox = () => {
  const boxes = {
    pics: new Map(),
    libs: new Map()
  };
  return {
    lasting: false,
    get: async (box, id) => boxes[box].get(id) || null,
    put: async (box, x) => {
      boxes[box].set(x.id, x);
    },
    drop: async (box, ids) => {
      ids.forEach(id => boxes[box].delete(id));
    },
    keys: async box => Array.from(boxes[box].keys()),
    all: async box => Array.from(boxes[box].values())
  };
};
const openBox = (idb = window.indexedDB) => new Promise(done => {
  let r;
  try {
    r = idb.open(PIC_DB, 1);
  } catch (e) {
    done(memoryBox());
    return;
  }
  r.onupgradeneeded = () => {
    for (const name of ['pics', 'libs']) r.result.createObjectStore(name, {
      keyPath: 'id'
    });
  };
  r.onerror = () => done(memoryBox());
  r.onsuccess = () => {
    let db = r.result,
      opening = null;
    const watch = () => {
      db.onversionchange = () => {
        db.close();
        db = null;
      };
      db.onclose = () => {
        db = null;
      };
    };
    const ready = () => db || opening || (opening = new Promise((ok, no) => {
      const q = idb.open(PIC_DB);
      q.onsuccess = () => {
        db = q.result;
        opening = null;
        watch();
        ok(db);
      };
      q.onerror = () => {
        opening = null;
        no(q.error);
      };
    }));
    const run = async (box, mode, job) => {
      const d = await ready();
      return new Promise((ok, no) => {
        const t = d.transaction(box, mode),
          q = job(t.objectStore(box));
        t.oncomplete = () => ok(q ? q.result : undefined);
        t.onabort = t.onerror = () => no(t.error || new Error('しまえませんでした'));
      });
    };
    watch();
    done({
      lasting: true,
      get: async (box, id) => (await run(box, 'readonly', s => s.get(id))) || null,
      put: (box, x) => run(box, 'readwrite', s => {
        s.put(x);
      }),
      drop: (box, ids) => run(box, 'readwrite', s => {
        ids.forEach(id => s.delete(id));
      }),
      keys: box => run(box, 'readonly', s => s.getAllKeys()),
      all: box => run(box, 'readonly', s => s.getAll())
    });
  };
});
class Pics {
  constructor(box, {
    url = (data, mime) => URL.createObjectURL(new Blob([data], {
      type: mime
    })),
    shrink = null
  } = {}) {
    Object.assign(this, {
      box,
      url,
      shrink,
      held: new Map(),
      known: new Set(),
      urls: new Map(),
      small: new Map(),
      busy: new Map(),
      eyes: new Map(),
      lost: new Map(),
      askers: new Set(),
      full: false
    });
  }
  watch(id, fn) {
    if (!this.eyes.has(id)) this.eyes.set(id, new Set());
    this.eyes.get(id).add(fn);
    return () => {
      const s = this.eyes.get(id);
      if (!s) return;
      s.delete(fn);
      if (!s.size) {
        this.eyes.delete(id);
        this.lost.delete(id);
      }
    };
  }
  tell(id) {
    for (const fn of Array.from(this.eyes.get(id) || [])) fn();
  }
  at(id, small) {
    return small && this.small.get(id) || this.urls.get(id) || '';
  }
  async load(id, small) {
    if (this.at(id, small)) return;
    const r = await (small ? this.smallOf(id) : this.get(id));
    if (r) {
      const to = small ? this.small : this.urls;
      if (!to.has(id)) to.set(id, this.url(r.data, r.mime));
      this.tell(id);
      return;
    }
    if (!this.eyes.has(id)) return;
    this.lost.set(id, !!small && this.lost.get(id) !== false);
    for (const ask of this.askers) ask(id, this.lost.get(id));
  }
  async get(id) {
    if (this.held.has(id)) return this.held.get(id);
    try {
      return await (await this.box).get('pics', id);
    } catch (e) {
      return null;
    }
  }
  async has(id) {
    if (this.held.has(id) || this.known.has(id)) return true;
    const yes = !!(await this.get(id));
    if (yes) this.known.add(id);
    return yes;
  }
  async missing(ids) {
    const no = [];
    for (const id of ids) if (!(await this.has(id))) no.push(id);
    return no;
  }
  async add(rec, keep = true) {
    let ok = true;
    if (keep) {
      try {
        await (await this.box).put('pics', {
          id: rec.id,
          mime: rec.mime,
          data: rec.data,
          at: Date.now()
        });
        this.full = false;
        this.held.delete(rec.id);
        this.known.add(rec.id);
      } catch (e) {
        ok = false;
        this.full = true;
        this.held.set(rec.id, rec);
      }
    } else if (!(await this.has(rec.id))) this.held.set(rec.id, rec);
    this.lost.delete(rec.id);
    this.busy.delete(rec.id);
    if (this.eyes.has(rec.id) && !this.urls.has(rec.id)) this.urls.set(rec.id, this.url(rec.data, rec.mime));
    this.tell(rec.id);
    return ok;
  }
  addSmall(id, data, mime) {
    if (!this.small.has(id)) this.small.set(id, this.url(data, mime));
    if (this.lost.get(id)) this.lost.delete(id);
    this.tell(id);
  }
  smallOf(id) {
    if (!this.busy.has(id)) this.busy.set(id, this.get(id).then(async r => r && this.shrink ? {
      mime: 'image/jpeg',
      data: await this.shrink(r)
    } : r).catch(() => null).then(r => {
      if (!r) this.busy.delete(id);
      return r;
    }));
    return this.busy.get(id);
  }
  async sweep(used, now = Date.now()) {
    try {
      const box = await this.box,
        gone = [];
      for (const id of await box.keys('pics')) if (!used.has(id)) {
        const r = await box.get('pics', id);
        if (r && now - (r.at || 0) > 86400000) gone.push(id);
      }
      if (gone.length) {
        await box.drop('pics', gone);
        for (const id of gone) this.known.delete(id);
      }
      return gone.length;
    } catch (e) {
      return 0;
    }
  }
}
class Turns {
  constructor(max) {
    this.max = max;
    this.busy = 0;
    this.line = [];
  }
  run(job) {
    return new Promise(ok => {
      this.line.push(async () => {
        try {
          ok(await job());
        } catch (e) {
          ok(null);
        }
      });
      this.next();
    });
  }
  next() {
    while (this.busy < this.max && this.line.length) {
      this.busy++;
      this.line.shift()().finally(() => {
        this.busy--;
        this.next();
      });
    }
  }
}
const PATIENCE = 40000,
  HOLD = 8000;
class PicMail {
  constructor(o) {
    Object.assign(this, {
      done() {},
      clear: () => true,
      asks: new Turns(6),
      gives: new Turns(4),
      patience: PATIENCE,
      hold: HOLD,
      lanes: 6,
      ...o
    });
    this.list = new Map();
    this.stopped = false;
    this.own = new Turns(1);
    this.lane = new Turns(this.lanes);
  }
  need(ids, small = false) {
    for (const id of ids) {
      const k = (small ? 's' : 'b') + id;
      if (!isPicId(id) || this.list.has(k) || this.stopped) continue;
      const x = {
        id,
        small,
        ok: null,
        free: null,
        timer: 0
      };
      this.list.set(k, x);
      this.lane.run(() => this.chase(x)).then(how => {
        this.list.delete(k);
        this.done(id, how || 'late', small);
      });
    }
  }
  async chase(x) {
    let how = 'gone';
    for (let i = 0; i < 3 && !this.stopped; i++) {
      how = await new Promise(ok => {
        x.ok = ok;
        x.free = null;
        this.asks.run(() => new Promise(free => {
          if (x.ok !== ok || this.stopped) {
            free();
            return;
          }
          x.free = free;
          x.held = setTimeout(free, this.hold);
          this.ask(x);
        }));
      });
      clearTimeout(x.timer);
      clearTimeout(x.held);
      x.ok = null;
      if (x.free) x.free();
      if (how !== 'late' && how !== 'bad') break;
    }
    return how;
  }
  ask(x) {
    clearTimeout(x.timer);
    if (this.send({
      type: 'want',
      pics: [x.id],
      small: x.small
    })) x.timer = setTimeout(() => x.ok && x.ok('late'), this.patience);
  }
  again() {
    for (const x of this.list.values()) if (x.ok && x.free) this.ask(x);
  }
  stop() {
    this.stopped = true;
    for (const x of this.list.values()) {
      clearTimeout(x.timer);
      if (x.ok) x.ok('gone');
    }
  }
  receive(m) {
    if (m.type === 'want') {
      for (const id of (Array.isArray(m.pics) ? m.pics : []).filter(isPicId).slice(0, 12)) this.own.run(() => this.gives.run(() => this.hand(id, !!m.small)));
      return true;
    }
    if (m.type === 'pic') {
      this.got(m);
      return true;
    }
    if (m.type === 'none') {
      for (const id of (Array.isArray(m.pics) ? m.pics : []).filter(isPicId)) {
        const x = this.list.get((m.small ? 's' : 'b') + id);
        if (x && x.ok) x.ok('none');
      }
      return true;
    }
    return false;
  }
  async hand(id, small) {
    if (this.stopped) return;
    const r = await this.give(id, small);
    if (!r) {
      this.send({
        type: 'none',
        pics: [id],
        small
      });
      return;
    }
    if (!this.send({
      type: 'pic',
      id,
      small,
      mime: r.mime,
      data: r.data
    })) return;
    for (let i = 0; i < 600 && !this.stopped && !this.clear(); i++) await new Promise(ok => setTimeout(ok, 50));
  }
  async got(m) {
    const x = isPicId(m.id) && this.list.get((m.small ? 's' : 'b') + m.id);
    if (!x || !x.ok) return;
    clearTimeout(x.timer);
    const data = await toBuffer(m.data);
    const good = data && isOurPic(data) && (x.small || (await markOf(data)) === x.id),
      how = good ? (await this.take({
        id: x.id,
        small: x.small,
        mime: 'image/jpeg',
        data
      })) ? 'ok' : 'full' : 'bad';
    if (x.ok) x.ok(how);
  }
}
const lineClear = conn => {
  const ch = conn && conn.dataChannel;
  return !ch || ch.readyState !== 'open' || !conn.bufferSize && ch.bufferedAmount < 65536;
};
const LONG = 960,
  ENOUGH = 150 * 1024;
const canvasOf = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};
const jpegOf = (c, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b.arrayBuffer()) : no(new Error('絵にできませんでした')), 'image/jpeg', q));
const draw = (src, w, h, long) => {
  const k = Math.min(1, long / Math.max(w, h)),
    c = canvasOf(w * k, h * k),
    x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
};
const openImage = blob => new Promise((ok, no) => {
  const i = new Image(),
    u = URL.createObjectURL(blob);
  i.onload = () => {
    URL.revokeObjectURL(u);
    ok(i);
  };
  i.onerror = () => {
    URL.revokeObjectURL(u);
    no(new Error('開けない絵です'));
  };
  i.src = u;
});
const shrinkPic = async file => {
  const i = await openImage(file);
  if (!i.naturalWidth || !i.naturalHeight) throw new Error('開けない絵です');
  let long = LONG,
    c = draw(i, i.naturalWidth, i.naturalHeight, long),
    data = await jpegOf(c, 0.82);
  for (const q of [0.72, 0.62]) if (data.byteLength > ENOUGH) data = await jpegOf(c, q);
  while (data.byteLength > ENOUGH * 1.4 && long > 480) {
    long *= 0.8;
    c = draw(i, i.naturalWidth, i.naturalHeight, long);
    data = await jpegOf(c, 0.7);
  }
  return {
    id: await markOf(data),
    mime: 'image/jpeg',
    data,
    w: c.width,
    h: c.height
  };
};
const smallPic = async ({
  data,
  mime
}) => {
  const i = await openImage(new Blob([data], {
    type: mime
  }));
  return jpegOf(draw(i, i.naturalWidth, i.naturalHeight, 240), 0.7);
};
const PAGE_W = 100,
  PAGE_H = 136;
const TEXT_W = 82,
  TEXT_H = 114;
const PIC_GAP = 4;
const BOOK_GRID = {
  l: {
    chars: 20,
    rows: 8
  },
  m: {
    chars: 28,
    rows: 10
  },
  s: {
    chars: 35,
    rows: 13
  }
};
const PIC_TALL = {
  s: 32,
  m: 46,
  l: 66
};
const SQUARE = new Set(['circle', 'blob', 'rhombus', 'star', 'octagon']);
const HEAD_NO = new Set('、。，．」』）〕】］｝〉》？！‼⁇⁉々ー・：；っゃゅょぁぃぅぇぉッャュョァィゥェォヮヵヶ,.)]}>?!'.split(''));
const TAIL_NO = new Set('「『（〔【［｛〈《([{<'.split(''));
const HANG = new Set(['、', '。', '，', '．']);
class Reel {
  constructor(content) {
    this.paras = String(content || '').replace(/\s+$/, '').split('\n').map(splitChars);
    this.p = 0;
    this.i = 0;
  }
  get done() {
    return this.p >= this.paras.length || this.paras.length === 1 && !this.paras[0].length;
  }
  next(chars) {
    if (this.done) return null;
    const p = this.paras[this.p];
    let z = Math.min(p.length, this.i + chars);
    if (z < p.length) {
      if (HANG.has(p[z]) && !HEAD_NO.has(p[z + 1])) z++;else {
        let k = z;
        while (k > this.i + 1 && z - k < 4 && (HEAD_NO.has(p[k]) || TAIL_NO.has(p[k - 1]))) k--;
        if (k > this.i && !HEAD_NO.has(p[k]) && !TAIL_NO.has(p[k - 1])) z = k;
      }
    }
    const line = p.slice(this.i, z).join('');
    this.i = z;
    if (z >= p.length) {
      this.p++;
      this.i = 0;
    }
    return line;
  }
}
const fitPics = (pics, wide, tall) => {
  const each = (wide - PIC_GAP * (pics.length - 1)) / pics.length;
  return pics.map(p => {
    if (SQUARE.has(p.shape)) {
      const side = Math.min(each, tall);
      return {
        ...p,
        bw: side,
        bh: side
      };
    }
    const k = Math.min(each / p.w, tall / p.h);
    return {
      ...p,
      bw: p.w * k,
      bh: p.h * k
    };
  });
};
const makeBook = draft => {
  const look = bookOf(draft),
    grid = BOOK_GRID[look.text],
    size = TEXT_H / grid.chars,
    all = draft.pics || [],
    placed = {};
  const at = no => all.filter(p => p.page === no);
  const cover = at(1),
    pages = [{
      kind: 'cover',
      no: 1,
      pics: cover,
      lines: []
    }];
  for (const p of cover) placed[p.id] = 1;
  const reel = new Reel(draft.content),
    rest = all.filter(p => p.page > 1).sort((a, b) => a.page - b.page);
  for (let no = 2; !reel.done || rest.length; no++) {
    const pics = [];
    if (reel.done) {
      const first = rest[0].page;
      while (rest.length && rest[0].page === first) pics.push(rest.shift());
    } else while (rest.length && rest[0].page <= no) pics.push(rest.shift());
    for (const p of pics) placed[p.id] = no;
    const full = pics.some(p => p.size === 'full') || reel.done && pics.length > 0,
      tall = full ? TEXT_H : pics.length ? Math.max(...pics.map(p => PIC_TALL[p.size])) : 0;
    const chars = full ? 0 : pics.length ? Math.floor((TEXT_H - tall - PIC_GAP) / size) : grid.chars,
      lines = [];
    while (!full && lines.length < grid.rows && !reel.done) {
      const line = reel.next(chars);
      if (lines.length || line) lines.push(line);
    }
    pages.push({
      kind: 'text',
      no,
      pics,
      tall,
      chars,
      rows: grid.rows,
      lines
    });
  }
  pages.push({
    kind: 'end',
    no: pages.length + 1,
    pics: [],
    lines: []
  });
  return {
    pages,
    grid,
    size,
    color: look.color,
    placed
  };
};
const spreadsOf = (count, two) => {
  if (!two) return Array.from({
    length: count
  }, (_, i) => [i]);
  const out = [[0]];
  for (let i = 1; i < count; i += 2) out.push(i + 1 < count ? [i, i + 1] : [i]);
  return out;
};
const coverTitle = title => {
  const c = splitChars((title || '').replace(/\s+/g, ' ').trim() || 'だいめい なし'),
    [per, size] = c.length <= 7 ? [7, 12] : c.length <= 10 ? [10, 9.6] : c.length <= 24 ? [12, 8] : [15, 6.4],
    lines = [];
  let i = 0;
  while (i < c.length && lines.length < 4) {
    let z = Math.min(c.length, i + per);
    if (z < c.length) {
      let k = z;
      while (k > i + per - 6 && !(c[k] === ' ' || c[k] === '　' || /[、。！？]/.test(c[k - 1]))) k--;
      if (k > i + per - 6) z = k;
    }
    lines.push(c.slice(i, z).join('').trim());
    i = z;
    while (c[i] === ' ' || c[i] === '　') i++;
  }
  if (i < c.length) lines[3] = `${splitChars(lines[3]).slice(0, per - 1).join('')}…`;
  return {
    lines,
    size
  };
};
const looks = new WeakMap();
const lookKey = d => {
  let k = looks.get(d);
  if (!k) {
    const s = JSON.stringify([d.title, d.name, d.content, (d.pics || []).map(p => [p.pic, p.words])]);
    let a = 0xdeadbeef,
      b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    looks.set(d, k = `${s.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`);
  }
  return k;
};
const canPut = d => d.status === 'submitted' || d.status === 'completed';
const shelfState = d => !d || !d.pub ? '' : !canPut(d) ? 'redo' : d.pub.seen === lookKey(d) ? 'out' : 'again';
const isOut = d => shelfState(d) === 'out';
const outWorks = db => db.filter(isOut).sort((a, b) => a.pub.at - b.pub.at);
const shelfTime = (d, now) => Math.max(now, 1 + Math.max(d.shelfAt || 0, d.teacherAt || 0, d.returnedAt || 0));
const publish = (d, now = Date.now()) => isOut(d) ? d : setPub(d, {
  id: uuid(),
  at: now,
  ...d.pub,
  seen: lookKey(d)
}, now);
const unpublish = ({
  pub,
  ...d
}, now = Date.now()) => {
  const at = shelfTime(d, now);
  return pub ? {
    ...d,
    pubAt: at,
    shelfAt: at
  } : d;
};
const setPub = (d, pub, now = Date.now()) => {
  const at = shelfTime(d, now);
  return {
    ...d,
    pub,
    pubAt: at,
    shelfAt: at
  };
};
const voicesOf = (d, names = true) => (d.voices || []).filter(v => v.ok).map(v => ({
  id: v.id,
  name: names ? v.name : '',
  text: v.text,
  at: v.at,
  ok: true
}));
const coverOf = d => (d.pics || []).filter(p => p.page === 1);
const cardOf = (d, rule, mine = false) => ({
  id: d.pub.id,
  title: d.title,
  name: rule.names ? d.name : '',
  look: bookOf(d),
  pics: coverOf(d),
  voices: (d.voices || []).filter(v => v.ok).length,
  mine
});
const toBook = (d, rule) => ({
  id: d.pub.id,
  title: d.title,
  name: rule.names ? d.name : '',
  content: d.content,
  at: d.pub.at,
  look: bookOf(d),
  pics: normalizePics(d.pics),
  voices: voicesOf(d, rule.names)
});
const tidyBook = raw => {
  if (!raw || typeof raw !== 'object' || !str(raw.id, 60)) return null;
  return {
    id: str(raw.id, 60),
    title: str(raw.title, 200),
    name: str(raw.name, 60),
    content: capText(raw.content),
    at: Number(raw.at) > 0 ? Number(raw.at) : 0,
    book: normalizeBook(raw.look) || undefined,
    pics: normalizePics(raw.pics),
    voices: normalizeVoices(raw.voices).map(v => ({
      ...v,
      ok: true
    }))
  };
};
const tidyCard = raw => {
  if (!raw || typeof raw !== 'object' || !str(raw.id, 60)) return null;
  return {
    id: str(raw.id, 60),
    title: str(raw.title, 200),
    name: str(raw.name, 60),
    book: normalizeBook(raw.look) || undefined,
    pics: normalizePics(raw.pics),
    voices: Math.max(0, Math.round(Number(raw.voices)) || 0),
    mine: raw.mine === true
  };
};
const SAY_EACH = 10;
const flat = s => s.replace(/\s/g, '');
const writerOf = (db, from, said) => {
  const works = db.filter(d => d.clientId === from && flat(d.name)).sort((a, b) => (b.updatedTimestamp || 0) - (a.updatedTimestamp || 0)),
    name = works.length ? works[0].name : str(said, 40);
  const other = works.find(d => d.status !== 'draft' && flat(d.name) !== flat(name));
  return {
    name,
    also: other ? other.name : ''
  };
};
const addVoice = (d, {
  id,
  text,
  name,
  also,
  from
}, rule, now = Date.now()) => {
  const body = str(text, VOICE_MAX).trim(),
    who = str(from, 60),
    list = d.voices || [],
    old = list.find(v => v.id === id);
  if (old) return {
    how: old.ok ? 'shown' : 'wait',
    d: null
  };
  if ((d.dropped || []).includes(id)) return {
    how: 'gone',
    d: null
  };
  if (rule.say === 'off' || !body || !str(id) || id.length > 60 || list.length >= VOICES_MAX || list.filter(v => v.from === who).length >= SAY_EACH) return {
    how: 'no',
    d: null
  };
  const ok = rule.say === 'now' && !also;
  return {
    how: ok ? 'shown' : 'wait',
    d: {
      ...d,
      voices: normalizeVoices([...list, {
        id,
        name: str(name, 40),
        also,
        text: body,
        at: now,
        ok,
        from: who
      }]),
      shelfAt: shelfTime(d, now)
    }
  };
};
const showVoice = (d, id, now = Date.now()) => ({
  ...d,
  voices: (d.voices || []).map(v => v.id === id ? {
    ...v,
    ok: true
  } : v),
  shelfAt: shelfTime(d, now)
});
const dropVoice = (d, id, now = Date.now()) => ({
  ...d,
  voices: (d.voices || []).filter(v => v.id !== id),
  dropped: normalizeDropped([...(d.dropped || []), id]),
  shelfAt: shelfTime(d, now)
});
const undropVoice = (d, v, now = Date.now()) => ({
  ...d,
  voices: normalizeVoices([...(d.voices || []), v].sort((a, b) => a.at - b.at)),
  dropped: (d.dropped || []).filter(id => id !== v.id),
  shelfAt: shelfTime(d, now)
});
const waitingVoices = db => db.flatMap(d => (d.voices || []).filter(v => !v.ok).map(v => ({
  d,
  v
}))).sort((a, b) => a.v.at - b.v.at);
const withOpenVoices = ({
  dropped,
  pubAt,
  ...d
}, names = true) => d.voices ? {
  ...d,
  voices: voicesOf(d, names)
} : d;
const shelfPart = ({
  pub,
  pubAt,
  voices,
  dropped,
  shelfAt
}) => ({
  pub,
  pubAt,
  voices,
  dropped,
  shelfAt
});
const laterShelf = (a, b) => (b.shelfAt || 0) > (a.shelfAt || 0) ? {
  ...shelfPart(b),
  voices: b.voices || a.voices
} : null;
const bothShelves = (a, b) => {
  const dropped = normalizeDropped([...(a.dropped || []), ...(b.dropped || [])]),
    gone = new Set(dropped),
    map = new Map(),
    when = d => d.pubAt || (d.pub ? d.pub.at : 0),
    p = when(b) > when(a) ? b : a;
  for (const v of [...(a.voices || []), ...(b.voices || [])]) {
    const w = map.get(v.id);
    if (!gone.has(v.id)) map.set(v.id, w ? {
      ...w,
      ok: w.ok || v.ok
    } : v);
  }
  const voices = a.voices || b.voices ? normalizeVoices(Array.from(map.values()).sort((x, y) => x.at - y.at)) : undefined,
    same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  return p === a && same(voices, a.voices) && same(dropped, a.dropped || []) ? null : {
    pub: p.pub,
    pubAt: p.pubAt,
    voices,
    dropped: dropped.length ? dropped : undefined,
    shelfAt: Math.max(a.shelfAt || 0, b.shelfAt || 0) || undefined
  };
};
const picIdsOf = (...works) => Array.from(new Set(works.flatMap(d => (d && d.pics || []).map(p => p.pic))));
const PACK_APP = 'shuppan-pro';
const toBase64 = data => {
  const b = new Uint8Array(data),
    out = [];
  for (let i = 0; i < b.length; i += 0x6000) out.push(btoa(String.fromCharCode.apply(null, b.subarray(i, i + 0x6000))));
  return out.join('');
};
const fromBase64 = s => {
  const t = atob(s),
    b = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
  return b.buffer;
};
const makePack = async (head, {
  drafts = [],
  books = [],
  pics = []
}, read) => {
  const out = [`{"head":${JSON.stringify({
      app: PACK_APP,
      v: 1,
      at: Date.now(),
      ...head
    })},\n`],
    row = (x, i) => `${i ? ',\n' : ''}${JSON.stringify(x)}`;
  out.push('"drafts":[\n', ...drafts.map(row), '\n],\n"books":[\n', ...books.map(row), '\n],\n"pics":[\n');
  let n = 0;
  for (const id of pics) {
    const r = await read(id);
    if (r) out.push(row({
      id,
      mime: r.mime,
      data: toBase64(r.data)
    }, n++));
  }
  out.push('\n]}\n');
  return out;
};
async function* linesOf(blob, step = 1 << 20) {
  const dec = new TextDecoder();
  let rest = '';
  for (let at = 0; at < blob.size; at += step) {
    const part = (rest + dec.decode(await blob.slice(at, at + step).arrayBuffer(), {
      stream: true
    })).split('\n');
    rest = part.pop();
    yield* part;
  }
  rest += dec.decode();
  if (rest) yield rest;
}
const parse = s => {
  try {
    return JSON.parse(s);
  } catch (e) {
    return null;
  }
};
const isThing = x => !!x && typeof x === 'object' && !Array.isArray(x);
const readPack = async (blob, onPic = async () => {}) => {
  const out = {
      head: null,
      drafts: [],
      books: []
    },
    pic = async x => {
      if (isThing(x) && typeof x.data === 'string') {
        let data = null;
        try {
          data = fromBase64(x.data);
        } catch (e) {
          return;
        }
        await onPic({
          id: x.id,
          data
        });
      }
    };
  const first = (await new Blob([blob.slice(0, 4096)]).text()).split('\n')[0];
  if (first.startsWith('{"head":{') && first.trimEnd().endsWith('},')) {
    let box = '';
    for await (const raw of linesOf(blob)) {
      const line = raw.trim().replace(/,$/, '');
      if (!out.head) {
        out.head = parse(line.slice('{"head":'.length));
        if (!isThing(out.head) || out.head.app !== PACK_APP) return null;
        continue;
      }
      const open = /^"(drafts|books|pics)":\[$/.exec(line);
      if (open) {
        box = open[1];
        continue;
      }
      if (!line || line === ']' || line === ']}') continue;
      const x = parse(line);
      if (!isThing(x)) {
        if (box === 'pics') continue;
        return null;
      }
      if (box === 'pics') await pic(x);else if (box) out[box].push(x);
    }
    return out;
  }
  const all = parse(await blob.text());
  if (!isThing(all)) return null;
  if (isThing(all.head) && all.head.app === PACK_APP) {
    for (const box of ['drafts', 'books']) if (Array.isArray(all[box])) out[box] = all[box].filter(isThing);
    for (const x of Array.isArray(all.pics) ? all.pics : []) await pic(x);
    return {
      ...out,
      head: all.head
    };
  }
  return {
    ...out,
    head: {},
    data: all,
    drafts: Array.isArray(all.drafts) ? all.drafts.filter(isThing) : typeof all.content === 'string' ? [all] : []
  };
};
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">${body}</svg>`;
const PICTURES = {
  sprout: svg('<rect width="800" height="600" fill="#dff3ff"/><circle cx="660" cy="110" r="62" fill="#ffd34d"/><path d="M0 470h800v130H0z" fill="#bfe3a0"/><path d="M250 380h300l-44 180H294z" fill="#d9773f"/><path d="M232 340h336v52H232z" fill="#c2612b"/><path d="M262 340h276v16H262z" fill="#6b4226"/><path d="M400 342C398 300 404 270 400 226" stroke="#4d9a3a" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M400 232c-20-62-86-74-118-46 14 46 74 70 118 46z" fill="#66b84c"/><path d="M400 232c20-62 86-74 118-46-14 46-74 70-118 46z" fill="#7cc95f"/>'),
  river: svg('<rect width="800" height="600" fill="#cdeaff"/><path d="M0 250 180 110l150 130 130-90 180 130 160-70v200H0z" fill="#86b98a"/><path d="M0 300h800v300H0z" fill="#9fd07a"/><path d="M330 300c60 60-40 110-90 170s-10 130-10 130h390s30-90-40-150-90-90-60-150z" fill="#58a9dd"/><path d="M360 380q40-16 80 0M330 470q50-18 100 0M400 540q50-18 100 0" stroke="#d8f0ff" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M640 400h90l-12 130h-66z" fill="#fff"/><path d="M640 400q45-50 90 0z" fill="#e2e8f0"/><path d="M110 430v-70m-16 26h32" stroke="#7c4a21" stroke-width="10" stroke-linecap="round"/><circle cx="110" cy="346" r="26" fill="#ffd9b3"/><path d="M84 400h52v90H84z" fill="#f97316"/>'),
  reading: svg('<rect width="800" height="600" fill="#fff1dc"/><path d="M90 420q310-70 310 40 0-110 310-40V190Q400 120 400 230 400 120 90 190z" fill="#fff"/><path d="M90 420q310-70 310 40 0-110 310-40v34q-310-70-310 46 0-116-310-46z" fill="#c2410c"/><path d="M400 232v226" stroke="#cbd5e1" stroke-width="6"/><path d="M140 236q110-26 210 6M140 286q110-26 210 6M140 336q110-26 210 6" stroke="#94a3b8" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M560 200c-40-46-104 4-58 58l58 54 58-54c46-54-18-104-58-58z" fill="#f43f5e"/><circle cx="200" cy="110" r="14" fill="#f97316"/><circle cx="640" cy="96" r="20" fill="#34d399"/><circle cx="420" cy="80" r="12" fill="#60a5fa"/>')
};
const samplePics = async add => {
  const out = {};
  for (const [name, text] of Object.entries(PICTURES)) {
    try {
      const r = await shrinkPic(new Blob([text], {
        type: 'image/svg+xml'
      }));
      await add(r);
      out[name] = {
        pic: r.id,
        w: r.w,
        h: r.h
      };
    } catch (e) {}
  }
  return out;
};
const WORKS = [['見本 さくら', 'れい2年1組', 'あさがおの め', '　きのう、あさがおの めが 出ました。\nぼくは うれしくて、おかあさんお よびました。\n「見て見て。小さい めが 出たよ。と言いました。\n　おかあさんわ、「よかったね。」と 言いました。\n　はっぱは、ハートみたいな かたちでした。さわると、ちょとざらざらしていました。\n　はやく 花が さくといいなと 思いました。', {
  status: 'submitted',
  book: {
    color: 'green',
    text: 'l'
  },
  pics: [['sprout', 1, 'l', 'circle', 'うえきばちから 出た、あさがおの め']]
}], ['見本 はると', 'れい4年1組', '川のそうじ', '　土曜日に、町の人たちと川のそうじをしました。\n　川に着くと、草むらにペットボトルやビニールぶくろがたくさん落ちていて、ぼくはこんなにごみがあるとはしらなかったので、びっくりして、どこから拾えばいいのか分からなくて、しばらく立っていました。すると、となりのおじさんが、\n「まずは、自分の足もとからだよ。」\nと教えてくれました。そして、ぼくはふくろを持って歩きました。そして、空きかんを七つ拾いました。そして、さいごにみんなで集めたごみをならべました。\n　ごみは、ふくろに二十もありました。来月も参加したいと思いました。', {
  status: 'completed',
  out: 1,
  book: {
    color: 'sky',
    text: 'm'
  },
  pics: [['river', 1, 'l', 'rounded', '川と、ごみぶくろ'], ['river', 2, 'm', 'ticket', '川のそうじを しているところ']],
  voices: [['見本 ゆい', '「自分の足もとからだよ。」という言葉が、心にのこりました。', true], ['見本 さくら', 'ごみが二十もあって、びっくりしました。', false]]
}], ['見本 ゆい', 'れい6年1組', '伝えるということ', '　私は、一年生に本の読み聞かせをする活動で、伝えることのむずかしさを知った。\n　初めて読んだ日、私は練習した通りに、すらすらと読むことができた。しかし、一年生は途中からよそ見を始めました。私は、何がいけなかったのか分からなかった。\n　次の週、私は読む速さを落とし、ページをめくる前に、一人一人の顔を見るようにした。すると、一番前の子が身を乗り出して、「それで、どうなるの。」と聞いてくれた。その一言が、今でも心に残っている。\n　伝えるとは、自分が上手に話すことではない。相手が受け取れるように、相手を見ることだ。私は、これからもこの気持ちを大切にしたい。', {
  status: 'completed',
  out: 2,
  book: {
    color: 'navy',
    text: 's'
  },
  pics: [['reading', 1, 'm', 'rectangle', 'ひらいた本と ハート']],
  voices: [['見本 はると', '一人一人の顔を見るところが、すてきだと思いました。', true]]
}]];
const onShelf = (d, at) => ({
  ...d,
  pub: {
    id: `book-${d.id}`,
    at,
    seen: lookKey(d)
  }
});
const sampleDrafts = (pics = {}, now = Date.now()) => WORKS.map(([name, klass, title, content, x], i) => [x.out, normalizeDraft({
  id: `sample-${i + 1}`,
  name,
  class: klass,
  title,
  content,
  status: x.status,
  sample: true,
  book: x.book,
  pics: x.pics.filter(([k]) => pics[k]).map(([k, page, size, shape, words], n) => ({
    id: `s${n}`,
    ...pics[k],
    page,
    size,
    shape,
    words
  })),
  voices: (x.voices || []).map(([who, text, ok], n) => ({
    id: `sample-voice-${i}-${n}`,
    name: who,
    text,
    ok,
    at: now - 120000 + n * 1000
  })),
  ...(x.status === 'completed' ? {
    returnedAt: now - 60000,
    teacherAt: now - 60000
  } : {}),
  updatedAt: new Date(now - i * 60000).toLocaleString('ja-JP'),
  updatedTimestamp: now - (i + 2) * 60000
})]).map(([out, d]) => out ? onShelf(d, now - 1000 + out) : d);
const {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
  useCallback,
  useDeferredValue,
  useId,
  memo
} = React;
const TRIAL = true;
const Rb = ({
  t,
  r
}) => React.createElement("ruby", null, t, React.createElement("rt", {
  "aria-hidden": "true"
}, r));
const furi = s => String(s).split(/(\{[^{}|]+\|[^{}|]+\})/).map((x, i) => {
  const m = /^\{([^|]+)\|(.+)\}$/.exec(x);
  return m ? React.createElement(Rb, {
    key: i,
    t: m[1],
    r: m[2]
  }) : x;
});
const plainText = s => String(s).replace(/\{([^{}|]+)\|[^{}|]+\}/g, '$1');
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
  ghost: 'bg-transparent border-transparent text-slate-600 hover:bg-slate-100'
};
const Btn = ({
  tone = 'plain',
  icon,
  label,
  children,
  className = '',
  ...rest
}) => React.createElement("button", {
  type: "button",
  "aria-label": label,
  title: label,
  ...rest,
  className: `btn ${TONES[tone]} ${className}`
}, icon && React.createElement("i", {
  className: `bi ${icon}`,
  "aria-hidden": "true"
}), children !== undefined && children !== null && React.createElement("span", {
  className: "min-w-0"
}, children));
const useMedia = query => {
  const [ok, setOk] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query),
      on = () => setOk(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return ok;
};
const useBox = init => {
  const [, draw] = useState(0),
    box = useRef(null);
  if (!box.current) box.current = init();
  const put = useCallback(patch => {
    box.current = {
      ...box.current,
      ...patch
    };
    draw(n => n + 1);
  }, []);
  return [box.current, put, box];
};
const useOtherTabs = (key, run) => {
  const now = useRef(run);
  now.current = run;
  useEffect(() => {
    const wrote = e => {
        if (e.key === key || e.key === null) now.current();
      },
      look = () => {
        if (document.visibilityState === 'visible') now.current();
      };
    window.addEventListener('storage', wrote);
    document.addEventListener('visibilitychange', look);
    window.addEventListener('focus', look);
    window.addEventListener('pageshow', look);
    return () => {
      window.removeEventListener('storage', wrote);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('focus', look);
      window.removeEventListener('pageshow', look);
    };
  }, [key]);
};
const upsert = (list, d) => list.some(x => x.id === d.id) ? list.map(x => x.id === d.id ? d : x) : [d, ...list];
const isReturned = d => RETURNED_STATUSES.includes(d.status);
const modalStack = [];
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex="0"]';
const useTwice = () => {
  const last = useRef(0);
  return () => {
    const t = Date.now(),
      twice = t - last.current < 400;
    last.current = t;
    return twice;
  };
};
const keepInside = (box, e) => {
  const all = Array.from(box.querySelectorAll(FOCUSABLE)).filter(x => x.offsetParent !== null);
  if (!all.length) {
    e.preventDefault();
    return;
  }
  const first = all[0],
    last = all[all.length - 1],
    now = document.activeElement;
  if (!box.contains(now)) {
    e.preventDefault();
    first.focus();
  } else if (e.shiftKey && (now === first || now === box)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && now === last) {
    e.preventDefault();
    first.focus();
  }
};
const useLayer = (onClose, onKey) => {
  const box = useRef(null),
    now = useRef(null);
  now.current = {
    onClose,
    onKey
  };
  useEffect(() => {
    const me = {},
      from = document.activeElement;
    modalStack.push(me);
    if (box.current) box.current.focus({
      preventScroll: true
    });
    const on = e => {
      if (modalStack[modalStack.length - 1] !== me || e.isComposing) return;
      if (e.key === 'Escape') {
        if (document.querySelector('[role="menu"]')) return;
        e.preventDefault();
        e.stopPropagation();
        now.current.onClose();
      } else if (e.key === 'Tab') {
        if (box.current) keepInside(box.current, e);
      } else if (now.current.onKey) now.current.onKey(e);
    };
    window.addEventListener('keydown', on, true);
    return () => {
      window.removeEventListener('keydown', on, true);
      modalStack.splice(modalStack.indexOf(me), 1);
      if (from && from.isConnected && from !== document.body) from.focus({
        preventScroll: true
      });
    };
  }, []);
  return box;
};
const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  foot,
  maxWidth = 'max-w-2xl',
  keepOpen = false
}) => {
  const box = useRef(null),
    id = useId(),
    born = useRef(0);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!isOpen) return undefined;
    const me = {},
      from = document.activeElement,
      el = box.current;
    born.current = Date.now();
    modalStack.push(me);
    if (el && !el.contains(document.activeElement)) (el.querySelector('[data-first]') || el).focus({
      preventScroll: true
    });
    const onKey = e => {
      if (modalStack[modalStack.length - 1] !== me || e.isComposing) return;
      if (e.key === 'Escape') {
        if (document.querySelector('[role="menu"]')) return;
        e.preventDefault();
        e.stopPropagation();
        close.current();
      } else if (e.key === 'Tab' && box.current) keepInside(box.current, e);
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      modalStack.splice(modalStack.indexOf(me), 1);
      if (from && from.isConnected && from !== document.body) from.focus({
        preventScroll: true
      });
    };
  }, [isOpen]);
  if (!isOpen) return null;
  return React.createElement("div", {
    className: "fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 no-print modal-area",
    onMouseDown: keepOpen ? undefined : () => {
      if (Date.now() - born.current > 400) onClose();
    }
  }, React.createElement("div", {
    ref: box,
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": id,
    tabIndex: -1,
    className: `bg-white rounded-2xl shadow-2xl w-full ${maxWidth} flex flex-col max-h-full overflow-hidden animate-modal outline-none`,
    onMouseDown: e => e.stopPropagation()
  }, React.createElement("div", {
    className: "flex justify-between items-center gap-2 pl-4 sm:pl-5 pr-2 py-2 border-b border-slate-200 bg-slate-50 shrink-0"
  }, React.createElement("h2", {
    id: id,
    className: "font-bold text-lg text-slate-800 min-w-0 py-1"
  }, title), React.createElement(Btn, {
    tone: "ghost",
    icon: "bi-x-lg",
    label: "\u9589\u3058\u308B",
    onClick: onClose,
    className: "shrink-0 text-lg"
  })), React.createElement("div", {
    className: "flex-1 min-h-0 overflow-auto p-4 sm:p-5"
  }, children), foot && React.createElement("div", {
    className: "shrink-0 flex flex-wrap justify-end gap-2 px-4 sm:px-5 py-3 border-t border-slate-200 bg-white"
  }, foot)));
};
let askNow = null;
const ask = q => new Promise(done => {
  if (askNow) askNow({
    ...q,
    done
  });else done(window.confirm(plainText(`${q.title}\n${q.text || ''}`)));
});
const AskHost = () => {
  const [q, setQ] = useState(null);
  useEffect(() => {
    askNow = setQ;
    return () => {
      askNow = null;
    };
  }, []);
  const answer = v => {
    const done = q && q.done;
    setQ(null);
    if (done) done(v);
  };
  if (!q) return null;
  return React.createElement(Modal, {
    isOpen: true,
    onClose: () => answer(false),
    title: furi(q.title),
    maxWidth: "max-w-md",
    foot: React.createElement(React.Fragment, null, q.no !== null && React.createElement(Btn, {
      onClick: () => answer(false),
      className: "flex-1"
    }, furi(q.no || 'やめる')), React.createElement(Btn, {
      tone: q.tone || 'main',
      "data-first": true,
      onClick: () => answer(true),
      className: "flex-1"
    }, furi(q.yes || 'はい')))
  }, React.createElement("p", {
    className: "text-slate-700 leading-loose whitespace-pre-line"
  }, furi(q.text || '')));
};
const Toast = ({
  toast,
  onClose
}) => {
  const text = toast ? plainText(toast.message) : '';
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(onClose, (toast.type === 'error' || toast.act ? 5500 : 2800) + text.length * 60);
    return () => clearTimeout(t);
  }, [toast && toast.id]);
  return React.createElement("div", {
    role: "status",
    "aria-live": "polite",
    className: "fixed inset-x-0 z-[150] flex justify-center px-3 pointer-events-none no-print toast-area"
  }, toast && React.createElement("div", {
    key: toast.id,
    className: `pointer-events-auto flex items-center gap-3 pl-4 pr-2 py-1.5 rounded-2xl shadow-xl text-white font-bold max-w-[34rem] animate-toast ${toast.type === 'error' ? 'bg-rose-700' : toast.type === 'info' ? 'bg-blue-800' : 'bg-slate-800'}`
  }, React.createElement("i", {
    className: `bi ${toast.type === 'error' ? 'bi-exclamation-triangle-fill' : toast.type === 'info' ? 'bi-info-circle-fill' : 'bi-check-circle-fill text-emerald-300'} text-lg shrink-0`,
    "aria-hidden": "true"
  }), React.createElement("span", {
    className: "min-w-0 py-1.5 leading-relaxed"
  }, furi(toast.message)), toast.act && React.createElement("button", {
    type: "button",
    onClick: () => {
      const {
        act
      } = toast;
      onClose();
      act.run();
    },
    className: "shrink-0 min-h-[48px] px-3 rounded-xl bg-white text-slate-900 font-bold"
  }, furi(toast.act.label)), React.createElement("button", {
    type: "button",
    onClick: onClose,
    "aria-label": "\u304A\u77E5\u3089\u305B\u3092\u9589\u3058\u308B",
    className: "shrink-0 w-12 h-12 rounded-xl text-white hover:bg-white/20"
  }, React.createElement("i", {
    className: "bi bi-x-lg",
    "aria-hidden": "true"
  }))));
};
class Guard extends React.Component {
  constructor(p) {
    super(p);
    this.state = {
      bad: false
    };
  }
  static getDerivedStateFromError() {
    return {
      bad: true
    };
  }
  render() {
    return this.state.bad ? this.props.instead : this.props.children;
  }
}
const Broken = ({
  kid,
  keep
}) => {
  const t = kid ? furi : plainText;
  return React.createElement("div", {
    role: "alert",
    className: "flex-1 flex"
  }, React.createElement("div", {
    className: "m-auto max-w-md p-6 text-center"
  }, React.createElement("i", {
    className: "bi bi-exclamation-triangle-fill text-5xl text-amber-700",
    "aria-hidden": "true"
  }), React.createElement("p", {
    className: "mt-3 text-lg font-bold text-slate-900 leading-loose"
  }, t('{画面|がめん}を うまく 出せませんでした。{作品|さくひん}は、この{端末|たんまつ}に のこっています。')), React.createElement("div", {
    className: "mt-4 flex flex-wrap justify-center gap-2"
  }, React.createElement(Btn, {
    tone: "dark",
    icon: "bi-arrow-clockwise",
    onClick: () => window.location.reload()
  }, t('{開|ひら}き{直|なお}す')), React.createElement(Btn, {
    icon: "bi-download",
    onClick: keep
  }, t('{作品|さくひん}を ファイルに する')))));
};
const FullBar = ({
  text,
  children
}) => React.createElement("div", {
  role: "alert",
  className: "shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 sm:px-4 py-1.5 bg-rose-50 border-b-2 border-rose-700 text-rose-950 no-print kb-hide [&_.btn]:!px-3 max-sm:[&_.btn]:text-sm"
}, React.createElement("p", {
  className: "flex-[1_1_240px] min-w-0 font-bold leading-relaxed max-sm:text-sm max-sm:leading-loose"
}, React.createElement("i", {
  className: "bi bi-exclamation-triangle-fill mr-2 text-rose-700",
  "aria-hidden": "true"
}), furi(text)), React.createElement("div", {
  className: "flex gap-2"
}, children));
const Menu = ({
  label,
  icon = 'bi-three-dots',
  items,
  tone = 'plain',
  className = '',
  children
}) => {
  const [open, setOpen] = useState(false),
    [spot, setSpot] = useState(null),
    twice = useTwice();
  const root = useRef(null),
    list = useRef(null);
  useLayoutEffect(() => {
    if (!open) {
      setSpot(null);
      return;
    }
    const b = root.current.getBoundingClientRect(),
      m = list.current.getBoundingClientRect(),
      W = window.innerWidth,
      H = window.innerHeight,
      down = H - b.bottom > m.height + 8 || H - b.bottom > b.top;
    setSpot({
      left: Math.max(8, Math.min(b.left + b.width / 2 < W / 2 ? b.left : b.right - m.width, W - m.width - 8)),
      ...(down ? {
        top: b.bottom + 4,
        maxHeight: H - b.bottom - 12
      } : {
        bottom: H - b.top + 4,
        maxHeight: b.top - 12
      })
    });
    const first = list.current.querySelector('[role="menuitem"]:not([disabled])');
    if (first) first.focus({
      preventScroll: true
    });
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const shut = () => setOpen(false),
      away = e => {
        if (root.current && !root.current.contains(e.target)) shut();
      };
    const slid = e => {
      if (!list.current || !list.current.contains(e.target)) shut();
    };
    const key = e => {
      if (e.key === 'Tab') {
        shut();
        return;
      }
      if (!['Escape', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        shut();
        const b = root.current.querySelector('button');
        if (b) b.focus();
        return;
      }
      const all = Array.from(list.current.querySelectorAll('[role="menuitem"]:not([disabled])')),
        at = all.indexOf(document.activeElement);
      const next = all[(at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length];
      if (next) next.focus();
    };
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', key, true);
    document.addEventListener('scroll', slid, true);
    window.addEventListener('resize', shut);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('scroll', slid, true);
      window.removeEventListener('resize', shut);
    };
  }, [open]);
  return React.createElement("div", {
    ref: root,
    className: "shrink-0 flex"
  }, React.createElement(Btn, {
    tone: tone,
    icon: icon,
    label: label,
    "aria-haspopup": "menu",
    "aria-expanded": open,
    onClick: () => {
      if (!twice()) setOpen(v => !v);
    },
    className: className
  }, children), open && React.createElement("div", {
    ref: list,
    role: "menu",
    "aria-label": label,
    style: spot || {
      visibility: 'hidden'
    },
    className: "fixed z-[120] w-max max-w-[calc(100vw-16px)] overflow-y-auto py-1 bg-white border border-slate-300 rounded-xl shadow-xl"
  }, items.filter(Boolean).map((x, i) => React.createElement("button", {
    key: i,
    type: "button",
    role: "menuitem",
    disabled: x.off,
    onClick: () => {
      setOpen(false);
      const b = root.current.querySelector('button');
      if (b) b.focus({
        preventScroll: true
      });
      x.run();
    },
    className: `w-full min-h-[48px] px-4 py-2 flex items-center gap-3 text-left font-bold enabled:hover:bg-slate-100 focus:bg-slate-100 disabled:text-slate-500 ${x.tone === 'danger' ? 'text-rose-700' : 'text-slate-700'}`
  }, React.createElement("i", {
    className: `bi ${x.icon} text-lg`,
    "aria-hidden": "true"
  }), React.createElement("span", null, furi(x.text))))));
};
const TAB_ON = {
  orange: 'bg-white text-orange-900 shadow-sm',
  rose: 'bg-white text-rose-800 shadow-sm',
  green: 'bg-white text-emerald-900 shadow-sm'
};
const Tabs = ({
  value,
  onChange,
  items,
  label,
  tone = 'orange',
  className = ''
}) => React.createElement("div", {
  role: "tablist",
  "aria-label": label,
  className: `flex p-1 gap-1 rounded-xl bg-slate-200 ${className}`
}, items.map(([v, show, name]) => React.createElement("button", {
  key: v,
  type: "button",
  role: "tab",
  "aria-selected": value === v,
  "aria-label": name,
  onClick: () => onChange(v),
  className: `flex-1 min-h-[48px] px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 ${value === v ? TAB_ON[tone] : 'text-slate-700 hover:bg-slate-100'}`
}, show)));
const fitHeight = el => {
  if (el) {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }
};
const Snippet = ({
  text,
  start,
  end,
  around = 12
}) => React.createElement(React.Fragment, null, start > around ? '…' : '', text.slice(Math.max(0, start - around), start).replace(/\n/g, ' '), React.createElement("mark", {
  className: "bg-amber-200 text-slate-900 font-bold rounded px-0.5"
}, text.slice(start, end).replace(/\n/g, ' ')), text.slice(end, end + around).replace(/\n/g, ' '), end + around < text.length ? '…' : '');
const STATUS = {
  draft: ['{下書|したが}き', 'bg-slate-200 text-slate-800'],
  submitted: ['{提出|ていしゅつ}ずみ', 'bg-blue-100 text-blue-900'],
  rework: ['{再提出|さいていしゅつ}', 'bg-amber-200 text-amber-950'],
  completed: ['{完了|かんりょう}', 'bg-emerald-100 text-emerald-900']
};
const statusOf = d => STATUS[d.status] || STATUS.rework;
const StatusChip = ({
  draft,
  plain
}) => {
  const [text, color] = statusOf(draft);
  return React.createElement("span", {
    className: `inline-flex items-center shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${color}`
  }, plain ? plainText(text) : furi(text));
};
const STAMP_NAMES = {
  hanamaru: 'はなまる',
  sakura: 'よくできました',
  star: 'がんばったね',
  seen: '見ました'
};
const ring = (n, r, at) => Array.from({
  length: n
}, (_, i) => {
  const a = i / n * Math.PI * 2 - Math.PI / 2;
  return at(50 + r * Math.cos(a), 50 + r * Math.sin(a), i * 360 / n, i);
});
const Stamp = ({
  id,
  size = 56
}) => {
  if (!STAMP_NAMES[id]) return null;
  const red = '#d11f45';
  const word = (t, y, s) => React.createElement("text", {
    x: "50",
    y: y,
    textAnchor: "middle",
    fontSize: s,
    fontWeight: "700",
    fill: red,
    fontFamily: "\"Zen Maru Gothic\", sans-serif"
  }, t);
  return React.createElement("svg", {
    viewBox: "0 0 100 100",
    width: size,
    height: size,
    role: "img",
    "aria-label": `スタンプ：${STAMP_NAMES[id]}`,
    className: "shrink-0"
  }, React.createElement("g", {
    fill: "none",
    stroke: red,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    transform: id === 'seen' ? 'rotate(-8 50 50)' : undefined
  }, id === 'hanamaru' && React.createElement(React.Fragment, null, React.createElement("path", {
    strokeWidth: "4.5",
    d: "M50 52c-3-1-3-7 2-8 7-1 11 6 9 12-2 8-12 11-19 7-9-5-10-17-4-25 7-9 21-10 30-3 10 9 10 25 2 34-10 11-28 11-38 1-6-6-8-15-6-23"
  }), React.createElement("path", {
    strokeWidth: "4",
    d: ring(8, 0, (_x, _y, _d, i) => {
      const p = (k, r) => {
        const a = (i + k) / 8 * Math.PI * 2;
        return `${(50 + r * Math.cos(a)).toFixed(1)} ${(52 + r * Math.sin(a)).toFixed(1)}`;
      };
      return `${i ? '' : `M${p(0, 35)}`}Q${p(0.5, 57)} ${p(1, 35)}`;
    }).join('')
  })), id === 'sakura' && React.createElement(React.Fragment, null, React.createElement("g", {
    strokeWidth: "3"
  }, ring(5, 22, (x, y, d, i) => React.createElement("path", {
    key: i,
    transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${d})`,
    d: "M0 21C-15 15-21-3-12-18Q-6-24 0-15Q6-24 12-18C21-3 15 15 0 21Z",
    fill: "#fff1f3"
  }))), React.createElement("circle", {
    cx: "50",
    cy: "50",
    r: "25",
    fill: "#fff",
    stroke: "none"
  })), id === 'star' && React.createElement("path", {
    strokeWidth: "4",
    fill: "#fff7e0",
    d: ring(10, 1, (_x, _y, _d, i) => {
      const r = i % 2 ? 23 : 46,
        a = i / 10 * Math.PI * 2 - Math.PI / 2;
      return `${i ? 'L' : 'M'}${(50 + r * Math.cos(a)).toFixed(1)} ${(52 + r * Math.sin(a)).toFixed(1)}`;
    }).join('') + 'Z'
  }), id === 'seen' && React.createElement(React.Fragment, null, React.createElement("rect", {
    x: "8",
    y: "24",
    width: "84",
    height: "52",
    rx: "12",
    strokeWidth: "4.5"
  }), React.createElement("rect", {
    x: "14",
    y: "30",
    width: "72",
    height: "40",
    rx: "8",
    strokeWidth: "1.5"
  }))), id === 'sakura' && React.createElement(React.Fragment, null, word('よく', 47, 14), word('できました', 61, 9.5)), id === 'star' && React.createElement(React.Fragment, null, word('がんばっ', 54, 10), word('たね', 66, 11)), id === 'seen' && word('見ました', 57.5, 18));
};
const isStandaloneApp = () => window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
const useInstall = () => {
  const [can, setCan] = useState(!!window.__deferredInstallPrompt),
    [done, setDone] = useState(isStandaloneApp()),
    [help, setHelp] = useState(false);
  useEffect(() => {
    const ready = () => setCan(true),
      ok = () => {
        setCan(false);
        setDone(true);
      };
    window.addEventListener('pwa-installable', ready);
    window.addEventListener('pwa-installed', ok);
    return () => {
      window.removeEventListener('pwa-installable', ready);
      window.removeEventListener('pwa-installed', ok);
    };
  }, []);
  if (done || !can && !isIos()) return null;
  const add = async () => {
    const p = window.__deferredInstallPrompt;
    if (!p) {
      setHelp(true);
      return;
    }
    window.__deferredInstallPrompt = null;
    setCan(false);
    try {
      await p.prompt();
    } catch (e) {}
  };
  return {
    add,
    help,
    closeHelp: () => setHelp(false)
  };
};
const InstallHelp = ({
  install
}) => React.createElement(Modal, {
  isOpen: !!(install && install.help),
  onClose: install ? install.closeHelp : () => {},
  title: furi('ホーム{画面|がめん}に{追加|ついか}するには'),
  maxWidth: "max-w-sm"
}, React.createElement("ol", {
  className: "list-decimal pl-6 space-y-2 leading-loose text-slate-700"
}, React.createElement("li", null, "\u304C\u3081\u3093\u306E \u4E0B\uFF08\u307E\u305F\u306F \u4E0A\uFF09\u306B\u3042\u308B ", React.createElement("i", {
  className: "bi bi-box-arrow-up",
  "aria-label": "\u5171\u6709"
}), " \u3092 \u304A\u3059"), React.createElement("li", null, "\u300C\u30DB\u30FC\u30E0\u753B\u9762\u306B\u8FFD\u52A0\u300D\u3092 \u3048\u3089\u3076"), React.createElement("li", null, "\u53F3\u4E0A\u306E\u300C\u8FFD\u52A0\u300D\u3092 \u304A\u3059")));
const UpdateBanner = () => {
  const [no, setNo] = useState(0),
    [closed, setClosed] = useState(0);
  useEffect(() => {
    const look = () => setNo(window.__pwaUpdateNo || 0);
    look();
    window.addEventListener('pwa-update-ready', look);
    return () => window.removeEventListener('pwa-update-ready', look);
  }, []);
  if (no <= closed) return null;
  return React.createElement("div", {
    role: "status",
    className: "shrink-0 flex items-center gap-2 px-3 sm:px-4 py-1 bg-slate-800 text-white no-print kb-hide"
  }, React.createElement("i", {
    className: "bi bi-arrow-clockwise text-lg shrink-0",
    "aria-hidden": "true"
  }), React.createElement("span", {
    className: "text-sm font-bold flex-1 min-w-0"
  }, "\u3042\u305F\u3089\u3057\u3044 \u30D0\u30FC\u30B8\u30E7\u30F3\u304C \u3042\u308A\u307E\u3059"), React.createElement("button", {
    type: "button",
    onClick: () => window.__pwaApplyUpdate(),
    className: "shrink-0 min-h-[48px] px-4 rounded-xl bg-white text-slate-900 text-sm font-bold hover:bg-slate-100"
  }, "\u3055\u3044\u3057\u3093\u306B \u3059\u308B"), React.createElement("button", {
    type: "button",
    onClick: () => setClosed(no),
    "aria-label": "\u3042\u3068\u306B\u3059\u308B",
    className: "shrink-0 w-12 h-12 rounded-xl text-white hover:bg-white/20"
  }, React.createElement("i", {
    className: "bi bi-x-lg",
    "aria-hidden": "true"
  })));
};
const downloadParts = (name, parts, type = 'application/json') => {
  const url = URL.createObjectURL(new Blob(parts, {
    type
  }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name.replace(/[\\/:*?"<>|\n\r\t]/g, '_');
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
};
const today = () => {
  const d = new Date(),
    z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};
const ago = (ts, now = Date.now()) => {
  const m = Math.floor((now - (ts || 0)) / 60000);
  if (!ts || m < 0) return '';
  return m < 1 ? 'たったいま' : m < 60 ? `${m}分前` : m < 1440 ? `${Math.floor(m / 60)}時間前` : m < 43200 ? `${Math.floor(m / 1440)}日前` : new Date(ts).toLocaleDateString('ja-JP');
};
const SEP = '\u0001',
  SUB = '\u0002',
  OUT = '\u0003';
const NONE = [];
const PaperLine = memo(({
  l,
  text,
  flags,
  chars
}) => {
  const c = text ? text.split(SEP) : NONE,
    f = flags ? flags.split(',') : NONE;
  const cells = [];
  for (let r = 0; r < chars; r++) {
    const [body, out] = (c[r] || '').split(OUT),
      [ch, tail] = body.split(SUB),
      [cls, no] = (f[r] || '').split('|');
    cells.push(React.createElement("div", {
      key: r,
      className: cls ? `gc ${cls}` : 'gc',
      "data-p": `${l}:${r}`
    }, ch && React.createElement("span", {
      className: ch.length > 1 && /[、。！？」』）]/.test(ch) ? 'two' : undefined
    }, ch), tail && React.createElement("span", {
      className: "tail"
    }, tail), out && React.createElement("span", {
      className: "out"
    }, out), no && React.createElement("b", {
      className: "mno"
    }, no)));
  }
  return React.createElement("div", {
    className: "gl"
  }, cells);
});
const lineText = line => line.map(x => upright(x.c) + (x.tail ? (x.out ? OUT : SUB) + x.tail : '')).join(SEP).replace(/\u0001+$/, '');
const flagsOf = (lines, marks, pick, on, showDone) => {
  if (!marks.length && !pick) return NONE;
  const tops = new Map(),
    nos = new Map(),
    left = new Map(marks.filter(m => showDone || m.status !== 'resolved').map(m => [m.id, m]));
  const label = (cell, m) => {
    nos.set(cell, [...(nos.get(cell) || NONE), m.no]);
    left.delete(m.id);
  };
  for (const line of lines) for (const x of line) {
    const m = x.idx === null ? null : correctionAt(marks, x, showDone, on);
    if (m) {
      tops.set(x, m);
      if (left.has(m.id)) label(x, m);
    }
  }
  for (const m of Array.from(left.values())) for (const x of tops.keys()) if (m.start < endOf(x) && m.end > x.idx && m.end > m.start) {
    label(x, m);
    break;
  }
  return lines.map(line => {
    const out = line.map(x => {
      const m = tops.get(x),
        picked = pick && x.idx !== null && x.idx < pick[1] && endOf(x) > pick[0];
      return `${m ? `m m-${m.status === 'resolved' ? 'done' : m.kind}${m.id === on ? ' m-on' : ''}` : ''}${picked ? ' m-pick' : ''}${nos.has(x) ? `|${nos.get(x).sort((a, b) => a - b).join('・')}` : ''}`;
    });
    return out.some(Boolean) ? out.join(',') : '';
  });
};
const MIN_CELL = 22,
  MAX_CELL = 46,
  EDGE = 14;
const GenkoPaper = ({
  draft,
  settings,
  marks = NONE,
  on = null,
  pick = null,
  caret = null,
  look = null,
  showDone = false,
  onMark,
  onPick,
  onTap,
  zoom = 1,
  hideName = false,
  label
}) => {
  const chars = settings.charsPerLine,
    per = linesPerPageOf(chars);
  const box = useRef(null);
  const [cell, setCell] = useState(0);
  const layout = useMemo(() => parseGenkoPaper(draft.title, hideName ? '' : draft.class, hideName ? '' : draft.name, draft.content, settings), [draft.title, draft.class, draft.name, draft.content, hideName, chars, settings.kinsokuMode]);
  const texts = useMemo(() => layout.lines.map(lineText), [layout]);
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);
  useLayoutEffect(() => {
    const el = box.current;
    const fit = () => {
      const outside = settings.kinsokuMode === 'burasagari' ? 0.8 : 0.1;
      const h = el.clientHeight - EDGE * 2 - 24;
      setCell(Math.round(Math.max(MIN_CELL, Math.min(MAX_CELL, Math.floor(h / (chars + outside)))) * zoom));
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    return () => ro.disconnect();
  }, [chars, zoom, settings.kinsokuMode]);
  const target = look !== null ? look : caret;
  const spot = target === null ? null : cellOf(layout, target, chars);
  const spotKey = spot ? `${spot.line}:${spot.row}` : '';
  useEffect(() => {
    const el = box.current;
    if (!spot || !cell) return;
    const to = el.querySelector(`[data-p="${spot.line}:${Math.min(spot.row, chars - 1)}"]`);
    if (!to) return;
    const a = el.getBoundingClientRect(),
      b = to.getBoundingClientRect(),
      pad = cell * 1.5;
    let dx = 0,
      dy = 0;
    if (b.left < a.left + pad) dx = b.left - (a.left + a.width * 0.45);else if (b.right > a.right - cell * 0.5) dx = b.right - (a.right - a.width * 0.45);
    if (b.top < a.top) dy = b.top - a.top - pad;else if (b.bottom > a.bottom - 8) dy = b.bottom - a.bottom + pad;
    if (dx || dy) el.scrollBy({
      left: dx,
      top: dy,
      behavior: 'auto'
    });
  }, [spotKey, cell]);
  useEffect(() => {
    const el = box.current;
    const wheel = e => {
      if (e.ctrlKey || e.shiftKey || e.altKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollHeight > el.clientHeight + 2) return;
      e.preventDefault();
      el.scrollLeft -= e.deltaY;
    };
    el.addEventListener('wheel', wheel, {
      passive: false
    });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  const hit = e => {
    const el = document.elementFromPoint(e.clientX, e.clientY),
      g = el && el.closest && el.closest('.gc');
    if (!g || !box.current.contains(g)) return null;
    const [l, r] = g.dataset.p.split(':').map(Number);
    return {
      l,
      r,
      cell: (layout.lines[l] || NONE)[r] || null
    };
  };
  const inText = h => h && h.cell && h.cell.idx !== null;
  const fingers = useRef(new Map()),
    pan = useRef(null);
  const down = e => {
    if (!onPick || e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType === 'touch') {
      fingers.current.set(e.pointerId, e.clientY);
      if (fingers.current.size > 1) {
        drop();
        pan.current = {
          top: box.current.scrollTop,
          moved: 0
        };
        return;
      }
    }
    const h = hit(e);
    if (!inText(h)) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {}
    dragRef.current = [h.cell, h.cell];
    setDrag(dragRef.current);
  };
  const move = e => {
    const f = fingers.current;
    if (pan.current && f.has(e.pointerId)) {
      pan.current.moved += (e.clientY - f.get(e.pointerId)) / f.size;
      f.set(e.pointerId, e.clientY);
      box.current.scrollTop = pan.current.top - pan.current.moved;
      return;
    }
    if (!dragRef.current) return;
    const h = hit(e);
    if (inText(h) && h.cell !== dragRef.current[1]) {
      dragRef.current = [dragRef.current[0], h.cell];
      setDrag(dragRef.current);
    }
  };
  const drop = () => {
    dragRef.current = null;
    setDrag(null);
  };
  const lift = e => {
    fingers.current.delete(e.pointerId);
    if (!fingers.current.size) pan.current = null;
  };
  const markOn = cell => {
    const all = marksAt(marks, cell, showDone);
    return all[(all.findIndex(m => m.id === on) + 1) % all.length] || null;
  };
  const up = e => {
    const d = dragRef.current;
    lift(e);
    if (!d) return;
    drop();
    const m = d[0] === d[1] && markOn(d[0]);
    if (m && onMark) {
      onMark(m);
      return;
    }
    const [a, z] = d[0].idx <= d[1].idx ? d : [d[1], d[0]];
    onPick(a.idx, endOf(z));
  };
  const cancel = e => {
    lift(e);
    drop();
  };
  const click = e => {
    if (onPick) return;
    const h = hit(e);
    if (!h) return;
    const m = inText(h) && markOn(h.cell);
    if (m && onMark) onMark(m);else if (onTap) onTap(h.l < layout.head ? 'title' : placeOf(layout, h.l, h.r, draft.content.length));
  };
  const range = drag ? [Math.min(drag[0].idx, drag[1].idx), Math.max(endOf(drag[0]), endOf(drag[1]))] : pick;
  const flags = useMemo(() => flagsOf(layout.lines, marks, range, on, showDone), [layout, marks, range && range[0], range && range[1], on, showDone]);
  const pages = Math.max(1, Math.ceil(Math.max(layout.used, layout.head, spot && caret !== null ? spot.line + 1 : 0) / per));
  const caretAt = caret !== null && look === null ? spot : caret !== null ? cellOf(layout, caret, chars) : null;
  return React.createElement("div", {
    ref: box,
    className: `paper-box absolute inset-0 ${onPick ? 'picking' : ''}`,
    onPointerDown: down,
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: cancel,
    onClick: click
  }, React.createElement("div", {
    className: "font-genko w-max mx-auto flex flex-row-reverse gap-4 select-none",
    style: {
      '--c': `${cell || MIN_CELL}px`,
      padding: EDGE,
      visibility: cell ? 'visible' : 'hidden'
    },
    "aria-hidden": label ? undefined : true,
    role: label ? 'img' : undefined,
    "aria-label": label
  }, Array.from({
    length: pages
  }, (_, p) => React.createElement("div", {
    key: p,
    className: "relative"
  }, React.createElement("p", {
    className: "h-6 text-xs font-sans font-bold text-emerald-900 text-right"
  }, p + 1, "\u307E\u3044\u76EE"), React.createElement("div", {
    className: "sheet relative shadow-md"
  }, Array.from({
    length: per
  }, (_x, i) => {
    const l = p * per + i;
    return React.createElement(PaperLine, {
      key: i,
      l: l,
      text: texts[l] || '',
      flags: flags[l] || '',
      chars: chars
    });
  }), caretAt && Math.floor(caretAt.line / per) === p && React.createElement("div", {
    className: "caret",
    style: {
      width: cell - 6,
      right: caretAt.line % per * cell + 3,
      top: Math.min(caretAt.row, chars) * cell - 1
    }
  }))))));
};
const PaperPane = ({
  children,
  tools,
  className = '',
  ...paper
}) => {
  const [zoom, setZoom] = useState(1);
  return React.createElement("div", {
    className: `relative min-w-0 min-h-0 bg-slate-200/70 overflow-hidden ${className}`
  }, React.createElement(GenkoPaper, {
    ...paper,
    zoom: zoom
  }), React.createElement("div", {
    className: "absolute left-2 bottom-4 z-10 flex gap-1.5"
  }, React.createElement(Btn, {
    icon: "bi-zoom-out",
    label: "\u539F\u7A3F\u7528\u7D19\u3092\u5C0F\u3055\u304F\u3059\u308B",
    disabled: zoom <= 1,
    onClick: () => setZoom(z => Math.max(1, +(z - 0.35).toFixed(2))),
    className: "shadow-md"
  }), React.createElement(Btn, {
    icon: "bi-zoom-in",
    label: "\u539F\u7A3F\u7528\u7D19\u3092\u5927\u304D\u304F\u3059\u308B",
    disabled: zoom >= 2.4,
    onClick: () => setZoom(z => Math.min(2.4, +(z + 0.35).toFixed(2))),
    className: "shadow-md"
  }), tools), children);
};
const DiffViewer = ({
  before,
  now
}) => {
  const parts = useMemo(() => {
    try {
      return diffTexts(before, now);
    } catch (e) {
      return [[0, now]];
    }
  }, [before, now]);
  const box = useRef(null);
  return React.createElement("div", {
    className: "absolute inset-0 flex flex-col bg-white"
  }, React.createElement("p", {
    className: "shrink-0 flex flex-wrap gap-x-5 gap-y-1 px-4 py-2 border-b border-slate-200 bg-slate-50 text-sm font-bold text-slate-700"
  }, React.createElement("span", null, React.createElement("i", {
    className: "inline-block w-4 h-4 align-[-3px] mr-1 bg-blue-100 border-r-[3px] border-blue-700",
    "aria-hidden": "true"
  }), "\u5150\u7AE5\u304C\u66F8\u304D\u8DB3\u3057\u305F\u3068\u3053\u308D"), React.createElement("span", null, React.createElement("i", {
    className: "inline-block w-4 h-4 align-[-3px] mr-1 bg-rose-100 bg-[linear-gradient(transparent_45%,#881337_45%_58%,transparent_58%)]",
    "aria-hidden": "true"
  }), "\u5150\u7AE5\u304C\u6D88\u3057\u305F\u3068\u3053\u308D")), React.createElement("div", {
    ref: box,
    className: "paper-box relative flex-1 min-h-0 p-5"
  }, React.createElement("div", {
    className: "diff-text font-genko text-slate-800 h-full"
  }, parts.map(([op, text], i) => op === 1 ? React.createElement("ins", {
    key: i
  }, text) : op === -1 ? React.createElement("del", {
    key: i
  }, text) : React.createElement("span", {
    key: i
  }, text)))));
};
const KinsokuSample = ({
  mode
}) => {
  const {
    lines
  } = parseGenkoPaper('', '', '', '大きい木だ。つぎ', {
    charsPerLine: 5,
    kinsokuMode: mode
  });
  return React.createElement("span", {
    "aria-hidden": "true",
    className: "font-genko shrink-0 inline-flex flex-row-reverse border border-green-800 bg-[#fffdf6] mb-1",
    style: {
      '--c': '20px'
    }
  }, [1, 2].map(i => React.createElement(PaperLine, {
    key: i,
    l: i,
    text: lineText(lines[i] || NONE),
    flags: "",
    chars: 5
  })));
};
const KINSOKU_TEXT = {
  school: ['{前|まえ}の行の いちばん下のマスに、いっしょに{書|か}く', '国語の{教科書|きょうかしょ}と同じ{書|か}き方'],
  oidashi: ['{前|まえ}の字と いっしょに、つぎの行へ {送|おく}る', ''],
  burasagari: ['マスの{外|そと}に、{小|ちい}さく出す', '']
};
const PaperChoice = ({
  value,
  onChange,
  plain
}) => {
  const t = plain ? plainText : furi,
    name = useId();
  const row = 'flex items-center gap-3 min-h-[48px] px-3 py-1.5 rounded-xl border font-bold text-slate-800 cursor-pointer';
  const look = on => `${row} ${on ? 'border-orange-700 bg-orange-50' : 'border-slate-300 hover:bg-slate-50'}`;
  return React.createElement("div", {
    className: "space-y-5"
  }, React.createElement("fieldset", {
    className: "space-y-2"
  }, React.createElement("legend", {
    className: "font-bold text-slate-800 mb-1"
  }, t('{用紙|ようし}の大きさ')), [[20, '20字 × 20行（400字）', '3年生から'], [15, '15字 × 16行（240字）', '1・2年生に']].map(([n, text, who]) => React.createElement("label", {
    key: n,
    className: look(value.charsPerLine === n)
  }, React.createElement("input", {
    type: "radio",
    name: `${name}c`,
    checked: value.charsPerLine === n,
    onChange: () => onChange({
      charsPerLine: n
    }),
    className: "w-5 h-5 accent-orange-700 shrink-0"
  }), React.createElement("span", null, text, React.createElement("span", {
    className: "ml-2 text-sm font-normal text-slate-600 whitespace-nowrap"
  }, who))))), React.createElement("fieldset", {
    className: "space-y-2"
  }, React.createElement("legend", {
    className: "font-bold text-slate-800 mb-1"
  }, t('行のはじめに「、」「。」が{来|く}るとき')), KINSOKU.map(k => React.createElement("label", {
    key: k,
    className: look(value.kinsokuMode === k)
  }, React.createElement("input", {
    type: "radio",
    name: `${name}k`,
    checked: value.kinsokuMode === k,
    onChange: () => onChange({
      kinsokuMode: k
    }),
    className: "w-5 h-5 accent-orange-700 shrink-0"
  }), React.createElement("span", {
    className: "flex-1 min-w-0 leading-relaxed"
  }, t(KINSOKU_TEXT[k][0]), KINSOKU_TEXT[k][1] && React.createElement("span", {
    className: "block text-sm font-normal text-slate-600"
  }, t(KINSOKU_TEXT[k][1]))), React.createElement(KinsokuSample, {
    mode: k
  })))));
};
const KIND_NAMES = {
  fix: 'なおす',
  ask: '問いかけ',
  good: 'よいところ'
};
const KIND_COLORS = {
  fix: '#d11f45',
  ask: '#1d4ed8',
  good: '#c2410c'
};
const PrintHalf = ({
  from,
  lines,
  chars,
  flags
}) => React.createElement("div", {
  className: `print-half ${chars === 20 ? '' : 'few'}`
}, Array.from({
  length: linesPerPageOf(chars) / 2
}, (_, i) => React.createElement(PaperLine, {
  key: i,
  l: from + i,
  text: lineText(lines[from + i] || NONE),
  flags: flags[from + i] || '',
  chars: chars
})));
const layoutOf = (d, settings, opt) => parseGenkoPaper(d.title, opt.hideName ? '' : d.class, opt.hideName ? '' : d.name, d.content, settings);
const pagesOf = ({
  used,
  head
}, settings) => Math.max(1, Math.ceil(Math.max(used, head) / linesPerPageOf(settings.charsPerLine)));
const PrintWork = ({
  draft,
  settings,
  opt,
  first = 1
}) => {
  const chars = settings.charsPerLine,
    per = linesPerPageOf(chars),
    layout = layoutOf(draft, settings, opt),
    {
      lines
    } = layout,
    pages = pagesOf(layout, settings);
  const marks = opt.marks ? marksOf(draft) : NONE,
    flags = flagsOf(lines, marks, null, null, true);
  const who = opt.hideName ? '' : `${draft.class} ${draft.name}`.trim();
  return React.createElement(React.Fragment, null, Array.from({
    length: pages
  }, (_, p) => React.createElement("div", {
    key: p,
    className: "print-page font-genko"
  }, React.createElement("div", {
    className: "print-grid"
  }, React.createElement(PrintHalf, {
    from: p * per + per / 2,
    lines: lines,
    chars: chars,
    flags: flags
  }), React.createElement("div", {
    className: "print-mid"
  }, React.createElement("div", null, React.createElement("i", null), React.createElement("span", {
    className: "font-bold"
  }, upright(splitChars(draft.title || '無題').slice(0, 14).join(''))), p > 0 && who && React.createElement("span", {
    className: "text-sm"
  }, upright(who)), React.createElement("span", null, upright(String(first + p))))), React.createElement(PrintHalf, {
    from: p * per,
    lines: lines,
    chars: chars,
    flags: flags
  })))), opt.marks && (marks.length > 0 || draft.note || draft.stamp) && React.createElement("div", {
    className: "print-page print-notes",
    style: {
      height: 'auto',
      minHeight: '209mm',
      overflow: 'visible'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: '6mm',
      marginBottom: '6mm'
    }
  }, React.createElement("div", {
    style: {
      flex: 1
    }
  }, React.createElement("p", {
    style: {
      fontSize: '14pt',
      fontWeight: 700
    }
  }, "\u300C", draft.title || '無題', "\u300D\u3000", who), draft.note && React.createElement("p", {
    style: {
      marginTop: '2mm',
      whiteSpace: 'pre-line'
    }
  }, draft.note)), draft.stamp && React.createElement(Stamp, {
    id: draft.stamp,
    size: 96
  })), React.createElement("ol", null, marks.map(m => React.createElement("li", {
    key: m.id
  }, React.createElement("b", {
    className: "no",
    style: {
      background: KIND_COLORS[m.kind]
    }
  }, m.no), React.createElement("b", null, "\u300C", draft.content.slice(m.start, m.end), "\u300D"), "\uFF08", KIND_NAMES[m.kind], "\uFF09\u3000", cleanComment(m.comment))))));
};
const INDEX_ROWS = 22;
const PrintArea = memo(({
  job
}) => {
  if (!job) return null;
  const {
      drafts,
      opt
    } = job,
    paper = d => d.paper || job.settings,
    first = [];
  if (opt.index) drafts.reduce((at, d) => {
    first.push(at);
    return at + pagesOf(layoutOf(d, paper(d), opt), paper(d));
  }, 1);
  return React.createElement("div", {
    className: "print-only"
  }, opt.index && Array.from({
    length: Math.ceil(drafts.length / INDEX_ROWS)
  }, (_, p) => React.createElement("div", {
    key: p,
    className: "print-page"
  }, React.createElement("div", {
    className: "print-index"
  }, React.createElement("h2", null, "\u3082\u304F\u3058"), drafts.slice(p * INDEX_ROWS, (p + 1) * INDEX_ROWS).map((d, i) => React.createElement("p", {
    key: d.id
  }, React.createElement("span", {
    className: "t"
  }, upright(d.title || '無題')), React.createElement("i", null), !opt.hideName && React.createElement("span", null, d.name), React.createElement("span", null, upright(String(first[p * INDEX_ROWS + i])))))))), drafts.map((d, i) => opt.book ? React.createElement(PrintBook, {
    key: d.id,
    draft: d,
    opt: opt
  }) : React.createElement(PrintWork, {
    key: d.id,
    draft: d,
    settings: paper(d),
    opt: opt,
    first: first[i]
  })));
});
const PICS = new Pics(openBox(), {
  shrink: smallPic
});
const U = n => `calc(var(--u) * ${Math.round(n * 1000) / 1000})`;
const openPacks = async files => {
  const out = [];
  for (const f of files) {
    let full = false;
    const keep = async ({
      id,
      data
    }) => {
      if (isPicId(id) && isOurPic(data) && (await markOf(data)) === id && !(await PICS.add({
        id,
        mime: 'image/jpeg',
        data
      }))) full = true;
    };
    const pack = await readPack(f, keep).catch(() => null),
      pics = pack ? picIdsOf(...[...pack.drafts, ...pack.books].map(d => ({
        pics: normalizePics(d.pics)
      }))) : [];
    out.push({
      name: f.name,
      pack,
      full,
      lost: full ? 0 : (await PICS.missing(pics)).length
    });
  }
  return out;
};
const savePack = async (name, head, {
  drafts = [],
  books = []
}) => {
  const pics = picIdsOf(...drafts, ...books),
    lost = (await PICS.missing(pics)).length,
    more = picIdsOf(...drafts.map(d => d.seen || {}));
  downloadParts(name, await makePack(head, {
    drafts,
    books,
    pics: [...new Set([...pics, ...more])]
  }, id => PICS.get(id)));
  return lost;
};
const usePic = (id, small) => {
  const [, draw] = useState(0);
  useEffect(() => {
    if (!id) return undefined;
    const off = PICS.watch(id, () => draw(n => n + 1));
    PICS.load(id, small);
    return off;
  }, [id, small]);
  return id ? PICS.at(id, small) || PICS.at(id, true) : '';
};
const Pic = ({
  p,
  small,
  style,
  on,
  onClick
}) => {
  const url = usePic(p.pic, small),
    name = p.words || 'さし絵';
  return React.createElement("span", {
    className: `pic-box ${on ? 'pic-on' : ''}`,
    style: style,
    onClick: onClick
  }, React.createElement("span", {
    className: `pic pic-${p.shape}`
  }, url ? React.createElement("img", {
    src: url,
    alt: name,
    draggable: false,
    decoding: "async"
  }) : React.createElement("span", {
    className: "pic-wait",
    role: "img",
    "aria-label": `${name}（まだ とどいていません）`
  }, React.createElement("i", {
    className: "bi bi-image",
    "aria-hidden": "true"
  }))));
};
const picStyle = p => ({
  width: U(p.bw),
  height: U(p.bh)
});
const COLOR_NAMES = {
  orange: 'オレンジ',
  red: '赤',
  yellow: '黄色',
  green: 'みどり',
  sky: '水色',
  navy: '青',
  purple: 'むらさき',
  brown: '茶色'
};
const dayOf = at => {
  const d = new Date(at || Date.now());
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
};
const CoverPage = ({
  d,
  pics,
  small,
  on,
  onPic
}) => {
  const {
      lines,
      size
    } = coverTitle(d.title),
    plate = lines.length * size * 1.3 + 6,
    back = pics.find(p => p.size === 'full'),
    front = pics.filter(p => p !== back);
  const who = [d.class, d.name].map(x => (x || '').trim()).filter(Boolean),
    most = Math.max(0, ...who.map(x => splitChars(x).length)),
    ws = Math.min(5.4, 50 / Math.max(1, most));
  const high = Math.min(88, 136 - 12 - (who.length ? 9 + most * ws + 3 + 4 : 24)),
    wide = 100 - 13 - plate - 5 - 8,
    tall = (high - PIC_GAP * (front.length - 1)) / Math.max(1, front.length);
  return React.createElement("div", {
    className: `leaf cover cover-${bookOf(d).color}`
  }, back && React.createElement(Pic, {
    p: {
      ...back,
      shape: 'rectangle'
    },
    small: small,
    on: on === back.id,
    onClick: onPic && (() => onPic(back)),
    style: {
      position: 'absolute',
      inset: 0,
      width: '100%',
      height: '100%',
      borderRadius: 0
    }
  }), React.createElement("span", {
    className: "cover-line",
    "aria-hidden": "true"
  }), React.createElement("div", {
    className: "cover-title font-genko",
    style: {
      top: U(9),
      right: U(13),
      width: U(plate),
      fontSize: U(size)
    }
  }, React.createElement("span", null, lines.map((x, i) => React.createElement("span", {
    key: i,
    className: "block"
  }, upright(x))))), front.length > 0 && React.createElement("div", {
    className: "cover-pics",
    style: {
      left: U(8),
      top: U(12),
      width: U(wide),
      height: U(high),
      gap: U(PIC_GAP)
    }
  }, front.map(p => {
    const [x] = fitPics([p], wide * {
      s: 0.64,
      m: 0.84,
      l: 1
    }[p.size], tall);
    return React.createElement(Pic, {
      key: p.id,
      p: p,
      small: small,
      on: on === p.id,
      onClick: onPic && (() => onPic(p)),
      style: picStyle(x)
    });
  })), who.length > 0 && React.createElement("p", {
    className: "cover-name font-genko",
    style: {
      left: U(8),
      bottom: U(9),
      fontSize: U(ws),
      padding: `${U(1.5)} ${U(1.2)}`
    }
  }, who.map((x, i) => React.createElement("span", {
    key: i,
    className: "block"
  }, upright(x)))));
};
const TextPage = ({
  page,
  book,
  on,
  onPic
}) => React.createElement("div", {
  className: "leaf paper-leaf font-genko"
}, page.pics.length > 0 && React.createElement("div", {
  className: "leaf-pics",
  style: {
    top: U(10),
    left: U(9),
    width: U(TEXT_W),
    height: U(page.tall),
    gap: U(PIC_GAP)
  }
}, fitPics(page.pics, TEXT_W, page.tall).map(p => React.createElement(Pic, {
  key: p.id,
  p: p,
  on: on === p.id,
  onClick: onPic && (() => onPic(p)),
  style: picStyle(p)
}))), page.chars > 0 && React.createElement("p", {
  className: "leaf-text",
  style: {
    top: U(page.tall ? 10 + page.tall + PIC_GAP : 10),
    right: U(9),
    fontSize: U(book.size),
    lineHeight: U(TEXT_W / page.rows)
  }
}, page.lines.map((x, i) => React.createElement("span", {
  key: i,
  className: "block"
}, upright(x) || '\u3000'))), React.createElement("p", {
  className: "leaf-no",
  style: {
    bottom: U(4),
    fontSize: U(3.2)
  },
  "aria-hidden": "true"
}, page.no));
const EndPage = ({
  d
}) => React.createElement("div", {
  className: "leaf paper-leaf font-genko"
}, React.createElement("div", {
  className: "leaf-end",
  style: {
    left: U(14),
    bottom: U(16),
    fontSize: U(4),
    padding: U(5),
    lineHeight: 2,
    maxHeight: U(100)
  }
}, React.createElement("b", null, upright((d.title || '').trim() || 'だいめい なし')), d.name && React.createElement("span", null, upright(`作　${[d.class, d.name].filter(Boolean).join('　')}`)), React.createElement("span", null, upright(dayOf(d.pub ? d.pub.at : d.at || d.updatedTimestamp)), "\u3000\u306F\u3063\u3053\u3046"), React.createElement("span", null, "\u30AA\u30F3\u30E9\u30A4\u30F3\u51FA\u7248\u793E")));
const BookPage = ({
  d,
  book,
  i,
  small,
  on,
  onPic
}) => {
  const page = book.pages[i];
  return page.kind === 'cover' ? React.createElement(CoverPage, {
    d: d,
    pics: page.pics,
    small: small,
    on: on,
    onPic: onPic
  }) : page.kind === 'end' ? React.createElement(EndPage, {
    d: d
  }) : React.createElement(TextPage, {
    page: page,
    book: book,
    on: on,
    onPic: onPic
  });
};
const useBook = d => useMemo(() => makeBook(d), [d.content, d.pics, d.book]);
const BookStage = ({
  d,
  at,
  onAt,
  on,
  onPic,
  kid,
  className = '',
  children
}) => {
  const book = useBook(d),
    box = useRef(null),
    [look, setLook] = useState({
      u: 0,
      two: false
    }),
    from = useRef(null),
    more = React.Children.toArray(children).length;
  useLayoutEffect(() => {
    const el = box.current;
    const fit = () => {
      const w = el.clientWidth - 24,
        h = el.clientHeight - 16,
        one = Math.min(w / 100, h / 136),
        pair = Math.min(w / 200, h / 136);
      setLook({
        wide: el.clientWidth,
        two: pair >= one * 0.82,
        u: Math.max(1, pair >= one * 0.82 ? pair : one)
      });
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    return () => ro.disconnect();
  }, []);
  const spreads = spreadsOf(book.pages.length, look.two),
    now = Math.max(0, spreads.findIndex(s => s.includes(Math.min(at, book.pages.length - 1)))),
    show = spreads[now];
  const slim = look.wide < 290 + 52 * more;
  const go = step => {
    const s = spreads[now + step];
    if (s) onAt(s[0]);
  };
  const turn = useRef(go);
  turn.current = go;
  const down = e => {
    from.current = e.isPrimary ? {
      x: e.clientX,
      y: e.clientY
    } : null;
  };
  const up = e => {
    const f = from.current;
    from.current = null;
    if (!f) return;
    const dx = e.clientX - f.x,
      dy = e.clientY - f.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) turn.current(dx > 0 ? 1 : -1);
  };
  return React.createElement("div", {
    className: `book-stage flex flex-col min-w-0 min-h-0 ${className}`
  }, React.createElement("div", {
    ref: box,
    className: "flex-1 min-h-0 relative overflow-hidden touch-pan-y",
    onPointerDown: down,
    onPointerUp: up,
    onPointerCancel: () => {
      from.current = null;
    }
  }, React.createElement("div", {
    className: "absolute inset-0 flex items-center justify-center",
    style: {
      '--u': `${look.u}px`,
      visibility: look.u ? 'visible' : 'hidden'
    }
  }, React.createElement("div", {
    key: show[0],
    className: `open-book ${show.length > 1 ? 'two' : ''}`,
    role: "group",
    "aria-label": show.map(i => i ? i === book.pages.length - 1 ? 'おくづけ' : `${i + 1}ページ` : '表紙').join('と')
  }, show.map(i => React.createElement(BookPage, {
    key: i,
    d: d,
    book: book,
    i: i,
    on: on,
    onPic: onPic
  }))))), React.createElement("div", {
    className: "shrink-0 flex items-center justify-center gap-2 px-2 pb-2"
  }, React.createElement(Btn, {
    tone: "soft",
    icon: "bi-chevron-left",
    label: "\u3064\u304E\u306E\u30DA\u30FC\u30B8",
    disabled: now >= spreads.length - 1,
    onClick: () => go(1),
    className: `turn-next whitespace-nowrap ${look.wide > 420 ? 'min-w-[6rem]' : ''}`
  }, !slim && 'つぎ'), React.createElement("p", {
    className: "min-w-[5.5rem] text-center font-bold text-slate-800 whitespace-nowrap",
    role: "status"
  }, now === 0 ? (kid ? furi : plainText)('{表紙|ひょうし}') : `${show.map(i => i + 1).join('・')}`, React.createElement("span", {
    className: "text-sm font-normal text-slate-700"
  }, " / ", book.pages.length)), React.createElement(Btn, {
    tone: "soft",
    label: "\u307E\u3048\u306E\u30DA\u30FC\u30B8",
    disabled: now === 0,
    onClick: () => go(-1),
    className: `turn-back whitespace-nowrap ${look.wide > 420 ? 'min-w-[6rem]' : ''}`
  }, !slim && 'まえ', React.createElement("i", {
    className: `bi bi-chevron-right ${slim ? '' : 'ml-1'}`,
    "aria-hidden": "true"
  })), children));
};
const useNear = () => {
  const ref = useRef(null),
    [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !ref.current) return undefined;
    const io = new IntersectionObserver(list => {
      if (list.some(x => x.isIntersecting)) setNear(true);
    }, {
      rootMargin: '300px'
    });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);
  return [ref, near];
};
const BookCard = ({
  card,
  marks,
  onOpen,
  children
}) => {
  const [ref, near] = useNear(),
    who = card.name || '';
  return React.createElement("li", {
    ref: ref,
    className: "book-card flex flex-col items-center gap-1 min-w-0"
  }, React.createElement("button", {
    type: "button",
    onClick: onOpen,
    className: "shelf-book",
    "aria-label": `「${card.title || 'だいめい なし'}」${who ? `${who}さんの本` : ''}を読む。感想 ${card.voices}こ`
  }, React.createElement(CoverPage, {
    d: card,
    pics: near ? (card.pics || NONE).filter(p => p.page === 1) : NONE,
    small: true
  })), React.createElement("p", {
    className: "w-full text-center leading-snug",
    "aria-hidden": "true"
  }, React.createElement("b", {
    className: "block truncate text-slate-900"
  }, card.title || 'だいめい なし'), who && React.createElement("span", {
    className: "block truncate text-sm text-slate-700"
  }, who)), React.createElement("p", {
    className: "flex flex-wrap items-center justify-center gap-1 text-xs font-bold text-slate-800"
  }, marks, React.createElement("span", {
    className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-300"
  }, React.createElement("i", {
    className: "bi bi-chat-heart-fill text-rose-700",
    "aria-hidden": "true"
  }), card.voices), children));
};
const SAY_WORDS = ['「　　」のところが、すきです。', 'ようすが、目に うかびました。', 'わたしも、「　　」と 思いました。', 'さいごの 一文が、心に のこりました。', 'どうして「　　」と 思ったのですか？'];
const typed = new Map();
const Voices = ({
  id,
  voices,
  waiting = NONE,
  say,
  onSay,
  tools,
  kid,
  className = ''
}) => {
  const [text, putText] = useState(() => typed.get(id) || ''),
    setText = v => {
      typed.set(id, v);
      putText(v);
    },
    [busy, setBusy] = useState(false),
    area = useRef(null),
    head = useRef(null),
    t = kid ? furi : plainText;
  const add = w => {
    const next = text ? `${text}${/[。！？]\s*$/.test(text) ? '' : '。'}${w}` : w,
      at = next.indexOf('　　', text.length);
    setText(next.slice(0, VOICE_MAX));
    setTimeout(() => {
      const a = area.current;
      if (!a) return;
      a.focus();
      if (at >= 0) a.setSelectionRange(at, at + 2);
    }, 0);
  };
  const send = async e => {
    e.preventDefault();
    const w = text.trim();
    if (!w || busy) return;
    setBusy(true);
    if (await onSay(w)) {
      setText('');
      setTimeout(stay, 60);
    }
    setBusy(false);
  };
  const stay = () => {
    const a = document.activeElement;
    if (head.current && (!a || a === document.body || a.disabled)) head.current.focus({
      preventScroll: true
    });
  };
  return React.createElement("section", {
    "aria-label": "\u611F\u60F3",
    className: `flex flex-col min-h-0 bg-white ${className}`
  }, React.createElement("h3", {
    ref: head,
    tabIndex: -1,
    className: "shrink-0 px-3 pt-3 font-bold text-slate-900"
  }, React.createElement("i", {
    className: "bi bi-chat-heart-fill text-rose-700 mr-2",
    "aria-hidden": "true"
  }), t('{感想|かんそう}'), " ", voices.length), React.createElement("ul", {
    className: "flex-1 min-h-0 overflow-y-auto p-3 space-y-2"
  }, !voices.length && !waiting.length && React.createElement("li", {
    className: "text-slate-700 leading-loose"
  }, t(say && say !== 'off' ? 'さいしょの {感想|かんそう}を {書|か}いてみよう。' : 'まだ {感想|かんそう}は ありません。')), voices.map(v => React.createElement("li", {
    key: v.id,
    className: `p-2.5 rounded-xl border ${v.ok === false ? 'border-amber-400 bg-amber-50' : 'border-slate-300'}`
  }, React.createElement("p", {
    className: "leading-relaxed text-slate-900 whitespace-pre-line break-words"
  }, v.text), React.createElement("p", {
    className: "flex items-center gap-2 text-sm text-slate-600"
  }, React.createElement("span", {
    className: "flex-1 min-w-0 truncate"
  }, v.name, v.name && '　', ago(v.at)), tools && tools(v)))), waiting.map(v => React.createElement("li", {
    key: v.id,
    className: "p-2.5 rounded-xl border border-dashed border-slate-400 bg-slate-50"
  }, React.createElement("p", {
    className: "leading-relaxed text-slate-800 whitespace-pre-line break-words"
  }, v.text), React.createElement("p", {
    className: "text-sm text-slate-700"
  }, t('{先生|せんせい}が 見ています'))))), say && say !== 'off' && React.createElement("form", {
    onSubmit: send,
    className: "shrink-0 p-3 pt-2 border-t border-slate-200 space-y-2"
  }, React.createElement("div", {
    className: "flex flex-wrap gap-1.5 max-h-[6.6rem] overflow-y-auto kb-hide"
  }, SAY_WORDS.map(w => React.createElement(Btn, {
    key: w,
    onClick: () => add(w),
    className: "!px-2.5 !font-medium text-sm !text-left"
  }, w))), React.createElement("textarea", {
    ref: area,
    rows: 2,
    maxLength: VOICE_MAX,
    value: text,
    onChange: e => setText(e.target.value),
    "aria-label": "\u611F\u60F3\u3092\u66F8\u304F",
    placeholder: "\u3088\u3044\u3068\u601D\u3063\u305F\u3068\u3053\u308D\u3092 \u66F8\u3053\u3046",
    className: "field leading-relaxed"
  }), React.createElement("div", {
    className: "flex items-center gap-2"
  }, React.createElement("p", {
    className: "flex-1 text-sm text-slate-700 leading-snug"
  }, t(say === 'check' ? '{先生|せんせい}が 見てから、みんなに 出ます' : 'すぐに、みんなに 出ます')), React.createElement(Btn, {
    tone: "main",
    type: "submit",
    icon: "bi-send",
    disabled: !text.trim() || busy
  }, t(busy ? 'おくっています' : 'おくる')))), say === 'off' && React.createElement("p", {
    className: "shrink-0 p-3 border-t border-slate-200 text-sm text-slate-700"
  }, t('いまは、{感想|かんそう}を {受|う}けつけて いません。')));
};
const BookReader = ({
  d,
  title,
  lost,
  onClose,
  kid,
  voices = NONE,
  ...talk
}) => {
  const [at, setAt] = useState(0),
    [side, setSide] = useState('book'),
    wide = useMedia('(min-width: 1000px)'),
    t = kid ? furi : plainText;
  const root = useLayer(onClose, e => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const b = root.current.querySelector(e.key === 'ArrowLeft' ? '.turn-next' : '.turn-back');
    if (b) {
      e.preventDefault();
      b.click();
    }
  });
  return React.createElement("div", {
    ref: root,
    role: "dialog",
    "aria-modal": "true",
    "aria-label": `「${title || 'だいめい なし'}」を読む`,
    tabIndex: -1,
    className: "reader shelf-room fixed inset-0 z-[90] bg-emerald-50 flex flex-col no-print outline-none"
  }, React.createElement("div", {
    className: "shrink-0 flex items-center gap-2 px-2 sm:px-3 py-1 bg-white border-b-[3px] border-emerald-700 kb-hide"
  }, React.createElement("p", {
    className: "flex-1 min-w-0 leading-tight"
  }, React.createElement("b", {
    className: "block truncate text-lg text-slate-900"
  }, title || 'だいめい なし'), d && d.name && React.createElement("span", {
    className: "block truncate text-sm text-slate-700"
  }, d.name)), React.createElement(Btn, {
    icon: "bi-x-lg",
    label: "\u672C\u3092\u9589\u3058\u308B",
    onClick: onClose,
    className: "shrink-0"
  })), d && !wide && React.createElement(Tabs, {
    label: "\u672C\u3068\u611F\u60F3",
    tone: "green",
    value: side,
    onChange: setSide,
    items: [['book', React.createElement(React.Fragment, null, React.createElement("i", {
      className: "bi bi-book",
      "aria-hidden": "true"
    }), React.createElement("span", null, t('{本|ほん}')))], ['voices', React.createElement(React.Fragment, null, React.createElement("i", {
      className: "bi bi-chat-heart",
      "aria-hidden": "true"
    }), React.createElement("span", null, t('{感想|かんそう}'), " ", voices.length))]],
    className: "shrink-0 m-1.5 kb-hide"
  }), !d ? React.createElement("p", {
    className: "m-auto p-6 text-center text-lg font-bold text-slate-800 leading-loose",
    role: "status"
  }, t(lost ? 'この{本|ほん}は、いま {読|よ}めません。' : '{本|ほん}を ひらいています…')) : React.createElement("div", {
    className: "flex-1 min-h-0 flex"
  }, (wide || side === 'book') && React.createElement(BookStage, {
    d: d,
    at: at,
    onAt: setAt,
    kid: kid,
    className: "flex-1"
  }), React.createElement(Voices, {
    id: d.id,
    voices: voices,
    kid: kid,
    ...talk,
    className: wide ? 'w-[340px] shrink-0 border-l border-slate-300' : side === 'voices' ? 'flex-1' : '!hidden'
  })));
};
const PrintBook = ({
  draft,
  opt
}) => {
  const d = opt.hideName ? {
      ...draft,
      name: '',
      class: ''
    } : draft,
    book = makeBook(d),
    sheets = [];
  for (let i = 0; i < book.pages.length; i += 2) sheets.push([i, i + 1].filter(k => k < book.pages.length));
  return sheets.map(s => React.createElement("div", {
    key: s[0],
    className: "print-page print-book",
    style: {
      '--u': '1.25mm'
    }
  }, s.map(i => React.createElement(BookPage, {
    key: i,
    d: d,
    book: book,
    i: i
  }))));
};
let linkKey = null;
const makeLinkKey = async () => {
  try {
    const k = await window.RTCPeerConnection.generateCertificate({
      name: 'ECDSA',
      namedCurve: 'P-256'
    });
    new window.RTCPeerConnection({
      certificates: [k]
    }).close();
    linkKey = k;
  } catch (e) {}
};
makeLinkKey();
const PeerJs = function (id) {
  const good = linkKey && linkKey.expires > Date.now() + 86400000;
  if (!good) makeLinkKey();
  return new window.Peer(id, {
    config: {
      ...window.peerjs.util.defaultConfig,
      ...(good ? {
        certificates: [linkKey]
      } : {})
    }
  });
};
const useRoom = h => {
  const now = useRef(h);
  now.current = h;
  const [room, setRoom] = useState({
    state: 'off',
    code: '',
    why: '',
    changed: false
  });
  const [guests, setGuests] = useState([]);
  const host = useRef(null);
  if (!host.current) host.current = new RoomHost({
    Peer: PeerJs,
    onGuests: setGuests,
    onRoom: r => {
      setRoom(r);
      if (r.state === 'open') tabSet(ROOM_KEY, r.code);
      now.current.onRoom(r);
    },
    onMessage: (d, g) => now.current.onMessage(d, g),
    onBeat: () => now.current.onBeat(),
    hello: () => now.current.hello()
  });
  useEffect(() => {
    const r = host.current,
      code = tabGet(ROOM_KEY);
    if (code) r.open(code);
    const bye = () => r.close(true);
    const back = e => {
      const c = tabGet(ROOM_KEY);
      if (e.persisted && c) r.open(c);
    };
    window.addEventListener('pagehide', bye);
    window.addEventListener('pageshow', back);
    return () => {
      window.removeEventListener('pagehide', bye);
      window.removeEventListener('pageshow', back);
      r.close(true);
    };
  }, []);
  return {
    room,
    guests,
    host: host.current,
    open: () => {
      tabSet(ROOM_KEY, null);
      host.current.open();
    },
    close: () => {
      tabSet(ROOM_KEY, null);
      host.current.close();
    }
  };
};
const useGuest = (clientId, h) => {
  const now = useRef(h);
  now.current = h;
  const [host, setHost] = useState({
    state: 'off',
    code: '',
    why: ''
  });
  const last = useRef(host),
    guest = useRef(null);
  if (!guest.current) guest.current = new RoomGuest({
    Peer: PeerJs,
    clientId,
    onMessage: d => now.current.onMessage(d),
    greet: () => now.current.greet(),
    onState: s => {
      const before = last.current;
      last.current = s;
      setHost(s);
      if (s.state === 'on') tabSet(JOIN_KEY, s.code);else if (s.state === 'off' && s.why !== 'moved') tabSet(JOIN_KEY, null);
      now.current.onHost(s, before);
    }
  });
  useEffect(() => {
    const g = guest.current,
      code = tabGet(JOIN_KEY);
    if (code) g.resume(code);
    const nudge = () => {
      if (document.visibilityState === 'visible') g.nudge();
    };
    const bye = () => {
      const code2 = tabGet(JOIN_KEY);
      g.leave(true);
      tabSet(JOIN_KEY, code2);
    };
    const back = e => {
      const c = tabGet(JOIN_KEY);
      if (e.persisted && c) g.resume(c);
    };
    window.addEventListener('online', nudge);
    document.addEventListener('visibilitychange', nudge);
    window.addEventListener('pagehide', bye);
    window.addEventListener('pageshow', back);
    return () => {
      window.removeEventListener('online', nudge);
      document.removeEventListener('visibilitychange', nudge);
      window.removeEventListener('pagehide', bye);
      window.removeEventListener('pageshow', back);
      g.leave(true);
    };
  }, []);
  return {
    host,
    guest: guest.current
  };
};
const WHY = {
  nobody: '{先生|せんせい}の{画面|がめん}が 見つかりません。あいことばを たしかめて、もう一度 おしてください。',
  silent: '{返事|へんじ}が ありません。学校のネットワークが 止めているのかもしれません。{先生|せんせい}に 知らせてください。',
  net: 'つなぐための サーバーに とどきません。インターネットに つながっているか、たしかめてください。つながっていたら、{先生|せんせい}に 知らせてください。',
  browser: 'このブラウザでは つなげません。Chrome・Edge・Safari で 開いてください。',
  lost: '{先生|せんせい}との つながりが 切れました。もう一度 つないでください。',
  closed: '{先生|せんせい}が {部屋|へや}を とじました。{書|か}いたものは、この{端末|たんまつ}に のこっています。',
  moved: 'べつの {画面|がめん}で {先生|せんせい}と つながったので、こちらの つながりは {切|き}れました。'
};
const ConnectModal = ({
  isOpen,
  onClose,
  host,
  guest,
  firstCode,
  forSubmit,
  onExport
}) => {
  const [code, setCode] = useState('');
  const [raw, setRaw] = useState(null),
    [kana, setKana] = useState(false);
  const type = (v, composing) => {
    setCode(normalizeRoomCode(v));
    setRaw(composing ? v : null);
    setKana(/[\u3041-\u30ff\u4e00-\u9fff]/.test(v));
  };
  const ready = code.length === ROOM_CODE_LENGTH;
  useEffect(() => {
    if (isOpen) type(firstCode || (host.why === 'moved' ? host.code : ''), false);
  }, [isOpen, firstCode]);
  const busy = host.state === 'calling' || host.state === 'again';
  const join = () => {
    if (ready && !busy) guest.join(code);
  };
  if (!isOpen) return null;
  return React.createElement(Modal, {
    isOpen: true,
    onClose: onClose,
    title: React.createElement(React.Fragment, null, React.createElement("i", {
      className: "bi bi-link-45deg text-orange-700 mr-1",
      "aria-hidden": "true"
    }), furi('{先生|せんせい}と つなぐ')),
    maxWidth: "max-w-md"
  }, host.state === 'on' ? React.createElement("div", {
    className: "space-y-4 text-center"
  }, React.createElement("p", {
    className: "text-lg font-bold text-emerald-800 leading-loose"
  }, React.createElement("i", {
    className: "bi bi-check-circle-fill mr-2",
    "aria-hidden": "true"
  }), furi('{先生|せんせい}と つながっています')), React.createElement("p", {
    className: "text-slate-700 leading-loose"
  }, furi('{書|か}いている文は、{先生|せんせい}の{画面|がめん}にも とどきます。')), React.createElement(Btn, {
    onClick: () => {
      guest.leave();
      onClose();
    },
    className: "w-full"
  }, "\u3064\u306A\u3050\u306E\u3092 \u3084\u3081\u308B")) : busy ? React.createElement("div", {
    className: "space-y-4 text-center",
    role: "status"
  }, React.createElement("p", {
    className: "text-lg font-bold text-orange-900 leading-loose"
  }, React.createElement("i", {
    className: "bi bi-arrow-repeat inline-block mr-2 animate-spin",
    "aria-hidden": "true"
  }), host.state === 'calling' ? 'つないでいます…' : furi('つなぎ{直|なお}しています…')), React.createElement("p", {
    className: "text-2xl font-mono font-bold tracking-widest text-slate-700"
  }, formatRoomCode(host.code)), host.state === 'again' && React.createElement("p", {
    className: "text-slate-700 leading-loose"
  }, furi('そのまま {書|か}いていて だいじょうぶです。')), React.createElement(Btn, {
    onClick: () => guest.leave(),
    className: "w-full"
  }, "\u3084\u3081\u308B")) : React.createElement("form", {
    className: "space-y-4",
    onSubmit: e => {
      e.preventDefault();
      join();
    }
  }, forSubmit && React.createElement("p", {
    className: "p-3 rounded-xl bg-orange-50 border border-orange-200 text-orange-900 font-bold leading-loose"
  }, furi('{提出|ていしゅつ}するには、{先生|せんせい}と つなぎます。つながったら、そのまま{提出|ていしゅつ}できます。')), host.why && WHY[host.why] && React.createElement("p", {
    role: "alert",
    className: "p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-bold leading-loose"
  }, furi(WHY[host.why])), React.createElement("label", {
    className: "block text-slate-800 font-bold leading-loose"
  }, furi(`{先生|せんせい}の{画面|がめん}に 出ている あいことば（${ROOM_CODE_LENGTH}{文字|もじ}）`), React.createElement("input", {
    "data-first": true,
    type: "text",
    inputMode: "url",
    autoCapitalize: "characters",
    autoComplete: "off",
    autoCorrect: "off",
    spellCheck: false,
    value: raw === null ? formatRoomCode(code) : raw,
    onChange: e => type(e.target.value, e.nativeEvent.isComposing),
    onCompositionEnd: e => type(e.target.value, false),
    "aria-label": "\u3042\u3044\u3053\u3068\u3070",
    className: "field mt-1 !min-h-[64px] text-center text-2xl sm:text-3xl font-mono font-bold tracking-[0.12em]",
    placeholder: "ABC23-KM7PQ"
  })), kana && React.createElement("p", {
    role: "alert",
    className: "p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-bold leading-loose"
  }, furi('ひらがなでは {入|はい}りません。キーボードの「英数」や「ABC」を おして、{英語|えいご}の{文字|もじ}で {入|い}れてください。')), React.createElement("p", {
    className: "text-sm text-slate-700 leading-loose"
  }, furi('{小|ちい}さい{文字|もじ}でも、「-」が なくても だいじょうぶ。'), React.createElement("b", null, "0 \u3068 O\u30011 \u3068 I \u3068 L \u306F ", furi('{使|つか}いません'), "\u3002"), !ready && React.createElement("span", {
    className: "ml-1 text-orange-900 font-bold"
  }, "\u3042\u3068 ", ROOM_CODE_LENGTH - code.length, " ", furi('{文字|もじ}'))), React.createElement(Btn, {
    tone: "main",
    type: "submit",
    disabled: !ready,
    className: "w-full !min-h-[52px] text-lg"
  }, "\u3064\u306A\u3050"), forSubmit && React.createElement("p", {
    className: "pt-3 border-t border-slate-200 text-sm text-slate-700 leading-loose"
  }, furi('つながらないときは、ファイルにして {先生|せんせい}に わたせます。'), React.createElement(Btn, {
    icon: "bi-download",
    onClick: onExport,
    className: "w-full mt-1"
  }, "\u30D5\u30A1\u30A4\u30EB\u306B \u3059\u308B"))));
};
const QrCode = ({
  text,
  className
}) => {
  const {
    size,
    d
  } = useMemo(() => {
    const q = window.makeQr(text);
    let path = '';
    for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.get(x, y)) path += `M${x} ${y}h1v1h-1z`;
    return {
      size: q.size,
      d: path
    };
  }, [text]);
  return React.createElement("svg", {
    viewBox: `-4 -4 ${size + 8} ${size + 8}`,
    shapeRendering: "crispEdges",
    role: "img",
    "aria-label": "\u3064\u306A\u3050\u305F\u3081\u306E\u4E8C\u6B21\u5143\u30B3\u30FC\u30C9",
    className: className
  }, React.createElement("rect", {
    x: "-4",
    y: "-4",
    width: size + 8,
    height: size + 8,
    fill: "#fff"
  }), React.createElement("path", {
    d: d,
    fill: "#000"
  }));
};
const roomLink = code => `${window.location.origin}${window.location.pathname}#room=${code}`;
const takeRoomFromLink = () => {
  const m = /^#room=([A-Za-z0-9-]+)$/.exec(window.location.hash || ''),
    code = m ? normalizeRoomCode(m[1]) : '';
  if (m) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  return code.length === ROOM_CODE_LENGTH ? code : '';
};
const copyText = async text => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {}
  const a = document.createElement('textarea');
  a.value = text;
  a.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(a);
  a.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch (e) {}
  a.remove();
  return ok;
};
const RoomBoard = ({
  code,
  opening,
  stuck,
  count,
  theme,
  onStop,
  onClose,
  toast
}) => {
  const link = roomLink(code),
    root = useRef(null);
  useEffect(() => {
    if (root.current) root.current.focus();
    const k = e => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return React.createElement("div", {
    ref: root,
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "\u3042\u3044\u3053\u3068\u3070\u3092\u5927\u304D\u304F\u6620\u3059",
    tabIndex: -1,
    className: "fixed inset-0 z-[110] bg-white flex flex-col p-4 sm:p-8 overflow-auto no-print outline-none"
  }, React.createElement("div", {
    className: "flex items-start gap-3"
  }, React.createElement("p", {
    className: "flex-1 min-w-0 text-xl sm:text-3xl font-bold text-slate-900 leading-relaxed"
  }, stuck ? '部屋を開けていません' : theme || React.createElement(React.Fragment, null, "\u300C", furi('{先生|せんせい}と つなぐ'), "\u300D\u3092 \u304A\u3057\u3066\u3001\u3053\u306E \u3042\u3044\u3053\u3068\u3070\u3092 \u5165\u308C\u307E\u3057\u3087\u3046")), React.createElement(Btn, {
    icon: "bi-x-lg",
    label: "\u9589\u3058\u308B",
    onClick: onClose,
    className: "shrink-0"
  })), React.createElement("div", {
    className: "board flex-1 flex flex-col items-center justify-center gap-6 py-4"
  }, React.createElement("div", {
    className: "text-center"
  }, theme && !stuck && React.createElement("p", {
    className: "mb-2 text-lg sm:text-2xl font-bold text-slate-700"
  }, "\u300C", furi('{先生|せんせい}と つなぐ'), "\u300D\u3092 \u304A\u3057\u3066\u3001\u3042\u3044\u3053\u3068\u3070\u3092 \u5165\u308C\u307E\u3057\u3087\u3046"), React.createElement("p", {
    className: `board-code font-mono font-bold leading-none whitespace-nowrap ${opening ? 'text-slate-500' : 'text-orange-900'}`
  }, formatRoomCode(code)), opening && !stuck && React.createElement("p", {
    role: "status",
    className: "mt-3 text-lg font-bold text-slate-700"
  }, React.createElement("i", {
    className: "bi bi-arrow-repeat inline-block mr-2 animate-spin",
    "aria-hidden": "true"
  }), "\u90E8\u5C4B\u3092\u958B\u3044\u3066\u3044\u307E\u3059\u2026"), stuck && React.createElement("div", {
    role: "alert",
    className: "mt-4 mx-auto max-w-xl p-4 rounded-2xl bg-rose-50 border border-rose-300 text-left text-rose-950 leading-relaxed"
  }, React.createElement("p", {
    className: "font-bold"
  }, React.createElement("i", {
    className: "bi bi-exclamation-triangle-fill mr-2",
    "aria-hidden": "true"
  }), "\u3064\u306A\u3050\u305F\u3081\u306E\u30B5\u30FC\u30D0\u30FC\uFF080.peerjs.com\uFF09\u306B\u5C4A\u304D\u307E\u305B\u3093\u3002"), React.createElement("p", {
    className: "mt-2"
  }, "\u30A4\u30F3\u30BF\u30FC\u30CD\u30C3\u30C8\u306B\u3064\u306A\u304C\u3063\u3066\u3044\u308B\u304B\u3001\u5B66\u6821\u306E\u30CD\u30C3\u30C8\u30EF\u30FC\u30AF\u304C\u3053\u306E\u30B5\u30FC\u30D0\u30FC\u3092\u6B62\u3081\u3066\u3044\u306A\u3044\u304B\u3001\u305F\u3057\u304B\u3081\u3066\u304F\u3060\u3055\u3044\u3002\u5C4A\u304F\u307E\u3067\u3001\u3064\u3065\u3051\u3066\u305F\u3081\u3057\u3066\u3044\u307E\u3059\u3002"), React.createElement("p", {
    className: "mt-2"
  }, "\u3064\u306A\u304C\u3089\u306A\u3044\u3068\u304D\u306F\u3001\u5150\u7AE5\u306F\u300C\u63D0\u51FA\u3059\u308B\u300D\u306E\u4E2D\u306E\u300C\u30D5\u30A1\u30A4\u30EB\u306B \u3059\u308B\u300D\u3001\u5148\u751F\u306F\u300C\u8A2D\u5B9A\u300D\u306E\u4E2D\u306E\u300C\u63A7\u3048\u30FB\u5150\u7AE5\u306E\u30D5\u30A1\u30A4\u30EB\u3092\u8AAD\u307F\u3053\u3080\u300D\u3067\u3001\u53D7\u3051\u308F\u305F\u3057\u304C\u3067\u304D\u307E\u3059\u3002"), React.createElement(Btn, {
    onClick: onStop,
    className: "mt-3"
  }, "\u958B\u304F\u306E\u3092\u3084\u3081\u308B")), !stuck && React.createElement("p", {
    className: "mt-5 text-base sm:text-xl text-slate-700"
  }, "0 \u3068 O\u30011 \u3068 I \u3068 L \u306F\u4F7F\u3063\u3066\u3044\u307E\u305B\u3093")), !stuck && React.createElement("div", {
    className: "text-center shrink-0"
  }, React.createElement(QrCode, {
    text: link,
    className: "board-qr mx-auto border border-slate-300 rounded-xl"
  }), React.createElement("p", {
    className: "mt-2 text-base sm:text-lg font-bold text-slate-700"
  }, "\u30AB\u30E1\u30E9\u3067 \u8AAD\u307F\u3068\u3063\u3066\u3082 \u3064\u306A\u3052\u307E\u3059"))), !stuck && React.createElement("div", {
    className: "flex flex-wrap items-center justify-center gap-4"
  }, React.createElement("p", {
    className: "text-2xl sm:text-3xl font-bold text-emerald-800",
    role: "status"
  }, React.createElement("i", {
    className: "bi bi-people-fill mr-2",
    "aria-hidden": "true"
  }), count, "\u4EBA \u3064\u306A\u304C\u3063\u3066\u3044\u307E\u3059"), React.createElement(Btn, {
    icon: "bi-copy",
    onClick: async () => toast((await copyText(link)) ? 'つなぐためのリンクをコピーしました。クラスルームなどに貼れます' : 'コピーできませんでした', 'info')
  }, "\u30EA\u30F3\u30AF\u3092\u30B3\u30D4\u30FC")));
};
const GOALS = [0, 100, 200, 300, 400, 600, 800, 1200, 1600];
const GoalPicker = ({
  value,
  onChange,
  plain
}) => {
  const [own, setOwn] = useState(value && !GOALS.includes(value) ? String(value) : '');
  return React.createElement("div", {
    className: "space-y-2"
  }, React.createElement("div", {
    className: "flex flex-wrap gap-2"
  }, GOALS.map(n => React.createElement(Btn, {
    key: n,
    "aria-pressed": value === n,
    onClick: () => {
      setOwn('');
      onChange(n);
    },
    className: "flex-1 !min-w-[84px] !px-1 whitespace-nowrap"
  }, n ? `${n}${plain ? '字' : ''}` : 'なし'))), React.createElement("label", {
    className: "flex items-center gap-2 text-slate-700 font-bold"
  }, plain ? 'ほかの字数' : furi('ほかの{字数|じすう}'), React.createElement("input", {
    type: "number",
    inputMode: "numeric",
    min: "1",
    max: "20000",
    value: own,
    onChange: e => {
      setOwn(e.target.value);
      onChange(normalizeSettings({
        goal: e.target.value
      }).goal);
    },
    className: "field !w-28"
  }), "\u5B57"));
};
const ClassModal = ({
  isOpen,
  onClose,
  info,
  settings,
  count,
  onSend
}) => {
  const [form, setForm] = useState(info);
  useEffect(() => {
    if (isOpen) setForm(info);
  }, [isOpen]);
  const paper = form.paper;
  const set = v => setForm(f => ({
    ...f,
    ...v
  }));
  return React.createElement(Modal, {
    isOpen: isOpen,
    onClose: onClose,
    title: "\u30AF\u30E9\u30B9\u3078\u914D\u308B\uFF08\u304A\u984C\u30FB\u3081\u3042\u3066\u30FB\u7528\u7D19\uFF09",
    maxWidth: "max-w-lg",
    foot: React.createElement(React.Fragment, null, React.createElement(Btn, {
      onClick: () => {
        const none = normalizeClassInfo(null);
        setForm(none);
        onSend(none);
        onClose();
      },
      className: "flex-1"
    }, "\u914D\u308B\u306E\u3092\u3084\u3081\u308B"), React.createElement(Btn, {
      tone: "red",
      onClick: () => {
        onSend(normalizeClassInfo(form));
        onClose();
      },
      className: "flex-1"
    }, count > 0 ? `${count}人に配る` : 'これで配る'))
  }, React.createElement("div", {
    className: "space-y-5"
  }, React.createElement("label", {
    className: "block font-bold text-slate-800"
  }, "\u304A\u984C\u30FB\u304A\u77E5\u3089\u305B\uFF08\u5150\u7AE5\u306E\u753B\u9762\u306E\u4E0A\u306B\u51FA\u307E\u3059\uFF09", React.createElement("textarea", {
    "data-first": true,
    rows: 2,
    maxLength: 200,
    value: form.theme,
    onChange: e => set({
      theme: e.target.value
    }),
    placeholder: "\u4F8B\uFF1A\u3044\u3061\u3070\u3093\u5FC3\u306B\u6B8B\u3063\u305F\u3053\u3068\u3092\u3001\u304F\u308F\u3057\u304F\u66F8\u3053\u3046",
    className: "field mt-1 leading-relaxed"
  })), React.createElement("div", null, React.createElement("p", {
    className: "font-bold text-slate-800 mb-1"
  }, "\u3081\u3042\u3066\u306E\u5B57\u6570"), React.createElement(GoalPicker, {
    value: form.goal,
    onChange: goal => set({
      goal
    }),
    plain: true
  })), React.createElement("div", null, React.createElement("label", {
    className: "flex items-center gap-3 min-h-[48px] font-bold text-slate-800 cursor-pointer"
  }, React.createElement("input", {
    type: "checkbox",
    checked: !!paper,
    onChange: e => set({
      paper: e.target.checked ? {
        charsPerLine: settings.charsPerLine,
        kinsokuMode: settings.kinsokuMode
      } : null
    }),
    className: "w-6 h-6 accent-rose-700"
  }), "\u7528\u7D19\u3092\u3001\u307F\u3093\u306A\u540C\u3058\u306B\u3059\u308B"), paper && React.createElement("div", {
    className: "mt-2"
  }, React.createElement(PaperChoice, {
    value: paper,
    onChange: v => set({
      paper: {
        ...paper,
        ...v
      }
    }),
    plain: true
  }))), React.createElement("p", {
    className: "text-sm text-slate-700 leading-relaxed"
  }, "\u3042\u3068\u304B\u3089\u3064\u306A\u3044\u3060\u5150\u7AE5\u306B\u3082\u3001\u540C\u3058\u3082\u306E\u304C\u5C4A\u304D\u307E\u3059\u3002")));
};
const TRASH_DAYS = 30;
const isLocked = d => d.status === 'submitted' || d.status === 'completed';
const movedAt = d => Math.max(d.updatedTimestamp || 0, d.returnedAt || 0);
let checker = null;
const loadChecker = () => checker || (checker = Promise.all([import(new URL('./ai/rules.js', document.baseURI).href), fetch('./ai/words.json').then(r => r.json())]).then(([rules, words]) => ({
  rules,
  words
})).catch(e => {
  checker = null;
  throw e;
}));
const Tool = ({
  icon,
  text,
  on,
  badge,
  onClick
}) => React.createElement("button", {
  type: "button",
  "aria-pressed": on,
  onClick: onClick,
  className: "tool"
}, React.createElement("i", {
  className: `bi ${icon}`,
  "aria-hidden": "true"
}), React.createElement("span", null, furi(text)), badge > 0 && React.createElement("b", {
  className: "tool-no"
}, badge));
const Panel = ({
  label,
  onClose,
  beside,
  fill,
  half,
  bare,
  children
}) => React.createElement("section", {
  "aria-label": plainText(label),
  className: `min-h-0 flex flex-col bg-slate-50 animate-modal ${beside ? 'flex-1 min-w-0 rounded-2xl border border-slate-300 overflow-hidden' : fill ? 'flex-1 border-b border-slate-200' : half ? 'shrink max-h-[52%] border-t-2 border-slate-300' : 'shrink max-h-[52%] max-md:max-h-[58%] border-b border-slate-200'}`
}, !bare && React.createElement("div", {
  className: "shrink-0 flex items-center pl-3 pr-1 pt-1"
}, React.createElement("h2", {
  className: "flex-1 font-bold text-slate-800"
}, furi(label)), React.createElement(Btn, {
  tone: "ghost",
  icon: beside ? 'bi-x-lg' : 'bi-chevron-up',
  onClick: onClose,
  className: "text-sm"
}, "\u3068\u3058\u308B")), React.createElement("div", {
  className: `min-h-0 overflow-y-auto px-3 pb-3 ${bare ? 'pt-2' : ''}`
}, children));
const KIND_WORDS = {
  note: ['ひとこと', null],
  fix: ['{直|なお}そう', 'なおした'],
  ask: ['{先生|せんせい}からの{問|と}いかけ', '{書|か}きたした'],
  good: ['ここが すてき！', null],
  hint: ['もう一度 {読|よ}んでみよう', 'これで いい']
};
const MarkCard = ({
  marks,
  at,
  onAt,
  text,
  onDone,
  onGo,
  locked
}) => {
  const m = marks[Math.min(at, marks.length - 1)],
    i = marks.indexOf(m),
    [name, done] = KIND_WORDS[m.kind],
    note = m.kind === 'note';
  return React.createElement("div", {
    className: "rounded-xl border border-slate-300 bg-white"
  }, React.createElement("div", {
    className: "flex items-center gap-2 pl-3 border-b border-slate-200"
  }, note ? React.createElement("i", {
    className: "bi bi-chat-heart-fill text-rose-700",
    "aria-hidden": "true"
  }) : React.createElement("b", {
    className: `no-badge bg-${m.kind}`
  }, m.no), React.createElement("span", {
    className: "flex-1 min-w-0 font-bold text-sm"
  }, furi(name)), React.createElement("span", {
    className: "text-sm text-slate-700 whitespace-nowrap"
  }, i + 1, " / ", marks.length), React.createElement(Btn, {
    tone: "ghost",
    icon: "bi-chevron-left",
    label: "\u524D\u306E\u30B3\u30E1\u30F3\u30C8",
    disabled: i <= 0,
    onClick: () => onAt(i - 1),
    className: "!px-0"
  }), React.createElement(Btn, {
    tone: "ghost",
    icon: "bi-chevron-right",
    label: "\u6B21\u306E\u30B3\u30E1\u30F3\u30C8",
    disabled: i >= marks.length - 1,
    onClick: () => onAt(i + 1),
    className: "!px-0"
  })), note ? React.createElement("div", {
    className: "flex items-center gap-3 px-3 py-2",
    "aria-live": "polite"
  }, m.stamp && React.createElement(Stamp, {
    id: m.stamp,
    size: 64
  }), m.text && React.createElement("p", {
    className: "font-bold text-slate-900 leading-relaxed whitespace-pre-line"
  }, m.text)) : React.createElement("div", {
    className: "px-3 py-2 space-y-1",
    "aria-live": "polite"
  }, React.createElement("p", {
    className: "text-sm text-slate-700 leading-relaxed"
  }, React.createElement(Snippet, {
    text: text,
    start: m.start,
    end: m.end
  })), React.createElement("p", {
    className: "font-bold text-slate-900 leading-relaxed whitespace-pre-line"
  }, cleanComment(m.comment))), !locked && !note && React.createElement("div", {
    className: "flex gap-2 px-3 pb-2"
  }, m.kind !== 'good' && React.createElement(Btn, {
    icon: "bi-pencil",
    onClick: () => onGo(m),
    className: "flex-1"
  }, furi('ここを {直|なお}す')), done && React.createElement(Btn, {
    tone: m.kind === 'hint' ? 'plain' : 'good',
    icon: "bi-check-lg",
    onClick: () => onDone(m),
    className: "flex-1"
  }, furi(done))));
};
const Elsewhere = ({
  d,
  onOpen
}) => {
  const Row = onOpen ? 'button' : 'p';
  return React.createElement(Row, {
    ...(onOpen && {
      type: 'button',
      onClick: onOpen
    }),
    className: `w-full min-h-[48px] flex items-center gap-2 px-3 py-1 rounded-xl bg-amber-50 border border-amber-300 text-left text-sm font-bold text-amber-950 leading-loose ${onOpen ? 'hover:bg-amber-100' : ''}`
  }, React.createElement("span", {
    className: "flex-1 min-w-0"
  }, furi(`{先生|せんせい}が ${doneApart(d) ? '「{完了|かんりょう}」に した' : '見た'}のは、${d.elsewhere === 'before' ? '{前|まえ}に {出|だ}した' : 'べつの{端末|たんまつ}の'} {作品|さくひん}です。`)), onOpen && React.createElement("span", {
    className: "shrink-0 underline underline-offset-4"
  }, "\u898B\u308B"));
};
const PlanPanel = ({
  memo,
  onChange,
  onInsert,
  locked
}) => React.createElement("div", {
  className: "space-y-2"
}, React.createElement("p", {
  className: "text-sm text-slate-700 leading-loose"
}, furi('{書|か}く前に、かんたんに メモしよう。ここは 作文には 入りません。')), PLAN_PARTS.map(([k, name, hint]) => React.createElement("div", {
  key: k,
  className: "flex gap-2 items-start"
}, React.createElement("label", {
  className: "flex-1 min-w-0 font-bold text-slate-800"
}, furi(name), React.createElement("textarea", {
  rows: 2,
  readOnly: locked,
  maxLength: 2000,
  value: memo[k],
  onChange: e => onChange({
    ...memo,
    [k]: e.target.value
  }),
  placeholder: plainText(hint),
  className: "field block leading-relaxed resize-y"
})), !locked && memo[k].trim() && React.createElement(Btn, {
  tone: "soft",
  icon: "bi-arrow-down",
  label: `「${plainText(name)}」のメモを、作文に入れる`,
  onClick: () => onInsert(memo[k].trim()),
  className: "mt-7"
}))));
const WordPanel = ({
  onInsert,
  locked
}) => {
  const [tab, setTab] = useState(WORD_BOX[0].id),
    box = WORD_BOX.find(b => b.id === tab);
  return React.createElement("div", null, React.createElement(Tabs, {
    label: "\u3053\u3068\u3070\u306E\u7A2E\u985E",
    value: tab,
    onChange: setTab,
    items: WORD_BOX.map(b => [b.id, React.createElement("span", {
      className: "text-xs min-[360px]:text-sm whitespace-nowrap"
    }, furi(b.name)), plainText(b.name)]),
    className: "[&>button]:!px-0 !gap-0.5"
  }), box.groups.map(([name, words]) => React.createElement("div", {
    key: name,
    className: "mt-2"
  }, React.createElement("h3", {
    className: "text-sm font-bold text-slate-700"
  }, furi(name)), React.createElement("div", {
    className: "flex flex-wrap gap-1.5 mt-1"
  }, words.map(w => React.createElement(Btn, {
    key: w,
    disabled: locked,
    onClick: () => onInsert(plainText(w)),
    className: "!px-3 !font-medium"
  }, furi(w)))))));
};
const CheckPanel = ({
  draft,
  checks,
  hints,
  state,
  at,
  onAt,
  onGo,
  onSkip,
  onCheck,
  band,
  locked
}) => React.createElement("div", {
  className: "space-y-3"
}, state === 'fail' ? React.createElement("p", {
  role: "alert",
  className: "font-bold text-rose-800"
}, furi('{調|しら}べる{部品|ぶひん}を {読|よ}みこめませんでした。ネットに つないで、もう一度 ためしてください。')) : state !== 'ready' ? React.createElement("p", {
  className: "text-slate-700"
}, furi('{調|しら}べています…')) : !draft.content.trim() ? React.createElement("p", {
  className: "text-slate-700 leading-loose"
}, furi('作文を {書|か}いてから、つかってね。')) : hints.length ? React.createElement(MarkCard, {
  marks: hints,
  at: at,
  onAt: onAt,
  text: draft.content,
  onGo: onGo,
  onDone: onSkip,
  locked: locked
}) : React.createElement("p", {
  className: "p-3 rounded-xl bg-emerald-50 border border-emerald-300 font-bold text-emerald-900 leading-loose"
}, React.createElement("i", {
  className: "bi bi-check-circle-fill mr-2",
  "aria-hidden": "true"
}), furi('{気|き}になるところは 見つかりませんでした。下の たしかめも やってみよう。')), React.createElement("fieldset", null, React.createElement("legend", {
  className: "font-bold text-slate-800"
}, furi('{自分|じぶん}で たしかめよう')), CHECKLIST[band].map(([id, text]) => React.createElement("label", {
  key: id,
  className: "flex items-center gap-3 min-h-[48px] cursor-pointer text-slate-800"
}, React.createElement("input", {
  type: "checkbox",
  disabled: locked,
  checked: checks.includes(id),
  onChange: e => onCheck(id, e.target.checked),
  className: "w-6 h-6 accent-emerald-700 shrink-0"
}), React.createElement("span", {
  className: "leading-loose"
}, furi(text))))));
const localVoice = () => {
  const all = window.speechSynthesis ? window.speechSynthesis.getVoices().filter(v => v.localService && /^ja/i.test(v.lang)) : [];
  return all.find(v => v.default) || all[0] || null;
};
const ReadPanel = ({
  content,
  tapped,
  rate,
  onRate,
  onSpot
}) => {
  const sents = useMemo(() => sentencesOf(content), [content]);
  const [voice, setVoice] = useState(localVoice),
    [i, setI] = useState(0),
    [playing, setPlaying] = useState(false);
  const now = sents[Math.min(i, sents.length - 1)] || null,
    talk = useRef(null),
    first = useRef(true);
  useEffect(() => {
    const s = window.speechSynthesis;
    if (!s || !s.addEventListener) return undefined;
    const on = () => setVoice(localVoice());
    s.addEventListener('voiceschanged', on);
    return () => s.removeEventListener('voiceschanged', on);
  }, []);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const k = sents.findIndex(x => tapped < x.end);
    if (tapped !== null && k >= 0) setI(k);
  }, [tapped]);
  useEffect(() => {
    onSpot(now ? [now.start, now.end] : null);
  }, [now && now.start, now && now.end]);
  useEffect(() => () => onSpot(null), []);
  useEffect(() => {
    setPlaying(false);
  }, [content]);
  useEffect(() => {
    if (!playing || !voice || !now) return undefined;
    const s = window.speechSynthesis,
      u = talk.current = new SpeechSynthesisUtterance(content.slice(now.start, now.end));
    let alive = true;
    u.lang = voice.lang;
    u.voice = voice;
    u.rate = rate;
    u.onend = () => {
      if (alive) {
        if (i + 1 < sents.length) setI(i + 1);else {
          setPlaying(false);
          setI(0);
        }
      }
    };
    u.onerror = () => {
      if (alive) setPlaying(false);
    };
    s.cancel();
    s.speak(u);
    return () => {
      alive = false;
      s.cancel();
    };
  }, [playing, i, rate, voice]);
  if (!now) return React.createElement("p", {
    className: "text-slate-700 leading-loose"
  }, furi('作文を {書|か}いてから、つかってね。'));
  return React.createElement("div", {
    className: "space-y-2"
  }, !voice && React.createElement("p", {
    className: "text-sm text-slate-700 leading-loose"
  }, furi('この{端末|たんまつ}には、{読|よ}み上げの{声|こえ}が 入っていません。色のついた文を、{自分|じぶん}で {声|こえ}に出して {読|よ}んでみよう。')), React.createElement("p", {
    className: "p-3 rounded-xl bg-white border border-slate-300 font-bold leading-loose",
    "aria-live": "off"
  }, content.slice(now.start, now.end)), React.createElement("div", {
    className: "flex flex-wrap items-center gap-2"
  }, React.createElement(Btn, {
    icon: "bi-chevron-left",
    label: "\u524D\u306E\u6587",
    disabled: i <= 0,
    onClick: () => setI(i - 1)
  }), voice && React.createElement(Btn, {
    tone: "main",
    icon: playing ? 'bi-stop-fill' : 'bi-play-fill',
    onClick: () => setPlaying(p => !p),
    className: "flex-1 min-w-[7rem]"
  }, playing ? 'とめる' : furi('{読|よ}む')), React.createElement(Btn, {
    icon: "bi-chevron-right",
    label: "\u6B21\u306E\u6587",
    disabled: i >= sents.length - 1,
    onClick: () => setI(i + 1),
    className: voice ? '' : 'flex-1'
  }, voice ? null : furi('つぎの文')), React.createElement("span", {
    className: "text-sm text-slate-700"
  }, Math.min(i, sents.length - 1) + 1, " / ", sents.length), voice && React.createElement(Btn, {
    "aria-pressed": rate < 1,
    onClick: () => onRate(rate < 1 ? 1 : 0.7)
  }, "\u3086\u3063\u304F\u308A")));
};
const PIC_SIZE_NAMES = [['s', '小さい'], ['m', 'ふつう'], ['l', '大きい'], ['full', 'いっぱい']];
const PIC_SHAPE_NAMES = {
  rectangle: 'しかく',
  rounded: 'かどまる',
  circle: 'まる',
  blob: 'ふわふわ',
  rhombus: 'ひしがた',
  star: 'ほしがた',
  octagon: 'はっかくけい',
  ticket: 'チケット'
};
const BOOK_TEXT_NAMES = [['s', '小さい'], ['m', 'ふつう'], ['l', '大きい']];
const pageName = no => no === 1 ? '表紙' : `${no}ページ`;
const BookPanel = ({
  draft,
  book,
  on,
  onPick,
  onFiles,
  onPics,
  onBook,
  busy,
  lasting,
  locked
}) => {
  const pics = draft.pics || NONE,
    look = bookOf(draft),
    p = pics.find(x => x.id === on),
    file = useRef(null),
    room = PIC_MAX - pics.length;
  const set = patch => onPics(list => list.map(x => x.id === on ? {
      ...x,
      ...patch
    } : x)),
    where = x => book.placed[x.id] || x.page;
  const page = p ? where(p) : 0,
    last = book.pages[book.pages.length - 2],
    alone = p && last.no === page && last.pics.length === 1 && !last.lines.length;
  const drop = () => {
    onPics(list => list.filter(x => x.id !== on));
    onPick(null);
  };
  return React.createElement("div", {
    className: "space-y-2.5"
  }, React.createElement("input", {
    ref: file,
    type: "file",
    accept: "image/*",
    multiple: true,
    hidden: true,
    onChange: e => {
      const list = Array.from(e.target.files);
      e.target.value = '';
      if (list.length) onFiles(list);
    }
  }), !pics.length && !locked && React.createElement(Btn, {
    tone: "main",
    icon: busy ? 'bi-arrow-repeat animate-spin' : 'bi-image',
    disabled: busy,
    onClick: () => file.current.click(),
    className: "w-full"
  }, busy ? 'いれています…' : furi('さし{絵|え}を {入|い}れる')), !lasting && React.createElement("p", {
    role: "alert",
    className: "p-2 rounded-xl bg-amber-50 border border-amber-400 font-bold text-amber-950 leading-loose"
  }, furi('このブラウザでは、{絵|え}を しまっておけません。とじる{前|まえ}に「ファイルに する」を おしましょう。')), pics.length > 0 && React.createElement("ul", {
    "aria-label": "\u3055\u3057\u7D75",
    className: "flex gap-2 overflow-x-auto p-1 -mx-1"
  }, !locked && React.createElement("li", {
    className: "shrink-0"
  }, React.createElement("button", {
    type: "button",
    "aria-label": room > 0 ? 'さし絵を 入れる' : 'さし絵は いっぱいです',
    disabled: busy || room <= 0,
    onClick: () => file.current.click(),
    className: "flex flex-col items-center justify-center w-[72px] h-full min-h-[82px] rounded-xl bg-orange-700 text-white disabled:bg-slate-200 disabled:text-slate-600"
  }, React.createElement("i", {
    className: `bi text-2xl ${busy ? 'bi-arrow-repeat animate-spin' : 'bi-plus-lg'}`,
    "aria-hidden": "true"
  }), React.createElement("span", {
    className: "text-xs font-bold whitespace-nowrap"
  }, room > 0 ? `あと ${room}まい` : 'いっぱい'))), pics.map(x => React.createElement("li", {
    key: x.id,
    className: "shrink-0"
  }, React.createElement("button", {
    type: "button",
    "aria-pressed": x.id === on,
    "aria-label": `${pageName(where(x))}の さし絵${x.words ? `「${x.words}」` : ''}を えらぶ`,
    onClick: () => onPick(x.id === on ? null : x.id),
    className: `block w-[72px] p-1 rounded-xl border-2 ${x.id === on ? 'border-orange-700 bg-orange-50' : 'border-slate-300 bg-white'}`
  }, React.createElement(Pic, {
    p: x,
    small: true,
    style: {
      height: 52,
      width: '100%'
    }
  }), React.createElement("span", {
    className: "block mt-0.5 text-xs font-bold text-slate-800"
  }, pageName(where(x))))))), p ? React.createElement("div", {
    className: "p-2.5 rounded-xl border-2 border-orange-700 bg-white space-y-2"
  }, React.createElement("div", {
    className: "flex items-center gap-1.5",
    role: "group",
    "aria-label": "\u3055\u3057\u7D75\u306E\u30DA\u30FC\u30B8"
  }, React.createElement(Btn, {
    icon: "bi-chevron-left",
    disabled: locked || alone,
    onClick: () => set({
      page: page + 1
    }),
    className: "!px-2.5 text-sm whitespace-nowrap"
  }, React.createElement("span", {
    className: "max-[359px]:sr-only [@media(max-height:560px)]:sr-only"
  }, "\u3046\u3057\u308D\u3078")), React.createElement("b", {
    className: "flex-1 text-center text-slate-900 whitespace-nowrap",
    role: "status"
  }, page === 1 ? furi('{表紙|ひょうし}') : `${page}ページ`), React.createElement(Btn, {
    disabled: locked || page <= 1,
    onClick: () => set({
      page: page - 1
    }),
    className: "!px-2.5 text-sm whitespace-nowrap"
  }, React.createElement("span", {
    className: "max-[359px]:sr-only [@media(max-height:560px)]:sr-only"
  }, "\u307E\u3048\u3078"), React.createElement("i", {
    className: "bi bi-chevron-right ml-1",
    "aria-hidden": "true"
  })), React.createElement(Btn, {
    tone: "danger",
    icon: "bi-trash3",
    label: "\u3053\u306E\u7D75\u3092 \u3051\u3059",
    disabled: locked,
    onClick: drop
  })), React.createElement("div", {
    className: "grid grid-cols-4 gap-1.5",
    role: "group",
    "aria-label": "\u3055\u3057\u7D75\u306E\u5927\u304D\u3055"
  }, PIC_SIZE_NAMES.map(([v, t]) => React.createElement(Btn, {
    key: v,
    disabled: locked,
    "aria-pressed": p.size === v,
    onClick: () => set({
      size: v
    }),
    className: "!px-0.5 text-sm whitespace-nowrap"
  }, t))), React.createElement("div", {
    className: "grid grid-cols-4 min-[520px]:max-md:grid-cols-8 min-[1180px]:grid-cols-8 gap-1.5",
    role: "group",
    "aria-label": "\u3055\u3057\u7D75\u306E\u5F62"
  }, PIC_SHAPES.map(v => React.createElement(Btn, {
    key: v,
    disabled: locked,
    "aria-pressed": p.shape === v,
    label: PIC_SHAPE_NAMES[v],
    onClick: () => set({
      shape: v
    }),
    className: "!px-0"
  }, React.createElement("span", {
    className: `block w-7 h-7 mx-auto bg-orange-600 pic-${v}`,
    style: {
      '--u': '1px'
    },
    "aria-hidden": "true"
  })))), React.createElement("label", {
    className: "block text-sm font-bold text-slate-800"
  }, furi('{絵|え}の せつめい（{読|よ}み上げに つかいます）'), React.createElement("span", {
    className: "flex gap-1.5 mt-0.5"
  }, React.createElement("input", {
    type: "text",
    readOnly: locked,
    maxLength: 80,
    value: p.words,
    onChange: e => set({
      words: e.target.value
    }),
    placeholder: "\u308C\u3044\uFF1A\u6D77\u3067 \u3072\u308D\u3063\u305F \u8C9D\u304C\u3089",
    autoComplete: "off",
    className: "field flex-1 min-w-0 !font-normal"
  }), React.createElement(Btn, {
    onClick: () => onPick(null)
  }, "OK")))) : React.createElement(React.Fragment, null, !locked && React.createElement("p", {
    className: "text-sm text-slate-700 leading-loose"
  }, furi(pics.length ? '{絵|え}を おすと、ページや {大|おお}きさ、{形|かたち}を かえられます。' : '{絵|え}や{写真|しゃしん}を えらべます。'), furi('人の{顔|かお}や{名前|なまえ}が うつった{写真|しゃしん}は、{入|い}れないように しよう。')), React.createElement("fieldset", {
    disabled: locked
  }, React.createElement("legend", {
    className: "text-sm font-bold text-slate-800"
  }, furi('{表紙|ひょうし}の{色|いろ}')), React.createElement("div", {
    className: "grid grid-cols-4 min-[480px]:max-md:grid-cols-8 min-[1060px]:grid-cols-8 gap-1"
  }, BOOK_COLORS.map(v => React.createElement("button", {
    key: v,
    type: "button",
    "aria-pressed": look.color === v,
    "aria-label": COLOR_NAMES[v],
    title: COLOR_NAMES[v],
    onClick: () => onBook({
      ...look,
      color: v
    }),
    className: `swatch cover-${v}`
  }, look.color === v && React.createElement("i", {
    className: "bi bi-check-lg",
    "aria-hidden": "true"
  }))))), React.createElement("fieldset", {
    disabled: locked
  }, React.createElement("legend", {
    className: "text-sm font-bold text-slate-800"
  }, furi('{本|ほん}の 字の大きさ')), React.createElement("div", {
    className: "flex gap-1.5"
  }, BOOK_TEXT_NAMES.map(([v, t]) => React.createElement(Btn, {
    key: v,
    "aria-pressed": look.text === v,
    onClick: () => onBook({
      ...look,
      text: v
    }),
    className: "flex-1 !px-1 text-sm"
  }, t))))));
};
const WorksModal = ({
  isOpen,
  onClose,
  list,
  currentId,
  isNew,
  onOpen,
  onRead,
  onNew,
  onCopy,
  onExport,
  onTrash,
  onRestore,
  onEmpty,
  onFiles
}) => {
  const [pick, setTab] = useState('works'),
    [q, setQ] = useState(''),
    file = useRef(null);
  useEffect(() => {
    if (isOpen) {
      setTab('works');
      setQ('');
    }
  }, [isOpen]);
  const alive = list.filter(d => !d.deletedAt),
    trash = list.filter(d => d.deletedAt),
    tab = trash.length ? pick : 'works';
  const word = q.trim().toLowerCase();
  const rows = (tab === 'works' ? alive : trash).filter(d => !word || `${d.title}\n${d.content}`.toLowerCase().includes(word)).sort((a, b) => tab === 'works' ? movedAt(b) - movedAt(a) : b.deletedAt - a.deletedAt);
  return React.createElement(Modal, {
    isOpen: isOpen,
    onClose: onClose,
    title: furi('わたしの {作品|さくひん}'),
    maxWidth: "max-w-xl",
    foot: React.createElement(React.Fragment, null, React.createElement("input", {
      ref: file,
      type: "file",
      accept: ".json,application/json",
      multiple: true,
      hidden: true,
      onChange: e => {
        const files = Array.from(e.target.files);
        e.target.value = '';
        if (files.length) onFiles(files);
      }
    }), React.createElement(Btn, {
      icon: "bi-file-earmark-arrow-up",
      onClick: () => file.current.click(),
      className: "flex-1 !px-2"
    }, furi('ファイルを {開|ひら}く')), React.createElement(Btn, {
      tone: "main",
      icon: "bi-plus-lg",
      onClick: onNew,
      className: "flex-1 !px-2"
    }, furi('{新|あたら}しく {書|か}く')))
  }, trash.length > 0 && React.createElement(Tabs, {
    label: "\u4F5C\u54C1\u3068\u3054\u307F\u7BB1",
    value: tab,
    onChange: setTab,
    items: [['works', React.createElement("span", null, furi(`{作品|さくひん}（${alive.length}）`))], ['trash', React.createElement("span", null, furi(`ごみ{箱|ばこ}（${trash.length}）`))]],
    className: "mb-3"
  }), alive.length > 5 && tab === 'works' && React.createElement("input", {
    type: "search",
    value: q,
    onChange: e => setQ(e.target.value),
    placeholder: "\u984C\u540D\u3084\u3001\u4E2D\u306E\u8A00\u8449\u3067\u3055\u304C\u3059",
    "aria-label": "\u4F5C\u54C1\u3092\u3055\u304C\u3059",
    className: "field mb-3"
  }), rows.length === 0 && React.createElement("p", {
    className: "py-8 text-center text-slate-700 leading-loose"
  }, word ? furi('見つかりませんでした') : tab === 'works' ? furi('まだ {作品|さくひん}が ありません。{書|か}いたものは、ここに ならびます。') : furi('ごみ{箱|ばこ}は からっぽです')), React.createElement("ul", {
    className: "space-y-2"
  }, rows.map(d => React.createElement("li", {
    key: d.id,
    className: `flex items-center gap-1 rounded-xl border pr-1 ${d.id === currentId ? 'border-orange-700 bg-orange-50' : 'border-slate-300'}`
  }, React.createElement("button", {
    type: "button",
    disabled: tab === 'trash',
    onClick: () => onOpen(d),
    className: "flex-1 min-w-0 flex items-center gap-3 px-3 py-2 text-left rounded-xl enabled:hover:bg-orange-50"
  }, React.createElement("span", {
    className: "mini-book",
    "aria-hidden": "true"
  }, React.createElement(CoverPage, {
    d: d,
    pics: (d.pics || NONE).filter(p => p.page === 1),
    small: true
  })), React.createElement("span", {
    className: "flex-1 min-w-0"
  }, React.createElement("span", {
    className: "flex items-center gap-2 flex-wrap"
  }, React.createElement("b", {
    className: "text-slate-900 text-lg break-all"
  }, d.title || 'だいめい なし'), React.createElement(StatusChip, {
    draft: d
  }), isNew(d) && React.createElement("b", {
    className: "px-2 py-0.5 rounded-full bg-rose-700 text-white text-xs"
  }, "NEW"), d.pub && React.createElement("b", {
    className: "px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-xs whitespace-nowrap"
  }, React.createElement("i", {
    className: "bi bi-collection-fill mr-1",
    "aria-hidden": "true"
  }), furi('{本|ほん}だな'), d.voices ? `・${d.voices.length}` : '')), React.createElement("span", {
    className: "block text-sm text-slate-700 truncate"
  }, countChars(d.content), "\u5B57\u3000", d.content.trim().slice(0, 30)), React.createElement("span", {
    className: "block text-sm text-slate-600"
  }, tab === 'trash' ? `あと${Math.max(1, TRASH_DAYS - Math.floor((Date.now() - d.deletedAt) / 86400000))}日で消えます` : ago(movedAt(d))))), tab === 'trash' ? React.createElement(Btn, {
    onClick: () => onRestore(d)
  }, "\u3082\u3069\u3059") : React.createElement(Menu, {
    label: `「${d.title || 'だいめい なし'}」の ほかの操作`,
    tone: "ghost",
    items: [{
      icon: 'bi-book',
      text: d.voices ? '{本|ほん}で {読|よ}む・{感想|かんそう}を 見る' : '{本|ほん}で {読|よ}む',
      run: () => onRead(d)
    }, {
      icon: 'bi-files',
      text: 'コピーして {新|あたら}しく {書|か}く',
      run: () => onCopy(d)
    }, {
      icon: 'bi-download',
      text: 'ファイルに する',
      run: () => onExport(d)
    }, {
      icon: 'bi-trash3',
      text: 'ごみ{箱|ばこ}に 入れる',
      tone: 'danger',
      run: () => onTrash(d)
    }]
  })))), tab === 'trash' && trash.length > 0 && React.createElement(Btn, {
    tone: "danger",
    icon: "bi-trash3",
    onClick: onEmpty,
    className: "w-full mt-3"
  }, furi('ごみ{箱|ばこ}を からに する')));
};
const partOf = x => ({
  content: x.text,
  ...(x.pics && {
    title: x.title,
    pics: x.pics.length ? x.pics : undefined,
    book: x.book || undefined
  })
});
const wholeOf = d => ({
  title: d.title,
  pics: d.pics || NONE,
  book: d.book || null
});
const seenItem = (d, all = load(HISTORY_KEY, [])) => d.elsewhere ? all.find(x => x.id === d.id && x.elsewhere) : undefined;
const oldOnes = (d, locked) => {
  const all = load(HISTORY_KEY, []).filter(x => x.id === d.id),
    top = seenItem(d, all);
  return all.map(x => x === top ? {
    ...x,
    seen: true,
    done: doneApart(d)
  } : x).filter(x => (x.seen || !locked) && !sameWork({
    ...d,
    ...partOf(x)
  }, d, SEEN_KEYS));
};
const meet = d => {
  const x = seenItem(d);
  return x && sameWork({
    ...d,
    ...partOf(x)
  }, d, SEEN_KEYS) ? {
    ...d,
    elsewhere: undefined,
    status: metStatus(d)
  } : d;
};
const HistoryModal = ({
  isOpen,
  onClose,
  items,
  onPick,
  locked
}) => React.createElement(Modal, {
  isOpen: isOpen,
  onClose: onClose,
  title: furi(locked ? '{先生|せんせい}が 見た {作品|さくひん}' : '{前|まえ}の文に もどす'),
  maxWidth: "max-w-lg"
}, items.length === 0 ? React.createElement("p", {
  className: "py-6 text-center text-slate-700 leading-loose"
}, furi('まだ {控|ひか}えが ありません。{書|か}いていると、ときどき じどうで とっておきます。')) : React.createElement(React.Fragment, null, React.createElement("p", {
  className: "mb-3 text-slate-700 leading-loose"
}, furi(locked ? 'えらぶと、この{端末|たんまつ}の {作品|さくひん}も、{先生|せんせい}が 見た ほうに なります。' : 'えらぶと、作文が そのときの文に もどります。いまの文も、ここに のこります。')), React.createElement("ul", {
  className: "space-y-2"
}, items.map((x, i) => React.createElement("li", {
  key: i
}, React.createElement("button", {
  type: "button",
  onClick: () => onPick(x),
  className: "w-full min-h-[48px] px-3 py-2 text-left rounded-xl border border-slate-300 hover:bg-orange-50"
}, React.createElement("b", null, x.elsewhere ? furi(x.elsewhere === 'before' ? '{前|まえ}に {出|だ}した {作品|さくひん}' : 'べつの{端末|たんまつ}の {作品|さくひん}') : ago(x.at)), React.createElement("span", {
  className: "ml-2 text-sm"
}, countChars(x.text), "\u5B57", x.pics && x.pics.length ? furi(`・さし{絵|え} ${x.pics.length}まい`) : ''), x.pics && React.createElement("span", {
  className: "block text-sm font-bold break-all"
}, x.title || 'だいめい なし'), x.done && !locked && React.createElement("span", {
  className: "block text-sm font-bold text-emerald-900"
}, furi('えらぶと「{完了|かんりょう}」に なります。いまの ぶんは「{作品|さくひん}」に のこります。')), React.createElement("span", {
  className: "block text-sm text-slate-700 line-clamp-2"
}, "\u2026", x.text.trim().slice(-70))))))));
const StudentSettings = ({
  isOpen,
  onClose,
  settings,
  onChange,
  byTeacher,
  install
}) => React.createElement(Modal, {
  isOpen: isOpen,
  onClose: onClose,
  title: React.createElement(React.Fragment, null, React.createElement("i", {
    className: "bi bi-gear mr-2 text-slate-600",
    "aria-hidden": "true"
  }), furi('{設定|せってい}')),
  maxWidth: "max-w-lg",
  foot: React.createElement(Btn, {
    tone: "main",
    onClick: onClose,
    className: "flex-1"
  }, furi('とじる'))
}, React.createElement("div", {
  className: "space-y-6"
}, React.createElement("fieldset", null, React.createElement("legend", {
  className: "font-bold text-slate-800 mb-1"
}, furi('{書|か}くところの 字の大きさ')), React.createElement("div", {
  className: "flex gap-2"
}, [['m', 'ふつう', 'text-lg'], ['l', '大きい', 'text-2xl'], ['xl', 'とても大きい', 'text-3xl']].map(([v, t, c]) => React.createElement(Btn, {
  key: v,
  "aria-pressed": settings.textSize === v,
  onClick: () => onChange({
    textSize: v
  }),
  className: "flex-1 !px-1"
}, React.createElement("span", {
  className: "block h-9 flex items-center justify-center",
  "aria-hidden": "true"
}, React.createElement("span", {
  className: c
}, "\u3042")), React.createElement("span", {
  className: "block text-xs whitespace-nowrap"
}, t))))), byTeacher ? React.createElement("p", {
  className: "p-3 rounded-xl bg-orange-50 border border-orange-200 text-orange-900 font-bold leading-loose"
}, furi('いまは、{先生|せんせい}が えらんだ {用紙|ようし}を {使|つか}っています。')) : React.createElement(PaperChoice, {
  value: settings,
  onChange: onChange
}), React.createElement("fieldset", null, React.createElement("legend", {
  className: "font-bold text-slate-800 mb-1"
}, furi('めあての{字数|じすう}')), React.createElement(GoalPicker, {
  value: settings.goal,
  onChange: goal => onChange({
    goal
  })
})), install && React.createElement("div", null, React.createElement("p", {
  className: "font-bold text-slate-800 mb-1"
}, furi('ホーム{画面|がめん}に {置|お}く')), React.createElement(Btn, {
  tone: "soft",
  icon: "bi-download",
  onClick: install.add,
  className: "w-full"
}, furi('アプリとして {入|い}れる')))));
const useMarks = d => {
  const last = useRef(null),
    [turn, again] = useState(0);
  const marks = useMemo(() => {
    const p = last.current,
      quick = p && p.slow && p.turn === turn && p.id === d.id && p.correction === d.correction,
      t = performance.now();
    const now = quick ? getAdjustedCorrections(p.content, d.content, p.marks) : marksOf(d);
    last.current = {
      id: d.id,
      correction: d.correction,
      content: d.content,
      marks: now,
      turn,
      slow: quick || performance.now() - t > 30,
      moved: quick
    };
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
  off: ['main', 'bi-link-45deg', '{先生|せんせい}と つなぐ', 'つなぐ'],
  calling: ['soft', 'bi-arrow-repeat animate-spin', 'つないでいます', 'つなぎ{中|ちゅう}'],
  on: ['on', 'bi-check-circle-fill', 'つながっています', 'つながった'],
  again: ['ai', 'bi-arrow-repeat animate-spin', 'つなぎ{直|なお}しています', 'つなぎ{直|なお}し']
};
const StudentApp = ({
  hidden,
  settings,
  setSettings,
  toast,
  print,
  printTarget,
  goTeacher,
  clientId,
  linkCode,
  onLinkUsed
}) => {
  const [shelf] = useState(() => new Shelf(STUDENT_DB_KEY, withReturnTime));
  const [s, put, now] = useBox(() => {
    const list = shelf.load().filter(d => !d.deletedAt || Date.now() - d.deletedAt < TRASH_DAYS * 86400000);
    const kept = load(AUTOSAVE_KEY, null),
      last = kept && withReturnTime(normalizeDraft(kept)),
      mine = last && list.find(x => x.id === last.id);
    const draft = mine ? {
      ...joinCopies(last, mine),
      deletedAt: undefined
    } : last || createEmptyDraft();
    return {
      list,
      draft,
      saved: !hasWriting(draft) || !!mine && sameWork(draft, mine),
      full: false
    };
  });
  const {
    draft,
    list
  } = s;
  const [klass, setKlass] = useState(() => normalizeClassInfo(null));
  const [open, setOpen] = useState(null);
  const [panel, setPanel] = useState(() => isReturned(draft) ? 'marks' : null);
  const [tab, setTab] = useState('write');
  const [look, setLook] = useState('paper');
  const [bookAt, setBookAt] = useState(0),
    [picOn, setPicOn] = useState(null),
    [picBusy, setPicBusy] = useState(false),
    [sendLeft, setSendLeft] = useState(0),
    [lasting, setLasting] = useState(true);
  const [caret, setCaret] = useState(null),
    [tapped, setTapped] = useState(null),
    [at, setAt] = useState(0),
    [spot, setSpot] = useState(null);
  const [forSubmit, setForSubmit] = useState(false),
    [sending, setSending] = useState(false),
    [who, setWho] = useState(false);
  const [receipts, setReceipts] = useState(() => {
    const r = load(READ_RECEIPTS_KEY, {});
    return r && typeof r === 'object' && !Array.isArray(r) ? r : {};
  });
  const [rules, setRules] = useState({
      state: 'none'
    }),
    [skipped, setSkipped] = useState([]);
  const roomy = useMedia('(min-width: 768px)'),
    flat = useMedia('(min-width: 560px) and (max-height: 560px)'),
    short = useMedia('(max-height: 720px)'),
    wide = roomy || flat,
    slim = useMedia('(max-width: 639px)'),
    tiny = useMedia('(max-width: 374px)'),
    install = useInstall();
  const area = useRef(null),
    nameBox = useRef(null),
    titleBox = useRef(null),
    goTo = useRef(null);
  const sel = useRef([draft.content.length, draft.content.length]);
  const picLost = useRef(0),
    timer = useRef(0),
    dirtyAt = useRef(0),
    waiting = useRef(null),
    busy = useRef('');
  const past = useRef({
    back: [],
    fwd: [],
    at: 0
  });
  const paper = useMemo(() => ({
    ...settings,
    ...(klass.paper || {})
  }), [settings, klass]);
  const locked = isLocked(draft) || sending,
    goal = klass.goal || settings.goal;
  const isNew = d => isReturned(d) && !d.deletedAt && receipts[d.id] !== d.returnedAt;
  const news = list.filter(isNew);
  const setFull = full => {
    if (now.current.full !== full) put({
      full
    });
  };
  const keepDraft = () => {
    if (!save(AUTOSAVE_KEY, now.current.draft)) setFull(true);
  };
  const adopt = list => {
    const d = now.current.draft,
      x = list.find(y => y.id === d.id);
    put({
      list,
      draft: !x || x === d ? d : now.current.saved ? {
        ...x,
        deletedAt: undefined
      } : joinCopies({
        ...d,
        updatedTimestamp: timeAfter(x.updatedTimestamp)
      }, x)
    });
  };
  const store = () => {
    const r = shelf.save(now.current.list);
    if (r.list !== now.current.list) adopt(r.list);
    setFull(!(save(AUTOSAVE_KEY, now.current.draft) && r.ok));
  };
  useOtherTabs(STUDENT_DB_KEY, () => {
    const list = shelf.pull(now.current.list);
    if (list) {
      adopt(list);
      if (shelf.owed) store();
    }
  });
  const remember = (text, id = now.current.draft.id, more) => {
    save(HISTORY_KEY, addHistory(load(HISTORY_KEY, []), {
      id,
      at: Date.now(),
      text,
      ...more
    }));
  };
  const rememberSeen = (d, elsewhere) => remember(d.content, d.id, {
    elsewhere,
    ...wholeOf(d),
    by: d.clientId,
    written: d.updatedTimestamp
  });
  const commit = () => {
    clearTimeout(timer.current);
    dirtyAt.current = 0;
    if (now.current.saved) return;
    const d = {
      ...now.current.draft,
      ...stampTime(now.current.draft),
      clientId,
      paper: paperOf(paper),
      deletedAt: undefined
    };
    put({
      draft: d,
      list: hasWriting(d) || now.current.list.some(x => x.id === d.id) ? upsert(now.current.list, d) : now.current.list,
      saved: true
    });
    store();
    const last = load(HISTORY_KEY, []).find(x => x.id === d.id);
    if (d.content.length > 20 && (!last || Date.now() - last.at > 180000 && last.text !== d.content)) remember(d.content);
    sendLive();
  };
  const sendLive = () => {
    const d = now.current.draft;
    if (guest.v < 2 || busy.current || isLocked(d) || !(hasWriting(d) || d.name) || justLooking(now.current.list, d, clientId)) return;
    guest.send({
      type: 'submission',
      data: {
        ...forTeacher(now.current.list, d, clientId),
        clientId: d.clientId || clientId,
        paper: paperOf(paper),
        updatedTimestamp: d.updatedTimestamp || Date.now()
      }
    });
  };
  const edit = (patch, open) => {
    const d = now.current.draft;
    if (isLocked(d) && !open || busy.current) return;
    put({
      draft: {
        ...d,
        ...patch
      },
      saved: false
    });
    keepDraft();
    dirtyAt.current = dirtyAt.current || Date.now();
    clearTimeout(timer.current);
    timer.current = setTimeout(commit, Math.min(600, Math.max(0, dirtyAt.current + 4000 - Date.now())));
  };
  const write = (content, more, open) => {
    const before = now.current.draft.content;
    if (content.length > before.length && capText(content) !== content) {
      toast('{長|なが}すぎて、{入|はい}りませんでした', 'error');
      return;
    }
    const p = past.current,
      t = Date.now(),
      last = p.back[p.back.length - 1];
    if (last === undefined || t - p.at > 1200 || Math.abs(before.length - last.length) >= 20 || before.length - content.length >= 10) {
      if (last !== before) p.back.push(before);
      if (p.back.length > 200) p.back.shift();
    }
    p.at = t;
    p.fwd = [];
    if (before.length - content.length >= 30) remember(before);
    edit({
      content,
      ...more
    }, open);
  };
  const step = (from, to) => {
    const p = past.current,
      text = p[from].pop();
    if (text === undefined || isLocked(now.current.draft)) return;
    const cur = now.current.draft.content;
    p[to].push(cur);
    p.at = 0;
    let z = 0;
    while (z < Math.min(text.length, cur.length) && text[text.length - 1 - z] === cur[cur.length - 1 - z]) z++;
    moveCaret(text.length - z);
    edit({
      content: text
    });
  };
  const moveCaret = (a, z = a, focus = false) => {
    sel.current = [a, z];
    setCaret(a);
    goTo.current = {
      a,
      z,
      focus
    };
  };
  useLayoutEffect(() => {
    const g = goTo.current,
      el = area.current;
    if (!g || !el) return;
    goTo.current = null;
    const has = document.activeElement === el;
    if (g.focus && !has) el.focus({
      preventScroll: true
    });
    if (g.focus || has) el.setSelectionRange(g.a, g.z);
    if (g.focus) el.scrollTop = Math.max(0, el.scrollHeight * (g.a / Math.max(1, el.value.length)) - el.clientHeight / 2);
  });
  const insert = word => {
    const text = now.current.draft.content,
      [a, z] = [Math.min(sel.current[0], text.length), Math.min(sel.current[1], text.length)];
    const blank = word.indexOf('　　');
    moveCaret(a + (blank < 0 ? word.length : blank), a + (blank < 0 ? word.length : blank + 2), wide && window.matchMedia('(pointer: fine)').matches);
    write(text.slice(0, a) + word + text.slice(z));
  };
  const show = (d, keepPanel) => {
    commit();
    past.current = {
      back: [],
      fwd: [],
      at: 0
    };
    put({
      draft: d,
      saved: true
    });
    keepDraft();
    setCaret(null);
    sel.current = [d.content.length, d.content.length];
    setAt(0);
    setSkipped([]);
    setOpen(null);
    setTab('write');
    setBookAt(0);
    setPicOn(null);
    if (!keepPanel) setPanel(isReturned(d) ? 'marks' : null);
  };
  const read = d => {
    if (!isReturned(d) || receipts[d.id] === d.returnedAt) return;
    setReceipts(r => {
      const n = {
        ...r,
        [d.id]: d.returnedAt
      };
      save(READ_RECEIPTS_KEY, n);
      return n;
    });
  };
  const openWork = d => {
    show(d);
    read(d);
  };
  useEffect(() => {
    if (!hidden) read(now.current.draft);
  }, []);
  const startNew = () => {
    const from = now.current.draft;
    if (!hasWriting(from)) {
      setOpen(null);
      setTab('write');
      setTimeout(() => titleBox.current && titleBox.current.focus(), 50);
      return;
    }
    show({
      ...createEmptyDraft(),
      class: from.class,
      name: from.name
    });
    toast('{新|あたら}しい {用紙|ようし}です。さっきの {作品|さくひん}は「{作品|さくひん}」に あります。', 'success', {
      label: 'もどる',
      run: () => {
        const d = now.current.list.find(x => x.id === from.id);
        if (d) openWork(d);
      }
    });
    setTimeout(() => titleBox.current && titleBox.current.focus(), 50);
  };
  const revert = (id, run, open) => {
    if (now.current.draft.id !== id) {
      const d = now.current.list.find(x => x.id === id && !x.deletedAt);
      if (!d) return;
      openWork(d);
    }
    if (isLocked(now.current.draft) && !open || busy.current) toast('いまは {直|なお}せないので、もどせませんでした', 'info');else run(now.current.draft);
  };
  const alter = (id, make) => {
    const mine = now.current.draft.id === id,
      d = mine ? now.current.draft : now.current.list.find(x => x.id === id && !x.deletedAt),
      patch = d && !isLocked(d) && !(mine && busy.current) && make(d);
    if (!patch) return false;
    if (mine) edit(patch);else {
      put({
        list: upsert(now.current.list, {
          ...d,
          ...patch,
          ...stampTime(d),
          clientId
        })
      });
      store();
    }
    return true;
  };
  const unkeep = x => {
    const y = x && !x.deletedAt && now.current.list.find(z => z.id === x.id);
    if (y && sameWork(y, x, OWN_KEYS)) {
      put({
        list: now.current.list.filter(z => z !== y)
      });
      store();
    }
  };
  const pickOld = (d, x) => {
    const next = meet({
        ...d,
        ...partOf(x)
      }),
      met = next.elsewhere !== d.elsewhere,
      part = {
        ...partOf(x),
        ...(met && {
          elsewhere: undefined,
          status: next.status
        })
      },
      old = keepOld(d, next, clientId);
    if (old) {
      put({
        list: [old, ...now.current.list]
      });
      store();
    }
    moveCaret(x.text.length);
    write(x.text, part, met);
    remember(d.content, d.id, x.pics && wholeOf(d));
    toast(met ? `{先生|せんせい}が 見た ほうに しました。${old ? `さっきの {作品|さくひん}は${old.deletedAt ? '、ごみ{箱|ばこ}' : '「{作品|さくひん}」'}に あります。` : ''}` : '{前|まえ}の文に もどしました', 'success', {
      label: '{取|と}り{消|け}す',
      run: () => revert(d.id, () => {
        write(d.content, Object.fromEntries(Object.keys(part).map(k => [k, d[k]])), met);
        unkeep(old);
      }, met)
    });
  };
  const copy = d => {
    const c = twinOf(d);
    show(c);
    put({
      saved: false
    });
    commit();
    toast('コピーしました。{新|あたら}しい {作品|さくひん}として {書|か}けます。');
  };
  const setList = (id, patch) => {
    put({
      list: now.current.list.map(x => x.id === id ? {
        ...x,
        ...patch
      } : x)
    });
    store();
  };
  const trash = d => {
    commit();
    setList(d.id, {
      deletedAt: Date.now()
    });
    if (now.current.draft.id === d.id) {
      const o = open;
      show({
        ...createEmptyDraft(),
        class: d.class,
        name: d.name
      });
      setOpen(o);
    }
    toast(`「${d.title || 'だいめい なし'}」を ごみ{箱|ばこ}に 入れました`, 'success', {
      label: 'もどす',
      run: () => setList(d.id, {
        deletedAt: undefined
      })
    });
  };
  const emptyTrash = async () => {
    if (!(await ask({
      title: 'ごみ{箱|ばこ}を からに しますか？',
      text: '{中|なか}の {作品|さくひん}は、もう もどせません。',
      yes: 'からに する',
      tone: 'red'
    }))) return;
    put({
      list: now.current.list.filter(d => !d.deletedAt)
    });
    store();
  };
  const picsComing = () => {
    if (picBusy) toast('さし{絵|え}を {入|い}れている とちゅうです。おわってから、もう一度 おしてください。', 'info');
    return picBusy;
  };
  const exportWork = async d => {
    if (picsComing()) return;
    const s = seenItem(d),
      data = {
        ...forTeacher(now.current.list, d, clientId),
        ...(s && {
          seen: {
            ...partOf(s),
            clientId: s.by,
            updatedTimestamp: s.written
          }
        })
      };
    const lost = await savePack(`${d.name || 'なまえなし'}_${d.title || '作文'}.json`, {
      kind: 'work'
    }, {
      drafts: [data]
    });
    toast(lost ? `ファイルに しました。でも、さし{絵|え}が ${lost}まい 見つからず、{入|い}っていません。` : 'ファイルに しました。ダウンロードの フォルダーに あります。', lost ? 'error' : 'success');
  };
  const takeFiles = async files => {
    const packs = (await openPacks(files)).filter(x => x.pack),
      shelfs = packs.filter(x => x.pack.head && x.pack.head.kind === 'library');
    const lost = packs.reduce((n, x) => n + x.lost, 0),
      short = packs.some(x => x.full) ? 'この{端末|たんまつ}が いっぱいで、{絵|え}を ぜんぶは しまえませんでした。' : lost ? `{絵|え}が ${lost}まい、ファイルに {入|はい}っていませんでした。` : '';
    const tell = (text, type = 'success', act) => toast(short ? `${text}　ただ、${short}` : text, short ? 'error' : type, act);
    const how = [];
    for (const x of shelfs) how.push(await lib.addLib(x.pack));
    if (how.includes('ok')) {
      openLibrary('libs');
      tell('{学級文庫|がっきゅうぶんこ}を {入|い}れました。ネットが なくても {読|よ}めます。');
    } else if (how.includes('full')) toast('この{端末|たんまつ}が いっぱいで、{学級文庫|がっきゅうぶんこ}を しまえませんでした', 'error');
    if (how.some(x => x !== 'none') && packs.length === shelfs.length) return;
    const works = packs.flatMap(x => x.pack.drafts).filter(d => typeof d.content === 'string').map(admitFile);
    if (!works.length) {
      toast('この ファイルは {開|ひら}けませんでした', 'error');
      return;
    }
    commit();
    const from = now.current.draft,
      done = [],
      kept = [],
      undo = [],
      spare = [];
    let list = now.current.list;
    for (const [d, seen] of works) {
      const mine = list.find(x => x.id === d.id);
      let x = mine ? openCopy(mine, d, clientId, seen) : d.status === 'draft' && !d.name.trim() && !teacherTime(d) ? {
        ...d,
        id: uuid(),
        class: d.class || from.class,
        name: from.name
      } : d;
      if (x === mine && !mine.deletedAt) kept.push(d);
      if (mine && !sameWork(x, mine, OWN_KEYS)) {
        if (!sameWork(x, mine, SEEN_KEYS)) remember(mine.content, mine.id, wholeOf(mine));
        undo.push(mine);
      }
      const shown = seenBy(mine, x, d, seen);
      if (shown) rememberSeen(shown, x.elsewhere);
      x = meet(x);
      const old = mine && keepOld(mine, x, clientId);
      if (old) {
        spare.push(old);
        list = [old, ...list];
      }
      const next = {
        ...x,
        deletedAt: undefined,
        fileFrom: d.clientId && d.clientId !== clientId ? d.clientId : x.fileFrom
      };
      list = upsert(list, next);
      done.push(next);
    }
    put({
      list
    });
    store();
    openWork(done[0]);
    if (guest.state === 'on') for (const m of guest.greet()) guest.send(m);
    if (kept.length === works.length) toast('この{端末|たんまつ}の {作品|さくひん}のほうが {新|あたら}しいか、同じでした。そのままに しました。', 'info', {
      label: 'べつの{作品|さくひん}で {開|ひら}く',
      run: () => {
        const w = kept[0];
        copy(w);
      }
    });else if (undo.length) tell(`ファイルの {作品|さくひん}に しました。${spare.length ? `この{端末|たんまつ}に あった ほうは${spare.every(x => x.deletedAt) ? '、ごみ{箱|ばこ}' : '「{作品|さくひん}」'}に あります。` : undo.some(d => {
      const x = list.find(y => y.id === d.id);
      return !isLocked(x) && d.content !== x.content;
    }) ? 'この{端末|たんまつ}に あった文は「{前|まえ}の文に もどす」に あります。' : ''}`, 'success', works.length === 1 ? {
      label: 'もどす',
      run: () => revert(undo[0].id, () => {
        write(undo[0].content, Object.fromEntries([...OWN_KEYS, 'elsewhere', 'status', 'handed'].map(k => [k, undo[0][k]])), true);
        unkeep(spare[0]);
      }, true)
    } : undefined);else tell(works.length > 1 ? `${works.length}こ {読|よ}みこみました。` : '{読|よ}みこみました。');
  };
  const isMine = id => picIdsOf(now.current.draft, ...now.current.list, ...load(HISTORY_KEY, [])).includes(id);
  const mails = useRef(null);
  if (!mails.current) mails.current = new PicMail({
    send: m => guest.send(m),
    clear: () => lineClear(guest.conn),
    give: id => isMine(id) ? PICS.get(id) : null,
    take: ({
      small,
      ...r
    }) => {
      if (!small) return PICS.add(r, isMine(r.id));
      PICS.addSmall(r.id, r.data, r.mime);
      return true;
    }
  });
  const mail = mails.current;
  const [libFirst, setLibFirst] = useState(null),
    openLibrary = first => {
      commit();
      toast();
      setLibFirst(first);
      setOpen('library');
    };
  const lib = useLibrary({
    send: m => guest.send(m),
    toast,
    who: () => now.current.draft.name,
    looking: open === 'library',
    onLook: () => openLibrary('class')
  });
  useEffect(() => {
    const ask = (id, small) => {
      if (guest.state === 'on') mail.need([id], small);
    };
    PICS.askers.add(ask);
    PICS.box.then(b => setLasting(b.lasting));
    return () => {
      PICS.askers.delete(ask);
      mail.stop();
    };
  }, []);
  const takeReturn = raw => {
    if (!raw || typeof raw !== 'object' || !str(raw.id)) return;
    if (now.current.draft.id === raw.id) commit();
    const theirs = withReturnTime(admitDraft(guest.v < 2 ? {
        ...raw,
        returnedAt: undefined,
        teacherAt: undefined
      } : raw)),
      mine = now.current.draft.id === theirs.id ? now.current.draft : now.current.list.find(x => x.id === theirs.id);
    if (!isMyWork(now.current.list, mine, theirs, clientId)) return;
    const active = now.current.draft.id === theirs.id,
      d = acceptReturn(mine, theirs, clientId);
    if (d.elsewhere) rememberSeen(theirs, d.elsewhere);
    const back = isReturned(d) && d.returnedAt !== (mine && mine.returnedAt);
    if (back) d.deletedAt = undefined;
    const more = parseCorrectionData(d.correction, '').items.length > parseCorrectionData(mine && mine.correction, '').items.length;
    put({
      list: upsert(now.current.list, d),
      ...(active ? {
        draft: d
      } : {})
    });
    store();
    PICS.missing(picIdsOf(d, d.elsewhere ? theirs : null)).then(ids => mail.need(ids));
    const heard = (d.voices || NONE).length - (mine && mine.voices || NONE).length;
    if (d.returnedAt) guest.send({
      type: 'got',
      id: d.id,
      at: theirs.returnedAt || 0
    });
    if (guest.v >= 2 && busy.current !== d.id && back && mine && d.status === 'completed' && !d.elsewhere && !sameWork(d, theirs, SEEN_KEYS)) guest.send({
      type: 'submission',
      data: {
        ...forTeacher(now.current.list, d, clientId),
        clientId
      }
    });
    if (back && active) {
      setPanel('marks');
      setAt(0);
      read(d);
      toast(d.status === 'completed' ? '{先生|せんせい}が 見おわりました。「{完了|かんりょう}」です！' : '{先生|せんせい}から {返|かえ}ってきました。赤ペンを 見てみよう。', 'info');
    } else if (back) toast(`「${d.title || 'だいめい なし'}」が {先生|せんせい}から {返|かえ}ってきました`, 'info', {
      label: '見る',
      run: () => {
        const x = now.current.list.find(y => y.id === d.id);
        if (x) openWork(x);
      }
    });else if (heard > 0) toast(`「${d.title || 'だいめい なし'}」に、{感想|かんそう}が とどきました`, 'info', {
      label: '見る',
      run: () => {
        setOpen(null);
        lib.open('mine', d.id);
      }
    });else if (active && more && panel !== 'marks') toast('{先生|せんせい}が 赤ペンを {入|い}れました', 'info', {
      label: '見る',
      run: () => setPanel('marks')
    });
  };
  const {
    host,
    guest
  } = useGuest(clientId, {
    greet: () => {
      commit();
      const info = shelf.gone(),
        teacherInfo = {
          ...info
        };
      for (const x of now.current.list) {
        teacherInfo[x.id] = teacherTime(x);
        info[x.id] = Math.max(x.updatedTimestamp || 0, teacherInfo[x.id]);
      }
      return [{
        type: 'sync_request',
        clientId,
        draftsInfo: info,
        teacherInfo,
        works: holding(now.current.list, clientId)
      }];
    },
    onMessage: m => {
      if (mail.receive(m) || lib.receive(m)) return;
      if (m.type === 'return') takeReturn(m.data);else if (m.type === 'pics') toast('さし{絵|え}も、ぜんぶ とどきました！');else if (m.type === 'room') {
        setKlass(normalizeClassInfo(m));
        if (m.hi) {
          if (waiting.current) waiting.current.again();else if (now.current.saved) sendLive();else commit();
        }
      } else if (!waiting.current || waiting.current.id !== m.id) return;else if (m.type === 'part') waiting.current.more(Math.max(0, Number(m.left) || 0));else if (m.type === 'ack' || m.type === 'full') waiting.current.done(m.type === 'ack' ? '' : 'full', Number(m.lost) || 0);
    },
    onHost: (h, before) => {
      if (h.state === 'on') {
        mail.again();
        lib.resume();
        for (const [id, small] of PICS.lost) mail.need([id], small);
        if (forSubmit) {
          setForSubmit(false);
          setOpen(null);
          sendWork();
        } else if (before.state === 'calling') {
          setOpen(null);
          toast('{先生|せんせい}と つながりました！');
        }
      } else if (h.state === 'again' && before.state === 'on') toast('つながりが {切|き}れました。つなぎ{直|なお}しています。そのまま {書|か}いていて だいじょうぶです。', 'info');else if (h.state === 'off') lib.forget();
      if (h.state === 'off' && h.why && open !== 'connect') toast(WHY[h.why] || WHY.lost, h.why === 'closed' || h.why === 'moved' ? 'info' : 'error');
    }
  });
  const deliver = async d => {
    const m = {
      type: 'submission',
      data: forTeacher(now.current.list, d, clientId)
    };
    while (guest.v < 2 && guest.state === 'on' && Date.now() - guest.since < 1500) await new Promise(r => setTimeout(r, 50));
    if (!guest.send(m)) return 'silent';
    if (guest.v < 2) return '';
    return new Promise(done => {
      const again = setTimeout(() => guest.send(m), 4000);
      let end = setTimeout(() => finish('silent'), 10000);
      const resend = () => {
        clearTimeout(end);
        end = setTimeout(() => finish('silent'), 20000);
        guest.send(m);
      };
      const finish = (why, lost = 0) => {
        clearTimeout(again);
        clearTimeout(end);
        waiting.current = null;
        setSendLeft(0);
        picLost.current = lost;
        done(why);
      };
      const more = left => {
        clearTimeout(again);
        clearTimeout(end);
        end = setTimeout(() => finish('silent'), 20000);
        setSendLeft(left);
      };
      waiting.current = {
        id: d.id,
        done: finish,
        more,
        again: resend
      };
    });
  };
  const sendWork = async () => {
    commit();
    const d = {
      ...now.current.draft,
      status: 'submitted',
      ...stampTime(now.current.draft),
      clientId,
      paper: paperOf(paper),
      elsewhere: undefined
    };
    busy.current = d.id;
    setSending(true);
    setPanel(null);
    const why = await deliver(d);
    busy.current = '';
    setSending(false);
    if (why === 'full') {
      toast('{先生|せんせい}の {端末|たんまつ}が いっぱいで、しまえませんでした。{先生|せんせい}に 知らせてください。', 'error');
      return;
    }
    if (why) {
      guest.nudge();
      toast('{先生|せんせい}から {返事|へんじ}が ありません。少し まってから、もう一度「{提出|ていしゅつ}する」を おしてください。', 'error');
      return;
    }
    const active = now.current.draft.id === d.id,
      cur = (active ? now.current.draft : now.current.list.find(x => x.id === d.id)) || d;
    const same = sameWork(cur, d, OWN_KEYS);
    if (same) {
      const done = {
        ...cur,
        status: 'submitted',
        clientId,
        elsewhere: undefined,
        handed: handNo(d),
        paper: d.paper,
        updatedAt: d.updatedAt,
        updatedTimestamp: d.updatedTimestamp
      };
      put({
        list: upsert(now.current.list, done),
        ...(active ? {
          draft: done
        } : {})
      });
      store();
    }
    remember(d.content, d.id);
    if (!same) toast('おくっている あいだに、べつの ところで {書|か}きかわりました。もう一度「{提出|ていしゅつ}する」を おしてください。', 'info');else if (picLost.current) toast(`作文は とどきました。さし{絵|え}が ${picLost.current}まい まだなので、もう少し このまま つないでおいてください。`, 'info');else toast('{先生|せんせい}に とどきました！');
  };
  const submit = async () => {
    if (picsComing()) return;
    commit();
    const d = now.current.draft;
    if (!d.name.trim()) {
      setPanel(null);
      setWho(true);
      setTab('write');
      setTimeout(() => nameBox.current && nameBox.current.focus(), 50);
      toast('{名前|なまえ}を {書|か}いてから {提出|ていしゅつ}しよう', 'error');
      return;
    }
    if (!d.content.trim()) {
      toast('作文が まだ {書|か}かれていません', 'error');
      return;
    }
    const rest = marksOf(d).filter(m => m.status !== 'resolved' && m.kind === 'fix').length;
    if (!(await ask({
      title: '{提出|ていしゅつ}しますか？',
      text: `${rest ? `「なおした」を おしていない 赤ペンが ${rest}こ あります。\n` : ''}{先生|せんせい}が 見おわるまで、{直|なお}せなくなります。\n（「{取|と}り{消|け}す」を おせば、また {直|なお}せます）`,
      yes: '{提出|ていしゅつ}する',
      no: 'まだ'
    }))) return;
    if (guest.state === 'on') sendWork();else {
      setForSubmit(true);
      setOpen('connect');
    }
  };
  const takeBack = async () => {
    if (!(await ask({
      title: '{提出|ていしゅつ}を {取|と}り{消|け}しますか？',
      text: 'また {書|か}き{直|なお}せるように なります。{直|なお}したら、もう一度 {提出|ていしゅつ}しましょう。',
      yes: '{取|と}り{消|け}す',
      no: 'そのまま'
    }))) return;
    const d = now.current.draft;
    if (d.status !== 'submitted') return;
    put({
      draft: {
        ...d,
        status: d.returnedAt ? 'rework' : 'draft'
      },
      saved: false
    });
    commit();
    toast('{直|なお}せるように なりました');
  };
  const shown = useDeferredValue(draft),
    shownCaret = useDeferredValue(caret);
  const marks = useMarks(shown);
  const cards = useMemo(() => marks.filter(m => m.status !== 'resolved'), [marks]),
    todo = cards.filter(m => m.kind !== 'good').length;
  const checking = panel === 'check' && rules.state === 'ready';
  const hints = useMemo(() => (checking && shown.content.trim() ? selfCheck({
    klass: shown.class,
    content: shown.content
  }, rules.rules, rules.words) : []).filter(h => !skipped.includes(h.comment + shown.content.slice(h.start, h.end))).map((h, i) => ({
    ...h,
    no: i + 1
  })), [checking, shown.content, shown.class, skipped]);
  const band = rules.state === 'ready' ? rules.rules.bandOf(rules.rules.gradeOf(draft.class)) : '中';
  useEffect(() => {
    if (panel !== 'check' || rules.state === 'ready') return;
    setRules({
      state: 'load'
    });
    loadChecker().then(r => setRules({
      state: 'ready',
      ...r
    }), () => setRules({
      state: 'fail'
    }));
  }, [panel]);
  const deck = useMemo(() => isReturned(shown) && (shown.note || shown.stamp) ? [{
    id: 'note',
    kind: 'note',
    text: shown.note,
    stamp: shown.stamp
  }, ...cards] : cards, [cards, shown.note, shown.stamp, shown.status]);
  const seen = panel === 'check' ? hints : deck,
    card = panel === 'check' || panel === 'marks' ? seen[Math.min(at, seen.length - 1)] : null;
  const lit = card && card.kind !== 'note' ? card : null;
  const fixMark = m => {
    const {
        id
      } = now.current.draft,
      mark = done => {
        const d = now.current.draft,
          pc = parseCorrectionData(d.correction, d.content);
        edit({
          correction: JSON.stringify({
            baseText: pc.baseText,
            items: pc.items.map(x => x.id === m.id ? {
              ...x,
              status: done ? 'resolved' : 'active'
            } : x)
          })
        });
      };
    mark(true);
    toast(todo > 1 ? '「なおした」に しました' : 'ぜんぶ 見ました！ もう一度 {提出|ていしゅつ}しましょう。', 'success', {
      label: 'もどす',
      run: () => revert(id, () => mark(false))
    });
  };
  const goMark = m => {
    setTab('write');
    moveCaret(m.start, m.end, true);
  };
  const twice = useTwice();
  const choose = p => {
    const again = twice();
    if (again && panel === p) return;
    const next = panel === p ? null : p;
    setPanel(next);
    setAt(0);
    setPicOn(null);
    if (next === 'book') {
      setLook('book');
      setTab('book');
    } else {
      if (next && tab === 'book') setTab('write');
      if (['marks', 'check', 'read'].includes(next)) setLook('paper');
    }
  };
  const book = useMemo(() => makeBook(shown), [shown.content, shown.pics, shown.book]);
  const addPics = async files => {
    const id = now.current.draft.id,
      free = PIC_MAX - (now.current.draft.pics || NONE).length;
    let bad = 0,
      late = 0,
      full = false,
      first = null;
    setPicBusy(true);
    for (const f of files.slice(0, free)) {
      let r;
      try {
        r = await shrinkPic(f);
      } catch (e) {
        bad++;
        continue;
      }
      if (!(await PICS.add(r))) {
        full = true;
        break;
      }
      const one = {
        id: uuid(),
        pic: r.id,
        page: 1,
        size: 'm',
        shape: 'rectangle',
        words: '',
        w: r.w,
        h: r.h
      };
      const added = alter(id, d => {
        const pics = d.pics || NONE,
          b = makeBook(d),
          text = b.pages.filter(p => p.kind === 'text'),
          here = now.current.draft.id === id && b.pages[bookAt];
        const page = !pics.some(p => p.page === 1) ? 1 : here && here.kind === 'text' && !here.pics.length ? here.no : (text.find(p => !p.pics.length) || {
          no: text.length + 2
        }).no;
        return pics.length < PIC_MAX ? {
          pics: [...pics, {
            ...one,
            page
          }]
        } : null;
      });
      if (added) first = first || one.id;else late++;
    }
    setPicBusy(false);
    if (first && now.current.draft.id === id) setPicOn(first);
    if (!/firefox/i.test(navigator.userAgent) && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if (full) toast('この{端末|たんまつ}が いっぱいで、{絵|え}を しまえませんでした。いらない {作品|さくひん}を へらしてください。', 'error');else if (late) toast(`さし{絵|え}が ${late}まい {入|はい}りませんでした。もう一度 えらんでください。`, 'error');else if (bad) toast(`${bad}まいは、{開|ひら}けない {絵|え}でした。べつの {絵|え}で ためしてください。`, 'error');else if (files.length > free) toast(`さし{絵|え}は、1つの {作品|さくひん}に ${PIC_MAX}まいまでです`, 'info');
  };
  const setPics = make => {
    const {
        id,
        pics = NONE
      } = now.current.draft,
      next = make(pics),
      gone = pics.find(p => !next.some(x => x.id === p.id)),
      place = pics.indexOf(gone);
    edit({
      pics: next.length ? next : undefined
    });
    if (gone) toast('さし{絵|え}を けしました', 'success', {
      label: 'もどす',
      run: () => revert(id, d => {
        const rest = (d.pics || NONE).filter(p => p.id !== gone.id);
        if (rest.length >= PIC_MAX) toast(`さし{絵|え}は、1つの {作品|さくひん}に ${PIC_MAX}まいまでです`, 'info');else edit({
          pics: [...rest.slice(0, place), gone, ...rest.slice(place)]
        });
      })
    });
  };
  const picPage = picOn ? book.placed[picOn] : 0;
  useEffect(() => {
    if (picPage) setBookAt(picPage - 1);
  }, [picPage]);
  const bookPrint = () => {
    commit();
    print({
      drafts: [now.current.draft],
      settings: paper,
      opt: {
        book: true
      }
    });
  };
  const latest = useRef({});
  latest.current = {
    commit,
    step
  };
  useEffect(() => {
    if (!now.current.saved) latest.current.commit();
    const flush = () => latest.current.commit(),
      away = () => {
        if (document.visibilityState === 'hidden') latest.current.commit();
      };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', away);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', away);
    };
  }, []);
  useEffect(() => {
    if (hidden) commit();
  }, [hidden]);
  useEffect(() => {
    if (linkCode) setOpen('connect');
  }, [linkCode]);
  const onBook = wide ? look === 'book' : tab === 'book',
    making = panel === 'book';
  printTarget.current.student = () => ({
    drafts: [{
      ...now.current.draft,
      paper: paperOf(paper)
    }],
    settings: paper,
    opt: {
      book: onBook
    }
  });
  const keys = e => {
    if (e.nativeEvent.isComposing || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'z' || k === 'y') {
      e.preventDefault();
      if (k === 'y' || e.shiftKey) step('fwd', 'back');else step('back', 'fwd');
    }
  };
  useEffect(() => {
    if (hidden) return undefined;
    const on = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        latest.current.commit();
        toast('ほぞんしました（{書|か}いたものは、いつも じどうで ほぞんされます）');
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [hidden]);
  const count = useMemo(() => countChars(shown.content), [shown.content]);
  const size = useMemo(() => sheetsOf(parseGenkoPaper(shown.title, shown.class, shown.name, shown.content, paper).used, linesPerPageOf(paper.charsPerLine)), [shown.title, shown.class, shown.name, shown.content, paper]);
  const paperPane = useMemo(() => React.createElement(PaperPane, {
    draft: shown,
    settings: paper,
    marks: panel === 'check' ? hints : cards,
    on: lit ? lit.id : null,
    pick: spot,
    look: lit ? lit.start : spot ? spot[0] : null,
    caret: isLocked(shown) ? null : shownCaret,
    label: `原稿用紙。題名「${shown.title}」`,
    onMark: m => {
      const p = panel === 'check' ? 'check' : 'marks';
      setPanel(p);
      setAt(seen.findIndex(x => x.id === m.id));
    },
    onTap: p => {
      if (p === 'title') {
        if (titleBox.current) titleBox.current.focus();else {
          setPanel(null);
          setTab('write');
          setTimeout(() => titleBox.current && titleBox.current.focus(), 50);
        }
        return;
      }
      setTapped(p);
      moveCaret(p, p, wide && panel !== 'read');
    },
    tools: React.createElement(React.Fragment, null, React.createElement(Btn, {
      icon: "bi-printer",
      label: "\u5370\u5237\u3059\u308B",
      onClick: () => print(printTarget.current.student()),
      className: "shadow-md"
    }), wide && React.createElement(Btn, {
      tone: "shelf",
      icon: "bi-book",
      onClick: () => setLook('book'),
      className: "shadow-md"
    }, furi('{本|ほん}で 見る'))),
    className: wide ? 'flex-1 rounded-2xl border border-slate-300' : 'flex-1'
  }), [shown, paper, seen, lit, spot, shownCaret, panel, wide]);
  const bookPane = onBook && React.createElement("section", {
    "aria-label": "\u672C\u306E\u5F62\u3067\u898B\u308B\u3068\u3053\u308D",
    className: `flex-1 min-w-0 min-h-0 flex flex-col bg-emerald-50 ${wide ? 'rounded-2xl border border-slate-300 overflow-hidden' : ''}`
  }, React.createElement(BookStage, {
    kid: true,
    d: shown,
    at: bookAt,
    onAt: i => {
      setBookAt(i);
      setPicOn(null);
    },
    on: picOn,
    onPic: locked ? undefined : p => {
      setPicOn(p.id);
      setPanel('book');
    },
    className: "flex-1"
  }, (roomy || !making) && React.createElement(Btn, {
    icon: "bi-arrows-fullscreen",
    label: "\u5927\u304D\u304F\u8AAD\u3080",
    onClick: () => {
      commit();
      lib.open('mine', draft.id);
    }
  }), roomy && React.createElement(Btn, {
    icon: "bi-printer",
    label: "\u672C\u306E\u5F62\u3067\u5370\u5237\u3059\u308B",
    onClick: bookPrint
  }), wide && !making && React.createElement(Btn, {
    tone: "soft",
    icon: "bi-grid-3x3",
    label: "\u539F\u7A3F\u7528\u7D19\u3067\u898B\u308B",
    onClick: () => setLook('paper')
  })));
  if (hidden) return null;
  const reading = (() => {
    const r = lib.reading;
    if (!r) return null;
    if (r.from === 'mine') {
      const d = draft.id === r.id ? draft : list.find(x => x.id === r.id);
      return d ? {
        ...r,
        d,
        title: d.title
      } : null;
    }
    if (r.from === 'lib') {
      const x = (lib.libs || NONE).find(y => y.id === r.lib),
        d = x && x.books.find(b => b.id === r.id);
      return d ? {
        ...r,
        d,
        title: d.title
      } : null;
    }
    const card = lib.room && lib.room.list.find(c => c.id === r.id),
      d = lib.books[r.id];
    return {
      ...r,
      d,
      title: (d || card || {}).title,
      lost: d === null,
      talk: card && !card.mine ? {
        say: lib.room.say,
        onSay: text => lib.say(r.id, text),
        waiting: lib.waiting.filter(v => v.book === r.id)
      } : {}
    };
  })();
  const [linkTone, linkIcon, linkText, linkShort] = LINK_LOOK[host.state],
    bell = list.some(d => isReturned(d) && !d.deletedAt);
  const linkWord = !slim ? linkText : host.state !== 'off' ? tiny ? null : linkShort : tiny || bell ? linkShort : linkText;
  const more = [{
    icon: 'bi-printer',
    text: '{原稿用紙|げんこうようし}で {印刷|いんさつ}する',
    run: () => print({
      ...printTarget.current.student(),
      opt: {}
    })
  }, {
    icon: 'bi-book',
    text: '{本|ほん}の{形|かたち}で {印刷|いんさつ}する',
    run: bookPrint
  }, {
    icon: 'bi-download',
    text: 'ファイルに する',
    run: () => {
      commit();
      exportWork(now.current.draft);
    }
  }, {
    icon: 'bi-copy',
    text: '文を コピーする',
    off: !draft.content,
    run: async () => toast((await copyText(`${draft.title}\n${draft.content}`)) ? '文を コピーしました' : 'コピーできませんでした')
  }, {
    icon: 'bi-files',
    text: 'コピーして {新|あたら}しく {書|か}く',
    off: !hasWriting(draft),
    run: () => {
      commit();
      copy(now.current.draft);
    }
  }, !locked && {
    icon: 'bi-clock-history',
    text: '{前|まえ}の文に もどす',
    run: () => {
      commit();
      setOpen('history');
    }
  }, {
    icon: 'bi-trash3',
    text: 'ごみ{箱|ばこ}に 入れる',
    tone: 'danger',
    off: !hasWriting(draft),
    run: () => {
      commit();
      trash(now.current.draft);
    }
  }];
  const writing = (wide || tab === 'write') && !making,
    small = !!panel && (!wide || short),
    fold = !wide || flat;
  const tools = {
    marks: () => React.createElement(Panel, {
      beside: flat,
      bare: small && !flat && deck.length > 0,
      label: "{\u5148\u751F|\u305B\u3093\u305B\u3044}\u304B\u3089",
      onClose: () => setPanel(null)
    }, React.createElement("div", {
      className: "space-y-2"
    }, draft.elsewhere && React.createElement(Elsewhere, {
      d: draft,
      onOpen: sending || draft.status === 'submitted' ? null : () => {
        commit();
        setOpen('history');
      }
    }), deck.length > 0 && React.createElement(MarkCard, {
      marks: deck,
      at: at,
      onAt: setAt,
      text: shown.content,
      onDone: fixMark,
      onGo: goMark,
      locked: locked
    }), !todo && (!cards.length || marks.length > cards.length) && React.createElement("p", {
      className: "px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-300 font-bold text-emerald-900 leading-loose"
    }, furi(marks.length ? '赤ペンは ぜんぶ 見ました！' : '赤ペンは ありません')))),
    plan: () => React.createElement(Panel, {
      beside: flat,
      label: "{\u7D44|\u304F}\u307F{\u7ACB|\u305F}\u3066\u30E1\u30E2",
      onClose: () => setPanel(null)
    }, React.createElement(PlanPanel, {
      memo: draft.memo || {
        a: '',
        b: '',
        c: ''
      },
      onChange: memo => edit({
        memo
      }),
      onInsert: insert,
      locked: locked
    })),
    words: () => React.createElement(Panel, {
      beside: flat,
      label: "\u3053\u3068\u3070\u3092 \u3055\u304C\u3059",
      onClose: () => setPanel(null)
    }, React.createElement(WordPanel, {
      onInsert: insert,
      locked: locked
    })),
    check: () => React.createElement(Panel, {
      beside: flat,
      label: "{\u81EA\u5206|\u3058\u3076\u3093}\u3067 \u898B\u306A\u304A\u3059",
      onClose: () => setPanel(null)
    }, React.createElement(CheckPanel, {
      draft: shown,
      checks: draft.checks,
      hints: hints,
      state: rules.state,
      at: at,
      onAt: setAt,
      onGo: goMark,
      band: band,
      locked: locked,
      onSkip: m => setSkipped(x => [...x, m.comment + shown.content.slice(m.start, m.end)]),
      onCheck: (id, on) => edit({
        checks: on ? [...draft.checks, id] : draft.checks.filter(x => x !== id)
      })
    })),
    book: () => React.createElement(Panel, {
      fill: wide,
      half: !wide,
      label: "{\u672C|\u307B\u3093}\u3065\u304F\u308A",
      onClose: () => {
        setPanel(null);
        setPicOn(null);
      }
    }, React.createElement(BookPanel, {
      draft: draft,
      book: book,
      on: picOn,
      onPick: setPicOn,
      onFiles: addPics,
      onPics: setPics,
      onBook: b => edit({
        book: normalizeBook(b) || undefined
      }),
      busy: picBusy,
      lasting: lasting,
      locked: locked
    })),
    read: () => React.createElement(Panel, {
      beside: flat,
      label: "{\u8AAD|\u3088}\u307F\u304B\u3048\u3059",
      onClose: () => setPanel(null)
    }, React.createElement(ReadPanel, {
      content: shown.content,
      tapped: tapped,
      rate: settings.voiceRate,
      onRate: voiceRate => setSettings({
        ...settings,
        voiceRate
      }),
      onSpot: setSpot
    }))
  };
  const tool = panel && React.createElement(React.Fragment, {
    key: panel
  }, tools[panel]());
  return React.createElement("div", {
    className: "flex-1 min-h-0 flex flex-col"
  }, React.createElement("header", {
    className: "shrink-0 flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 h-14 bg-white border-b-[3px] border-orange-700 kb-hide"
  }, React.createElement("h1", {
    className: "flex items-center gap-2 min-w-0 font-bold text-orange-800 mr-auto"
  }, React.createElement("span", {
    className: `shrink-0 w-9 h-9 rounded-xl bg-orange-700 text-white text-xl flex items-center justify-center ${slim && bell ? 'hidden' : ''}`
  }, React.createElement("i", {
    className: "bi bi-book-half",
    "aria-hidden": "true"
  })), React.createElement("span", {
    className: "truncate text-lg max-sm:sr-only"
  }, "\u30AA\u30F3\u30E9\u30A4\u30F3\u51FA\u7248\u793E"), TRIAL && React.createElement("span", {
    className: "shrink-0 px-2 py-0.5 rounded-full bg-orange-100 text-orange-900 text-xs max-lg:hidden"
  }, "\u305F\u3081\u3057\u7248")), React.createElement(Btn, {
    tone: "shelf",
    icon: "bi-collection-fill",
    onClick: () => openLibrary(null),
    className: `whitespace-nowrap ${tiny ? 'text-sm !px-2' : ''}`
  }, furi('{本|ほん}だな')), React.createElement(Btn, {
    tone: linkTone === 'on' ? 'plain' : linkTone,
    icon: linkIcon,
    label: plainText(linkText),
    onClick: () => setOpen('connect'),
    className: `whitespace-nowrap ${tiny ? 'text-sm !px-2' : ''} ${linkTone === 'on' ? '!bg-emerald-50 !border-emerald-600 !text-emerald-900' : ''}`
  }, linkWord && furi(linkWord)), bell && React.createElement(Btn, {
    tone: "ghost",
    label: news.length ? `先生から返ってきた作品が ${news.length}こ あります` : '先生から返ってきた作品',
    icon: "bi-bell-fill",
    onClick: () => news.length === 1 ? openWork(news[0]) : setOpen('works'),
    className: "relative text-xl !text-amber-700 !px-0"
  }, news.length ? React.createElement("b", {
    className: "absolute top-0 right-0 min-w-[20px] h-5 px-1 rounded-full bg-rose-700 text-white text-xs flex items-center justify-center"
  }, news.length) : null), roomy ? React.createElement(React.Fragment, null, React.createElement(Btn, {
    tone: "ghost",
    icon: "bi-gear",
    onClick: () => setOpen('settings')
  }, furi('{設定|せってい}')), React.createElement(Btn, {
    tone: "plain",
    icon: "bi-person-gear",
    onClick: goTeacher
  }, furi('{先生用|せんせいよう}'))) : React.createElement(Menu, {
    label: "\u30E1\u30CB\u30E5\u30FC",
    icon: "bi-list",
    tone: "ghost",
    className: "text-2xl !px-0",
    items: [{
      icon: 'bi-gear',
      text: '{設定|せってい}',
      run: () => setOpen('settings')
    }, {
      icon: 'bi-person-gear',
      text: '{先生用|せんせいよう}の {画面|がめん}',
      run: goTeacher
    }]
  })), s.full && React.createElement(FullBar, {
    text: "\u3053\u306E{\u7AEF\u672B|\u305F\u3093\u307E\u3064}\u306B \u3057\u307E\u3048\u3066\u3044\u307E\u305B\u3093\u3002\u3068\u3058\u308B\u3068 {\u6D88|\u304D}\u3048\u307E\u3059\u3002\u30D5\u30A1\u30A4\u30EB\u306B \u3057\u3066\u304A\u304D\u307E\u3057\u3087\u3046\u3002"
  }, React.createElement(Btn, {
    tone: "main",
    icon: "bi-download",
    onClick: () => {
      commit();
      exportWork(now.current.draft);
    }
  }, "\u30D5\u30A1\u30A4\u30EB\u306B \u3059\u308B"), React.createElement(Btn, {
    icon: "bi-folder2-open",
    onClick: () => {
      commit();
      setOpen('works');
    },
    className: "max-sm:!hidden"
  }, furi('{作品|さくひん}を へらす'))), klass.theme && React.createElement("p", {
    className: "shrink-0 px-3 sm:px-4 py-1.5 bg-amber-100 border-b border-amber-300 text-amber-950 font-bold leading-relaxed whitespace-pre-line max-h-24 overflow-auto kb-hide"
  }, React.createElement("i", {
    className: "bi bi-megaphone-fill mr-2",
    "aria-hidden": "true"
  }), klass.theme), !wide && React.createElement(Tabs, {
    label: "\u66F8\u304F\u3068\u3053\u308D\u30FB\u539F\u7A3F\u7528\u7D19\u30FB\u672C",
    value: tab,
    onChange: v => {
      setTab(v);
      if (making) setPanel(null);
    },
    items: [['write', React.createElement(React.Fragment, null, React.createElement("i", {
      className: "bi bi-pencil",
      "aria-hidden": "true"
    }), React.createElement("span", null, furi('{書|か}く')))], ['paper', React.createElement(React.Fragment, null, React.createElement("i", {
      className: "bi bi-grid-3x3",
      "aria-hidden": "true"
    }), React.createElement("span", null, furi('{原稿用紙|げんこうようし}')))], ['book', React.createElement(React.Fragment, null, React.createElement("i", {
      className: "bi bi-book",
      "aria-hidden": "true"
    }), React.createElement("span", null, furi('{本|ほん}')))]],
    className: "shrink-0 m-1.5 mb-1 whitespace-nowrap [&>button]:!px-1 kb-hide"
  }), React.createElement("main", {
    className: `flex-1 min-h-0 flex ${flat ? 'gap-2 p-1.5' : wide ? 'gap-3 p-3' : ''}`
  }, React.createElement("section", {
    "aria-label": "\u4F5C\u6587\u3092\u66F8\u304F\u3068\u3053\u308D",
    className: `flex flex-col min-h-0 min-w-0 bg-white ${wide ? `${flat ? 'w-1/2' : 'w-[44%] min-w-[350px]'} max-w-[600px] rounded-2xl border border-slate-300 ${flat ? 'overflow-y-auto' : 'overflow-hidden'}` : 'flex-1'}`
  }, draft.status !== 'draft' && !small && React.createElement("p", {
    className: `shrink-0 flex items-center gap-2 px-3 py-1.5 text-sm font-bold leading-loose kb-hide ${draft.status === 'submitted' ? 'bg-orange-50 text-orange-900' : draft.status === 'completed' ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-950'}`
  }, React.createElement(StatusChip, {
    draft: draft
  }), React.createElement("span", {
    className: "min-w-0"
  }, furi(draft.status === 'submitted' ? '{先生|せんせい}が 見るのを まっています' : draft.status === 'completed' ? 'よく がんばりました！' : doneApart(draft) ? 'この{作品|さくひん}は、まだ {出|だ}していません' : '赤ペンを 見て、{直|なお}そう'))), writing && !small && React.createElement("div", {
    className: "shrink-0 px-3 pt-2 flex flex-wrap gap-2 kb-hide"
  }, React.createElement("div", {
    className: `flex-[1_1_200px] min-w-0 flex gap-2 ${flat && who ? 'hidden' : ''}`
  }, React.createElement("input", {
    ref: titleBox,
    type: "text",
    readOnly: locked,
    maxLength: 200,
    value: draft.title,
    onChange: e => edit({
      title: e.target.value
    }),
    "aria-label": "\u984C\u540D",
    placeholder: "\u3060\u3044\u3081\u3044",
    autoComplete: "off",
    className: "field font-bold text-lg flex-1 min-w-0"
  }), fold && !who && React.createElement(Btn, {
    icon: "bi-person-fill",
    onClick: () => setWho(true),
    className: `max-w-[42%] text-sm ${draft.name ? '' : '!border-rose-400 !text-rose-800'}`
  }, React.createElement("span", {
    className: "block truncate"
  }, draft.name || furi('{名前|なまえ}')))), (!fold || who) && React.createElement("div", {
    className: "flex-[1_1_230px] flex gap-2"
  }, React.createElement("input", {
    type: "text",
    readOnly: locked,
    maxLength: 60,
    value: draft.class,
    onChange: e => edit({
      class: e.target.value
    }),
    "aria-label": "\u5B66\u5E74\u30FB\u7D44",
    placeholder: "3\u5E741\u7D44",
    autoComplete: "off",
    className: "field !w-[40%]"
  }), React.createElement("input", {
    ref: nameBox,
    type: "text",
    readOnly: locked,
    maxLength: 60,
    value: draft.name,
    onChange: e => edit({
      name: e.target.value
    }),
    "aria-label": "\u540D\u524D",
    placeholder: "\u306A\u307E\u3048",
    autoComplete: "off",
    className: "field flex-1 min-w-0"
  }), fold && React.createElement(Btn, {
    onClick: () => setWho(false)
  }, "OK"))), React.createElement("div", {
    role: "group",
    "aria-label": "\u66F8\u304F\u3068\u304D\u306E\u9053\u5177",
    className: `shrink-0 flex gap-[3px] px-2 py-1.5 border-b border-slate-200 ${small || flat ? 'kb-hide' : ''} ${!roomy && (making || s.full && short) ? 'hidden' : ''}`
  }, (marks.length > 0 || draft.note || draft.stamp || draft.elsewhere) && React.createElement(Tool, {
    icon: "bi-chat-left-text-fill",
    text: "{\u5148\u751F|\u305B\u3093\u305B\u3044}\u304B\u3089",
    badge: draft.status === 'completed' ? 0 : todo,
    on: panel === 'marks',
    onClick: () => choose('marks')
  }), React.createElement(Tool, {
    icon: "bi-list-ol",
    text: "{\u7D44|\u304F}\u307F{\u7ACB|\u305F}\u3066",
    on: panel === 'plan',
    onClick: () => choose('plan')
  }), React.createElement(Tool, {
    icon: "bi-chat-quote",
    text: "\u3053\u3068\u3070",
    on: panel === 'words',
    onClick: () => choose('words')
  }), React.createElement(Tool, {
    icon: "bi-search-heart",
    text: "\u898B\u306A\u304A\u3059",
    on: panel === 'check',
    onClick: () => choose('check')
  }), React.createElement(Tool, {
    icon: "bi-volume-up",
    text: "{\u8AAD|\u3088}\u3080",
    on: panel === 'read',
    onClick: () => choose('read')
  }), React.createElement(Tool, {
    icon: "bi-palette",
    text: "{\u672C|\u307B\u3093}\u3065\u304F\u308A",
    on: panel === 'book',
    onClick: () => choose('book')
  })), (making ? wide : !flat) && tool, React.createElement("div", {
    className: `write-area flex-1 shrink-0 min-h-0 flex ${flat ? 'basis-[82px] p-1.5 pb-0' : 'basis-[96px] p-3 pb-0'} ${writing ? '' : 'hidden'}`
  }, React.createElement("textarea", {
    ref: area,
    readOnly: locked,
    value: draft.content,
    "aria-label": "\u4F5C\u6587\u306E\u672C\u6587",
    placeholder: wide ? 'ここに 書きましょう。右の 原稿用紙に、たて書きで 出ます。' : 'ここに 書きましょう。「原稿用紙」を おすと、たて書きで 見られます。',
    onChange: e => {
      sel.current = [e.target.selectionStart, e.target.selectionEnd];
      setCaret(e.target.selectionStart);
      write(e.target.value);
    },
    onSelect: e => {
      sel.current = [e.target.selectionStart, e.target.selectionEnd];
      setCaret(e.target.selectionStart);
    },
    onKeyDown: keys,
    className: `lined-textarea flex-1 min-w-0 size-${settings.textSize}`
  })), !wide && !writing && (tab === 'book' ? bookPane : paperPane), making && !wide && tool, goal > 0 && !making && React.createElement("div", {
    className: "shrink-0 mx-3 mt-2 h-2 rounded-full bg-slate-200 overflow-hidden",
    "aria-hidden": "true"
  }, React.createElement("div", {
    className: `h-full ${count >= goal ? 'bg-emerald-600' : 'bg-orange-600'}`,
    style: {
      width: `${Math.min(100, count / goal * 100)}%`
    }
  })), React.createElement("div", {
    className: `shrink-0 flex items-center gap-1 pl-3 pr-2 min-h-[48px] ${making ? 'hidden' : ''}`
  }, React.createElement("p", {
    className: "flex-1 min-w-0 text-sm text-slate-700 leading-snug"
  }, React.createElement("b", {
    className: "text-lg text-slate-900"
  }, count), "\u5B57", goal > 0 ? React.createElement("b", {
    className: count >= goal ? 'ml-2 text-emerald-800' : 'ml-2 text-orange-900'
  }, count >= goal ? `めあての ${goal}字を こえました！` : `めあてまで あと ${goal - count}字`) : React.createElement("span", {
    className: "ml-2"
  }, size.sheets > 0 && `${size.sheets}まいと `, size.rows, "\u884C")), !small && React.createElement("span", {
    className: `text-xs whitespace-nowrap ${s.full ? 'font-bold text-rose-800' : 'text-slate-600'}`,
    role: "status"
  }, s.full ? 'ほぞんできていません' : s.saved ? React.createElement(React.Fragment, null, React.createElement("i", {
    className: "bi bi-check-lg",
    "aria-hidden": "true"
  }), " \u307B\u305E\u3093\u305A\u307F") : 'ほぞんしています'), React.createElement(Btn, {
    tone: "ghost",
    icon: "bi-arrow-counterclockwise",
    label: "\u3082\u3069\u3059",
    disabled: locked || !past.current.back.length,
    onClick: () => step('back', 'fwd'),
    className: "!px-0 text-lg"
  }), React.createElement(Btn, {
    tone: "ghost",
    icon: "bi-arrow-clockwise",
    label: "\u3084\u308A\u76F4\u3059",
    disabled: locked || !past.current.fwd.length,
    onClick: () => step('fwd', 'back'),
    className: "!px-0 text-lg"
  })), React.createElement("div", {
    className: `shrink-0 flex gap-2 p-2 border-t border-slate-200 bg-slate-50 kb-hide ${making && !roomy ? 'hidden' : ''}`
  }, React.createElement(Btn, {
    icon: "bi-folder2-open",
    onClick: () => {
      commit();
      setOpen('works');
    }
  }, furi('{作品|さくひん}')), React.createElement(Menu, {
    label: "\u307B\u304B\u306E\u64CD\u4F5C",
    items: more
  }), draft.status === 'completed' ? React.createElement(Btn, {
    tone: "good",
    icon: "bi-files",
    onClick: () => copy(draft),
    className: "flex-1"
  }, furi('コピーして {新|あたら}しく {書|か}く')) : draft.status === 'submitted' ? React.createElement(Btn, {
    tone: "soft",
    icon: "bi-arrow-return-left",
    onClick: takeBack,
    className: "flex-1"
  }, furi('{提出|ていしゅつ}を {取|と}り{消|け}す')) : React.createElement(Btn, {
    tone: "main",
    icon: "bi-send",
    onClick: submit,
    disabled: sending,
    className: "flex-1 text-lg"
  }, sending ? sendLeft ? furi(`{絵|え}を おくっています（あと ${sendLeft}まい）`) : 'おくっています…' : furi(draft.returnedAt ? 'もう一度 {提出|ていしゅつ}する' : '{提出|ていしゅつ}する')))), flat && tool && !making ? tool : wide && (onBook ? bookPane : paperPane)), React.createElement(ConnectModal, {
    isOpen: open === 'connect',
    onClose: () => {
      setOpen(null);
      setForSubmit(false);
      onLinkUsed();
    },
    host: host,
    guest: guest,
    firstCode: linkCode,
    forSubmit: forSubmit,
    onExport: () => {
      commit();
      exportWork({
        ...now.current.draft,
        status: 'submitted',
        clientId
      });
    }
  }), React.createElement(WorksModal, {
    isOpen: open === 'works',
    onClose: () => setOpen(null),
    list: list,
    currentId: draft.id,
    isNew: isNew,
    onOpen: openWork,
    onRead: d => {
      setOpen(null);
      lib.open('mine', d.id);
    },
    onNew: startNew,
    onCopy: copy,
    onExport: exportWork,
    onTrash: trash,
    onRestore: d => setList(d.id, {
      deletedAt: undefined
    }),
    onEmpty: emptyTrash,
    onFiles: takeFiles
  }), React.createElement(HistoryModal, {
    isOpen: open === 'history',
    onClose: () => setOpen(null),
    locked: locked,
    items: open === 'history' ? oldOnes(draft, locked) : NONE,
    onPick: x => {
      setOpen(null);
      revert(draft.id, d => pickOld(d, x), x.seen);
    }
  }), React.createElement(StudentSettings, {
    isOpen: open === 'settings',
    onClose: () => setOpen(null),
    settings: settings,
    onChange: v => setSettings({
      ...settings,
      ...v
    }),
    byTeacher: !!klass.paper,
    install: install
  }), React.createElement(InstallHelp, {
    install: install
  }), open === 'library' && React.createElement(LibraryWindow, {
    key: libFirst || 'any',
    lib: lib,
    first: libFirst,
    linked: host.state === 'on' || host.state === 'again',
    onConnect: () => setOpen('connect'),
    onClose: () => setOpen(null),
    onFiles: takeFiles
  }), reading && React.createElement(BookReader, {
    key: `${reading.from}${reading.id}`,
    kid: true,
    d: reading.d,
    title: reading.title,
    lost: reading.lost,
    onClose: lib.close,
    voices: reading.d ? reading.d.voices : undefined,
    ...reading.talk
  }));
};
const ShelfNote = ({
  icon,
  text,
  kid,
  children
}) => React.createElement("div", {
  className: "m-auto max-w-md p-6 text-center"
}, React.createElement("i", {
  className: `bi ${icon} text-5xl text-emerald-700`,
  "aria-hidden": "true"
}), React.createElement("p", {
  className: "mt-3 text-lg font-bold text-slate-800 leading-loose"
}, (kid ? furi : plainText)(text)), children && React.createElement("div", {
  className: "mt-4 flex flex-wrap justify-center gap-2"
}, children));
const SHELF_SORTS = [['few', '{感想|かんそう}が {少|すく}ない'], ['new', 'あたらしい'], ['name', '{名前|なまえ}']];
const useOrder = (cards, sort, turn) => {
  const ids = cards.map(c => c.id).join();
  const order = useMemo(() => {
    const at = new Map(cards.map((c, i) => [c.id, i]));
    const by = {
      few: (a, b) => a.voices - b.voices || at.get(a.id) - at.get(b.id),
      new: (a, b) => at.get(b.id) - at.get(a.id),
      name: (a, b) => a.name.localeCompare(b.name, 'ja', {
        numeric: true
      }) || at.get(a.id) - at.get(b.id)
    }[sort];
    return [...cards].sort(by).map(c => c.id);
  }, [ids, sort, turn]);
  const map = new Map(cards.map(c => [c.id, c]));
  return order.map(id => map.get(id)).filter(Boolean);
};
const BookGrid = ({
  cards,
  sort = 'new',
  turn,
  seen,
  kid,
  onOpen,
  tools
}) => React.createElement("ul", {
  className: "shelf-grid"
}, useOrder(cards, sort, turn).map(c => React.createElement(BookCard, {
  key: c.id,
  card: c,
  onOpen: () => onOpen(c),
  marks: React.createElement(React.Fragment, null, c.mine && React.createElement("span", {
    className: "px-2 py-0.5 rounded-full bg-orange-700 text-white"
  }, kid ? furi('{自分|じぶん}の本') : '自分の本'), seen && seen.has(c.id) && React.createElement("span", {
    className: "px-2 py-0.5 rounded-full bg-emerald-700 text-white"
  }, React.createElement("i", {
    className: "bi bi-check-lg",
    "aria-hidden": "true"
  }), " ", furi('{読|よ}んだ')))
}, tools && tools(c))));
const useLibrary = ({
  send,
  toast,
  who,
  looking,
  onLook
}) => {
  const [room, setRoom] = useState(null),
    [books, setBooks] = useState({}),
    [reading, setReading] = useState(null),
    [waiting, setWaiting] = useState(NONE);
  const [libs, setLibs] = useState(null),
    [turn, setTurn] = useState(0);
  const [seen, setSeen] = useState(() => {
    const l = safeParse(tabGet(SEEN_KEY), []);
    return new Set(Array.isArray(l) ? l : []);
  });
  const answers = useRef(new Map()),
    last = useRef(null),
    now = useRef(null);
  now.current = {
    room,
    reading,
    looking
  };
  const readLibs = async () => {
    try {
      setLibs((await (await PICS.box).all('libs')).sort((a, b) => b.at - a.at));
    } catch (e) {
      setLibs(NONE);
    }
  };
  const addLib = async pack => {
    const list = pack.books.map(tidyBook).filter(Boolean);
    if (!list.length) return 'none';
    try {
      await (await PICS.box).put('libs', {
        id: str(pack.head.id, 60) || uuid(),
        title: str(pack.head.title, 60) || '学級文庫',
        at: Date.now(),
        books: list
      });
    } catch (e) {
      return 'full';
    }
    await readLibs();
    return 'ok';
  };
  const dropLib = async lib => {
    await (await PICS.box).drop('libs', [lib.id]);
    await readLibs();
  };
  const open = (from, id, lib) => {
    setReading({
      from,
      id,
      lib
    });
    if (from !== 'class') return;
    send({
      type: 'read',
      id
    });
    setSeen(s => {
      const n = new Set(s).add(id);
      tabSet(SEEN_KEY, JSON.stringify(Array.from(n)));
      return n;
    });
  };
  const close = () => {
    setReading(null);
    setTurn(n => n + 1);
    if (reading && reading.from === 'class') send({
      type: 'read',
      id: ''
    });
  };
  const resume = () => {
    const r = now.current.reading;
    if (r && r.from === 'class') send({
      type: 'read',
      id: r.id
    });
    for (const x of answers.current.values()) send(x.m);
  };
  const forget = () => {
    for (const x of Array.from(answers.current.values())) x.finish('');
    setRoom(null);
    setBooks({});
    setWaiting(NONE);
    if (now.current.reading && now.current.reading.from === 'class') setReading(null);
  };
  const receive = m => {
    if (m.type === 'books') {
      const list = (Array.isArray(m.list) ? m.list : []).slice(0, 500).map(tidyCard).filter(Boolean),
        rule = normalizeLibraryRule(m),
        was = now.current.room;
      setRoom({
        open: m.open === true,
        say: rule.say,
        list
      });
      if (m.open === true) {
        if ((!was || !was.open) && !now.current.looking) toast('みんなの {本|ほん}だなが ひらきました', 'info', {
          label: '見る',
          run: onLook
        });
        return true;
      }
      const r = now.current.reading;
      setBooks({});
      if (r && r.from === 'class') {
        setReading(null);
        toast('{先生|せんせい}が {本|ほん}だなを しめました', 'info');
      }
      return true;
    }
    if (m.type === 'book') {
      const b = tidyBook(m.book);
      setBooks(x => ({
        ...x,
        [str(m.id, 60)]: b
      }));
      return true;
    }
    if (m.type === 'voices') {
      const id = str(m.id, 60),
        list = Array.isArray(m.voices) ? normalizeVoices(m.voices).map(v => ({
          ...v,
          ok: true
        })) : null,
        n = list ? list.length : Math.max(0, Math.round(Number(m.n)) || 0);
      setRoom(r => r && {
        ...r,
        list: r.list.map(c => c.id === id ? {
          ...c,
          voices: n
        } : c)
      });
      if (list) {
        setBooks(x => x[id] ? {
          ...x,
          [id]: {
            ...x[id],
            voices: list
          }
        } : x);
        const ids = new Set(list.map(v => v.id));
        setWaiting(w => w.filter(v => !ids.has(v.id)));
      }
      return true;
    }
    if (m.type === 'said') {
      const x = answers.current.get(m.id);
      if (x) x.finish(m.how);else if (m.how !== 'wait') setWaiting(w => w.filter(v => v.id !== m.id));
      return true;
    }
    return false;
  };
  const say = (book, text) => new Promise(done => {
    const old = last.current,
      m = old && old.book === book && old.text === text ? old : {
        type: 'say',
        id: uuid(),
        book,
        text,
        name: who()
      };
    last.current = m;
    const finish = how => {
      clearTimeout(again);
      clearTimeout(end);
      answers.current.delete(m.id);
      if (how) last.current = null;
      if (how === 'wait') setWaiting(w => [...w.filter(v => v.id !== m.id), {
        book,
        id: m.id,
        text,
        at: Date.now()
      }]);
      toast(how === 'wait' ? '{感想|かんそう}を {先生|せんせい}に おくりました' : how === 'shown' ? '{感想|かんそう}を みんなに 出しました' : how ? '{感想|かんそう}を おくれませんでした' : '{先生|せんせい}から {返事|へんじ}が ありません。もう一度 おしてください。', how === 'wait' || how === 'shown' ? 'success' : 'error');
      done(how === 'wait' || how === 'shown');
    };
    const again = setTimeout(() => send(m), 5000),
      end = setTimeout(() => finish(''), 20000);
    answers.current.set(m.id, {
      m,
      finish
    });
    send(m);
  });
  return {
    room,
    books,
    reading,
    waiting,
    libs,
    seen,
    turn,
    open,
    close,
    resume,
    forget,
    receive,
    say,
    addLib,
    dropLib,
    readLibs
  };
};
const LibraryWindow = ({
  lib,
  linked,
  onConnect,
  onClose,
  onFiles,
  first
}) => {
  const {
      room,
      libs,
      seen,
      turn
    } = lib,
    all = libs || NONE,
    [tab0, setTab] = useState(first),
    tab = tab0 || (linked || !all.length ? 'class' : 'libs'),
    [sort, setSort] = useState('few'),
    [pick, setPick] = useState(null),
    file = useRef(null);
  const root = useLayer(() => pick && all.length > 1 && tab === 'libs' ? setPick(null) : onClose());
  useEffect(() => {
    lib.readLibs();
  }, []);
  const now = all.length === 1 ? all[0] : all.find(x => x.id === pick);
  const drop = async x => {
    if (await ask({
      title: 'この {文庫|ぶんこ}を けしますか？',
      text: `「${x.title}」を、この{端末|たんまつ}から けします。ファイルが あれば、また {入|い}れられます。`,
      yes: 'けす',
      no: 'やめる',
      tone: 'red'
    })) {
      setPick(null);
      lib.dropLib(x);
    }
  };
  return React.createElement("div", {
    ref: root,
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "\u307F\u3093\u306A\u306E\u672C\u3060\u306A",
    tabIndex: -1,
    className: "shelf-room fixed inset-0 z-[80] bg-emerald-50 flex flex-col no-print outline-none"
  }, React.createElement("div", {
    className: "shrink-0 flex items-center gap-2 px-2 sm:px-3 h-14 bg-white border-b-[3px] border-emerald-700"
  }, React.createElement("h2", {
    className: "flex-1 min-w-0 flex items-center gap-2 font-bold text-lg text-emerald-900"
  }, React.createElement("span", {
    className: "shrink-0 w-9 h-9 rounded-xl bg-emerald-700 text-white text-xl flex items-center justify-center"
  }, React.createElement("i", {
    className: "bi bi-collection-fill",
    "aria-hidden": "true"
  })), React.createElement("span", {
    className: "truncate"
  }, furi('みんなの{本|ほん}だな'))), React.createElement(Btn, {
    icon: "bi-x-lg",
    onClick: onClose
  }, "\u3068\u3058\u308B")), React.createElement("div", {
    className: "shrink-0 px-2 sm:px-3 pt-2 flex flex-wrap items-center gap-2"
  }, React.createElement(Tabs, {
    label: "\u672C\u3060\u306A\u306E\u7A2E\u985E",
    tone: "green",
    value: tab,
    onChange: setTab,
    items: [['class', React.createElement(React.Fragment, null, React.createElement("i", {
      className: "bi bi-people-fill",
      "aria-hidden": "true"
    }), React.createElement("span", null, "\u3044\u307E\u306E \u30AF\u30E9\u30B9"))], ['libs', React.createElement(React.Fragment, null, React.createElement("i", {
      className: "bi bi-archive-fill",
      "aria-hidden": "true"
    }), React.createElement("span", null, furi('{学級文庫|がっきゅうぶんこ}')))]],
    className: "flex-[1_1_18rem] max-w-md"
  }), tab === 'class' && room && room.open && room.list.length > 1 && React.createElement("label", {
    className: "flex items-center gap-2 text-sm font-bold text-slate-800"
  }, React.createElement("span", null, furi('ならべ{方|かた}')), React.createElement("select", {
    value: sort,
    onChange: e => setSort(e.target.value),
    className: "field !w-auto"
  }, SHELF_SORTS.map(([v, t]) => React.createElement("option", {
    key: v,
    value: v
  }, plainText(t)))))), React.createElement("div", {
    className: "flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 flex flex-col"
  }, tab === 'class' ? !linked ? React.createElement(ShelfNote, {
    kid: true,
    icon: "bi-link-45deg",
    text: "{\u5148\u751F|\u305B\u3093\u305B\u3044}\u3068 \u3064\u306A\u3050\u3068\u3001\u30AF\u30E9\u30B9\u306E {\u672C|\u307B\u3093}\u3060\u306A\u304C \u898B\u3089\u308C\u307E\u3059\u3002"
  }, React.createElement(Btn, {
    tone: "main",
    icon: "bi-link-45deg",
    onClick: onConnect
  }, furi('{先生|せんせい}と つなぐ'))) : !room || !room.open ? React.createElement(ShelfNote, {
    kid: true,
    icon: "bi-door-closed",
    text: "\u3044\u307E\u306F\u3001{\u672C|\u307B\u3093}\u3060\u306A\u304C \u3057\u307E\u3063\u3066\u3044\u307E\u3059\u3002{\u5148\u751F|\u305B\u3093\u305B\u3044}\u304C \u3072\u3089\u304F\u3068\u3001\u3053\u3053\u306B \u53CB\u3060\u3061\u306E{\u672C|\u307B\u3093}\u304C \u306A\u3089\u3073\u307E\u3059\u3002"
  }) : !room.list.length ? React.createElement(ShelfNote, {
    kid: true,
    icon: "bi-book",
    text: "\u307E\u3060 {\u672C|\u307B\u3093}\u304C \u3042\u308A\u307E\u305B\u3093\u3002"
  }) : React.createElement(BookGrid, {
    kid: true,
    cards: room.list,
    sort: sort,
    turn: turn,
    seen: seen,
    onOpen: c => lib.open('class', c.id)
  }) : !all.length ? React.createElement(ShelfNote, {
    kid: true,
    icon: "bi-archive",
    text: "{\u5148\u751F|\u305B\u3093\u305B\u3044}\u304B\u3089 \u3082\u3089\u3063\u305F{\u5B66\u7D1A\u6587\u5EAB|\u304C\u3063\u304D\u3085\u3046\u3076\u3093\u3053}\u306E \u30D5\u30A1\u30A4\u30EB\u3092 {\u5165|\u3044}\u308C\u308B\u3068\u3001\u30CD\u30C3\u30C8\u304C \u306A\u304F\u3066\u3082 {\u8AAD|\u3088}\u3081\u307E\u3059\u3002"
  }, React.createElement(Btn, {
    tone: "good",
    icon: "bi-file-earmark-arrow-up",
    onClick: () => file.current.click()
  }, furi('ファイルを {入|い}れる'))) : now ? React.createElement(React.Fragment, null, React.createElement("div", {
    className: "flex flex-wrap items-center gap-2 mb-4"
  }, all.length > 1 && React.createElement(Btn, {
    icon: "bi-chevron-left",
    onClick: () => setPick(null)
  }, "\u3082\u3069\u308B"), React.createElement("h3", {
    className: "flex-1 min-w-[8rem] font-bold text-lg text-slate-900"
  }, now.title, React.createElement("span", {
    className: "ml-2 text-sm font-normal"
  }, now.books.length, "\u3055\u3064")), React.createElement(Menu, {
    label: "\u3053\u306E\u6587\u5EAB\u306E \u307B\u304B\u306E\u64CD\u4F5C",
    items: [{
      icon: 'bi-file-earmark-arrow-up',
      text: 'べつの ファイルを {入|い}れる',
      run: () => file.current.click()
    }, {
      icon: 'bi-trash3',
      text: 'この{文庫|ぶんこ}を けす',
      tone: 'danger',
      run: () => drop(now)
    }]
  })), React.createElement(BookGrid, {
    kid: true,
    cards: now.books.map(b => ({
      ...b,
      voices: b.voices.length
    })),
    onOpen: c => lib.open('lib', c.id, now.id)
  })) : React.createElement("ul", {
    className: "space-y-2 w-full max-w-xl mx-auto"
  }, all.map(x => React.createElement("li", {
    key: x.id
  }, React.createElement("button", {
    type: "button",
    onClick: () => setPick(x.id),
    className: "w-full min-h-[56px] flex items-center gap-3 px-4 py-2 rounded-xl border border-emerald-600 bg-white text-left hover:bg-emerald-100"
  }, React.createElement("i", {
    className: "bi bi-archive-fill text-2xl text-emerald-700",
    "aria-hidden": "true"
  }), React.createElement("span", {
    className: "flex-1 min-w-0"
  }, React.createElement("b", {
    className: "block truncate text-lg text-slate-900"
  }, x.title), React.createElement("span", {
    className: "text-sm text-slate-700"
  }, x.books.length, "\u3055\u3064")), React.createElement("i", {
    className: "bi bi-chevron-right",
    "aria-hidden": "true"
  })))), React.createElement("li", null, React.createElement(Btn, {
    icon: "bi-file-earmark-arrow-up",
    onClick: () => file.current.click(),
    className: "w-full"
  }, furi('ファイルを {入|い}れる'))))), React.createElement("input", {
    ref: file,
    type: "file",
    accept: ".json,application/json",
    multiple: true,
    hidden: true,
    onChange: e => {
      const list = Array.from(e.target.files);
      e.target.value = '';
      if (list.length) onFiles(list);
    }
  }));
};
const SAY_NAMES = {
  check: '先生がたしかめてから出す',
  now: 'すぐに出す',
  off: '受けつけない'
};
const ShelfDesk = ({
  works,
  ready,
  hold,
  again,
  waiting,
  isOn,
  rule,
  count,
  onSwitch,
  onRule,
  onPut,
  onTake,
  onRead,
  onShow,
  onDrop,
  onPack,
  onPrint,
  onClose
}) => {
  const root = useLayer(onClose),
    [names, setNames] = useState(rule.names),
    [talk, setTalk] = useState(true),
    [set, setSet] = useState(false);
  const Head = ({
    children
  }) => React.createElement("h3", {
    className: "font-bold text-slate-900 text-lg"
  }, children);
  return React.createElement("div", {
    ref: root,
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "\u307F\u3093\u306A\u306E\u672C\u3060\u306A",
    tabIndex: -1,
    className: "shelf-room fixed inset-0 z-[80] bg-emerald-50 flex flex-col no-print outline-none"
  }, React.createElement("div", {
    className: "shrink-0 flex items-center gap-2 px-2 sm:px-3 h-14 bg-white border-b-[3px] border-emerald-700"
  }, React.createElement("h2", {
    className: "flex-1 min-w-0 flex items-center gap-2 font-bold text-lg text-emerald-900"
  }, React.createElement("span", {
    className: "shrink-0 w-9 h-9 rounded-xl bg-emerald-700 text-white text-xl flex items-center justify-center"
  }, React.createElement("i", {
    className: "bi bi-collection-fill",
    "aria-hidden": "true"
  })), React.createElement("span", {
    className: "truncate"
  }, React.createElement("span", {
    className: "max-[399px]:hidden"
  }, "\u307F\u3093\u306A\u306E"), "\u672C\u3060\u306A")), React.createElement(Btn, {
    icon: "bi-sliders",
    "aria-expanded": set,
    onClick: () => setSet(v => !v)
  }, "\u304D\u307E\u308A"), React.createElement(Btn, {
    icon: "bi-x-lg",
    label: "\u672C\u3060\u306A\u306E\u753B\u9762\u3092\u9589\u3058\u308B",
    onClick: onClose
  })), React.createElement("div", {
    className: "flex-1 min-h-0 overflow-y-auto p-3 sm:p-5"
  }, React.createElement("div", {
    className: "max-w-5xl mx-auto space-y-6"
  }, React.createElement("section", {
    className: `p-4 rounded-2xl border-2 ${isOn ? 'bg-emerald-100 border-emerald-700' : 'bg-white border-slate-300'} flex flex-wrap items-center gap-3`
  }, React.createElement("p", {
    className: "flex-[1_1_16rem] leading-relaxed text-slate-800",
    role: "status"
  }, React.createElement("b", {
    className: "block text-lg text-slate-900"
  }, isOn ? '本だなを ひらいています' : '本だなは しまっています'), isOn ? `つながっている児童（${count}人）が、下の ${works.length}さつを読めます。` : 'ひらくと、つながっている児童が、下の本を読み合えます。このタブを閉じると、しまります。'), React.createElement(Btn, {
    tone: isOn ? 'dark' : 'good',
    icon: isOn ? 'bi-door-closed' : 'bi-door-open',
    onClick: onSwitch,
    className: "text-lg !px-5"
  }, isOn ? '本だなを しめる' : '本だなを ひらく')), set && React.createElement("section", {
    className: "p-4 rounded-2xl border border-slate-300 bg-white space-y-4"
  }, React.createElement("fieldset", null, React.createElement("legend", {
    className: "font-bold text-slate-900 mb-1"
  }, "\u53CB\u3060\u3061\u306E\u611F\u60F3"), React.createElement("div", {
    className: "flex flex-wrap gap-2"
  }, SAY_RULES.map(v => React.createElement(Btn, {
    key: v,
    "aria-pressed": rule.say === v,
    onClick: () => onRule({
      say: v
    }),
    className: "flex-[1_1_9rem]"
  }, SAY_NAMES[v]))), React.createElement("p", {
    className: "mt-1 text-sm text-slate-700 leading-relaxed"
  }, "\u300C\u3059\u3050\u306B\u51FA\u3059\u300D\u306B\u3059\u308B\u3068\u3001\u66F8\u3044\u305F\u3082\u306E\u304C\u305D\u306E\u307E\u307E\u3001\u307F\u3093\u306A\u306E\u753B\u9762\u306B\u51FA\u307E\u3059\u3002")), React.createElement("label", {
    className: "flex items-center gap-3 min-h-[48px] font-bold text-slate-900 cursor-pointer"
  }, React.createElement("input", {
    type: "checkbox",
    checked: rule.names,
    onChange: e => onRule({
      names: e.target.checked
    }),
    className: "w-6 h-6 accent-emerald-700 shrink-0"
  }), "\u66F8\u3044\u305F\u4EBA\u3068\u3001\u611F\u60F3\u3092\u66F8\u3044\u305F\u4EBA\u306E\u540D\u524D\u3092\u51FA\u3059")), waiting.length > 0 && React.createElement("section", {
    className: "p-4 rounded-2xl border-2 border-amber-400 bg-amber-50"
  }, React.createElement("div", {
    className: "flex flex-wrap items-center gap-2 mb-2"
  }, React.createElement(Head, null, React.createElement("i", {
    className: "bi bi-chat-heart-fill text-rose-700 mr-2",
    "aria-hidden": "true"
  }), "\u305F\u3057\u304B\u3081\u3092\u5F85\u3063\u3066\u3044\u308B\u611F\u60F3 ", waiting.length), waiting.length > 1 && React.createElement(Btn, {
    tone: "good",
    icon: "bi-check2-all",
    onClick: () => onShow(waiting),
    className: "ml-auto"
  }, "\u305C\u3093\u3076\u51FA\u3059")), React.createElement("ul", {
    className: "space-y-2"
  }, waiting.map(({
    d,
    v
  }) => React.createElement("li", {
    key: v.id,
    className: "flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-slate-300 bg-white"
  }, React.createElement("p", {
    className: "flex-[1_1_14rem] min-w-0"
  }, React.createElement("span", {
    className: "block text-slate-900 leading-relaxed whitespace-pre-line break-words"
  }, v.text), React.createElement("span", {
    className: "block text-sm text-slate-600"
  }, v.name || '名前なし', " \u2192 ", d.name || '名前なし', "\u300C", d.title || '無題', "\u300D\u3000", ago(v.at)), v.also && React.createElement("span", {
    className: "block text-sm font-bold text-rose-800"
  }, React.createElement("i", {
    className: "bi bi-exclamation-circle mr-1",
    "aria-hidden": "true"
  }), "\u3053\u306E\u7AEF\u672B\u304B\u3089\u306F\u3001\u300C", v.also, "\u300D\u306E\u4F5C\u54C1\u3082\u63D0\u51FA\u3055\u308C\u3066\u3044\u307E\u3059")), React.createElement("div", {
    className: "flex gap-2 ml-auto"
  }, React.createElement(Btn, {
    tone: "danger",
    icon: "bi-trash3",
    label: "\u3053\u306E\u611F\u60F3\u3092\u6D88\u3059",
    onClick: () => onDrop(d, v)
  }), React.createElement(Btn, {
    tone: "good",
    icon: "bi-check-lg",
    onClick: () => onShow([{
      d,
      v
    }])
  }, "\u51FA\u3059")))))), again.length > 0 && React.createElement("section", {
    className: "p-4 rounded-2xl border-2 border-amber-400 bg-amber-50"
  }, React.createElement(Head, null, React.createElement("i", {
    className: "bi bi-arrow-clockwise mr-2 text-amber-800",
    "aria-hidden": "true"
  }), "\u51FA\u3057\u305F\u3042\u3068\u3067\u66F8\u304D\u76F4\u3055\u308C\u305F\u4F5C\u54C1 ", again.length), React.createElement("p", {
    className: "mt-1 text-sm text-slate-800 leading-relaxed"
  }, "\u4E2D\u8EAB\u3092\u898B\u3066\u300C\u51FA\u3057\u76F4\u3059\u300D\u304B\u300C\u5B8C\u4E86\u300D\u306B\u3059\u308B\u307E\u3067\u3001\u5150\u7AE5\u306B\u306F\u898B\u3048\u307E\u305B\u3093\u3002"), React.createElement("ul", {
    className: "mt-2 space-y-2"
  }, again.map(d => React.createElement("li", {
    key: d.id,
    className: "flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-slate-300 bg-white"
  }, React.createElement("p", {
    className: "flex-[1_1_12rem] min-w-0 text-slate-900 break-words"
  }, d.name || '名前なし', "\u300C", d.title || '無題', "\u300D"), React.createElement("div", {
    className: "flex gap-2 ml-auto"
  }, React.createElement(Btn, {
    icon: "bi-book",
    label: `「${d.title || '無題'}」を読む`,
    onClick: () => onRead(d)
  }, "\u8AAD\u3080"), React.createElement(Btn, {
    tone: "good",
    icon: "bi-arrow-clockwise",
    label: `「${d.title || '無題'}」を出し直す`,
    onClick: () => onPut([d])
  }, "\u51FA\u3057\u76F4\u3059")))))), ready.length > 0 && React.createElement("section", {
    className: "p-4 rounded-2xl border border-slate-300 bg-white flex flex-wrap items-center gap-3"
  }, React.createElement("p", {
    className: "flex-[1_1_16rem] text-slate-800 leading-relaxed"
  }, React.createElement("b", null, "\u300C\u5B8C\u4E86\u300D\u306B\u3057\u305F\u4F5C\u54C1\u3067\u3001\u307E\u3060\u51FA\u3057\u3066\u3044\u306A\u3044\u3082\u306E\u304C ", ready.length, "\u4EF6 \u3042\u308A\u307E\u3059\u3002"), React.createElement("span", {
    className: "block text-sm text-slate-700 truncate"
  }, ready.slice(0, 6).map(d => d.name || '名前なし').join('、'), ready.length > 6 ? ' ほか' : '')), React.createElement(Btn, {
    tone: "good",
    icon: "bi-plus-lg",
    onClick: () => onPut(ready)
  }, "\u307E\u3068\u3081\u3066 \u672C\u3060\u306A\u306B \u51FA\u3059")), React.createElement("section", null, React.createElement(Head, null, "\u51FA\u3057\u3066\u3044\u308B\u672C ", works.length, "\u3055\u3064"), hold.length > 0 && React.createElement("p", {
    className: "mt-1 text-sm text-slate-700"
  }, hold.map(d => `${d.name || '名前なし'}「${d.title || '無題'}」`).join('、'), "\u306F\u3001\u66F8\u304D\u76F4\u3057\u4E2D\u306A\u306E\u3067\u3001\u3044\u307E\u306F\u898B\u3048\u307E\u305B\u3093\u3002"), works.length ? React.createElement("div", {
    className: "mt-3"
  }, React.createElement(BookGrid, {
    cards: works.map(d => ({
      id: d.pub.id,
      title: d.title,
      name: d.name,
      book: d.book,
      pics: d.pics || NONE,
      voices: (d.voices || NONE).filter(v => v.ok).length
    })),
    onOpen: c => onRead(works.find(d => d.pub.id === c.id)),
    tools: c => React.createElement(Btn, {
      tone: "ghost",
      label: `「${c.title || '無題'}」を本だなからはずす`,
      onClick: () => onTake(works.find(d => d.pub.id === c.id)),
      className: "text-sm !px-2"
    }, "\u306F\u305A\u3059")
  })) : React.createElement("p", {
    className: "mt-2 text-slate-800 leading-relaxed"
  }, "\u307E\u3060\u3042\u308A\u307E\u305B\u3093\u3002\u4F5C\u54C1\u3092\u300C\u5B8C\u4E86\u300D\u306B\u3057\u3066\u304B\u3089\u3001\u300C\u672C\u3060\u306A\u306B\u51FA\u3059\u300D\u3092\u62BC\u3059\u3068\u3001\u3053\u3053\u306B\u306A\u3089\u3073\u307E\u3059\u3002")), works.length > 0 && React.createElement("section", {
    className: "p-4 rounded-2xl border border-slate-300 bg-white space-y-3"
  }, React.createElement(Head, null, React.createElement("i", {
    className: "bi bi-archive-fill text-emerald-700 mr-2",
    "aria-hidden": "true"
  }), "\u5BB6\u3067\u3082\u8AAD\u3081\u308B\u3088\u3046\u306B\u3059\u308B\uFF08\u5B66\u7D1A\u6587\u5EAB\u306E\u30D5\u30A1\u30A4\u30EB\uFF09"), React.createElement("p", {
    className: "text-sm text-slate-700 leading-relaxed"
  }, "\u51FA\u3057\u3066\u3044\u308B ", works.length, "\u3055\u3064\u3092\u30011 \u3064\u306E\u30D5\u30A1\u30A4\u30EB\u306B\u3057\u307E\u3059\u3002Google Classroom \u306A\u3069\u3067\u914D\u308B\u3068\u3001\u5150\u7AE5\u306F\u3053\u306E\u30A2\u30D7\u30EA\u306E\u300C\u672C\u3060\u306A\u300D\u2192\u300C\u5B66\u7D1A\u6587\u5EAB\u300D\u306B\u5165\u308C\u3066\u3001\u30CD\u30C3\u30C8\u304C\u306A\u304F\u3066\u3082\u8AAD\u3081\u307E\u3059\u3002", React.createElement("b", null, "\u30D5\u30A1\u30A4\u30EB\u306F\u3001\u53D7\u3051\u3068\u3063\u305F\u4EBA\u304C\u307B\u304B\u306E\u4EBA\u306B\u3082\u6E21\u305B\u307E\u3059\u3002"), "\u540D\u524D\u3092\u5165\u308C\u308B\u304B\u3069\u3046\u304B\u3092\u3001\u5148\u306B\u6C7A\u3081\u3066\u304F\u3060\u3055\u3044\u3002"), React.createElement("div", {
    className: "flex flex-wrap gap-x-6"
  }, React.createElement("label", {
    className: "flex items-center gap-3 min-h-[48px] font-bold text-slate-900 cursor-pointer"
  }, React.createElement("input", {
    type: "checkbox",
    checked: names,
    onChange: e => setNames(e.target.checked),
    className: "w-6 h-6 accent-emerald-700 shrink-0"
  }), "\u540D\u524D\u3068\u5B66\u7D1A\u3092\u5165\u308C\u308B"), React.createElement("label", {
    className: "flex items-center gap-3 min-h-[48px] font-bold text-slate-900 cursor-pointer"
  }, React.createElement("input", {
    type: "checkbox",
    checked: talk,
    onChange: e => setTalk(e.target.checked),
    className: "w-6 h-6 accent-emerald-700 shrink-0"
  }), "\u611F\u60F3\u3082\u5165\u308C\u308B")), React.createElement("div", {
    className: "flex flex-wrap gap-2"
  }, React.createElement(Btn, {
    tone: "good",
    icon: "bi-download",
    onClick: () => onPack(works, names, talk)
  }, "\u5B66\u7D1A\u6587\u5EAB\u306E\u30D5\u30A1\u30A4\u30EB\u306B\u3059\u308B"), React.createElement(Btn, {
    icon: "bi-printer",
    onClick: () => onPrint(works)
  }, "\u672C\u306E\u5F62\u3067 \u305C\u3093\u3076\u5370\u5237\u3059\u308B"))))));
};
const TeacherAuthModal = ({
  isOpen,
  onClose,
  onSubmit
}) => {
  const [password, setPassword] = useState(''),
    [wrong, setWrong] = useState(false);
  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setWrong(false);
    }
  }, [isOpen]);
  return React.createElement(Modal, {
    isOpen: isOpen,
    onClose: onClose,
    title: React.createElement(React.Fragment, null, React.createElement("i", {
      className: "bi bi-shield-lock mr-2 text-rose-700",
      "aria-hidden": "true"
    }), "\u5148\u751F\u7528\u306E\u753B\u9762\u3092\u958B\u304F"),
    maxWidth: "max-w-sm"
  }, React.createElement("form", {
    className: "space-y-4",
    onSubmit: async e => {
      e.preventDefault();
      setWrong(!(await onSubmit(password)));
    }
  }, React.createElement("label", {
    className: "block font-bold text-slate-800"
  }, "\u30D1\u30B9\u30EF\u30FC\u30C9", React.createElement("input", {
    "data-first": true,
    type: "password",
    value: password,
    onChange: e => {
      setPassword(e.target.value);
      setWrong(false);
    },
    autoComplete: "current-password",
    "aria-invalid": wrong,
    className: "field mt-1 text-xl"
  })), wrong && React.createElement("p", {
    role: "alert",
    className: "font-bold text-rose-800"
  }, "\u30D1\u30B9\u30EF\u30FC\u30C9\u304C\u3061\u304C\u3044\u307E\u3059"), React.createElement(Btn, {
    tone: "red",
    type: "submit",
    disabled: !password,
    className: "w-full"
  }, "\u958B\u304F")));
};
const KINDS = [['fix', 'なおす', 'bi-pencil'], ['ask', '問いかけ', 'bi-question-lg'], ['good', 'よいところ', 'bi-star-fill']];
const MarkEditor = ({
  pen,
  onChange,
  content,
  phrases,
  onKeepPhrase,
  onSave,
  onCancel,
  onDelete,
  wide
}) => {
  const box = useRef(null);
  const focus = () => {
    if (box.current && window.matchMedia('(pointer: fine)').matches) box.current.focus({
      preventScroll: true
    });
  };
  useEffect(focus, [pen.id, pen.start, pen.end, pen.kind]);
  const own = phrases[pen.kind] || NONE,
    text = pen.text.trim();
  const next = p => Math.min(content.length, p + ((content.codePointAt(p) || 0) > 0xffff ? 2 : 1));
  const back = p => Math.max(0, p - (p > 1 && (content.codePointAt(p - 2) || 0) > 0xffff ? 2 : 1));
  const whole = () => {
    const x = sentencesOf(content).find(v => pen.start >= v.start && pen.start < v.end);
    if (x) onChange({
      start: x.start,
      end: Math.max(x.end, pen.end)
    });
  };
  const add = w => {
    onChange({
      text: text ? `${text}${/[。！？!?]$/.test(text) ? '' : '。'}${w}` : w
    });
    focus();
  };
  return React.createElement("form", {
    "aria-label": "\u8D64\u30DA\u30F3\u3092\u66F8\u304F",
    className: "space-y-2 p-3 rounded-2xl border-2 border-rose-700 bg-white shadow-lg",
    onSubmit: e => {
      e.preventDefault();
      if (text) onSave();
    }
  }, React.createElement(Tabs, {
    label: "\u8D64\u30DA\u30F3\u306E\u7A2E\u985E",
    tone: "rose",
    value: pen.kind,
    onChange: kind => onChange({
      kind
    }),
    items: KINDS.map(([v, t, icon]) => [v, React.createElement("span", {
      className: "text-sm whitespace-nowrap"
    }, React.createElement("i", {
      className: `bi ${icon} mr-1`,
      "aria-hidden": "true"
    }), t), t]),
    className: "[&>button]:!px-1"
  }), React.createElement("p", {
    className: "text-sm text-slate-700 leading-relaxed"
  }, React.createElement(Snippet, {
    text: content,
    start: pen.start,
    end: pen.end,
    around: 8
  })), React.createElement("div", {
    className: "flex gap-1 text-sm kb-hide",
    role: "group",
    "aria-label": "\u3048\u3089\u3093\u3060\u3068\u3053\u308D\u3092\u76F4\u3059"
  }, React.createElement(Btn, {
    label: "\u306F\u3058\u3081\u30921\u5B57\u524D\u3078",
    onClick: () => onChange({
      start: back(pen.start)
    }),
    className: "!px-2"
  }, React.createElement("i", {
    className: "bi bi-chevron-bar-left",
    "aria-hidden": "true"
  })), React.createElement(Btn, {
    label: "\u306F\u3058\u3081\u30921\u5B57\u5F8C\u308D\u3078",
    disabled: next(pen.start) >= pen.end,
    onClick: () => onChange({
      start: next(pen.start)
    }),
    className: "!px-2"
  }, React.createElement("i", {
    className: "bi bi-chevron-right",
    "aria-hidden": "true"
  })), React.createElement(Btn, {
    onClick: whole,
    className: "flex-1 !px-1 whitespace-nowrap"
  }, "\u4E00\u6587\u305C\u3093\u3076"), React.createElement(Btn, {
    label: "\u304A\u308F\u308A\u30921\u5B57\u524D\u3078",
    disabled: back(pen.end) <= pen.start,
    onClick: () => onChange({
      end: back(pen.end)
    }),
    className: "!px-2"
  }, React.createElement("i", {
    className: "bi bi-chevron-left",
    "aria-hidden": "true"
  })), React.createElement(Btn, {
    label: "\u304A\u308F\u308A\u30921\u5B57\u5F8C\u308D\u3078",
    onClick: () => onChange({
      end: next(pen.end)
    }),
    className: "!px-2"
  }, React.createElement("i", {
    className: "bi bi-chevron-bar-right",
    "aria-hidden": "true"
  }))), React.createElement("textarea", {
    ref: box,
    rows: 2,
    maxLength: WORDS_MAX,
    value: pen.text,
    onChange: e => onChange({
      text: e.target.value
    }),
    "aria-label": "\u5150\u7AE5\u306B\u898B\u305B\u308B\u30B3\u30E1\u30F3\u30C8",
    placeholder: pen.kind === 'good' ? '例：ようすが、よく伝わってくるよ！' : pen.kind === 'ask' ? '例：そのとき、どんな気持ちだった？' : '例：漢字で書けるかな？',
    onKeyDown: e => {
      if (e.nativeEvent.isComposing) return;
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && text) {
        e.preventDefault();
        onSave();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    },
    className: "field leading-relaxed resize-y"
  }), React.createElement("details", {
    className: "group kb-hide",
    open: wide && !pen.id
  }, React.createElement("summary", {
    className: "min-h-[48px] flex items-center gap-1 cursor-pointer text-sm font-bold text-slate-700"
  }, React.createElement("i", {
    className: "bi bi-chevron-right transition-transform group-open:rotate-90",
    "aria-hidden": "true"
  }), "\u3044\u3064\u3082\u306E\u8A00\u8449\u304B\u3089\u9078\u3076"), React.createElement("div", {
    className: `flex flex-wrap gap-1.5 overflow-y-auto ${wide ? 'max-h-[9.5rem]' : 'max-h-[6.6rem]'}`
  }, [...own, ...PHRASES[pen.kind]].map(w => React.createElement(Btn, {
    key: w,
    onClick: () => add(w),
    className: "!px-2.5 !font-medium text-sm !text-left"
  }, w))), text && !own.includes(text) && !PHRASES[pen.kind].includes(text) && React.createElement(Btn, {
    tone: "ghost",
    icon: "bi-star",
    onClick: () => {
      onKeepPhrase(pen.kind, text);
      focus();
    },
    className: "text-sm"
  }, "\u300C", text.slice(0, 12), text.length > 12 ? '…' : '', "\u300D\u3092\u3044\u3064\u3082\u306E\u8A00\u8449\u306B\u52A0\u3048\u308B")), React.createElement("div", {
    className: "sticky bottom-0 flex gap-2 -mx-3 -mb-3 p-3 pt-2 rounded-b-2xl bg-white"
  }, pen.id && React.createElement(Btn, {
    tone: "danger",
    icon: "bi-trash3",
    label: "\u3053\u306E\u8D64\u30DA\u30F3\u3092\u6D88\u3059",
    onClick: onDelete
  }), React.createElement(Btn, {
    onClick: onCancel,
    className: "flex-1"
  }, "\u3084\u3081\u308B"), React.createElement(Btn, {
    tone: "red",
    type: "submit",
    disabled: !text,
    className: "flex-[2]"
  }, pen.id ? '直す' : '入れる')));
};
const MarksPanel = ({
  draft,
  marks,
  on,
  onPickMark,
  onEdit,
  onNote,
  onStamp,
  onGive,
  editor,
  sent,
  className = ''
}) => {
  const [note, setNote] = useState(draft.note),
    [more, setMore] = useState(false);
  const timer = useRef(0),
    text = useRef(draft.note),
    saveNote = useRef(onNote);
  saveNote.current = onNote;
  const flush = () => {
      clearTimeout(timer.current);
      if (text.current !== draft.note) saveNote.current(text.current);
    },
    last = useRef(flush);
  last.current = flush;
  useEffect(() => {
    const on = () => last.current();
    window.addEventListener('pagehide', on);
    document.addEventListener('visibilitychange', on);
    return () => {
      window.removeEventListener('pagehide', on);
      document.removeEventListener('visibilitychange', on);
    };
  }, []);
  useEffect(() => {
    setNote(draft.note);
    text.current = draft.note;
  }, [draft.note]);
  useEffect(() => () => {
    clearTimeout(timer.current);
    saveNote.current(text.current);
  }, []);
  const typeNote = v => {
    setNote(v);
    text.current = v;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => saveNote.current(v), 800);
  };
  const list = useRef(null);
  useEffect(() => {
    const el = on && list.current && list.current.querySelector('[aria-current="true"]');
    if (el) el.scrollIntoView({
      block: 'nearest'
    });
  }, [on]);
  return React.createElement("section", {
    "aria-label": "\u8D64\u30DA\u30F3",
    className: `give flex flex-col min-h-0 bg-white ${className}`
  }, React.createElement("div", {
    ref: list,
    className: "give-list flex-1 min-h-0 overflow-y-auto p-3 space-y-3"
  }, editor || React.createElement("p", {
    className: "p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-950 leading-relaxed"
  }, React.createElement("i", {
    className: "bi bi-hand-index mr-1",
    "aria-hidden": "true"
  }), "\u539F\u7A3F\u7528\u7D19\u306E\u5B57\u3092\u3001\u30DE\u30A6\u30B9\u3084\u6307\u3067\u306A\u305E\u308B\u3068\u3001\u8D64\u30DA\u30F3\u3092\u5165\u308C\u3089\u308C\u307E\u3059\u3002"), marks.length > 0 && React.createElement("ol", {
    className: "space-y-1.5"
  }, marks.map(m => React.createElement("li", {
    key: m.id,
    "aria-current": m.id === on,
    className: `flex rounded-xl border ${m.id === on ? 'border-rose-700 bg-rose-50' : 'border-slate-300'}`
  }, React.createElement("button", {
    type: "button",
    onClick: () => onPickMark(m),
    className: "flex-1 min-w-0 flex gap-2 p-2 text-left rounded-xl hover:bg-slate-50"
  }, React.createElement("b", {
    className: `no-badge mt-0.5 bg-${m.status === 'resolved' ? 'done' : m.kind}`
  }, m.no), React.createElement("span", {
    className: "min-w-0 flex-1"
  }, React.createElement("span", {
    className: "block text-sm text-slate-600 truncate"
  }, "\u300C", draft.content.slice(m.start, m.end).replace(/\n/g, ' '), "\u300D", m.status === 'resolved' && React.createElement("b", {
    className: "ml-1 text-emerald-800"
  }, "\u306A\u304A\u3057\u305F")), React.createElement("span", {
    className: "block text-slate-900 leading-relaxed whitespace-pre-line"
  }, cleanComment(m.comment)))), React.createElement(Btn, {
    tone: "ghost",
    icon: "bi-pencil",
    label: `${m.no}番の赤ペンを直す`,
    onClick: () => onEdit(m)
  }))))), !editor && React.createElement("div", {
    className: "shrink-0 border-t border-slate-300 bg-slate-50 p-3 space-y-2"
  }, React.createElement("div", {
    className: "flex items-end gap-2"
  }, React.createElement("label", {
    className: "flex-1 min-w-0 text-sm font-bold text-slate-800"
  }, "\u3072\u3068\u3053\u3068", React.createElement("textarea", {
    rows: 2,
    maxLength: WORDS_MAX,
    value: note,
    onChange: e => typeNote(e.target.value),
    onBlur: flush,
    placeholder: "\u4F5C\u54C1\u305C\u3093\u305F\u3044\u3078\u306E\u8A00\u8449\uFF08\u8FD4\u3059\u3068\u3001\u5150\u7AE5\u306B\u898B\u3048\u307E\u3059\uFF09",
    className: "field mt-1 leading-relaxed resize-y !font-normal block"
  })), React.createElement(Btn, {
    "aria-expanded": more,
    label: "\u3072\u3068\u3053\u3068\u306E\u4F8B\u3092\u51FA\u3059",
    icon: "bi-chat-quote",
    onClick: () => setMore(v => !v)
  })), more && React.createElement("div", {
    className: "flex flex-wrap gap-1.5 max-h-28 overflow-y-auto"
  }, NOTES.map(w => React.createElement(Btn, {
    key: w,
    onClick: () => {
      typeNote(note.trim() ? `${note.trim()}\n${w}` : w);
      setMore(false);
    },
    className: "!px-2.5 !font-medium text-sm !text-left"
  }, w))), React.createElement("div", {
    className: "flex items-center gap-1",
    role: "group",
    "aria-label": "\u30B9\u30BF\u30F3\u30D7"
  }, STAMPS.map(id => React.createElement("button", {
    key: id,
    type: "button",
    "aria-pressed": draft.stamp === id,
    "aria-label": `スタンプ「${STAMP_NAMES[id]}」${draft.stamp === id ? 'をはずす' : 'をおす'}`,
    title: STAMP_NAMES[id],
    onClick: () => onStamp(draft.stamp === id ? '' : id),
    className: `flex-1 h-[52px] flex items-center justify-center rounded-xl border-2 ${draft.stamp === id ? 'border-rose-700 bg-rose-50' : 'border-transparent hover:bg-white'}`
  }, React.createElement(Stamp, {
    id: id,
    size: 44
  })))), sent && React.createElement("p", {
    className: "text-sm text-slate-700 leading-snug",
    role: "status"
  }, sent), React.createElement("div", {
    className: "flex gap-2"
  }, React.createElement(Btn, {
    tone: "danger",
    icon: "bi-arrow-return-left",
    onClick: () => {
      flush();
      onGive('rework');
    },
    className: "flex-1 !px-2 whitespace-nowrap"
  }, "\u518D\u63D0\u51FA\u3067\u8FD4\u3059"), React.createElement(Btn, {
    tone: "good",
    icon: "bi-check-lg",
    onClick: () => {
      flush();
      onGive('completed');
    },
    className: "flex-1 !px-2 whitespace-nowrap"
  }, "\u5B8C\u4E86\u306B\u3059\u308B"))));
};
const ShowBoard = ({
  draft,
  settings,
  marks,
  onClose,
  onMove,
  hasPrev,
  hasNext
}) => {
  const [name, setName] = useState(false),
    [red, setRed] = useState(false),
    root = useRef(null),
    small = !useMedia('(min-width: 640px)');
  useEffect(() => {
    if (root.current) root.current.focus();
  }, []);
  useEffect(() => {
    const k = e => {
      if (e.key === 'Escape') onClose();else if (e.key === 'ArrowRight' && hasPrev) onMove(-1);else if (e.key === 'ArrowLeft' && hasNext) onMove(1);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose, onMove, hasPrev, hasNext]);
  return React.createElement("div", {
    ref: root,
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "\u4F5C\u54C1\u3092\u5927\u304D\u304F\u6620\u3059",
    tabIndex: -1,
    className: "fixed inset-0 z-[90] bg-white flex flex-col no-print outline-none"
  }, React.createElement("div", {
    className: "shrink-0 flex items-center gap-2 px-3 py-2 border-b border-slate-300"
  }, React.createElement("p", {
    className: "flex-1 min-w-0 truncate text-xl font-bold text-slate-900"
  }, draft.title || '無題', name && React.createElement("span", {
    className: "ml-4 text-base"
  }, draft.class, " ", draft.name)), React.createElement(Btn, {
    "aria-pressed": name,
    icon: "bi-person-fill",
    label: "\u540D\u524D\u3092\u51FA\u3059",
    onClick: () => setName(v => !v)
  }, small ? null : '名前'), React.createElement(Btn, {
    "aria-pressed": red,
    icon: "bi-pencil-fill",
    label: "\u8D64\u30DA\u30F3\u3092\u51FA\u3059",
    onClick: () => setRed(v => !v)
  }, small ? null : '赤ペン'), React.createElement(Btn, {
    icon: "bi-chevron-left",
    label: "\u3064\u304E\u306E\u4F5C\u54C1",
    disabled: !hasNext,
    onClick: () => onMove(1)
  }), React.createElement(Btn, {
    icon: "bi-chevron-right",
    label: "\u524D\u306E\u4F5C\u54C1",
    disabled: !hasPrev,
    onClick: () => onMove(-1)
  }), React.createElement(Btn, {
    icon: "bi-x-lg",
    label: "\u9589\u3058\u308B",
    onClick: onClose
  })), React.createElement(PaperPane, {
    draft: draft,
    settings: settings,
    hideName: !name,
    marks: red ? marks : NONE,
    showDone: true,
    label: `「${draft.title}」の原稿用紙`,
    className: "flex-1"
  }));
};
const SHORTCUTS = [['前の作品・次の作品', '↑ ↓'], ['原稿用紙・くらべる・本 を切りかえる', 'V'], ['ぜんぶ選ぶ・やめる', 'S'], ['みんなの本だなを開く', 'B'], ['印刷', 'P'], ['選んだ作品をまとめて印刷', 'Shift + P'], ['完了にする', 'C'], ['再提出で返す', 'R'], ['赤ペンを入れる（書いているとき）', 'Ctrl + Enter'], ['この一覧', '?']];
const SORTS = {
  new: ['新しい順', (a, b) => (b.updatedTimestamp || 0) - (a.updatedTimestamp || 0)],
  old: ['古い順', (a, b) => (a.updatedTimestamp || 0) - (b.updatedTimestamp || 0)],
  name: ['学級・名前の順', (a, b) => `${a.class} ${a.name}`.localeCompare(`${b.class} ${b.name}`, 'ja', {
    numeric: true
  })],
  long: ['字数の多い順', (a, b) => b.content.length - a.content.length]
};
const LISTS = [['submitted', '提出', 'まだ提出はありません'], ['rework', '再提出', '再提出で返した作品はありません'], ['completed', '完了', '完了にした作品はありません'], ['draft', '書いている', 'いま書いている作品はありません。つながった児童の作品は、書いている途中から見られます。'], ['all', 'すべて', 'まだ作品はありません']];
const listOf = d => d.status === 'returned' ? 'rework' : d.status;
const EACH_MAX = 1000000;
const tooMuch = (list, d) => JSON.stringify([d, ...list.filter(x => x.clientId === d.clientId && x.id !== d.id)]).length > EACH_MAX;
const SHELF_LOOK = {
  out: ['本だなに出しています', 'text-emerald-700'],
  redo: ['本だな（書き直し中）', 'text-slate-500'],
  again: ['本だな（出したあとで書き直された）', 'text-amber-700']
};
const TeacherApp = ({
  hidden,
  settings,
  setSettings,
  toast,
  print,
  printTarget,
  goStudent
}) => {
  const [shelf] = useState(() => new Shelf(TEACHER_DB_KEY, withTeacherTime, joinDesk));
  const [s, put, now] = useBox(() => ({
    db: shelf.load().filter(d => d.status !== 'draft' || hasWriting(d)),
    full: false
  }));
  const {
    db
  } = s;
  const [klass, setKlass] = useState(() => normalizeClassInfo(load(CLASS_KEY, null)));
  const [phrases, setPhrases] = useState(() => {
    const p = load(PHRASES_KEY, {});
    return {
      fix: [],
      ask: [],
      good: [],
      ...(p && typeof p === 'object' ? p : {})
    };
  });
  const [sel, setSel] = useState(null),
    [checked, setChecked] = useState(() => new Set());
  const [tab, setTab] = useState('submitted'),
    [q, setQ] = useState(''),
    [more, setMore] = useState(false);
  const [only, setOnly] = useState({
    klass: '',
    sort: 'new',
    from: '',
    to: ''
  });
  const [view, setView] = useState('paper'),
    [side, setSide] = useState('paper'),
    [detail, setDetail] = useState(false);
  const [penBox, setPen] = useState(null),
    [on, setOn] = useState(null);
  const pen = penBox && penBox.work === sel ? penBox : null,
    penNow = useRef(null);
  const [open, setOpen] = useState(null);
  const [rule, setRule] = useState(() => normalizeLibraryRule(load(LIBRARY_KEY, null))),
    [isOn, setIsOn] = useState(() => !!tabGet(LIBRARY_OPEN_KEY)),
    [reading, setReading] = useState(null),
    [bookAt, setBookAt] = useState(0);
  const [, tick] = useState(0);
  const wide = useMedia('(min-width: 1180px)'),
    mid = useMedia('(min-width: 768px)'),
    low = useMedia('(max-height: 560px)'),
    tiny = useMedia('(max-width: 399px)');
  const keepTimer = useRef(0),
    dirty = useRef(false),
    inbox = useRef([]),
    inTimer = useRef(0),
    files = useRef(null);
  const keepNow = () => {
    clearTimeout(keepTimer.current);
    keepTimer.current = 0;
    if (!dirty.current) return true;
    const r = shelf.save(now.current.db);
    dirty.current = !r.ok;
    if (r.list !== now.current.db) put({
      db: r.list
    });
    if (now.current.full !== !r.ok) put({
      full: !r.ok
    });
    return r.ok;
  };
  const setDb = (list, soon) => {
    put({
      db: list
    });
    dirty.current = true;
    if (!soon) return keepNow();
    if (!keepTimer.current) keepTimer.current = setTimeout(keepNow, 1500);
    return true;
  };
  useOtherTabs(TEACHER_DB_KEY, () => {
    const list = shelf.pull(now.current.db);
    if (!list) return;
    put({
      db: list
    });
    if (shelf.owed) {
      dirty.current = true;
      keepNow();
    }
  });
  const setOne = d => setDb(upsert(now.current.db, d));
  const get = id => now.current.db.find(d => d.id === id);
  const mails = useRef(new Map()),
    owed = useRef(new Map()),
    asks = useRef(new Turns(8)),
    gives = useRef(new Turns(12)),
    readers = useRef(new Map());
  const shelfNow = useRef(null);
  shelfNow.current = {
    rule,
    isOn
  };
  const mayGive = (key, id) => now.current.db.some(d => (d.pics || NONE).some(p => p.pic === id) && (shelfNow.current.isOn && isOut(d) || near(d).includes(key)));
  const mailOf = key => {
    let m = mails.current.get(key);
    if (!m) {
      m = new PicMail({
        asks: asks.current,
        gives: gives.current,
        lanes: 2,
        send: x => host.send(key, x),
        clear: () => lineClear((host.guests.get(key) || {}).conn),
        give: (id, small) => !mayGive(key, id) ? null : small ? PICS.smallOf(id) : PICS.get(id),
        take: ({
          small,
          ...r
        }) => PICS.add(r),
        done: (id, how) => {
          for (const [work, o] of owed.current) if (o.key === key && o.left.delete(id)) {
            if (how === 'late' || how === 'bad') o.lost++;
            if (how === 'full') o.full = true;
            settle(work);
          }
        }
      });
      mails.current.set(key, m);
    }
    return m;
  };
  const settle = work => {
    const o = owed.current.get(work);
    if (!o) return;
    if (!o.left.size || o.full) {
      owed.current.delete(work);
      host.send(o.key, o.full ? {
        type: 'full',
        id: o.id
      } : {
        type: 'ack',
        id: o.id,
        at: o.at,
        lost: o.lost
      });
      if (!o.full && o.lost) later(o.key, o.id);
      if (o.full) toast('この端末がいっぱいで、絵をしまえませんでした。作品をへらしてください。', 'error');
    } else host.send(o.key, {
      type: 'part',
      id: o.id,
      left: o.left.size
    });
  };
  const wantPics = async (key, ...works) => {
    const ids = await PICS.missing(picIdsOf(...works));
    if (ids.length) mailOf(key).need(ids);
    return ids;
  };
  const later = (key, id, turn = 1) => setTimeout(async () => {
    const d = host.has(key) && now.current.db.find(x => (x.sourceId || x.id) === id && x.clientId === key);
    if (!d) return;
    if (!(await wantPics(key, d)).length) host.send(key, {
      type: 'pics',
      id
    });else if (turn < 15) later(key, id, turn + 1);
  }, 20000);
  useEffect(() => {
    const t = setInterval(() => {
      for (const o of owed.current.values()) host.send(o.key, {
        type: 'part',
        id: o.id,
        left: o.left.size
      });
    }, 3000);
    return () => {
      clearInterval(t);
      for (const m of mails.current.values()) m.stop();
    };
  }, []);
  const sendShelf = (keys, changed) => {
    const {
        rule: r,
        isOn: on1
      } = shelfNow.current,
      works = on1 ? outWorks(now.current.db).map(d => [d, near(d)]) : [];
    for (const key of keys) {
      const g = host.guests.get(key),
        own = works.filter(([, to]) => to.includes(key)).map(([d]) => d.pub.id).join();
      if (!g || changed && (g.own === undefined || g.own === own)) continue;
      g.own = own;
      host.send(key, {
        type: 'books',
        open: on1,
        say: r.say,
        list: works.map(([d, to]) => cardOf(d, r, to.includes(key)))
      });
    }
  };
  const spread = d => {
    if (shelfNow.current.isOn && isOut(d)) {
      const list = voicesOf(d, shelfNow.current.rule.names);
      for (const g of host.guests.values()) host.send(g.key, {
        type: 'voices',
        id: d.pub.id,
        n: list.length,
        ...(readers.current.get(g.key) === d.pub.id ? {
          voices: list
        } : {})
      });
    }
    tell(d);
  };
  const waiting = useMemo(() => waitingVoices(db), [db]);
  const showVoices = list => {
    for (const {
      d,
      v
    } of list) {
      const next = showVoice(get(d.id), v.id);
      setOne(next);
    }
    for (const id of new Set(list.map(x => x.d.id))) spread(get(id));
    for (const {
      v
    } of list) if (v.from) host.send(v.from, {
      type: 'said',
      id: v.id,
      how: 'shown'
    });
  };
  const removeVoice = (d, v) => {
    const old = get(d.id);
    setOne(dropVoice(old, v.id));
    spread(get(d.id));
    if (v.from) host.send(v.from, {
      type: 'said',
      id: v.id,
      how: 'gone'
    });
    toast('感想を消しました', 'success', {
      label: 'もどす',
      run: () => {
        const d2 = get(d.id);
        if (d2) {
          setOne(undropVoice(d2, v));
          spread(get(d.id));
        }
      }
    });
  };
  const putOut = (all, on1 = true) => {
    const list = on1 ? all.filter(d => canPut(d) && !isOut(d)) : all.filter(d => d.pub),
      skipped = on1 ? all.filter(d => !canPut(d)).length : 0;
    if (!list.length) return;
    const was = new Map(list.map(d => [d.id, d.pub]));
    const change = make => {
      setDb(now.current.db.map(d => was.has(d.id) ? make(d) : d));
      for (const d of now.current.db) if (was.has(d.id)) tell(d);
    };
    change(on1 ? d => publish(d) : d => unpublish(d));
    toast(`${list.length > 1 ? `${list.length}件を` : `「${list[0].title || '無題'}」を`}本だな${on1 ? 'に出しました' : 'からはずしました'}${skipped ? `。書いている途中の ${skipped}件は、出していません` : ''}${on1 && !isOn ? '。「本だな」を ひらくと、児童が読めます' : ''}`, 'success', {
      label: 'もどす',
      run: () => change(d => setPub(d, was.get(d.id)))
    });
  };
  const switchShelf = () => {
    const next = !isOn;
    setIsOn(next);
    tabSet(LIBRARY_OPEN_KEY, next ? '1' : null);
    if (next && !guests.length) toast(room.state === 'open' ? '児童がつながると、本を読めます' : '「部屋を開く」で児童がつながると、本を読めます', 'info');
  };
  const changeRule = v => {
    const next = normalizeLibraryRule({
      ...rule,
      ...v
    });
    setRule(next);
    save(LIBRARY_KEY, next);
  };
  const makeLibrary = async (works, names, talk) => {
    const klassName = names && works.map(d => d.class.trim()).find(Boolean) || '',
      title = `${klassName ? `${klassName}の ` : ''}学級文庫`;
    const lost = await savePack(`学級文庫_${klassName ? `${klassName}_` : ''}${today()}.json`, {
      kind: 'library',
      id: uuid(),
      title
    }, {
      books: works.map(d => {
        const b = toBook(d, {
          names
        });
        return talk ? b : {
          ...b,
          voices: []
        };
      })
    });
    toast(lost ? `ファイルにしました。絵が ${lost}枚 見つからず、入っていません` : '学級文庫のファイルを保存しました。Google Classroom などで配れます。', lost ? 'error' : 'success');
  };
  const takeIn = (drafts, soon) => {
    let list = now.current.db;
    const came = [];
    let over = null;
    for (const x of drafts) {
      const d = claim(list, x),
        mine = list.find(y => y.id === d.id);
      if (!mine && d.status === 'draft' && !hasWriting(d) && !d.name) continue;
      const next = fromStudent(mine, d);
      if (next === mine) continue;
      if (tooMuch(list, next)) {
        over = next;
        continue;
      }
      if (next.status === 'submitted' && (!mine || mine.status !== 'submitted')) came.push(next);
      list = upsert(list, next);
    }
    const ok = setDb(list, soon);
    if (over) toast(`${over.name || '名前なし'}さんの端末の作品が多すぎて、「${over.title || '無題'}」を受けとれませんでした。その端末のいらない作品を、一覧から消してください。`, 'error');else if (came.length) toast(`${came[0].name || '名前なし'}さんの「${came[0].title || '無題'}」が届きました${ok ? '' : 'が、この端末にしまえていません'}`, ok ? 'success' : 'error', hidden ? undefined : {
      label: '見る',
      run: () => choose(came[0].id)
    });
    return ok && !over;
  };
  const drain = () => {
    clearTimeout(inTimer.current);
    inTimer.current = 0;
    const list = inbox.current;
    inbox.current = [];
    if (list.length) takeIn(list, true);
    for (const d of list) wantPics(d.clientId, d);
  };
  const tellTo = (key, d, force) => {
    const old = host.versionOf(key) < 2,
      x = forStudent(d, shelfNow.current.rule.names);
    if (!force && old && d.status !== 'submitted') return false;
    if (!host.send(key, {
      type: 'return',
      data: old ? {
        ...x,
        updatedTimestamp: Math.max(d.updatedTimestamp || 0, d.teacherAt || 0)
      } : x
    })) return false;
    const {
        works,
        times
      } = host.guests.get(key) || {},
      w = works && works.get(x.id);
    if (w) w.at = penTime(d);
    if (times) times.set(x.id, teacherTime(d));
    return true;
  };
  const online = () => Array.from(host.guests.values()).filter(g => g.conn.open),
    away = key => host.away(key);
  const near = d => devicesOf(d, now.current.db, online(), away);
  const tell = (d, force) => near(d).map(key => tellTo(key, d, force)).some(Boolean);
  const bring = list => {
    const n = list.filter(([key, d, back]) => tellTo(key, d, true) && back).length;
    if (n) toast(`返した作品 ${n}件を、つながった児童に届けました`, 'info');
  };
  const {
    room,
    guests,
    host,
    open: openRoom,
    close: closeRoom
  } = useRoom({
    hello: () => ({
      type: 'room',
      v: LINK_VERSION,
      hi: true,
      ...klass
    }),
    onBeat: () => {
      bring(owing(now.current.db, online(), away));
      sendShelf(host.guests.keys(), true);
    },
    onRoom: r => {
      if (r.state === 'open' && r.changed) toast(`前と同じあいことばが使えなかったので、新しくなりました：${formatRoomCode(r.code)}`, 'info');else if (r.state === 'off' && r.why === 'browser') {
        setOpen(o => o === 'board' ? null : o);
        toast('このブラウザでは、部屋を開けません。Chrome・Edge・Safari で開いてください。', 'error');
      } else if (r.state === 'opening' && r.why && open !== 'board') toast('部屋を開けていません。つなぐためのサーバーに届きません。インターネットにつながっているか、たしかめてください。つづけてためしています。', 'error');
    },
    onMessage: (m, g) => {
      if (mailOf(g.key).receive(m)) return;
      if (m.type === 'submission' && m.data && str(m.data.id)) {
        const d = admitLive(m.data, g.key);
        if (d.status !== 'submitted') {
          inbox.current.push(d);
          if (!inTimer.current) inTimer.current = setTimeout(drain, 250);
          return;
        }
        drain();
        if (!takeIn([d])) {
          host.send(g.key, {
            type: 'full',
            id: d.id
          });
          return;
        }
        const work = `${g.key} ${d.id}`,
          o = {
            key: g.key,
            id: d.id,
            at: d.updatedTimestamp || 0,
            left: new Set(),
            lost: 0,
            full: false
          };
        wantPics(g.key, d).then(ids => {
          o.left = new Set(ids);
          owed.current.set(work, o);
          settle(work);
        });
      } else if (m.type === 'sync_request') {
        const info = m.draftsInfo || {};
        g.works = m.works ? worksOf(m.works) : undefined;
        g.times = m.teacherInfo && typeof m.teacherInfo === 'object' ? timesOf(m.teacherInfo) : undefined;
        host.tell();
        bring(now.current.db.filter(d => {
          const id = d.sourceId || d.id;
          return near(d).includes(g.key) && (g.times ? lacks(d, g.times.get(id), g.works && g.works.get(id)) : isReturned(d) && Math.max(d.updatedTimestamp || 0, teacherTime(d)) > (info[id] || 0));
        }).map(d => [g.key, d, isReturned(d)]));
        mailOf(g.key).again();
        wantPics(g.key, ...now.current.db.filter(d => near(d).includes(g.key)));
        sendShelf([g.key]);
      } else if (m.type === 'read') {
        const id = str(m.id, 60),
          d = id && isOn && outWorks(now.current.db).find(x => x.pub.id === id);
        readers.current.set(g.key, d ? id : '');
        if (id) host.send(g.key, {
          type: 'book',
          id,
          book: d ? toBook(d, rule) : null
        });
      } else if (m.type === 'say') {
        const d = isOn && outWorks(now.current.db).find(x => x.pub.id === m.book);
        if (!d) {
          host.send(g.key, {
            type: 'said',
            id: m.id,
            how: 'no'
          });
          return;
        }
        const r = addVoice(d, {
          id: m.id,
          text: m.text,
          ...writerOf(now.current.db, g.key, m.name),
          from: g.key
        }, rule);
        if (r.d) {
          setOne(r.d);
          if (r.how === 'shown') spread(r.d);
        }
        host.send(g.key, {
          type: 'said',
          id: m.id,
          how: r.how
        });
      } else if (m.type === 'got') {
        const d = now.current.db.find(x => (x.sourceId || x.id) === m.id && near(x).includes(g.key));
        if (d) setDb(upsert(now.current.db, {
          ...d,
          gotAt: Date.now()
        }), true);
      }
    }
  });
  const live = useMemo(() => new Set(db.filter(d => near(d).some(key => host.has(key))).map(d => d.id)), [db, guests]),
    linked = useMemo(() => new Set(guests.map(g => g.key)), [guests]);
  useEffect(() => {
    for (const [key, m] of mails.current) if (!linked.has(key)) {
      m.stop();
      mails.current.delete(key);
      readers.current.delete(key);
      for (const [work, o] of owed.current) if (o.key === key) owed.current.delete(work);
    }
  }, [linked]);
  const shelfSign = useMemo(() => JSON.stringify([isOn, rule, isOn ? outWorks(db).map(d => ({
      ...cardOf(d, rule),
      voices: 0,
      content: d.content
    })) : 0]), [db, rule, isOn]),
    sentSign = useRef(shelfSign);
  useEffect(() => {
    if (sentSign.current === shelfSign) return undefined;
    const t = setTimeout(() => {
      sentSign.current = shelfSign;
      sendShelf(host.guests.keys());
      for (const g of host.guests.values()) {
        const id = readers.current.get(g.key),
          d = id && isOn && outWorks(now.current.db).find(x => x.pub.id === id);
        if (id) host.send(g.key, {
          type: 'book',
          id,
          book: d ? toBook(d, rule) : null
        });
      }
    }, 200);
    return () => clearTimeout(t);
  }, [shelfSign]);
  const giveClass = info => {
    setKlass(info);
    save(CLASS_KEY, info);
    const n = host.all({
      type: 'room',
      v: LINK_VERSION,
      ...info
    });
    toast(!info.theme && !info.goal && !info.paper ? '配るのをやめました' : n ? `${n}人に配りました` : 'つながった児童に、これから配ります');
  };
  const counts = useMemo(() => {
    const c = {
      all: db.length,
      submitted: 0,
      rework: 0,
      completed: 0,
      draft: 0
    };
    for (const d of db) c[listOf(d)]++;
    return c;
  }, [db]);
  const classes = useMemo(() => Array.from(new Set(db.map(d => d.class.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ja', {
    numeric: true
  })), [db]);
  const day = (v, end) => {
    const t = v ? new Date(`${v}T${end ? '23:59:59.999' : '00:00:00'}`).getTime() : NaN;
    return Number.isNaN(t) ? null : t;
  };
  const rows = useMemo(() => {
    const word = q.trim().toLowerCase(),
      from = day(only.from),
      to = day(only.to, true);
    return db.filter(d => (tab === 'all' || listOf(d) === tab) && (!only.klass || d.class.trim() === only.klass) && (from === null || (d.updatedTimestamp || 0) >= from) && (to === null || (d.updatedTimestamp || Infinity) <= to) && (!word || `${d.name}\n${d.class}\n${d.title}\n${d.content}`.toLowerCase().includes(word))).sort(SORTS[only.sort][1]);
  }, [db, tab, q, only]);
  const filtered = !!(only.klass || only.from || only.to);
  const picked = [...rows, ...db.filter(d => !rows.includes(d))].filter(d => checked.has(d.id));
  const rewritten = d => {
    const b = d.correction || d.returnedText ? lastSeenText(d) : '';
    return !!b && b !== d.content;
  };
  const changed = useMemo(() => Object.fromEntries(db.map(d => [d.id, rewritten(d)])), [db]);
  const cur = db.find(d => d.id === sel) || null;
  const marks = useMemo(() => cur ? marksOf(cur) : NONE, [cur && cur.correction, cur && cur.content]);
  const choose = id => {
    const d = get(id);
    closePen();
    setSel(id);
    setOn(null);
    setSide('paper');
    setDetail(true);
    setBookAt(0);
    if (d) setView(v => listOf(d) === 'submitted' && rewritten(d) && d.returnedAt ? 'diff' : v === 'book' ? 'book' : 'paper');
  };
  const move = step => {
    const i = rows.findIndex(d => d.id === sel),
      next = rows[i < 0 ? 0 : i + step];
    if (next) choose(next.id);
  };
  useEffect(() => {
    if (!hidden && mid && !cur && rows.length) {
      setSel(rows[0].id);
      setView(changed[rows[0].id] && rows[0].returnedAt ? 'diff' : 'paper');
    }
  }, [hidden, mid, rows, cur]);
  useEffect(() => {
    if (hidden) return undefined;
    const t = setInterval(() => tick(n => n + 1), 30000);
    return () => clearInterval(t);
  }, [hidden]);
  const setMarks = (id, change) => {
    const d = get(id);
    if (!d) return;
    const next = editMarks(d, marksOf(d), change);
    setOne(next);
    tell(next);
  };
  useLayoutEffect(() => {
    if (!pen || !cur || pen.base === cur.content) return;
    const text = cur.content,
      [x] = getAdjustedCorrections(pen.base, text, [{
        start: pen.start,
        end: pen.end
      }]),
      start = Math.min(x.start, Math.max(0, text.length - 1));
    setPen({
      ...pen,
      start,
      end: Math.max(x.end, Math.min(text.length, start + 1)),
      base: text
    });
  }, [pen, cur && cur.content]);
  penNow.current = {
    pen,
    marks
  };
  const closePen = () => {
    const {
      pen: back,
      marks: all
    } = penNow.current;
    if (!back) return;
    const text = back.text.trim(),
      old = all.find(m => m.id === back.id);
    setPen(null);
    penNow.current = {
      pen: null,
      marks: all
    };
    if (text && !(old && cleanComment(old.comment).trim() === text)) toast('書きかけの赤ペンを閉じました', 'info', {
      label: 'もどす',
      run: () => {
        if (!get(back.work)) return;
        closePen();
        setSel(back.work);
        setView('paper');
        setSide('paper');
        setDetail(true);
        setPen(back);
      }
    });
  };
  const savePen = () => {
    const c = pen.text.trim();
    if (!cur || !c) return;
    if (marks.some(m => m.id === pen.id)) setMarks(cur.id, items => items.map(x => x.id === pen.id ? {
      ...x,
      start: pen.start,
      end: pen.end,
      kind: pen.kind,
      comment: c,
      originalText: cur.content.slice(pen.start, pen.end),
      status: 'active'
    } : x));else {
      const id = uuid();
      setMarks(cur.id, items => [...items, {
        id,
        start: pen.start,
        end: pen.end,
        kind: pen.kind,
        comment: c,
        originalText: cur.content.slice(pen.start, pen.end),
        status: 'active'
      }]);
      setOn(id);
    }
    setPen(null);
  };
  const deletePen = () => {
    const id = cur.id,
      gone = marks.find(m => m.id === pen.id);
    setMarks(id, items => items.filter(x => x.id !== pen.id));
    setPen(null);
    setOn(null);
    toast('赤ペンを消しました', 'success', {
      label: 'もどす',
      run: () => setMarks(id, items => [...items, gone])
    });
  };
  const editPen = m => {
    closePen();
    setOn(m.id);
    setView('paper');
    setSide('paper');
    setPen({
      work: cur.id,
      id: m.id,
      start: m.start,
      end: m.end,
      kind: m.kind,
      text: cleanComment(m.comment),
      base: cur.content
    });
  };
  const changePen = v => setPen(p => ({
    ...p,
    ...v
  }));
  const keepPhrase = (kind, w) => {
    const n = {
      ...phrases,
      [kind]: [w, ...phrases[kind]].slice(0, 40)
    };
    setPhrases(n);
    save(PHRASES_KEY, n);
    toast('いつもの言葉に加えました');
  };
  const touch = (id, patch) => {
    const d = get(id);
    if (d) setOne({
      ...d,
      ...patch,
      teacherAt: touchTime(d)
    });
  };
  const give = (ids, status) => {
    let got = 0,
      shown = 0;
    const list = now.current.db.map(d => {
      if (!ids.includes(d.id)) return d;
      const x = giveBack(d, status, marksOf(d));
      if (isOut(x) && !isOut(d)) shown++;
      return x;
    });
    const ok = setDb(list);
    for (const d of list) if (ids.includes(d.id) && tell(d, true)) got++;
    const what = status === 'completed' ? '「完了」にしました' : '「再提出」で返しました',
      far = ids.length - got;
    const next = ids.length === 1 && rows.filter(d => d.id !== ids[0])[Math.min(Math.max(0, rows.findIndex(d => d.id === ids[0])), rows.length - 2)];
    toast(`${ids.length > 1 ? `${ids.length}件を` : ''}${what}${shown ? '。本だなにも、また出ました' : ''}${far ? `。${ids.length > 1 ? `${far}件は、` : ''}児童がつながったときに届きます` : ''}${ok ? '' : '。ただし、この端末にはしまえていません'}`, ok ? 'success' : 'error', next ? {
      label: 'つぎの作品',
      run: () => choose(next.id)
    } : undefined);
  };
  const giveMany = async status => {
    const name = status === 'completed' ? '完了' : '再提出';
    if (await ask({
      title: `まとめて「${name}」にしますか？`,
      text: `選んだ ${picked.length}件を「${name}」にして、児童に返します。`,
      yes: `「${name}」にする`,
      no: 'やめる',
      tone: status === 'completed' ? 'good' : 'red'
    })) {
      give(picked.map(d => d.id), status);
      setChecked(new Set());
    }
  };
  const remove = async list => {
    if (!list.length || !(await ask({
      title: list.length > 1 ? `${list.length}件の作品を消しますか？` : 'この作品を消しますか？',
      text: `この端末の一覧から消します。児童の端末にある作品は消えません。${list.length > 1 ? '' : `\n「${list[0].title || '無題'}」${list[0].name}`}`,
      yes: '消す',
      no: 'やめる',
      tone: 'red'
    }))) return;
    const ids = new Set(list.map(d => d.id));
    setDb(now.current.db.filter(d => !ids.has(d.id)));
    setChecked(new Set());
    if (ids.has(sel)) {
      setPen(null);
      setSel(null);
      setDetail(false);
    }
    toast(`${list.length}件を消しました`, 'success', {
      label: 'もどす',
      run: () => setDb([...list, ...now.current.db.filter(d => !ids.has(d.id))])
    });
  };
  const exportWork = async d => {
    await savePack(`${d.name || '名前なし'}_${d.title || '作文'}_赤ペン.json`, {
      kind: 'work'
    }, {
      drafts: [forStudent(d, rule.names)]
    });
    toast('児童に渡すファイルを保存しました。児童は「作品」の「ファイルを開く」で読みこめます。');
  };
  const backup = async list => {
    const lost = await savePack(`出版社Pro_控え_${today()}.json`, {
      kind: 'backup',
      phrases,
      rule
    }, {
      drafts: list
    });
    toast(`${list.length}件の作品を、ファイルに保存しました${lost ? `（絵が ${lost}枚 見つからず、入っていません）` : ''}`, lost ? 'error' : 'success');
  };
  const takeFiles = async list => {
    const isWork = d => typeof d.content === 'string',
      packs = await openPacks(list);
    let all = now.current.db,
      added = 0,
      renewed = 0,
      bad = 0,
      same = 0,
      libs = 0,
      first = null,
      ruled = false;
    const works = [];
    for (const {
      pack
    } of packs) {
      const head = pack && pack.head || {},
        data = pack && pack.data || {},
        drafts = pack ? pack.drafts.filter(isWork) : [];
      const many = Array.isArray(data.drafts),
        kid = (head.kind || data.kind) === 'work' && (many || drafts.length > 1);
      if (head.kind === 'backup' || many || kid) {
        const r = mergeLists(all, drafts.filter(d => !(kid && d.deletedAt)).map(kid ? x => admitWork(x) : admitDraft), kid);
        all = r.list;
        added += r.added;
        renewed += r.renewed;
        same += r.same;
        const said = head.phrases || data.phrases;
        if (said && typeof said === 'object') {
          const n = {};
          for (const [k] of KINDS) n[k] = Array.from(new Set([...phrases[k], ...(Array.isArray(said[k]) ? said[k].filter(x => typeof x === 'string').map(x => x.slice(0, 300)) : [])])).slice(0, 40);
          setPhrases(n);
          save(PHRASES_KEY, n);
        }
        if (head.rule && load(LIBRARY_KEY, null) === null) {
          const r1 = normalizeLibraryRule(head.rule);
          changeRule({
            ...r1,
            say: r1.say === 'now' ? 'check' : r1.say
          });
          ruled = true;
        }
      } else if (drafts.length) works.push(...drafts.map(x => admitWork(x)));else if (head.kind === 'library') libs++;else bad++;
    }
    for (const w of works) {
      const d = claim(all, w),
        mine = all.find(x => x.id === d.id),
        next = fromFile(mine, d);
      first = first || next.id;
      if (next === mine) {
        same++;
        continue;
      }
      all = upsert(all, next);
      if (mine) renewed++;else added++;
    }
    if (added + renewed) setDb(all);
    const lost = packs.reduce((n, x) => n + (x.pack && x.pack.head.kind !== 'library' ? x.lost : 0), 0);
    const notes = [same && `${same}件は、この端末にあるもののほうが新しいか同じなので、そのままにしました`, ruled && '本だなの決まりも、控えのものにしました', bad && `${bad}個のファイルは読めませんでした`, libs && '学級文庫のファイルは、児童の画面の「本だな」で読みこみます', packs.some(x => x.full) && 'この端末がいっぱいで、絵をぜんぶはしまえませんでした', lost && `絵が ${lost}枚、ファイルに入っていませんでした`].filter(Boolean).join('。');
    toast(added + renewed ? `${added}件を加え、${renewed}件を新しくしました${notes ? `（${notes}）` : ''}` : notes || '読みこめる作品がありませんでした', added + renewed ? lost || packs.some(x => x.full) ? 'error' : 'success' : same || libs ? 'info' : 'error');
    if (works.length === 1) choose(first);
  };
  const addSamples = async () => {
    setOpen(null);
    const list = sampleDrafts(await samplePics(r => PICS.add(r)));
    setDb([...list, ...now.current.db.filter(d => !d.sample)]);
    setTab('all');
    choose('sample-1');
    toast('おためし用の作品を 3つ入れました。赤ペンや「本だな」をためせます。');
  };
  const sheet = {
    ...settings,
    ...(klass.paper || {})
  };
  const printWorks = (list, opt = {}) => {
    if (list.length) print({
      drafts: list,
      settings: sheet,
      opt
    });
  };
  printTarget.current.teacher = () => cur ? {
    drafts: [cur],
    settings: sheet,
    opt: {
      book: view === 'book'
    }
  } : null;
  const allPicked = rows.length > 0 && rows.every(d => checked.has(d.id));
  const pickAll = () => setChecked(c => {
    const n = new Set(c);
    for (const d of rows) if (allPicked) n.delete(d.id);else n.add(d.id);
    return n;
  });
  const keys = useRef(null);
  keys.current = e => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (modalStack.length || open === 'board' || open === 'show' || open === 'shelf' || document.querySelector('[role="menu"]')) return;
    if (pen && e.key !== 'Escape') return;
    const k = e.key === '?' ? '?' : e.key.toLowerCase(),
      S = e.shiftKey,
      does = {
        '?': () => setOpen('keys'),
        s: () => !S && pickAll(),
        arrowup: () => move(-1),
        arrowdown: () => move(1),
        escape: () => {
          closePen();
          setOn(null);
        },
        p: () => S ? printWorks(picked) : cur && printWorks([cur], {
          book: view === 'book'
        }),
        c: () => !S && cur && give([cur.id], 'completed'),
        r: () => !S && cur && give([cur.id], 'rework'),
        v: () => setView(v => ({
          paper: 'diff',
          diff: 'book',
          book: 'paper'
        })[v]),
        b: () => !S && setOpen('shelf')
      };
    if (does[k]) {
      e.preventDefault();
      does[k]();
    }
  };
  useEffect(() => {
    if (hidden) return undefined;
    const on1 = e => keys.current(e);
    window.addEventListener('keydown', on1);
    return () => window.removeEventListener('keydown', on1);
  }, [hidden]);
  const flush = useRef(null);
  flush.current = () => {
    drain();
    keepNow();
  };
  useEffect(() => {
    const bye = () => flush.current(),
      away = () => {
        if (document.visibilityState === 'hidden') flush.current();
      };
    window.addEventListener('pagehide', bye);
    document.addEventListener('visibilitychange', away);
    return () => {
      window.removeEventListener('pagehide', bye);
      document.removeEventListener('visibilitychange', away);
    };
  }, []);
  if (hidden) return null;
  const paper = {
    ...sheet,
    ...(cur && cur.paper || {})
  };
  const editor = pen && cur && React.createElement(MarkEditor, {
    wide: wide,
    pen: pen,
    onChange: changePen,
    content: cur.content,
    phrases: phrases,
    onKeepPhrase: keepPhrase,
    onSave: savePen,
    onCancel: closePen,
    onDelete: deletePen
  });
  const size = cur && sheetsOf(parseGenkoPaper(cur.title, cur.class, cur.name, cur.content, paper).used, linesPerPageOf(paper.charsPerLine));
  const sent = !cur ? null : isReturned(cur) ? React.createElement(React.Fragment, null, React.createElement("i", {
    className: `bi ${cur.gotAt ? 'bi-check-circle-fill text-emerald-700' : 'bi-send'} mr-1`,
    "aria-hidden": "true"
  }), ago(cur.returnedAt || cur.updatedTimestamp), "\u306B\u8FD4\u3057\u307E\u3057\u305F", cur.gotAt ? '（児童に届いています）' : live.has(cur.id) ? '' : '（つながったときに届きます）') : listOf(cur) === 'draft' ? React.createElement(React.Fragment, null, React.createElement("i", {
    className: "bi bi-pencil mr-1",
    "aria-hidden": "true"
  }), "\u5150\u7AE5\u304C\u66F8\u3044\u3066\u3044\u308B\u9014\u4E2D\u3067\u3059\uFF08", ago(cur.updatedTimestamp), "\uFF09") : null;
  const roomItems = [{
    icon: 'bi-fullscreen',
    text: '大きく映す',
    run: () => setOpen('board')
  }, {
    icon: 'bi-link-45deg',
    text: 'つなぐためのリンクをコピー',
    run: async () => toast((await copyText(roomLink(room.code))) ? 'リンクをコピーしました。クラスルームなどに貼れます' : 'コピーできませんでした')
  }, {
    icon: 'bi-megaphone',
    text: 'クラスへ配る（お題・めあて・用紙）',
    run: () => setOpen('class')
  }, {
    icon: 'bi-x-circle',
    text: '部屋を閉じる',
    tone: 'danger',
    run: async () => {
      if (await ask({
        title: '部屋を閉じますか？',
        text: '児童とのつながりが切れます。届いた作品は、この端末に残ります。',
        yes: '閉じる',
        no: 'やめる',
        tone: 'red'
      })) closeRoom();
    }
  }];
  const startRoom = () => {
      openRoom();
      setOpen('board');
    },
    stopRoom = () => {
      closeRoom();
      setOpen(null);
    };
  const openingItems = [{
    icon: 'bi-fullscreen',
    text: '大きく映す',
    run: () => setOpen('board')
  }, {
    icon: 'bi-x-circle',
    text: '開くのをやめる',
    tone: 'danger',
    run: stopRoom
  }];
  const workItems = cur && [{
    icon: 'bi-printer',
    text: '印刷（作文だけ）',
    run: () => printWorks([cur])
  }, {
    icon: 'bi-printer-fill',
    text: '印刷（赤ペンとコメントもつける）',
    run: () => printWorks([cur], {
      marks: true
    })
  }, {
    icon: 'bi-book',
    text: '印刷（本の形）',
    run: () => printWorks([cur], {
      book: true
    })
  }, {
    icon: 'bi-easel',
    text: '大きく映す（名前なし）',
    run: () => setOpen('show')
  }, {
    icon: 'bi-arrows-fullscreen',
    text: '本で読む・感想を見る',
    run: () => setReading(cur.id)
  }, {
    icon: 'bi-download',
    text: '児童に渡すファイルにする',
    run: () => exportWork(cur)
  }, {
    icon: 'bi-copy',
    text: '文をコピーする',
    run: async () => toast((await copyText(`${cur.title}\n${cur.content}`)) ? '文をコピーしました' : 'コピーできませんでした')
  }, shelfState(cur) === 'again' && {
    icon: 'bi-x-circle',
    text: '本だなからはずす',
    run: () => putOut([cur], false)
  }, {
    icon: 'bi-trash3',
    text: '一覧から消す',
    tone: 'danger',
    run: () => remove([cur])
  }];
  const guide = React.createElement("div", {
    className: "m-auto max-w-lg text-center"
  }, React.createElement("h2", {
    className: "text-xl font-bold text-slate-900"
  }, "\u306F\u3058\u3081\u3066\u306E\u65B9\u3078"), React.createElement("ol", {
    className: "mt-4 space-y-2 text-left text-slate-800 leading-relaxed list-decimal pl-6"
  }, React.createElement("li", null, "\u300C\u90E8\u5C4B\u3092\u958B\u304F\u300D\u3092\u62BC\u3059\u3068\u3001", React.createElement("b", null, "\u3042\u3044\u3053\u3068\u3070"), "\u304C\u51FA\u307E\u3059\u3002"), React.createElement("li", null, "\u5150\u7AE5\u306F\u300C\u5148\u751F\u3068 \u3064\u306A\u3050\u300D\u3092\u62BC\u3057\u3066\u3001\u3042\u3044\u3053\u3068\u3070\u3092\u5165\u308C\u307E\u3059\u3002"), React.createElement("li", null, "\u5150\u7AE5\u304C\u300C\u63D0\u51FA\u3059\u308B\u300D\u3092\u62BC\u3059\u3068\u3001\u3053\u3053\u306B\u4F5C\u54C1\u304C\u306A\u3089\u3073\u307E\u3059\u3002\u539F\u7A3F\u7528\u7D19\u306E\u5B57\u3092\u306A\u305E\u308B\u3068\u3001\u8D64\u30DA\u30F3\u3092\u5165\u308C\u3089\u308C\u307E\u3059\u3002"), React.createElement("li", null, "\u300C\u672C\u3060\u306A\u306B\u51FA\u3059\u300D\u3067\u4F5C\u54C1\u3092\u51FA\u3057\u3001\u300C\u672C\u3060\u306A\u300D\u3092\u3072\u3089\u304F\u3068\u3001\u5150\u7AE5\u304C\u304A\u305F\u304C\u3044\u306E\u672C\u3092\u8AAD\u3093\u3067\u3001\u611F\u60F3\u3092\u66F8\u3051\u307E\u3059\u3002")), React.createElement("div", {
    className: "mt-5 flex flex-wrap justify-center gap-2"
  }, room.state === 'off' && React.createElement(Btn, {
    tone: "red",
    icon: "bi-broadcast",
    onClick: startRoom
  }, "\u90E8\u5C4B\u3092\u958B\u304F"), React.createElement(Btn, {
    icon: "bi-journal-text",
    onClick: addSamples
  }, "\u304A\u305F\u3081\u3057\u7528\u306E\u4F5C\u54C1\u3067\u305F\u3081\u3059"), React.createElement(Btn, {
    icon: "bi-file-earmark-arrow-up",
    onClick: () => files.current.click()
  }, "\u5150\u7AE5\u306E\u30D5\u30A1\u30A4\u30EB\u3092\u8AAD\u307F\u3053\u3080")));
  const readingWork = reading && db.find(d => d.id === reading);
  const showList = mid || !detail || !cur,
    showWork = mid || detail && cur;
  return React.createElement("div", {
    className: "teacher flex-1 min-h-0 flex flex-col"
  }, React.createElement("header", {
    className: "shrink-0 flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 h-14 bg-white border-b-[3px] border-rose-700 kb-hide"
  }, React.createElement("h1", {
    className: "flex items-center gap-2 min-w-0 font-bold text-rose-800 mr-auto"
  }, React.createElement("span", {
    className: `shrink-0 w-9 h-9 rounded-xl bg-rose-700 text-white text-xl flex items-center justify-center ${tiny && room.state !== 'off' ? 'hidden' : ''}`
  }, React.createElement("i", {
    className: "bi bi-person-gear",
    "aria-hidden": "true"
  })), React.createElement("span", {
    className: "truncate text-lg max-sm:sr-only"
  }, "\u5148\u751F\u7528", React.createElement("span", {
    className: "max-lg:hidden"
  }, "\u3000\u30AA\u30F3\u30E9\u30A4\u30F3\u51FA\u7248\u793E"))), room.state === 'off' ? React.createElement(Btn, {
    tone: "red",
    icon: "bi-broadcast",
    onClick: startRoom
  }, "\u90E8\u5C4B\u3092\u958B\u304F") : room.state === 'opening' ? React.createElement(Menu, {
    label: room.why ? '部屋を開けていません' : '部屋を開いています',
    icon: room.why ? 'bi-exclamation-triangle-fill' : 'bi-arrow-repeat animate-spin',
    items: openingItems
  }, room.why ? '開けていません' : '開いています…') : React.createElement(Menu, {
    label: `開いている部屋。あいことば ${formatRoomCode(room.code)}、${guests.length}人`,
    icon: tiny ? null : 'bi-broadcast',
    items: roomItems
  }, React.createElement("span", {
    className: `font-mono whitespace-nowrap ${tiny ? '' : 'text-lg tracking-wide'}`
  }, formatRoomCode(room.code)), React.createElement("span", {
    className: "ml-2 whitespace-nowrap text-emerald-800"
  }, React.createElement("i", {
    className: "bi bi-people-fill",
    "aria-hidden": "true"
  }), " ", guests.length, "\u4EBA")), React.createElement(Btn, {
    tone: "shelf",
    icon: "bi-collection-fill",
    label: `みんなの本だな${waiting.length ? `。たしかめを待っている感想が ${waiting.length}件あります` : ''}`,
    onClick: () => setOpen('shelf'),
    className: "relative"
  }, mid ? React.createElement(React.Fragment, null, "\u672C\u3060\u306A", isOn && React.createElement("span", {
    className: "max-lg:hidden"
  }, "\uFF08\u3072\u3089\u3044\u3066\u3044\u307E\u3059\uFF09")) : null, waiting.length > 0 && React.createElement("b", {
    className: "absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full bg-rose-700 text-white text-xs flex items-center justify-center",
    "aria-hidden": "true"
  }, waiting.length)), mid ? React.createElement(React.Fragment, null, React.createElement(Btn, {
    tone: "ghost",
    icon: "bi-gear",
    onClick: () => setOpen('settings')
  }, "\u8A2D\u5B9A"), React.createElement(Btn, {
    icon: "bi-pencil-square",
    onClick: goStudent
  }, "\u5150\u7AE5\u306E\u753B\u9762\u3078")) : React.createElement(Menu, {
    label: "\u30E1\u30CB\u30E5\u30FC",
    icon: "bi-list",
    tone: "ghost",
    className: "text-2xl !px-0",
    items: [{
      icon: 'bi-gear',
      text: '設定',
      run: () => setOpen('settings')
    }, {
      icon: 'bi-pencil-square',
      text: '児童の画面へ',
      run: goStudent
    }]
  })), s.full && React.createElement(FullBar, {
    text: "\u3053\u306E\u7AEF\u672B\u306B\u3057\u307E\u3048\u3066\u3044\u307E\u305B\u3093\u3002\u9589\u3058\u308B\u524D\u306B\u63A7\u3048\u3092\u3068\u3063\u3066\u3001\u4F5C\u54C1\u3092\u3078\u3089\u3057\u3066\u304F\u3060\u3055\u3044\u3002"
  }, React.createElement(Btn, {
    tone: "red",
    icon: "bi-download",
    onClick: () => backup(now.current.db)
  }, "\u63A7\u3048\u3092\u3068\u308B"), counts.completed > 0 && React.createElement(Btn, {
    icon: "bi-check2-square",
    className: "max-sm:!hidden",
    onClick: () => {
      setTab('completed');
      setDetail(false);
      setChecked(new Set(db.filter(d => d.status === 'completed').map(d => d.id)));
    }
  }, "\u5B8C\u4E86\u3057\u305F\u4F5C\u54C1\u3092\u9078\u3076")), React.createElement("main", {
    className: "flex-1 min-h-0 flex"
  }, showList && React.createElement("section", {
    "aria-label": "\u4F5C\u54C1\u306E\u4E00\u89A7",
    className: `flex flex-col min-h-0 bg-white ${mid ? 'w-[300px] shrink-0 border-r border-slate-300' : 'flex-1'}`
  }, React.createElement("div", {
    className: `flex-1 min-h-0 ${low || more && !mid ? 'overflow-y-auto' : 'flex flex-col'}`
  }, React.createElement("div", {
    className: "shrink-0 p-2 space-y-2 border-b border-slate-300 bg-slate-50"
  }, React.createElement("div", {
    role: "tablist",
    "aria-label": "\u4F5C\u54C1\u306E\u72B6\u614B",
    className: "flex flex-wrap gap-1"
  }, LISTS.map(([v, t]) => React.createElement("button", {
    key: v,
    type: "button",
    role: "tab",
    "aria-selected": tab === v,
    onClick: () => setTab(v),
    className: `min-h-[48px] px-2.5 rounded-xl border text-sm font-bold whitespace-nowrap ${tab === v ? 'bg-rose-700 border-rose-700 text-white' : 'bg-white border-slate-300 text-slate-700 hover:bg-rose-50'}`
  }, t, " ", counts[v]))), React.createElement("div", {
    className: "flex gap-1.5"
  }, React.createElement("input", {
    type: "search",
    value: q,
    onChange: e => setQ(e.target.value),
    placeholder: "\u540D\u524D\u30FB\u984C\u540D\u30FB\u672C\u6587",
    "aria-label": "\u4F5C\u54C1\u3092\u3055\u304C\u3059",
    className: "field flex-1 min-w-0"
  }), React.createElement(Btn, {
    icon: "bi-funnel",
    label: "\u306A\u3089\u3079\u65B9\u30FB\u3057\u307C\u308A\u3053\u307F",
    "aria-expanded": more,
    onClick: () => setMore(v => !v),
    className: filtered ? '!border-rose-700 !text-rose-800' : ''
  })), more && React.createElement("div", {
    className: "grid gap-1.5 min-[560px]:max-md:grid-cols-2 min-[560px]:max-md:gap-x-4 text-sm font-bold text-slate-800"
  }, React.createElement("label", {
    className: "flex items-center gap-2"
  }, React.createElement("span", {
    className: "w-20 shrink-0"
  }, "\u306A\u3089\u3079\u65B9"), React.createElement("select", {
    value: only.sort,
    onChange: e => setOnly({
      ...only,
      sort: e.target.value
    }),
    className: "field flex-1 min-w-0"
  }, Object.entries(SORTS).map(([v, [t]]) => React.createElement("option", {
    key: v,
    value: v
  }, t)))), classes.length > 0 && React.createElement("label", {
    className: "flex items-center gap-2"
  }, React.createElement("span", {
    className: "w-20 shrink-0"
  }, "\u5B66\u7D1A"), React.createElement("select", {
    value: only.klass,
    onChange: e => setOnly({
      ...only,
      klass: e.target.value
    }),
    className: "field flex-1 min-w-0"
  }, React.createElement("option", {
    value: ""
  }, "\u3059\u3079\u3066\u306E\u5B66\u7D1A"), classes.map(c => React.createElement("option", {
    key: c,
    value: c
  }, c)))), React.createElement("label", {
    className: "flex items-center gap-2"
  }, React.createElement("span", {
    className: "w-20 shrink-0"
  }, "\u3053\u306E\u65E5\u304B\u3089"), React.createElement("input", {
    type: "date",
    value: only.from,
    onChange: e => setOnly({
      ...only,
      from: e.target.value
    }),
    className: "field flex-1 min-w-0"
  })), React.createElement("label", {
    className: "flex items-center gap-2"
  }, React.createElement("span", {
    className: "w-20 shrink-0"
  }, "\u3053\u306E\u65E5\u307E\u3067"), React.createElement("input", {
    type: "date",
    value: only.to,
    onChange: e => setOnly({
      ...only,
      to: e.target.value
    }),
    className: "field flex-1 min-w-0"
  })), filtered && React.createElement(Btn, {
    onClick: () => setOnly({
      klass: '',
      sort: only.sort,
      from: '',
      to: ''
    }),
    className: "min-[560px]:max-md:col-span-2"
  }, "\u3057\u307C\u308A\u3053\u307F\u3092\u3084\u3081\u308B"))), React.createElement("ul", {
    className: low || more && !mid ? '' : 'flex-1 min-h-0 overflow-y-auto'
  }, rows.length === 0 && React.createElement("li", {
    className: "p-5 text-center text-slate-700 leading-relaxed"
  }, !mid && !db.length ? guide : q || filtered ? '見つかりませんでした' : LISTS.find(x => x[0] === tab)[2]), rows.map(d => React.createElement("li", {
    key: d.id,
    "aria-current": sel === d.id,
    className: `flex items-stretch border-b border-slate-200 border-l-4 ${sel === d.id && mid ? 'bg-rose-50 border-l-rose-700' : 'border-l-transparent'}`
  }, React.createElement("label", {
    className: "shrink-0 w-12 flex items-center justify-center cursor-pointer"
  }, React.createElement("input", {
    type: "checkbox",
    checked: checked.has(d.id),
    onChange: () => setChecked(c => {
      const n = new Set(c);
      if (!n.delete(d.id)) n.add(d.id);
      return n;
    }),
    "aria-label": `${d.name || '名前なし'}の作品を選ぶ`,
    className: "w-5 h-5 accent-rose-700 cursor-pointer"
  })), React.createElement("button", {
    type: "button",
    onClick: () => choose(d.id),
    className: "flex-1 min-w-0 py-2 pr-2 text-left hover:bg-rose-50/60"
  }, React.createElement("span", {
    className: "flex items-center gap-1.5"
  }, live.has(d.id) && React.createElement("i", {
    className: "shrink-0 w-2.5 h-2.5 rounded-full bg-emerald-600",
    role: "img",
    "aria-label": "\u3064\u306A\u304C\u3063\u3066\u3044\u307E\u3059"
  }), React.createElement("b", {
    className: "min-w-0 truncate text-slate-900"
  }, d.name || '名前なし'), React.createElement("span", {
    className: "shrink-0 max-w-[6rem] truncate text-sm text-slate-600"
  }, d.class), React.createElement("span", {
    className: "ml-auto shrink-0"
  }, tab === 'all' ? React.createElement(StatusChip, {
    draft: d,
    plain: true
  }) : React.createElement("span", {
    className: "text-xs text-slate-600"
  }, ago(d.updatedTimestamp)))), React.createElement("span", {
    className: "flex items-center gap-2 text-sm text-slate-700"
  }, React.createElement("span", {
    className: "min-w-0 truncate flex-1"
  }, d.title || '（無題）'), d.pub && React.createElement("i", {
    className: `shrink-0 bi bi-collection-fill ${SHELF_LOOK[shelfState(d)][1]}`,
    role: "img",
    "aria-label": SHELF_LOOK[shelfState(d)][0],
    title: SHELF_LOOK[shelfState(d)][0]
  }), d.pics && React.createElement("span", {
    className: "shrink-0 text-xs text-slate-600"
  }, React.createElement("i", {
    className: "bi bi-image",
    role: "img",
    "aria-label": "\u3055\u3057\u7D75"
  }), " ", d.pics.length), changed[d.id] && React.createElement("span", {
    className: "shrink-0 text-blue-800 font-bold text-xs"
  }, React.createElement("i", {
    className: "bi bi-file-diff",
    "aria-hidden": "true"
  }), " \u66F8\u304D\u76F4\u3057"), React.createElement("span", {
    className: "shrink-0 text-xs text-slate-600"
  }, countChars(d.content), "\u5B57"))))))), rows.length > 0 && React.createElement("div", {
    className: "shrink-0 p-2 border-t border-slate-300 bg-slate-50 flex flex-wrap items-center gap-1.5"
  }, React.createElement("label", {
    className: "flex items-center gap-2 min-h-[48px] pl-2 pr-1 text-sm font-bold text-slate-800 cursor-pointer"
  }, React.createElement("input", {
    type: "checkbox",
    checked: allPicked,
    onChange: pickAll,
    className: "w-5 h-5 accent-rose-700"
  }), picked.length ? `${picked.length}件` : 'ぜんぶ選ぶ'), picked.length > 0 && React.createElement(React.Fragment, null, React.createElement(Btn, {
    tone: "shelf",
    icon: "bi-collection-fill",
    disabled: !picked.some(d => canPut(d) && !isOut(d)),
    onClick: () => putOut(picked),
    className: "ml-auto text-sm"
  }, "\u672C\u3060\u306A\u306B\u51FA\u3059"), React.createElement(Menu, {
    label: "\u9078\u3093\u3060\u4F5C\u54C1\u3092\u307E\u3068\u3081\u3066",
    items: [{
      icon: 'bi-check-lg',
      text: 'まとめて「完了」にする',
      run: () => giveMany('completed')
    }, {
      icon: 'bi-arrow-return-left',
      text: 'まとめて「再提出」で返す',
      run: () => giveMany('rework')
    }, {
      icon: 'bi-printer',
      text: '印刷（作文だけ）',
      run: () => printWorks(picked)
    }, {
      icon: 'bi-printer-fill',
      text: '印刷（赤ペンとコメントもつける）',
      run: () => printWorks(picked, {
        marks: true
      })
    }, {
      icon: 'bi-journal-bookmark',
      text: '文集にして印刷（もくじつき）',
      run: () => printWorks(picked, {
        index: true
      })
    }, {
      icon: 'bi-book',
      text: '本の形で印刷',
      run: () => printWorks(picked, {
        book: true
      })
    }, {
      icon: 'bi-x-circle',
      text: '本だなからはずす',
      off: !picked.some(d => d.pub),
      run: () => putOut(picked, false)
    }, {
      icon: 'bi-download',
      text: 'ファイルに保存する',
      run: () => backup(picked)
    }, {
      icon: 'bi-trash3',
      text: '一覧から消す',
      tone: 'danger',
      run: () => remove(picked)
    }]
  })))), showWork && (cur ? React.createElement(Guard, {
    key: cur.id,
    instead: React.createElement("section", {
      className: "flex-1 min-w-0 p-6 flex"
    }, React.createElement("div", {
      className: "m-auto text-center"
    }, React.createElement("p", {
      role: "alert",
      className: "font-bold text-slate-900 leading-relaxed"
    }, "\u3053\u306E\u4F5C\u54C1\u3092\u3001\u3046\u307E\u304F\u51FA\u305B\u307E\u305B\u3093\u3067\u3057\u305F\u3002", React.createElement("br", null), "\u307B\u304B\u306E\u4F5C\u54C1\u306F\u3001\u3044\u3064\u3082\u306E\u3088\u3046\u306B\u4F7F\u3048\u307E\u3059\u3002"), !mid && React.createElement(Btn, {
      icon: "bi-chevron-left",
      onClick: () => setDetail(false),
      className: "mt-4"
    }, "\u4E00\u89A7\u306B\u3082\u3069\u308B")))
  }, React.createElement("section", {
    "aria-label": "\u9078\u3093\u3060\u4F5C\u54C1",
    className: "flex-1 min-w-0 min-h-0 flex flex-col"
  }, !(low && !wide && editor) && React.createElement("div", {
    className: "shrink-0 flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 bg-white border-b border-slate-300 kb-hide"
  }, !mid && React.createElement(Btn, {
    tone: "ghost",
    icon: "bi-chevron-left",
    label: "\u4E00\u89A7\u306B\u3082\u3069\u308B",
    onClick: () => setDetail(false),
    className: "!px-0 text-xl"
  }), React.createElement("div", {
    className: "flex-1 min-w-0"
  }, React.createElement("h2", {
    className: "font-bold text-slate-900 truncate"
  }, cur.name || '名前なし', React.createElement("span", {
    className: "ml-2 text-sm font-normal text-slate-600"
  }, cur.class)), React.createElement("p", {
    className: "text-sm text-slate-700 truncate"
  }, "\u300C", cur.title || '無題', "\u300D\u3000", countChars(cur.content), "\u5B57\u30FB", size.sheets > 0 && `${size.sheets}枚と`, size.rows, "\u884C")), React.createElement(StatusChip, {
    draft: cur,
    plain: true
  }), wide && React.createElement(Tabs, {
    label: "\u898B\u305B\u65B9",
    tone: "rose",
    value: view,
    onChange: v => {
      closePen();
      setView(v);
    },
    items: [['paper', '原稿用紙'], ['diff', 'くらべる'], ['book', React.createElement("span", {
      className: "min-w-[36px] text-center"
    }, "\u672C")]],
    className: "text-sm whitespace-nowrap"
  }), ['out', 'redo'].includes(shelfState(cur)) ? React.createElement(Btn, {
    tone: "shelf",
    icon: "bi-check-circle-fill",
    label: isOut(cur) ? '本だなに出しています。おすと、はずします' : '書き直し中なので、いまは本だなに見えません。おすと、はずします',
    onClick: () => putOut([cur], false)
  }, mid ? SHELF_LOOK[shelfState(cur)][0] : null) : cur.pub ? React.createElement(Btn, {
    tone: "ai",
    icon: "bi-arrow-clockwise",
    label: "\u51FA\u3057\u305F\u3042\u3068\u3067\u66F8\u304D\u76F4\u3055\u308C\u305F\u306E\u3067\u3001\u3044\u307E\u306F\u672C\u3060\u306A\u306B\u898B\u3048\u307E\u305B\u3093\u3002\u4E2D\u8EAB\u3092\u898B\u3066\u304B\u3089\u3001\u304A\u3059\u3068\u3001\u307E\u305F\u51FA\u307E\u3059",
    onClick: () => putOut([cur])
  }, mid ? '本だなに出し直す' : null) : React.createElement(Btn, {
    tone: "shelf",
    icon: "bi-collection-fill",
    label: "\u672C\u3060\u306A\u306B\u51FA\u3059",
    disabled: !canPut(cur),
    onClick: () => putOut([cur])
  }, mid ? '本だなに出す' : null), React.createElement(Menu, {
    label: "\u3053\u306E\u4F5C\u54C1\u306E \u307B\u304B\u306E\u64CD\u4F5C",
    items: workItems
  })), !wide && !(low && editor) && React.createElement(Tabs, {
    label: "\u898B\u305B\u65B9",
    tone: "rose",
    value: side === 'marks' ? 'marks' : view,
    onChange: v => {
      closePen();
      if (v === 'marks') setSide('marks');else {
        setSide('paper');
        setView(v);
      }
    },
    items: [['paper', '原稿用紙'], ['diff', 'くらべる'], ['book', React.createElement("span", {
      className: "min-w-[36px] text-center"
    }, "\u672C")], ['marks', `返す・赤ペン${tiny ? '' : ` ${marks.length}`}`]],
    className: "shrink-0 m-1.5 text-sm whitespace-nowrap max-[399px]:!gap-0.5 max-[399px]:[&>button]:px-1.5 [&>button]:!px-1.5 kb-hide"
  }), React.createElement("div", {
    className: "flex-1 min-h-0 flex"
  }, (wide || side === 'paper') && (view === 'book' ? React.createElement(BookStage, {
    d: cur,
    at: bookAt,
    onAt: setBookAt,
    className: "flex-1 bg-emerald-50"
  }, React.createElement(Btn, {
    icon: "bi-arrows-fullscreen",
    label: "\u5927\u304D\u304F\u8AAD\u3080\u30FB\u611F\u60F3\u3092\u898B\u308B",
    onClick: () => setReading(cur.id)
  }), React.createElement(Btn, {
    icon: "bi-printer",
    label: "\u672C\u306E\u5F62\u3067\u5370\u5237\u3059\u308B",
    onClick: () => printWorks([cur], {
      book: true
    })
  })) : view === 'paper' ? React.createElement(PaperPane, {
    draft: cur,
    settings: paper,
    marks: marks,
    showDone: true,
    on: pen ? pen.id : on,
    look: pen ? pen.start : (marks.find(m => m.id === on) || {
      start: null
    }).start,
    pick: pen ? [pen.start, pen.end] : null,
    label: `${cur.name}さんの原稿用紙`,
    onPick: (start, end) => {
      const p = pen && !pen.id ? pen : null;
      if (!p) closePen();
      setOn(null);
      setPen({
        work: cur.id,
        kind: pen ? pen.kind : 'fix',
        text: p ? p.text : '',
        start,
        end,
        base: cur.content
      });
    },
    onMark: pen && !pen.id && pen.text.trim() ? undefined : m => {
      if (!wide) {
        editPen(m);
        return;
      }
      closePen();
      setOn(m.id);
    },
    className: "flex-1"
  }, !wide && editor && React.createElement("div", {
    className: "absolute inset-x-0 bottom-0 z-20 p-1.5 max-h-full overflow-y-auto"
  }, editor)) : React.createElement("div", {
    className: "relative flex-1 min-w-0"
  }, lastSeenText(cur) ? React.createElement(DiffViewer, {
    key: cur.id,
    before: lastSeenText(cur),
    now: cur.content
  }) : React.createElement("p", {
    className: "p-8 text-center text-slate-700 leading-relaxed"
  }, "\u307E\u3060\u8FD4\u3057\u3066\u3044\u306A\u3044\u306E\u3067\u3001\u304F\u3089\u3079\u308B\u3082\u3068\u306E\u6587\u304C\u3042\u308A\u307E\u305B\u3093\u3002", React.createElement("br", null), "\u8FD4\u3057\u305F\u3042\u3068\u3067\u5150\u7AE5\u304C\u66F8\u304D\u76F4\u3059\u3068\u3001\u3069\u3053\u304C\u5909\u308F\u3063\u305F\u304B\u3092\u898B\u3089\u308C\u307E\u3059\u3002"))), (wide || side === 'marks') && React.createElement(MarksPanel, {
    key: cur.id,
    draft: cur,
    marks: marks,
    on: pen ? pen.id : on,
    onPickMark: m => {
      closePen();
      setOn(m.id);
      setView('paper');
      if (!wide) setSide('paper');
    },
    onEdit: editPen,
    editor: wide && editor,
    sent: sent,
    onNote: note => {
      const d = get(cur.id);
      if (d && d.note !== note) touch(cur.id, {
        note
      });
    },
    onStamp: stamp => touch(cur.id, {
      stamp
    }),
    onGive: status => give([cur.id], status),
    className: wide ? 'w-[340px] shrink-0 border-l border-slate-300' : 'flex-1'
  })))) : React.createElement("section", {
    className: "flex-1 min-w-0 overflow-auto p-4 flex"
  }, db.length ? React.createElement("p", {
    className: "m-auto text-slate-800"
  }, "\u4E00\u89A7\u304B\u3089\u4F5C\u54C1\u3092\u9078\u3093\u3067\u304F\u3060\u3055\u3044") : guide))), React.createElement("input", {
    ref: files,
    type: "file",
    accept: ".json,application/json",
    multiple: true,
    hidden: true,
    onChange: e => {
      const list = Array.from(e.target.files);
      e.target.value = '';
      if (list.length) takeFiles(list);
    }
  }), open === 'board' && room.state !== 'off' && React.createElement(RoomBoard, {
    code: room.code,
    opening: room.state === 'opening',
    stuck: !!room.why,
    count: guests.length,
    theme: klass.theme,
    onStop: stopRoom,
    onClose: () => setOpen(null),
    toast: toast
  }), open === 'show' && cur && React.createElement(ShowBoard, {
    draft: cur,
    settings: paper,
    marks: marks,
    onClose: () => setOpen(null),
    onMove: move,
    hasPrev: rows.findIndex(d => d.id === sel) > 0,
    hasNext: rows.findIndex(d => d.id === sel) < rows.length - 1
  }), open === 'shelf' && React.createElement(ShelfDesk, {
    works: outWorks(db),
    ready: db.filter(d => d.status === 'completed' && !d.pub),
    hold: db.filter(d => shelfState(d) === 'redo'),
    again: db.filter(d => shelfState(d) === 'again'),
    waiting: waiting,
    isOn: isOn,
    rule: rule,
    count: guests.length,
    onSwitch: switchShelf,
    onRule: changeRule,
    onPut: list => putOut(list),
    onTake: d => putOut([d], false),
    onRead: d => setReading(d.id),
    onShow: showVoices,
    onDrop: removeVoice,
    onPack: makeLibrary,
    onPrint: list => printWorks(list, {
      book: true
    }),
    onClose: () => setOpen(null)
  }), readingWork && React.createElement(BookReader, {
    d: readingWork,
    title: readingWork.title,
    onClose: () => setReading(null),
    voices: readingWork.voices || NONE,
    tools: v => React.createElement(React.Fragment, null, !v.ok && React.createElement(Btn, {
      tone: "good",
      onClick: () => showVoices([{
        d: readingWork,
        v
      }])
    }, "\u51FA\u3059"), React.createElement(Btn, {
      tone: "ghost",
      icon: "bi-trash3",
      label: "\u3053\u306E\u611F\u60F3\u3092\u6D88\u3059",
      onClick: () => removeVoice(readingWork, v),
      className: "!px-0"
    }))
  }), React.createElement(ClassModal, {
    isOpen: open === 'class',
    onClose: () => setOpen(null),
    info: klass,
    settings: settings,
    count: guests.length,
    onSend: giveClass
  }), React.createElement(TeacherSettingsModal, {
    isOpen: open === 'settings',
    onClose: () => setOpen(null),
    settings: settings,
    setSettings: setSettings,
    toast: toast,
    db: db,
    phrases: phrases,
    onPhrases: n => {
      setPhrases(n);
      save(PHRASES_KEY, n);
    },
    onBackup: () => backup(now.current.db),
    onFiles: () => files.current.click(),
    onSamples: addSamples,
    onWipe: () => {
      setDb([]);
      setSel(null);
      setDetail(false);
      setChecked(new Set());
    }
  }), React.createElement(Modal, {
    isOpen: open === 'keys',
    onClose: () => setOpen(null),
    title: React.createElement(React.Fragment, null, React.createElement("i", {
      className: "bi bi-keyboard mr-2",
      "aria-hidden": "true"
    }), "\u30AD\u30FC\u30DC\u30FC\u30C9\u3067\u306E\u64CD\u4F5C"),
    maxWidth: "max-w-md"
  }, React.createElement("dl", {
    className: "divide-y divide-slate-200"
  }, SHORTCUTS.map(([t, k]) => React.createElement("div", {
    key: t,
    className: "flex items-center justify-between gap-3 py-2"
  }, React.createElement("dt", {
    className: "text-slate-800"
  }, t), React.createElement("dd", {
    className: "shrink-0 px-2 py-1 rounded-lg bg-slate-100 border border-slate-300 font-mono text-sm"
  }, k))))));
};
const TeacherSettingsModal = ({
  isOpen,
  onClose,
  settings,
  setSettings,
  toast,
  db,
  phrases,
  onPhrases,
  onBackup,
  onFiles,
  onSamples,
  onWipe
}) => {
  const [password, setPassword] = useState(''),
    [has, setHas] = useState(hasTeacherPassword());
  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setHas(hasTeacherPassword());
    }
  }, [isOpen]);
  const savePassword = async () => {
    try {
      localStorage.setItem(TEACHER_PASS_HASH_KEY, await sha256Hex(password));
      setHas(true);
      setPassword('');
      toast('パスワードを決めました');
    } catch (e) {
      toast(e.message || 'パスワードを保存できませんでした', 'error');
    }
  };
  const wipe = async () => {
    if (await ask({
      title: '届いた作品を、ぜんぶ消しますか？',
      text: `この端末にある ${db.length}件の作品と赤ペンが消えます。もとにはもどせません。\n先に「控えをファイルにとる」をしておくと安心です。`,
      yes: 'ぜんぶ消す',
      no: 'やめる',
      tone: 'red'
    })) {
      onWipe();
      toast('ぜんぶ消しました');
    }
  };
  const used = isOpen ? JSON.stringify(db).length : 0,
    percent = Math.min(100, Math.round(used * 2 / (10 * 1048576) * 100));
  const own = KINDS.flatMap(([k, t]) => phrases[k].map(w => [k, t, w]));
  const H = ({
    children
  }) => React.createElement("h3", {
    className: "font-bold text-slate-900 mb-2"
  }, children);
  return React.createElement(Modal, {
    isOpen: isOpen,
    onClose: onClose,
    title: React.createElement(React.Fragment, null, React.createElement("i", {
      className: "bi bi-gear-fill text-rose-700 mr-2",
      "aria-hidden": "true"
    }), "\u5148\u751F\u7528\u306E\u8A2D\u5B9A"),
    maxWidth: "max-w-lg",
    foot: React.createElement(Btn, {
      onClick: onClose,
      className: "flex-1"
    }, "\u9589\u3058\u308B")
  }, React.createElement("div", {
    className: "space-y-7"
  }, React.createElement("section", null, React.createElement(H, null, "\u3053\u306E\u753B\u9762\u306E\u30D1\u30B9\u30EF\u30FC\u30C9", React.createElement("span", {
    className: `inline-block whitespace-nowrap ml-2 text-xs px-2 py-1 rounded-full ${has ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-800'}`
  }, has ? '決めてあります' : 'まだ決めていません')), React.createElement("form", {
    className: "flex gap-2",
    onSubmit: e => {
      e.preventDefault();
      if (password) savePassword();
    }
  }, React.createElement("input", {
    type: "password",
    value: password,
    onChange: e => setPassword(e.target.value),
    autoComplete: "new-password",
    "aria-label": "\u65B0\u3057\u3044\u30D1\u30B9\u30EF\u30FC\u30C9",
    placeholder: has ? '変えるときだけ入れる' : '新しいパスワード',
    className: "field flex-1 min-w-0"
  }), React.createElement(Btn, {
    tone: "dark",
    type: "submit",
    disabled: !password
  }, "\u6C7A\u3081\u308B")), React.createElement("p", {
    className: "mt-1 text-sm text-slate-700 leading-relaxed"
  }, "\u5150\u7AE5\u3068\u540C\u3058\u7AEF\u672B\u3092\u4F7F\u3046\u3068\u304D\u306B\u6C7A\u3081\u3066\u304A\u304F\u3068\u3001\u5150\u7AE5\u304C\u5148\u751F\u7528\u306E\u753B\u9762\u3092\u958B\u3051\u307E\u305B\u3093\u3002\u3082\u3068\u306E\u6587\u5B57\u306F\u3001\u3069\u3053\u306B\u3082\u4FDD\u5B58\u3057\u307E\u305B\u3093\u3002"), has && React.createElement("button", {
    type: "button",
    onClick: () => {
      localStorage.removeItem(TEACHER_PASS_HASH_KEY);
      setHas(false);
      toast('パスワードをなくしました。だれでも先生用の画面を開けます。');
    },
    className: "min-h-[48px] text-sm font-bold text-rose-800 underline"
  }, "\u30D1\u30B9\u30EF\u30FC\u30C9\u3092\u306A\u304F\u3059")), React.createElement("section", null, React.createElement(H, null, "\u7528\u7D19"), React.createElement(PaperChoice, {
    value: settings,
    onChange: v => setSettings({
      ...settings,
      ...v
    }),
    plain: true
  }), React.createElement("p", {
    className: "mt-2 text-sm text-slate-700 leading-relaxed"
  }, "\u5150\u7AE5\u304C\u3064\u306A\u304C\u3063\u3066\u66F8\u3044\u305F\u4F5C\u54C1\u306F\u3001\u5150\u7AE5\u306E\u753B\u9762\u3068\u540C\u3058\u7528\u7D19\u3067\u51FA\u307E\u3059\u3002\u30AF\u30E9\u30B9\u306E\u7528\u7D19\u3092\u305D\u308D\u3048\u308B\u306B\u306F\u300C\u30AF\u30E9\u30B9\u3078\u914D\u308B\u300D\u3092\u4F7F\u3044\u307E\u3059\u3002")), own.length > 0 && React.createElement("section", null, React.createElement(H, null, "\u52A0\u3048\u305F\u300C\u3044\u3064\u3082\u306E\u8A00\u8449\u300D"), React.createElement("ul", {
    className: "space-y-1"
  }, own.map(([k, t, w]) => React.createElement("li", {
    key: k + w,
    className: "flex items-center gap-2 pl-3 rounded-xl border border-slate-300"
  }, React.createElement("span", {
    className: "flex-1 min-w-0"
  }, React.createElement("span", {
    className: "text-xs text-slate-600 mr-2"
  }, t), w), React.createElement(Btn, {
    tone: "ghost",
    icon: "bi-trash3",
    label: `「${w}」を消す`,
    onClick: () => onPhrases({
      ...phrases,
      [k]: phrases[k].filter(x => x !== w)
    })
  }))))), React.createElement("section", null, React.createElement(H, null, "\u4F5C\u54C1\u306E\u30C7\u30FC\u30BF"), React.createElement("p", {
    className: "mb-2 text-sm text-slate-700 leading-relaxed"
  }, "\u4F5C\u54C1\u3068\u7D75\u306F\u3001\u3053\u306E\u7AEF\u672B\u306E\u30D6\u30E9\u30A6\u30B6\u306E\u4E2D\u3060\u3051\u306B\u3042\u308A\u307E\u3059\uFF08", db.length, "\u4EF6\u30FB\u6587\u306E\u5165\u308B\u91CF\u306E\u7D04", percent, "%\uFF09\u3002\u30D6\u30E9\u30A6\u30B6\u306E\u30C7\u30FC\u30BF\u3092\u6D88\u3059\u3068\u3001\u3044\u3063\u3057\u3087\u306B\u6D88\u3048\u307E\u3059\u3002\u5B66\u671F\u306E\u7D42\u308F\u308A\u306A\u3069\u306B\u3001\u63A7\u3048\u3092\u3068\u3063\u3066\u304F\u3060\u3055\u3044\u3002"), React.createElement("div", {
    className: "grid gap-2 sm:grid-cols-2"
  }, React.createElement(Btn, {
    icon: "bi-download",
    disabled: !db.length,
    onClick: onBackup
  }, "\u63A7\u3048\u3092\u30D5\u30A1\u30A4\u30EB\u306B\u3068\u308B"), React.createElement(Btn, {
    icon: "bi-file-earmark-arrow-up",
    onClick: onFiles
  }, "\u63A7\u3048\u30FB\u5150\u7AE5\u306E\u30D5\u30A1\u30A4\u30EB\u3092\u8AAD\u307F\u3053\u3080"), React.createElement(Btn, {
    icon: "bi-journal-text",
    onClick: onSamples
  }, "\u304A\u305F\u3081\u3057\u7528\u306E\u4F5C\u54C1\u3092\u5165\u308C\u308B"), React.createElement(Btn, {
    tone: "danger",
    icon: "bi-trash3",
    disabled: !db.length,
    onClick: wipe
  }, "\u305C\u3093\u3076\u6D88\u3059")))));
};
const wasTeacher = () => Date.now() - Number(tabGet(MODE_KEY) || 0) < 3 * 3600000;
const rescue = (kind, name, ...keys) => {
  const all = new Map();
  for (const d of keys.flatMap(k => load(k, null) || []).filter(x => x && typeof x === 'object').map(normalizeDraft)) all.set(d.id, all.has(d.id) ? joinCopies(d, all.get(d.id)) : d);
  return savePack(`${name}_${today()}.json`, {
    kind
  }, {
    drafts: [...all.values()]
  });
};
function App() {
  const [linkCode, setLinkCode] = useState(takeRoomFromLink);
  const [mode, setMode] = useState(() => !linkCode && wasTeacher() ? 'teacher' : 'student');
  const [teacherOn, setTeacherOn] = useState(mode === 'teacher' || !!tabGet(ROOM_KEY));
  const [auth, setAuth] = useState(false),
    [toastNow, setToast] = useState(null),
    [job, setJob] = useState(null);
  const [settings, setSettings] = useState(() => normalizeSettings(load(SETTINGS_KEY, DEFAULT_SETTINGS)));
  const [clientId] = useState(() => {
    let id = null;
    try {
      id = localStorage.getItem(CLIENT_ID_KEY);
      if (!id) {
        id = uuid();
        localStorage.setItem(CLIENT_ID_KEY, id);
      }
    } catch (e) {
      id = id || uuid();
    }
    return id;
  });
  const toastId = useRef(0),
    printTarget = useRef({}),
    printing = useRef(false),
    asked = useRef(false),
    modeNow = useRef(mode);
  modeNow.current = mode;
  const toast = useCallback((message, type = 'success', act) => setToast(t => message ? {
    id: ++toastId.current,
    message,
    type,
    act
  } : t && t.act ? null : t), []);
  useEffect(() => {
    save(SETTINGS_KEY, settings);
  }, [settings]);
  useEffect(() => {
    const t = setTimeout(async () => {
      const works = [STUDENT_DB_KEY, TEACHER_DB_KEY, HISTORY_KEY].flatMap(k => {
          const l = load(k, []);
          return Array.isArray(l) ? l : [];
        }),
        kept = load(AUTOSAVE_KEY, null);
      try {
        const libs = await (await PICS.box).all('libs');
        PICS.sweep(new Set(picIdsOf(...works, kept, ...libs.flatMap(x => x.books))));
      } catch (e) {}
    }, 30000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const on = () => {
      const code = takeRoomFromLink();
      if (code) {
        setMode('student');
        setLinkCode(code);
      }
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const enter = () => {
    setTeacherOn(true);
    setMode('teacher');
    setAuth(false);
    tabSet(MODE_KEY, String(Date.now()));
  };
  const goTeacher = () => {
    if (hasTeacherPassword()) setAuth(true);else enter();
  };
  const goStudent = () => {
    setMode('student');
    tabSet(MODE_KEY, null);
  };
  const login = async pass => {
    try {
      if ((await sha256Hex(pass)) !== localStorage.getItem(TEACHER_PASS_HASH_KEY)) return false;
      enter();
      return true;
    } catch (e) {
      toast(e.message || 'パスワードをたしかめられませんでした', 'error');
      return true;
    }
  };
  useEffect(() => {
    const on = () => {
      if (modeNow.current === 'teacher') tabSet(MODE_KEY, String(Date.now()));
    };
    window.addEventListener('pagehide', on);
    document.addEventListener('visibilitychange', on);
    return () => {
      window.removeEventListener('pagehide', on);
      document.removeEventListener('visibilitychange', on);
    };
  }, []);
  const print = useCallback(async next => {
    if (!next || printing.current) return;
    printing.current = true;
    if (next.opt.book) await Promise.race([Promise.all(picIdsOf(...next.drafts).map(id => PICS.load(id))), new Promise(r => setTimeout(r, 15000))]);
    ReactDOM.flushSync(() => setJob(next));
    if (next.opt.book) await Promise.race([Promise.all(Array.from(document.querySelectorAll('.print-only img'), i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 15000))]);
    const text = next.drafts.map(d => d.title + d.class + d.name + d.content).join('').slice(0, 20000);
    asked.current = true;
    try {
      await Promise.race([Promise.all([document.fonts.load('16px "Shippori Mincho"', text), document.fonts.load('16px "Zen Maru Gothic"', text)]), new Promise(r => setTimeout(r, 3000))]);
    } catch (e) {}
    window.print();
    setTimeout(() => {
      printing.current = false;
    }, 500);
  }, []);
  useEffect(() => {
    const on = () => {
      if (asked.current) return;
      const make = printTarget.current[modeNow.current];
      ReactDOM.flushSync(() => setJob(make ? make() : null));
    };
    const touched = () => {
        if (!printing.current) asked.current = false;
      },
      TOUCH = ['pointerdown', 'pointermove', 'keydown'];
    window.addEventListener('beforeprint', on);
    for (const e of TOUCH) window.addEventListener(e, touched, true);
    return () => {
      window.removeEventListener('beforeprint', on);
      for (const e of TOUCH) window.removeEventListener(e, touched, true);
    };
  }, []);
  const shared = {
    settings,
    setSettings,
    toast,
    print,
    printTarget
  };
  return React.createElement("div", {
    className: "h-full flex flex-col bg-slate-100 text-slate-800 font-sans"
  }, React.createElement(UpdateBanner, null), React.createElement(Guard, {
    instead: mode === 'student' && React.createElement(Broken, {
      kid: true,
      keep: () => rescue('work', 'わたしの作品', STUDENT_DB_KEY, AUTOSAVE_KEY)
    })
  }, React.createElement(StudentApp, {
    ...shared,
    hidden: mode !== 'student',
    goTeacher: goTeacher,
    clientId: clientId,
    linkCode: linkCode,
    onLinkUsed: () => setLinkCode('')
  })), teacherOn && React.createElement(Guard, {
    instead: mode === 'teacher' && React.createElement(Broken, {
      keep: () => rescue('backup', '出版社Pro_控え', TEACHER_DB_KEY)
    })
  }, React.createElement(TeacherApp, {
    ...shared,
    hidden: mode !== 'teacher',
    goStudent: goStudent
  })), React.createElement("footer", {
    className: "app-footer kb-hide shrink-0 w-full flex flex-nowrap items-center justify-center gap-1 bg-white border-t border-slate-200 py-1 text-center text-xs text-slate-600 font-bold no-print"
  }, React.createElement("span", {
    className: "min-w-0 truncate"
  }, "\xA92027 \u30AA\u30F3\u30E9\u30A4\u30F3\u51FA\u7248\u793E Pro ", React.createElement("a", {
    href: "https://giga-school.com",
    target: "_blank",
    rel: "noopener noreferrer",
    className: "text-inherit no-underline hover:opacity-80"
  }, "GIGA\u5C71")), [['./privacy.html', 'プライバシー'], ['./terms.html', '利用規約']].map(([to, t]) => React.createElement("a", {
    key: to,
    href: to,
    target: "_blank",
    rel: "noopener",
    className: "foot-link shrink-0 px-1.5 inline-flex items-center justify-center text-slate-700 underline underline-offset-2"
  }, t))), React.createElement(TeacherAuthModal, {
    isOpen: auth,
    onClose: () => setAuth(false),
    onSubmit: login
  }), React.createElement(AskHost, null), React.createElement(Toast, {
    toast: toastNow,
    onClose: () => setToast(null)
  }), React.createElement(PrintArea, {
    job: job
  }));
}
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(React.createElement(App, null));