/* ---- Code colouring ---- */
const runs = new Map(), links = new Map(), tokens = new Map();
/* Colouring only needs to be close, so one pattern per language is enough. */
const LEXERS = new Map();
function lexer(language) {
  let l = LEXERS.get(language); if (l) return l;
  const x = (M.project.syntax || {})[language] || {keywords: '', slash: true}, str = [], com = [];
  if (x.triple) str.push('"""[^]*?(?:"""|$)'); if (x.triple === 2) str.push("\'\'\'[^]*?(?:\'\'\'|$)");
  if (x.tick) str.push('`(?:\\\\[^]|[^`\\\\])*(?:`|$)');
  str.push('"(?:\\\\[^]|[^"\\\\\\n])*"?', x.char ? "'(?:\\\\[^\\n]+?|[^'\\\\\\n])'" : "'(?:\\\\[^]|[^'\\\\\\n])*'?");
  if (x.slash) com.push('//[^\\n]*', '/\\*[^]*?(?:\\*/|$)'); if (x.hash) com.push('#(?!\\[)[^\\n]*');
  l = {re: new RegExp(`((?:\\b[a-zA-Z]{1,3})?(?:${str.join('|')}))|(${com.join('|')})|(\\b\\d[\\w.]*)|([^\\W\\d]\\w*)|\\n`, 'gu'), kw: new Set(x.keywords.split(' '))};
  LEXERS.set(language, l); return l;
}
const DEFINES = new Set(['def', 'class', 'function', 'func', 'fn', 'fun', 'interface', 'struct', 'trait', 'enum', 'module', 'protocol', 'object']);
function lex(path) { let out = tokens.get(path); if (!out) tokens.set(path, out = lexed(lineSet(path).join('\n'), /\.sql$/i.test(path) ? 'sql' : /\.prisma$/i.test(path) ? 'prisma' : (N.get(path) || {language: M.changes && M.changes.lang[path]}).language)); return out; }
/* The same with the columns of the file, for what reads the code. Only a file with tabs is read twice. */
const rawToks = new Map(), rawLex = path => { if (rawSet(path) === lineSet(path)) return lex(path); let out = rawToks.get(path); if (!out) { const n = N.get(path); rawToks.set(path, out = lexed(fileText(path), (n || {language: M.changes && M.changes.lang[path]}).language)); } return out; };
function lexed(text, language) {
  const {re, kw} = lexer(language), out = [[]];
  let line = 0, base = 0, last = '', m; re.lastIndex = 0;
  const put = (a, b, t) => { if (b > a) out[line].push([a - base, b - base, t]); };
  const span = (s, e, t) => { let from = s; for (let i = s; i < e; i++) if (text[i] === '\n') { put(from, i, t); line++; base = from = i + 1; out[line] = []; } put(from, e, t); };
  while ((m = re.exec(text))) {
    if (!m[0]) { re.lastIndex++; continue; }
    const s = m.index, e = s + m[0].length;
    if (m[0] === '\n') { line++; base = e; out[line] = []; }
    else if (m[1] !== undefined) span(s, e, 's'); else if (m[2]) span(s, e, 'c'); else if (m[3]) put(s, e, 'n');
    else if (kw.has(m[4])) put(s, e, 'k'); else if (DEFINES.has(last)) put(s, e, 'd');
    if (m[0] !== '\n') last = m[4] || '';
  }
  return out;
}
/* A line as runs of one colour: [column, text, colour, link]. */
function lineRuns(n, no) {
  const key = n.path + '\n' + no; let r = runs.get(key); if (r) return r;
  const text = lineSet(n.path)[no - 1] || '', toks = lex(n.path)[no - 1] || [], ls = (links.get(n.path) || new Map()).get(no) || [];
  const cut = new Set([n.ind, text.length]), end = Math.min(text.length, n.ind + MAXCOL);
  for (const t of toks) { cut.add(t[0]); cut.add(t[1]); } for (const l of ls) { cut.add(l.a); cut.add(l.b); } cut.add(end);
  const at = [...cut].filter(c => c >= n.ind && c <= end).sort((a, b) => a - b); r = [];
  for (let i = 0; i < at.length - 1; i++) {
    const s = text.slice(at[i], at[i + 1]); if (!s.trim()) continue;
    const l = ls.find(l => l.a <= at[i] && l.b >= at[i + 1]), t = toks.find(t => t[0] <= at[i] && t[1] >= at[i + 1]);
    r.push([at[i] - n.ind, s, l ? "l" : t ? t[2] : "p", l || null, t && t[2] === 'd']);
  }
  if (text.length > end) r.push([MAXCOL, "…", "c", null]);
  runs.set(key, r); return r;
}

