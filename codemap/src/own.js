/* ---- Your own scenarios (the code and the saved file call them flows). A flow is a list of steps you put together: call this function with these values, keep what it
        gives back, use it in the next step, and check what comes out. Or a command, such as a test. Any function on the
        way can be mocked: it gives the answer you chose, and its own code is skipped. A flow runs for real. ---- */
const OWN_CSS = `
.okk{color:var(--back)}.noo{color:var(--red)}
#rmsg .own2{display:grid;gap:4px;width:min(620px,calc(100vw - 50px))}#rmsg .own2 h5{margin:0 0 4px;font:500 14px var(--sans);color:var(--ink);display:flex;gap:10px;align-items:center;flex-wrap:wrap}#rmsg .own2 h5 button{font:12.5px var(--sans)}
#dock .own2 .line{display:grid;grid-template-columns:16px minmax(90px,230px) minmax(0,1fr);gap:8px;width:100%;height:auto;text-align:left;border:1px solid var(--line);background:var(--well);padding:5px 9px;font:12.5px/1.45 var(--mono);color:var(--ink);white-space:normal;overflow-wrap:anywhere}#dock .own2 .line.skip{border-style:dashed}#dock .own2 .line b{font-weight:500}
.mk{display:inline-block;border:1px dashed var(--ink);color:var(--ink);font:500 11px/1.5 var(--mono);padding:0 6px;letter-spacing:.04em;background:repeating-linear-gradient(135deg,transparent 0 4px,color-mix(in srgb,var(--ink) 12%,transparent) 4px 6px)}
#rcard .mocked{margin:0 12px 9px;border:1px dashed var(--ink);padding:7px 9px;line-height:1.45;background:repeating-linear-gradient(135deg,transparent 0 6px,color-mix(in srgb,var(--ink) 6%,transparent) 6px 9px)}#rcard .mocked button{color:var(--hue);height:22px;font:12.5px var(--sans)}
`;
const ownCopy = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const langOf = n => n.lib ? n.language : isJs(n) ? 'javascript' : isJava(n) ? 'java' : isRust(n) ? 'rust' : 'python';
/* What the code of a function says about calling it. */
function callShape(n) {
  if (n.lib) return {L: SPEAK[n.language], ps: n.ps, make: false, method: false, cls: false};
  const L = SPEAK[langOf(n)], ps = L.params(n), make = L.id === 'javascript' && n.kind === 'method' && n.name === 'constructor' || L.id === 'java' && !!n.parent && n.name === n.parent.name;
  const method = L.id === 'python' ? n.kind === 'method' && !!ps[0] && ps[0].name === 'self' : L.id === 'rust' ? rustOnSelf(n) : n.kind === 'method' && !make && !(L.id === 'java' ? /\bstatic\b/ : /^static\s/).test(n.signature || ''), cls = L.id === 'python' && n.kind === 'method' && !!ps[0] && ps[0].name === 'cls';
  if (L.id === 'python' && (method || cls)) ps.shift(); return {L, ps, make, method, cls};
}
/* Classes and functions of the project that values name are found by their name, when only one has it. */
function ownNames(L, texts) {
  const out = {}; for (const m of texts.join(' ').matchAll(/[A-Za-z_]\w*/g)) { if (out[m[0]]) continue; const hit = nodes.filter(x => L.mine(x) && x.name === m[0] && x.parent && x.parent.kind === 'file' && namedKind(x) && !/^impl\b/.test(x.signature || '')); if (hit.length === 1) out[m[0]] = hit[0].path; } return out;
}
/* A function of a library, as far as the code shows it: its name, what goes in, and the places that call it. */
const ownLibs = () => M.libs || (M.libs = new Map((M.outside || []).map(o => {
  const kind = t => /^(['"`]|f['"])/.test(t) ? {python: 'str', javascript: 'string', java: 'String'}[o.language] : /^-?\d+$/.test(t) ? {python: 'int', javascript: 'number', java: 'int'}[o.language] : /^(true|false)$/i.test(t) ? {python: 'bool', javascript: 'boolean', java: 'boolean'}[o.language] : '';
  const at = o.at.map(a => ({n: N.get((M.nodes[a[0]] || {}).id), line: a[1]})).filter(a => a.n), n = {lib: true, id: 'outside:' + o.language + ':' + o.name, name: o.name, language: o.language, at, count: o.n, path: at.length ? at[0].n.path : '', ps: o.args.map((t, i) => ({name: 'arg' + (i + 1), type: kind(t), star: '', def: null, said: t}))}; return [n.id, n];
}).filter(e => e[1].at.length)));
const mockId = m => m.outside ? 'outside:' + m.language + ':' + m.outside : m.file + '#' + m.qualname;
const ownAt = n => { const k = n.count, own = n.at.find(a => !ownTest(a.n.path)) || n.at[0]; return 'library function, called in ' + own.n.path + ', line ' + own.line + (k > 1 ? ' and ' + (k - 1) + ' more' : ''); }, ownTest = p => /(^|\/)(tests?|__tests__)\/|(^|\/)test_|\.(test|spec)\.|src\/test\//.test(p);
/* What calls of a library usually give back, to start from. */
const LIBGIVES = [['python', /^(requests|httpx)\b.*\.(get|post|put|patch|delete|request|send|head)$|urlopen$/, "reply(200, {'ok': True})"], ['python', /\.fetchall$/, '[]'], ['python', /\.fetchone$/, 'None'], ['python', /\.(json|loads)$/, '{}'], ['python', /^random\.random$|^time\.time$/, '0.5'], ['python', /^os\.(getenv|environ\.get)$/, "''"], ['python', /^datetime\..*\b(now|today)$/, "__import__('datetime').datetime(2026, 1, 1)"],
  ['javascript', /^(node-)?fetch$/, 'Response.json({ok: true})'], ['javascript', /^(axios|got|ky)\b/, '{status: 200, data: {}}'], ['javascript', /\.query$/, '{rows: []}'], ['javascript', /\.(json|parse)$/, '{}'], ['javascript', /\.readFile(Sync)?$/, "''"], ['javascript', /^(Math\.random|Date\.now)$/, '0.5'],
  ['java', /HttpClient\.send$/, 'reply(200, "")'], ['java', /\.prepareStatement$/, 'mock(java.sql.PreparedStatement.class)'], ['java', /\.createStatement$/, 'mock(java.sql.Statement.class)'], ['java', /\.getConnection$/, 'mock(java.sql.Connection.class)'], ['java', /\.executeQuery$/, 'mock(java.sql.ResultSet.class)'], ['java', /\.executeUpdate$/, '1'], ['java', /ResultSet\.next$/, 'false'], ['java', /Files\.readString$|System\.getenv$/, '""'], ['java', /LocalDate\.now$/, 'java.time.LocalDate.of(2026, 1, 1)'], ['java', /LocalDateTime\.now$/, 'java.time.LocalDateTime.of(2026, 1, 1, 12, 0)'], ['java', /Instant\.now$/, 'java.time.Instant.parse("2026-01-01T12:00:00Z")']];
const libGives = n => { const g2 = LIBGIVES.find(g2 => g2[0] === n.language && g2[1].test(n.name)); return g2 ? {kind: 'expr', value: g2[2]} : null; };
/* A type of the project that only promises its methods. */
const ownPromise = n => !!n && (n.kind === 'interface' || /\binterface\b|\babstract\s+class\b/.test(n.signature || '') || n.language === 'python' && /\b(ABC|Protocol|ABCMeta)\b/.test(n.signature || ''));
/* A method without a body of its own: other classes do its work. */
const ownBare = n => !!n && !n.lib && n.kind === 'method' && !!n.parent && ownPromise(n.parent) && (isJava(n) ? /\babstract\b/.test(n.signature || '') || /\binterface\b/.test(n.parent.signature || '') && !/\b(default|static|private)\b/.test((n.signature || '').split('(')[0]) : n.language === 'python');
/* Which functions can be mocked: any that is written in a file, but not what sets up a new object, and any call of a library. */
const mockable = n => !!n && n.lib || !!n && group(n) === 'function' && !!n.range && !!n.parent && (isRust(n) ? rustBody(n) && !/\bconst\s+(unsafe\s+)?fn\b/.test(n.signature) : (n.parent.kind === 'file' || n.kind === 'method' && /class|interface/.test(n.parent.kind)) && (n.language === 'python' ? /^(async\s+)?def\s/.test(n.signature || '') && !/^__(init|new)__$/.test(n.name)
  : isJava(n) ? n.kind === 'method' && n.name !== n.parent.name && !/\bnative\b/.test(n.signature || '') : isJs(n) && n.name !== 'constructor' && !/^(get|set)\s/.test(n.signature || '')));
/* The type a function gives back, as written, or ''. */
function backType(n) {
  if (n.lib) return /^((java\.lang\.)?Thread|time|asyncio)\.sleep$/.test(n.name) ? 'void' : '';
  const s = n.signature || ''; if (n.language === 'python') return (/->\s*([^:]+?)\s*:?\s*$/.exec(s) || [])[1] || '';
  if (isJava(n)) { const i = s.search(new RegExp('\\b' + n.name + '\\s*\\(')); return s.slice(0, i).replace(/@\w+(\([^)]*\))?\s*/g, '').replace(/\b(public|protected|private|static|final|synchronized|default)\s+/g, '').trim(); }
  if (isRust(n)) return rustBack(n);
  let d = 0, i = s.indexOf('('); for (; i >= 0 && i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')' && !--d) break; } const m = i < 0 ? null : /^\)\s*:\s*(.+?)\s*(=>.*|\{)?$/.exec(s.slice(i)), t = m ? m[1] : ''; return /^async\b/.test(s) || /\basync\b/.test(s.slice(0, s.indexOf('('))) ? t.replace(/^Promise<(.*)>$/, '$1') : t;
}
const nothingBack = (L, t) => /^(void|None|undefined)$/.test(t) || L.id === 'rust' && /^(\(\)|!)?$/.test(t);
const ownError = {python: "ValueError('not available')", javascript: "new Error('not available')", java: 'new RuntimeException("not available")', rust: '"not available"'};
/* In Rust a function that gives a Result fails with an Err; any other can only panic. */
function ownFails(L, t) { if (L.id !== 'rust' || !/^(\w+::)*Result</.test(t)) return ownError[L.id]; const e = rustIn(t)[1] || '', c = e && rustClass(e), unit = c && c.kind === 'enum' && (/^\s*([A-Z]\w*)\s*,?\s*(\/\/.*)?$/m.exec((M.sources[c.path] || '').split('\n').slice(c.range.startLine - 1, c.range.endLine).join('\n')) || [])[1]; return unit ? 'Err(' + c.name + '::' + unit + ')' : e === 'String' || /^Box<dyn/.test(e) ? 'Err("not available".into())' : ownError.rust; }
/* What a value is before anything is typed. */
function ownStart(L, type) { type = formAs(L, type, null).type; const b = L.base(type || ''); if (b === L.text) return {kind: 'text', value: ''}; const t = L.template(type || ''); return t ? {kind: 'expr', value: t} : null; }
const ownWords = (L, v) => !v ? '' : v.kind === 'text' ? JSON.stringify(v.value) : v.value;
const ownName = s => s.qualname.replace(/~\d+$/, '');
const ownCut = (s, n = 60) => s.length > n ? s.slice(0, n - 1) + '…' : s;

/* ---- The draft in the form ---- */
let own = null;
function ownNew(o = {}) { return {name: '', kind: 'steps', language: null, steps: [], mocks: [], ...o}; }
const ownLang = f => f.language || (f.kind === 'command' ? f.mocks[0] && f.mocks[0].language : (f.steps.find(s => s.kind !== 'value') || {}).language || (f.mocks[0] || {}).language) || null;
const nodeAt = s => s.outside ? ownLibs().get(mockId(s)) : N.get(s.file + '#' + s.qualname);
/* A step that calls a function. Values come from a recorded call when there is one. */
function ownStep(n, from, before = []) {
  const {L, ps, make, method} = callShape(n), inFrom = f => from && from.run ? withRun(from.run, f) : f(), real = k => from && k in from.args ? inFrom(() => { const v = rval(from.args[k]); return typeof v === 'string' ? {kind: 'text', value: v} : (t => t === null ? null : {kind: 'expr', value: t})(L.back(from.args[k], k === L.me ? classOf(n) : (ps.find(p => p.name === k) || {}).type)); }) : null;
  const s = {kind: 'call', language: L.id, file: n.path, qualname: n.id.split('#')[1], signature: n.signature, vals: {}, as: '', check: null}; if (make) s.make = true; if (L.id === 'java' && /\bvoid\s+[\w$]+\s*\(/.test(n.signature || '')) s.nothing = true;
  /* An object made in an earlier step is used before a new one is written. */
  const made = t => { const hit = !/^(int|float|number|double|str|string|bool|char$|[iu]\d+$|[iu]size$|f\d\d$)/i.test(L.base(t || '')) && t && before.filter(u => u.type && L.named(u.type) === L.named(t)).pop(); return hit ? {kind: 'expr', value: hit.name} : null; };
  if (method) s.self = real(L.me) || made(classOf(n)) || ownStart(L, classOf(n)); for (const p of ps) { const v = real(p.name) || (p.def === null && !p.star ? made(p.type) : null); s.vals[p.name] = v && v.kind === 'text' && L.base(p.type) !== L.text && p.type && !formAlts(L, p.type) ? {kind: 'expr', value: L.back(v.value, p.type)} : v || (p.def === null && !p.star ? ownStart(L, p.type) : null); } if (!from) ownSample(s, n, 0); return s;
}
/* A mock: at first one answer for every call, the one it really gave when that is known. */
function ownMock(n, c) {
  const L = SPEAK[langOf(n)], t = backType(n), run = c && c.run, inRun = f => run ? withRun(run, f) : f(); let err = null, rule = {when: 'always', then: 'give', times: null, value: n.lib ? libGives(n) : nothingBack(L, t) ? null : formSample(L, ownStart(L, t), t, n.name.replace(/^(get|find|load|fetch|read|compute|calc(ulate)?)_?/i, '') || n.name)};
  if (c && c.how && !c.mock && !n.lib) inRun(() => { const v = rval(c.ret); if (c.how === 'x' && v && v['~']) err = {kind: 'expr', value: L.id === 'rust' ? L.back(v['='] || 'panic') : (L.id === 'python' ? '' : 'new ') + (/^[\w$.]+$/.test(v['~']) ? v['~'] : L.id === 'java' ? 'RuntimeException' : 'Error') + '(' + (v['='] ? L.back(v['=']) : '') + ')'}; else if (c.how === 'r') { const b = typeof v === 'string' ? {kind: 'text', value: v} : (x => x === null || x === 'undefined' ? null : {kind: 'expr', value: x})(L.back(c.ret, t)); if (b) rule.value = b.kind === 'text' && L.base(t) !== L.text && t ? {kind: 'expr', value: L.back(v, t)} : b; else if (v && v['~'] !== 'undefined' && v['~'] !== 'void') rule.hint = 'It really gave ' + rtext(c.ret, 90) + '. That is too large to copy here.'; } });
  const seen = {}; if (c && (!n.lib || c.lib)) inRun(() => { for (const p of callShape(n).ps) if (p.name in c.args) { const v = rval(c.args[p.name]); if (v === null || typeof v !== 'object') seen[p.name] = typeof v === 'string' && (!p.type || L.base(p.type) === L.text) ? {kind: 'text', value: v} : {kind: 'expr', value: L.back(v, p.type)}; } });
  return {on: true, language: L.id, file: n.path, ...(n.lib ? {outside: n.name} : {}), qualname: n.lib ? n.name : n.id.split('#')[1], rules: [rule], calls: null, seen, err};
}
/* The flow as it is sent and saved: with all the names the values use, and the inputs of each function as written now. */
function ownPack(f) {
  const lang = ownLang(f), L = SPEAK[lang || 'python'], texts = [], see = v => { if (v && v.kind === 'expr') texts.push(v.value); return v; }, out = {name: f.name.trim(), kind: f.kind, language: lang};
  if (f.kind === 'command') out.command = f.command || ''; else out.steps = f.steps.map(s => {
    if (s.kind === 'value') return {kind: 'value', as: s.as, value: see(s.value)}; const n = nodeAt(s), {ps, method} = n ? callShape(n) : {ps: [], method: false}, args = [];
    for (const p of ps) { const v = s.vals[p.name]; if (v) args.push({name: p.star + p.name, ...see(v)}); else if (L.id === 'javascript') args.push({name: p.star + p.name, kind: 'none'}); } if (L.id === 'javascript') while (args.length && args[args.length - 1].kind === 'none') args.pop();
    const q = {kind: 'call', language: s.language, file: s.file, qualname: s.qualname, signature: n ? n.signature : s.signature, args}; if (method && s.self) q.self = see(s.self); if (s.as) q.as = s.as; if (s.make) q.make = true; if (s.nothing) q.nothing = true; if (s.check) { q.check = {kind: s.check.kind, value: s.check.kind === 'fails' ? s.check.value || '' : see(s.check.value)}; } return q; });
  out.mocks = f.mocks.map(m => { const n = nodeAt(m), mine = [], add = v => { if (v && v.kind === 'expr') mine.push(v.value); return v; };
    const rules = m.rules.map(r => { const q = {when: r.when, then: r.then, times: r.times || null}; if (r.when === 'test') { q.test = r.test || ''; mine.push(q.test); } if (r.when === 'values') q.values = Object.fromEntries(Object.entries(r.values || {}).filter(e => e[1]).map(([k2, v]) => [k2, add(v)])); if (r.then !== 'real') q.value = add(r.value) || null; return q; });
    if (m.outside) return {on: m.on !== false, language: m.language, file: n ? n.path : m.file, outside: m.outside, qualname: m.outside, params: n ? n.ps.map(p => ({name: p.name, type: p.type})) : m.params || [], rules, calls: m.calls === undefined ? null : m.calls, names: ownNames(L, mine)};
    return {on: m.on !== false, language: m.language, file: m.file, qualname: m.qualname, signature: n ? n.signature : m.signature, type: n && n.parent && /class|interface/.test(n.parent.kind) ? n.parent.signature : undefined, params: n ? callShape(n).ps.map(p => ({name: p.name, type: p.type})) : m.params || [], rules, calls: m.calls === undefined ? null : m.calls, names: ownNames(L, mine)}; });
  out.names = ownNames(L, texts); return out;
}
/* A saved or run flow, opened for changes. */
function ownUnpack(f) {
  const d = ownNew({...ownCopy(f), saved: null}); d.steps = (d.steps || []).map(s => { if (s.kind === 'value') return s; const vals = {}; for (const a of s.args || []) vals[a.name.replace(/^(\*+|\.\.\.)/, '')] = a.kind === 'none' ? null : {kind: a.kind, value: a.value}; return {...s, vals, args: undefined}; }); d.mocks = d.mocks || []; return d;
}
/* What still has to be filled in, or ''. */
function ownMissing(f) {
  if (f.kind === 'command') { if (!(f.command || '').trim()) return 'Type the command to run.'; } else if (!f.steps.some(s => s.kind !== 'value')) return 'Add a step that calls a function.';
  const names = new Set(); let i = 0; if (f.kind !== 'command') for (const s of f.steps) { i++; const at = 'Step ' + i + ': ';
    if (s.as) { if (!/^[A-Za-z_]\w*$/.test(s.as)) return at + '"' + s.as + '" cannot be a name. Use letters, digits and _.'; if (s.as === 'result') return at + '"result" is kept for checks. Choose another name.'; if (names.has(s.as)) return at + 'the name ' + s.as + ' is already used.'; names.add(s.as); }
    if (s.kind === 'value') { if (!s.as) return at + 'give the value a name.'; if (!s.value || s.value.kind === 'expr' && !s.value.value.trim()) return at + 'type the value of ' + s.as + '.'; continue; }
    const n = nodeAt(s); if (!n) return at + ownName(s) + ' is ' + goneSay(s) + '.'; const {ps, method} = callShape(n); if (method && !s.self) return at + 'say on which ' + classOf(n) + ' it is called.'; for (const p of ps) if (p.def === null && !p.star && !s.vals[p.name]) return at + p.name + ' needs a value.';
    if (s.check && s.check.kind !== 'fails' && !s.check.value) return at + 'type what the check should find.'; }
  for (const m of f.mocks) { if (m.on === false) continue; const n = nodeAt(m); if (!n) return ownName(m) + (m.outside ? ' is no longer called by the code.' : ' is ' + goneSay(m) + '.'); const L = SPEAK[m.language]; for (const r of m.rules) { if (r.when === 'test' && !(r.test || '').trim()) return 'Mock of ' + ownName(m) + ': type when it should answer.'; if (r.then === 'give' && !r.value && !m.outside && !nothingBack(L, backType(n)) && (L.id === 'java' || backType(n))) return 'Mock of ' + ownName(m) + ': type what it gives back.'; if (r.then === 'fail' && !r.value) return 'Mock of ' + ownName(m) + ': type the error.'; } }
  return '';
}

/* ---- The form is the scenario builder, in scene.js ---- */
const ownHit = (n, q) => (n.lib ? n.name.split('.').pop() : n.name).toLowerCase().startsWith(q) || n.lib && n.name.toLowerCase().startsWith(q) ? 1 : 0;
/* What reaches outside the code, such as a database, is what one usually wants to mock. */
function ownReach() { const out = new Map(); for (const t of M.touches || []) { const kind = SYS[t.type]; if (kind && kind.side === 'out') out.set(t.node, kind.one.toLowerCase()); } return out; }
/* Which calls of a library are worth a mock: those that reach outside the code, and those that differ every time. */
function ownOutside() {
  const lines = new Map(); for (const t of M.touches || []) if (SYS[t.type] && SYS[t.type].side === 'out') for (const l of t.lines || []) lines.set(t.node + ':' + l, SYS[t.type].one.toLowerCase()); const sys = n => { for (const a of n.at) { const w = lines.get(a.n.id + ':' + a.line); if (w) return w; } return /^(requests|httpx|axios|fetch|got|ky|node-fetch)\b(?!.*\.(json|then|text|catch|raise_for_status)$)|urlopen$|HttpClient\.send(Async)?$/.test(n.name) ? 'http request' : /^(java|jakarta|javax)\.(sql|persistence)\./.test(n.name) ? 'database' : ''; };
  const far = n => sys(n) && !/\.(fetchall|fetchone|json|then|catch|trim|strip|read|decode|build|header|headers|ok|add|append|push|map|toString|format|GET|POST|of\w*|statusCode|body)$|BodyHandlers|^(JSON|String|Integer|Math|console|json|print|len|str|int|range|URI|System\.out)\b|^java\.net\.(URI|http\.HttpRequest)\b/.test(n.name), clock = n => /(^|\.)(sleep|random|randint|choice|uuid4|randomUUID|nextInt|getenv)$|(^|\.)(now|today|utcnow)$/.test(n.name) && !/nanoTime|currentTimeMillis/.test(n.name);
  return {sys, far, clock};
}
function ownOffers(f) {
  const seen = new Set(f.mocks.map(mockId)), reach = ownReach(), out = [], add = (n, why) => { if (n && !seen.has(n.id) && mockable(n) && (!ownLang(f) || langOf(n) === ownLang(f)) && !ownTest(n.path)) { seen.add(n.id); out.push([n, why]); } }, mine = new Set(f.steps.map(s => s.file + '#' + s.qualname));
  const calls = own && own.run && own.run.calls ? own.run.calls : R && R.calls && !R.pair && !R.read && act && act.real ? R.calls : null, ran = calls ? calls.filter(c => !c.mod && !c.lost && !mine.has(c.n.id)).map(c => c.n) : [];
  if (!ran.length) for (const s of f.steps) { const n = s.kind !== 'value' && nodeAt(s); if (n) try { for (const c of readSteps(n).calls.slice(1)) ran.push(c.n); } catch {} }
  /* The library calls themselves come first: a mock there leaves all of your own code running. */
  const been = new Set(ran), libs = [...ownLibs().values()], {sys, far, clock} = ownOutside();
  for (const n of libs) if (n.at.some(a => been.has(a.n)) && far(n)) add(n, 'reaches outside the code (' + sys(n) + ')'); for (const n of libs) if (n.at.some(a => been.has(a.n)) && clock(n)) add(n, 'different every time, or slow');
  for (const s of f.steps) if (s.kind !== 'value' && nodeAt(s)) been.add(nodeAt(s)); for (const n of been) for (const e of n.outs) if (e.kind === 'calls' && ownBare(e.b)) add(e.b); for (const n of ran) if (reach.has(n.id)) add(n, 'reaches outside the code (' + reach.get(n.id) + ')'); for (const n of ran) add(n, calls ? 'ran in this flow' : 'called on the way'); for (const n of libs) if (far(n)) add(n, 'reaches outside the code (' + sys(n) + ')'); for (const id of reach.keys()) add(N.get(id), 'reaches outside the code (' + reach.get(id) + ')'); return out;
}
/* What is still empty in a step gets a value to start from, so that it can run at once. Another round (k) changes only
   what nobody typed over. */
function ownSample(s, n, k) {
  const {L, ps, method} = callShape(n), auto = s.auto = s.auto || {}; s.round = k;
  const one = (box, key, type, name, id) => { const cur = box[key]; if (k && (auto[id] === undefined || JSON.stringify(cur) !== auto[id])) return; if (cur && cur.kind === 'expr' && /^[A-Za-z_]\w*$/.test(cur.value) && !formPlain(L, cur.value)) return; const v = formSample(L, k ? ownStart(L, type) : cur, type, name, k); box[key] = v; auto[id] = JSON.stringify(v); };
  if (method) one(s, 'self', classOf(n), classOf(n), '.self'); for (const p of ps) if (p.def === null && !p.star) one(s.vals, p.name, p.type, sampleName(p.name, classOf(n)), p.name);
}
/* Everything the steps may call, as far as the code shows it: the functions of the project, and those of libraries. */
function ownMay(f, steps = f.steps) {
  const lang = ownLang(f), start = steps.map(s => s.kind !== 'value' && nodeAt(s)).filter(Boolean), seen = new Set(start), q = [...start], taken = new Set(f.mocks.map(mockId));
  for (let i = 0; i < q.length && seen.size < 800; i++) for (const e of q[i].outs) if (e.kind === 'calls' && !seen.has(e.b) && group(e.b) === 'function') { seen.add(e.b); q.push(e.b); }
  const fns = q.slice(start.length).filter(n => mockable(n) && (!lang || langOf(n) === lang) && !ownTest(n.path) && !taken.has(n.id)), O = ownOutside(), libs = [...ownLibs().values()].filter(n => n.at.some(a => seen.has(a.n)) && !taken.has(n.id) && (!lang || n.language === lang) && (O.far(n) || O.clock(n)));
  const reach = ownReach(), out = new Set([...fns.filter(n => reach.has(n.id)).map(n => reach.get(n.id)), ...libs.map(n => O.sys(n)).filter(Boolean)]); return {start, fns, libs, out: [...out]};
}
/* The results a step can use, with the type of each when the code tells it. */
const ownBefore = i => own.steps.slice(0, i).map((s, j) => ({s, j})).filter(x => x.s.as).map(({s, j}) => { const n = s.kind !== 'value' && nodeAt(s), m = s.kind === 'value' && s.value && /^(?:new\s+)?([A-Z]\w*)\s*(?:::new\s*)?[({]/.exec(s.value.value); return {name: s.as, step: j + 1, type: s.make && n ? n.parent.name : n ? backType(n) : m ? m[1] : ''}; });
const ownThen = (L, r, t) => r.then === 'real' ? 'runs for real' : (r.then === 'fail' ? 'fails with ' : 'gives ') + (r.value ? ownCut(ownWords(L, r.value), 50) : nothingBack(L, t) || !r.value ? 'nothing' : '…');
const ownWhen = (L, r) => (r.when === 'values' ? 'for ' + (Object.entries(r.values || {}).filter(e => e[1]).map(([k2, v]) => k2 + ' = ' + ownCut(ownWords(L, v), 24)).join(', ') || 'any inputs') : r.when === 'test' ? 'when ' + ownCut(r.test || '…', 40) : 'every call') + (r.times ? r.times === 1 ? ', once' : ', ' + r.times + ' times' : '');
const ownStandIn = L => ({python: 'mock(SomeClass) makes a stand-in object, reply(200, {...}) an answer from the web.', javascript: "mock('name') makes a stand-in object whose methods you can mock.", java: 'mock(SomeType.class) makes a stand-in object, reply(200, "...") an answer from the web.'}[L.id]);

/* ---- Running, saving ---- */
async function ownRun(f = own, o = {}) {
  if (rbusy || !runLive()) return; const no = ownMissing(f); if (no) return ownSay(no, true); const q = ownPack(f), b = $('ownrun'); if (o.bare) q.mocks.forEach(m => { m.on = false; }); if (!q.name) q.name = q.kind === 'command' ? q.command : q.steps.filter(s => s.kind !== 'value').map(s => ownName(s).split('.').pop()).join(', then ');
  if (o.bare) q.name += ', nothing mocked'; if (b) { b.disabled = true; b.textContent = 'Running…'; } ownSay('Running for real…'); const r = await runAsk({flow: q}); if (b) { b.disabled = false; b.textContent = 'Run the scenario'; }
  if (!r.events || !r.events.length) { ownSay('It did not run. ' + (r.error || '') + (r.output ? '\n' + r.output.slice(-600) : ''), true); return null; }
  r.flow = r.flow || q; r.draft = o.bare ? null : f; f.run = o.bare ? f.run : r; (M.runs = M.runs || []).push(r); if (o.quiet) return r; sceneHide(); own = null; runShow(r); return r;
}
async function ownSend(what) { try { const res = await fetch('/flows', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({token: M.live.token, ...what})}), r = await res.json(); return res.ok ? r : {error: r.error || 'It could not be saved.'}; } catch { return {error: 'The map is no longer running in your terminal. Start it again with --live.'}; } }
async function ownSave() {
  const f = own; if (!f.name.trim()) { ownSay('Give your scenario a name first.', true); $('scene').querySelector('.nm').focus(); return; } const no = ownMissing(f); if (no) return ownSay(no, true);
  const q = ownPack(f), there = (M.live.flows || []).some(x => x.name === q.name); if (there && f.saved !== q.name && f.sure !== q.name) { f.sure = q.name; return ownSay('There is already a scenario called "' + q.name + '". Save again to replace it.', true); }
  const r = await ownSend({save: q, was: there ? q.name : f.saved || undefined}); if (r.error) return ownSay(r.error, true); M.live.flows = r.flows; f.saved = q.name; ownDraw(); ownSay('Saved in ' + r.file + '. Run it from a terminal with --flow "' + q.name + '".');
}
async function ownDelete() { const f = own; if (f.sureGone !== f.saved) { f.sureGone = f.saved; return ownSay('Delete "' + f.saved + '" from the project? Press Delete again.', true); } const r = await ownSend({remove: f.saved}); if (r.error) return ownSay(r.error, true); M.live.flows = r.flows; f.saved = null; ownDraw(); ownSay('Deleted. What you see here is still open, and can be saved again.'); }
/* The saved flows, in the list under the bar. */
function ownRows(pickRow, has) {
  const out = [], seen = ownRows.seen = f => f.kind === 'command' ? f.command : (f.steps || []).filter(s => s.kind !== 'value').map(s => ownName(s)).join(', then '), mocked = f => { const k = (f.mocks || []).filter(m => m.on !== false).length; return k ? ' · ' + words(k, 'mock') : ''; };
  const list = (M.live && M.live.flows || []).filter(f => has(f.name)); if (list.length) out.push(el('h4', {textContent: 'Your scenarios'}), ...list.map(f => pickRow(f.name, seen(f) + mocked(f), () => { const d = ownUnpack(f); d.saved = f.name; ownOpen(d); })));
  const make = []; if (has('build a scenario')) make.push(pickRow('+ Build a scenario', 'Pick a function or a method, fill in its values in a form, and skip parts of the code with mocks', () => ownOpen(ownNew()))); if (ownKept && has('go on with the scenario you were building')) make.push(pickRow('Go on with the scenario you were building', (ownKept.name || ownRows.seen(ownKept) || 'not run yet') + mocked(ownKept), () => ownOpen(ownKept, {open: ownKept.at && ownKept.at[0] === 'step' ? ownKept.at[1] : undefined})));
  if (make.length) out.unshift(el('h4', {textContent: 'Build a scenario'}), ...make); return out;
}
/* "Mock it" on a step: the flow behind this run, with a mock for the function of that step. */
function ownFrom(run) {
  if (run.draft) return {...run.draft, run}; if (run.flow) return Object.assign(ownUnpack(run.flow), {run, saved: (M.live && M.live.flows || []).some(f => f.name === run.flow.name) ? run.flow.name : null});
  if (run.call) { const c = run.first, n = N.get(run.call.file + '#' + run.call.qualname), f = ownNew({run}); if (n) { const s = ownStep(n), {ps} = callShape(n); s.self = run.call.self || s.self; for (const p of ps) { const a = (run.call.args || []).find(a => a.name.replace(/^(\*+|\.\.\.)/, '') === p.name); s.vals[p.name] = a && a.kind !== 'none' ? {kind: a.kind, value: a.value} : null; } f.steps.push(s); } return f; }
  return ownNew({kind: 'command', command: run.command, run});
}
function ownMockStep(c) {
  const real = c.a || c.b || c, run = real.run, f = ownFrom(run), n = c.lib ? ownLibs().get('outside:' + langOf(c.n) + ':' + c.lib) || c.n : c.n; let i = f.mocks.findIndex(m => mockId(m) === n.id); if (i < 0) { f.mocks.push(ownMock(n, real)); i = f.mocks.length - 1; } ownOpen(f, {mock: i, open: null});
}

/* ---- What a run of a flow shows ---- */
/* Which recorded call belongs to which step, and what went as it should. */
function ownRead(run) {
  const by = new Map((run.mocks || []).map((m, i) => [i, m])); for (const c of run.calls) if (c.mock) { c.mock.of = by.get(c.mock.no); }
  if (!run.flow || run.flow.kind === 'command') return; run.steps = []; let at = 0;
  (run.flow.steps || []).forEach((s, i) => { if (s.kind === 'value') return; const n = nodeAt(s), said = (run.said || []).find(d => d.step === i); if (!said) return; for (let j = at; j < run.tops.length; j++) { const c = run.tops[j]; if (!c.mod && c.n === n) { run.steps[i] = c; c.stepNo = i; c.said = said; at = j + 1; break; } } });
}
/* How often a mock was used: [did it go as it should, in words]. */
function ownUsed(m) {
  const n = m.used.reduce((a, b) => a + b, 0) - m.rules.reduce((a, r, i) => a + (r.then === 'real' ? m.used[i] : 0), 0), real = m.passed, wrong = m.calls !== null && m.calls !== undefined && m.calls !== n;
  return [wrong ? false : n > 0 || m.calls === 0 ? true : null, (n ? 'answered ' + words(n, 'call') : real ? 'gave no answer' : 'never called in this run') + (real ? ', ' + words(real, 'call') + ' ran for real' : '') + (wrong ? ', expected ' + m.calls : '')];
}
function ownScore(run) {
  const list = []; for (const d of run.said || []) if (d.ok !== undefined || d.failed) list.push(!!d.ok); for (const m of run.mocks || []) if (m.calls !== null && m.calls !== undefined) list.push(ownUsed(m)[0] === true); return {all: list.length, good: list.filter(Boolean).length};
}
function ownButton(run) { const b = $('rres'), s = ownScore(run), on = !run.pair && !run.read && !!(run.flow || (run.mocks || []).length); b.hidden = !on; if (!on) return; b.textContent = s.all ? (s.good === s.all ? '✓ ' : '✗ ') + s.good + ' of ' + words(s.all, 'check') : 'How it went'; b.style.color = !s.all ? '' : s.good === s.all ? 'var(--back)' : 'var(--red)'; }
function ownResults() {
  const m = $('rmsg'), run = R; if (!m.hidden && m.dataset.own) return runSay('');
  const s = ownScore(run), mocks = run.mocks || [], list = el('div', {className: 'own2'}), row = (ok, a, b, f, cls = '') => list.append(el('button', {className: 'line ' + cls, onclick: f || (() => {}), title: f ? 'Go there' : ''}, el('b', {className: ok === null ? '' : ok ? 'okk' : 'noo', textContent: ok === null ? '·' : ok ? '✓' : '✗'}), el('span', {textContent: a}), el('span', {}, ...[].concat(b)))), go = c => c && (() => { runSay(''); runPause(); runZoomTo(c); runTo(c.m0); });
  const word = !s.all ? 'It ran' : s.good === s.all ? 'All as expected' : words(s.all - s.good, 'check') + ' did not come out';
  list.append(el('h5', {}, el('span', {className: !s.all ? '' : s.good === s.all ? 'okk' : 'noo', textContent: word + '.'}), el('button', {textContent: 'Change the scenario', onclick: () => ownOpen(ownFrom(run))}), ...(mocks.length && runLive() ? [el('button', {textContent: 'Compare with nothing mocked', title: 'Run it again with the real functions, and see both side by side', onclick: async e => { const b = e.target; b.disabled = true; b.textContent = 'Running…'; const r = await ownRun(ownFrom(run), {bare: true, quiet: true}); b.disabled = false; b.textContent = 'Compare with nothing mocked'; if (r) { readKeep(r); runShow(pairRuns(run, null, r, null)); } else b.after(' It did not run without the mocks.'); }})] : [])));
  if (run.flow && run.flow.kind !== 'command') run.flow.steps.forEach((q, i) => { const d = (run.said || []).find(d => d.step === i), c = (run.steps || [])[i], name = q.as || ownName(q); if (!d) return row(null, (i + 1) + '. ' + name, 'did not come this far', null); const odd = d.check === 'equals' && !d.ok, short = t => odd ? t : rshort(t), got = c && c.how && c.how !== 'y' ? withDigits(odd ? 99 : 0, () => rtext(c.ret, 200)) : short(d.got); row(d.ok === undefined ? d.failed ? false : null : d.ok, (i + 1) + '. ' + name, (d.failed ? 'failed with ' : q.kind === 'value' ? '' : 'gave ') + (q.kind === 'value' ? /@[0-9a-f]+$/.test(d.got) ? q.value.value : short(d.got) : got) + (d.check === 'equals' && !d.ok && d.want !== undefined ? ', expected ' + d.want : d.check === 'true' ? (d.ok ? ', and ' : ', but not ') + ownWords(null, q.check.value) : d.check === 'fails' ? d.ok ? ', as it should' : d.failed ? ', expected ' + q.check.value : ', and it should have failed' + (q.check.value ? ' with ' + q.check.value : '') : ''), go(c)); });
  else if (run.flow) row(run.exit === 0, 'The command', run.exit === 0 ? 'ran to the end' : 'ended with exit code ' + run.exit, null);
  mocks.forEach((q, i) => { const [ok, t] = ownUsed(q), c = run.calls.find(c => c.mock && c.mock.no === i); row(ok, ownName(q), [el('span', {className: 'mk', textContent: 'MOCKED'}), ' ' + t], go(c), 'skip'); });
  runSay(''); m.hidden = false; m.className = ''; m.replaceChildren(list); m.dataset.own = 1; $('rres').setAttribute('aria-expanded', true);
}
/* The note on the card of a mocked step. */
function ownCard(c) {
  const m = c.mock.of, r = m && m.rules[c.mock.rule], L = m && SPEAK[m.language], t = m && nodeAt(m) ? backType(nodeAt(m)) : '';
  return el('div', {className: 'mocked'}, el('span', {className: 'mk', textContent: 'MOCKED'}), ' Its own code was skipped. ' + (r ? 'Your mock says: ' + ownWhen(L, r) + ', ' + ownThen(L, r, t) + '. ' : ''), ...(m ? [el('button', {textContent: 'Change the mock', onclick: () => ownMockStep(c)})] : []));
}
/* On the timeline a mocked call is hatched, with a dashed edge. */
function ownHatch(t, x, y, w, h, ink) { t.save(); t.beginPath(); t.rect(x, y, w, h); t.clip(); t.globalAlpha = .3; t.strokeStyle = ink; t.lineWidth = 1.5; t.beginPath(); for (let i = x - h - ((x - h) % 7); i < x + w; i += 7) { t.moveTo(i, y + h); t.lineTo(i + h, y); } t.stroke(); t.restore(); }
/* On the map a mocked function has a dashed edge and says so. */
function ownTag(n, q) {
  if (!act.real.mockedAt || !act.real.mockedAt.has(n) || q.w < 26) return; g.globalAlpha = 1; g.strokeStyle = P.ink; g.lineWidth = 1.4; g.setLineDash([4, 3]); g.strokeRect(q.x - 2, q.y - 2, q.w + 4, q.h + 4); g.setLineDash([]); if (q.w < 60) return; const s = 10.5, w = textW('MOCKED', CODEB) * s + 10; g.fillStyle = P.ink; g.fillRect(q.x + q.w - w + 2, q.y - 10, w, 15); g.fillStyle = P.on; put('MOCKED', q.x + q.w - w + 7, q.y - 2.5, s, CODEB);
}
