'use strict';
/*
 * From text to syntax trees, on several cores at once.
 *
 * Asking the parser about its tree one node at a time is slow, because every question crosses into WebAssembly and back. So each
 * tree is walked once, right after parsing, and written down as a table of numbers. Tables move between threads at no cost, and
 * Node answers from them the way the parser's own nodes do.
 */
const fs = require('fs'), os = require('os'), path = require('path'), {Worker, isMainThread, parentPort} = require('worker_threads');

const TYPE = 0, FIELD = 1, START = 2, END = 3, PARENT = 4, NEXT = 5, WIDE = 6;      /* NEXT: the row after everything inside this node */
const SMALL = 1500000, BATCH = 250000;      /* characters: below SMALL, starting threads takes longer than it saves */

/* ---- The table of one file ---- */
class Table {
  constructor(text, rows, grammar) { this.text = text; this.rows = rows; this.grammar = grammar; this.types = grammar.types; this.fields = grammar.fields; this.starts = null; this.made = []; }
  get rootNode() { return this.node(0); }
  node(i) { return this.made[i] || (this.made[i] = new Node(this, i)); }
  point(at) {
    let s = this.starts; if (!s) { s = this.starts = [0]; for (let i = this.text.indexOf('\n'); i >= 0; i = this.text.indexOf('\n', i + 1)) s.push(i + 1); }
    let a = 0, b = s.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (s[c] <= at) a = c; else b = c - 1; } return {row: a, column: at - s[a]};
  }
}
/* A node holds what the parser's own has, as far as the engine asks for it. Nodes without a name of their own are left out of namedChildren. */
class Node {
  constructor(table, i) { this.table = table; this.i = i; this.id = i + 1; this.type = table.types[table.rows[i * WIDE + TYPE]].name; this.kids = null; }
  get startIndex() { return this.table.rows[this.i * WIDE + START]; }
  get endIndex() { return this.table.rows[this.i * WIDE + END]; }
  get startPosition() { return this.table.point(this.startIndex); }
  get endPosition() { return this.table.point(this.endIndex); }
  get text() { return this.table.text.slice(this.startIndex, this.endIndex); }
  get parent() { const p = this.table.rows[this.i * WIDE + PARENT]; return p < 0 ? null : this.table.node(p); }
  get namedChildren() {
    if (this.kids) return this.kids; const t = this.table, r = t.rows, out = [];
    for (let j = this.i + 1, end = r[this.i * WIDE + NEXT]; j < end; j = r[j * WIDE + NEXT]) if (t.types[r[j * WIDE + TYPE]].named) out.push(t.node(j)); return this.kids = out;
  }
  childForFieldName(name) {
    const t = this.table, r = t.rows, f = t.fields.get(name); if (f === undefined) return null;
    for (let j = this.i + 1, end = r[this.i * WIDE + NEXT]; j < end; j = r[j * WIDE + NEXT]) if (r[j * WIDE + FIELD] === f) return t.node(j); return null;
  }
  descendantsOfType(types) {
    const t = this.table, r = t.rows, out = [], want = [].concat(types), yes = t.types.map(x => !!x && want.includes(x.name));
    for (let j = this.i, end = r[this.i * WIDE + NEXT]; j < end; j++) if (yes[r[j * WIDE + TYPE]]) out.push(t.node(j)); return out;
  }
}

/* ---- Parsing ---- */
const flows = require('./flows.js');
const grammars = new Map(); let ready = null;
async function grammar(g) {
  if (flows.GRAMMARS.has(g)) return {own: g};      /* taken apart by flows.js */
  const {Parser, Language} = require('./vendor/tree-sitter.cjs');
  if (!ready) ready = Parser.init({locateFile: () => path.join(__dirname, 'vendor', 'tree-sitter.wasm')}); await ready;
  if (!grammars.has(g)) grammars.set(g, (async () => { const parser = new Parser(), language = await Language.load(path.join(__dirname, 'vendor', `tree-sitter-${g}.wasm`)); parser.setLanguage(language); return {parser, language}; })());
  return grammars.get(g);
}
/* Numbers for types and fields. A type can be there twice, as a node with a name and as a plain word, so each number says which it is. */
const legend = language => !language ? flows.LEGEND : ({types: language.types.map((name, i) => ({name, named: language.nodeTypeIsNamed(i)})), fields: language.fields});
const kept = new Map();
function table(parser, text) {
  const tree = parser.parse(text); if (!tree) return null;
  const l = tree.language, types = l.types, c = tree.walk(), ERROR = types.length; let keep = kept.get(l);
  if (!keep) { const names = new Set(types.filter((_, i) => l.nodeTypeIsNamed(i))); kept.set(l, keep = types.map(t => names.has(t))); }
  let rows = new Int32Array(Math.max(1024, text.length)), n = 0, up = -1;
  /* Punctuation that nothing refers to is dropped, and has nothing inside it. */
  const add = () => {
    const id = c.nodeTypeId, field = c.currentFieldId; if (!field && keep[id] === false) return -1;
    if ((n + 1) * WIDE > rows.length) { const more = new Int32Array(rows.length * 2); more.set(rows); rows = more; }
    const at = n++ * WIDE; rows[at + TYPE] = types[id] === undefined ? ERROR : id; rows[at + FIELD] = field; rows[at + START] = c.startIndex; rows[at + END] = c.endIndex; rows[at + PARENT] = up; rows[at + NEXT] = n; return n - 1;
  };
  add();
  for (let me = 0;;) {
    if (me >= 0 && c.gotoFirstChild()) { up = me; me = add(); continue; }
    while (!c.gotoNextSibling()) { if (!c.gotoParent() || up < 0) { c.delete(); tree.delete(); return rows.slice(0, n * WIDE); } rows[up * WIDE + NEXT] = n; up = rows[up * WIDE + PARENT]; }
    me = add();
  }
}

const read = l => ({raw: l, types: [...l.types.map(t => t && t.name ? t : {name: 'ERROR', named: true}), {name: 'ERROR', named: true}], fields: new Map(l.fields.map((f, i) => [f, i]).filter(([f]) => f))});

/* jobs: [{grammar, text}]. Gives, in the same order, a Table or {error}. */
async function parseAll(jobs, progress = () => {}, threads) {
  const out = new Array(jobs.length), size = jobs.reduce((s, j) => s + j.text.length, 0), legends = new Map(); let done = 0;
  if (threads === undefined) threads = size < SMALL ? 0 : Math.min(6, (os.availableParallelism ? os.availableParallelism() : os.cpus().length) - 2);
  const take = (i, rows, error) => { out[i] = rows ? new Table(jobs[i].text, rows, legends.get(jobs[i].grammar)) : {error: error || 'The parser gave no result'}; progress(++done, jobs.length); };
  if (threads < 2) {
    for (let i = 0; i < jobs.length; i++) { const j = jobs[i], {parser, language, own} = await grammar(j.grammar); if (!legends.has(j.grammar)) legends.set(j.grammar, read(legend(language))); let rows = null, error; try { rows = own ? flows.table(own, j.text) : table(parser, j.text); } catch (e) { error = String(e.message || e); } take(i, rows, error); }
    return out;
  }
  /* The largest files first, so that no thread is left with a long one at the end. */
  const order = jobs.map((_, i) => i).sort((a, b) => jobs[b].text.length - jobs[a].text.length), batches = []; let batch = null, full = 0;
  for (const i of order) { if (!batch || full > BATCH) { batches.push(batch = []); full = 0; } batch.push(i); full += jobs[i].text.length; }
  const workers = []; let over = false;
  try {
    await Promise.all(Array.from({length: Math.min(threads, batches.length)}, () => new Promise((ok, fail) => {
      const w = new Worker(__filename), next = () => { const b = batches.shift(); if (b) w.postMessage(b.map(i => ({i, grammar: jobs[i].grammar, text: jobs[i].text}))); else ok(); }; workers.push(w);
      w.on('error', fail); w.on('exit', () => fail(new Error('A thread stopped early.'))); w.on('message', m => { if (over) return; for (const [g, l] of m.legends) if (!legends.has(g)) legends.set(g, read(l)); for (const r of m.done) take(r.i, r.rows, r.error); next(); }); next();
    })));
  } catch { over = true; return parseAll(jobs, progress, 0); }      /* no threads to be had, or not enough memory for them: one file after the other */
  finally { over = true; for (const w of workers) w.terminate(); }
  return out;
}
if (!isMainThread && parentPort) {
  const told = new Set();
  parentPort.on('message', async jobs => {
    const done = [], legends = [];
    for (const j of jobs) { let rows = null, error; try { const {parser, language, own} = await grammar(j.grammar); if (!told.has(j.grammar)) { told.add(j.grammar); legends.push([j.grammar, legend(language)]); } rows = own ? flows.table(own, j.text) : table(parser, j.text); } catch (e) { error = String(e.message || e); } done.push({i: j.i, rows, error}); }
    parentPort.postMessage({done, legends}, done.filter(d => d.rows).map(d => d.rows.buffer));
  });
}
/* Python: brackets that do not fit, and lines whose indentation Python would refuse. The parser reads on over both without a word, or names a
   line far from the fault. */
function pythonFaults(text) {
  const out = [], open = [], lines = text.split('\n'), indents = [0]; let quote = null, more = false, deeper = false;
  for (let no = 0; no < lines.length; no++) {
    const l = lines[no], fresh = !quote && !open.length && !more; let i = 0, last = '', any = false;
    if (fresh) {
      let w = 0; for (; i < l.length && /[ \t\f]/.test(l[i]); i++) w = l[i] === '\t' ? (w >> 3) + 1 << 3 : l[i] === '\f' ? 0 : w + 1; if (i === l.length || l[i] === '#') continue;
      const now = indents[indents.length - 1]; if (deeper && w <= now) out.push({line: no + 1, missing: null, why: 'shallow'}); else if (w > now) { if (!deeper) out.push({line: no + 1, missing: null, why: 'deep'}); indents.push(w); }
      if (w < now) { while (indents[indents.length - 1] > w) indents.pop(); if (indents[indents.length - 1] !== w) { out.push({line: no + 1, missing: null, why: 'uneven'}); indents.push(w); } } deeper = false;
    }
    more = false;
    for (; i < l.length; i++) {
      const c = l[i]; if (quote) { if (c === '\\') { if (i === l.length - 1) more = true; i++; } else if (l.startsWith(quote, i)) { i += quote.length - 1; quote = null; last = 'x'; } continue; }
      if (c === '#') break; if (/\s/.test(c)) continue; any = true; last = c;
      if (c === '"' || c === "'") quote = l.startsWith(c.repeat(3), i) ? c.repeat(3) : c, i += quote.length - 1;
      else if ('([{'.includes(c)) open.push([c, no + 1]); else if (')]}'.includes(c)) { const o = open.pop(); if (!o || '([{'.indexOf(o[0]) !== ')]}'.indexOf(c)) { out.push({line: no + 1, missing: null, why: 'closes', sign: c}); return out; } }
      else if (c === '\\' && i === l.length - 1) more = true;
    }
    if (quote && quote.length === 1 && !more) { out.push({line: no + 1, missing: null, why: 'quote'}); return out; } if (any && !open.length && !quote && !more && last === ':') deeper = true;
  }
  if (open.length) out.push({line: open[open.length - 1][1], missing: null, why: 'open', sign: open[open.length - 1][0]}); else if (deeper) out.push({line: lines.length, missing: null, why: 'shallow'}); return out;
}
/* The places where a text does not read as its language: [{line, missing, why, sign}]. */
async function faults(g, text) {
  if (flows.GRAMMARS.has(g)) return []; const {parser} = await grammar(g), tree = parser.parse(text), out = []; if (!tree) return out;
  (function walk(n) { if (n.isError || n.isMissing) out.push({line: n.startPosition.row + 1, missing: n.isMissing ? n.type : null}); else if (n.hasError) for (const c of n.children) if (c && (c.hasError || c.isError || c.isMissing)) walk(c); })(tree.rootNode);
  tree.delete(); return g === 'python' ? [...pythonFaults(text), ...out] : out;
}
/* The parser of one language, for a look into a single function. */
const parserOf = async g => (await grammar(g)).parser || null;
module.exports = {parseAll, Table, read, faults, parserOf};
