
/* ---- What one function sets off, step by step, read from the code: the calls in it in the order they happen,
   each with what has to be true first. Nothing is run, so this is what can happen, not what did. ---- */
const BRACES = /^(javascript|typescript|tsx|java|kotlin|csharp|go|rust|php|swift|c|cpp)$/;
const callable = n => n && (group(n) === 'function' || group(n) === 'type');
/* The text of a part, its start line first, with the place where its own work begins (after its inputs). */
function bodyOf(n) {
  if (n.body) return n.body; const s = sourceFrom(n.path, n.range.startLine, 0, n.loc + 1), L = n.language, starts = [0]; for (let i = 0; i < s.text.length; i++) if (s.text[i] === '\n') starts.push(i + 1);
  const end = starts[n.range.endLine - n.range.startLine + 1] ?? s.text.length; s.text = s.text.slice(0, end); s.mask = s.mask.slice(0, end); let from = 0;
  if (group(n) === 'function') {
    const own = n.name.replace(/^.*[.:]/, '').replace(/[^\w$]/g, '\\$&'), m = s.mask.match(new RegExp('(?:^|[^\\w$.@])' + own + '\\s*(?:<[^()]*>|\\[[^()]*\\])?\\s*(\\(|[:=])')) || (/^(constructor|__init__|init)$/.test(own) ? null : s.mask.match(/()(\()/)), at = m ? m.index + m[0].length - 1 : -1;
    if (at >= 0) { const p = s.mask[at] === '(' ? between(s.text, s.mask, at) : null; from = p ? p.end : at + 1; if (!p) { const q = s.mask.slice(from).match(/^\s*(?:async\s*)?(?:function\b[^(]*)?(?=\()/), r = q && between(s.text, s.mask, from + q[0].length), a = r && s.mask.slice(r.end).match(/^\s*(?::[^=\n]*)?(?:=>|\{)/); if (a) from = r.end + a[0].length; else { const one = s.mask.slice(from).match(/^\s*(?:async\s+)?[\w$]+\s*=>/); if (one) from += one[0].length; } } }
    /* The block that holds the work itself is not a condition. */
    if (BRACES.test(L)) { const b = s.mask.slice(from).match(/^[^{;]*?\{/); if (b && !/=>\s*[^\s{]/.test(b[0]) && !/^\s*=[^>]/.test(b[0])) from += b[0].length; } else if (L === 'python') { const b = s.mask.slice(from).match(/^[^:]*:/); if (b) from += b[0].length; }
  }
  s.at = (line, col) => starts[line - n.range.startLine] + col; s.line = i => { let a = 0, b = starts.length - 1; while (a < b) { const m = a + b + 1 >> 1; if (starts[m] <= i) a = m; else b = m - 1; } return [n.range.startLine + a, i - starts[a]]; };
  s.starts = starts; s.from = from; return n.body = s;
}
const tidy = (s, most = 2000) => { s = s.replace(/\s+/g, ' ').trim(); while (s[0] === '(' && s.at(-1) === ')') { let d = 0, i = 0; for (; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')' && !--d) break; } if (i < s.length - 1) break; s = s.slice(1, -1).trim(); } return s.length > most ? s.slice(0, most - 1) + '…' : s; };
/* What stands around one place in the code: conditions, loops, error handling, functions that only run later. */
function around(n, s, at) { const all = BRACES.test(n.language) ? byBrace(n, s, at) : new Map(at.map(p => [p, byIndent(n, s, p)])); for (const [p, v] of all) all.set(p, once(v)); return all; }
function once(out) { return out.filter((c, i) => i === out.findIndex(d => d.t === c.t && d.s === c.s)); }
function clause(raw, mask, L) {                          /* the words that open a block, or stand before a call */
  const m = mask.trim(), cut = /^\s*/.exec(mask)[0].length, r = raw.slice(cut).trim(); let q;
  if ((q = m.match(/^guard\b([^]*)\belse$/))) return {t: 'else', s: tidy(r.slice(5, 5 + q[1].length))};
  if ((q = m.match(/(?:^|[=\s}])else\s+if\b/)) || (q = m.match(/(?:^|[=\s(}])(?:if|guard|unless)\b/))) return {t: 'if', s: tidy(r.slice(q.index + q[0].length)), not: /unless$/.test(q[0])};
  if (/(^|\})\s*else\b/.test(m)) return {t: 'else'};
  if ((q = m.match(/^(?:\w+:\s*)?(for|foreach|while|loop|do)\b/)) || (q = m.match(/^('\w+:\s*)(for|while|loop)\b/))) return {t: 'loop', s: tidy(r)};
  if (/(^|[\s=(])(switch|match|when|select)\b[^=;]*$/.test(m) || /\bswitch$/.test(m)) return {t: 'cases', s: tidy(r)};
  if ((q = m.match(/(?:^|\})\s*(catch|rescue|except)\b/))) return {t: 'error', s: tidy(r.slice(q.index + q[0].length))};
  if (/(^|\})\s*finally\b/.test(m)) return {t: 'end'};
  if ((q = m.match(/\bfunction\s+([\w$]+)|(?:const|let|var)\s+([\w$]+)\s*=|^([\w$]+)\s*:?=\s*func\b/)) && /(=>|\))\s*(:[^=]*)?$/.test(m) && /=>|\bfunc/.test(m)) return {t: 'later', by: q[1] || q[2] || q[3]};
  if (/(=>|->)$/.test(m) && !/^\s*case\b/.test(m) || /\bfunction\b[^{}]*\)?$/.test(m) || L === 'go' && /\bfunc\s*\([^{}]*$/.test(m) || L === 'cpp' && /\][ ]*(\([^{}]*\))?[^{}()]*$/.test(m) && /\[[^\]]*\]/.test(m)) return {t: 'later'};
  if (L === 'rust' && /\|[^|]*\|\s*(->.*)?$|\bmove$/.test(m)) return {t: 'later'};
  if (/^(kotlin|swift)$/.test(L) && /[\w)]$/.test(m) && !/^(do|try|else|class|struct|object|get|set|init|return|defer)\b/.test(m)) return {t: 'later'};
  if (/^defer$/.test(m)) return {t: 'end'};
  /* A method written out inside this function, as in an object made on the spot. */
  if (/^(java|csharp|javascript|typescript|tsx|php)$/.test(L) && /^(?:[\w<>\[\],.?@\s]+\s)?[\w$]+\s*\([^]*\)\s*(throws[^{]*|:[^{]*)?$/.test(m) && !/\bnew\b|=|^(if|for|while|switch|catch|synchronized|using|lock|fixed|with|return|try)\b/.test(m)) return {t: 'later'};
  return null;
}
function byBrace(n, s, at) {
  const L = n.language, {text, mask} = s, all = new Map(); at = [...new Set(at)].sort((a, b) => a - b); let next = 0; const top = () => stack[stack.length - 1], stack = [{c: '', from: s.from, seg: s.from, ifs: null}];
  for (let i = s.from; next < at.length && i <= at.at(-1); i++) {
    while (at[next] <= i) { all.set(at[next], stand(at[next])); next++; }
    const c = mask[i], f = top();
    if (c === '(' || c === '[') stack.push({c, from: i + 1, seg: i + 1});
    else if (c === '{') { const h = f.head && f.head.t === 'cases' && /(=>|->)\s*$/.test(mask.slice(f.seg, i)) ? null : clause(text.slice(f.seg, i), mask.slice(f.seg, i), L); if (h && h.t === 'else' && !h.s) { h.s = f.ifs || ''; h.past = (f.chain || []).slice(0, -1); } if (h && h.t === 'if') { const more = /(^|\})\s*else\s+if\b/.test(mask.slice(f.seg, i)); if (more) h.past = f.chain || []; f.chain = [...(more ? f.chain || [] : []), {s: h.s, not: h.not}]; f.ifs = h.s; } stack.push({c, from: i + 1, seg: i + 1, head: h}); }
    else if (c === ')' || c === ']') { if (stack.length > 1 && f.c !== '{') stack.pop(); }
    else if (c === '}') { while (stack.length > 1 && top().c !== '{') stack.pop(); if (stack.length > 1) stack.pop(); const p = top(); if (p.c === '{' || !p.c) { if (/^\s*(else|catch|finally|while)\b/.test(mask.slice(i + 1, i + 40)) || !/^\s*\n/.test(mask.slice(i + 1, i + 60)) && !/^\s*$/.test(mask.slice(i + 1))) p.seg = i + 1; else p.seg = i + 1; } }
    else if (c === ';') f.seg = i + 1;
    else if (c === ',' && f.c) { f.seg = i + 1; f.arm = null; }
    else if (c === '\n' && f.c !== '(' && f.c !== '[' && /^(go|kotlin|swift|javascript|typescript|tsx)$/.test(L) && !/[=(,&|?:+.\-]\s*$/.test(mask.slice(f.seg, i)) && !/^\s*[.?:&|+\-)]/.test(mask.slice(i + 1, i + 60)) && !/^\s*(else\s+)?(if|for|while)\s*\([^\n]*\)\s*$/.test(mask.slice(f.seg, i)) && !/^\s*else\s*$/.test(mask.slice(f.seg, i))) f.seg = i + 1;
  }
  return all;
  function stand(pos) { const out = []; stack.forEach((f, i) => {
    if (f.head) { if (f.head.t === 'cases') { const all = [...mask.slice(f.from, pos).matchAll(/(?:^|[\n;{}])\s*(case\b[^\n]*?(?::(?!:)|->|=>|\{|$)|default\b)/g)], arms = all.length ? all : [...mask.slice(f.from, pos).matchAll(/(?:^|[\n,}])\s*([^\n,{}][^\n{}]*?)\s*(?:=>|->)/g)], last = arms.at(-1); if (last) { const a = f.from + last.index + last[0].indexOf(last[1]); out.push({t: 'case', s: tidy(text.slice(a, a + last[1].length).replace(/^case\s+/, '').replace(/\s*(:|->|=>|\{)$/, ''))}); } } else out.push(f.head); }
    const next = stack[i + 1], a = f.seg, b = next ? next.from - 1 : pos, m = mask.slice(a, b), r = text.slice(a, b); if (next && next.head) return; let q;
    if ((q = m.match(/^\s*(?:else\s+)?(if|for|while|foreach)\s*(?=\()/))) { const p = between(r, m, q[0].length); if (p) { const cond = tidy(r.slice(q[0].length, p.end)); out.push(q[1] === 'if' ? /else\s*$/.test(m) || /\)\s*[^;]*;?\s*else\b/.test(m.slice(p.end - 1)) ? {t: 'else', s: cond} : {t: 'if', s: cond} : {t: 'loop', s: tidy(r.slice(0, p.end))}); } }
    else if (/^\s*else\b(?!\s+if)/.test(m)) out.push({t: 'else', s: f.ifs || ''});
    if (L === 'go' && /^\s*defer\b/.test(m)) out.push({t: 'end'}); if (L === 'go' && /^\s*go\s/.test(m)) out.push({t: 'apart'});
    const incase = f.head && f.head.t === 'cases';
    if (!incase && (/^(javascript|typescript|tsx|csharp)$/.test(L) ? /=>(?![^]*=>\s*$)/.test(m) || /=>/.test(m) : L === 'java' ? /->/.test(m) : L === 'rust' ? /(^|[(,=]\s*|\bmove\s*)\|[^|]*\|/.test(m) : L === 'php' ? /\bfn\s*\(.*\)\s*=>/.test(m) : false)) out.push({t: 'later'});
    if (/&&|\|\||\?\?|\?:|\s\?\s/.test(m)) { if (!/\|[^|]*\|/.test(m) || L !== 'rust') out.push({t: 'maybe'}); }
  }); return out; }
}
function byIndent(n, s, pos) {
  const {text, mask, starts} = s, out = [], ruby = n.language === 'ruby', py = !ruby; let [line] = s.line(pos), i = line - n.range.startLine; const first = group(n) === 'function' ? s.line(s.from)[0] - n.range.startLine + 1 : 0;
  const row = (j, t = mask) => t.slice(starts[j], (starts[j + 1] ?? t.length + 1) - 1), indent = j => { const r = row(j); return r.trim() ? r.length - r.trimStart().length : 1e9; };
  const before = mask.slice(starts[i], pos), after = row(i).slice(pos - starts[i]); let q;
  if (py ? /\blambda\b[^:]*:/.test(before) : /(\{|\bdo)\s*(\|[^|]*\|)?/.test(before) && !/\}/.test(before.slice(before.search(/\{|\bdo\b/)))) out.push({t: 'later'});
  if (/\b(and|or)\b|&&|\|\|/.test(before.replace(/^\s*(if|elif|while|unless)\b/, '')) || py && /\S\s+if\b.*\belse\b/.test(before) || !py && /\s\?\s/.test(before)) out.push({t: 'maybe'}); else if (py && /^[^#]*\)\s*if\b.*\belse\b/.test(after)) out.push({t: 'maybe'});
  if (py && /\sfor\s+[\w, ()]+\s+in\s/.test(after) && !/:\s*$/.test(after.replace(/.*\bin\b/, '') === after ? '' : before)) { q = row(i, text).slice(pos - starts[i]).match(/\bfor\s+[\w, ()]+?\s+in\s+[^)\]}]*/); if (q) out.push({t: 'loop', s: tidy(q[0])}); }
  if (ruby && (q = after.match(/\s(if|unless)\s+(.*)$/)) && !/^\s*(if|unless|elsif)\b/.test(before)) out.push({t: 'if', not: q[1] === 'unless', s: tidy(row(i, text).slice(pos - starts[i]).match(/\s(?:if|unless)\s+(.*)$/)[1])});
  let deep = indent(i), same = -1; const up = [];
  for (let j = i - 1; j >= first; j--) {
    const d = indent(j); if (d === 1e9 || !(d < deep || d === same)) continue; let t = row(j).trim(), raw = row(j, text).trim();
    if (/^[)\]}]/.test(t) && py) { same = d; deep = d; let k = j - 1; while (k >= first && indent(k) > d) k--; if (k < first) break; raw = tidy(text.slice(starts[k], starts[j + 1]), 400); t = tidy(mask.slice(starts[k], starts[j + 1]), 400); j = k; }
    deep = d; same = -1; if (py && /^(if|elif|for|while|with|except)\b/.test(t) && !/:$/.test(t)) { let bal = 0, e = j; for (; e < i; e++) { bal += (row(e).match(/[([{]/g) || []).length - (row(e).match(/[)\]}]/g) || []).length; if (!bal) break; } if (e < i && /:\s*$/.test(row(e))) { t = tidy(mask.slice(starts[j], starts[e + 1]), 400); raw = tidy(text.slice(starts[j], starts[e + 1]), 400); } }
    if (py && !/:\s*$/.test(t) && !/:\s*(#.*)?$/.test(t)) continue; const word = (t.match(/^(?:async\s+)?(?:[\w@.]+\s*(?:\|\|)?=\s*)?(if|elif|elsif|else|unless|for|while|until|loop|except|rescue|finally|ensure|def|case|when|in|begin|try|with|match)\b/) || [])[1], rest = word ? tidy(raw.slice(raw.search(new RegExp('\\b' + word + '\\b')) + word.length).replace(/:\s*$/, '')) : '';
    const chain = []; const above = () => { for (let k = j - 1; k >= first; k--) { if (indent(k) < d) break; if (indent(k) === d) { const u = row(k).trim(), w = (u.match(/^(?:[\w@.]+\s*=\s*)?(if|elif|elsif|unless|for|while|try|when|except|case|begin|rescue)\b/) || [])[1]; if (w) { const c = {w, s: tidy(row(k, text).trim().replace(new RegExp('^.*?\\b' + w + '\\b'), '').replace(/:\s*$/, ''))}; if (!/^(if|elif|elsif|unless)$/.test(w)) return chain[0] || c; chain.push(c); if (/^(if|unless)$/.test(w)) return chain[0]; } } } return chain[0] || null; }, past = from => chain.slice(from).map(c => ({s: c.s, not: c.w === 'unless'}));
    if (/^(if|elif|elsif|unless)$/.test(word)) { if (/^el/.test(word)) above(); up.push({t: 'if', s: rest, not: word === 'unless', past: past(0)}); } else if (word === 'else') { const a = above(); if (!a || /if|unless|when|case/.test(a.w)) up.push(a && a.w === 'unless' ? {t: 'if', s: a.s} : {t: 'else', s: a && /if/.test(a.w) ? a.s : '', past: past(1)}); }
    else if (/^(for|while|until|loop)$/.test(word)) up.push({t: 'loop', s: word + ' ' + rest}); else if (/^(except|rescue)$/.test(word)) up.push({t: 'error', s: rest}); else if (/^(finally|ensure)$/.test(word)) up.push({t: 'end'}); else if (word === 'when' || py && word === 'case') up.push({t: 'case', s: rest}); else if (word === 'def') up.push({t: 'later', by: (rest.match(/^[\w.?!]+/) || [''])[0]});
    else if (ruby && /(\bdo|\{)\s*(\|[^|]*\|)?$/.test(t)) up.push(/\.(each\w*|map|select|reject|times|flat_map|collect|any\?|all\?|find)\b/.test(t) ? {t: 'loop', s: tidy(raw.replace(/\s*(do|\{)\s*(\|[^|]*\|)?$/, ''))} : {t: 'later'});
  }
  return [...up.reverse(), ...out];
}
const says2 = c => says3({...c, s: tidy(c.s || '', 64)});
const says3 = c => c.t === 'readies' ? 'Spring runs it first' + (c.s ? ', ' + c.s : '') : c.t === 'asks' ? 'over the network' + (c.s ? ': ' + c.s : '') : c.t === 'sends' ? 'once the message is read' + (c.s ? ' from ' + c.s : '') : c.t === 'if' ? (c.not ? 'only unless ' : 'only if ') + c.s : c.t === 'else' ? c.s ? 'otherwise, so not: ' + c.s : 'only in the other case' : c.t === 'loop' ? /^(do|loop)?$/.test(c.s) ? 'repeats' : 'repeats: ' + c.s : c.t === 'case' ? 'only for case ' + c.s : c.t === 'error' ? 'only after an error' + (c.s ? ': ' + c.s : '') : c.t === 'later' ? 'in an inner function, so only once that is called' : c.t === 'maybe' ? 'can be skipped by what stands before it' : c.t === 'end' ? 'at the very end' : 'at the same time as the rest';

/* Every call in one part, in the order in which it happens. */
const NOTCALL = /^(if|for|while|switch|return|catch|function|await|new|sizeof|typeof|super|assert|not|and|or|in|is|elif|except|print|when|match|with|func|fn|fun|def|lambda|yield|throw|raise|else|do|foreach|using|lock|fixed|defined|isset|empty|array|list|echo|unset|import|require|include|void|make|len|append|panic|guard|let|var|case|init|self|this|cls|delete|instanceof|int|str|bool|float|dict|set|tuple|string|byte|char|double|long|isinstance|hasattr|getattr|Some|Ok|Err|None)$/;
function callsIn(n) {
  if (n.calls) return n.calls; if (!n.range || n.kind === 'file' || n.kind === 'folder' || group(n) === 'type' || n.kind === 'docs') return n.calls = {list: [], away: []}; if (isXml(n)) return chartCalls(n);
  const s = bodyOf(n), {text, mask} = s, list = [], known = new Set(), L = n.language;
  const close = i => { const o = mask.slice(i).match(/^\s*(::)?(<[^()]*?>|\[[^\[\]()]*\](?=\())?[!?.]*[ \t]*(?=\()/), g = o && between(text, mask, i + o[0].length); return g ? {a: i + o[0].length, b: g.end, parts: g.parts} : null; };
  const name = (e, p) => ({e, ...p, key: 0});
  for (const e of n.outs) for (const t of e.sites || []) { if (t.line < n.range.startLine || t.line > n.range.endLine) continue; const i = s.at(t.line, t.startCol), j = s.at(t.line, t.endCol); known.add(i); const over = CROSSES.has(e.kind); if (e.kind !== 'calls' && e.kind !== 'fires' && !over || !callable(e.b)) continue; if (i < s.from && !over) continue; const c = close(j); list.push({e, site: t, i, j, a: c ? c.a : j, b: c ? c.b : j, parts: c && !over ? c.parts : null, sure: e.sure && !t.guessed}); }
  const away = [], own = n.name.replace(/^.*[.:]/, '');
  for (const m of mask.slice(s.from).matchAll(/([\w$]+)(\s*!)?(?:::)?(?:<[\w\s,.<>\[\]?&:']*>)?\s*\(/g)) {
    const i = s.from + m.index, w = m[1]; if (known.has(i) || NOTCALL.test(w) || /^\d/.test(w) || /\b(def|function|func|fn|fun|class|new\s+class)\s+$/.test(mask.slice(Math.max(0, i - 14), i))) continue;
    const [line, col] = s.line(i), t = (rawLex(n.path)[line - 1] || []).find(t => t[0] <= col && t[1] > col); if (t && t[2] !== 'n' && t[2] !== 'p') continue;
    const c = close(i + w.length); if (!c) continue; if (/^(javascript|typescript|tsx|java|csharp|php|cpp|c)$/.test(L) && /^\s*(:[^{;]*)?\{/.test(mask.slice(c.b, c.b + 80))) continue;
    const chain = (text.slice(0, i).match(/(?:[\w$]+(?:\?\.|\.|::|->))+$/) || [''])[0]; away.push({name: w, full: chain + w, bare: !chain, i, j: i + w.length, a: c.a, b: c.b, parts: c.parts, line, col});
  }
  /* A call happens once its inputs are ready, so the innermost comes first. What stands in a function that is passed along runs after the call that receives it. */
  const stands = around(n, s, [...list, ...away].map(c => c.i)); for (const c of [...list, ...away]) c.ctx = stands.get(c.i) || [];
  for (const c of list) if (CROSSES.has(c.e.kind)) c.ctx = [...c.ctx, {t: c.e.kind, s: c.site.label || ''}];
  const all = [...list, ...away]; for (const c of list) { const by = (c.ctx.find(x => x.t === 'later' && x.by) || {}).by, holder = by ? all.filter(o => o !== c && (o.bare && o.name === by || o.parts && o.parts.some(a => new RegExp('(^|[^\\w$])' + by.replace(/\W/g, '') + '$').test(a)))).sort((p, q) => p.b - q.b)[0] : c.ctx.some(x => x.t === 'later') ? all.filter(o => o !== c && o.a < c.i && o.b > c.b && !o.ctx.some(x => x.t === 'later')).sort((p, q) => p.b - q.b)[0] : null; c.key = holder ? [holder.b, 1, c.b] : [c.b, 0, 0]; if (c.ctx.some(x => x.t === 'end') && L === 'go') c.key = [1e9 - c.i, 0, 0]; }
  for (const c of away) c.key = [c.b, 0, 0]; const cmp = (p, q) => p.key[0] - q.key[0] || p.key[1] - q.key[1] || p.key[2] - q.key[2];
  return n.calls = {list: list.sort(cmp), away: away.sort(cmp), cmp};
}
/* The same method in the types that build on this one: which of them runs is only known when the code runs. */
function versions(n) {
  if (n.versions) return n.versions; const out = [], T = n.parent, seen = new Set(); if (!T || group(T) !== 'type' || group(n) !== 'function') return n.versions = out;
  (function down(t) { if (seen.has(t) || out.length > 40) return; seen.add(t); for (const e of t.ins) if (e.kind === 'extends') { let c = e.a; while (c && group(c) !== 'type') c = c.parent; if (!c || seen.has(c)) continue; const m = c.kids.find(x => (x.keeps || []).includes(n.id) || (x.replaces || []).includes(n.id)) || c.kids.find(x => x.name === n.name && group(x) === 'function' && x.takes === n.takes); if (m) out.push(m); down(c); } for (const c of t.kids) if (c.kind === 'block') for (const e of c.ins) if (e.kind === 'extends' && e.a.parent) down(e.a.parent); })(T);
  if (!out.length && n.keptBy) out.push(...n.keptBy);      /* Go says nowhere that a type fits an interface */
  return n.versions = out;
}
/* Only a promise of a method, with nothing in it. */
const hollow = n => { if (group(n) !== 'function') return false; const {mask, text, from} = bodyOf(n); return BRACES.test(n.language) ? !/[{=]/.test(mask) : /^\s*(_+\s*)?(pass|\.\.\.|raise NotImplementedError\b.*|raise NotImplementedError.*)?\s*$/.test(mask.slice(from).replace(/_+/g, '')); };
/* How much of the project one part can set off, to tell the main road from the side streets. */
function reaches(n, most = 400) {
  if (n.sets !== undefined) return n.sets; const seen = new Set([n]), todo = [n]; while (todo.length && seen.size < most) for (const e of todo.pop().outs) if (SETOFF.has(e.kind) && callable(e.b)) { const m = maker(e.b) || e.b; if (!seen.has(m)) { seen.add(m); todo.push(m); } } return n.sets = seen.size - 1;
}
let stepId = 0;
const newStep = (n, up, more = {}) => ({id: ++stepId, n, up, depth: up ? up.depth + 1 : 0, given: new Map(), ctx: [], kids: null, open: false, ...more});
/* The steps inside one step. */
function stepsIn(s) {
  if (s.kids) return s.kids; s.kids = []; s.away = []; if (s.again || !s.n.range) return s.kids; const {list, away, cmp} = callsIn(s.n), all = [];
  for (const c of list) all.push(c);
  for (const c of away) { const g = c.bare && s.given.get(c.name); if (g) all.push({...c, via: c.name, e: {a: s.n, b: g.n, kind: 'calls', sure: true}, site: {line: c.line, startCol: c.col, endCol: c.col + c.name.length}, sure: g.sure}); else if (!s.away.includes(c.full)) s.away.push(c.full); }
  if (cmp) all.sort(cmp); const refs = s.n.outs.filter(e => e.kind === 'references' && group(e.b) === 'function');
  for (const c of all) {
    let n = c.e.b, note = '', made = false; if (group(n) === 'type') { made = n; n = maker(n) || n; } let pick = n.outs.some(e => CROSSES.has(e.kind)) ? [] : versions(n); const empty = pick.length && hollow(n); if (!empty && pick.length) pick = [n, ...pick]; if (empty && pick.length === 1) { n = pick[0]; }
    const k = newStep(n, s, {call: c, ctx: c.ctx, sure: c.sure, via: c.via || '', made, pick: pick.length > 1 ? pick : null, only: empty && pick.length === 1, hollow: empty && pick.length > 1});
    for (let p = s; p; p = p.up) if (p.n === n) { k.again = p; break; }
    /* A function handed over by name is followed when the other side calls it. */
    if (c.parts && c.parts.length) { const target = single(n), short = target ? inputs(target) : '', want = short[0] === '(' ? short.slice(1, -1).split(', ') : []; c.parts.forEach((a, i) => { const m = a.match(/^([\w$]+)\s*(?:=(?![=>])|:(?!:))\s*([\w$.]+)$/), key = m ? m[1] : want[i], val = m ? m[2] : a, last = val.split('.').pop(); if (!key || !/^[\w$.]+$/.test(val)) return; const own = s.given.get(val); if (own) k.given.set(key, own); else { const r = refs.find(e => e.b.name === last && (e.sites || []).some(t => { const at = bodyOf(s.n).at(t.line, t.startCol); return at > c.a && at < c.b; })); if (r) k.given.set(key, {n: r.b, sure: r.sure}); } }); }
    s.kids.push(k);
  }
  return s.kids;
}
/* Opens the steps that lead furthest first, until there is enough to follow at one sitting. */
function plan(start) { return unfold(newStep(start, null, {sure: true})); }
function unfold(top, budget = 26) {
  const start = top.n; top.open = true; let count = stepsIn(top).length; const todo = [...top.kids], done = new Set([start]);
  while (todo.length) { todo.sort((a, b) => (b.ctx.some(c => c.t === 'error') ? 0 : reaches(b.n)) - (a.ctx.some(c => c.t === 'error') ? 0 : reaches(a.n)) || a.id - b.id); const s = todo.shift(); if (s.again || done.has(s.n)) continue; const more = stepsIn(s).length; if (!more || count + more > budget) continue; s.open = true; done.add(s.n); count += more; todo.push(...s.kids); }
  return top;
}
/* Or everything down to one level, each part opened once. */
const TOP_COUNT = 400;
function unfoldTo(top, depth) { let count = 1, row = [top]; const done = new Set(); while (row.length) { const next = []; for (const s of row) { s.open = false; if (s.depth >= depth || s.again || done.has(s.n)) continue; const more = stepsIn(s).length; if (!more || count + more > TOP_COUNT) continue; s.open = true; done.add(s.n); count += more; next.push(...s.kids); } row = next; } return top; }
function flat(top) { const out = []; (function walk(s) { out.push(s); if (s.open) stepsIn(s).forEach(walk); })(top); return out; }

/* Good places to begin: what is started from outside, such as a page, a command or a main function. */
function outside(n) {
  if (n.outside !== undefined) return n.outside; const L = rawSet(n.path), known = (n.touch || []).find(t => SYS[t.type].side === 'in'); let r = !known ? '' : known.type === 'endpoint' ? (known.method ? known.method + ' ' : 'the page ') + (known.route || '/') : known.type === 'command' ? 'the command ' + (known.detail || n.name) : known.type === 'record' ? 'every saved ' + known.detail : known.type === 'event' ? 'the event ' + known.detail : known.type === 'screen' ? 'a person who opens it' : known.op || 'the clock'; if (r) return n.outside = r;
  for (let i = n.range.startLine - 4; i < n.range.startLine + 6 && !r; i++) { const s = L[i] || ''; if (i >= n.range.startLine && !/^\s*[@\[]/.test(s)) break; const m = s.match(/^\s*(?:@|\[)(?:[\w]+\.)*(route|get|post|put|delete|patch|command|websocket|task|RequestMapping|(?:Get|Post|Put|Delete|Patch)Mapping|Http(?:Get|Post|Put|Delete|Patch)|Route)\b\(?(?:[^'"]*?['"]([^'"]*)['"])?/); if (m) { const w = m[1].replace(/Mapping|^Http/g, ''); r = /command|task/.test(w) ? 'the ' + w + ' ' + (m[2] || n.name) : (/^(route|Route|Request|websocket)$/.test(w) ? 'the page' : w.toUpperCase()) + (m[2] ? ' ' + m[2] : ''); } }
  for (const e of n.ins) if (!r && e.kind === 'references' && !isTest(e.a)) for (const t of (e.sites || []).slice(0, 3)) { const m = (rawSet(e.a.path)[t.line - 1] || '').match(/\.(get|post|put|delete|patch|HandleFunc|Handle)\(\s*['"`]([/][^'"`]*)/); if (m) { r = (/^H/.test(m[1]) ? 'the page' : m[1].toUpperCase()) + ' ' + m[2]; break; } }
  return n.outside = r;
}
let entry = null;
function entries() {
  if (entry && entry.of === root) return entry.list; const out = [];
  let c = nodes.filter(n => group(n) === 'function' && n.outs.length && (!n.step || n.step.type === 'start') && !isTest(n) && !standsIn(n)); if (c.length > 3000) c = c.sort((a, b) => b.outs.length - a.outs.length).slice(0, 3000);
  for (const n of c) { const r = reaches(n); if (r < 3) continue; const callers = new Set(n.ins.filter(e => e.kind === 'calls' && e.a !== n && !isTest(e.a) && e.a.kind !== 'block').map(e => e.a)), from = outside(n), name = !n.step && /^(main|Main|run|Run|cli|start|execute|Execute|serve|handle|handler|listen|index)$/.test(n.name); out.push([Math.min(Math.log2(r), 7) + (from ? 5 : 0) + (/^main$/i.test(n.name) ? 5 : name ? 3 : 0) + (callers.size ? -Math.min(4, 1 + callers.size) : 2) - (group(n.parent || n) === 'type' && n.parent.outs.concat(...n.parent.kids.filter(c => c.kind === 'block').map(c => c.outs)).some(e => e.kind === 'extends' && e.b.kids.some(c => c.name === n.name)) ? 4 : 0) - (/^(__init__|constructor|init)$/.test(n.name) || n.parent && n.parent.name === n.name ? 4 : 0) + (n.parent && group(n.parent) === 'type' ? Math.min(3, Math.log2(1 + n.parent.fanin) * .6) : 0) + (n.ins.some(e => e.kind === 'calls' && isTest(e.a)) ? 2 : 0) - (/^_|private\b/.test(n.name) || /\b(private|internal|protected)\b/.test((n.signature || '').slice(0, 40)) ? 4 : 0) - Math.min(4, depthOf(n) * .5), n]); }
  const seen = new Set(), list = []; for (const [, n] of out.sort((a, b) => b[0] - a[0])) { const key = n.name + (n.parent && group(n.parent) === 'type' ? n.parent.id : /^main$/i.test(n.name) ? n.path : ''); if (seen.has(key) || list.filter(m => m.parent === n.parent).length > 1) continue; seen.add(key); list.push(n); if (list.length > 4) break; }
  entry = {of: root, list}; return list;
}
