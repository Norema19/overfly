'use strict';
/* Mocks for JavaScript and TypeScript: finds a function in the text of a script and puts a question at its start,
   "is there an answer for these inputs?". With an answer the function gives it and its own code does not run.
   Only the text in memory changes, never a file. Used by the recorder and by codemap_hooks.mjs. */
const MARK = 'globalThis.__codemapMock(', VIA = 'globalThis.__codemapVia(', AFTER = '/*codemap: put in after translation*/';
/* From an opening bracket to just after the one that closes it, past strings and comments. */
function past(s, i) {
  let depth = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'" || c === '`') { for (i++; i < s.length && s[i] !== c; i++) if (s[i] === '\\') i++; continue; }
    if (c === '/' && s[i + 1] === '/') { i = s.indexOf('\n', i); if (i < 0) return -1; continue; }
    if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i) + 1; if (!i) return -1; continue; }
    if ('([{'.includes(c)) depth++; else if (')]}'.includes(c) && !--depth) return i + 1;
  }
  return -1;
}
const blank = (s, i) => { for (;;) { const m = /^(\s+|\/\/[^\n]*|\/\*[^]*?\*\/)/.exec(s.slice(i, i + 4000)); if (!m) return i; i += m[0].length; } };
/* Past a TypeScript result type, to the "{" or "=>" after it. */
function pastType(s, i) {
  let want = true; i = blank(s, i + 1);
  while (i < s.length) {
    const c = s[i];
    if (c === '{' && !want) return i; if (c === '=' && s[i + 1] === '>') return i; if (c === ';' || c === '}') return -1;
    if ('([{'.includes(c)) { i = blank(s, past(s, i)); want = false; if (s.startsWith('=>', i) && c === '(') { const j = blank(s, i + 2); if (s[j] !== '{') { i = j; want = true; } } continue; }
    if (c === '<') { let d = 0; for (; i < s.length; i++) { if (s[i] === '<') d++; else if (s[i] === '>' && s[i - 1] !== '=' && !--d) { i++; break; } } i = blank(s, i); want = false; continue; }
    if (c === '|' || c === '&') { i = blank(s, i + 1); want = true; continue; }
    const m = /^[\w$.]+|^(['"]).*?\1/.exec(s.slice(i, i + 400)); if (m) { i = blank(s, i + m[0].length); want = /^(keyof|typeof|readonly|is|asserts|extends|infer)$/.test(m[0]); continue; }
    i = blank(s, i + 1);
  }
  return -1;
}
/* Where the body starts: {at, arrow, bare, star, async}, or null. `fits(index)` says whether a place is on the right lines. */
function find(s, name, method, fits) {
  const q = name.replace(/[$]/g, '\\$&'), out = [];
  const ways = [
    ['fn', new RegExp('(?<![\\w$.])(async\\s+)?function\\s*(\\*)?\\s*' + q + '\\s*(?=[(<])', 'g')],
    ['set', new RegExp('(?<![\\w$])#?' + q + '\\s*(?::[^=;\\n]*(?:=>[^=;\\n]*)?)?[=:]\\s*(?:\\/\\*[^*]*\\*\\/\\s*)?(?:[\\w$.]+(?:<[^>(]*>)?\\(\\s*(?:\\/\\*[^*]*\\*\\/\\s*)?)*(async\\s+|async(?=\\())?(?:(function)\\s*(\\*)?\\s*[\\w$]*\\s*)?(?=[(<]|[\\w$]+\\s*=>)', 'g')],
    ['way', new RegExp('(?<![\\w$.])(async\\s+)?(\\*\\s*)?#?' + q + '\\s*(?=[(<])', 'g')]];
  for (const [kind, re] of method ? [ways[2], ways[1]] : [ways[0], ways[1], ways[2]]) for (let m; (m = re.exec(s));) {
    const lead = m[0].length - m[0].trimStart().length; if (!fits(m.index + lead)) continue;
    let i = m.index + m[0].length, arrow = false; const one = kind === 'set' && !m[2] && /^([\w$]+)\s*=>/.exec(s.slice(i, i + 200));
    if (one) { arrow = true; i = blank(s, i + one[0].length); }
    else {
      if (s[i] === '<') { let d = 0; for (; i < s.length; i++) { if (s[i] === '<') d++; else if (s[i] === '>' && s[i - 1] !== '=' && !--d) { i++; break; } } i = blank(s, i); }
      if (s[i] !== '(') continue; i = past(s, i); if (i < 0) continue; i = blank(s, i); if (s[i] === ':') i = pastType(s, i); if (i < 0) continue;
      if (kind === 'set' && !m[2]) { if (!s.startsWith('=>', i)) continue; arrow = true; i = blank(s, i + 2); }
    }
    const block = s[i] === '{'; if (!block && !arrow) continue;
    out.push({at: block ? i + 1 : i, arrow, bare: !block, star: kind === 'fn' ? !!m[2] : kind === 'set' ? !!m[3] : !!m[2], async: !!m[1]}); return out[0];
  }
  return null;
}
/* The words and signs of a script, past strings, comments and regular expressions. A bracket knows its partner. */
const WORDS = /^(await|return|typeof|void|delete|yield|in|of|case|throw|new|else|do|instanceof|default|extends|if|while|for|switch|with|catch)$/;
function tokens(s) {
  const out = [], open = [], n = s.length; let i = 0; const add = (t, v, a, b) => out.push({t, v, s: a, e: b, mate: -1});
  const close = v => { const o = open.pop(); add('p', v, i, i + 1); if (o !== undefined) { out[o].mate = out.length - 1; out[out.length - 1].mate = o; } i++; return o === undefined ? '' : out[o].v; };
  const template = () => { for (; i < n; i++) { if (s[i] === '\\') { i++; continue; } if (s[i] === '`') { close('`)'); return; } if (s[i] === '$' && s[i + 1] === '{') { open.push(out.length); add('p', '${', i, i + 2); i += 2; return; } } };
  while (i < n) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && s[i + 1] === '/') { i = s.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i) + 2; if (i < 2) break; continue; }
    if (c === '#' && s[i + 1] === '!' && !i) { i = s.indexOf('\n'); if (i < 0) break; continue; }
    if (/[A-Za-z_$#\u0080-\uffff]/.test(c)) { let j = i + 1; while (j < n && /[\w$\u0080-\uffff]/.test(s[j])) j++; add('w', s.slice(i, j), i, j); i = j; continue; }
    if (/\d/.test(c) || c === '.' && /\d/.test(s[i + 1] || '')) { let j = i + 1; while (j < n && (/[\w]/.test(s[j]) || s[j] === '.' && /\d/.test(s[j + 1] || ''))) j++; add('n', '', i, j); i = j; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < n && s[j] !== c && s[j] !== '\n') j += s[j] === '\\' ? 2 : 1; add('s', '', i, j + 1); i = j + 1; continue; }
    if (c === '`') { open.push(out.length); add('p', '`', i, i + 1); i++; template(); continue; }
    if (c === '/') { const p = out[out.length - 1], after = p && (p.t === 'n' || p.t === 's' || p.t === 'w' && !WORDS.test(p.v) || /^(\)|\]|\}|`\))$/.test(p.v)); if (!after) { let j = i + 1, set = false; for (; j < n && s[j] !== '\n'; j++) { if (s[j] === '\\') j++; else if (s[j] === '[') set = true; else if (s[j] === ']') set = false; else if (s[j] === '/' && !set) break; } j++; while (/[a-z]/.test(s[j] || '')) j++; add('s', '', i, j); i = j; continue; } }
    if ('([{'.includes(c)) { open.push(out.length); add('p', c, i, i + 1); i++; continue; }
    if (')]}'.includes(c)) { if (close(c) === '${') template(); continue; }
    if (c === '?' && s[i + 1] === '.' && !/\d/.test(s[i + 2] || '')) { add('p', '?.', i, i + 2); i += 2; continue; }
    add('p', c, i, i + 1); i++;
  }
  return out;
}
/* The first word of the expression that ends at token k, such as "this" in this.pool.query. */
function startOf(T, k) {
  for (;;) {
    let t = T[k]; if (!t) return -1; if (t.v === '!' && t.t === 'p') { k--; continue; }
    if (t.t === 'p') {
      if (t.mate < 0) return -1; k = t.mate; const p = T[k - 1];
      if (t.v === '}') return k; if (p && (p.t === 'w' && !WORDS.test(p.v) || p.t === 'p' && /^(\)|\]|`\)|!)$/.test(p.v))) { k--; continue; } if (p && p.v === '?.') { k -= 2; continue; } return k;
    }
    const p = T[k - 1]; if (p && (p.v === '.' || p.v === '?.')) { k -= 2; continue; }
    if (p && p.v === 'new') return k - 1; return k;
  }
}
/* The places where a mocked function is called. The call goes through __codemapVia, which gives the answer or calls the real one. */
function calls(s, sites, lineOf, exact) {
  const edits = [], missing = [], T = tokens(s); const column = i => i - s.lastIndexOf('\n', i - 1) - 1;
  const at = []; T.forEach((t, k) => { if (t.t !== 'w') return; let n = k + 1; if (T[n] && T[n].v === '!') n++; if (T[n] && T[n].v === '<') { let d = 0, j = n; for (; j < T.length && j < n + 80; j++) { if (T[j].v === '<') d++; else if (T[j].v === '>' && !--d) break; } if (d === 0 && T[j + 1] && T[j + 1].v === '(') n = j + 1; } let wrap = -1; if (T[n] && T[n].v === ')') { const o = T[n].mate; if (T[o + 1] && T[o + 1].t === 'n' && T[o + 2] && T[o + 2].v === ',') { wrap = o; n++; } } let opt = false; if (T[n] && T[n].v === '?.') { opt = true; n++; } if (T[n] && T[n].v === '(' && !/^(function|if|for|while|switch|catch|super|import)$/.test(t.v) && !(T[k - 1] && /^(function|new)$/.test(T[k - 1].v))) at.push({k, n, wrap, opt, name: t.v}); });
  for (const c of sites) {
    const parts = String(c.outside || c.call).split('.'), names = [c.call, parts[parts.length - 1], 'default'], on = at.filter(a => { if (!names.includes(a.name)) return false; const l = lineOf(T[a.k].s, c.file); return l === -1 || l >= c.line && l <= c.to; });
    let hit = []; for (const n of names) { hit = on.filter(a => a.name === n); if (hit.length) break; }
    if (exact && c.col !== undefined) hit = hit.filter(a => column(T[a.k].e) === c.col && lineOf(T[a.k].s, c.file) === c.line);
    else if (hit.length > 1 && lineOf(T[hit[0].k].s, c.file) !== -1) { const same = hit.filter(a => { const l = lineOf(T[a.k].s, c.file); return l === c.line; }); if (same.length) hit = same; const near = hit.filter(a => T[a.k - 1] && /^\??\.$/.test(T[a.k - 1].v) && T[a.k - 2] && T[a.k - 2].v.includes(parts[parts.length - 2] || '\0')); if (near.length) hit = near; }
    if (!hit.length) { missing.push(c); continue; }
    for (const a of hit) {
      if (a.taken) continue; a.taken = true; const dot = T[a.k - 1] && /^\??\.$/.test(T[a.k - 1].v) && a.wrap < 0, from = a.wrap >= 0 ? a.wrap : dot ? startOf(T, a.k - 2) : a.k; if (from < 0 || T[from].v === 'super') { missing.push(c); continue; }
      const p = T[from - 1], next = T[T[a.n].mate + 1], then = T[T[a.n].mate + 2]; let how = ''; if (p && p.v === 'await' || next && /^\??\.$/.test(next.v) && then && /^(then|catch|finally)$/.test(then.v)) how += 'w';
      if (!dot) how += 'f'; let chain = a.opt; for (let k = from; k < a.k; k++) if (T[k].v === '?.') chain = true; if (chain) how += 'q';
      const upto = a.wrap >= 0 ? T[T[a.wrap].mate].e : T[a.k].e, tail = `,${JSON.stringify(a.name)},"~${how}")${chain && !a.opt ? '?.' : ''}`;
      edits.push([T[from].s, 0, `${/[\w$]/.test(s[T[from].s - 1] || '') ? ' ' : ''}${VIA}${c.no},${c.k},`, 1, upto]); edits.push(dot ? [T[a.k - 1].s, T[a.k].e - T[a.k - 1].s, tail, 2, 0] : [upto, 0, tail, 2, 0]);
    }
  }
  return {edits, missing};
}
/* The text with the question in it. `lineOf(index, file)` gives the line in the file as written, 0 when it is not from there, -1 when nobody knows.
   `exact` says that the text is the file as written, so that columns count too. */
function put(s, mocks, lineOf, exact) {
  const spots = [], missing = [], sites = mocks.filter(m => m.call), got = sites.length ? calls(s, sites, lineOf, exact) : {edits: [], missing: []};
  missing.push(...got.missing); spots.push(...got.edits);
  for (const m of mocks) {
    if (m.call) continue;
    const parts = m.qualname.split('.'), name = parts[parts.length - 1];
    const p = find(s, name, parts.length > 1, i => { const l = lineOf(i, m.file); return l === -1 || l >= m.start && l <= m.end; }); if (!p) { missing.push(m); continue; }
    const names = (m.params || []).map((q, k) => /^[A-Za-z_$][\w$]*$/.test(q.name) ? `${JSON.stringify(q.name)}:typeof ${q.name}==="undefined"?undefined:${q.name}` : p.arrow ? '' : `${JSON.stringify(q.name)}:arguments[${k}]`).filter(Boolean).join(','), ask = `${MARK}${m.no},{${names}},${p.arrow ? 'undefined' : 'this'})`, give = 'globalThis.__codemapGiven()';
    spots.push([p.at, 0, p.bare ? `${ask}?${give}:` : p.star ? `if(${ask}){yield* ${give};return}` : `if(${ask})return ${give};`, 0, 0]);
  }
  /* From the end to the start. At one place: first the end of a call, then a question, then the calls with the longest one outside. */
  const rank = e => e[3] === 2 ? 0 : e[3] === 0 ? 1 : 2; spots.sort((a, b) => b[0] - a[0] || rank(b) - rank(a) || a[4] - b[4]); for (const [at, less, text] of spots) s = s.slice(0, at) + text + s.slice(at + less);
  return {text: s, missing, count: spots.length};
}
/* The pieces that were put in, found again in a script: [line, first column, column after it], counted from 0. */
function pieces(s) {
  const out = []; for (let i = s.indexOf(MARK); i >= 0; i = s.indexOf(MARK, i + 1)) {
    /* A translator such as esbuild can have written the piece in its own way. */
    const lead = /(if\s*\(|return\s+)$/.exec(s.slice(Math.max(0, i - 12), i)), a = lead ? i - lead[0].length : i; let e = past(s, i + MARK.length - 1); const r = /^[\s)?{]*(return\b|yield\s*\*)?\s*globalThis\.__codemapGiven\(\)\s*[;:]?(\s*return\s*(void 0)?;?)?\s*/.exec(s.slice(e, e + 120)); if (r) e += r[0].length; if (r && /yield/.test(r[1] || '') && s[e] === '}') e++;
    const start = s.lastIndexOf('\n', a) + 1; let line = 0; for (let j = s.indexOf('\n'); j >= 0 && j < a; j = s.indexOf('\n', j + 1)) line++; out.push([line, a - start, e - start]); }
  return out;
}
/* What was put in made the lines longer: [line, first column, column after it, how many of those are extra]. */
function shifts(s, own) {
  const out = own.map(p => [p[0], p[1], p[2], p[2] - p[1]]), starts = [0]; for (let j = s.indexOf('\n'); j >= 0; j = s.indexOf('\n', j + 1)) starts.push(j + 1);
  const add = (i, n, extra) => { let a = 0, b = starts.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (starts[c] <= i) a = c; else b = c - 1; } out.push([a, i - starts[a], i - starts[a] + n, extra]); };
  for (const m of s.matchAll(/globalThis\.__codemapVia\(\d+,\d+,/g)) add(m.index, m[0].length, m[0].length);
  for (const m of s.matchAll(/,"([^"\\]*)","~(\w*)"\)(\?\.)?/g)) add(m.index, m[0].length, m[0].length - (m[2].includes('f') ? 0 : m[1].length + 1));
  const byLine = new Map(); for (const e of out.sort((a, b) => a[1] - b[1])) { if (!byLine.has(e[0])) byLine.set(e[0], []); byLine.get(e[0]).push(e); } return byLine;
}
/* All that has to go into one file: questions at the start of functions, and calls that go through __codemapVia. */
function spec(mocks) {
  const out = []; for (const m of mocks) { for (const p of m.places || (m.at ? [] : [m])) out.push({no: m.no, name: m.qualname, params: m.params, file: p.file, qualname: p.qualname, start: p.start, end: p.end}); (m.at || []).forEach((c, k) => out.push({no: m.no, k, name: m.qualname, outside: m.outside, ...c})); }
  return out;
}
/* A source map, made short: for every line of the script its places [column, file, line]. */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function readMap(text) {
  const m = JSON.parse(text); if (!m.mappings || !m.sources) return null; const lines = []; let src = 0, sl = 0;
  m.mappings.split(';').forEach((row, gl) => { let gc = 0; const out = []; for (const seg of row.split(',')) { if (!seg) continue; const v = []; let shift = 0, val = 0; for (const ch of seg) { const d = B64.indexOf(ch); val += (d & 31) << shift; if (d & 32) shift += 5; else { v.push(val & 1 ? -(val >> 1) : val >> 1); shift = val = 0; } } gc += v[0]; if (v.length >= 4) { src += v[1]; sl += v[2]; out.push([gc, src, sl]); } } if (out.length) lines[gl] = out; });
  return {sources: m.sources, sourceRoot: m.sourceRoot || '', lines};
}
module.exports = {put, pieces, shifts, spec, readMap, MARK, VIA, AFTER};
