'use strict';
/*
 * Where the code meets the outside world, and what each part's job is.
 *
 * Two ways of finding out, both by reading only:
 *   call()    while links are followed, every call that leaves the project is traced back to the library it came from
 *   marks()   things written in one fixed way, such as a route or a scheduled job, are found in the text
 * What cannot be known from the code (an address, a table) is reported as unknown, never guessed.
 */
const {LIBS, MARKS, ROLES, SQL} = require('./libraries.js');
const {kids, field} = require('./languages.js'), {connect} = require('./services.js'), {value, fill} = require('./setup.js');

const row = n => n.startPosition.row + 1, dots = s => s.replace(/^node:/, 'node:').replace(/[\/\\]|::/g, '.');
const WRAP = /^(Optional|Option|Result|Promise|Awaited|Box|Rc|Arc|Lazy|unique_ptr|shared_ptr|Readonly|Partial|Task|ValueTask|Final|ClassVar|Annotated|RefCell|Mutex|RwLock|State|Data|Extension|Generator|AsyncGenerator|Iterator|AsyncIterator|Iterable|AsyncIterable|Depends|List|IOptions)$/;
const NOT_A_USE = /^(commit|flush|refresh|rollback|close|disconnect|dispose|begin|transaction|expunge|toString|to_string|clone|unwrap|len|hashCode|equals)$/;
const ENTRY = new Set(['endpoint', 'command', 'schedule', 'record', 'event', 'screen']), CALLED = {endpoint: 'Endpoints', command: 'Commands', schedule: 'Schedules', record: 'Saved records', event: 'Platform events', screen: 'Screens'};
const STRING = {python: ['string'], js: ['string', 'template_string'], ruby: ['string'], c: ['string', 'string_literal', 'encapsed_string', 'heredoc', 'verbatim_string_literal', 'interpolated_string_expression', 'raw_string_literal', 'line_string_literal', 'multi_line_string_literal', 'interpreted_string_literal', 'character_literal', 'char_literal', 'rune_literal']};
const TEST = ROLES.find(r => r.role === 'test').file;
/* A folder called spec holds tests in some projects and the written specification in others. The files in it tell which. */
const specs = paths => paths.some(p => /(^|\/)specs?\/(.*\/)?[^\/]*([._-]spec|Spec)\.\w+$/.test(p)) ? p => p : p => p.replace(/(^|\/)specs?(?=\/)/g, '$1');
const VERB = /^(get|post|put|patch|delete|head|options)/i;

/* The table and what happens to it, from a statement in SQL. */
function sql(text) {
  if (!text) return null; const s = text.replace(/["'`\[\]]\s*[+.,]?\s*\n?\s*["'`]?/g, ' ').replace(/\s+/g, ' '), T = '((?:[\\w$]+\\.)?[\\w$]+)';
  const hit = (re, op) => { const m = s.match(new RegExp(re, 'i')); return m && {op, table: /^(select|set|values|where|only|the|a|if|into|table)$/i.test(m[1] || '') ? null : m[1] || null}; };
  return hit(`\\bINSERT (?:OR \\w+ |IGNORE )?INTO ${T}`, 'writes') || hit(`\\bREPLACE INTO ${T}`, 'writes') || hit(`\\bDELETE FROM ${T}`, 'deletes') || hit(`\\bUPDATE ${T} (?:AS \\w+ |\\w+ )?SET\\b`, 'writes') || hit(`\\b(?:CREATE|ALTER|DROP) TABLE (?:IF (?:NOT )?EXISTS )?${T}`, 'defines') || hit(`\\bSELECT\\b.*?\\bFROM ${T}`, 'reads') || hit('\\bSELECT\\b.*?\\bFROM\\b', 'reads') || (/^\W*SELECT\s/i.test(s) ? {op: 'reads', table: null} : null);
}
const STRONG_SQL = /["'`(\[]\s*(SELECT\s[^]*?\sFROM\s|INSERT\s+(OR\s+\w+\s+)?INTO\s|UPDATE\s+\S+\s+SET\s|DELETE\s+FROM\s|CREATE\s+TABLE\s)/i;

function opOf(type, method) {
  if (type === 'queue') return /^(consume|subscribe|poll|recv|receive|read|fetch|get(one|many)|pull|basic_?consume|process|worker|actor|task|handle|run|work|define|createfunction|register|startprocessing|streams?$|table$|globaltable$)/i.test(method) ? 'handles' : 'sends';
  if (type === 'email') return 'sends';
  if (type === 'request') { const m = method.match(VERB); return m && !/^(get_|options)/.test(method) ? m[1].toUpperCase() : null; }
  if (/^(delete|remove|destroy|unlink|rm|invalidate|del$|evict|drop|clear|forget)/i.test(method)) return 'deletes';
  if (/^(add|create|insert|update|save|put|set|write|append|persist|merge|upsert|bulk|replace|store|copy|move|rename|mkdir|makedir|upload|incr|decr|push|lpush|rpush|sadd|hset|zadd|expire|output|touch|exec$|executeUpdate|ofstream|FileOutputStream|FileWriter|StreamWriter|file_put)/i.test(method)) return 'writes';
  if (/^(execute|raw|run|query$|prepare|open$|fopen|statement|transaction|do$|call|command)/i.test(method)) return null;
  return 'reads';
}

class Types {
  constructor(m) {
    this.m = m; this.found = []; this.tables = new Map(); this.through = []; this.known = new Map(); this.tops = new Map(); this.files = new Map(); this.cut = new Map();
    this.bare = specs([...m.trees.keys()]);
    for (const [path, t] of m.trees) this.files.set(path, {brings: this.brings(path), test: TEST.test(this.bare(path)) || t.id === 'apex' && /^\s*(?:\/\*[^]*?\*\/\s*|\/\/[^\n]*\n\s*)*@istest\b/i.test(m.files[path]), lang: t.id});
  }

  /* -- what a file brings in, written with dots */
  brings(path) {
    const id = this.m.trees.get(path).id, out = [], text = this.m.files[path];
    for (const im of this.m.imports.get(path) || []) { const s = this.spec(im); if (s) out.push(s); }
    if (id === 'csharp') for (const x of text.matchAll(/^\s*(?:global\s+)?using\s+(?:static\s+)?([\w.]+)\s*;/gm)) out.push(x[1]);
    if (id === 'swift') for (const x of text.matchAll(/^\s*(?:@\w+\s+)*import\s+(?:class\s+|struct\s+)?(\w+)/gm)) out.push(x[1]);
    return [...new Set(out)];
  }
  spec(im) {
    if (im.from !== undefined) return dots(im.from) + (im.name && im.name !== 'default' ? '.' + im.name : '');
    if (im.qual !== undefined) return im.qual; if (im.folder !== undefined) return dots(im.folder.replace(/\/v\d+(?=\/|$)/, '')); if (im.rust) return im.rust.join('.'); if (im.include !== undefined) return im.include;
    if (im.global) { const p = im.node && im.node.parent; return dots(((p && /\\/.test(p.text) ? p.text : im.global).split(/\s+as\s+/)[0]).replace(/^\\/, '')); }
    return null;
  }
  has(path, re) { const f = this.files.get(path), seen = f.has || (f.has = new Map()); let r = seen.get(re); if (r === undefined) seen.set(re, r = f.brings.some(b => re.test(b))); return r; }

  way() { return this.plain ? 'plain ' : 'lib '; }
  /* -- tracing a value back to its library. The answer is the library's own name for it, such as "httpx.AsyncClient".
        A question mark in front says that the name was used without an import. -- */
  origin(x, k, ctx, d = 0) {
    if (!x || d > 14) return null; const m = this.m;
    switch (x.t) {
      case 'name': return this.ofName(x.id, k, x.route ? {...ctx, env: new Map()} : ctx, d + 1, x.node);
      case 'this': case 'super': return ctx.cls ? this.ofClass(ctx.cls, d + 1) : null;
      case 'new': case 'as': return this.ofType(x.type, k, ctx, d + 1);
      case 'other': return this.ofValue(x.node, k, ctx, d + 1);
      case 'call': {
        const e = k.resolve(x.fn, ctx);
        if (e && e.k === 'def' && !e.g) { const n = m.ids.get(e.n); if (n.kind === 'class') return this.ofClass(e.n, d + 1); if (/function|method/.test(n.kind)) return this.given(e.n, d + 1); }
        return this.origin(x.fn, k, ctx, d + 1);
      }
      case 'member': {
        const o = x.obj.t === 'this' || x.obj.t === 'super' ? null : k.settle(k.resolve(x.obj, ctx), ctx), kind = o && o.k === 'def' && m.ids.get(o.n).kind;
        const cls = x.obj.t === 'this' || x.obj.t === 'super' ? ctx.cls : o && o.k === 'inst' ? o.c : kind === 'class' || kind === 'module' ? o.n : null;
        if (cls) {
          const f = m.walkUp(cls, k.L.fieldName ? k.L.fieldName(x.id) : x.id, m.fields), a = f && this.ofField(f, d + 1); if (a) return a;
          const own = m.walkUp(cls, x.id, m.members); if (own) return this.given(own, d + 1);
          const b = this.ofClass(cls, d + 1); return b && b + '.' + x.id;
        }
        if (o && o.k === 'mod') { const r = this.ofFile(o.path, x.id, d + 1); if (r) return r; }
        const b = this.origin(x.obj, k, ctx, d + 1); return b && b + '.' + x.id;
      }
    }
    return null;
  }
  ofName(id, k, ctx, d, node) {
    const m = this.m, L = k.L, path = k.path, own = ctx.env.get(id), v = own && own.all && node ? k.declared(own, node) : own;
    if (v) return this.ofDecl(v, k, ctx, d);
    if (ctx.self && id === ctx.self) return ctx.cls ? this.ofClass(ctx.cls, d) : null;
    if (L.implicitThis && ctx.cls) { const f = m.walkUp(ctx.cls, L.fieldName ? L.fieldName(id) : id, m.fields); if (f) return this.ofField(f, d); }
    for (const im of m.imports.get(path) || []) {
      if (im.as ? im.as !== id && !(im.folder && im.as.replace(/^go-|-go$|\.v\d+$|\.go$/g, '') === id) : !(im.dotted && im.from.split('.')[0] === id)) continue;
      if (im.from !== undefined) {
        const file = m.module(path, im.from); if (!file) return im.dotted ? id : this.spec(im);
        if (im.name === 'default' || (im.whole && !im.dotted && L.family === 'js')) return this.ofDefault(file, d);
        return im.name ? this.ofFile(file, im.name, d) : null;
      }
      const e = k.bindings().get(id); if (e && e.k !== 'ext') return e.k === 'def' ? this.ofItem(e.n, id, d) : null;
      if (im.rust && /^(crate|self|super)$/.test(im.rust[0])) return null; return this.spec(im);
    }
    const e = k.name(id, ctx); if (e && e.k === 'def') return e.g ? null : this.ofItem(e.n, id, d); if (e && e.k !== 'ext') return null;
    if (/^[A-Z]/.test(id)) for (const im of m.imports.get(path) || []) if (im.star && im.qual && this.match(L.id, im.qual + '.' + id)) return im.qual + '.' + id;
    return L.id === 'rust' ? id : '?' + id;
  }
  /* An item of the project: what the class builds on, or what the variable holds. */
  ofItem(id, name, d) { const n = this.m.ids.get(id); return n.kind === 'class' || n.kind === 'interface' ? this.ofClass(id, d) : n.kind === 'block' || n.kind === 'file' ? this.ofTop(n.path, name, d) : null; }
  ofFile(path, name, d) {
    this.m.sees(path);
    if (d > 14) return null; const own = this.ofTop(path, name, d); if (own) return own;
    const e = this.m.exported(path, name); if (e && e.k === 'def') { const n = this.m.ids.get(e.n); return /class|interface/.test(n.kind) ? this.ofClass(e.n, d) : n.path !== path ? this.ofFile(n.path, name, d + 1) : null; }
    for (const im of this.m.imports.get(path) || []) if (im.as === name) return this.ofName(name, this.m.linker(path), {env: new Map()}, d + 1);
    return null;
  }
  ofDefault(path, d) {
    this.m.sees(path);
    const m = this.m, k = m.linker(path), name = m.defaults.get(path), c = m.commonjs.get(path), ctx = {env: new Map()}; if (d > 14) return null;
    if (name) return this.ofFile(path, name, d + 1); if (c && c.main) return this.ofValue(c.main, k, ctx, d + 1);
    for (const n of kids(k.root)) if (n.type === 'export_statement' && field(n, 'value')) return this.ofValue(field(n, 'value'), k, ctx, d + 1);
    return null;
  }
  ofTop(path, name, d) {
    this.m.sees(path);
    if (!this.tops.has(path)) {
      const t = new Map(), {tree, L} = this.m.trees.get(path); this.tops.set(path, t);
      for (const it of this.m.items(tree.rootNode, L)) if (!it.def || !['function', 'method'].includes(it.def.kind)) if (!it.def) for (const x of this.m.declsIn(it.at, L, 3)) if (!x.on && !t.has(x.name.text)) t.set(x.name.text, {type: x.type, value: x.value});
    }
    const v = this.tops.get(path).get(name); return v ? this.ofDecl(v, this.m.linker(path), {env: new Map()}, d) : null;
  }
  ofDecl(v, k, ctx, d) { return this.m.once(v, this.way() + (ctx.cls || '') + ' ' + (ctx.self || ''), null, () => (v.type && this.ofType(v.type, k, ctx, 0)) || (v.value && this.ofValue(v.value, k, ctx, 0)) || null); }
  ofField(f, d) {
    return this.m.once(f, this.way(), null, () => { const k = this.m.linker(f.path), c = {env: new Map(), cls: f.cls};
    if (f.env) { let p = f.env; while (p && !(k.L.defs(p) && /function|method/.test(p.type))) p = p.parent; if (p) c.env = k.envOf(p); }
    return (f.type && this.ofType(f.type, k, c, 0)) || (f.value && this.ofValue(f.value, k, c, 0)) || null; });
  }
  ofValue(n, k, ctx, d, deep = 0) {
    if (!n || d > 14) return null; if (n.type === 'call_expression' && k.L.family === 'js' && /^inject\(\s*[A-Z]\w*\s*[,)]/.test(n.text)) return this.ofType(kids(field(n, 'arguments'))[0], k, ctx, d + 1); const x = k.L.norm(n, k.L); if (x) return this.origin(x, k, ctx, d + 1);
    if (deep < 4 && /conditional|ternary|binary|boolean|await|unary|expression_list|try|elvis|switch|coalesc|init_declarator|initializer|arguments|indexing|infix/.test(n.type)) for (const c of kids(n)) { const r = this.ofValue(c, k, ctx, d + 1, deep + 1); if (r && r[0] !== '?') return r; }
    return null;
  }
  ofType(n, k, ctx, d) {
    const c = {env: new Map(), cls: ctx.cls}, m = this.m;
    for (let i = 0; i < 8 && n; i++) {
      if (n.type === 'string') { const s = n.text.replace(/^['"]+|['"]+$/g, ''); return /^\w+$/.test(s) ? this.ofName(s, k, c, d) : null; }
      if (/^(generic_type|generic_name|template_type|subscript)$/.test(n.type) || (n.type === 'user_type' && kids(n).length > 1)) { const a = kids(n), base = field(n, 'name') || field(n, 'type') || a[0]; if (!this.plain && a[1] && WRAP.test(base.text.split(/[.:]+/).pop())) { const g = a[a.length - 1]; n = /arg/.test(g.type) ? kids(g)[0] : a[1]; continue; } if (n.type !== 'user_type') { n = base; continue; } }
      if (/^(union_type|binary_operator)$/.test(n.type)) { for (const o of kids(n)) { const r = this.ofType(o, k, ctx, d + 1); if (r) return r; } return null; }
      const x = k.L.norm(n, k.L);
      if (x) {
        if (x.t === 'name') { const e = k.name(x.id, c); if (e && e.k === 'def' && /class|interface/.test(m.ids.get(e.n).kind)) return this.ofClass(e.n, d + 1); return this.ofName(x.id, k, c, d + 1); }
        return x.t === 'member' ? this.origin(x, k, c, d + 1) : null;
      }
      n = kids(n).find(y => !/lifetime|modifier|mutable|qualifier|storage/.test(y.type));
    }
    return null;
  }
  ofClass(id, d) {
    this.m.sees(id);
    const x = this.m.info.get(id); if (!x || !x.at) return null; return this.m.once(x, this.way() + 'class', null, () => {
    const k = this.m.linker(x.path); let r = null;
    for (const b of [...x.L.bases(x.at), ...(x.def.bases || [])]) if ((r = this.ofType(b, k, {env: new Map()}, 0))) break;
    if (!r && x.L.id === 'ruby') { const i = x.at.text.match(/^\s*(?:include|extend)\s+([A-Z]\w*)/m); if (i) r = '?' + i[1]; }
    return r; });
  }
  /* What a function of the project gives back. */
  given(id, d) {
    const x = this.m.info.get(id); if (!x) return null; return this.m.once(x, this.way() + 'given', null, () => {
    const k = this.m.linker(x.path), cls = this.m.ownerOf(id); if (x.def.returns) return this.ofType(x.def.returns, k, {env: new Map(), cls}, 0);
    const b = x.def.body; if (!b) return null; const ctx = {env: b.parent ? k.envOf(b.parent) : new Map(), cls, self: x.def.selfName}, out = [];
    if (x.L.family === 'js' && b.type !== 'statement_block') out.push(b); else (function go(n) { for (const c of kids(n)) { if (/^(return_statement|return|yield)$/.test(c.type)) out.push(kids(c)[0]); else if (!/function|class|lambda/.test(c.type)) go(c); } })(b);
    if (!out.length && /^(ruby|rust|kotlin)$/.test(x.L.id)) out.push(kids(b).pop());
    let some = null; for (const v of out.slice(0, 4)) { const r = v && this.ofValue(v, k, ctx, 0); if (r && r[0] !== '?') return r; if (r) some = r; } return some; });
  }

  /* The library that a name belongs to. */
  match(lang, spec) {
    const key = lang + ' ' + spec; if (this.known.has(key)) return this.known.get(key);
    const bare = spec[0] === '?', s = bare ? spec.slice(1) : spec, parts = s.split('.'), heads = parts.map((_, i) => parts.slice(0, i + 1).join('.')); let hit = null;
    for (const l of LIBS) {
      if (!l.langs.includes(lang) || (bare && !l.seed)) continue;
      let t = null; for (const h of heads) if ((t = h.match(l.name))) { t.at = h; break; } if (!t || (l.not && l.not.test(s)) || (l.only && !l.only.test(s))) continue;
      const g = t.slice(1).find(Boolean) || t[0]; hit = {l, at: t.at, name: typeof l.system === 'function' ? l.system(g) : l.system, rest: s.slice(t.at.length + 1)}; break;
    }
    if (hit && hit.name && /^[a-z]+$/.test(hit.name)) hit.name = hit.name[0].toUpperCase() + hit.name.slice(1);
    this.known.set(key, hit); return hit;
  }

  /* What following the links finds is also written down, for the next time. */
  find(t) { this.found.push(t); if (this.m.log) this.m.log.found.push({...t}); }
  go(t) { this.through.push(t); if (this.m.log) this.m.log.through.push(t); }
  /* Every call passes here while links are followed. */
  call(k, x, callee, e, n, ctx) {
    const m = this.m, path = k.path, lang = k.L.id, file = this.files.get(path); if (file.test) return;
    const kind = e && e.k === 'def' ? m.ids.get(e.n).kind : null, own = !!kind && !e.g && /function|method|class|enum|interface/.test(kind), leaf = m.leafAt(path, row(callee.node)); if (!leaf) return;
    if (own && callee.t === 'member' && /function|method/.test(kind)) { const o = /^(this|super)$/.test(callee.obj.t) ? null : k.settle(k.resolve(callee.obj, ctx), ctx); this.go({from: leaf, to: e.n, cls: o && (o.k === 'inst' ? o.c : o.k === 'def' && m.ids.get(o.n).kind === 'class' ? o.n : null), self: !o || callee.obj.id === ctx.self}); }
    if (lang === 'apex') return;      /* salesforce.js knows what the platform itself offers */
    const method = callee.id || '', at = {node: leaf, line: row(callee.node), end: n.endPosition.row + 1};
    if (!own) {
      let base = null, name = method;
      if (x.t === 'new') { base = this.ofType(x.type, k, ctx, 0); name = base ? base.split('.').pop().replace('?', '') : ''; }
      else if (callee.t === 'member') base = this.origin(callee.obj, k, ctx);
      else { base = this.ofName(callee.id, k, ctx, 0); if (base && base[0] === '?' && k.L.implicitThis && ctx.cls && !this.match(lang, base)) { const c = this.ofClass(ctx.cls, 0); if (c) base = c; } else if (base && base[0] !== '?') name = base.split('.').pop(); }
      const hit = base && this.match(lang, callee.t === 'name' || x.t === 'new' ? base : base) || (base && callee.t === 'member' && this.match(lang, base + '.' + method));
      if (hit && this.counts(hit, name, base, x, callee, path)) return void this.touch(hit, name, base, n, callee, k, at);
    }
    /* A project's own helper that is handed SQL, or a client that could not be traced. */
    if (/^(execute|executemany|executescript|query|exec|raw|prepare|run|all|get|fetch\w*|select|scalars?|one|first|each|do|sql|queryForObject|QueryAsync|\w+(Query|Sql))$/i.test(method)) { const a = n.text.slice(0, 4000); if (STRONG_SQL.test(a)) { const s = sql(a); const lib = file.brings.map(b => this.match(lang, dots(b))).find(h => h && h.l.type === 'database' && h.l.sql); this.find({...at, type: 'database', system: lib ? lib.name : SQL, op: s && s.op, detail: s && s.table}); } }
  }
  counts(hit, name, base, x, callee, path) {
    const l = hit.l, last = hit.rest.split('.').pop(); if (NOT_A_USE.test(name) || (l.no && l.no.test(name))) return false;
    if (l.needs && !this.has(path, l.needs)) return false;
    if (l.type === 'request' && !l.named && hit.rest.split('.').some(s => /^(get|post|put|patch|delete|head|request|send|stream|fetch|execute|json|text|body)(Async)?$/i.test(s))) return false;   /* what came back, not another request */
    if (l.type === 'database' && !/^(save|delete|destroy|remove|update)/i.test(name) && hit.rest.split('.').some(s => /^(fetch(one|all|val|row)|(first|single|find|to(list|array)|last)\w*async|find(one|many|unique|first|bypk|all)\w*)$/i.test(s))) return false;   /* a row, not the database */
    if (l.ctor && l.ctor.test(name)) return true; if (x.t === 'new' && !l.methods && !l.sql) return false; if (x.t === 'new') return !!l.methods && l.methods.test(name) && /^[A-Z]/.test(name) && l.type !== 'cache' && l.type !== 'database';
    if (l.call) return callee.t === 'name'; if (l.direct && hit.rest && !/(Client|RequestBuilder|OpenOptions)\b/.test(hit.rest)) return false;
    if (l.methods) return l.methods.test(name) || (last && l.methods.test(last) && callee.t === 'member' && !/^(as|then|catch|to|from|with|format|json|text|decode|raise)/i.test(name));
    if (/^[A-Z]/.test(name) && !/^(go|csharp)$/.test(this.m.lang(path).id)) return false;
    return !(callee.t === 'name' && !l.call && hit.at === base && l.type !== 'request');
  }
  touch(hit, name, base, n, callee, k, at) {
    const l = hit.l, last = hit.rest.split('.').pop(), verb = l.methods && !l.methods.test(name) && last ? last : name, src = n.text, head = callee.node ? Math.max(0, callee.node.endIndex - n.startIndex) : 0, args = src.slice(head, head + 6000), t = {...at, type: l.type, system: hit.name, op: opOf(l.type, verb), detail: null};
    if (l.sql) { const s = /["'`]/.test(args) && sql(args.replace(/^\s*\(/, '')); if (s) { t.op = s.op; t.detail = s.table; } else if (t.op === null) { const v = args.match(/\b(select|insert|update|delete)\s*\(/i); if (v) t.op = opOf('database', v[1]); } }
    if (l.type === 'database' && t.op === null && /(^|\.)(query|objects)(\.|$)/.test(hit.rest)) t.op = 'reads';
    if (l.type === 'database' && !t.detail) {
      if (l.prop) { const p = hit.rest.split('.').filter(Boolean); t.detail = (k.L.id === 'csharp' ? this.dbSet(src, base) : lOf(p)) || (callee.t === 'member' && callee.obj.t === 'member' && !/^(this|_?db|prisma|_?context|database|changetracker)$/i.test(callee.obj.id) ? callee.obj.id : null); }
      const a = args.match(/^\s*\(\s*["'`:]([\w.-]+)["'`]?/); if (!t.detail && a && /^(from|table|collection|into|knex|db|insertInto|selectFrom|updateTable|deleteFrom|Collection|doc|rpc|index|model)$/.test(name)) t.detail = a[1];
      if (!t.detail) { const c = (k.L.id === 'rust' && src.match(/\b(\w+)::table\b/)) || src.match(/\b(?:from|table|collection|into|Collection|selectFrom)\(\s*["'`]([\w.-]+)["'`]/); if (c) t.detail = c[1]; }
    }
    if (l.type === 'request' && !l.named) { const u = this.address(args, k, at); if (u.host) t.system = u.host; else { t.system = 'HTTP requests'; t.unknown = true; } t.detail = u.path; if (!t.op || t.op === 'OPTIONS') { const v = args.match(/\bmethod\s*[:=]\s*["'`]?(?:\w+\.)*(GET|POST|PUT|PATCH|DELETE)\b/i) || args.match(/^\(\s*["'`]?(?:\w+\.(?:Method)?)?(GET|POST|PUT|PATCH|DELETE)\b/i); t.op = v ? v[1].toUpperCase() : null; } }
    if (l.type === 'queue' && t.op === 'handles' && !t.detail) { const a = args.match(/^\s*\(\s*(?:new\s+)?([A-Z]\w+)/); if (a) t.detail = a[1]; }
    if (l.aws) { const s = (base.match(/(?:client-|services?\.|aws_sdk_)([a-z0-9-]+)/i) || [])[1]; t.detail = s || null; }
    if (l.type === 'files' || l.type === 'cache' || l.type === 'queue') { const a = args.match(/^\s*\(\s*[rbf]?["'`]([^"'`\n]{1,60})["'`]/); if (a && !/^[rwab+t]{1,3}$/.test(a[1]) && !(l.type === 'files' && !isPath(a[1]))) t.detail = a[1]; if (l.type === 'files' && t.op === null) t.op = /["'][wax]b?\+?["']|O_(WRONLY|RDWR|CREAT)|Mode\.(Create|Append)/.test(args) ? 'writes' : 'reads'; }
    if (l.type === 'request' && !l.named || l.type === 'queue') { const o = whole(n), a = callee.node.startPosition, b = callee.node.endPosition; t.span = [o.startIndex, o.endIndex]; t.col = [a.column, a.row === b.row ? b.column : a.column + callee.node.text.split('\n')[0].length]; if (/StreamBridge/.test(base || '')) t.via = 'StreamBridge'; }
    this.find(t);
  }
  /* In C#, a table is a property of the data context, first in the chain of calls. */
  dbSet(src) { const m = src.match(/^\s*(?:\w+\s*\.\s*)?(?:\w+)\s*\.\s*([A-Z]\w*)\s*\.\s*\w+/); return m && m[1] !== 'Database' && !new RegExp('\\.\\s*' + m[1] + '\\s*[(<]').test(src) ? m[1] : null; }
  /* Where a request goes: in the call itself, in a constant it names, or in the base address that the file sets. */
  address(args, k, at) {
    const URL_ = /https?:\/\/([\w.-]+(?::\d+)?)([^\s"'`<>)\\]*)/, cut = s => { const m = s.match(URL_); return m && /\.|localhost|:\d/.test(m[1]) && !/^(example|www\.w3)\./.test(m[1]) ? {host: m[1].replace(/^www\./, ''), path: m[2].replace(/\?.*/, '') || null} : null; };
    let u = cut(args); if (u) return u; const m = this.m, path = (args.replace(/\$\{[^}]*\}/g, '{}').match(/^\s*\(\s*(?:\w+\s*[=:]\s*)?(?:[^"'`,()]*,\s*)?[rf$]?["'`](?:\{\w*\})?(\/[^"'`\s?]*)/) || [])[1] || null;
    for (const w of new Set((args.match(/^[^)]{0,200}/)[0].match(/[A-Za-z_]\w{2,}/g) || []).slice(0, 8))) { const e = k.name(w, {env: new Map()}); if (e && e.k === 'def' && m.ids.get(e.n).kind === 'block') { const n = m.ids.get(e.n), t = m.lines.get(n.path).slice(n.range.startLine - 1, n.range.endLine).find(l => l.includes(w) && cut(l)); if (t && (u = cut(t))) return {...u, path: path || u.path}; } }
    const n = m.ids.get(at.node), body = m.lines.get(n.path).slice(n.range.startLine - 1, n.range.endLine);
    for (const w of new Set((args.match(/^[^;]{0,200}/)[0].match(/[A-Za-z_]\w{2,}/g) || []).slice(0, 8))) { const l = body.find(l => new RegExp('\\b' + w + '\\b[^=\\n]{0,40}=[^=]').test(l) && cut(l)); if (l) return cut(l); }
    if (/^(c|cpp|php)$/.test(k.L.id)) { const all = body.map(cut).filter(Boolean); if (new Set(all.map(x => x.host)).size === 1) return all[0]; }
    const f = this.files.get(k.path); if (f.base === undefined) { const all = [...m.files[k.path].matchAll(/(?:base_?url|api_?url|base_?uri|api_?base|endpoint|baseAddress|host)\w*["']?\s*[:=(][^\n]{0,60}?(https?:\/\/[^\s"'`]+)/gi)].map(x => cut(x[1])).filter(Boolean); f.base = new Set(all.map(x => x.host)).size === 1 ? all[0] : null; }
    if (f.base) return {host: f.base.host, path}; if (path && k.L.family === 'js') return {host: 'Its own server', path}; return {host: null, path};
  }

  /* -- things written in one fixed way -- */
  masked(path) {
    if (this.cut.has(path)) return this.cut.get(path); const {tree, L} = this.m.trees.get(path), text = this.m.files[path], out = []; let at = 0;
    for (const n of tree.rootNode.descendantsOfType([...(STRING[L.family] || STRING.c), ...L.comments])) {
      if (!n || n.startIndex < at) continue; const s = text.slice(n.startIndex, n.endIndex); out.push(text.slice(at, n.startIndex)); at = n.endIndex;
      if (L.comments.includes(n.type)) { out.push(s.replace(/[^\n]/g, ' ')); continue; }
      const i = s.search(/["'`]/); out.push(i < 0 || s.length < i + 2 ? s : s.slice(0, i + 1) + '\x01'.repeat(s.length - i - 2) + '"');
    }
    const r = out.join('') + text.slice(at); this.cut.set(path, r); return r;
  }
  scan(path, pattern, flags = 'gm') {
    const text = this.m.files[path], mask = this.masked(path), re = new RegExp(pattern.replace(/\\.|\[[^\]]*\]|~/g, s => s === '~' ? '[rbfuRBFLU$@&]{0,2}["\'`](\\x01*)["\'`]' : s), flags + 'd'), out = [];
    for (const m of mask.matchAll(re)) { const r = m.map((_, i) => m.indices[i] ? text.slice(...m.indices[i]).replace(/^["'`]{2}|["'`]{2}$/g, '') : undefined); r.index = m.index; r.whole = m[0]; r.at = m.indices; out.push(r); }
    return out;
  }
  closing(mask, i) { const open = mask[i], shut = {'(': ')', '{': '}', '[': ']'}[open]; let d = 0; for (let j = i; j < mask.length && j < i + 200000; j++) { if (mask[j] === open) d++; else if (mask[j] === shut && !--d) return j; } return mask.length - 1; }
  lineOf(path, i) { const f = this.files.get(path); if (!f.starts) { f.starts = [0]; const t = this.m.files[path]; for (let j = t.indexOf('\n'); j >= 0; j = t.indexOf('\n', j + 1)) f.starts.push(j + 1); } let a = 0, b = f.starts.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (f.starts[c] <= i) a = c; else b = c - 1; } return a + 1; }

  marks() {
    const m = this.m, all = new Set(); for (const f of this.files.values()) if (!f.test) f.brings.forEach(b => all.add(b)); const every = [...all], anywhere = new Map(MARKS.map(k => [k, !!k.needs && every.some(b => k.needs.test(b))]));
    this.routers(); this.routes = [];
    for (const [path, f] of this.files) {
      if (f.test) continue; const text = m.files[path], mask = this.masked(path), L = m.lang(path);
      for (const k of MARKS) {
        if (!k.langs.includes(f.lang) || (k.file && !k.file.test(path)) || (k.not && k.not.test(path))) continue;
        const direct = !k.needs || this.has(path, k.needs); if (!direct && !(L.family === 'js' && anywhere.get(k))) continue;
        for (const x of this.scan(path, k.pattern)) {
          if (k.if && !k.if(x)) continue; const lead = x.whole.search(/\S/), start = x.index + Math.max(lead, 0), line = this.lineOf(path, start);
          if (!direct && /^(axios|http|https|client|request|api|\$?http|fetcher|supertest|agent|got|ky|this)$/i.test(x[1] || '')) continue;
          const p = mask.indexOf('(', start), end = p >= 0 && p < x.index + x.whole.length + 1 ? this.closing(mask, p) : -1, eol = i => { const j = text.indexOf('\n', i); return j < 0 ? text.length : j; };
          x.near = end > 0 ? text.slice(start, eol(end)) : text.slice(start, eol(eol(eol(start) + 1) + 1));
          if (k.own && end < 0) { const a = m.leafAt(path, line), n = a && m.ids.get(a); if (n && /function|method/.test(n.kind)) x.near = m.lines.get(path).slice(n.range.startLine - 1, n.range.startLine + 8).join('\n'); }
          const t = k.make(x, path); if (!t) continue; const leaf = m.leafAt(path, line), n = leaf && m.ids.get(leaf); if (!n) continue;
          if (k.member && !/function|method/.test(n.kind) && n.part !== 'method') continue;
          this.mark(path, {...t, node: leaf, line, end: end > 0 ? this.lineOf(path, end) : line, index: start}, k, n);
        }
      }
    }
  }
  mark(path, t, k, n) {
    const m = this.m;
    if (k.own && !t.name && !t.main && m.lang(path).family === 'python') { const d = this.masked(path).slice(t.index).match(/^[^]{0,2000}?\n\s*(?:async\s+)?def\s+(\w+)/); if (d) t.name = d[1].replace(/_/g, '-'); }
    if (t.type === 'command') {
      if (t.main && this.found.some(f => f.type === 'command' && m.ids.get(f.node).path === path && !f.main)) return;
      const file = path.split('/').pop(); this.found.push({...t, detail: t.main ? (/^(__main__\.py|main\.\w+|Program\.cs)$/.test(file) && path.includes('/') ? path.split('/').slice(-2).join('/') : file) : t.name || (/function|method/.test(n.kind) ? n.name.replace(/_/g, '-') : n.name), entry: true}); return;
    }
    if (t.type === 'schedule') { this.found.push({...t, to: t.name, detail: (t.name || (/function|method/.test(n.kind) ? n.name : 'Job')), op: t.when, entry: true}); return; }
    if (t.type !== 'endpoint') { if (t.sql && t.text) { const s = sql(t.text); if (s) { t.op = t.op || s.op; t.detail = s.table; } } if (t.lib) t.system = (this.files.get(path).brings.map(b => (b.match(t.lib) || [])[1]).find(Boolean) || t.system).replace(/^./, c => c.toUpperCase()); if (t.type === 'request') { const u = (t.detail || '').match(/^https?:\/\/([^\/]+)(.*)/); t.system = u ? u[1] : 'HTTP requests'; t.unknown = !u; t.detail = u ? u[2] : t.detail; if (t.made && !u) t.client = {iface: (m.ids.get(n.parent) || {}).name}; } this.found.push({...t, system: t.system}); return; }
    /* An endpoint: put the prefixes in front of its path. */
    let own = t.path || ''; const name = m.ids.get(n.parent) && m.ids.get(n.parent).name, svc = m.serviceOf(path), jvm = /^(java|kotlin)$/.test(m.lang(path).id); if (jvm && /\$\{/.test(own)) own = fill(svc || NOTHING, own);
    if (t.in) { const c = m.info.get(n.parent), a = c && c.at; if (a) { const from = m.files[path].split('\n').slice(0, m.ids.get(n.parent).range.startLine - 1).join('\n').length, to = c.def.body ? c.def.body.startIndex : a.endIndex, hit = this.scan(path, t.in).find(h => h.index >= from && h.index < to); if (hit && hit[1] !== undefined && !/^(~\/|\/\/)/.test(own)) own = join(hit[1], own); } }
    own = own.replace(/\[controller\]/i, () => (name || '').replace(/Controller$/, '').toLowerCase()).replace(/\[action\]/i, () => n.name.toLowerCase());
    for (const b of (this.blocks.get(path) || []).filter(b => b.from < t.index && b.to > t.index).reverse()) own = join(b.prefix, own);
    if (jvm) { const c = this.clientOf(path, n, own, !!t.asks); if (c) { const {client, ...rest} = c, url = client.url ? fill(svc || NOTHING, client.url) : ''; this.found.push({...t, type: 'request', client, op: /^any$/i.test(t.method) ? null : t.method, detail: own || '/', system: (url.match(/^https?:\/\/([^\/{}]+)/) || [])[1] || (client.name && fill(svc || NOTHING, client.name)) || 'HTTP requests', unknown: !client.name && !/^https?:\/\/[^\/{}]/.test(url), ...rest}); return; } if (t.asks) return; }
    if (svc && svc.base && jvm) own = join(svc.base, own); else if (svc && m.lang(path).family === 'js' && this.has(path, /^@nestjs\b/) && /^[A-Z]/.test(name || '')) own = join(this.nestPrefix(svc), own);
    const pre = (t.on && this.mounts.has(`${path}|${t.on}@${t.node}`) && this.prefix(path, `${t.on}@${t.node}`, 0)) || this.prefix(path, t.on, 0) || (t.on ? this.prefix(path, '*', 0) : ''); own = join(pre, own); own = own === '/' ? own : own.replace(/\?[\w<{]+[=.>].*$/, '').replace(/\/$/, '');
    this.routes.push({...t, path: own[0] === '/' || !own ? own || '/' : own[0] === '*' ? own : '/' + own, k, entry: true});
  }
  /* The methods of an interface such as @FeignClient are no endpoints: the framework turns each of them into a request. */
  clientOf(path, n, own, sure) {
    const m = this.m, c = m.ids.get(n.parent); if (!c || !c.range) return null; const x = m.info.get(n.parent), text = m.files[path], lines = m.lines.get(path).slice(0, c.range.startLine - 1).join('\n').length, head = text.slice(lines, x && x.def.body ? x.def.body.startIndex : lines + 1500);
    const a = head.match(/@(FeignClient|RegisterRestClient|HttpExchange|Client|ReactiveFeignClient)\b(?:\s*\(((?:[^()"]|"[^"]*"|\([^)]*\))*)\))?/), iface = c.name; if (!a || a[1] === 'Client' && !this.has(path, /^io\.micronaut\.http\.client/)) return sure ? {client: {iface}} : null;
    const arg = k => (( a[2] || '').match(new RegExp('\\b' + k + '\\s*=\\s*"([^"]*)"')) || [])[1], first = ((a[2] || '').match(/^\s*"([^"]*)"/) || [])[1]; if (a[1] === 'HttpExchange') return {client: {iface, url: /^(https?:|\$\{)/.test(first || arg('url') || '') ? first || arg('url') : null, path: /^\//.test(first || arg('url') || '') ? first || arg('url') : null}};
    if (a[1] === 'RegisterRestClient') { const key = arg('configKey') || (text.match(/^package\s+([\w.]+)/m) || ['', ''])[1] + '.' + iface, s = m.serviceOf(path); return {client: {iface, url: arg('baseUri') || (s && ['/mp-rest/url', '.url', '.uri'].map(e => value(s, 'quarkus.rest-client.' + key + e) || value(s, 'quarkus.rest-client."' + key + '"' + e) || value(s, key + e)).find(Boolean)) || null}}; }
    const id = first || arg('name') || arg('value') || arg('id') || arg('serviceId') || arg('contextId'), url = arg('url') || (/^(https?:\/\/|\$\{)/.test(id || '') && a[1] === 'Client' ? id : null); return {client: {iface, name: id && !/^(https?:|\/)/.test(id) ? id.replace(/^\/+/, '') : null, url: url && !/^\$\{[^:}]*:?\}$/.test(fillable(m.serviceOf(path), url)) ? url : null, path: arg('path') || null}};
  }
  /* app.setGlobalPrefix('api') */
  nestPrefix(s) { if (s.global !== undefined) return s.global; s.global = ''; for (const [p, f] of this.files) if (!f.test && this.m.serviceOf(p) === s) { const x = this.m.files[p].match(/\.setGlobalPrefix\(\s*["'`]([^"'`]+)/); if (x) { s.global = '/' + x[1].replace(/^\//, ''); break; } } return s.global; }
  /* Routers, the prefix each one has, and where each is mounted. */
  routers() {
    const m = this.m; this.own = new Map(); this.mounts = new Map(); this.blocks = new Map(); const todo = [];
    const balanced = (path, i) => { const k = this.masked(path), a = k.indexOf('(', i); return a < 0 ? '' : m.files[path].slice(a + 1, this.closing(k, a)); };
    for (const [path, f] of this.files) {
      if (f.test) continue; const L = m.lang(path), mask = this.masked(path), blocks = [];
      const block = (pattern, pick) => { for (const x of this.scan(path, pattern)) { const i = mask.indexOf('{', x.index + x.whole.length - 1); if (i >= 0) blocks.push({from: i, to: this.closing(mask, i), prefix: pick(x)}); } };
      if (L.family === 'python') {
        for (const x of this.scan(path, '^\\s*(\\w+)\\s*(?::[^=\\n]+)?=\\s*(?:\\w+\\.)*(APIRouter|Blueprint|APIBlueprint|FastAPI|Flask|Starlette|Router|Quart|Sanic|NinjaAPI|Namespace)\\(')) { const a = balanced(path, x.index + x.whole.length - 1), p = a.match(/\b(?:url_)?prefix\s*=\s*[rf]?["']([^"']*)/); this.own.set(path + '|' + x[1], p ? p[1] : ''); }
        for (const x of this.scan(path, '\\b(\\w+)\\.(include_router|register_blueprint|mount|add_router)\\(')) { const a = balanced(path, x.index + x.whole.length - 1), p = a.match(/\b(?:url_)?prefix\s*=\s*[rf]?["']([^"']*)/) || (/mount|add_router/.test(x[2]) && a.match(/^\s*[rf]?["']([^"']*)/)), who = a.replace(/^\s*[rf]?["'][^"']*["']\s*,\s*/, '').match(/^\s*(?:\w+\s*=\s*)?([\w.]+)/); if (who) todo.push([path, x[1], who[1], p ? p[1] : '']); }
        if (this.has(path, /^django/)) for (const x of this.scan(path, '\\b(?:re_path|path|url)\\(\\s*~\\s*,\\s*include\\(\\s*~')) { const file = m.module(path, x[2]); if (file) this.mount(file + '|*', path + '|*', '/' + x[1].replace(/^\^/, '')); }
      } else if (L.family === 'js') {
        for (const x of this.scan(path, '\\b([\\w$]+)\\s*(?::[^=\\n]+)?=\\s*(?:new\\s+)?(?:[\\w$]+\\.)?(?:Router|express|fastify|Fastify|Hono|Koa|Elysia|KoaRouter|router|require\\(\\s*~\\s*\\)(?:\\.[\\w$]+)?)(?:<[^>\\n]*>)?\\(')) { const a = balanced(path, x.index + x.whole.length - 1), p = a.match(/\bprefix\s*:\s*["'`]([^"'`]*)/); this.own.set(path + '|' + x[1], p ? p[1] : ''); }
        for (const x of this.scan(path, '\\b([\\w$]+)\\.(use|register|route|mount)\\(')) {
          const a = balanced(path, x.index + x.whole.length - 1), p = a.match(/^\s*["'`]([^"'`]*)["'`]\s*,/) || a.match(/\bprefix\s*:\s*["'`]([^"'`]*)/), rest = a.replace(/^\s*["'`][^"'`]*["'`]\s*,/, '');
          if (rest.length > 400) continue; for (const w of rest.matchAll(/require\(\s*["'`]([^"'`]+)["'`]\s*\)|import\(\s*["'`]([^"'`]+)["'`]\s*\)|(?<![.\w$"'`])([A-Za-z_$][\w$]*(?:\.[\w$]+)*)(?=\s*(?:,|$|\)|\.routes\())/g)) todo.push([path, x[1], w[3] ? w[3].replace(/\.routes$/, '') : './' + (w[1] || w[2]), p ? p[1] : '', w[1] || w[2]]);
        }
      } else if (L.id === 'go') { for (const x of this.scan(path, '\\b(\\w+)\\s*:?=\\s*(\\w+)\\.(?:Group|Party|PathPrefix)\\(\\s*~')) { this.own.set(path + '|' + x[1], x[3]); this.mount(path + '|' + x[1], path + '|' + x[2], ''); } 
        /* A function that is handed a group registers its routes under that group. */
        for (const x of this.scan(path, '\\b(\\w+)\\(\\s*(?:(\\w+)\\.Group\\(\\s*~[^()\\n]*\\)|(\\w+))\\s*\\)')) {
          const line = this.lineOf(path, x.index), at = m.leafAt(path, line), e = (this.from.get(at) || []).find(e => e.kind === 'calls' && m.ids.get(e.to).name === x[1] && e.sites.some(s => s.line === line)); if (!e) continue;
          const to = m.info.get(e.to), par = to && to.at && field(to.at, 'parameters'), p = par && kids(par)[0], name = p && /Router|Group|Engine|Echo|App|Mux/.test(p.text) && kids(p)[0]; if (name) this.mount(to.path + '|' + name.text + '@' + e.to, path + '|' + (x[2] || x[4]), x[3] || '');
        }
        block('\\.(?:Route|Group)\\(\\s*~\\s*,\\s*func\\b[^{\\n]*\\{', x => x[1]); }
      else if (L.id === 'kotlin' || L.id === 'java') { block('\\broute\\(\\s*~\\s*\\)\\s*\\{', x => x[1]); if (this.has(path, /^io\.javalin/)) block('\\bpath\\(\\s*~\\s*(?:,\\s*\\(\\)\\s*->\\s*|\\)\\s*)\\{', x => x[1]); }
      else if (L.id === 'csharp') { for (const x of this.scan(path, '\\b(\\w+)\\s*=\\s*(\\w+)\\.MapGroup\\(\\s*~')) { this.own.set(path + '|' + x[1], x[3]); this.mount(path + '|' + x[1], path + '|' + x[2], ''); } }
      else if (L.id === 'php') { block('\\bRoute::[^;{]*?prefix\\(\\s*~[^;{]*?group\\([^{;]*\\{', x => '/' + x[1]); if (/(^|\/)routes\/api\.php$/.test(path)) this.own.set(path + '|*', '/api'); }
      else if (L.id === 'ruby' && /(^|\/)config\/routes/.test(path)) for (const x of this.scan(path, '^([ \\t]*)(?:namespace|scope)\\s*\\(?\\s*(?::(\\w+)|~)[^\\n]*\\bdo\\b')) { const e = mask.slice(x.index).search(new RegExp('^' + x[1] + 'end\\b', 'm')); if (e > 0) blocks.push({from: x.index, to: x.index + e, prefix: '/' + (x[2] || x[3]).replace(/^\//, '')}); }
      if (blocks.length) this.blocks.set(path, blocks);
    }
    for (const [path, by, who, prefix, req] of todo) { const key = req ? this.standard(m.module(path, req)) : this.router(path, who, 0); if (key && key !== path + '|' + by) this.mount(key, path + '|' + by, prefix); }
  }
  mount(key, by, prefix) { if (!this.mounts.has(key)) this.mounts.set(key, {by, prefix}); }
  standard(file) { if (!file) return null; const m = this.m, c = m.commonjs.get(file), n = m.defaults.get(file) || (c && c.main && /identifier/.test(c.main.type) && c.main.text); if (n && this.own.has(file + '|' + n)) return file + '|' + n; const l = [...this.own.keys()].filter(k => k.startsWith(file + '|')); return l.length === 1 ? l[0] : file + '|*'; }
  router(path, who, d) {
    const m = this.m, [a, ...rest] = who.split('.'); if (d > 6) return null; if (!rest.length && this.own.has(path + '|' + a)) return path + '|' + a;
    for (const im of m.imports.get(path) || []) {
      if (im.as !== a || im.from === undefined) continue; const file = m.module(path, im.from), sub = im.name && m.submodule(path, im.from, im.name);
      if (rest.length) { const f = sub || (im.whole && file); return f ? this.router(f, rest.join('.'), d + 1) : null; }
      if (!file) return null; return im.name && im.name !== 'default' ? this.router(file, im.name, d + 1) : this.standard(file);
    }
    return null;
  }
  prefix(path, name, d) { const key = path + '|' + (name || '*'), at = this.mounts.get(key), own = this.own.get(key) || ''; if (d > 8 || !at) return own; const i = at.by.lastIndexOf('|'); return join(join(this.prefix(at.by.slice(0, i), at.by.slice(i + 1), d + 1), at.prefix), own); }

  /* -- after all links are known -- */
  finish() {
    const m = this.m, from = new Map(); for (const e of m.edges.values()) { if (!from.has(e.from)) from.set(e.from, []); from.get(e.from).push(e); }
    this.from = from; this.marks(); this.handlers(); this.jobs(); this.findTables(); this.attach();
    /* The line that only starts the program is no command of its own when the commands next to it are known. */
    const dir = f => m.ids.get(f.node).path.replace(/[^\/]*$/, ''), real = new Set(this.found.filter(f => f.type === 'command' && !f.main).map(dir)); this.found = this.found.filter(f => !(f.main && real.has(dir(f))));
    connect(this); const {systems, touches} = this.gather(); const reaches = this.reach(touches); this.roles(touches);
    return {systems, touches, reaches};
  }
  /* A job that is handed over by name, such as send(clean_up) or clean_up.delay(). */
  jobs() {
    const m = this.m, jobs = new Map(); for (const t of this.found) if (t.type === 'queue' && t.op === 'handles') jobs.set(t.node, t);
    for (const [id, t] of jobs) if (/function|method/.test(m.ids.get(id).kind) && !t.detail) t.detail = m.ids.get(id).name;
    for (const e of m.edges.values()) {
      const t = jobs.get(e.to), n = m.ids.get(e.from), to = m.ids.get(e.to); if (!t || e.kind === 'imports' || jobs.has(e.from) || this.files.get(n.path).test) continue;
      const sites = to.kind === 'block' ? e.sites : e.sites.filter(s => /^\s*\.\s*(delay|apply_async|s|si|send|send_with_options|kiq|defer|enqueue)\b/.test(m.lines.get(n.path)[s.line - 1].slice(s.endCol)) || /\b(delay|apply_async|send|kiq|defer)$/.test(m.lines.get(n.path)[s.line - 1].slice(s.startCol, s.endCol)));
      if (sites.length) this.found.push({node: e.from, line: sites[0].line, end: sites[0].line, type: 'queue', system: t.system, op: 'sends', detail: to.name});
    }
    const broker = [...this.files.values()].flatMap(f => f.test ? [] : f.brings).map(b => (b.match(/\bbrokers?\.(redis|rabbitmq|sqs)\b/) || [])[1]).find(Boolean); if (broker) for (const t of this.found) if (t.type === 'queue' && /^(Dramatiq|Celery|Taskiq)$/.test(t.system)) t.system += ' on ' + ({redis: 'Redis', rabbitmq: 'RabbitMQ', sqs: 'Amazon SQS'})[broker];
  }
  handlers() {
    const m = this.m, isFn = id => { const n = m.ids.get(id); return n && /function|method|class/.test(n.kind); };
    const named = (t, name) => { const last = name.split(/::|\./).filter(x => x !== 'as_view').pop(); let best = null; for (const e of this.from.get(t.node) || []) if (isFn(e.to) && e.sites.some(s => s.line >= t.line && s.line <= t.end)) { const n = m.ids.get(e.to); if (n.name === last) return e.to; } const g = m.near(m.globals.get(m.group(m.lang(m.ids.get(t.node).path)) + last), m.ids.get(t.node).path); if (g && g.length === 1 && isFn(g[0])) best = g[0]; return best; };
    for (const t of [...this.routes, ...this.found.filter(f => f.to)]) {
      const n = m.ids.get(t.node); t.at = t.node; if (t.k && t.k.own) continue; let hit = null;
      if (t.to && /#/.test(t.to)) { const [c, a] = t.to.split('#'), cls = c.split(/[\/_]/).map(w => w[0].toUpperCase() + w.slice(1)); for (let i = cls.length; i-- && !hit;) { const g = m.globals.get('ruby:' + c.split('/').pop().split('_').map(w => w[0].toUpperCase() + w.slice(1)).join('') + 'Controller'); if (g) hit = (m.members.get(g[0]) || new Map()).get(a) || g[0]; } }
      else if (t.to) hit = named(t, t.to);
      if (!hit && t.call) { const s = m.lines.get(n.path).slice(t.line - 1, t.end).join('\n'), a = s.match(/(\w+)::class\s*(?:,\s*["'](\w+)["'])?/) || s.match(/["'](?:[\w\\]+\\)?(\w+)[@:]+(\w+)["']/), g = a && m.globals.get('php:' + a[1]); if (g) hit = (a[2] && (m.members.get(g[0]) || new Map()).get(a[2])) || (m.members.get(g[0]) || new Map()).get('__invoke') || g[0]; }
      if (!hit && t.k && t.type === 'endpoint') { let at = null; for (const e of this.from.get(t.node) || []) if (isFn(e.to)) for (const s of e.sites) if (s.line >= t.line && s.line <= t.end && (!at || s.line > at.line || (s.line === at.line && s.startCol > at.startCol))) { const lines = m.lines.get(n.path), l = lines[s.line - 1]; if (!/^\s*\(/.test(l.slice(s.endCol)) || t.last || t.k.langs[0] === 'go') at = {...s, to: e.to}; } const inline = /=>|\bfunction\b|\bfunc\s*\(|\|[^|]*\|/.test(m.lines.get(n.path).slice(t.line - 1, t.end).join('\n')); if (at && !inline) hit = at.to; }
      if (hit) t.node = hit;
    }
    for (const r of this.routes) this.found.push({...r, detail: r.method === 'ANY' ? r.path : r.method + ' ' + r.path, method: r.method, route: r.path});
  }
  /* Classes that stand for a table. */
  findTables() {
    const m = this.m, extended = new Set([...m.bases.values()].flat());
    for (const [id, x] of m.info) {
      const n = m.ids.get(id); if (!/class/.test(n.kind) || this.files.get(x.path).test) continue; const o = this.ofClass(id, 0), hit = o && this.match(x.L.id, o), text = m.lines.get(x.path).slice(n.range.startLine - 1, Math.min(n.range.endLine, n.range.startLine + 60)).join('\n'), head = text.slice(0, x.def.body ? Math.max(0, x.def.body.startIndex - x.at.startIndex) + 400 : 400);
      const orm = hit && hit.l.orm && (x.L.id !== 'go' || /\bgorm\.Model\b/.test(text)) && hit.l.orm.test(o.replace('?', '')) && (!hit.l.needs || this.has(x.path, hit.l.needs)), noted = (x.L.id === 'go' && /`[^`\n]*\bgorm:"/.test(text)) || /^[ \t]*(@(Entity|Table|Document)\b|\[Table\()/m.test(head) && !/@Entity[^\n]*\n[^]*?\binterface\b/.test(head.slice(0, 200)); if (!orm && !noted) continue;
      const t = (text.match(/__tablename__\s*(?::[^=]+)?=\s*[rf]?["']([^"']+)/) || text.match(/\bdb_table\s*=\s*["']([^"']+)/) || text.match(/@(?:Table|Entity|Document)\(\s*(?:\{?\s*(?:name|collection|tableName)\s*[:=]\s*)?["']([^"']+)/) || text.match(/\[Table\(\s*"([^"]+)/) || text.match(/(?:self\.table_name|\$table|static let schema|tableName)\s*[=:]\s*["']([^"']+)/) || [])[1];
      if (!t && ((extended.has(id) && !/^\s*id\s*[:=]/m.test(text)) || /^(Base|BaseModel|ApplicationRecord|Model|\w*Mixin|\w*Base)$|^Abstract/.test(n.name) || /\babstract\b/.test(head.split('{')[0]) || /__abstract__\s*=\s*True|abstract\s*=\s*True|abstract_class/.test(text))) continue;
      this.tables.set(id, {name: t || n.name, system: hit ? hit.name : /@Document/.test(head) ? 'MongoDB' : SQL});
    }
    for (const [path, f] of this.files) { if (f.test || m.lang(path).family !== 'js') continue; for (const x of this.scan(path, '\\b(\\w+)\\s*=\\s*(?:\\w+\\.)?(model|define|pgTable|mysqlTable|sqliteTable)(?:<[^>\\n]*>)?\\(\\s*~')) { const mongo = x[2] === 'model'; if (!this.has(path, mongo ? /^mongoose/ : /^(sequelize|drizzle)/)) continue; const id = m.leafAt(path, this.lineOf(path, x.index)); if (id && !this.tables.has(id)) this.tables.set(id, {name: x[3], system: mongo ? 'MongoDB' : /^pg/.test(x[2]) ? 'PostgreSQL' : /^my/.test(x[2]) ? 'MySQL' : /^sqlite/.test(x[2]) ? 'SQLite' : SQL}); } }
  }
  tableAt(id) { for (let i = 0; id && i < 4; i++) { const t = this.tables.get(id); if (t) return t; const n = this.m.ids.get(id); id = n && !/file|folder|project/.test(n.kind) ? n.parent : null; } return null; }
  /* The table that a class works on, from what its own definition names. */
  tableOf(cls, d = 0) {
    if (!cls || d > 4) return null; if (this.tables.has(cls)) return this.tables.get(cls).name; if (!this.works) this.works = new Map(); if (this.works.has(cls)) return this.works.get(cls); this.works.set(cls, null);
    const parts = [cls, ...this.m.nodes.filter(n => n.parent === cls && !/function|method|class/.test(n.kind)).map(n => n.id)], names = new Set(); for (const p of parts) for (const e of this.from.get(p) || []) if (e.kind !== 'calls' || this.tables.has(e.to)) { const t = this.tables.get(e.to); if (t) names.add(t.name); }
    let r = names.size === 1 ? [...names][0] : null; if (!r) for (const b of this.m.bases.get(cls) || []) if ((r = this.tableOf(b, d + 1))) break; this.works.set(cls, r); return r;
  }
  attach() {
    const m = this.m;
    for (const t of this.found) {
      if (t.type !== 'database' || t.detail) continue; const n = m.ids.get(t.node), near = new Set();
      for (const e of this.from.get(t.node) || []) { const tb = this.tableAt(e.to); if (tb) { if (e.sites.some(s => s.line >= t.line && s.line <= t.end)) near.add(tb.name); } }
      if (near.size) { const l = [...near]; t.detail = l[0]; if (l.length < 5) t.more = l.slice(1); } else { const cls = n.kind === 'method' || n.kind === 'function' ? m.ownerOf(t.node) : null, own = cls && this.tableOf(cls); if (own) t.detail = own; }
    }
    /* Spring Data has one way of asking for all kinds of databases. What is kept says which one it is. */
    const kept = new Map(); for (const [id, t] of this.tables) { if (!kept.has(t.name)) kept.set(t.name, []); kept.get(t.name).push([m.ids.get(id).path, t.system]); }
    /* A data store that is only an interface does its work through the library: the interface itself is the place. */
    for (const [id, x] of m.info) { const n = m.ids.get(id); if (!/class|interface/.test(n.kind) || this.files.get(x.path).test) continue; const o = this.ofClass(id, 0), h = o && this.match(x.L.id, o); if (h && h.l.store) this.found.push({node: m.leafAt(x.path, n.range.endLine) || id, line: n.range.startLine, end: n.range.endLine, type: 'database', system: h.name, op: 'reads and writes', detail: this.tableOf(id)}); }
    for (const t of this.found) if (t.type === 'database' && t.system === SQL && t.detail && kept.has(t.detail)) { const l = kept.get(t.detail).filter(([p]) => !m.apart(p, m.ids.get(t.node).path)); if (l.length && l.every(([, s]) => s !== SQL)) t.system = l[0][1]; }
    for (const [id, t] of this.tables) { const n = m.ids.get(id); this.found.push({node: n.kind === 'block' ? id : m.leafAt(n.path, n.range.startLine) || id, line: n.range.startLine, end: n.range.startLine, type: 'database', system: t.system, op: 'defines', detail: t.name, table: true}); }
  }
  /* Which database a service works on: the kind and the address from its settings, or the driver it brings along. Of several services on the
     map, each has a database of its own, unless the settings give the same address. */
  stores() {
    const m = this.m, l = m.layout; if (!l) return; const by = new Map(), sql = /^(PostgreSQL|MySQL|MariaDB|SQL Server|Oracle|SQLite|H2|HSQLDB|Db2)$/;
    for (const f of this.found) {
      if (f.type !== 'database') continue; const s = m.serviceOf(m.ids.get(f.node).path); if (!s) continue; if (f.system === SQL) { const own = s.data.filter(d => sql.test(d.engine)), real = own.filter(d => !/^(H2|HSQLDB)$/.test(d.engine)), e = new Set((real.length ? real : own).map(d => d.engine)); if (e.size === 1) f.system = [...e][0]; else if (!e.size && s.stores.length === 1) f.system = s.stores[0]; else if (!e.size && !s.stores.length && s.data.length === 1) f.system = s.data[0].engine; }
      if (!l.many || /^(Salesforce data)$/.test(f.system)) continue; const at = s.data.find(d => d.engine === f.system), key = at && at.host ? `${f.system}@${/^(localhost|127\.0\.0\.1)$/.test(at.host) && !at.db ? s.dir : at.host}/${at.db || ''}` : `${f.system}@${s.dir}`; if (!by.has(key)) by.set(key, {who: new Map(), at}); by.get(key).who.set(s.dir, s); f.store = key;
    }
    for (const f of this.found) if (f.store) { const {who, at} = by.get(f.store); f.system += ' · ' + (who.size > 1 ? at.db || at.host : [...who.values()][0].name); }
  }
  gather() {
    const m = this.m; this.stores(); const db = new Set(this.found.filter(f => f.type === 'database').map(f => f.system)), real = [...db].filter(s => /^(PostgreSQL|MySQL|SQLite|SQL Server)$/.test(s)); if (db.has(SQL) && real.length === 1) for (const f of this.found) if (f.type === 'database' && f.system === SQL) f.system = real[0];
    const seen = new Map(), systems = new Map(), touches = [];
    for (const f of this.found.flatMap(f => f.more && f.more.length ? [f, ...f.more.map(d => ({...f, detail: d}))] : [f]).sort((a, b) => a.line - b.line)) {
      const entry = !!f.entry, name = entry ? CALLED[f.type] : f.system || 'Unknown', id = `system:${f.type}:${f.service !== undefined ? '@' + f.service : f.store || name}`; if (!m.ids.has(f.node)) continue;
      if (!systems.has(id)) systems.set(id, {id, type: f.type, side: entry ? 'in' : 'out', name, unknown: !!f.unknown, ...(f.service !== undefined ? {service: f.service} : {})});
      const key = [f.node, id, f.op, f.detail].join('\n'), old = seen.get(key); if (old) { if (!entry) { if (!old.lines.includes(f.line)) old.lines.push(f.line); } continue; }
      const t = {node: f.node, type: f.type, system: id, op: f.op || null, detail: f.detail || null, lines: [f.line], end: f.end}; if (f.at && f.at !== f.node) t.at = f.at; if (f.method) { t.method = f.method; t.route = f.route; } if (f.table) t.table = true; if (f.to && Array.isArray(f.to)) t.to = f.to; if (f.by) t.by = f.by; if (f.maybe) t.guess = true; if (f.says) t.says = f.says; if (f.k && f.k.own) t.own = true; seen.set(key, t); touches.push(t);
    }
    /* A line that is known to work on a table says more than the same line without one. */
    const clear = new Set(touches.filter(t => t.type === 'database' && t.detail).flatMap(t => t.lines.map(l => t.node + t.system + l))), told = new Set(touches.filter(t => t.type === 'database' && t.detail && !t.table).map(t => t.node + t.system));
    const kept = touches.filter(t => t.type !== 'database' || t.detail || !(t.lines.every(l => clear.has(t.node + t.system + l)) || told.has(t.node + t.system)));
    return {systems: [...systems.values()].filter(s => kept.some(t => t.system === s.id)), touches: kept};
  }
  /* What an entry point ends up using, up to four calls away. */
  reach(touches) {
    const m = this.m, by = new Map(), cls = new Map(), out = []; for (const t of touches) if (!ENTRY.has(t.type) && !t.table) { if (!by.has(t.node)) by.set(t.node, []); by.get(t.node).push(t); }
    for (const t of this.through) { const k = t.from + '\n' + t.to; if (!cls.has(k)) cls.set(k, []); cls.get(k).push(t); }
    /* FastAPI calls what stands in Depends(...) before it calls the function itself. */
    const given = (id, e) => e.kind === 'references' && /\.py(#|$)/.test(id) && e.sites.some(s => /\b(Depends|Security)\(\s*([\w.]+\.)?$/.test((L => (L[s.line - 2] || '') + ' ' + (L[s.line - 1] || '').slice(0, s.startCol))(m.lines.get(m.ids.get(id).path))));
    const walk = (start, inside) => {
      const seen = new Set([start]), said = new Set(), got = []; let front = [{id: start, via: [], cls: null}];
      for (let d = 0; d < 5 && front.length; d++) {
        const next = [];
        for (const at of front) {      /* the steps of a flow follow each other, which is no way further in */
          for (const e of this.from.get(at.id) || []) if (e.kind === 'next' && !seen.has(e.to + '\n')) { seen.add(e.to + '\n'); front.push({...at, id: e.to}); }
          for (const t of by.get(at.id) || []) { if (!d && !t.lines.some(inside)) continue; const detail = t.detail || (t.type === 'database' && this.tableOf(at.cls)) || null, key = t.system + '\n' + t.op + '\n' + detail; if (said.has(key) || said.size > 11) continue; said.add(key); got.push({system: t.system, op: t.op, detail, via: at.via, ...(at.guess ? {guess: true} : {})}); }
          if (d < 4) for (const e of this.from.get(at.id) || []) {
            if (!/^(calls|asks|sends)$/.test(e.kind) && !given(at.id, e) || (!d && !e.sites.some(s => inside(s.line)))) continue; const n = m.ids.get(e.to); if (!n || !/function|method/.test(n.kind)) continue;
            const l = cls.get(at.id + '\n' + e.to) || [{}]; for (const c of l) { const own = c.cls || (c.self ? at.cls : null), key = e.to + '\n' + (own || ''); if (seen.has(key)) continue; seen.add(key); if (seen.size < 400) next.push({id: e.to, via: [...at.via, e.to], cls: own, guess: at.guess || e.confidence === 'guessed'}); }
          }
        }
        front = next;
      }
      return got.filter(r => r.detail || r.op || !got.some(o => o !== r && o.system === r.system));
    };
    const per = new Map(); for (const t of touches) if (ENTRY.has(t.type)) { if (!per.has(t.node)) per.set(t.node, []); per.get(t.node).push(t.lines[0]); }
    touches.forEach((t, i) => { if (!ENTRY.has(t.type) && !(t.type === 'queue' && t.op === 'handles')) return; const same = per.get(t.node) || [], whole = /function|method/.test(m.ids.get(t.node).kind) && (same.length < 2 || (t.type === 'endpoint' && (t.at || t.own))), end = t.type === 'command' ? Math.min(...same.filter(l => l > t.lines[0]), 1e9) - 1 : t.end; for (const r of walk(t.node, l => whole || (l >= t.lines[0] && l <= end))) out.push({entry: i, ...r}); });
    for (const t of touches) { if (t.end === t.lines[0]) delete t.end; delete t.own; }
    return out;
  }

  /* -- roles -- */
  roles(touches) {
    const m = this.m, routes = new Set(touches.filter(t => t.type === 'endpoint').flatMap(t => [t.node, t.at].filter(Boolean))), under = new Map(), set = (n, role, sure) => { if (!n.role || (sure && !n.role.sure)) n.role = {role, sure}; };
    for (const n of m.nodes) { if (!under.has(n.parent)) under.set(n.parent, []); under.get(n.parent).push(n); }
    for (const n of m.nodes) {
      if (/file|folder|project/.test(n.kind) || !n.range) continue; const f = this.files.get(n.path); if (f.test) continue;
      const lines = m.lines.get(n.path);
      if (/class|interface/.test(n.kind)) {
        const x = m.info.get(n.id), head = lines.slice(n.range.startLine - 1, Math.min(n.range.endLine, (x && x.at ? row(x.at) : n.range.startLine) + 3)).join('\n').split(/\{\s*$/m)[0] + ' ';
        if (this.tables.has(n.id)) set(n, 'model', true); for (const r of ROLES) if (r.own && r.own.test(head) && !(r.role === 'ui' && /\.py$/.test(n.path))) set(n, r.role, true);
        if (x && x.L.id === 'python' && !n.role) { const b = this.baseNames(n.id); if (b.has('BaseSettings')) set(n, 'config', true); else if (b.has('BaseModel')) set(n, 'model', true); }
        if (!n.role) for (const r of ROLES) if (r.name && r.name.test(n.name) && r.role !== 'ui') { set(n, r.role, false); break; }
      } else if (/function|method/.test(n.kind)) {
        if (routes.has(n.id)) set(n, 'controller', true); else if (/^(javascript|tsx)$/.test(f.lang) && /^[A-Z]/.test(n.name) && /(return|=>|\?|&&)\s*\(?\s*<[\w>]/.test(lines.slice(n.range.startLine - 1, n.range.endLine).join('\n'))) set(n, 'ui', true); else if (n.language === 'kotlin' && /@Composable/.test(lines.slice(n.range.startLine - 1, n.range.startLine + 4).join('\n'))) set(n, 'ui', true);
      }
    }
    const files = m.nodes.filter(n => n.kind === 'file');
    for (const n of files) {
      const f = this.files.get(n.path), base = n.name.replace(/\.\w+$/, ''); if (f.test) { set(n, 'test', true); continue; } const T = ROLES.find(r => r.role === 'test'); if (T.code.test(m.files[n.path]) && f.lang !== 'rust' && /(^|[._-])(test|spec)/i.test(base)) { set(n, 'test', true); continue; }
      const count = new Map(), own = under.get(n.id) || []; for (const c of own) if (c.role) { const w = (c.role.sure ? 1000 : 1) * c.loc, k = c.role.role; count.set(k, (count.get(k) || 0) + w); }
      const top = [...count].sort((a, b) => b[1] - a[1])[0]; if (own.some(c => routes.has(c.id))) set(n, 'controller', true); else if (top) { const part = own.filter(c => c.role && c.role.role === top[0]).reduce((s, c) => s + c.loc, 0); if (part > n.loc * .25) set(n, top[0], own.some(c => c.role && c.role.role === top[0] && c.role.sure)); }
      if (!n.role && !/^(__init__|index|mod|lib|main)$/.test(base)) { const dir = n.path.split('/').slice(-2, -1)[0] || ''; const r = ROLES.find(r => r.role !== 'test' && ((r.file && r.file.test(base)) || (r.name && r.name.test(base)) || r.folder && r.folder.test(base))) || ROLES.find(r => r.folder && r.folder.test(dir) && !(r.role === 'ui' && !/js|javascript|typescript|tsx|kotlin|swift/.test(f.lang))); if (r) set(n, r.role, false); }
    }
    for (const n of m.nodes.filter(n => n.kind === 'folder').reverse()) {
      const all = files.filter(f => f.path.startsWith(n.path + '/') && f.loc > 0 && !/^(__init__|index|mod)\./.test(f.name)), count = new Map(); for (const f of all) if (f.role) count.set(f.role.role, (count.get(f.role.role) || 0) + 1);
      const top = [...count].sort((a, b) => b[1] - a[1])[0]; if (top && top[1] > all.length * .6) set(n, top[0], all.some(f => f.role && f.role.role === top[0] && f.role.sure)); else if (TEST.test(this.bare(n.path + '/'))) set(n, 'test', true);
    }
  }
  baseNames(id) { const out = new Set(), seen = new Set(), go = c => { if (seen.has(c)) return; seen.add(c); const x = this.m.info.get(c); if (x && x.at) for (const b of x.L.bases(x.at)) out.add(b.text.split(/[.\[]/).filter(s => /^\w+$/.test(s)).pop() || b.text); for (const b of this.m.bases.get(c) || []) go(b); }; go(id); return out; }
}
const NOTHING = {set: new Map(), env: {}}, fillable = (s, t) => s ? fill(s, t).replace(/^\{\}$/, '${}') : t;
/* The whole chain of calls that this one is a part of. */
function whole(n) { let o = n; for (let p = o.parent; p && p.startIndex === o.startIndex && p.endIndex - p.startIndex < 4000 && /member|call|invocation|attribute|selector|navigation|field_expression|field_access|access|await|postfix/.test(p.type); p = p.parent) o = p; const a = o.parent; return a && /^(await|await_expression|object_creation_expression)$/.test(a.type) ? a : o; }
/* A text handed to a file function can also be what is written, or what to say when it fails. */
const isPath = s => !/^\s|\s$|[;]|::|\\[(n]|\{\s/.test(s) && (!/\s/.test(s) || /[\/\\]|\.\w{1,5}$/.test(s));
function lOf(p) { const w = p.filter(x => !/^(_|find\w*|create\w*|update\w*|upsert|delete\w*|count|aggregate|groupBy|Database|Include|PrismaClient|\$extends|query|DbSet|DbContext)$/.test(x)); return w.length ? w[w.length - 1] : null; }
function join(a, b) { a = a || ''; b = b || ''; if (!a || a === '/') return b || a; if (!b || b === '/') return a; return a.replace(/\/$/, '') + '/' + b.replace(/^\//, ''); }

module.exports = {Types, sql};
