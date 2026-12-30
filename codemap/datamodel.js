'use strict';
/*
 * The data model of a project: what it stores (tables, documents, Salesforce objects), with their fields and how they point to
 * each other. All of it is read from the code; no database is asked and nothing is run. Where nothing says what a table looks like,
 * its queries still tell its name and some of its fields.
 *
 * modelOf(mapper, data, schemas) gives {stored: [...], notes, sources} or null when nothing is stored. Every table is in one database:
 * `sys` is the id of that system in data.systems, which gets a new one where the map had none, and each touch of a table gets `ent`.
 *   entity  {id, sys, name, kind, tech, group, path, line, end, node, as, doc, label, table, base, afar, seen, held, fields, uses, used, wr, rd}
 *   field   {name, type, path, line, end, key, need, uniq, doc, values, def, label, to: [link]}
 *   link    {id, field, many, both, opt, one, owns, holds, guess}
 */
const S = require('./schema.js'), {LANGUAGES, kids, field} = require('./languages.js'), {members, pairs, chain, squash, rooms, row, last} = require('./members.js'), {ROLES} = require('./libraries.js');
const {Store, single, many, natural} = S, low = s => s.toLowerCase(), snake = s => s.replace(/([a-z\d])([A-Z])/g, '$1_$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2').toLowerCase(), cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
const TEST = ROLES.find(r => r.role === 'test').file, dirOf = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '', bare = s => s.replace(/^\w*(["'`]+)([^]*?)\1$/, '$2');
const LISTS = /^(Vec|VecDeque|List|Array|ReadonlyArray|Set|HashSet|BTreeSet|IndexSet|SmallVec|Collection|ICollection|IEnumerable|IList|ISet|IReadOnlyList|IReadOnlyCollection|IReadOnlyDictionary|Sequence|Iterable|list|set|frozenset|tuple|Tuple|FrozenSet|Map|ReadonlyMap|ReadonlySet|HashMap|BTreeMap|IndexMap|DashMap|Dictionary|IDictionary|dict|Dict|DefaultDict|defaultdict|Record|Mapping|MutableMap|MutableList|MutableSet|MutableSequence|Queue|Deque|ArrayList|LinkedList|LinkedHashSet|TreeMap|TreeSet|LinkedHashMap|Slice|WriteOnlyMapped|DynamicMapped)$/;
const SQL_IN = /CREATE\s+(TEMP\w*\s+|UNLOGGED\s+)?(VIRTUAL\s+)?TABLE|ALTER\s+TABLE/i, TEXTS = /^(string|template_string|string_literal|raw_string_literal|encapsed_string|heredoc|heredoc_body|nowdoc|interpreted_string_literal|verbatim_string_literal|interpolated_string_expression|line_string_literal|multi_line_string_literal|concatenated_string)$/;
const DIALECTS = [['postgres', /^(postgres(ql)?|pg|cockroach\w*)$/i, 'PostgreSQL'], ['mysql', /^(mysql|mariadb)$/i, 'MySQL'], ['sqlite', /^(sqlite3?|libsql|d1)$/i, 'SQLite'], ['mssql', /^(mssql|sqlserver)$/i, 'SQL Server'], ['oracle', /^oracle$/i, 'Oracle'], ['h2', /^(h2|hsqldb|hsql|derby)$/i, 'H2'], ['clickhouse', /^clickhouse$/i, 'ClickHouse']];
/* Names in TypeScript that say: this is how parts of the program talk to each other, and not data. */
const PLUMBING = /(Props|Params|Args|Arguments|Options|Opts|Context|Ref|Refs|Handlers?|Callbacks?|Slots|Emits|State|Actions?|Service|Controller|Hooks?|Return|Fn|Store|Deps|Dependencies|Styles?|Theme|Variants)$/;
const MOST_USES = 40, STEPS = /(^|\/)(\w*migrations?|(post_)?migrate)\//i, SAMPLES = /(^|\/)(datasets?|seeds?|seeders?|fixtures?|samples?|testdata|dumps?|demo-?data)\//i;

/* Databases that keep documents, and names that look like a table in a query but are none that the project keeps. */
const DOCS = /mongo|firestore|firebase|dynamo|couch|cosmos|document/i, NOTABLE = /^(self|this|db|tx|trx|client|query|session|.*(Client|Transaction|Connection)|pg_.*|sqlite_.*|information_schema.*|dual|\w+__r|unnest|json_\w+|generate_series|select|where|values|set)$/i;
const SQLWORD = /^(select|distinct|all|from|where|and|or|not|null|true|false|as|count|sum|min|max|avg|case|when|then|else|end|in|is|like|limit|offset|order|by|group|having|asc|desc|on|join|left|right|inner|outer|exists|between|excluded|values|set|typeof|top|now|current_(date|time|timestamp|user)|local(time|timestamp))$/i;
/* The fields of one table that the queries in a piece of code name, each with where it stands. Only what surely belongs to this table counts:
   a field of a join has the short name of its table in front. */
function columnsIn(text, name) {
  const out = new Map(), add = (f, i) => { f = f.replace(/["'`\[\]\s]/g, ''); if (/^[A-Za-z_]\w*$/.test(f) && !SQLWORD.test(f) && !out.has(f)) out.set(f, i); }, T = '["`\\[]?(?:\\w+["`\\]]?\\.["`\\[]?)?' + name.replace(/[.\-]/g, '\\$&') + '["`\\]]?(?![\\w.])', q = '["\'`]';
  /* What stands between brackets goes, but the bracket stays: a word in front of one is a function, such as COALESCE(price, 0), and no field. */
  const list = (s, i) => { let flat = ''; for (let d = 0, j = 0; j < s.length; j++) { const c = s[j]; if (c === '(') d++; flat += d > 1 || d && c !== '(' ? ' ' : c; if (c === ')') d--; } return [...flat.matchAll(/[^,]+/g)].map(m => [m[0], i + m.index]); };
  for (const m of text.matchAll(new RegExp('\\bINSERT\\s+(?:OR\\s+\\w+\\s+|IGNORE\\s+)?INTO\\s+' + T + '\\s*\\(([^()]*)\\)', 'gi'))) for (const [f, i] of list(m[1], m.index + m[0].indexOf('(') + 1)) add(f, i);
  for (const m of text.matchAll(new RegExp('\\bUPDATE\\s+' + T + '\\s+SET\\s+([^;]*?)(?=\\bWHERE\\b|\\bRETURNING\\b|;|"""|`|$)', 'gi'))) for (const [f, i] of list(m[1], m.index + m[0].length - m[1].length)) { const c = f.match(/^\s*([\w"`]+)\s*=/); if (c) add(c[1], i); }
  for (const m of text.matchAll(new RegExp('\\bSELECT\\s+((?:(?!\\bSELECT\\b(?![^()]*\\)))[^;])*?)\\s+FROM\\s+' + T + '(?:\\s+(?:AS\\s+)?(?!where|order|group|limit|join|left|inner|right|full|cross|on|set|having|union|for|with)(\\w+))?', 'gi'))) {
    const rest = text.slice(m.index + m[0].length, m.index + m[0].length + 900).split(/;|"""|`|\bSELECT\b/i)[0], joined = /^\s*(,|(left|right|inner|outer|full|cross)?\s*join\b)/i.test(rest), as = m[2] || '', own = f => { const p = f.replace(/["`\s]/g, '').split('.'); return p.length === 1 ? joined ? '' : p[0] : p.length === 2 && (p[0] === as || p[0] === name) ? p[1] : ''; };
    for (const [f, i] of list(m[1], m.index + m[0].indexOf(m[1]))) { const c = f.match(/^\s*(?:DISTINCT\s+)?([\w."`]+)(?:\s+(?:AS\s+)?\w+)?\s*$/i); if (c) add(own(c[1]), i); }
    const w = rest.match(/^[^]*?\bWHERE\b([^]*?)(?=\bGROUP\s+BY\b|\bLIMIT\b|\bUNION\b|$)/i); if (w) for (const c of w[1].matchAll(/(?:^|\(|\bAND\b|\bOR\b)\s*([\w."`]+)\s*(?:=|<|>|!=|\bIN\b|\bIS\b|\bLIKE\b)/gi)) add(own(c[1]), m.index + m[0].length + w[0].length - w[1].length + c.index);
  }
  for (const m of text.matchAll(new RegExp('\\bDELETE\\s+FROM\\s+' + T + '\\s+WHERE\\s+([\\w"`]+)\\s*(?:=|<|>|\\bIN\\b)', 'gi'))) add(m[1], m.index);
  /* Calls on a table by its name: .from('orders').insert({a: 1}), db.collection('orders').find({a: 1}), knex('orders').where('a', 1) */
  for (const m of text.matchAll(new RegExp('\\w\\(\\s*' + q + name.replace(/[.\-]/g, '\\$&') + q + '\\s*\\)', 'g'))) {
    const from = m.index + m[0].length, tail = text.slice(from, from + 1500), stop = tail.search(/;|\n\s*\n|\b(from|collection|table|into)\(/), s = stop < 0 ? tail : tail.slice(0, stop);
    for (const c of s.matchAll(/\.\s*(insert\w*|update\w*|upsert\w*|replace\w*|create|find\w*|where\w*|andWhere|values|set|delete\w*|add)\s*\(\s*\[?\s*\{/g)) for (const [k, i] of keysAt(s, c.index + c[0].length)) add(k, from + i);
    for (const c of s.matchAll(/\.\s*select\s*\(\s*(["'`])([^"'`]*)\1/g)) for (const [f, i] of list(c[2], from + c.index)) add(f.replace(/^.*:/, ''), i);
    for (const c of s.matchAll(/\.\s*(eq|neq|gte?|lte?|in|is|like|ilike|contains|order|orderBy|where|andWhere|orWhere|whereIn|doc_field)\s*\(\s*(["'`])(\w+)\2/g)) add(c[3], from + c.index);
  }
  return out;
}
/* The names in an object that starts here, without what is deeper in it. */
function keysAt(s, i) {
  const out = []; let d = 0, start = true; for (; i < s.length; i++) { const c = s[i]; if (/["'`]/.test(c) && !(d === 0 && start)) { const e = s.indexOf(c, i + 1); if (e < 0) break; i = e; continue; } if (/[{[(]/.test(c)) d++; else if (/[}\])]/.test(c)) { if (!d--) break; } else if (c === ',' && !d) { start = true; continue; }
    if (d === 0 && start && /[\w"'$]/.test(c)) { const m = s.slice(i).match(/^["']?([A-Za-z_]\w*)["']?\s*(?=[:,}])/); start = false; if (m) { out.push([m[1], i]); i += m[0].length - 1; } else if (/["']/.test(c)) { const e = s.indexOf(c, i + 1); if (e > 0) i = e; } } } return out;
}

class Model {
  constructor(m, data, extra) {
    this.m = m; this.data = data; this.extra = extra; this.schemas = extra.schemas || {}; this.stored = []; this.code = []; this.byNode = new Map(); this.byVar = new Map(); this.notes = []; this.left = 0; this.starts = new Map(); this.taken = new Set();
    this.roots = [...new Set(['', ...Object.values(extra.packages || {}), ...Object.values(extra.crates || {}), ...(extra.roots || []), ...(m.layout && m.layout.many ? m.layout.services.map(s => s.dir) : [])])].sort((a, b) => b.length - a.length);
  }
  groupOf(path) { return this.roots.find(r => !r || path.startsWith(r + '/')) || ''; }
  test(path) { const f = this.m.types.files.get(path); return f ? f.test : TEST.test(path); }
  /* Rust keeps its tests in the file they test: the lines of those modules. */
  tested(path, line) {
    if (!/\.rs$/.test(path)) return false; this.inTests ||= new Map(); let l = this.inTests.get(path); if (!l) { this.inTests.set(path, l = []); const t = this.m.trees.get(path), go = n => { let mark = false; for (const c of kids(n)) { if (c.type === 'attribute_item') { if (/^#\[\s*(cfg\s*\((?!\s*not\b)[^\]]*\btest\b|(\w+::)?test\b)/.test(c.text)) mark = true; continue; } if (/comment/.test(c.type)) continue; if (mark) l.push([row(c), last(c)]); else if (/^(mod_item|declaration_list|impl_item)$/.test(c.type)) go(c); mark = false; } }; if (t && /\btest\b/.test(this.m.files[path])) go(t.tree.rootNode); }
    return l.some(([a, b]) => line >= a && line <= b);
  }
  /* A part of the code that is only there to test. */
  testPart(id) { const n = this.m.ids.get(id); return this.test(n.path) || !!n.range && this.tested(n.path, n.range.startLine); }
  lineIn(path, text) { let s = this.starts.get(path); if (!s) { s = [0]; for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) s.push(i + 1); this.starts.set(path, s); } return i => { let a = 0, b = s.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (s[c] <= i) a = c; else b = c - 1; } return a + 1; }; }
  kindOf(id) { const n = this.m.ids.get(id); return n && (n.part || n.kind); }

  run() {
    const at = Object.keys(this.schemas); this.salesforce(at.filter(p => S.sfObject(p))); this.classes(); this.tables(at.filter(p => !S.sfObject(p) && !this.test(p) && !SAMPLES.test(p))); this.objects(); this.seen(); this.link(); this.usage(); this.homes(); return this.done();
  }

  /* ---- What a name in the code stands for ---- */
  who(path, name) {
    const k = this.m.linker(path); let e = null; try { e = k.name(name, {env: new Map()}); } catch {} return this.is(e);
  }
  is(e) { if (!e) return null; const n = e.v && this.byVar.get(e.v) || (e.k === 'def' || e.k === 'field') && this.byNode.get(e.n) || e.k === 'inst' && this.byNode.get(e.c); return n || null; }
  /* All entities that a type or a value names, with whether there can be many of them. */
  refs(n, path, cls, more = {}) {
    const out = [], k = this.m.linker(path), L = k.L, see = (e, ctx) => { if (e && !out.some(o => o.e === e)) out.push({e, ...ctx}); };
    const go = (n, ctx) => {
      if (/comment/.test(n.type)) return;
      if (/^(string|string_literal)$/.test(n.type)) { if (L.id === 'python') for (const w of n.text.match(/[A-Za-z_]\w*/g) || []) { if (LISTS.test(w)) ctx = {...ctx, many: true}; else see(this.who(path, w, cls), ctx); } return; }
      if (/array|slice_type|map_type|dictionary_type/.test(n.type) && !/^array_creation/.test(n.type)) ctx = {...ctx, many: true};
      if (/^(generic_type|generic_name|subscript|user_type|named_type)$/.test(n.type)) { const c = kids(n), head = (c[0] ? c[0].text : '').split(/[.:\\]+/).pop(); if (LISTS.test(head)) { ctx = {...ctx, many: true}; for (const x of c.slice(1)) go(x, ctx); if (c.length > 1) return; } }
      if (/^(type_identifier|identifier|name|simple_identifier|shorthand_property_identifier)$/.test(n.type)) { see(this.who(path, n.text, cls), ctx); return; }
      if (/^(scoped_type_identifier|nested_type_identifier|qualified_type|qualified_name|scoped_identifier|attribute|member_expression|nested_identifier)$/.test(n.type)) { const l = kids(n); let e = null; try { const x = L.norm(n, L); e = x && this.is(k.resolve(x, {env: new Map(), cls})); } catch {} if (e) see(e, ctx); else if (L.id !== 'go' && !/member_expression|attribute/.test(n.type) && l.length) { const w = l[l.length - 1]; see(this.who(path, w.text, cls), ctx); } return; }
      if (/^(function_type|arrow_function|property_identifier|object_type)$/.test(n.type) && more.flat) return;
      for (const c of kids(n)) go(c, ctx);
    };
    go(n, {}); return out;
  }
  entity(set, o) {
    const e = {fields: [], ...o, set, group: o.group === undefined ? this.groupOf(o.path) : o.group}; const base = `${set === 'stored' ? 't' : 'o'}:${e.group}:${e.name}`; let id = base; for (let i = 2; this.taken.has(id); i++) id = base + '~' + i; this.taken.add(id); e.id = id; this[set].push(e);
    if (e.node && !this.byNode.has(e.node)) this.byNode.set(e.node, e); return e;
  }

  /* ---- Salesforce ---- */
  salesforce(paths) {
    if (!paths.length) return; const store = new Store(), files = {}; for (const p of paths) files[p] = this.schemas[p]; S.salesforce(store, files, (p, i) => this.lineIn(p, files[p])(i));
    for (const t of store.tables.values()) this.entity('stored', {...t, tech: 'Salesforce', group: ''});
  }

  /* ---- Classes that stand for a table ---- */
  classes() {
    const m = this.m, todo = [];
    for (const [id, x] of m.info) {
      if (!x.at || x.def.extends || x.def.owner || this.test(x.path) || !/^(class|interface)$/.test(this.kindOf(id)) || STEPS.test(x.path)) continue; const t = m.types.tables.get(id), text = m.files[x.path]; let how = null; const L = x.L;
      if (t) how = L.id === 'python' ? (/\bmodels\.\w+\(|\bmodels\.Model\b|django/.test(text) && !/sqlalchemy|sqlmodel|mongoengine|beanie/.test(text) ? 'django' : 'alchemy') : L.family === 'js' ? 'decorated' : /^(java|kotlin)$/.test(L.id) ? 'jpa' : L.id === 'csharp' ? 'ef' : L.id === 'go' ? 'gorm' : /^(ruby|php)$/.test(L.id) ? L.id : 'plain';
      if (!t && L.id === 'python' && m.types.baseNames(id).has('Document') && /mongoengine/.test(text)) how = 'django'; if (L.family === 'js' && !t && /@(Entity|Schema|ObjectType)\(/.test(this.head(x)) && /typeorm|mikro-orm|mongoose/.test(text)) how = 'decorated'; if (!how && L.id === 'python' && /\bmodels\.\w*(Field|Key)\(/.test(text.slice(x.at.startIndex, x.at.endIndex)) && !/\babstract\s*=\s*True/.test(text.slice(x.at.startIndex, x.at.endIndex)) && !/Mixin$/.test(m.ids.get(id).name)) how = 'django';
      if (L.id === 'ruby' && !/^lib\//.test(x.path) && /<\s*(::)?(ApplicationRecord|ActiveRecord::Base)\b/.test(this.head(x))) how = 'ruby';
      if (how) todo.push([id, x, how, t]);
    }
    /* Entity Framework: a class is a table when the database context lists it. */
    for (const [id, x] of m.info) if (x.L.id === 'csharp' && x.at && /\bDbSet</.test(m.files[x.path]) && !this.test(x.path)) for (const f of members(x.at, x.L, m.files[x.path])) { const g = f.type && f.type.text.match(/^DbSet<\s*(?:\w+\.)*(\w+)\??\s*>/); if (!g) continue; let e = null; try { e = m.linker(x.path).name(g[1], {env: new Map()}); } catch {} const c = e && e.k === 'def' && m.info.get(e.n); if (c && c.at && !todo.some(t => t[0] === e.n)) todo.push([e.n, c, 'ef', {name: f.name, system: 'SQL'}]); }
    const made = todo.map(([id, x, how, t]) => { const n = m.ids.get(id), table = t && t.name !== n.name ? t.name : undefined; return [this.entity('stored', {name: n.name, table, kind: /Mongo/.test(t && t.system || '') || /Document|mongoose/.test(this.head(x)) ? 'document' : 'model', tech: t && !/^SQL/.test(t.system) ? t.system : null, path: x.path, line: row(x.at), end: last(x.at), node: id, how, doc: n.doc || undefined}), x, id]; });
    this.variables(); for (const [e, x, id] of made) { const b = (m.bases.get(id) || []).map(b => this.byNode.get(b)).filter(b => b && b !== e && b.set === 'stored'); if (b.length) e.base = b; this[e.how](e, x, id); if (!e.fields.length && e.how === 'plain') this.plain(e, x, id); }
  }
  head(x) { const t = this.m.files[x.path], b = x.at.startIndex, body = rooms(x.at)[0]; let p = x.at.parent; return (p && /export|decorated/.test(p.type) ? t.slice(p.startIndex, b) : '') + t.slice(b, body ? body.startIndex : b + 300); }
  /* A type from the code with its own fields and those of what it builds on, the nearest one winning. */
  held(id, x, seen = new Set()) {
    if (seen.has(id)) return []; seen.add(id); const m = this.m, own = members(x.at, x.L, m.files[x.path]).map(f => ({...f, path: x.path, cls: id})), names = new Set(own.map(f => f.name)), out = [];
    for (const b of m.bases.get(id) || []) { const y = m.info.get(b); if (y && y.at && !m.types.tables.has(b)) for (const f of this.held(b, y, seen)) if (!names.has(f.name)) { names.add(f.name); out.push(f); } } return [...out, ...own];
  }
  put(e, f, o) { const r = {name: f.name, type: cut(squash(o.type || ''), 80), path: f.path || e.path, line: f.line, end: f.end, doc: f.doc}; for (const k of ['key', 'uniq', 'values', 'def', 'to']) if (o[k]) r[k] = o[k]; if (o.need !== undefined) r.need = o.need; if (o.doc) r.doc = o.doc; e.fields.push(r); return r; }
  /* key=value in the brackets of a call. */
  given(args) { const named = {}, plain = []; for (const a of args) if (a.type === 'keyword_argument') named[field(a, 'name').text] = field(a, 'value'); else plain.push(a); return {named, plain}; }
  choices(path, v) {      /* the values that a field may have, from a list or an enum in the project */
    if (!v) return undefined; const words = (v.text.match(/["'][^"'\n]*["']/g) || []).map(bare); if (/^[\[(]/.test(v.text)) return words.length ? words.filter((w, i) => kids(v).some(c => /tuple|list|array/.test(c.type)) ? i % 2 === 0 : true).slice(0, 60) : undefined;
    let e = null; try { e = this.m.linker(path).name(v.text.split(/[.(\[]/)[0].trim(), {env: new Map()}); } catch {} return e && e.n ? this.enumOf(e.n) : undefined;
  }
  enumOf(id) {
    if (!this.enums) this.enums = new Map(); if (this.enums.has(id)) return this.enums.get(id); this.enums.set(id, undefined); const x = this.m.info.get(id); let out;
    if (x && x.at) {
      const k = this.kindOf(id), t = x.at; if (k === 'enum') { out = []; (function go(n, d) { for (const c of kids(n)) { if (/^(enum_constant|enum_entry|enum_member_declaration|enum_variant|enum_case|enum_assignment)$/.test(c.type)) out.push(...kids(c).filter(a => /identifier|^name$/.test(a.type)).slice(0, c.type === 'enum_entry' ? 9 : 1).map(a => a.text)); else if (/^property_identifier$/.test(c.type)) out.push(c.text); else if (d) go(c, d - 1); } })(t, 2); }
      else if (x.L.id === 'python' && [...this.m.types.baseNames(id)].some(b => /Enum$|Choices$/.test(b))) out = [...this.m.files[x.path].slice(t.startIndex, t.endIndex).matchAll(/^\s+([A-Za-z]\w*)\s*(?::[^=\n]+)?=(?!=)/gm)].map(a => a[1]).filter(w => !/^_/.test(w));
      else if (k === 'type' && x.L.family === 'js') { const v = squash(this.m.files[x.path].slice(t.startIndex, t.endIndex)).replace(/^[^=]*=\s*/, '').replace(/;$/, ''); if (/^\|?\s*(["'][^"']*["']|\d+)(\s*\|\s*(["'][^"']*["']|\d+))*$/.test(v)) out = v.split('|').map(s => bare(s.trim())).filter(Boolean); }
    }
    if (out && !out.length) out = undefined; if (out) out = out.slice(0, 80); this.enums.set(id, out); return out;
  }

  userModel() { if (this.user === undefined) { this.user = null; for (const p in this.m.files) { const x = /\.py$/.test(p) && this.m.files[p].match(/^AUTH_USER_MODEL\s*=\s*["'](?:\w+\.)*(\w+)["']/m); if (x) { this.user = x[1]; break; } } } return this.user || 'User'; }
  django(e, x, id) {
    const all = this.held(id, x); if (!all.some(f => f.value && /primary_key\s*=\s*True/.test(f.value.text))) e.fields.push({name: 'id', type: 'auto', path: e.path, line: e.line, end: e.line, key: true, need: true, made: true});
    for (const f of all) {
      if (!f.value) continue; const c = chain(f.value).filter(s => s.call), s = c[0]; if (!s || !/(Field|Key)$/.test(s.call) || /^Generic/.test(s.call)) continue; const {named, plain} = this.given(s.args), k = s.call, yes = n => !!named[n] && named[n].text === 'True', o = {type: snake(k).replace(/_field$/, '').replace(/_/g, ' ') + (named.max_length && /^\d+$/.test(named.max_length.text) ? ` (${named.max_length.text})` : ''), need: !yes('null'), key: yes('primary_key'), uniq: yes('unique'), values: this.choices(f.path, named.choices)};
      if (named.default) o.def = cut(squash(named.default.text), 60); if (named.help_text) o.doc = cut(squash(bare(named.help_text.text.replace(/^_\(|\)$/g, ''))), 300);
      if (/^(ForeignKey|OneToOneField|ManyToManyField|ParentalKey|ParentalManyToManyField|TreeForeignKey|ReferenceField|LazyReferenceField|EmbeddedDocumentField)$/.test(k)) { const a = plain[0] || named.to; const to = a && (/^["']self["']$|^RECURSIVE/.test(a.text) ? {ent: e} : /string/.test(a.type) ? {cls: bare(a.text).split('.').pop(), from: f.path} : {ent: (this.refs(a, f.path, id)[0] || {}).e, cls: /AUTH_USER_MODEL$/.test(a.text) ? this.userModel() : a.text.split('.').pop()}); o.type = /Many/.test(k) ? 'many to many' : /One/.test(k) ? 'one to one' : /Embedded/.test(k) ? 'embedded' : 'foreign key'; if (to) o.to = [{...to, ...(/Many/.test(k) ? {many: true, both: true} : /One/.test(k) ? {one: true} : {})}]; if (/One/.test(k)) o.uniq = true; }
      this.put(e, f, o);
    }
  }
  alchemy(e, x, id) {
    const later = [];
    for (const f of this.held(id, x)) {
      const t = f.type ? f.type.text : '', s = f.value && chain(f.value).filter(s => s.call).pop(), call = s && s.call, {named, plain} = s ? this.given(s.args) : {named: {}, plain: []}; if (/^(__|_?model_config$|metadata$|objects$|query$)/.test(f.name) || /^(ClassVar|InitVar)/.test(t)) continue;
      const core = t.replace(/^(Mapped|InstrumentedAttribute)\[([^]*)\]$/, '$2'), isCol = /^(Column|mapped_column|Field|field|\w+Field|PrivateAttr)$/.test(call || '');
      if (/^(relationship|Relationship|backref|dynamic_loader|association_proxy)$/.test(call || '')) { if (named.secondary || /link_model/.test(f.value.text)) later.push([f, named, plain, core]); continue; } if (!isCol && !(t && !/^(WriteOnlyMapped|DynamicMapped)/.test(t) && (e.fields.length || /^Mapped/.test(t) || !/Mapped/.test(this.m.files[f.path])))) continue;
      const fk = f.value && f.value.text.match(/ForeignKey\(\s*(?:["']([\w.]+)["']|([\w.]+))/) || named.foreign_key && [0, bare(named.foreign_key.text)], first = plain.find(a => !/string/.test(a.type) && !/ForeignKey|Sequence|Identity|Computed|CheckConstraint/.test(a.text)), key = !!named.primary_key && named.primary_key.text === 'True', col = plain.find(a => /string/.test(a.type));
      const o = {key, uniq: !!named.unique && named.unique.text === 'True', need: named.nullable ? named.nullable.text !== 'True' : key || (core ? !f.opt : call === 'Column' ? false : undefined), type: first && call !== 'Field' ? squash(first.text).replace(/^(sa|sqlalchemy|db|postgresql|types)\./, '') : core || (fk ? 'foreign key' : '')};
      if (named.default && named.default.type !== 'lambda') o.def = cut(squash(named.default.text), 60); if (named.comment) o.doc = bare(named.comment.text); const en = o.type.match(/^(?:SQL|SA)?Enum\(\s*(\w+)/) || !fk && core.match(/^(?:Optional\[)?(\w+)/); if (en) o.values = this.choices(f.path, {text: en[1]});
      if (fk) { const p = (fk[1] || '').split('.'); o.to = [fk[1] ? {table: p.length > 1 ? p[p.length - 2] : p[0], field: p.length > 1 ? p[p.length - 1] : null} : {ent: this.who(f.path, fk[2].split('.')[0], id), cls: fk[2].split('.')[0], field: fk[2].split('.')[1] || null}]; } this.put(e, col && call === 'Column' ? {...f} : f, o);
    }
    for (const [f, named, plain, core] of later) { const r = core ? this.refs(f.type, f.path, id)[0] : null, a = plain[0] || named.argument, to = r ? {ent: r.e} : a ? {cls: bare(a.text).split('.').pop(), ent: /string/.test(a.type) ? null : this.who(f.path, a.text, id)} : null; if (to) this.put(e, f, {type: 'many to many', to: [{...to, many: true, both: true}]}); }
  }
  decorated(e, x, id) {
    for (const f of this.held(id, x)) {
      const d = f.marks, has = w => new RegExp('@(' + w + ')\\b').test(d); if (!/@\w/.test(d) || /\b(static|private readonly)\b/.test(d.split('\n').pop()) && !/@(Column|Prop)/.test(d)) continue; if (has('OneToMany|RelationId|Field|HideField') && !has('Column|Prop|Property|ManyToOne|ManyToMany|OneToOne|PrimaryKey|PrimaryColumn|PrimaryGeneratedColumn')) continue; if (/@(ManyToMany)\b/.test(d) && !/@JoinTable|owner\s*:\s*true/.test(d) && /=>\s*\w+\s*,\s*[({\w]|mappedBy/.test(d)) continue; if (has('OneToOne') && !/@JoinColumn|owner\s*:\s*true/.test(d) && /,\s*\(?\w+\)?\s*=>|mappedBy/.test(d)) continue;
      const rel = has('ManyToOne|OneToOne|ManyToMany'), mark = d.match(/@(?:Column|Prop|Property|PrimaryColumn|PrimaryGeneratedColumn|Enum)\(\s*["'](\w+)["']/), kind = (d.match(/\btype\s*:\s*["'](\w[\w ]*)["']/) || mark || [])[1], o = {type: kind || (f.type ? f.type.text : ''), key: has('PrimaryGeneratedColumn|PrimaryColumn|PrimaryKey|ObjectIdColumn'), uniq: /\bunique\s*:\s*true/.test(d) || has('Unique'), need: /\bnullable\s*:\s*true/.test(d) || f.opt ? false : /@Prop\b/.test(d) ? /required\s*:\s*true/.test(d) : true};
      const to = d.match(/@(?:ManyToOne|OneToOne|ManyToMany)\(\s*(?:\{[^}]*?entity\s*:\s*)?(?:\(\s*\w*\s*\)|\w+)?\s*(?:=>)?\s*["']?(\w+)/), ref = d.match(/\bref\s*:\s*(?:\(\s*\)\s*=>\s*)?["']?(\w+)/); if (rel) { const n = to && to[1]; o.type = has('ManyToMany') ? 'many to many' : has('OneToOne') ? 'one to one' : 'many to one'; const r = n && this.who(f.path, n, id) || f.type && (this.refs(f.type, f.path, id)[0] || {}).e; if (r || n) o.to = [{ent: r, cls: n, ...(has('ManyToMany') ? {many: true, both: true} : has('OneToOne') ? {one: true} : {})}]; } else if (ref) o.to = [{ent: this.who(f.path, ref[1], id), cls: ref[1], many: /\[\s*\{|\[\]/.test(d + (f.type ? f.type.text : ''))}]; else if (f.type) this.typed(o, f, id);
      this.put(e, f, o);
    }
  }
  jpa(e, x, id) {
    const all = this.held(id, x), any = all.some(f => /@(Column|Id|ManyToOne|OneToMany)\b/.test(f.marks)) || /@(Entity|Document|Table)\b/.test(this.head(x)); if (!any) return this.plain(e, x, id);
    for (const f of all) {
      const d = f.marks, has = w => new RegExp('@(?:\\w+\\.)*(' + w + ')\\b').test(d); if (/\bstatic\b/.test(d.replace(/\([^)]*\)/g, '')) || has('Transient') || /mappedBy/.test(d)) continue; const rel = has('ManyToOne|OneToOne|ManyToMany|OneToMany|DBRef|DocumentReference'), o = {type: f.type ? f.type.text : '', key: has('Id|EmbeddedId'), uniq: /@Column\([^)]*unique\s*=\s*true/.test(d), need: has('Id|EmbeddedId|NotNull|NotBlank|NotEmpty|NonNull') || /nullable\s*=\s*false|optional\s*=\s*false/.test(d) ? true : f.opt || has('Nullable') || /nullable\s*=\s*true/.test(d) ? false : undefined}, name = (d.match(/@Column\(\s*(?:[^)]*\bname\s*=\s*)?"([^"]+)"/) || [])[1];
      if (rel) { const r = f.type && this.refs(f.type, f.path, id)[0]; if (r) o.to = [{ent: r.e, ...(has('ManyToMany') ? {many: true, both: true} : has('OneToMany') || r.many ? {many: true} : has('OneToOne') ? {one: true} : {}), col: (d.match(/@JoinColumn\([^)]*?name\s*=\s*"([^"]+)"/) || [])[1]}]; } else if (f.type) this.typed(o, f, id); const p = this.put(e, f, o); if (name) p.col = name;
    }
  }
  ef(e, x, id) {
    const all = this.held(id, x).filter(f => !/\bstatic\b|\[NotMapped\]/.test(f.marks) && (f.node.type !== 'field_declaration')), links = []; e.kind = 'model';
    for (const f of all) {
      if (!f.type) continue; const r = this.refs(f.type, f.path, id).find(r => r.e.set === 'stored'); if (r) { links.push([f, r]); continue; }
      const o = {type: f.type.text.replace(/\?$/, ''), key: /\[Key\]/.test(f.marks) || low(f.name) === 'id' || low(f.name) === low(e.name) + 'id', need: /\[Required\]|\brequired\b/.test(f.marks) || !f.opt}; this.typed(o, f, id); this.put(e, f, o);
    }
    for (const [f, r] of links) { const own = !r.many && e.fields.find(c => low(c.name) === low(f.name) + 'id' || low(c.name) === low(r.e.name) + 'id'); if (own) (own.to ||= []).push({ent: r.e}); else if (!r.many) this.put(e, f, {type: f.type.text, need: !f.opt, to: [{ent: r.e}]}); else this.back = [...(this.back || []), [e, f, r.e]]; }
  }
  gorm(e, x, id) {
    const all = this.held(id, x), tag = (f, k) => (f.marks.match(new RegExp('\\b' + k + ':"([^"]*)"')) || [])[1], links = []; if (/\bgorm\.Model\b/.test(this.m.files[x.path].slice(x.at.startIndex, x.at.endIndex))) for (const [n, t] of [['ID', 'uint'], ['CreatedAt', 'time.Time'], ['UpdatedAt', 'time.Time'], ['DeletedAt', 'gorm.DeletedAt']]) e.fields.push({name: n, type: t, path: e.path, line: e.line, end: e.line, made: true, ...(n === 'ID' ? {key: true, need: true} : {})});
    for (const f of all) { const g = tag(f, 'gorm') || ''; if (g === '-') continue; const r = f.type && this.refs(f.type, f.path, id).find(r => r.e.set === 'stored'); if (r) { links.push([f, r, g]); continue; } const o = {type: f.type ? f.type.text.replace(/^\*/, '') : '', key: /primary_?key/i.test(g) || f.name === 'ID', uniq: /\bunique(;|$|Index(;|$))/i.test(g), need: /not null/i.test(g) ? true : f.opt ? false : undefined}; this.typed(o, f, id); this.put(e, f, o); }
    for (const [f, r, g] of links) { const fk = (g.match(/foreignKey:(\w+)/i) || [])[1], own = !r.many && e.fields.find(c => low(c.name) === low(fk || f.name + 'ID')); if (own) (own.to ||= []).push({ent: r.e}); else if (/many2many/i.test(g)) this.put(e, f, {type: 'many to many', to: [{ent: r.e, many: true, both: true}]}); else if (r.many || fk) this.back = [...(this.back || []), [e, f, r.e]]; else this.put(e, f, {type: f.type.text, to: [{ent: r.e, holds: true}]}); }
  }
  /* Rails and Laravel keep the columns in the database; the class says who belongs to whom. */
  ruby(e, x, id) {
    const text = this.m.files[x.path], from = x.at.startIndex, at = i => this.lineIn(x.path, text)(from + i), body = text.slice(from, x.at.endIndex); e.relations = [];
    for (const a of body.matchAll(/^\s+(belongs_to|has_and_belongs_to_many)\s+:(\w+)(.*(?:,\s*\n.*)*)/gm)) { const cls = (a[3].match(/class_name:\s*["'](?:::)?([\w:]+)["']/) || [])[1], line = at(a.index + a[0].search(/\S/)), many = a[1] !== 'belongs_to'; if (/polymorphic:\s*true/.test(a[3])) continue; e.relations.push({name: many ? a[2] : (a[3].match(/foreign_key:\s*["':](\w+)/) || [])[1] || a[2] + '_id', line, cls: (cls || single(a[2]).split('_').map(w => w[0].toUpperCase() + w.slice(1)).join('')).split('::').pop(), many, opt: /optional:\s*true/.test(a[3])}); }
    for (const a of body.matchAll(/^\s+enum\s+:?(\w+)(?::|,|\s*=>)\s*(?:_?\w+:\s*)?[\[{]([^\]}]*)[\]}]/gm)) (e.said ||= {})[a[1]] = (a[2].match(/\w+(?=:)|:\w+|["']\w+["']/g) || []).map(w => w.replace(/\W/g, ''));
  }
  php(e, x, id) {
    const text = this.m.files[x.path], from = x.at.startIndex, at = i => this.lineIn(x.path, text)(from + i), body = text.slice(from, x.at.endIndex); e.relations = []; if (/ORM\\(Entity|Column)/.test(text)) return this.doctrine(e, x, id);
    for (const a of body.matchAll(/function\s+(\w+)\s*\([^)]*\)[^{;]*\{[^{}]*?->(belongsTo|belongsToMany)\(\s*(?:([\w\\]+)::class|["']([\w\\]+)["'])\s*(?:,\s*["'](\w+)["'])?/g)) { const many = a[2] === 'belongsToMany'; e.relations.push({name: many ? a[1] : a[5] || snake(a[1]) + '_id', line: at(a.index), cls: (a[3] || a[4]).split('\\').pop(), many}); }
  }
  doctrine(e, x, id) {
    for (const f of this.held(id, x)) { const d = f.marks, has = w => new RegExp('\\b(' + w + ')\\b').test(d); if (!/ORM\\/.test(d) || /mappedBy/.test(d) || has('OneToMany')) continue; const rel = has('ManyToOne|OneToOne|ManyToMany'), to = (d.match(/targetEntity[:=]\s*["']?\\?([\w\\]+?)(?:::class|["'])/) || [])[1], o = {type: rel ? (has('ManyToMany') ? 'many to many' : has('OneToOne') ? 'one to one' : 'many to one') : (d.match(/type:\s*(?:Types::)?["']?(\w+)/) || [])[1] || (f.type ? f.type.text.replace(/^\?/, '') : ''), key: has('Id'), need: !(/nullable:\s*true/.test(d) || f.opt), uniq: /unique:\s*true/.test(d)}; if (rel) { const r = to ? this.who(f.path, to.split('\\').pop(), id) : f.type && (this.refs(f.type, f.path, id)[0] || {}).e; if (r) o.to = [{ent: r, ...(has('ManyToMany') ? {many: true, both: true} : has('OneToOne') ? {one: true} : {})}]; } this.put(e, f, o); }
  }
  /* Any other class: its typed fields. */
  plain(e, x, id) { for (const f of members(x.at, x.L, this.m.files[x.path])) { if (/\bstatic\b/.test(f.marks.replace(/\([^)]*\)|"[^"]*"/g, ''))) continue; const o = {type: f.type ? f.type.text : '', need: f.opt ? false : f.type ? true : undefined}; if (f.type) this.typed(o, {...f, path: x.path}, id); this.put(e, {...f, path: x.path}, o); } }
  /* What a type says beyond its name: the values of an enum, and the entities in it. */
  typed(o, f, id) {
    const to = this.refs(f.type, f.path, id).map(r => ({ent: r.e, many: r.many, holds: true})); if (to.length) o.to = to; if (o.values) return; const lit = f.type.text.match(/^\|?\s*["'][^"'|]*["'](\s*\|\s*["'][^"'|]*["'])+$/); if (lit) { o.values = f.type.text.split('|').map(s => bare(s.trim())).filter(Boolean); o.type = 'one of ' + o.values.length; return; }
    if (to.length) return; for (const w of f.type.text.match(/[A-Za-z_]\w*/g) || []) { if (/^(Option|Optional|string|int|str|bool|List|Vec)$/.test(w)) continue; const e = (() => { try { return this.m.linker(f.path).name(w, {env: new Map(), cls: id}); } catch { return null; } })(), v = e && e.k === 'def' && this.enumOf(e.n); if (v) { o.values = v; return; } }
  }

  /* ---- Tables, documents and objects that are held by a variable: Drizzle, Mongoose, Sequelize, SQLAlchemy's Table ---- */
  variables() {
    const m = this.m, todo = []; this.zods = [];
    for (const [path, vars] of m.vars) {
      if (this.test(path)) continue; const js = m.lang(path).family === 'js', text = m.files[path]; if (!js || !/drizzle|[Ss]chema|sequelize|zod|\bz\./.test(text)) continue;
      for (const [name, v] of vars) {
        if (!v.value || v.path && v.path !== path) continue; const c = chain(v.value), s = c.find(s => s.call), at = row(v.value), node = m.leafAt(path, at), base = {path, line: at, end: last(v.value), node, name}; if (!s) continue;
        const f = s.call; if (/^(pg|mysql|sqlite|singlestore|gel)Table$|^(table|createTable|\w*[tT]able(Creator)?)$/.test(f) && /drizzle/.test(text) && s.args[1] && s.args[0].type === 'string') { const e = this.entity('stored', {...base, table: bare(s.args[0].text) !== name ? bare(s.args[0].text) : undefined, how: 'table', kind: 'table', tech: /^pg/.test(f) ? 'PostgreSQL' : /^mysql/.test(f) ? 'MySQL' : /^sqlite/.test(f) ? 'SQLite' : null}); this.byVar.set(v, e); todo.push([e, () => this.drizzle(e, s.args[1], s.args[2])]); }
        else if (/^(Schema|mongoose\.Schema)$/.test(f) && s.node.type === 'new_expression' || f === 'Schema' && c[0].name === 'mongoose') { const o = s.args[0]; if (!o || o.type !== 'object') continue; const mod = text.match(new RegExp('\\bmodel\\s*(?:<[^>]*>)?\\(\\s*["\'](\\w+)["\']\\s*,\\s*' + name + '\\b')), e = this.entity('stored', {...base, how: 'document', name: mod ? mod[1] : name.replace(/_?[sS]chema$/, '') || name, kind: mod ? 'document' : 'embedded', tech: 'MongoDB'}); this.byVar.set(v, e); todo.push([e, () => this.mongoose(e, o)]); }
        else if (f === 'define' && s.args[1] && s.args[1].type === 'object' && /sequelize/i.test(text)) { const e = this.entity('stored', {...base, name: bare(s.args[0].text), how: 'table', kind: 'model'}); this.byVar.set(v, e); todo.push([e, () => this.sequelize(e, s.args[1])]); }
        else if (/\bz\b|zod/.test(text) && c.some(s => s.call && (/^(object|strictObject|looseObject|interface|discriminatedUnion|union)$/.test(s.call) && /^(z|zod|zod\w*|z\w)$/.test(c[0].name || '') || /^(extend|merge|safeExtend|pick|omit|partial|and)$/.test(s.call)))) this.zods.push([name, v, c, base]);
      }
    }
    for (const [path, {L, tree}] of m.trees) if (L.id === 'python' && !this.test(path) && /\bTable\(\s*\n?\s*["']/.test(m.files[path]) && /sqlalchemy/.test(m.files[path])) for (const n of kids(tree.rootNode)) { const a = n.type === 'expression_statement' && kids(n)[0], v = a && a.type === 'assignment' && field(a, 'right'), s = v && chain(v).pop(); if (!s || s.call !== 'Table' || !s.args[0] || s.args[0].type !== 'string') continue; const e = this.entity('stored', {name: bare(s.args[0].text), kind: 'table', how: 'table', path, line: row(n), end: last(n), node: m.leafAt(path, row(n))}); todo.push([e, () => { for (const c of s.args) { const k = chain(c)[0], q = k && k.call && /Column$/.test(k.call) && this.given(k.args); if (!q || !q.plain[0] || q.plain[0].type !== 'string') continue; const fk = c.text.match(/ForeignKey\(\s*["'](?:\w+\.)*?(\w+)\.(\w+)["']/), key = !!q.named.primary_key, t = q.plain.slice(1).find(p => !/ForeignKey/.test(p.text)); this.put(e, {name: bare(q.plain[0].text), line: row(c), end: last(c)}, {type: t ? squash(t.text) : fk ? 'foreign key' : '', key, need: key || !!q.named.nullable && q.named.nullable.text === 'False', to: fk ? [{table: fk[1], field: fk[2]}] : null}); } }]); }
    this.later = todo;
  }
  drizzle(e, o, more) {
    if (/arrow_function/.test(o.type)) o = field(o, 'body') && kids(field(o, 'body')).find(c => c.type === 'object') || field(o, 'body'); if (!o || o.type !== 'object') return; const all = []; const add = (o, d) => { for (const p of pairs(o)) if (!p.spread) all.push(p); else if (d < 3) { const w = chain(p.spread)[0]; const v = w && this.varOf(e.path, w.name || w.call); if (v && v.value && v.value.type === 'object') { const n = all.length; add(v.value, d + 1); for (const q of all.slice(n)) q.path = v.path; } } }; add(o, 0);
    for (const p of all) {
      const c = chain(p.value), s = c.find(s => s.call); if (!s) continue; const has = n => c.some(s => s.call === n), ref = c.find(s => s.call === 'references'), v = this.varOf(e.path, s.call), opts = s.args.find(a => a.type === 'object'), en = opts && opts.text.match(/enum\s*:\s*(\[[^\]]*\]|\w+)/), o = {type: low(s.call.replace(/([a-z])([A-Z])/g, '$1 $2')) + (has('array') ? '[]' : ''), key: has('primaryKey'), uniq: has('unique'), need: has('notNull') || has('primaryKey')};
      const d = c.find(s => s.call === 'default'); if (d && d.args[0]) o.def = cut(squash(d.args[0].text), 60); if (en) o.values = (en[1].match(/["'][^"']*["']/g) || []).map(bare); if (v && v.value && /[eE]num\(/.test(v.value.text)) { o.values = (v.value.text.replace(/^[^,]*,/, '').match(/["'][^"']*["']/g) || []).map(bare); o.type = s.call.replace(/Enum$/, ''); } if (o.values && !o.values.length) delete o.values;
      if (ref && ref.args[0]) { const t = ref.args[0].text.replace(/^[^]*?=>\s*/, '').match(/^\{?\s*(?:return\s+)?(\w+)\.(\w+)(?:\.(\w+))?/); if (t) o.to = [{ent: this.who(e.path, t[1]), cls: t[1], field: t[3] || t[2]}]; } const f = this.put(e, p, o), col = s.args[0] && s.args[0].type === 'string' && bare(s.args[0].text); if (p.path) f.path = p.path; if (col && col !== p.name) f.col = col;
    }
    if (more) { const k = more.text.match(/primaryKey\(\s*\{[^}]*?columns:\s*\[([^\]]*)\]|primaryKey\(([^{)]*)\)/); for (const w of k ? (k[1] || k[2] || '').match(/\.(\w+)/g) || [] : []) { const f = e.fields.find(f => f.name === w.slice(1)); if (f) f.key = f.need = true; } for (const u of more.text.matchAll(/unique(?:Index)?\([^)]*\)\s*\.on\(\s*\w+\.(\w+)\s*,?\s*\)/g)) { const f = e.fields.find(f => f.name === u[1]); if (f) f.uniq = true; } for (const u of more.text.matchAll(/foreignKey\(\s*\{[^}]*?columns:\s*\[\s*\w+\.(\w+)\s*,?\s*\][^}]*?foreignColumns:\s*\[\s*(\w+)\.(\w+)/g)) { const f = e.fields.find(f => f.name === u[1]); if (f && !f.to) f.to = [{ent: u[2] === 'table' ? e : this.who(e.path, u[2]), field: u[3]}]; } }
  }
  varOf(path, name) { let e = null; try { e = name && this.m.linker(path).name(name, {env: new Map()}); } catch {} return e && e.v || null; }
  mongoose(e, o) {
    e.fields.push({name: '_id', type: 'ObjectId', path: e.path, line: e.line, end: e.line, key: true, need: true, made: true}); const word = s => s.replace(/^.*\./, '');
    for (const p of pairs(o)) {
      if (p.spread) continue; let v = p.value, many = false; const r = {need: false}; const list = n => { while (n && n.type === 'array') { many = true; n = kids(n)[0]; } return n; }; v = list(v); if (!v) { this.put(e, p, {type: 'array', need: false}); continue; }
      if (v.type === 'object') { const q = Object.fromEntries(pairs(v).filter(x => !x.spread).map(x => [x.name, x.value])); if (q.type && !(q.type.type === 'object' && pairs(q.type).some(x => x.name === 'type'))) { const t = list(q.type); r.type = t ? t.type === 'object' ? 'object' : word(t.text) : 'array'; r.need = !!q.required && !/^false/.test(q.required.text); r.uniq = !!q.unique && q.unique.text === 'true'; if (q.default) r.def = cut(squash(q.default.text), 60); if (q.enum) r.values = this.choices(e.path, q.enum); if (q.ref) { const n = bare(q.ref.text).split('.')[0]; r.to = [{cls: n, ent: /string/.test(q.ref.type) ? null : this.who(e.path, n), many, field: '_id'}]; } else if (t && t.type !== 'object') { const s = this.who(e.path, t.text); if (s) r.to = [{ent: s, many, holds: true}]; } } else r.type = 'object'; }
      else { r.type = /^new\s/.test(v.text) ? 'object' : word(v.text); const s = this.who(e.path, v.text); if (s) r.to = [{ent: s, many, holds: true}]; } r.type = cut(squash(r.type || 'mixed'), 60) + (many ? '[]' : ''); this.put(e, p, r);
    }
  }
  sequelize(e, o) { for (const p of pairs(o)) { if (p.spread) continue; const q = p.value.type === 'object' ? Object.fromEntries(pairs(p.value).filter(x => !x.spread).map(x => [x.name, x.value])) : {type: p.value}, yes = k => !!q[k] && q[k].text === 'true', ref = q.references && q.references.text.match(/model\s*:\s*["']?(\w+)/); this.put(e, p, {type: q.type ? low(q.type.text.replace(/^.*?\./, '')) : '', key: yes('primaryKey'), uniq: yes('unique'), need: yes('primaryKey') || !!q.allowNull && q.allowNull.text === 'false', to: ref ? [{table: ref[1], cls: ref[1]}] : null}); } }

  /* ---- Tables from SQL and other schema files, and from SQL inside the strings of the program ---- */
  tables(paths) {
    for (const [, run] of this.later || []) run(); this.later = null; const m = this.m, groups = new Map(), to = g => groups.get(g) || groups.set(g, {files: [], texts: [], exact: []}).get(g);
    for (const p of paths) { const g = to(this.groupOf(p)); (/\.prisma$/i.test(p) ? g.exact : g.files).push(p); }
    for (const [path, {L}] of m.trees) { if (this.test(path)) continue; const text = m.files[path]; if (L.id === 'rust' && /\btable!\s*\{/.test(text) && /diesel/.test(text) || L.id === 'ruby' && /ActiveRecord::Schema/.test(text)) to(this.groupOf(path)).exact.push(path); else if (L.id === 'php' && /Schema::(create|table)\(/.test(text)) to(this.groupOf(path)).files.push(path); else if (SQL_IN.test(text) && L.family !== undefined && !/^(markup|flow|sfrule)$/.test(L.id)) to(this.groupOf(path)).texts.push(path); }
    const textOf = p => m.files[p] !== undefined ? m.files[p] : this.schemas[p], order = (a, b) => natural(a, b), made = [];
    for (const [group, g] of groups) {
      if (g.exact.length) { const store = new Store(); for (const p of g.exact.sort(order)) { const text = textOf(p), o = {path: p, at: this.lineIn(p, text)}; /\.prisma$/i.test(p) ? S.prisma(store, text, o) : /\.rb$/.test(p) ? S.rails(store, text, o) : S.diesel(store, text, o); } made.push({group, store, exact: true, tech: null}); }
      const kept = this.dialects(g.files, group); if (kept.files.length || g.texts.length) { const store = new Store(); for (const p of kept.files.sort(order)) { const text = textOf(p), at = this.lineIn(p, text); if (/\.php$/.test(p)) S.laravel(store, text, {path: p, at}); else S.sql(store, S.forward(text), {path: p, at}); } for (const p of g.texts.sort(order)) this.inside(store, p); store.settle(); if (store.tables.size) made.push({group, store, tech: kept.tech}); if (store.unnamed) this.unnamed = (this.unnamed || 0) + store.unnamed; }
    }
    /* Where a file holds the tables as they are, the steps that led there only add what it leaves out. */
    for (const e of made.filter(x => x.exact)) for (const s of made.filter(x => !x.exact)) {
      const names = new Map(); for (const t of e.store.tables.values()) { names.set(low(t.name), t); if (t.table) names.set(low(t.table), t); } const all = [...s.store.tables.values()], hit = all.filter(t => names.has(low(t.name))); if (!hit.length || hit.length < all.length / 2 && hit.length < names.size / 2) continue; s.gone = true;
      for (const t of hit) { const own = names.get(low(t.name)); if (t.doc && !own.doc) own.doc = t.doc; for (const f of t.fields) { const o = e.store.field(own, f.name); if (!o) continue; if (f.doc && !o.doc) o.doc = f.doc; if (f.uniq) o.uniq = true; if (f.values && !o.values) o.values = f.values; if (f.to && !o.to) { const l = f.to.map(l => ({...l, table: (names.get(low(l.table)) || {}).name})).filter(l => l.table); if (l.length) o.to = l; } } }
    }
    for (const s of made) if (!s.gone) this.join(s);
    /* A list on the other side of a link says nothing new. Without such a link it is the link. */
    for (const [e, f, o] of this.back || []) if (!o.fields.some(x => (x.to || []).some(l => l.ent === e))) this.put(e, f, {type: f.type.text, to: [{ent: o, many: true}]});
    this.relate(); if (this.known) this.stored = this.stored.filter(e => !(/^(ruby|php)$/.test(e.how) && !e.fields.length) || (e.idle = true, false));
  }
  /* The same tables, written once for each kind of database: one of them is enough. */
  dialects(files, group) {
    const by = new Map(), none = []; for (const p of files) { const w = p.split(/[\/._-]/), d = DIALECTS.find(([, re]) => w.some(x => re.test(x))); if (!d) none.push(p); else by.set(d[0], [...(by.get(d[0]) || []), p]); }
    const found = DIALECTS.filter(d => by.has(d[0])); if (found.length < 2) return {files, tech: found.length ? found[0][2] : null}; const names = p => new Set((this.schemas[p] || this.m.files[p] || '').match(/create\s+table\s+(if\s+not\s+exists\s+)?["`\[]?\w+/gi) || []), of = d => new Set(by.get(d[0]).flatMap(p => [...names(p)]).map(s => low(s.replace(/^.*[\s"`\[]/, '')))), first = of(found[0]), keep = [found[0]], same = [];
    for (const d of found.slice(1)) { const o = of(d); if ([...o].filter(x => first.has(x)).length >= Math.min(o.size, first.size) / 2) same.push(d); else keep.push(d); } if (same.length) this.notes.push({kind: 'dialects', group, shown: found[0][2], also: same.map(d => d[2])}); return {files: [...none, ...keep.flatMap(d => by.get(d[0]))], tech: found[0][2]};
  }
  /* The strings of one program file. Names that are put in from outside are looked up, when they are written in the same file. */
  inside(store, path) {
    const {tree, L} = this.m.trees.get(path), text = this.m.files[path], at = this.lineIn(path, text), found = []; (function go(n) { if (TEXTS.test(n.type)) { found.push(n); return; } for (const c of kids(n)) go(c); })(tree.rootNode); const depth = s => (s.match(/\(/g) || []).length - (s.match(/\)/g) || []).length;
    for (let i = 0; i < found.length; i++) {
      const n = found[i]; let s = text.slice(n.startIndex, n.endIndex); if (!SQL_IN.test(s) || this.tested(path, at(n.startIndex))) continue; let end = n.endIndex;
      while (depth(s) > 0 && found[i + 1] && found[i + 1].startIndex - end < 400) { i++; end = found[i].endIndex; s = text.slice(n.startIndex, end).replace(/["'`]\s*(?:[+.,]|\\|concat!\()?\s*(?:\/\/[^\n]*\n\s*)?["'`]/g, x => x.replace(/[^\n]/g, ' ')); }
      const fill = {}; s = s.replace(/\$?\{\s*(?:this\.|self\.)?([\w.]+)\s*\}/g, (all, w) => { const v = text.match(new RegExp('\\b' + w.split('.').pop().replace(/\W/g, '') + '\\s*(?::[^=\\n;]+)?=\\s*r?["\'`]([\\w.]+)["\'`]')); if (!v) return all; const k = 'x' + Object.keys(fill).length + '_'.repeat(Math.max(0, all.length - 2)); fill[k.slice(0, all.length)] = v[1]; return k.slice(0, all.length).padEnd(all.length, '_'); });
      s = s.replace(/^\w*#*["'`]{1,3}/, x => ' '.repeat(x.length)).replace(/["'`]{1,3}#*$/, x => ' '.repeat(x.length)); if (L.strings !== '`' || !/^\s*`/.test(text.slice(n.startIndex, n.startIndex + 1))) s = s.replace(/\\\n/g, ' \n').replace(/\\(["'])/g, ' $1'); S.sql(store, s, {path, at: x => at(n.startIndex + x), file: false, named: x => fill[x] || x});
    }
  }
  /* Tables that were read, put next to the classes that stand for them. */
  join({group, store, exact, tech}) {
    const all = [...store.tables.values()], models = this.stored.filter(e => e.how), of = new Map(), known = new Map();
    for (const e of models) for (const k of this.names(e)) { if (!of.has(k)) of.set(k, []); of.get(k).push(e); }
    const lib = all.some(t => /\.prisma$/.test(t.path || '')) ? 'Prisma' : null;
    for (const t of all) {
      if (!t.fields.length && !exact) { if (t.path) (this.hollow ||= []).push({name: low(t.name), group, path: t.path, line: t.line}); continue; } const keys = [low(t.name), ...(t.table ? [low(t.table)] : [])], c = keys.flatMap(k => of.get(k) || []), hit = c.find(e => e.group === group) || (c.length === 1 ? c[0] : null);
      for (const f of t.fields) { const v = !f.values && store.enums.get(low(f.type.replace(/^.*\./, '').replace(/[\[\]?]+$/, ''))); if (v) f.values = v; if (f.to) for (const l of f.to) l.store = store; }
      if (hit && !hit.joined && hit.fields.filter(f => !f.made).length >= t.fields.length * .5) { hit.joined = true; known.set(t, hit); if (tech && !hit.tech) hit.tech = tech; const cols = new Map(hit.fields.map(f => [low(f.col || snake(f.name)).replace(/_id$/, ''), f])); for (const f of t.fields) { const o = cols.get(low(f.name).replace(/_id$/, '')); if (!o) continue; if (o.need === undefined) o.need = f.need; for (const k of ['uniq', 'key', 'doc', 'values']) if (!o[k] && f[k]) o[k] = f[k]; if (f.to && !(o.to || []).length) o.to = f.to; else if (o.to && low(f.name) !== low(o.name)) o.col ||= f.name; } continue; }
      const {links, idle, exact: x, ...rest} = t, e = this.entity('stored', {kind: 'table', tech: tech || lib, group, ...rest, table: t.table && t.table !== t.name ? t.table : undefined}); known.set(t, e); if (hit && !hit.fields.filter(f => !f.made).length) { this.absorb(e, hit); } else if (hit && !hit.joined) { hit.joined = true; this.absorb(e, hit); }
    }
    for (const [t, e] of known) (e.stores ||= []).push(store); this.known = new Map([...(this.known || []), ...known]);
  }
  /* The table says more than the class: the class is named on the table. */
  absorb(e, c) { e.as = c.node; e.asName = c.name; if (!e.doc) e.doc = c.doc; e.relations = c.relations; e.said = c.said; e.aka = [c.name]; this.stored.splice(this.stored.indexOf(c), 1); this.byNode.set(c.node, e); c.gone = e; if (c.fields.some(f => f.to)) for (const f of c.fields) for (const l of f.to || []) { const o = e.fields.find(x => low(x.name) === low(f.col || snake(f.name)) || low(x.name) === snake(f.name) + '_id' || l.col && low(x.name) === low(l.col)); if (o && !o.to) o.to = [l]; } }
  names(e) { const n = e.name.replace(/::/g, '_'), s = snake(e.name.replace(/::/g, '')).replace(/__/g, '_'), out = [low(n), s, many(s), many(low(n))]; if (e.table) out.unshift(low(e.table.split('.').pop())); if (e.how === 'django') { const app = dirOf(e.path).split('/').filter(x => x !== 'models').pop(); if (app) out.push(low(app) + '_' + low(n)); } if (e.col) out.push(e.col); return [...new Set(e.table ? [out[0], low(n)] : out)]; }
  /* belongs_to and the like: the column that they name points to that class. */
  relate() {
    for (const e of this.stored) { for (const r of e.relations || []) { const to = this.stored.find(o => (o.aka || [o.name]).includes(r.cls) && o.group === e.group) || this.stored.find(o => (o.aka || [o.name]).includes(r.cls)); if (!to) continue; const f = !r.many && e.fields.find(f => f.name === r.name); if (f) { if (!(f.to || []).length) f.to = [{ent: to, said: true}]; } else if (r.many) { if (!to.fields.some(f => f.type === 'many to many' && (f.to || []).some(l => l.ent === e))) this.put(e, {name: r.name, line: r.line, end: r.line, path: this.m.ids.get(e.as || e.node).path}, {type: 'many to many', to: [{ent: to, many: true, both: true}]}); } else if (!e.stores) this.put(e, {name: r.name, line: r.line, end: r.line}, {type: 'belongs to', need: !r.opt, to: [{ent: to}]}); } for (const [k, v] of Object.entries(e.said || {})) { const f = e.fields.find(f => f.name === k); if (f && !f.values) f.values = v; } }
  }

  /* ---- Objects in the code ---- */
  objects() {
    const m = this.m, todo = [], good = new Map(), alias = [];
    const data = (id, x) => {
      if (good.has(id)) return good.get(id); good.set(id, null); const L = x.L, text = m.files[x.path], head = this.head(x), k = this.kindOf(id), attrs = this.above(x); let kind = null;
      const own = () => members(x.at, L, text).filter(f => !/\b(static|const)\b/.test(f.marks.replace(/\([^)]*\)|"[^"]*"/g, ''))), work = () => [...(m.members.get(id) || new Map()).keys()].filter(n => !/^(get|set|is|has|with|to|equals|hashCode|builder|from|of|as|copy|component\d|__|new|default|clone|String|TableName)/i.test(n)).length;
      if (L.id === 'rust') { if (k === 'enum') { const v = x.at.descendantsOfType ? x.at.descendantsOfType('enum_variant') : []; kind = v.filter(n => kids(n).length > 1 && /field_declaration_list/.test(kids(n)[1].type)).length && /derive\([^)]*(Serialize|Deserialize|JsonSchema)/.test(attrs) ? 'one of' : null; } else if (k !== 'interface' && k !== 'type' && x.at.type === 'struct_item') { const f = own(); kind = f.length && (/derive\([^)]*\b(Serialize|Deserialize|FromRow|Queryable|Insertable|Selectable|JsonSchema|Type)\b/.test(attrs) || f.length > 1 && f.every(f => /\bpub\b/.test(f.marks)) && !/(Handler|State|Context|Server|Client|Error|Builder|Args|Cli)$/.test(m.ids.get(id).name)) ? 'struct' : null; } }
      else if (L.family === 'js') { const n = m.ids.get(id).name; if (k === 'interface' || k === 'type') { const f = own(), fn = f.filter(f => f.type && /function_type|^\(?.*=>/.test(f.type.type + f.type.text.slice(0, 60))).length, calls = rooms(x.at).flatMap(r => kids(r)).filter(c => /method_signature|call_signature/.test(c.type)).length; if (f.length && fn + calls <= f.length / 3) { if (PLUMBING.test(n)) this.left++; else kind = k === 'type' ? 'object' : 'interface'; } else if (!f.length && k === 'type') { const v = field(x.at, 'value'); if (v && v.type === 'union_type') { const parts = []; (function go(u) { for (const c of kids(u)) if (c.type === 'union_type') go(c); else parts.push(c); })(v); if (parts.length > 1 && parts.filter(p => /^(type_identifier|nested_type_identifier)$/.test(p.type)).length === parts.length && !PLUMBING.test(n)) { kind = 'one of'; x.parts = parts; } } else if (v && /infer|typeof/.test(v.text)) alias.push([id, x, v]); } } else if (k === 'class') { const f = own(); if (f.length > 1 && f.every(f => !/\b(private|protected|#)\b/.test(f.marks)) && !work() && !PLUMBING.test(n) && !/@(Component|Injectable|Controller|Module|Directive)/.test(head)) kind = 'class'; } }
      else if (L.id === 'python') { if (k === 'class' && !/Enum|Choices/.test([...m.types.baseNames(id)].join())) { const bases = m.types.baseNames(id), listed = [...bases].some(b => /^(BaseModel|TypedDict|NamedTuple|RootModel|BaseSettings|GenericModel|SQLModel|Struct|Schema|ModelSchema|Message)$/.test(b)), dc = /@(\w+\.)*(dataclass|attrs|define|frozen|mutable|attr\.s|s)\b/.test(attrs + head); kind = listed || dc ? ([...bases].includes('TypedDict') ? 'typed dict' : dc && !listed ? 'dataclass' : 'model') : null; if (kind && !own().length && !(m.bases.get(id) || []).length) kind = null; } }
      else if (L.id === 'java') { if (x.at.type === 'record_declaration') kind = 'record'; else if (k === 'class') { const f = own(); if (f.length > 1 && !/@(Service|Component|Controller|RestController|Configuration|Repository|Mapper|SpringBootApplication)\b|\babstract\b/.test(head) && (/@(Data|Value|Getter|Builder)\b/.test(head) || (m.members.get(id) || new Map()).size > 1 && !work())) kind = 'class'; } }
      else if (L.id === 'kotlin') { if (/\bdata\s+class\b/.test(head) || /@Serializable\b/.test(attrs + head) && k === 'class' && own().length) kind = 'data class'; }
      else if (L.id === 'csharp') { if (k !== 'interface' && k !== 'enum') { const f = own(), props = f.filter(f => f.node.type !== 'field_declaration'); if (/record/.test(x.at.type) && f.length) kind = 'record'; else if (props.length > 1 && props.length === f.length && !work() && !/\b(static|abstract)\b/.test(head)) kind = 'class'; } }
      else if (L.id === 'go') { if (k === 'class') { const f = own(); if (f.length && (f.some(f => /`[^`]*\b(json|db|yaml|bson|xml|form|toml|mapstructure|avro|parquet)\s*:/.test(f.marks)) || f.length > 1 && f.every(f => /^[A-Z]/.test(f.name)) && !work() && !/(Options|Config|Server|Client|Service|Handler)$/.test(m.ids.get(id).name))) kind = 'struct'; } }
      else if (L.id === 'swift') { if (/\bstruct\b/.test(head.split('{')[0]) && /\b(Codable|Decodable|Encodable|Identifiable|Hashable|Equatable|Content)\b/.test(head) && !/\bView\b/.test(head) && own().length) kind = 'struct'; }
      else if (L.id === 'php') { if (k === 'class') { const f = own().filter(f => f.type); if (f.length > 1 && !work() && !/\babstract\b/.test(head)) kind = 'class'; } }
      if (!kind && k === 'class' && /^(python|java|kotlin|csharp)$/.test(L.id) && (m.bases.get(id) || []).some(b => { const y = m.info.get(b); return y && y.at && data(b, y); }) && own().length) kind = 'class';
      good.set(id, kind); return kind;
    };
    for (const [id, x] of m.info) { if (!x.at || x.def.extends || x.def.owner || this.byNode.has(id) || this.test(x.path) || !/^(class|interface|type|enum)$/.test(this.kindOf(id)) || /^(apex|ruby|c|cpp)$/.test(x.L.id)) continue; const kind = data(id, x); if (!kind) continue; const n = m.ids.get(id), e = this.entity('code', {name: n.name, kind, path: x.path, line: row(x.at), end: last(x.at), node: id, doc: n.doc || undefined, lang: x.L.id}); todo.push([e, x, id]); }
    for (const [name, v, c, base] of this.zods || []) { const e = this.entity('code', {...base, kind: 'Zod schema', lang: 'zod'}); this.byVar.set(v, e); e.chain = c; const old = m.ids.get(base.node); if (old && old.doc) e.doc = old.doc; }
    /* type Cart = z.infer<typeof cartSchema> is the same thing under another name. */
    for (const [id, x, v] of alias) { const t = v.text.match(/typeof\s+(\w+)/), e = t && this.who(x.path, t[1]); if (e && !this.byNode.has(id)) { this.byNode.set(id, e); (e.aka ||= []).push(m.ids.get(id).name); e.also ||= []; e.also.push(id); } }
    for (const [e, x, id] of todo) {
      if (x.parts) { for (const p of x.parts) this.put(e, {name: p.text, line: row(p), end: last(p)}, {type: '', to: this.refs(p, x.path, id).map(r => ({ent: r.e, one: true, holds: true}))}); continue; }
      if (e.kind === 'one of') { for (const v of x.at.descendantsOfType('enum_variant')) { const k = kids(v), inner = k[1]; this.put(e, {name: k[0].text, line: row(v), end: last(v)}, {type: inner && /field_declaration_list/.test(inner.type) ? cut(squash(inner.text).replace(/^\(\s*|\s*,?\s*\)$/g, ''), 60) : '', to: inner ? this.refs(inner, x.path, id).map(r => ({ent: r.e, many: r.many, holds: true})) : null}); } continue; }
      this.plain(e, x, id); const b = (m.bases.get(id) || []).map(b => this.byNode.get(b)).filter(b => b && b !== e); if (b.length) e.base = b; if (e.lang === 'go') for (const c of rooms(x.at).flatMap(r => kids(r))) if (c.type === 'field_declaration' && !field(c, 'name')) for (const r of this.refs(field(c, 'type') || c, x.path, id)) if (r.e !== e) (e.base ||= []).push(r.e);
      const db = e.lang === 'rust' && (this.above(x).match(/table_name\s*=\s*(?:\w+::)*(\w+)/) || [])[1]; if (db) e.of = db;
    }
    for (const e of this.code) if (e.chain) this.zod(e); this.code = this.code.filter(e => e.fields.length || e.base || (e.idle = true, false));
  }
  /* The attributes and decorators that stand before a type. */
  above(x) { const p = x.at.parent; if (!p) return ''; if (/decorated|export/.test(p.type)) return this.m.files[x.path].slice(p.startIndex, x.at.startIndex); let s = ''; const l = kids(p), i = l.findIndex(c => c.id === x.at.id); for (let j = i - 1; j >= 0 && /^(attribute_item|decorator|line_comment|block_comment|comment)$/.test(l[j].type); j--) if (/attribute|decorator/.test(l[j].type)) s = l[j].text + '\n' + s; return s; }
  zod(e) {
    const add = o => { for (const p of pairs(o)) { if (p.spread) { const r = this.refs(p.spread, e.path)[0]; if (r && r.e !== e) (e.base ||= []).push(r.e); continue; } const t = this.zodType(p.value, e.path); this.put(e, p, {type: t.text, need: !t.opt, values: t.values, def: t.def, doc: t.doc, to: this.refs(p.value, e.path, null, {flat: false}).filter(r => r.e.set === 'code').map(r => ({ent: r.e, many: r.many || t.many, holds: true}))}); } };
    for (const s of e.chain) {
      if (s.name && s === e.chain[0]) { const b = this.who(e.path, s.name); if (b && b !== e) (e.base ||= []).push(b); } if (!s.call) continue;
      if (/^(object|strictObject|looseObject|interface|extend|safeExtend)$/.test(s.call)) { const o = s.args[0]; if (o && o.type === 'object') add(o); else if (o) for (const r of this.refs(o, e.path)) if (r.e !== e) (e.base ||= []).push(r.e); } else if (/^(merge|and)$/.test(s.call) && s.args[0]) { for (const r of this.refs(s.args[0], e.path)) if (r.e !== e) (e.base ||= []).push(r.e); }
      else if (/^(union|discriminatedUnion)$/.test(s.call)) { const l = s.args.find(a => a.type === 'array'); e.kind = 'one of'; for (const p of l ? kids(l) : []) { const t = this.zodType(p, e.path), r = this.refs(p, e.path).filter(r => r.e.set === 'code' && r.e !== e), lit = p.text.match(/z\.literal\(\s*["']([^"']+)/); this.put(e, {name: r.length === 1 && /^\w+$/.test(p.text) ? p.text : lit ? lit[1] : t.text || 'object', line: row(p), end: last(p)}, {type: r.length ? '' : t.text, to: r.map(r => ({ent: r.e, one: true, holds: true}))}); } }
    } delete e.chain;
  }
  zodType(n, path, d = 0) {
    const c = chain(n), out = {text: ''}; if (d > 5) return out; const lib = /^(z|zod|zod\w*|z\w)$/.test(c[0].name || ''), sub = a => a ? this.zodType(a, path, d + 1) : {text: ''}; let i = lib ? 1 : 0; const s = c[i]; if (!s) return out; const v = !lib && s.name && this.varOf(path, s.name);
    if (/arrow_function/.test(s.node.type)) return sub(field(s.node, 'body')); if (!lib) { out.text = s.name || s.call; if (v && v.value && /\benum\(/.test(v.value.text)) out.values = this.zodType(v.value, path, d + 1).values; } else if (s.name === 'coerce' && c[i + 1]) { out.text = c[++i].call || ''; }
    else { const a = s.args || [], k = s.call || s.name; if (k === 'array' || k === 'set') { out.text = sub(a[0]).text + '[]'; out.many = true; } else if (/^(record|map)$/.test(k)) { out.text = 'map of ' + sub(a[a.length - 1]).text; out.many = true; } else if (/^(enum|nativeEnum)$/.test(k)) { out.text = 'one of'; out.values = this.choices(path, a[0]); if (!out.values && a[0]) { const w = this.varOf(path, a[0].text); out.values = w && w.value ? (w.value.text.match(/["'][^"'\n]*["']/g) || []).map(bare) : undefined; } } else if (k === 'literal') out.text = a[0] ? squash(a[0].text) : ''; else if (/^(union|discriminatedUnion)$/.test(k)) { const l = a.find(x => x.type === 'array'); out.text = l ? kids(l).map(x => sub(x).text).join(' | ') : k; } else if (/^(optional|nullable|nullish)$/.test(k)) { Object.assign(out, sub(a[0]), {opt: true}); } else if (k === 'lazy' || k === 'preprocess') Object.assign(out, sub(a[a.length - 1])); else out.text = k; }
    for (const s of c.slice(i + 1)) { if (/^(optional|nullable|nullish)$/.test(s.call)) out.opt = true; else if (s.call === 'array') { out.text += '[]'; out.many = true; } else if (s.call === 'default' && s.args[0]) { out.def = cut(squash(s.args[0].text), 60); } else if (s.call === 'describe' && s.args[0]) out.doc = cut(squash(bare(s.args[0].text)), 300); else if (/^(uuid|email|url|datetime|int|cuid2?|ulid)$/.test(s.call)) out.text = out.text === 'string' || out.text === 'number' ? s.call : out.text; }
    out.text = cut(out.text, 60); return out;
  }

  /* ---- How they point to each other ---- */
  link() {
    const byName = new Map(), add = (k, e) => { k = low(k); if (!byName.has(k)) byName.set(k, []); if (!byName.get(k).includes(e)) byName.get(k).push(e); }; for (const e of this.stored) for (const k of [e.name, e.table, ...(e.aka || [])]) if (k) add(k.split('.').pop(), e);
    const pick = (k, from) => { const l = (byName.get(low(k)) || []).filter(e => this.kin(e.path, from.path)); return l.find(e => e.group === from.group) || (l.length === 1 ? l[0] : null); };
    for (const e of [...this.stored, ...this.code]) for (const f of e.fields) {
      if (!f.to) continue; const seen = new Set(); f.to = f.to.map(l => { let t = l.ent || null; if (t && t.gone) t = t.gone; if (t && e.set === 'stored' && t.set === 'code' && !l.holds) t = null; if (!t && l.store) { const r = l.store.get(l.table); t = r && this.known.get(r) || pick(l.table, e); } if (!t && l.table) t = pick(l.table, e) || pick(l.table.replace(/^\w+?_/, ''), e); if (!t && l.cls) t = pick(l.cls, e); if (t && t.idle) t = null; return t && {t, l}; }).filter(x => x && !seen.has(x.t) && seen.add(x.t)).map(({t, l}) => ({id: t.id, ...(l.field ? {field: l.field} : {}), ...(l.many ? {many: true} : {}), ...(l.both ? {both: true} : {}), ...(l.one || f.uniq && !l.many || this.alone(e, f) ? {one: true} : {}), ...(l.owns ? {owns: true} : {}), ...(l.holds ? {holds: true} : {}), ...(f.need === false ? {opt: true} : {})})); if (!f.to.length) delete f.to;
    }
    /* A column such as user_id with no word on where it points: its name is a good guess. */
    for (const g of new Set(this.stored.map(e => e.group))) {
      const own = this.stored.filter(e => e.group === g && e.tech !== 'Salesforce'), names = own.map(e => low(e.table || e.name)), pre = this.prefix(names), at = new Map(); for (const e of own) for (const k of [e.name, e.table].filter(Boolean)) for (const v of [k, single(k), low(k).startsWith(pre) ? low(k).slice(pre.length) : k]) for (const w of [low(v), snake(v), single(snake(v))]) if (!at.has(w)) at.set(w, e); else if (at.get(w) !== e && low(e.name) === w) at.set(w, e);
      for (const e of own) { if (e.how && e.how !== 'gorm' && e.how !== 'plain' && !e.stores) continue; const cols = new Set(e.fields.map(f => low(f.name))); for (const f of e.fields) { if (f.to) continue; const s = snake(f.name).match(/^(\w+?)_(id|uuid|guid|key|ids|fk)$/); if (!s || cols.has(s[1] + '_type') || s[2] === 'key' && !at.has(s[1])) continue; const w = s[1]; let t = at.get(w) || null; if (!t && w === 'parent') t = e; if (!t) { const p = w.match(/^(?:created|updated|deleted|owned|assigned|invited|approved|source|target|from|to|parent|root|child|current|last|latest|first|previous|next|original|main|default|owner|creator|author|sender|receiver|recipient|requested|resolved|started|by)_(?:by_)?(\w+)$/); if (p) t = at.get(p[1]) || null; } if (!t || t === e && f.key && w !== 'parent') continue; if (t === e && single(low(e.name)).endsWith(w) && f.key) continue; f.to = [{id: t.id, guess: true, ...(s[2] === 'ids' ? {many: true} : {}), ...(f.need === false ? {opt: true} : {}), ...(f.uniq || this.alone(e, f) ? {one: true} : {})}]; } }
    }
    for (const e of [...this.stored, ...this.code]) if (e.base) e.base = [...new Set(e.base.map(b => b.gone || b).filter(b => b !== e && !b.idle).map(b => b.id))];
    /* An object in the code with the name and at least half of the columns of a table is how the code holds a row of it. */
    const held = new Map(); for (const e of this.code) for (const k of [e.name.replace(/_?(Row|Record|Model|Entity|Schema|Db|DTO|Dto)$/, ''), e.name]) { const s = low(single(snake(k))).replace(/_/g, ''); if (!held.has(s)) held.set(s, []); if (!held.get(s).includes(e)) held.get(s).push(e); }
    for (const t of this.stored) { const cols = new Set(t.fields.map(f => low(f.name).replace(/_/g, ''))), like = [...(held.get(low(single(snake(t.name))).replace(/_/g, '')) || []), ...this.code.filter(e => e.of && low(e.of) === low(t.table || t.name))].filter((e, i, a) => a.indexOf(e) === i && e.fields.filter(f => cols.has(low(f.name).replace(/_/g, ''))).length >= Math.max(1, Math.min(t.fields.length, e.fields.length) / 2)), near = like.filter(e => e.group === t.group); const l = (near.length ? near : this.stored.filter(o => low(o.name) === low(t.name)).length > 1 ? [] : like).slice(0, 8); if (l.length) { t.held = l.map(e => e.id); for (const e of l) (e.rows ||= []).push(t.id); } }
  }
  /* The only key of its table that points elsewhere: at most one row for each row there. */
  alone(e, f) { return !!f.key && e.fields.filter(x => x.key).length === 1; }
  prefix(names) { if (names.length < 4) return ''; const c = new Map(); for (const n of names) { const p = n.match(/^[a-z]+_/); if (p) c.set(p[0], (c.get(p[0]) || 0) + 1); } const [p, k] = [...c].sort((a, b) => b[1] - a[1])[0] || ['', 0]; return k > names.length * .6 ? p : ''; }

  /* Every name that a table goes by in the code, the last part of it, in small letters. Django puts the name of the app in front. */
  called() {
    const by = new Map(), add = (k, e) => { if (!k) return; const w = low(k.split('.').pop()); if (!by.has(w)) by.set(w, []); if (!by.get(w).includes(e)) by.get(w).push(e); };
    for (const e of this.stored) { for (const k of [e.name, e.table, ...(e.aka || [])]) add(k, e); if (e.how === 'django' && !e.table) { const d = e.path.split('/'), i = d.findIndex(x => /^models(\.py)?$/.test(x)); if (i > 0) add(d[i - 1] + '_' + e.name, e); } } return by;
  }
  /* Of several services, each has its own tables. One that has the same name elsewhere is another table, unless both work on one database. */
  kin(a, b) {
    const m = this.m; if (!a || !b) return true; if (!m.apart(a, b)) return this.bound(a, b); const x = this.dbsOf(m.serviceOf(a)), y = this.dbsOf(m.serviceOf(b)); return !!x && !!y && [...x].some(s => y.has(s));
  }
  /* Two packages in one project that have nothing to do with each other: the same name for a table does not make it one table. */
  bound(a, b) {
    const x = this.groupOf(a), y = this.groupOf(b), m = this.m; if (x === y || !m.trees.has(a) || !m.trees.has(b)) return true;
    if (!this.ties) { this.ties = new Set(); for (const e of m.edges.values()) { if (e.confidence !== 'resolved') continue; const p = m.ids.get(e.from), q = m.ids.get(e.to); if (p && q && p.path && q.path && p.path !== q.path) { const g = this.groupOf(p.path), h = this.groupOf(q.path); if (g !== h) this.ties.add(g + '\n' + h); } } }
    return this.ties.has(x + '\n' + y) || this.ties.has(y + '\n' + x);
  }
  dbsOf(s) { const m = this.m; if (!this.uses) { this.uses = new Map(); for (const t of this.data.touches) if (t.type === 'database' && t.system) { const s = m.serviceOf(m.ids.get(t.node).path); if (s) this.uses.set(s, (this.uses.get(s) || new Set()).add(t.system)); } } return this.uses.get(s) || null; }
  whose(by, t) { const at = this.m.ids.get(t.node).path, l = (by.get(low(String(t.detail).split(/\s/)[0].split('.').pop())) || by.get(low(String(t.detail).split(/[.\s]/)[0])) || []).filter(e => this.kin(e.path, at)), g = this.groupOf(at); return l.find(e => e.group === g) || (l.length === 1 ? l[0] : null); }
  /* Tables that the code reads or writes, but that nothing in the project defines: their names, and the fields that the queries name. */
  seen() {
    const by = this.called(), sf = new Map(this.data.systems.map(x => [x.id, x.name === 'Salesforce data'])), docs = new Map(this.data.systems.map(x => [x.id, DOCS.test(x.name)])), made = new Map();
    for (const t of this.data.touches) {
      const n = this.m.ids.get(t.node), name = String(t.detail || '').split(/\s/)[0]; if (t.type !== 'database' || !name || t.op === 'defines' || !/^[A-Za-z_][\w.-]*$/.test(name) || NOTABLE.test(name) || this.testPart(t.node) || STEPS.test(n.path)) continue;
      let e = this.whose(by, t); const same = low(name.split('.').pop()); if (!e && (by.get(same) || []).some(e => this.kin(e.path, n.path))) continue;
      const from1 = !e && (this.hollow || []).find(h => h.name === same && h.group === this.groupOf(n.path)); if (!e) { e = this.entity('stored', {name, kind: sf.get(t.system) ? 'object' : docs.get(t.system) ? 'collection' : 'table', tech: sf.get(t.system) ? 'Salesforce' : null, path: from1 ? from1.path : n.path, ...(from1 && from1.line ? {line: from1.line, end: from1.line} : {}), seen: true, afar: sf.get(t.system) && !/__\w+$/.test(name) || undefined, sys: t.system}); by.set(same, [...(by.get(same) || []), e]); }
      if (!e.seen && !e.afar) continue; if (!made.has(e)) made.set(e, new Set()); const id = t.node; if (made.get(e).has(id)) continue; made.get(e).add(id);
      const from = n.range ? n.range.startLine : 1, text = this.m.files[n.path].split('\n').slice(from - 1, n.range ? n.range.endLine : undefined).join('\n'), at = this.lineIn(n.path + '\n' + from, text), have = new Set(e.fields.map(f => low(f.name)));
      for (const [f, i] of columnsIn(text, name)) if (!have.has(low(f)) && e.fields.length < 120) { have.add(low(f)); const line = from + at(i) - 1; e.fields.push({name: f, type: '', path: n.path, line, end: line, seen: true}); }
    }
  }

  /* ---- Who works with them ---- */
  usage() {
    const m = this.m, by = this.called(), put = (e, id, op) => { if (e.set !== 'stored') return; let u = e.with; if (!u) u = e.with = new Map(); if (!u.has(id)) u.set(id, new Set()); if (op) u.get(id).add(op); };
    for (const t of this.data.touches) { if (!/^(database|record)$/.test(t.type) || !t.detail) continue; const e = this.whose(by, t); if (!e) continue; if (t.type === 'database') t.ent = e; if (t.op === 'defines' || t.table || STEPS.test(m.ids.get(t.node).path) || this.testPart(t.node)) continue; put(e, t.node, t.type === 'record' ? '' : t.op || ''); }
    /* The client of Prisma is made elsewhere, but `.user.findMany(` with a model of that name says enough. The map did not see these, so they are added there. */
    const models = new Map(this.stored.filter(e => e.tech === 'Prisma').map(e => [e.name[0].toLowerCase() + e.name.slice(1), e])), told = new Map(this.data.touches.filter(t => t.ent).map(t => [t.node + ' ' + t.ent.id + ' ' + t.op, t])); if (models.size) for (const [path, {L}] of m.trees) if (L.family === 'js') { const at = this.lineIn(path, m.files[path]); for (const x of m.files[path].matchAll(/\.\s*(\w+)\s*\.\s*((find|create|update|upsert|delete|count|aggregate|groupBy)\w*)\s*[(<]/g)) { const e = models.get(x[1]), line = at(x.index), id = e && m.leafAt(path, line); if (!id) continue; const op = x[3] === 'delete' ? 'deletes' : /^(create|update|upsert)/.test(x[3]) ? 'writes' : 'reads', key = id + ' ' + e.id + ' ' + op, t = told.get(key); if (!this.testPart(id)) put(e, id, op); if (t) { if (!t.lines.includes(line)) t.lines.push(line); } else { const t = {node: id, type: 'database', system: null, op, detail: e.name, lines: [line], ent: e}; told.set(key, t); this.data.touches.push(t); } } }
    for (const e of this.stored) e.nodes = new Set([e.node, e.as, ...(e.also || [])].filter(Boolean)); const own = new Map(); for (const e of this.stored) for (const n of e.nodes) own.set(n, e); const under = id => { for (let n = m.ids.get(id), i = 0; n && i < 5; i++, n = m.ids.get(n.parent)) if (own.has(n.id)) return own.get(n.id); return null; };
    for (const x of m.edges.values()) { const e = own.get(x.to); if (!e || x.kind === 'imports' || this.testPart(x.from) || under(x.from)) continue; put(e, x.from, ''); }
  }
  /* Which database each table is in: the one that the place that defines it belongs to, else the one that its code asks, else the one its neighbors are in, else the one that fits. Tables without any get one. */
  homes() {
    const all = this.data.systems, dbs = () => all.filter(x => x.type === 'database'), size = new Map(); for (const t of this.data.touches) if (t.type === 'database' && t.system) size.set(t.system, (size.get(t.system) || 0) + 1);
    const kind = e => e.tech === 'Salesforce' ? 'sf' : /document|collection|embedded/.test(e.kind) || DOCS.test(e.tech || '') ? 'doc' : 'sql', like = x => x.name === 'Salesforce data' ? 'sf' : DOCS.test((x.engine || '') + ' ' + x.name) ? 'doc' : 'sql', most = m => { const l = [...m].sort((a, b) => b[1] - a[1])[0]; return l && l[0]; }, of = new Map(all.map(x => [x.id, x])), votes = new Map(), near = new Map();
    for (const t of this.data.touches) if (t.ent && t.system && of.has(t.system) && like(of.get(t.system)) === kind(t.ent)) { const add = (m, k) => { if (!m.has(k)) m.set(k, new Map()); m.get(k).set(t.system, (m.get(k).get(t.system) || 0) + (t.op === 'defines' ? 1000 : 1)); }; add(votes, t.ent); add(near, kind(t.ent) + t.ent.group); }
    for (const e of this.stored) {
      const k = kind(e), s = this.m.layout && this.m.layout.many && e.path && k !== 'sf' ? this.m.serviceOf(e.path) : null, fit = dbs().filter(x => like(x) === k && (!s || (this.dbsOf(s) || new Set()).has(x.id))).sort((a, b) => (size.get(b.id) || 0) - (size.get(a.id) || 0)); let id = e.sys || most(votes.get(e) || []) || most(near.get(k + e.group) || []) || (fit.find(x => e.tech && x.name === e.tech) || fit[0] || {}).id;
      if (!id) { const name = k === 'sf' ? 'Salesforce data' : k === 'doc' ? /mongo/i.test(e.tech || '') || /mongo/i.test(this.m.files[e.path] || '') ? 'MongoDB' : 'Document database' : DIALECTS.some(d => d[2] === e.tech) ? e.tech : 'SQL database'; id = 'system:database:' + name + (s ? '@' + s.dir : ''); if (!of.has(id)) { const x = {id, type: 'database', side: 'out', name: s ? name + ' · ' + s.name : name, unknown: false}; all.push(x); of.set(id, x); } } e.sys = id;
    }
    for (const t of this.data.touches) if (t.ent) { if (!t.system) t.system = t.ent.sys; t.ent = t.ent.id; }
  }

  done() {
    const m = this.m, sources = {}, node = id => id && m.ids.has(id) ? id : undefined, tidy = o => { for (const k in o) if (o[k] === undefined || o[k] === null || o[k] === false && k !== 'need' || Array.isArray(o[k]) && !o[k].length && k !== 'fields') delete o[k]; return o; };
    const out = e => { const u = [...(e.with || new Map())].map(([id, ops]) => [id, [...ops].sort().join(' and ')]).sort((a, b) => !a[1] - !b[1]), W = u.filter(x => /write|delete/.test(x[1])), R = u.filter(x => /read/.test(x[1])), O = u.filter(x => !W.includes(x) && !R.includes(x)); return tidy({id: e.id, sys: e.sys, name: e.name, kind: e.kind, tech: e.tech, group: e.group, path: e.path, line: e.line, end: e.end, node: node(e.node), as: node(e.as), asName: e.asName, doc: e.doc && low(e.doc).replace(/\W|_/g, '') !== low(e.table || e.name).replace(/_/g, '') ? cut(e.doc, 600) : undefined, label: e.label && e.label !== e.name ? e.label : undefined, table: e.table, base: e.base, afar: e.afar, held: e.held && [...new Set(e.held.map(id => (this.code.find(c => c.id === id) || {}).name).filter(Boolean))], seen: e.seen, aka: e.asName ? undefined : e.aka, fields: e.fields.map(f => tidy({name: f.name, type: f.type || '', path: f.path === e.path ? undefined : f.path, line: f.line, end: f.end === f.line ? undefined : f.end, key: f.key, need: f.need, uniq: f.uniq, doc: f.doc, values: f.values, def: f.def, label: f.label, seen: f.seen, made: f.made || f.usual, to: f.to})), uses: [...new Set([...W.slice(0, MOST_USES), ...R.slice(0, MOST_USES), ...O.slice(0, 20)])], used: u.length || undefined, wr: W.length || undefined, rd: R.length || undefined}); };
    if (!this.stored.length) return null; if (this.unnamed) this.notes.push({kind: 'unnamed', n: this.unnamed}); if (this.left) this.notes.push({kind: 'left', n: this.left});
    const r = {stored: this.stored.map(out), notes: this.notes, sources}; for (const e of this.stored) for (const p of [e.path, ...e.fields.map(f => f.path)]) if (p && m.files[p] === undefined && this.schemas[p] !== undefined) sources[p] = this.schemas[p]; return r;
  }
}
/* Never in the way of the map: when a project is written in a way that this file cannot take, there is just no data model. */
function modelOf(m, data, extra) { const t = Date.now(); try { return m.plainly(() => new Model(m, data, extra).run()); } catch (e) { if (process.env.CODEMAP_DEBUG) throw e; return null; } }
module.exports = {modelOf};
