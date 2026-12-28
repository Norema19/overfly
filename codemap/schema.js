'use strict';
/*
 * Tables, read from the languages that describe them: SQL (in files, or written inside the strings of a program), Prisma,
 * Diesel, Rails, Laravel and the object files of Salesforce. Nothing is run and no database is asked.
 *
 * Each reader fills a Store with tables: {name, fields: [{name, type, line, end, ...}]}. datamodel.js puts them together.
 *   key     true for what identifies a row
 *   need    true when it must be filled in, false when it may be empty, undefined when the code does not say
 *   to      [{table, field, many, opt, sure}]: what the field points to
 */
const {read: xml, all, one, says} = require('./flows.js');
const flat = s => s.replace(/\s+/g, ' ').trim(), bare = s => s.replace(/^(["'`\[])([^]*)["'`\]]$/, '$2'), low = s => s.toLowerCase();
const natural = (a, b) => a.localeCompare(b, 'en', {numeric: true});

/* ---- Tables, while they are being read. Statements come in the order in which they would be carried out. ---- */
class Store {
  constructor() { this.tables = new Map(); this.enums = new Map(); this.late = []; this.unnamed = 0; }
  get(name) { return this.tables.get(low(name)) || null; }
  add(name, at) {
    const old = this.get(name); if (old) return old; const t = {name, fields: [], ...at}; this.tables.set(low(name), t); return t;
  }
  put(t, f) { const i = t.fields.findIndex(x => low(x.name) === low(f.name)); if (i < 0) t.fields.push(f); else for (const k in f) if (t.fields[i][k] === undefined) t.fields[i][k] = f[k]; }
  field(t, name) { return t.fields.find(f => low(f.name) === low(name)) || null; }
  drop(name) { this.tables.delete(low(name)); }
  rename(from, to) {
    const t = this.get(from); if (!t) return; this.tables.delete(low(from)); t.name = to; this.tables.set(low(to), t);
    for (const o of this.tables.values()) for (const f of o.fields) for (const l of f.to || []) if (low(l.table) === low(from)) l.table = to;
  }
  /* A change to a table that is made elsewhere, or later in the alphabet, waits until everything has been read. */
  settle() { for (const [name, fields] of this.late) { const t = this.get(name); if (t) for (const f of fields) this.put(t, f); } this.late = []; }
}

/* ---- SQL ---- */
const TOKEN = /(--[^\n]*|\/\*[^]*?\*\/)|("(?:[^"]|"")*"|`[^`]*`|\[\w[^\]\n]*\])|('(?:[^']|'')*')|([\w$\u0080-\uffff]+)|(\\[nrt]|\s)|([^])/gu;
function tokens(text) {
  const out = []; let gap = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m[5] !== undefined) { if (m[5] === '\n') gap++; continue; } const at = m.index, end = at + m[0].length;
    out.push({k: m[1] !== undefined ? 'note' : m[2] !== undefined || m[4] !== undefined ? 'word' : m[3] !== undefined ? 'text' : m[0], v: m[2] !== undefined ? bare(m[2]) : m[0], q: m[2] !== undefined, at, end, row: gap}); if (m[1]) gap += (m[1].match(/\n/g) || []).length;
  }
  return out;
}
const STOP = /^(not|null|default|primary|unique|references|check|collate|generated|as|auto_increment|autoincrement|comment|constraint|on|identity|character|charset|encode|storage|compression|invisible|visible|virtual|stored|key|deferrable|initially|unindexed)$/i;
const RULE = /^(constraint|primary|unique|foreign|check|exclude|key|index|fulltext|spatial|like|period)$/i;
/*
 * text is read from `from` on; at(index) says on which line a place stands. Without `file` the text is a string of a program: then a
 * DROP TABLE is most likely cleaning up, and only counts where another table takes that name.
 */
function sql(store, text, {path, at = () => 1, file = true, named = x => x}) {
  const all = tokens(text), t = all.filter(x => x.k !== 'note'), notes = all.filter(x => x.k === 'note'); let i = 0;
  const is = (n, ...w) => w.every((x, j) => t[n + j] && t[n + j].k === 'word' && !t[n + j].q && low(t[n + j].v) === x), eat = (...w) => is(i, ...w) && (i += w.length, true), sym = (n, c) => !!t[n] && t[n].k === c;
  const name = () => { if (!t[i] || t[i].k !== 'word') return null; let v = t[i++].v; while (sym(i, '.') && t[i + 1] && t[i + 1].k === 'word') { v = t[i + 1].v; i += 2; } return named(v); };
  const close = n => { let d = 0; for (let j = n; j < t.length; j++) { if (t[j].k === '(') d++; else if (t[j].k === ')' && !--d) return j; } return -1; };
  const split = (a, b) => { const out = []; let d = 0, s = a; for (let j = a; j < b; j++) { if (t[j].k === '(') d++; else if (t[j].k === ')') d--; else if (t[j].k === ',' && !d) { out.push([s, j]); s = j + 1; } } if (s < b) out.push([s, b]); return out; };
  const names = n => { const e = close(n); return e < 0 ? [] : split(n + 1, e).map(([a]) => t[a].v); };
  /* What stands behind a column on its line, or above it on lines of their own. */
  const noted = (a, b) => {
    const s = t[a], e = t[Math.min(b, t.length - 1)], next = t[Math.min(b + 1, t.length - 1)], prev = t[a - 1], own = notes.filter(n => n.row === e.row && n.at > s.at && (!next || n.at < next.at || next === e)), over = own.length ? own : notes.filter(n => prev && n.at > prev.end && n.end <= s.at && n.row > prev.row);
    return flat(over.map(n => n.v.replace(/^--+|^\/\*+|\*+\/$/g, '').replace(/^\s*\*+/gm, '')).join(' ')).replace(/^((Create|Alter|Drop|Add|Rename|Redefine)[A-Z]\w+\s*)+$|^[\s=*-]+|[\s=*-]+$/g, '') || undefined;
  };
  const refer = (a, b) => { if (!is(a, 'references')) return null; const keep = i; i = a + 1; const table = name(); let f = null; if (sym(i, '(') && i < b) f = names(i)[0]; i = keep; return table && {table, field: f || null, sure: true}; };
  const column = (a, b, more) => {
    const f = {name: t[a].v, type: '', path, line: at(t[a].at), end: at(t[b - 1].end - 1)}, w = []; let j = a + 1, d = 0;
    for (; j < b; j++) { if (t[j].k === '(') d++; if (t[j].k === ')') d--; if (!d && t[j].k === 'word' && !t[j].q && STOP.test(t[j].v) && !(is(j, 'character') && j === a + 1)) break; w.push(t[j]); }
    f.type = w.map((x, n) => (n && x.at > w[n - 1].end && !/[(),]/.test(x.k) && w[n - 1].k !== '(' ? ' ' : '') + (x.k === ',' ? ', ' : x.q ? x.v : x.k === 'word' ? low(x.v) : x.v)).join('').replace(/, +/g, ', '); f.need = false;
    for (; j < b; j++) {
      if (is(j, 'not', 'null')) { f.need = true; j++; } else if (is(j, 'primary', 'key')) { f.key = true; f.need = true; } else if (is(j, 'unique')) f.uniq = true; else if (is(j, 'references')) { const r = refer(j, b); if (r) f.to = [r]; }
      else if (is(j, 'comment') && t[j + 1] && t[j + 1].k === 'text') f.doc = bare(t[j + 1].v); else if (is(j, 'default') && t[j + 1]) { const v = t[j + 1]; f.def = v.v + (sym(j + 2, '(') ? '(…)' : ''); }
      else if (is(j, 'check') && sym(j + 1, '(')) { const e = close(j + 1), s = t.slice(j + 2, e); if (s.some(x => is(t.indexOf(x), 'in')) && s.filter(x => x.k === 'text').length > 1) f.values = s.filter(x => x.k === 'text').map(x => bare(x.v)); j = e < 0 ? b : e; }
    }
    if (/^(big|small)?serial/.test(f.type)) f.need = true; const e = f.type.match(/^enum\s*\((.*)\)$/); if (e) { f.values = (e[1].match(/'[^']*'/g) || []).map(bare); f.type = 'enum'; }
    const doc = noted(a, b); if (doc && !f.doc) f.doc = doc; return Object.assign(f, more);
  };
  /* A rule of the table as a whole, which says something about its columns. */
  const rule = (T, a, b) => {
    if (is(a, 'constraint')) a += t[a + 1] && RULE.test(t[a + 1].v) && !t[a + 1].q ? 1 : 2; let p = a; while (p < b && t[p].k !== '(') p++;
    if (is(a, 'primary')) { for (const n of names(p)) { const f = store.field(T, n); if (f) f.key = f.need = true; } } else if (is(a, 'unique')) { const l = names(p), f = l.length === 1 && store.field(T, l[0]); if (f) f.uniq = true; }
    else if (is(a, 'foreign')) { const from = names(p), e = close(p), r = refer(e + 1, b); if (r) { const f = from.map(n => store.field(T, n)).filter(Boolean); /* a key of several columns: the last one is what tells the rows apart */ const one = f[f.length - 1]; if (one && !f.some(x => (x.to || []).some(l => low(l.table) === low(r.table)))) (one.to ||= []).push(r); } }
  };
  const isRule = a => t[a] && t[a].k === 'word' && !t[a].q && RULE.test(t[a].v) && !(/^(key|index|like|period|check)$/i.test(t[a].v) && t[a + 1] && t[a + 1].k === 'word' && !/^(key|index|using)$/i.test(t[a + 1].v) && !sym(a + 2, '(')) ;
  while (i < t.length) {
    if (is(i, 'create')) {
      const start = i++; let temp = false, uniq = false; while (is(i, 'or') || is(i, 'replace') || is(i, 'global') || is(i, 'local') || is(i, 'temp') || is(i, 'temporary') || is(i, 'unlogged') || is(i, 'virtual') || is(i, 'external') || is(i, 'unique')) { temp ||= is(i, 'temp') || is(i, 'temporary'); uniq ||= is(i, 'unique'); i++; }
      if (eat('table')) {
        eat('if', 'not', 'exists'); const from = i, n = name(); if (n && /^\$*$/.test(n) || sym(i, '{')) { store.unnamed++; continue; } if (!n) { if (t[from] && /[${]/.test(t[from].k)) store.unnamed++; continue; } if (is(i, 'partition', 'of')) continue; let virtual = false; if (eat('using')) { virtual = true; i++; } if (!sym(i, '(') || is(i + 1, 'select')) continue; const e = close(i); if (e < 0) continue; if (temp) { i = e; continue; }
        const had = store.get(n), T = had || store.add(n, {path, line: at(t[start].at), end: at(t[e].end - 1), doc: noted(start, from), ...(virtual ? {kind: 'search table'} : {})}), rules = [];
        for (const [a, b] of split(i + 1, e)) { if (!t[a] || t[a].k !== 'word') continue; if (isRule(a)) rules.push([a, b]); else if (!(virtual && t[a + 1] && t[a + 1].k === '=')) store.put(T, column(a, b)); } rules.forEach(([a, b]) => rule(T, a, b)); i = e + 1; continue;
      }
      if (eat('type')) { const n = name(); if (n && eat('as', 'enum') && sym(i, '(')) { const e = close(i); if (e > 0) { store.enums.set(low(n), t.slice(i + 1, e).filter(x => x.k === 'text').map(x => bare(x.v))); i = e; } } continue; }
      if (uniq && eat('index')) { while (i < t.length && !is(i, 'on') && t[i].k !== ';') i++; if (eat('on')) { eat('only'); const n = name(), T = n && store.get(n); while (i < t.length && t[i].k !== '(' && t[i].k !== ';') i++; if (T && sym(i, '(')) { const l = names(i), e = close(i), f = l.length === 1 && e === i + 2 && !is(e + 1, 'where') && store.field(T, l[0]); if (f) f.uniq = true; } } }
      continue;
    }
    if (is(i, 'alter', 'table')) {
      i += 2; eat('if', 'exists'); eat('only'); const n = name(); if (!n) continue; let e = i, d = 0; for (; e < t.length && (d || t[e].k !== ';'); e++) { if (t[e].k === '(') d++; if (t[e].k === ')' && --d < 0) break; }
      const T = store.get(n), late = [], put = f => T ? store.put(T, f) : late.push(f);
      for (let [a, b] of split(i, e)) {
        i = a; if (eat('add')) { eat('column'); eat('if', 'not', 'exists'); if (sym(i, '(')) { const z = close(i); for (const [p, q] of split(i + 1, z)) if (!isRule(p)) put(column(p, q)); else if (T) rule(T, p, q); } else if (isRule(i)) { if (T) rule(T, i, b); } else if (t[i] && t[i].k === 'word' && i < b) put(column(i, b)); }
        else if (eat('drop')) { if (is(i, 'constraint') || is(i, 'primary') || is(i, 'foreign') || is(i, 'index')) continue; eat('column'); eat('if', 'exists'); if (T && t[i]) T.fields = T.fields.filter(f => low(f.name) !== low(t[i].v)); }
        else if (eat('rename')) { if (eat('to')) { const to = name(); if (to) store.rename(n, to); } else if (!is(i, 'constraint')) { eat('column'); const from = t[i], to = is(i + 1, 'to') && t[i + 2], f = T && from && store.field(T, from.v); if (f && to) f.name = to.v; } }
        else if (eat('alter')) { eat('column'); const f = T && t[i] && store.field(T, t[i].v); i++; eat('set', 'data'); if (f) { if (eat('type')) f.type = column(i - 1, b).type.replace(/ using .*$/, ''); else if (is(i, 'set', 'not', 'null')) f.need = true; else if (is(i, 'drop', 'not', 'null')) f.need = false; } }
        else if (is(i, 'modify') || is(i, 'change')) { const change = is(i, 'change'); i++; eat('column'); const f = T && t[i] && store.field(T, t[i].v); if (change) i++; if (f && t[i]) { const c = column(i, b); f.name = c.name; f.type = c.type; f.need = c.need; } }
      }
      if (late.length) store.late.push([n, late]); i = e; continue;
    }
    if (is(i, 'drop', 'table')) { i += 2; eat('if', 'exists'); const gone = []; do { const n = name(); if (n) gone.push(n); } while (sym(i, ',') && ++i); if (file) gone.forEach(n => store.drop(n)); else for (const n of gone) if (new RegExp('rename\\s+to\\s+["`]?' + n.replace(/\W/g, '\\$&') + '\\b', 'i').test(text.slice(t[Math.min(i, t.length - 1)].at))) store.drop(n); continue; }
    if (is(i, 'comment', 'on')) { i += 2; const col = is(i, 'column'); if (!col && !is(i, 'table')) continue; i++; const w = []; while (t[i] && (t[i].k === 'word' && !is(i, 'is') || t[i].k === '.')) { if (t[i].k === 'word') w.push(t[i].v); i++; } if (eat('is') && t[i] && t[i].k === 'text') { const doc = flat(bare(t[i].v)), T = store.get(col ? w[w.length - 2] || '' : w[w.length - 1] || ''); if (T) { if (!col) T.doc = doc; else { const f = store.field(T, w[w.length - 1]); if (f) f.doc = doc; } } } continue; }
    i++;
  }
}
/* A file with migrations can also say how to take them back. That part is left out. */
const forward = text => text.replace(/^--\s*(\+goose\s+down|\+migrate\s+down|migrate:down|@down|down\s*$)[^]*?(?=^--\s*(\+goose\s+up|\+migrate\s+up|migrate:up)|(?![^]))/gim, s => s.replace(/[^\n]/g, ' '));
const backward = p => /[._-](down|undo|rollback|revert)\.sql$|(^|\/)(down|undo|rollback|U[\d_.]+__[^\/]*)\.sql$|(^|\/)(down|rollbacks?)\//i.test(p);

/* ---- Prisma ---- */
function prisma(store, text, {path, at}) {
  const models = new Set(), kinds = new Set(); for (const m of text.matchAll(/^\s*(model|view|type|enum)\s+(\w+)\s*\{/gm)) (m[1] === 'enum' ? kinds : models).add(m[2]);
  for (const m of text.matchAll(/^((?:[ \t]*\/\/\/[^\n]*\n)*)[ \t]*(model|view|type|enum)\s+(\w+)\s*\{([^]*?)^\s*\}/gm)) {
    const [, above, kind, name, body] = m, from = m.index + m[0].indexOf('{') + 1, line = at(m.index + above.length + m[0].slice(above.length).search(/\S/)), end = at(m.index + m[0].length - 1), rows = []; let i = from, doc = [];
    for (const raw of body.split('\n')) { const l = raw.trim(); if (/^\/\/\//.test(l)) doc.push(l.slice(3).trim()); else if (l && !/^\/\//.test(l)) { rows.push({l, line: at(i + raw.search(/\S/)), doc: doc.join(' ') || (l.match(/\s\/\/\/?\s*(.+)$/) || [])[1]}); doc = []; } i += raw.length + 1; }
    if (kind === 'enum') { store.enums.set(low(name), rows.filter(r => !/^@@/.test(r.l)).map(r => r.l.split(/\s/)[0])); continue; }
    const T = store.add(name, {path, line, end, doc: flat(above.replace(/^\s*\/\/\/\s?/gm, ' ')) || undefined, table: (body.match(/@@map\("([^"]+)"\)/) || [])[1], kind: kind === 'model' ? 'model' : kind === 'type' ? 'embedded' : 'view'}), links = [];
    for (const r of rows) {
      const f = r.l.match(/^(\w+)\s+(\w+|Unsupported\([^)]*\))(\[\])?(\?)?(.*)$/); if (!f || /^@@/.test(r.l)) continue; const [, n, type, many, opt, rest] = f;
      if (models.has(type)) { links.push({n, type, many: !!many, opt: !!opt, rest, line: r.line, doc: r.doc}); continue; }
      const dbType = (rest.match(/@db\.(\w+(\([^)]*\))?)/) || [])[1]; T.fields.push({name: n, type: type + (many || ''), path, line: r.line, end: r.line, need: !opt, doc: r.doc, ...(/@id\b/.test(rest) ? {key: true} : {}), ...(/@unique\b/.test(rest) ? {uniq: true} : {}), ...(dbType ? {db: dbType} : {}), ...(/@default\(/.test(rest) ? {def: (rest.match(/@default\(((?:[^()]|\([^()]*\))*)\)/) || [])[1]} : {})});
    }
    const list = re => ((body.match(re) || [])[1] || '').split(',').map(s => s.trim().split('(')[0]).filter(Boolean); for (const n of list(/@@id\(\[([^\]]*)\]/)) { const f = store.field(T, n); if (f) f.key = true; }
    for (const u of body.matchAll(/@@unique\(\[([^\],]*)\]/g)) { const f = store.field(T, u[1].trim()); if (f) f.uniq = true; }
    T.links = links;
  }
  /* A relation stands on the side that has the columns for it. Lists on both sides without any columns are a table that Prisma makes itself. */
  for (const T of store.tables.values()) if (T.path === path) {
    for (const l of T.links || []) {
      const by = ((l.rest.match(/fields:\s*\[([^\]]*)\]/) || [])[1] || '').split(',').map(s => s.trim()).filter(Boolean), to = ((l.rest.match(/references:\s*\[([^\]]*)\]/) || [])[1] || '').split(',')[0].trim(), f = by.length && store.field(T, by[by.length - 1]);
      if (f) { (f.to ||= []).push({table: l.type, field: to || null, sure: true, as: l.n}); continue; } const O = store.get(l.type); if (!O) continue;
      if (O.kind === 'embedded') { T.fields.push({name: l.n, type: l.type + (l.many ? '[]' : ''), path, line: l.line, end: l.line, need: !l.opt, doc: l.doc, to: [{table: l.type, many: l.many, holds: true, sure: true}]}); continue; }
      const tag = r => (r.match(/@relation\(\s*(?:name:\s*)?"([^"]+)"/) || [])[1] || '', other = (O.links || []).find(o => o.type === T.name && o !== l && tag(o.rest) === tag(l.rest)); if (l.many && other && other.many && (O !== T ? O.name > T.name : l.n < other.n)) T.fields.push({name: l.n, type: l.type + '[]', path, line: l.line, end: l.line, doc: l.doc, to: [{table: l.type, many: true, both: true, sure: true}]});
    }
  }
}

/* ---- Diesel, the Rust library: the tables as they are, in one file that is made from the database. ---- */
function diesel(store, text, {path, at}) {
  for (const m of text.matchAll(/((?:^[ \t]*\/\/\/[^\n]*\n)*)^[ \t]*(?:diesel::)?table!\s*\{/gm)) {
    let i = m.index + m[0].length, d = 1; const from = i; for (; i < text.length && d; i++) { if (text[i] === '{') d++; else if (text[i] === '}') d--; } const body = text.slice(from, i - 1), h = body.match(/(?:^|[\s;.])(\w+)\s*(?:\(([^)]*)\))?\s*\{/); if (!h) continue; const start = from + body.indexOf(h[0]) + h[0].search(/\w/), key = (h[2] || 'id').split(',').map(s => s.trim());
    const T = store.add(h[1], {path, line: at(start), end: at(i - 1), exact: true, doc: flat((body.slice(0, body.indexOf(h[0])).match(/\/\/\/[^\n]*/g) || []).join(' ').replace(/\/\/\/\s?/g, '')).replace(/^Representation of the `\w+` table\.\s*(\(Automatically generated by Diesel\.\))?/, '') || undefined}), inner = body.indexOf(h[0]) + h[0].length;
    for (const c of body.slice(inner).matchAll(/((?:^[ \t]*(?:\/\/\/[^\n]*|#\[[^\n]*\])\s*\n)*)^[ \t]*(\w+)\s*->\s*([\w<>:, ]+?),?\s*$/gm)) { const type = c[3].trim(), opt = /^Nullable</.test(type), p = from + inner + c.index + c[1].length, doc = flat((c[1].match(/\/\/\/[^\n]*/g) || []).join(' ').replace(/\/\/\/\s?/g, '')); store.put(T, {name: c[2], type: type.replace(/^Nullable<(.*)>$/, '$1').replace(/^.*::/, ''), path, line: at(p + 2), end: at(p + 2), need: !opt, ...(key.includes(c[2]) ? {key: true} : {}), ...(doc && !/^The `\w+` column of the/.test(doc) ? {doc} : {})}); }
  }
  for (const m of text.matchAll(/joinable!\(\s*(\w+)\s*->\s*(\w+)\s*\((\w+)\)\s*\)/g)) { const T = store.get(m[1]), f = T && store.field(T, m[3]); if (f) (f.to ||= []).push({table: m[2], sure: true}); }
}

/* ---- Rails: db/schema.rb holds the tables as they are. ---- */
function rails(store, text, {path, at}) {
  for (const m of text.matchAll(/^[ \t]*create_table\s+["':]([\w.]+)["']?(.*?)\s+do\s*\|(\w+)\|([^]*?)^[ \t]*end\b/gm)) {
    const [, name, opts, v, body] = m, T = store.add(name, {path, line: at(m.index + m[0].search(/\S/)), end: at(m.index + m[0].length), exact: true, doc: (opts.match(/comment:\s*"([^"]*)"/) || [])[1]}), pk = (opts.match(/primary_key:\s*["':](\w+)/) || [])[1], several = (opts.match(/primary_key:\s*\[([^\]]*)\]/) || [])[1], id = (opts.match(/\bid:\s*:?(\w+)/) || [])[1];
    if (id !== 'false' && !several) store.put(T, {name: pk || 'id', type: id || 'bigint', path, line: T.line, end: T.line, need: true, key: true}); const from = m.index + m[0].indexOf(body);
    for (const c of body.matchAll(new RegExp('^[ \\t]*' + v + '\\.(\\w+)\\s+(.*)$', 'gm'))) {
      const [, type, rest] = c, line = at(from + c.index + c[0].search(/\S/)); if (type === 'index') { const u = rest.match(/^\[\s*"(\w+)"\s*\]/), f = u && /unique:\s*true/.test(rest) && !/where:/.test(rest) && store.field(T, u[1]); if (f) f.uniq = true; continue; } if (/^(check_constraint|unique_constraint|exclusion_constraint)$/.test(type)) continue;
      const need = /null:\s*false/.test(rest), more = {path, line, end: line, need, doc: (rest.match(/comment:\s*"([^"]*)"/) || [])[1], ...(/default:/.test(rest) ? {def: (rest.match(/default:\s*(->\s*\{\s*"[^"]*"|"[^"]*"|[^,]+)/) || [])[1]} : {})};
      if (type === 'timestamps') { for (const n of ['created_at', 'updated_at']) store.put(T, {name: n, type: 'datetime', ...more}); continue; }
      for (const n of rest.split(/,\s*\w+:/)[0].match(/["':]\w+/g) || []) { const w = n.slice(1), ref = /^(references|belongs_to)$/.test(type); store.put(T, {name: ref ? w + '_id' : w, type: ref ? 'bigint' : type === 'column' ? (rest.match(/,\s*["':](\w+)/) || [])[1] || '' : type + (/array:\s*true/.test(rest) ? '[]' : ''), ...more, ...(several && several.includes(`"${w}"`) ? {key: true} : {})}); }
    }
  }
  for (const m of text.matchAll(/add_foreign_key\s+["':](\w+)["']?,\s*["':](\w+)["']?(.*)$/gm)) { const T = store.get(m[1]), col = (m[3].match(/column:\s*["':](\w+)/) || [])[1], to = store.get(m[2]), f = T && (col ? store.field(T, col) : T.fields.find(f => f.name === single(m[2]) + '_id')); if (f && to) (f.to ||= []).push({table: m[2], sure: true}); }
}
const single = s => s.replace(/(ie)s$/i, 'y').replace(/ies$/i, 'y').replace(/(ss|x|ch|sh|[^aeiou]z)es$/i, '$1').replace(/([^su])s$/i, '$1');

/* ---- Laravel: migrations in PHP, one after the other. ---- */
const PLAIN = {id: 'bigint', bigIncrements: 'bigint', increments: 'integer', foreignId: 'bigint', foreignUuid: 'uuid', foreignUlid: 'ulid', unsignedBigInteger: 'bigint', unsignedInteger: 'integer', bigInteger: 'bigint', tinyInteger: 'tinyint', longText: 'text', mediumText: 'text', dateTime: 'datetime', dateTimeTz: 'datetime', timestampTz: 'timestamp'};
function laravel(store, text, {path, at}) {
  text = text.replace(/\/\*[^]*?\*\/|(^|\s)\/\/[^\n]*/g, s => s.replace(/[^\n]/g, ' ')); const down = text.search(/function\s+down\s*\(/), up = down < 0 ? text : text.slice(0, down);
  for (const m of up.matchAll(/Schema::(?:connection\([^)]*\)->)?(create|table|rename|drop|dropIfExists)\(\s*['"]([\w.]+)['"]/g)) {
    const [, what, name] = m; if (/^drop/.test(what)) { store.drop(name); continue; } if (what === 'rename') { const to = up.slice(m.index).match(/,\s*['"](\w+)['"]/); if (to) store.rename(name, to[1]); continue; }
    let i = up.indexOf('{', m.index), d = 0; const from = i; if (i < 0) continue; for (; i < up.length; i++) { if (up[i] === '{') d++; else if (up[i] === '}' && !--d) break; } const T = what === 'create' ? store.add(name, {path, line: at(m.index), end: at(i)}) : store.get(name); if (!T) continue;
    for (const c of up.slice(from, i).matchAll(/\$\w+->(\w+)\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)((?:\s*->\w+\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))*)\s*;/g)) {
      const [, type, args, rest] = c, line = at(from + c.index), end = at(from + c.index + c[0].length - 1), n = (args.match(/^\s*['"]([\w]+)['"]/) || [])[1], need = !/->nullable\(\s*(true)?\s*\)/.test(rest), put = (name, type, more = {}) => store.put(T, {name, type, path, line, end, need, ...(/->unique\(/.test(rest) ? {uniq: true} : {}), doc: (rest.match(/->comment\(\s*['"]([^'"]*)/) || [])[1], ...more});
      if (type === 'timestamps' || type === 'timestampsTz') { put('created_at', 'timestamp', {need: false}); put('updated_at', 'timestamp', {need: false}); } else if (/^softDeletes/.test(type)) put('deleted_at', 'timestamp', {need: false}); else if (type === 'rememberToken') put('remember_token', 'string', {need: false}); else if (/^(nullable)?(uuid|ulid)?morphs$/i.test(type)) { put(n + '_type', 'string'); put(n + '_id', 'bigint'); }
      else if (type === 'dropColumn') { const l = args.match(/\w+/g) || []; T.fields = T.fields.filter(f => !l.includes(f.name)); } else if (type === 'renameColumn') { const l = args.match(/\w+/g) || [], f = store.field(T, l[0] || ''); if (f && l[1]) f.name = l[1]; }
      else if (type === 'foreign') { const f = n && store.field(T, n), to = (rest.match(/->on\(\s*['"](\w+)/) || [])[1]; if (f && to) (f.to ||= []).push({table: to, field: (rest.match(/->references\(\s*['"](\w+)/) || [])[1] || null, sure: true}); }
      else if (type === 'primary' || type === 'unique') { const l = args.match(/\w+/g) || []; for (const x of l) { const f = store.field(T, x); if (f) { if (type === 'primary') f.key = true; else if (l.length === 1) f.uniq = true; } } } else if (/^(index|drop\w*|fullText|spatialIndex|rename\w*|engine|charset|comment)$/.test(type)) continue;
      else if (type === 'foreignIdFor') { const cls = (args.match(/([\w]+)::class/) || [])[1]; if (!cls) continue; const w = low(cls.replace(/([a-z\d])([A-Z])/g, '$1_$2')); put((args.match(/,\s*['"](\w+)['"]/) || [])[1] || w + '_id', 'bigint', {to: [{table: (rest.match(/->constrained\(\s*(?:table:\s*)?['"](\w+)/) || [])[1] || many(w), cls, sure: true}]}); }
      else if (/^(uuid|ulid)$/.test(type) && !n) put(type, type);
      else if (type === 'id' || /ncrements$/.test(type)) put(n || 'id', PLAIN[type] || 'integer', {key: true, need: true});
      else if (n) { const more = {}; if (/^foreign(Id|Uuid|Ulid)$/.test(type) && /->constrained\(/.test(rest)) more.to = [{table: (rest.match(/->constrained\(\s*(?:table:\s*)?['"](\w+)/) || [])[1] || many(n.replace(/_id$/, '')), sure: true}]; if (/->primary\(/.test(rest)) more.key = true; if (type === 'enum') more.values = (args.split(',').slice(1).join(',').match(/['"][^'"]*['"]/g) || []).map(bare); if (/->change\(/.test(rest)) { const f = store.field(T, n); if (f) f.need = need; continue; } put(n, PLAIN[type] || low(type.replace(/([a-z])([A-Z])/g, '$1 $2')), more); }
    }
  }
}
const many = s => /(s|x|ch|sh)$/.test(s) ? s + 'es' : /[^aeiou]y$/.test(s) ? s.slice(0, -1) + 'ies' : s + 's';

/* ---- Salesforce: objects and their fields, one file each, or all fields in the file of the object. ---- */
const SF = {Text: 'text', TextArea: 'long text', LongTextArea: 'long text', Html: 'rich text', Checkbox: 'checkbox', Number: 'number', Currency: 'currency', Percent: 'percent', Date: 'date', DateTime: 'date and time', Time: 'time', Email: 'email', Phone: 'phone', Url: 'link', Picklist: 'picklist', MultiselectPicklist: 'picklist, several', AutoNumber: 'auto number', Location: 'location', EncryptedText: 'encrypted text', Summary: 'roll-up summary', Lookup: 'lookup', MasterDetail: 'master-detail', MetadataRelationship: 'lookup', ExternalLookup: 'lookup', IndirectLookup: 'lookup', Hierarchy: 'lookup', Array: 'list', File: 'file'};
/* What standard objects point to in every org. Only used for objects that are on the picture anyway. */
const USUAL = {Contact: [['AccountId', 'Account']], Opportunity: [['AccountId', 'Account']], Case: [['AccountId', 'Account'], ['ContactId', 'Contact']], Contract: [['AccountId', 'Account', 1]], Order: [['AccountId', 'Account']], Asset: [['AccountId', 'Account'], ['ContactId', 'Contact'], ['Product2Id', 'Product2']], Account: [['ParentId', 'Account']], CampaignMember: [['CampaignId', 'Campaign', 1], ['ContactId', 'Contact'], ['LeadId', 'Lead']], OpportunityLineItem: [['OpportunityId', 'Opportunity', 1], ['Product2Id', 'Product2']], OpportunityContactRole: [['OpportunityId', 'Opportunity', 1], ['ContactId', 'Contact', 1]], AccountContactRelation: [['AccountId', 'Account', 1], ['ContactId', 'Contact', 1]], Quote: [['OpportunityId', 'Opportunity']], OrderItem: [['OrderId', 'Order', 1], ['Product2Id', 'Product2']], User: [['ManagerId', 'User'], ['ContactId', 'Contact']], CaseComment: [['ParentId', 'Case', 1]]};
/* A package that gets its prefix only when it is built has a placeholder in its names. */
const noHolder = s => s && s.replace(/(%%%|___)NAMESPACE(D_ORG)?(_DOT)?\1/g, ''), sfObject = p => noHolder((p.match(/(?:^|\/)objects\/([^\/]+)\//) || p.match(/([^\/]+)\.object(?:-meta\.xml)?$/) || [])[1]);
const sfKind = n => /__mdt$/i.test(n) ? 'custom metadata type' : /__e$/i.test(n) ? 'platform event' : /__x$/i.test(n) ? 'external object' : /__b$/i.test(n) ? 'big object' : /__c$/i.test(n) ? 'custom object' : 'standard object';
function salesforce(store, files, lineOf) {
  const order = Object.keys(files).sort((a, b) => /\.object/.test(b) - /\.object/.test(a) || natural(a, b));
  for (const path of order) {
    const object = sfObject(path); if (!object) continue; const text = files[path], doc = xml(text), top = doc.kids[0]; if (!top) continue; const S = (e, t) => noHolder(says(one(e, t), text)), at = i => lineOf(path, i), whole = top.tag === 'CustomObject';
    if (!whole && top.tag !== 'CustomField') continue; const T = store.add(object, {path, line: 1, end: 1, kind: sfKind(object)});
    if (whole && !T.whole) { T.whole = true; T.label = S(top, 'label') || T.label; T.doc = flat(S(top, 'description')) || T.doc; if (S(top, 'customSettingsType')) T.kind = 'custom setting'; T.path = path; T.line = 1; T.end = at(text.trimEnd().length); const name = one(top, 'nameField'); if (name && /__/.test(object)) store.put(T, {name: 'Name', label: S(name, 'label') || undefined, type: SF[S(name, 'type')] || 'text', need: true, path, line: at(name.start), end: at(name.end - 1)}); }
    for (const e of whole ? all(top, 'fields') : [top]) {
      const name = S(e, 'fullName'), raw = S(e, 'type'); if (!name || !raw && !/__c$/i.test(name)) continue; const refs = all(e, 'referenceTo').map(r => noHolder(says(r, text))).filter(Boolean), values = one(e, 'valueSet'), def = values && one(values, 'valueSetDefinition'), picks = (def ? all(def, 'value') : one(e, 'picklist') ? all(one(e, 'picklist'), 'picklistValues') : []).map(v => S(v, 'label') || S(v, 'fullName')).filter(Boolean), formula = S(e, 'formula');
      const f = {name, label: S(e, 'label') || undefined, type: (formula ? 'formula, ' : '') + (SF[raw] || (raw ? low(raw) : 'standard field')) + (/^(Text|Number)$/.test(raw) && !formula && S(e, 'length') ? ` (${S(e, 'length')})` : ''), path, line: whole ? at(e.start) : 1, end: at((whole ? e.end : text.trimEnd().length) - 1), need: S(e, 'required') === 'true' || raw === 'MasterDetail', doc: flat(S(e, 'description') || S(e, 'inlineHelpText')) || undefined};
      if (S(e, 'unique') === 'true') f.uniq = true; if (picks.length) f.values = picks; if (formula) f.def = flat(formula).slice(0, 300); if (raw === 'Summary') f.def = `${low(S(e, 'summaryOperation'))} of ${S(e, 'summarizedField') || S(e, 'summaryForeignKey').split('.')[0]}`;
      const to = raw === 'Hierarchy' ? [object] : raw === 'MetadataRelationship' ? refs : refs; if (to.length) f.to = to.map(table => ({table, sure: true, ...(raw === 'MasterDetail' ? {owns: true} : {})})); store.put(T, f);
    }
  }
  /* Fields added to an object of Salesforce or of a package, each in a file of its own: no file defines the object itself. */
  for (const T of store.tables.values()) if (!T.whole && T.path) { T.path = T.path.replace(/\/fields\/[^\/]+$/, ''); T.line = T.end = undefined; }
  /* An object that is only pointed at comes from Salesforce itself or from a package. Its fields are not in the project. */
  for (const T of [...store.tables.values()]) for (const f of T.fields) for (const l of f.to || []) if (!store.get(l.table)) store.add(l.table, {kind: sfKind(l.table), afar: true});
  for (const T of [...store.tables.values()]) if (!T.fields.length && !T.afar && T.kind !== 'custom object') T.idle = true;
  for (const T of [...store.tables.values()]) for (const [name, to, need] of USUAL[T.name] || []) { const O = store.get(to); if (O && !O.idle && !T.idle && !store.field(T, name)) T.fields.push({name, type: 'lookup', need: !!need, usual: true, to: [{table: to, sure: true}]}); }
  for (const T of [...store.tables.values()]) if (T.idle && ![...store.tables.values()].some(o => o !== T && o.fields.some(f => (f.to || []).some(l => low(l.table) === low(T.name))))) store.drop(T.name);
}

/* Which files hold tables without being program text. */
const isSchema = p => /\.(sql|prisma)$/i.test(p) && !backward(p) || /(^|\/)objects\/[^\/]+\/(fields\/[^\/]+\.field-meta\.xml|[^\/]+\.object-meta\.xml)$/i.test(p) || /(^|\/)objects\/[^\/]+\.object$/i.test(p);
module.exports = {Store, sql, prisma, diesel, rails, laravel, salesforce, isSchema, forward, backward, natural, single, many, sfObject};
