'use strict';
/*
 * What Spring runs before the method that answers a request, without a call in the code that says so:
 *   @ModelAttribute methods, before every handler of their controller, to get ready what it works with;
 *   @InitBinder methods, when Spring reads values out of the request for the handler, or for one of the methods above.
 * They count for the controller they are in, for those that build on it, and in a @ControllerAdvice for all controllers it is meant for.
 * The link goes from the handler to the method, and stands at the annotation of the handler.
 */
/* What a handler can ask for that is handed to it as it is. Everything else is read out of the request. */
const GIVEN = /^(Model|ModelMap|Map|MutableMap|ModelAndView|BindingResult|Errors|RedirectAttributes|SessionStatus|(Native|Servlet)?WebRequest|(Mutable)?(Http)?Servlet(Request|Response)|ServerHttp(Request|Response)|ServerWebExchange|WebSession|HttpSession|HttpMethod|HttpEntity|RequestEntity|Multipart(Http)?(Servlet)?Request|(Input|Output)Stream|Reader|(Print)?Writer|Principal|Authentication|Locale|TimeZone|ZoneId|UriComponentsBuilder|ServletUriComponentsBuilder|SseEmitter|Continuation|CoroutineScope)$/;
const blank = s => s.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\/\/[^\n]*|\/\*[^]*?\*\//g, q => q.replace(/[^\n]/g, ' ')), low = s => s.charAt(0).toLowerCase() + s.slice(1);
/* From an open bracket to the one that closes it. */
function shut(s, i) { let d = 0; for (; i < s.length; i++) if ('([{'.includes(s[i])) d++; else if (')]}'.includes(s[i]) && !--d) return i; return s.length; }
/* The annotations at the start of a declaration, by name, and where the rest begins. */
function marksOf(text) {
  const b = blank(text), all = new Map(); let i = 0;
  for (;;) {
    const x = /^\s*(?:@(?:[a-z]+:)?([\w.]+)|(?:public|protected|private|internal|abstract|final|open|override|static|suspend|data|sealed)\b)/.exec(b.slice(i)); if (!x) return {all, rest: i};
    const at = i + x[0].length; let end = at; if (x[1]) { const o = /^\s*\(/.exec(b.slice(at)); if (o) end = shut(b, at + o[0].length - 1) + 1; const name = x[1].split('.').pop(); if (!all.has(name)) all.set(name, {given: o ? text.slice(at + o[0].length, end - 1) : '', at: at - x[1].length - 1, end: at}); } i = end;
  }
}
/* What a method takes: its type, its name and the annotations on it. */
function takes(text, name, rest) {
  const b = blank(text), x = new RegExp('\\b' + name + '\\s*\\(').exec(b.slice(rest)); if (!x) return []; const a = rest + x.index + x[0].length, e = shut(b, a - 1), out = []; let from = a, d = 0;
  for (let i = a; i <= e; i++) { const c = b[i]; if (i === e || c === ',' && !d) { const t = text.slice(from, i); if (t.trim()) { const m = marksOf(t), left = blank(t).slice(m.rest).trim(), k = /^(?:va[lr]\s+)?(\w+)\s*:\s*([\w.]+)/.exec(left), j = /^([\w.]+)[^]*?(\w+)\s*$/.exec(left); if (k || j) out.push({type: (k ? k[2] : j[1]).split('.').pop(), name: k ? k[1] : j[2], all: m.all}); } from = i + 1; } else if ('([{<'.includes(c)) d++; else if (')]}>'.includes(c)) d--; }
  return out;
}
const strings = s => [...s.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x => x[1]), classes = s => [...s.matchAll(/([\w.]+)(?:\.|::)class\b/g)].map(x => x[1].split('.').pop());
/* The part of what is given to an annotation that has one of these names; without a name it is the value. */
function part(given, names) {
  const b = blank(given), x = new RegExp('(?:^|,)\\s*(?:' + names.join('|') + ')\\s*=(?!=)').exec(b); if (!x) return names.includes('value') && !/^\s*\w+\s*=/.test(b) ? given : ''; const from = x.index + x[0].length; let d = 0, i = from;
  for (; i < b.length; i++) if ('([{'.includes(b[i])) d++; else if (')]}'.includes(b[i])) d--; else if (b[i] === ',' && !d) break; return given.slice(from, i);
}

function before(types, place) {
  const m = types.m, texts = new Map(), of = n => { if (!texts.has(n.id)) { const text = m.lines.get(n.path).slice(n.range.startLine - 1, n.range.endLine).join('\n'); texts.set(n.id, {text, ...marksOf(text)}); } return texts.get(n.id); };
  const jvm = p => { const f = types.files.get(p); return f && !f.test && /^(java|kotlin)$/.test(f.lang) && /org\.springframework/.test(m.files[p] || ''); }, ways = [], byClass = new Map();
  for (const n of m.nodes) if (/method|function/.test(n.kind) && n.range && jvm(n.path)) {
    const c = m.ids.get(n.parent); if (!c || c.kind !== 'class' || !c.range || !/@(ModelAttribute|InitBinder)\b/.test(m.files[n.path])) continue; const {all} = of(n), a = all.get('ModelAttribute'), b = all.get('InitBinder'); if (!a && !b || [...all.keys()].some(k => /^(Get|Post|Put|Patch|Delete|Request)Mapping$/.test(k))) continue;
    const w = {n, c, bind: !!b, names: strings(part((b || a).given, ['value', 'name']))}; ways.push(w); if (!byClass.has(c.id)) byClass.set(c.id, []); byClass.get(c.id).push(w);
  }
  if (!ways.length) return;
  const up = c => { const out = [c]; for (let i = 0; i < out.length && i < 40; i++) for (const id of m.bases.get(out[i].id) || []) { const b = m.ids.get(id); if (b && b.range && b.path && !out.includes(b)) out.push(b); } return out; }, home = p => (/^\s*package\s+([\w.]+)/m.exec(m.files[p] || '') || [])[1] || '';
  const advice = [...new Set(ways.map(w => w.c))].map(c => ({c, mark: of(c).all.get('ControllerAdvice') || of(c).all.get('RestControllerAdvice')})).filter(a => a.mark);
  const meant = (a, line) => {
    if (m.serviceOf(a.c.path) !== m.serviceOf(line[0].path)) return false; const g = a.mark.given; if (!g.trim()) return true; const kinds = classes(part(g, ['assignableTypes'])), signs = classes(part(g, ['annotations'])), roots = [...strings(part(g, ['value', 'basePackages'])), ...classes(part(g, ['basePackageClasses'])).flatMap(name => m.nodes.filter(n => n.kind === 'class' && n.name === name).map(n => home(n.path)))];
    if (!kinds.length && !signs.length && !roots.length) return !/assignableTypes|annotations|basePackage|value/.test(g) && !/[\w"]/.test(part(g, ['value'])); const at = home(line[0].path), has = of(line[0]).all;
    return line.some(c => kinds.includes(c.name)) || signs.some(s => has.has(s) || s === 'Controller' && has.has('RestController')) || roots.some(r => at === r || at.startsWith(r + '.'));
  };
  const done = new Set();
  for (const t of types.found) {
    if (t.type !== 'endpoint' || done.has(t.node)) continue; const h = m.ids.get(t.node); if (!h || !/method|function/.test(h.kind) || !h.range || !jvm(h.path)) continue; done.add(h.id); const c = m.ids.get(h.parent); if (!c || c.kind !== 'class' || !c.range) continue;
    const line = up(c); if (![...of(c).all.keys()].some(k => /Controller$|^RequestMapping$/.test(k))) continue;
    const near = [...advice.filter(a => !line.includes(a.c) && meant(a, line)).flatMap(a => up(a.c)), ...[...line].reverse()].flatMap(x => byClass.get(x.id) || []), own = of(h), models = near.filter(w => !w.bind);
    const read = [h, ...models.map(w => w.n)].flatMap(n => { const o = of(n); return takes(o.text, n.name, o.rest); }).filter(p => p.all.size || !GIVEN.test(p.type));
    const called = new Set(read.flatMap(p => [p.name, low(p.type), ...[...p.all.values()].flatMap(a => strings(a.given))])), binds = near.filter(w => w.bind && read.length && (!w.names.length || w.names.some(s => called.has(s))));
    /* The place: the annotation that makes it a handler, or else its name. */
    const [, mark] = [...own.all].find(([k]) => /Mapping$/.test(k)) || [], i = mark ? mark.at : own.rest, j = mark ? mark.end : i + 1, start = own.text.lastIndexOf('\n', i - 1) + 1, no = h.range.startLine + own.text.slice(0, i).split('\n').length - 1, kept = strings(((of(c).all.get('SessionAttributes') || {}).given) || '');
    const seen = new Set(); for (const w of [...binds, ...models]) { if (seen.has(w.n.id) || w.n.id === h.id) continue; seen.add(w.n.id); place(h.id, w.n.id, 'readies', no, i - start, j - start, w.bind ? 'to read the values of the request' : w.names.some(s => kept.includes(s)) ? 'unless its answer is still in the session' : undefined, false); }
  }
}
module.exports = {before, marksOf, takes};
