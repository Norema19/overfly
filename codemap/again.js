'use strict';
/*
 * After a small edit, which files must have their links followed again?
 *
 * Following a link takes names one at a time. Each is written either in the file itself or in the declaration that the last one led to.
 * So for every name that a file declares it is written down what others get when they use it: which part it is, what type it has or
 * gives back, which library it comes from. When that has changed, the name is touched. A declaration that mentions a touched name is
 * worked out again, and is touched too when it now comes to something else. A file keeps its links when it does not use any touched
 * name from the place where it changed. For that, every file has a list of the files and types it looked into.
 * Whenever this cannot be told, more is followed than needed, never less.
 */
const {createHash} = require('crypto'), {kids} = require('./languages.js'), {MANY, params, spelled} = require('./overloads.js');
const NONE = Object.create(null), hash = s => createHash('sha1').update(s).digest('base64').slice(0, 14);
const words = s => s.match(/[\w$\u0080-\uffff]+/g) || [];
const ALL = '*', whole = path => '\0' + path;                         /* what all names of a file depend on; a file taken as one value */
const HEADS = /^(index|main|lib|mod|init|__init__|package-info)$/;     /* files that go by the name of their folder */
const stem = path => path.split('/').pop().replace(/\..*$/, '');
const short = v => typeof v === 'string' || typeof v === 'boolean' ? v : Array.isArray(v) ? v.join(' ') : '';

/* Parts named after a line, such as a.js#L12, get another name when a line is added above. Their own text tells them apart. */
function marksOf(m, path, nodes) {
  const lines = m.lines.get(path), seen = new Map(), out = new Map();
  for (const n of nodes) if (/#L\d+(~\d+)?$/.test(n.id)) { const base = hash([n.kind, n.part || '', n.nativeKind || '', n.name, /#L\d+(~\d+)?$/.test(n.parent) ? '' : n.parent, lines.slice(n.range.startLine - 1, n.range.endLine).join(' ').replace(/\s+/g, ' ').trim()].join('\0')), i = seen.get(base) || 0; seen.set(base, i + 1); out.set(n.id, base + i); }
  return out;
}
/* What a function hands back, and the names inside it that this depends on, down to where each one is declared. */
function returns(L, b) {
  const out = []; if (L.family === 'js' && b.type !== 'statement_block') return [b];
  (function go(n) { for (const c of kids(n)) { if (/^(return_statement|return_expression|return|yield)$/.test(c.type)) out.push(c); else if (!/^(class|class_declaration|class_definition)$/.test(c.type)) go(c); } })(b);
  if (/^(ruby|rust|kotlin)$/.test(L.id)) { const last = kids(b).pop(); if (last && (L.id === 'ruby' || !/_statement$|_item$|^let_declaration$/.test(last.type))) out.push(last); } return out;
}
function reach(L, fn, from) {
  if (!from.length) return ''; const env = new Map(), put = (name, s) => { let l = env.get(name); if (!l) env.set(name, l = []); l.push(s); };
  (function go(n) { for (const d of L.decls(n)) if (d.name) put(d.name.text, (d.type ? d.type.text : '') + ' = ' + (d.value ? d.value.text : '')); for (const c of kids(n)) { if (/^(function_declaration|function_definition)$/.test(c.type)) { const f = c.childForFieldName('name'); if (f) put(f.text, 'function'); } go(c); } })(fn);
  const out = from.map(n => n.text), seen = new Set(); for (let i = 0; i < out.length; i++) for (const w of new Set(words(out[i]))) if (!seen.has(w) && env.has(w)) { seen.add(w); out.push(...env.get(w).map(s => w + ' ' + s)); } return out.join('\n');
}
/* What could not be worked out, so that it counts as changed. */
const OPEN = '\x02';
/* An object whose entries are read by name from elsewhere: the object itself, as languages.js looks through to it. */
const objectOf = v => { while (v && /^(as_expression|satisfies_expression|parenthesized_expression)$/.test(v.type)) v = kids(v)[0]; return v && v.type === 'object' ? v : null; };
/* What each name of a file stands for, as others can see it: name -> [what it is, the names it mentions, what it comes to, where it is found, how many functions have it, how those are called]. */
function factsOf(m, path, own, only) {
  const {L} = m.trees.get(path), text = m.trees.get(path).tree.text, marks = marksOf(m, path, own.nodes), said = new Map(), k = m.linker(path), T = m.types, none = () => ({env: new Map()});
  const of = name => { let o = said.get(name); if (!o) said.set(name, o = {is: [], tells: [], comes: [], at: new Set([path]), n: 0, head: []}); return o; };
  const at = id => id ? marks.get(id) || id : '-', t = n => n ? n.text : '', is = (name, ...what) => of(name).is.push(what.join('\0')), tells = (name, ...what) => { if (!only) of(name).tells.push(...what); }, kind = id => id && m.ids.get(id).kind;
  const entries = v => { const o = m.linker(v.path); return kids(objectOf(v.value)).map(c => { const x = c.type === 'pair' && c.childForFieldName('value'), id = c.type === 'shorthand_property_identifier' ? c : x && x.type === 'identifier' ? x : null, e = id && o.name(id.text, none()); return id ? id.text + '=' + (!e ? '-' : e.v && objectOf(e.v.value) ? OPEN : e.k + ' ' + (e.n || e.c || e.path || '')) : ''; }).join(','); };
  const say = e => !e ? '-' : [e.k, e.n || e.c || e.path || '', e.g ? 1 : 0].join(' ') + (e.v && e.v.path && objectOf(e.v.value) ? '{' + entries(e.v) + '}' : ''), gives = e => say(e) + '>' + say(k.settle(e, none()));
  /* Under another name, an item brings along all that others can see of it. */
  const brings = e => {
    const n = e && e.k === 'def' && m.ids.get(e.n), x = n && m.info.get(e.n); if (!n) return e && e.k === 'mod' ? e.path + ' ' + say(m.mainOf(e.path)) : '';
    if (/function|method/.test(n.kind)) return [say(k.returned(e.n)), lib(() => T.given(e.n, 0)), m.ownerOf(e.n), x ? [!!x.def.property, !!x.def.fixed, !!x.def.ofClass, x.def.native || ''].join() : '', m.members.has(e.n)].join(' ');
    return n.kind + (n.kind === 'block' ? hash(m.lines.get(n.path).slice(n.range.startLine - 1, n.range.endLine).join(' ').replace(/\s+/g, ' ')) : '');
  };
  /* Java is traced in two ways, see leaves(). */
  const lib = f => { let r = ''; for (const plain of L.id === 'java' ? [false, true] : [false]) { const was = T.plain; T.plain = plain; try { r += (f() || '-') + ' '; } catch { r += OPEN; } T.plain = was; } return r; };
  /* With only, just those names are worked out in full. */
  const comes = (name, f) => { if (only && !only.has(name)) return; let r; try { r = f(); } catch { r = OPEN; } of(name).comes.push(r); };
  const classes = Object.create(null), looks = id => { try { return [kind(id), (m.bases.get(id) || []).join(' '), m.open.has(id), lib(() => T.ofClass(id, 0))].join('\0'); } catch { return OPEN; } };
  for (const [name, id] of m.symbols.get(path)) { is(name, 'item', at(id), kind(id)); const e = {k: 'def', n: id, v: m.vars.get(path).get(name)}; if (id) comes(name, () => gives(e) + lib(() => T.ofItem(id, name, 0)) + lib(() => T.ofFile(path, name, 0))); }
  for (const [name, v] of m.vars.get(path)) { tells(name, t(v.type), t(v.value)); if (objectOf(v.value)) is(name, 'object', t(v.value)); }
  for (const [id, x] of m.infoIn.get(path)) {
    const d = x.def, n = m.ids.get(id), b = d.body, fn = /function|method/.test(n.kind), head = text.slice(x.at.startIndex, b && b.startIndex > x.at.startIndex ? b.startIndex : x.at.endIndex), name = d.name ? d.name.text : n.name;
    is(name, 'definition', at(id), n.kind, at(n.parent), d.native || '', !!d.property, !!d.fixed, !!d.ofClass, d.selfName || '', t(d.owner), t(d.extends), m.members.has(id)); if (n.parent !== path) of(name).at.add(n.parent);
    /* Which one of several with this name a call means, depends on what each takes, and on what the values given come from. */
    if (fn && MANY.test(L.id)) is(name, 'takes', spelled(x), (params(x) || []).map(p => (p.optional ? 1 : 0) + (p.many ? 2 : 0)).join(), t(d.returns));
    if (fn && L.id === 'rust' && /\bFn(Mut|Once)?\b/.test(head)) { is(name, 'takes', head); comes(name, () => k.takesIn(id).map(p => (p.inputs || []).map(say).join()).join(';')); }
    /* Without a written type, what a function gives back is read from its body. */
    tells(name, head, t(d.owner), t(d.extends), ...(d.bases || []).map(t), ...(fn ? [] : L.bases(x.at).map(t)), !only && fn && b && !d.returns ? reach(L, b.parent || b, returns(L, b)) : '');
    if (fn) { of(name).n++; if (!only) of(name).head.push(head); comes(name, () => [say(k.returned(id)), lib(() => T.given(id, 0)), m.ownerOf(id)].join(' ')); }
    else { if (/class|interface|enum|module/.test(n.kind) && (!only || only.has(name))) classes[id] = looks(id); if (L.id === 'ruby') tells(name, ...(x.at.text.match(/^\s*(include|extend)\s+[A-Z]\w*/gm) || [])); }
  }
  for (const [name, id] of own.names) is(name, 'declared', at(id), kind(id));      /* each time, where the same name is declared more than once */
  for (const [cls, name, id] of own.members) { is(name, 'member', at(cls), at(id)); of(name).at.add(cls); }
  for (const [cls, name, f] of own.fields) {
    let p = f.env; while (p && !(L.defs(p) && /function|method/.test(p.type))) p = p.parent; const id = f.part || m.leafAt(f.path, f.line); is(name, 'field', at(cls), at(id), MANY.test(L.id) ? t(f.type) : ''); of(name).at.add(cls); if (L.family === 'js' && f.value && f.value.type === 'member_expression') of(name).comes.push(t(f.value));
    tells(name, t(f.type), t(f.value), p && !only ? reach(L, p, [f.type, f.value].filter(Boolean)) : ''); comes(name, () => gives({k: 'field', f, n: id}) + lib(() => T.ofField(f, 0)));
  }
  for (const [on, o] of m.objects.get(path)) for (const [name, id] of o) { is(name, 'property', on, at(id)); is(on, 'has', name, at(id)); }
  for (const im of m.imports.get(path) || []) {
    const s = Object.keys(im).filter(k => k !== 'node').map(k => k + ' ' + short(im[k])).join('\0'); if (im.star) { is(ALL, 'import', s); if (im.qual === undefined) is(whole(path), 'passes on', s); continue; }
    const name = im.as || (im.from !== undefined && im.dotted && words(im.from)[0]); if (!name) continue; tells(name, s); if (im.local) is(name, s); else comes(name, () => gives(k.bindings().get(name)) + brings(k.bindings().get(name)) + lib(() => T.ofName(name, k, none(), 0)) + (im.again ? 1 : 0));
  }
  /* Libraries are traced through some names that are no item of their own. */
  T.ofTop(path, '', 0); for (const [name, v] of T.tops.get(path)) { tells(name, t(v.type), t(v.value)); if (!m.symbols.get(path).has(name)) comes(name, () => lib(() => T.ofFile(path, name, 0))); }
  if (L.package) is(ALL, 'package', L.package(m.trees.get(path).tree.rootNode));
  const open = name => { tells(name, t((m.vars.get(path).get(name) || {}).value)); comes(name, () => gives(m.exported(path, name)) + brings(m.exported(path, name)) + lib(() => T.ofFile(path, name, 0))); }, all = whole(path), main = m.defaults.get(path), c = m.commonjs.get(path);
  if (main) { is(all, 'default', main); tells(all, main); comes(all, () => gives(m.exported(path, 'default')) + brings(m.exported(path, 'default'))); } for (const [name, to] of m.aliases.get(path) || []) { is(name, 'alias', short(to)); tells(name, short(to)); open(name); }
  if (c) { if (c.main) { if (L.required(c.main) !== null) is(ALL, 'passes on', t(c.main)); is(all, 'main', at(m.leafAt(path, c.main.startPosition.row + 1))); if (objectOf(c.main)) is(all, t(c.main)); tells(all, t(c.main)); comes(all, () => gives(m.mainOf(path)) + brings(m.mainOf(path))); } if (c.object) { is(all, 'object', c.object); tells(all, c.object); } for (const [name, n] of c.names) { is(name, 'given', at(m.leafAt(path, n.startPosition.row + 1))); tells(name, t(n)); open(name); } }
  if (main || c) comes(all, () => lib(() => T.ofDefault(path, 0)));
  const tidy = l => l.join('\n').replace(/\s+/g, ' '), facts = Object.create(null);
  for (const [name, o] of said) { const comes = o.comes.join('\n'); facts[name] = [hash(tidy(o.is)), [...new Set(words(tidy(o.tells)))].filter(w => w !== name && !/^\d/.test(w)).join(' '), comes.includes(OPEN) ? OPEN : comes, [...o.at], o.n, o.n ? hash(tidy(o.head)) : '']; }
  return {facts, marks: [...marks], classes};
}
/* Items, members and fields, by the file they are written in. */
function byFile(m, paths) {
  const out = new Map(); for (const p of paths) out.set(p, {nodes: [], members: [], fields: [], names: []});
  for (const n of m.nodes) { const o = n.path && n.kind !== 'folder' && out.get(n.path); if (o) o.nodes.push(n); }
  for (const [cls, l] of m.members) for (const [name, id] of l) { const n = id && m.ids.get(id), o = n && out.get(n.path); if (o) o.members.push([cls, name, id]); }
  for (const [cls, l] of m.fields) for (const [name, f] of l) { const o = out.get(f.path); if (o) o.fields.push([cls, name, f]); }
  for (const [key, l] of m.globals) { const name = key.slice(key.indexOf(':') + 1); for (const id of l) { const o = out.get(m.ids.get(id).path); if (o) o.names.push([name, id]); } }
  return out;
}

const follow = (s, moved) => s.replace(/[^\s>{}=,]*#L\d+(~\d+)?/g, id => moved.get(id) || id);
/* What was known of a file that is itself the same, with what an edit elsewhere has made of it. */
function renew(known, news, moved) {
  if (!news && !moved.size) return known; const facts = Object.create(null), classes = Object.create(null);
  for (const name in known.facts) { const n = news && news.facts.get(name), f = known.facts[name]; facts[name] = n ? [n[0], f[1], n[2], n[3], f[4], f[5]] : moved.size && f[2].includes('#L') ? [f[0], f[1], follow(f[2], moved), f[3], f[4], f[5]] : f; }
  for (const c in known.classes) classes[c] = news && news.classes.has(c) ? news.classes.get(c) : follow(known.classes[c], moved); return {...known, facts, classes};
}

/* old: {path: {hash, group, facts, marks, classes, record, test}}. Says which files to follow again, and the new names of parts that moved. */
function plan(m, old, hashes) {
  const all = {again: null, moved: new Map(), facts: new Map(), news: new Map(), stale: true, why: ''}, paths = [...m.trees.keys()], group = p => m.group(m.lang(p)), changed = paths.filter(p => !old[p] || old[p].hash !== hashes[p]), gone = Object.keys(old).filter(p => !m.trees.has(p)), edited = new Set(changed), own = byFile(m, paths);
  /* touched: names, each with the places where they changed. looser: a type now builds on something else, and then every mention counts. */
  const touched = new Map(), next = [], near = new Set(), doors = new Map(), types = new Set(), told = new Set(), calls = new Map(), worked = new Map(); let every = false, looser = false;
  const touch = (g, name, at) => { if (name === ALL) return; const key = g + name, l = touched.get(key); if (l) return void at.forEach(p => l.add(p)); touched.set(key, new Set(at)); next.push(key); }, now = p => { let f = worked.get(p); if (!f) worked.set(p, f = factsOf(m, p, own.get(p))); return f; };
  const here = s => follow(s, all.moved), settings = JSON.stringify(m.docs[':configs'] || {});
  const built = (id, a, b) => { if (a !== undefined && (b === undefined || b.includes(OPEN) || here(a) !== b)) { types.add(id); if (b !== undefined) looser = true; } };
  /* Where an import leads, or what a file passes on from others, has changed. The file is found by its name in an import, or by its place alone. */
  const door = (p, g) => { const s = stem(p), dir = p.split('/').slice(-2, -1)[0]; const byPath = /^(js|python|rust):$/.test(g); if (HEADS.test(s) || (!dir && !byPath) || settings.includes(s)) every = true; if (!doors.has(g)) doors.set(g, new Set()); doors.get(g).add(s); touch(g, whole(p), [p]); touch(g, '\0' + s, []); if (!byPath) { doors.get(g).add(dir); touch(g, '\0' + dir, []); } if (g === 'rust:') near.add(p.replace(/\.rs$/, '/')); };
  for (const p of changed) if (old[p]) { const to = new Map(marksOf(m, p, own.get(p).nodes)), by = new Map([...to].map(([id, k]) => [k, id])); for (const [id, k] of old[p].marks) if (by.has(k) && by.get(k) !== id) all.moved.set(id, by.get(k)); }
  for (const p of [...changed, ...gone]) {
    const was = old[p], is = m.trees.has(p) ? now(p) : null, g = is ? group(p) : was.group; if (is) all.facts.set(p, is); const a = was ? was.facts : NONE, b = is ? is.facts : NONE, not = (x, y) => (x || [])[0] !== (y || [])[0], open = not(a[ALL], b[ALL]);
    for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const x = a[name], y = b[name], places = [...new Set([...(x ? x[3] : []), ...(y ? y[3] : [])])]; if (open || not(x, y) || y[2] === OPEN && x[1] !== y[1] || here(x[2]) !== y[2]) touch(g, name, places);
      if ((x && x[4]) || (y && y[4])) { if (!x || !y || x[5] !== y[5] || not(x, y)) told.add(g + name); calls.set(g + name, (calls.get(g + name) || 0) + (y ? y[4] : 0) - (x ? x[4] : 0)); }
    }
    for (const id of new Set([...Object.keys(was ? was.classes : {}), ...Object.keys(is ? is.classes : {})])) built(id, was && was.classes[id], is ? is.classes[id] : undefined); if (!was || !is || open) door(p, g);
  }
  if (every) return {...all, why: 'a file that speaks for its folder'};
  const by = new Map(), tie = (from, p, name) => { let l = by.get(from); if (!l) by.set(from, l = []); l.push(p, name); };
  for (const p of paths) {
    const g = group(p), f = (all.facts.get(p) || old[p]).facts; for (const name in f) if (name !== ALL) for (const w of f[name][1].split(' ')) tie(g + w, p, name);
    for (const im of m.imports.get(p) || []) if (im.as || im.dotted) for (const w of words([im.from, im.qual, im.folder, im.name, short(im.rust)].filter(Boolean).join(' '))) tie(g + '\0' + w, p, im.as || words(im.from)[0]);
    if (g !== 'js:') continue;                                       /* a file as a whole is taken in under any name */
    const lead = (spec, name) => { const to = m.module(p, spec); if (to) tie(g + whole(to), p, name); };
    for (const im of m.imports.get(p) || []) if (im.from !== undefined && im.as && (im.whole || im.name === 'default')) lead(im.from, im.as);
    const c = m.commonjs.get(p), need = m.lang(p).required; if (c) for (const [name, n] of [[whole(p), c.main], ...c.names]) { const spec = n && need(n); if (spec) lead(spec, name); }
  }
  const asked = new Set(); let front = []; for (let strict = !looser; ;) {
    while (next.length) {
      const ask = new Map();
      for (const key of next.splice(0)) {
        front.push(key); const l = by.get(key) || [];
        for (let i = 0; i < l.length; i += 2) {
          const p = l[i], name = l[i + 1], id = p + '\n' + name; if (asked.has(id)) continue; asked.add(id);
          if (!strict) { const f = (all.facts.get(p) || old[p]).facts[name]; if (f) touch(group(p), name, f[3]); }
          else if (edited.has(p)) { const f = now(p).facts[name]; if (f[2] === OPEN) touch(group(p), name, f[3]); }
          else { if (!ask.has(p)) ask.set(p, new Set()); ask.get(p).add(name); }
        }
      }
      for (const [p, only] of ask) {
        const f = factsOf(m, p, own.get(p), only), g = group(p); let news = all.news.get(p); if (!news) all.news.set(p, news = {facts: new Map(), classes: new Map()}); for (const name of only) if (f.facts[name]) news.facts.set(name, f.facts[name]); for (const c in f.classes) news.classes.set(c, f.classes[c]);
        for (const name of only) { const a = old[p].facts[name], b = f.facts[name]; if (!a || !b || a[0] !== b[0] || b[2] === OPEN || here(a[2]) !== b[2]) touch(g, name, [...new Set([...(a ? a[3] : []), ...(b ? b[3] : [])])]); }
        for (const c in f.classes) if (old[p].classes[c] !== undefined) built(c, old[p].classes[c], f.classes[c]);
      }
    }
    if (!looser || !strict) break; strict = false; asked.clear(); next.push(...front); front = [];
  }
  if ([...touched.keys()].some(k => k.endsWith(':'))) return {...all, why: 'broken code, with a name missing'};
  /* Which files use a touched name from a place where it changed? In languages where a name needs no import, any place will do. */
  const names = new Map(), of = g => { let l = names.get(g); if (!l) names.set(g, l = {plain: new Map(), other: []}); return l; }, add = (g, name, at) => { if (!name || name[0] === '\0') return; const l = of(g); if (!/^\w+$/.test(name)) return void l.other.push([name, at]); const old = l.plain.get(name); l.plain.set(name, old === null || at === null ? null : new Set([...(old || []), ...at])); };
  for (const [key, at] of touched) { const i = key.indexOf(':') + 1, g = key.slice(0, i); add(g, key.slice(i), /^(js|python|rust):$/.test(g) ? at : null); }
  /* A name that one function has is guessed to be that one, wherever it is used. */
  for (const key of told) { const i = key.indexOf(':') + 1, name = key.slice(i), n = (m.methods.get(key) || []).length, was = n - calls.get(key); if ((n === 1 || was === 1) && m.guessable(name)) add(key.slice(0, i), name, null); }
  for (const [g, l] of doors) if (!/^(js|python):$/.test(g)) for (const s of l) if (s) add(g, s, null);
  const uses = (p, n, seen) => { if (!n) return false; const text = m.files[p], ok = at => at === null || at === undefined || at.has(p) || [...at].some(x => seen.has(x)); if (n.other.some(([s, at]) => ok(at) && text.includes(s))) return true; const left = new Set(); for (const [s, at] of n.plain) if (ok(at)) left.add(s); if (!left.size) return false; if (left.size < 12) return [...left].some(s => text.includes(s) && new RegExp('(?<!\\w)' + s + '(?!\\w)').test(text)); const re = /\w+/g; for (let x; (x = re.exec(text));) if (left.has(x[0])) return true; return false; };
  const leads = (p, l) => !!l && [...l].some(s => (m.imports.get(p) || []).some(im => words((im.from || '') + ' ' + (im.name || '')).includes(s)) || new RegExp('[\'"`/.]' + s.replace(/[^\w]/g, '\\$&') + '[\'"`.]').test(m.files[p]));
  all.again = new Set(); all.stale = looser;
  for (const p of paths) {
    const r = old[p] && old[p].record; if (edited.has(p) || !r || old[p].test !== m.types.files.get(p).test || [...near].some(d => p.startsWith(d))) { all.again.add(p); continue; }
    const g = group(p), seen = new Set(r.seen.map(i => r.ids[i])); for (const x of m.seen.get(p) || []) seen.add(x); if ([...types].some(c => seen.has(c)) || (/^(js|python):$/.test(g) && leads(p, doors.get(g))) || uses(p, names.get(g), seen)) all.again.add(p);
  }
  return all;
}

/* -- what following the links of one file came to, to be said again later -- */
function record(m, path, run) {
  const seen = m.look(path), log = m.log = {links: [], outside: [], found: [], through: []}, before = {...m.calls}; try { run(); } finally { m.log = m.looking = null; }
  const ids = [], no = new Map(), id = x => { if (x === null || x === undefined) return -1; let i = no.get(x); if (i === undefined) { no.set(x, i = ids.length); ids.push(x); } return i; };
  return {links: log.links.flatMap(l => [id(l[0]), id(l[1]), id(l[2]), l[3], l[4], l[5], l[6] ? 1 : 0]), outside: log.outside.map(o => [o[0], o[1], o[2], o[3], id(o[4][0]), ...o[4].slice(1)]),
    found: log.found, through: log.through.flatMap(t => [id(t.from), id(t.to), id(t.cls), t.self ? 1 : 0]), calls: Object.keys(before).map(k => m.calls[k] - before[k]), seen: [...seen].map(id), ids};
}
/* False when a part it speaks of is not there any more. */
function replay(m, path, r, moved) {
  const ids = r.ids.map(x => moved.get(x) || x), l = r.links, t = r.through; for (let i = 0; i < l.length; i += 7) if (!m.ids.has(ids[l[i]]) || !m.ids.has(ids[l[i + 1]])) return false; for (let i = 0; i < t.length; i += 4) if (!m.ids.has(ids[t[i + 1]]) || (t[i + 2] >= 0 && !m.ids.has(ids[t[i + 2]]))) return false;
  for (let i = 0; i < l.length; i += 7) m.place(ids[l[i]], ids[l[i + 1]], ids[l[i + 2]], l[i + 3], l[i + 4], l[i + 5], !!l[i + 6]);
  for (const [family, name, language, given, id, ...at] of r.outside) m.leave(family, name, language, given, [ids[id], ...at]);
  for (const f of r.found) m.types.found.push({...f}); for (let i = 0; i < t.length; i += 4) m.types.through.push({from: ids[t[i]], to: ids[t[i + 1]], cls: t[i + 2] < 0 ? null : ids[t[i + 2]], self: !!t[i + 3]});
  Object.keys(m.calls).forEach((k, i) => { m.calls[k] += r.calls[i]; }); return true;
}
module.exports = {renew, plan, record, replay, factsOf, byFile, hash};
