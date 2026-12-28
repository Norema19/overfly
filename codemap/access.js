'use strict';
/*
 * Who may use a part, as the code says it, and which function carries out what an interface or a base type promises.
 *
 * On a node:
 *   access    {to, word, habit}    to: who can reach it, from few to many: class, family, file, package, module, all.
 *                                  word: how the code says so. habit: only a custom, such as _name; the language does not hold anyone back.
 *   sharing   {word, mode, why}    Apex only: whether its queries leave out records that the user may not see
 *   promise   true                 a method that is only named here; other types write it out
 *   unfinished true                a class that other types must complete before it can be used
 *   keeps     [id]                 the promises that this method carries out
 *   replaces  [id]                 the methods of a base type that it takes the place of
 *   takes     text                 what it takes, where its type has several methods of this name
 *   fits      [id]                 Go: the interfaces whose methods this type has, which nothing in the code says
 */
const {kids, field} = require('./languages.js'), {MANY, twinOf, onlyFor, params, plain} = require('./overloads.js');
const TYPE = /class|interface|enum|module|type/, FN = /function|method/;
const bare = s => s.replace(/\/\*[^]*?\*\/|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, ' ').replace(/(\/\/|(^|\n)\s*#(?!\[))[^\n]*/g, ' ');
const esc = s => s.replace(/[^\w]/g, '\\$&');

function access(m) {
  const ids = m.ids, kidsOf = new Map(); for (const n of m.nodes) { if (!kidsOf.has(n.parent)) kidsOf.set(n.parent, []); kidsOf.get(n.parent).push(n); }
  const kindOf = n => n.part || n.kind, under = id => kidsOf.get(id) || [], known = id => m.info.get(id) || m.parts.get(id);
  /* The words that stand before the name. */
  const heads = new Map(), before = n => {
    if (heads.has(n.id)) return heads.get(n.id); const x = known(n.id); let s = ''; if (x) {
      const text = m.files[x.path]; let from = x.outer ? x.outer.startIndex : x.at.startIndex, id = x.def && x.def.name;
      if (x.L.id === 'csharp') from -= text.slice(0, from).match(/((public|internal|private|protected|sealed|abstract|partial|static|file)\s+)*$/)[0].length;
      if (id && id.startIndex >= from) s = bare(text.slice(from, id.startIndex)); else { s = bare(text.slice(from, Math.min(x.at.endIndex, from + 900))); const i = s.search(new RegExp('(^|[^\\w$])' + esc(n.name.split(', ')[0]) + '(?![\\w$])')); s = i < 0 ? s.split(/[={(]/)[0] : s.slice(0, i + 1); }
    }
    heads.set(n.id, s); return s;
  };
  const has = (n, w) => new RegExp('(^|[^\\w@.])' + w + '(?![\\w])').test(before(n)), says = (n, map) => { for (const [w, to] of map) if (has(n, w)) return {to, word: w}; return null; };
  const holder = n => { const x = m.info.get(n.id), p = ids.get(n.parent); if (x && x.cls && x.cls !== n.id && ids.has(x.cls) && FN.test(kindOf(n))) return ids.get(x.cls); if (!p || !TYPE.test(kindOf(p))) return null; const h = m.info.get(p.id); return h && h.def.extends && h.cls && ids.get(h.cls) || p; };

  /* -- what the code says, for each language */
  const offered = new Map();      /* JavaScript: the names that a file gives out, or null for a plain script */
  const gives = path => {
    if (offered.has(path)) return offered.get(path); const root = m.trees.get(path).tree.rootNode, out = new Set(), cjs = m.commonjs.get(path); let any = false;
    const name = v => { if (v && /^(identifier|shorthand_property_identifier)$/.test(v.type)) out.add(v.text); };
    for (const n of kids(root)) if (n.type === 'export_statement') { any = true; name(field(n, 'value')); const d = field(n, 'declaration'); if (d) for (const c of /^(lexical|variable)_declaration$/.test(d.type) ? kids(d) : [d]) name(field(c, 'name')), field(c, 'name') && out.add(field(c, 'name').text); const c = kids(n).find(c => c.type === 'export_clause'); if (c && !field(n, 'source')) for (const s of kids(c)) if (field(s, 'name')) out.add(field(s, 'name').text); } else if (n.type === 'import_statement') any = true;
    if (cjs) { any = true; name(cjs.main); if (cjs.main) for (const c of kids(cjs.main)) name(c); if (cjs.object) out.add(cjs.object); for (const [k, v] of cjs.names) { name(v); out.add('.' + k); } }
    const r = any || /(^|[^\w.])(module\.)?exports\b/.test(m.files[path]) ? out : null; offered.set(path, r); return r;
  };
  /* C++ and Ruby: a word on a line of its own holds for all that follows it. */
  const sections = new Map(), sectionOf = (t, line) => {
    if (!sections.has(t.id)) {
      const x = m.info.get(t.id), b = x && (x.def.body || field(x.at, 'body')), out = {lines: [], names: new Map()}; if (b) for (const c of kids(b)) {
        const at = c.startPosition.row + 1; if (c.type === 'access_specifier') { out.lines.push([at, c.text.match(/\w+/)[0]]); continue; }
        const w = x.L.id === 'ruby' && c.text.slice(0, 300).match(/^(private|protected|public|private_class_method)\b\s*(\(?\s*:[^]*)?$/); if (!w) continue;
        if (!w[2]) out.lines.push([at, w[1]]); else for (const s of w[2].match(/:\w+[?!=]?/g) || []) out.names.set(s.slice(1), w[1].split('_')[0]);
      }
      sections.set(t.id, out);
    }
    let r = null; for (const [at, w] of sections.get(t.id).lines) if (at <= line) r = w; return r;
  };
  const lineOf = n => { const x = known(n.id); return x ? x.at.startPosition.row + 1 : n.range.startLine; };
  const WORDS = {private: 'class', protected: 'family', public: 'all'}, cache = new Map();
  function declared(n) { if (cache.has(n.id)) return cache.get(n.id); cache.set(n.id, null); const r = read(n); cache.set(n.id, r); return r; }
  function read(n) {
    const t = m.trees.get(n.path); if (!t || !n.range || n.nativeKind === 'enum value') return null; const L = t.L, own = holder(n), inside = own && kindOf(own) !== 'module' ? own : null, x = m.info.get(n.id), name = n.name.split(', ')[0], up = () => { const a = declared(inside); return a ? {to: a.to} : null; }, promised = inside && kindOf(inside) === 'interface';
    switch (L.family === 'js' ? 'js' : L.id) {
      case 'java': return promised ? says(n, [['private', 'class']]) || {to: 'all'} : says(n, [['private', 'class'], ['protected', 'family'], ['public', 'all']]) || (inside && kindOf(inside) === 'enum' && name === inside.name ? {to: 'class'} : {to: 'package'});
      case 'kotlin': return says(n, [['private', inside ? 'class' : 'file'], ['protected', 'family'], ['internal', 'module']]) || (promised ? up() : {to: 'all', word: has(n, 'public') ? 'public' : undefined});
      case 'csharp': {
        if (has(n, 'protected') && has(n, 'internal')) return {to: 'module', word: 'protected internal'}; if (has(n, 'private') && has(n, 'protected')) return {to: 'family', word: 'private protected'};
        return says(n, [['private', 'class'], ['protected', 'family'], ['internal', 'module'], ['public', 'all'], ['file', 'file']]) || (promised ? up() : inside ? {to: 'class'} : {to: 'module'});
      }
      case 'swift': return says(n, [['private', inside ? 'class' : 'file'], ['fileprivate', 'file'], ['internal', 'module'], ['package', 'package'], ['public', 'all'], ['open', 'all']]) || (promised ? up() : ((p => p && p.nativeKind === 'extension' && says(p, [['private', 'file'], ['fileprivate', 'file'], ['public', 'all']]))(ids.get(n.parent)) || {to: 'module'}));
      case 'php': return inside ? says(n, [['private', 'class'], ['protected', 'family'], ['public', 'all']]) || {to: 'all'} : {to: 'all'};
      case 'apex': {
        if (n.nativeKind === 'trigger') return null; const r = says(n, [['global', 'all'], ['webservice', 'all'], ['public', 'module'], ['protected', 'family'], ['private', 'class']]) || (promised ? up() : {to: 'class'});
        /* before() leaves annotations in place, so this one can be seen there. */
        return r && /@TestVisible\b/i.test(before(n)) ? {...r, word: (r.word || 'private') + ', @TestVisible'} : r;
      }
      case 'go': { const w = name.match(/^[A-Za-z_]/); return !w || /^(_|main|init)$/.test(name) && !inside ? null : /[A-Z]/.test(w[0]) ? {to: 'all', word: 'capital letter'} : {to: 'package', word: 'small letter'}; }
      case 'rust': {
        const p = ids.get(n.parent), imp = p && m.info.get(p.id); if (imp && imp.def.bases && imp.def.bases.length || x && ownImpl(x)) return null;      /* a method of a trait is as open as the trait */
        const w = before(n).match(/\bpub\s*(?:\(\s*(?:in\s+)?([\w:]+)\s*\))?/); if (promised) return up(); return !w ? {to: 'file'} : !w[1] ? {to: 'all', word: 'pub'} : {to: w[1] === 'self' ? 'file' : w[1] === 'crate' ? 'module' : 'package', word: w[0].replace(/\s+/g, '')};
      }
      case 'ruby': {
        const w = before(n).match(/^\s*(private|protected|public)\b/) || inside && [0, sections.get(inside.id) && sections.get(inside.id).names.get(name) || (sectionOf(inside, lineOf(n)), sections.get(inside.id).names.get(name))]; if (w && w[1]) return {to: w[1] === 'private' ? 'family' : WORDS[w[1]], word: w[1]};
        if (!inside || !FN.test(kindOf(n)) || x && /singleton/.test(x.at.type)) return FN.test(kindOf(n)) ? {to: 'all'} : null; const s = sectionOf(own, lineOf(n)); return s ? {to: s === 'private' ? 'family' : WORDS[s], word: s} : {to: 'all'};
      }
      case 'c': case 'cpp': {
        if (x && x.def.owner && inside) { const d = under(inside.id).find(c => c.name === n.name && c.id !== n.id && !(m.info.get(c.id) || {def: {}}).def.owner); return d ? declared(d) : null; }
        if (inside) { if (kindOf(inside) === 'enum') return null; const s = sectionOf(inside, lineOf(n)); return s ? {to: WORDS[s] || 'all', word: s} : {to: inside.nativeKind ? 'all' : 'class'}; }
        if (TYPE.test(kindOf(n)) || /^\s*#/.test((m.lines.get(n.path)[lineOf(n) - 1] || ''))) return null; return has(n, 'static') ? {to: 'file', word: 'static'} : {to: 'all'};
      }
      case 'python': {
        if (/^__\w*[^_]_?$/.test(name) && inside) return {to: 'class', word: '__' }; if (/^_[^_]/.test(name) || /^__\w*[^_]_?$/.test(name)) return {to: inside ? 'family' : 'file', word: '_', habit: true}; return {to: 'all'};
      }
      case 'js': {
        if (inside) { if (promised) return up(); if (name[0] === '#') return {to: 'class', word: '#'}; const w = says(n, [['private', 'class'], ['protected', 'family'], ['public', 'all']]); return w || (/^_[^_]/.test(name) ? {to: 'class', word: '_', habit: true} : {to: 'all'}); }
        const given = gives(n.path), on = x && x.def.on; if (/\bexport\b/.test(before(n))) return {to: 'all', word: 'export'}; if (own) return {to: 'file'}; if (!given) return {to: 'all'};
        if (on) return {to: /^(module\.)?exports$/.test(on) || given.has(on) || given.has(on.split('.')[0]) ? 'all' : 'file', word: /exports/.test(on) ? 'exports' : undefined}; return given.has(name) ? {to: 'all', word: 'export'} : {to: 'file'};
      }
    }
    return null;
  }
  const ownImpl = x => { const p = x.at.parent && x.at.parent.parent; return p && p.type === 'impl_item' && field(p, 'trait') || null; };

  /* -- promises, and who carries them out */
  const bodyText = x => x.def.body ? x.def.body.text : '', HOLLOW = /^[\s{:]*(?:(?:[rbu]*("""|''')[^]*?\1|"[^"\n]*")\s*)?(?:pass|\.\.\.|(?:raise|throw)\b[^\n]*(?:not.?implemented|abstract)[^\n]*)?[\s;}]*$/i;
  const outer = x => m.files[x.path].slice(x.outer ? x.outer.startIndex : x.at.startIndex, x.at.startIndex + 200);
  const isPromise = (n, own) => {
    const x = m.info.get(n.id); if (!x || !own || !FN.test(kindOf(n)) || n.nativeKind === 'constructor') return false; const L = x.L.id;
    if (L === 'python') { const b = bodyText(x); return /@(abc\.)?abstract\w*/.test(outer(x)) || b.length < 1500 && HOLLOW.test(b) && (/NotImplemented/.test(b) || protocol(own)); }
    if (L === 'ruby') { const b = kids(x.def.body || x.at); return b.length < 3 && /^raise\b[^\n]*NotImplemented/.test((b[b.length - 1] || {text: ''}).text); }
    if (x.def.body) return x.L.family === 'js' && !/^[\s{}]*$/.test(bodyText(x)) && bodyText(x).length < 300 && HOLLOW.test(bodyText(x)); if (kindOf(own) === 'interface') return true;
    return /^(c|cpp)$/.test(L) ? x.at.type === 'field_declaration' : has(n, 'abstract');
  };
  const protocol = t => { const x = m.info.get(t.id); return !!x && x.L.id === 'python' && x.L.bases(x.at).some(b => /(^|\.)Protocol\b/.test(b.text)); };
  const methods = new Map(); for (const n of m.nodes) if (FN.test(kindOf(n))) { const o = holder(n); if (o && kindOf(o) !== 'module') { if (!methods.has(o.id)) methods.set(o.id, []); methods.get(o.id).push(n); if (isPromise(n, o)) n.promise = true; } }
  for (const n of m.nodes) { const x = m.info.get(n.id); if (n.kind !== 'class' || !x || n.nativeKind === 'extension') continue; const l = methods.get(n.id) || []; if (/^(java|kotlin|csharp|php|apex)$/.test(x.L.id) ? has(n, 'abstract') : x.L.family === 'js' && (has(n, 'abstract') || x.at.type === 'abstract_class_declaration') || x.L.id === 'python' && x.at && (protocol(n) || /\bABC(Meta)?\b/.test((field(x.at, 'superclasses') || {text: ''}).text)) || l.some(f => f.promise)) n.unfinished = true; }
  const count = n => { const x = m.info.get(n.id); if (!x) return null; let p = x.def.body ? x.def.body.parent : x.at; p = field(p, 'parameters') || field(x.at, 'parameters') || /^(c|cpp)$/.test(x.L.id) && (d => d && field(d, 'parameters'))(x.at.descendantsOfType('function_declarator')[0]); if (x.L.id === 'swift') return kids(x.at).filter(c => c.type === 'parameter'); return p ? kids(p).filter(c => !/comment|receiver|self_parameter/.test(c.type)) : null; };
  /* The one it takes the place of. Where a type can have several of one name, what they take has to go together too. */
  const same = (n, list, t, sure) => { list = list.filter(c => c.name === n.name && c.id !== n.id); if (!list.length) return null; if (!MANY.test(n.language) || !m.info.has(n.id)) return list.find(c => c.promise) || list[0]; const id = twinOf(m, n.id, list.filter(c => m.info.has(c.id)).map(c => c.id), t, sure); return id ? ids.get(id) : null; };
  /* C# can write one out for a single interface: int IShop.Price(). */
  const only = n => { const x = m.info.get(n.id), t = x && onlyFor(x); return t ? plain(t.text) : ''; };
  /* Where one type has several methods of a name, each also says what it takes, so that a list or a link can tell which is meant. */
  for (const l of methods.values()) { const by = new Map(); for (const n of l) if (MANY.test(n.language) && m.info.has(n.id)) by.set(n.name, [...(by.get(n.name) || []), n]); for (const same of by.values()) if (same.length > 1) for (const n of same) { const p = params(m.info.get(n.id)); if (p) n.takes = p.map(p => (p.label ? p.label + ': ' : '') + (p.type || p.node).text.replace(/\s+/g, ' ') + (p.many ? '...' : '')).join(', ').slice(0, 60); } }
  const hidden = n => { const a = declared(n); return !!a && a.to === 'class' && !a.habit; }, first = (n, t) => n.nativeKind === 'constructor' || /^(__init__|__new__|__construct|constructor|initialize|init)$/.test(n.name) || n.name === t.name;
  const bornOf = new Map(); for (const e of m.edges.values()) if (e.kind === 'extends') { if (!bornOf.has(e.from)) bornOf.set(e.from, []); bornOf.get(e.from).push(e.to); }
  /* A project may keep its files where the names cannot be followed. The trait still counts when the file imports that name from the project, which has one. */
  const traits = new Map(); for (const n of m.nodes) if (n.language === 'rust' && kindOf(n) === 'interface' && m.info.has(n.id)) traits.set(n.name, traits.has(n.name) ? null : n.id);
  for (const [id, x] of m.info) if (x.L.id === 'rust' && x.def.bases && x.def.bases.length && !bornOf.has(id)) { const name = x.def.bases[0].text.replace(/<[^]*/, '').split('::').pop().trim(), t = traits.get(name); if (t && (ids.get(t).path === x.path || new RegExp('\\buse\\s+(crate|super|self)\\b[^;]*\\b' + esc(name) + '\\b').test(m.files[x.path]))) bornOf.set(id, [t]); }
  for (const [cls, list] of methods) {
    const t = ids.get(cls); if (!m.bases.has(cls) && t.language !== 'rust') continue;
    const apart = t.language === 'csharp' ? list.filter(only) : [];
    for (const n of list) {
      if (first(n, t) || n.nativeKind === 'declaration') continue; const seen = new Set([cls]), for1 = apart.length ? only(n) : '';
      /* In Rust each block says which trait it is for, or none. */
      const todo = n.language === 'rust' ? kindOf(t) === 'interface' ? [] : [...(bornOf.get(n.parent) || [])] : [...m.bases.get(cls)];
      const climb = (todo, sure) => { while (todo.length) { const b = todo.shift(); if (seen.has(b)) continue; seen.add(b); const name = plain((ids.get(b) || {name: ''}).name), taken = for1 || !apart.length ? [] : apart.filter(c => c.name === n.name && only(c) === name).map(c => same(c, methods.get(b) || [], b)), hit = (!for1 || for1 === name) && same(n, (methods.get(b) || []).filter(c => !hidden(c) && !taken.includes(c) && !(n.language === 'csharp' && only(c))), b, sure); if (hit) { const k = hit.promise ? 'keeps' : 'replaces'; if (!(n[k] ||= []).includes(hit.id)) n[k].push(hit.id); } else todo.push(...(m.bases.get(b) || [])); } };
      const from = [...todo]; climb(todo, false); if (!n.keeps && !n.replaces && MANY.test(n.language)) { seen.clear(); seen.add(cls); climb(from, true); }
    }
  }
  /* Go: a type fits an interface when it has all of its methods, with the same inputs and results. */
  const goTypes = m.nodes.filter(n => n.language === 'go' && m.info.has(n.id) && TYPE.test(kindOf(n)) && kindOf(n) !== 'interface' && methods.has(n.id) || n.language === 'go' && m.bases.has(n.id) && (m.bases.get(n.id) || []).length);
  if (goTypes.length) {
    const spell = s => s.replace(/\b[a-z]\w*\./g, '').replace(/\s+/g, ''), shape = n => { const x = m.info.get(n.id); return (count(n) || []).flatMap(p => { const t = field(p, 'type'), k = kids(p).filter(c => c.type === 'identifier').length || 1; return Array(k).fill((/variadic/.test(p.type) ? '...' : '') + spell(t ? t.text : p.text)); }).join() + '>' + (r => !r ? '' : r.type === 'parameter_list' ? kids(r).flatMap(p => Array(kids(p).filter(c => c.type === 'identifier').length || 1).fill(spell((field(p, 'type') || p).text))).join() : spell(r.text))(x.def.returns); };
    const all = t => { const out = new Map(), seen = new Set(), todo = [t]; while (todo.length) { const c = todo.shift(); if (seen.has(c)) continue; seen.add(c); for (const n of methods.get(c) || []) if (!out.has(n.name)) out.set(n.name, n); todo.push(...(m.bases.get(c) || [])); } return out; };
    /* What an interface asks for, together with the interfaces it takes in. null where one of those is not in this project. */
    const wants = (n, depth = 0) => { const out = new Map(), body = m.info.get(n.id).def.within; for (const c of body ? kids(body) : []) { if (/^method_(elem|spec)$/.test(c.type)) continue; if (/comment/.test(c.type)) continue; const e = depth < 5 && /^[\w.]+$/.test(c.text) ? m.linker(n.path).typeOf(kids(c)[0] || c, {env: new Map()}) : null, t = e && e.k === 'inst' && ids.get(e.c), more = t && m.info.has(t.id) && kindOf(t) === 'interface' ? wants(t, depth + 1) : null; if (!more) return null; for (const [k, v] of more) out.set(k, v); } for (const f of methods.get(n.id) || []) out.set(f.name, f); return out; };
    const has1 = new Map(), of = new Map(); for (const t of goTypes) { const l = all(t.id); of.set(t.id, l); for (const k of l.keys()) { if (!has1.has(k)) has1.set(k, []); has1.get(k).push(t); } }
    for (const i of m.nodes) if (i.language === 'go' && kindOf(i) === 'interface' && m.info.has(i.id)) {
      const w = wants(i); if (!w || !w.size) continue; const rare = [...w.keys()].sort((a, b) => (has1.get(a) || []).length - (has1.get(b) || []).length)[0];
      for (const t of has1.get(rare) || []) { const l = of.get(t.id); if (m.apart(t.path, i.path) || ![...w].every(([k, f]) => l.has(k) && shape(l.get(k)) === shape(f) && (/^[A-Z]/.test(k) || t.path.replace(/[^/]*$/, '') === i.path.replace(/[^/]*$/, '')))) continue; (t.fits ||= []).push(i.id); for (const [k, f] of w) { const own = l.get(k); if (!(own.keeps ||= []).includes(f.id)) own.keeps.push(f.id); } }
    }
  }

  /* -- write it down */
  for (const n of m.nodes) {
    const k = kindOf(n); if (!TYPE.test(k) && !FN.test(k) && k !== 'variable' || !n.range || n.nativeKind === 'extension' || !m.trees.has(n.path)) continue; let a = declared(n); if (!a && n.language === 'rust' && FN.test(k)) { const t = (n.keeps || n.replaces) && declared(ids.get((n.keeps || n.replaces)[0])), i = ownImpl(known(n.id)); a = i && {to: t ? t.to : 'all', word: 'impl ' + i.text.replace(/\s+/g, ' ').slice(0, 40)}; } if (a) { n.access = {to: a.to}; if (a.word) n.access.word = a.word; if (a.habit) n.access.habit = true; }
    if (n.language === 'apex') share(n);
  }
  function share(n, depth = 0) {
    if (n.sharing || n.kind !== 'class' && n.nativeKind !== 'trigger') return n.sharing; if (n.nativeKind === 'trigger') return n.sharing = {mode: 'without', why: 'trigger'};
    const w = before(n).match(/\b(with|without|inherited)\s+sharing\b/i); if (w) return n.sharing = {word: w[1].toLowerCase() + ' sharing', mode: w[1].toLowerCase()};
    const base = depth < 9 && (m.bases.get(n.id) || []).map(id => ids.get(id)).find(b => b && b.kind === 'class'), from = base && share(base, depth + 1), api = (m.docs[':apexApi'] || {})[n.path];
    if (from && !(from.why === 'old' && api >= 67)) return n.sharing = {mode: from.mode, why: 'parent', of: base.name}; return n.sharing = api >= 67 ? {mode: 'with', why: 'new', api} : api ? {mode: 'inherited', why: 'old', api} : {mode: 'unsaid', why: 'unknown'};
  }
}
module.exports = {access};
