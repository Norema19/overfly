'use strict';
/*
 * Several methods with one name. A class may have more than one, told apart by what they take, and a class it builds on may have others.
 * A call says which one it means by how many values it gives, by their names (Swift), and by what kind of values they are.
 */
const {kids, field} = require('./languages.js');
const MANY = /^(java|kotlin|csharp|apex|cpp|swift)$/;
const LISTS = /^(formal_parameters|parameter_list|function_value_parameters|parameters)$/, ONE = /param/;

/* What a function takes: [{type, label, optional, many}], or null when that cannot be read. */
function params(x) {
  if (x.takes !== undefined) return x.takes; const L = x.L.id; let list = null;
  if (L === 'swift') list = kids(x.at); else { const d = /^(c|cpp)$/.test(L) ? x.at.descendantsOfType('function_declarator')[0] : null, p = d ? field(d, 'parameters') : field(x.at, 'parameters') || (x.def.body && x.def.body.parent && field(x.def.body.parent, 'parameters')) || kids(x.at).find(c => LISTS.test(c.type)); if (!p) return x.takes = null; list = kids(p); }
  const out = []; let many = false, started = L !== 'swift';
  for (const c of list) {
    if (/comment|receiver|self_parameter/.test(c.type)) continue; if (L === 'swift' && c.type === 'function_body') break; if (L === 'swift' && c.type === 'parameter') started = true; if (!started) continue;
    if (c.type === 'parameter_modifiers') { many = /\bvararg\b/.test(c.text); continue; }
    if (L === 'csharp' && c.type === 'array_type') { out.push({type: c, many: true, node: c}); continue; } if (L === 'csharp' && c.type === 'identifier') continue;      /* params string[] rest */
    if (!ONE.test(c.type)) { if (out.length && /^(kotlin|swift)$/.test(L) && !/type|modifier|attribute/.test(c.type)) out[out.length - 1].optional = true; continue; }
    const names = L === 'swift' ? kids(c).filter(k => k.type === 'simple_identifier') : [], type = field(c, 'type') || kids(c).find(k => /type|identifier/.test(k.type) && !names.includes(k) && !(L === 'kotlin' && k.type === 'simple_identifier') && !/modifier|qualifier/.test(k.type)) || null;
    if (L === 'cpp' && c.text === 'void') continue;
    out.push({type, node: c, label: names.length ? names[0].text : undefined, optional: /^optional/.test(c.type) || kids(c).some(k => k.type === 'equals_value_clause'), many: many || /spread|variadic/.test(c.type) || L === 'swift' && /\.\.\.$/.test(c.text)}); many = false;
  }
  if (L === 'swift') { const rest = x.at.text.slice(0, 2000); out.forEach(p => { if (!p.many && p.node && rest.slice(p.node.endIndex - x.at.startIndex, p.node.endIndex - x.at.startIndex + 3) === '...') p.many = true; }); }
  return x.takes = out;
}
/* The same, spelled out: equal for two methods where one takes the place of the other. */
/* How many types it leaves open: Read<T>() and Read() are two methods in C#. */
const opened = x => { const p = x.L.id === 'csharp' && kids(x.at).find(c => c.type === 'type_parameter_list'); return p ? kids(p).length : 0; };
const spelled = x => (opened(x) ? '<' + opened(x) + '>' : '') + (params(x) || []).map(p => (p.label || '') + ':' + (p.type || p.node).text.replace(/\s+/g, ' ')).join();
/* The C# way to write out one interface only: int IShop.Price(). Gives that interface. */
const onlyFor = x => { const s = x.L.id === 'csharp' && kids(x.at).find(c => c.type === 'explicit_interface_specifier'); return s ? kids(s).pop() || null : null; };

/* What a call gives: [{node, label}], or null. */
function given(callee) {
  let n = callee; for (let i = 0; i < 5 && n.parent; i++) {
    n = n.parent; if (/^(argument|argument_list|arguments|value_arguments|value_argument|block|statements)$/.test(n.type)) return null;
    let a = kids(n).find(c => /^(argument_list|arguments)$/.test(c.type) && c.startIndex >= callee.endIndex), s = kids(n).find(c => c.type === 'call_suffix' && c.startIndex >= callee.endIndex); if (!a && !s) continue;
    const out = [], take = s => { for (const c of kids(s)) if (c.type === 'value_arguments') out.push(...kids(c).filter(v => v.type === 'value_argument').map(v => { const k = kids(v), l = k.find(q => q.type === 'value_argument_label'); return {node: k.length > 1 && !l ? null : k[k.length - 1], label: l ? l.text : '_'}; })); else if (/lambda/.test(c.type)) out.push({node: c, after: true}); };
    if (s) { take(s); const up = n.parent, more = up && up.type === 'call_expression' && kids(up)[0].id === n.id && kids(up).find(c => c.type === 'call_suffix'); if (more && kids(more).every(c => /lambda/.test(c.type))) take(more); return out; }
    return kids(a).filter(c => !/comment/.test(c.type)).map(c => c.type === 'argument' ? {node: kids(c).some(k => k.type === 'name_colon') ? null : kids(c).pop() || c} : {node: c});
  }
  return null;
}
const takesIt = (list, args) => { if (!list) return true; const most = list.some(p => p.many) ? Infinity : list.length, least = list.filter(p => !p.optional && !p.many).length; if (args.length > most || args.length < least) return false;
  /* In Swift the words before the values belong to the name. */
  if (!list.some(p => p.label)) return true; let i = 0; for (const a of args) { if (a.after) return true; while (i < list.length && list[i].label !== a.label && (list[i].optional || list[i].many)) i++; if (i >= list.length || list[i].label !== a.label) { if (i && list[i - 1].many && a.label === '_') continue; return false; } i++; } return true; };

/* A kind of value by one plain name. */
const SAME = {integer: 'int', int32: 'int', boolean: 'bool', str: 'string', charsequence: 'string', character: 'char', int64: 'long', any: 'object'};
const plain = t => { const s = t.replace(/\b(final|const|in|out|ref)\s+/g, '').replace(/<[^]*>/g, '').replace(/[&*?!\s]|\.\.\./g, '').replace(/^.*(\.|::)(?=\w)/, ''), l = s.toLowerCase(); return /^[A-Z]$/.test(s) ? 'object' : SAME[l] || l; };
const NUMBERS = ['byte', 'short', 'int', 'long', 'float', 'double', 'decimal'], SIMPLE = new Set([...NUMBERS, 'bool', 'char', 'string']);
function literal(n) {
  const t = n.type, s = n.text; if (t === 'class_literal' || /^[\w.\[\]]+\.class$/.test(s)) return 'class'; if (t === 'typeof_expression') return 'type'; if (/null|nil/.test(t) || /^(null|nil|nullptr)$/.test(s)) return 'null'; if (/lambda|closure|method_reference|anonymous/.test(t)) return 'lambda'; if (/char/.test(t) && /literal/.test(t)) return 'char'; if (/string/.test(t)) return 'string';
  if (/^(true|false)$/.test(s)) return 'bool'; if (/^-?\d[\d_]*$/.test(s)) return 'int'; if (/^-?\d[\d_]*[lL]$/.test(s)) return 'long'; if (/^-?[\d_]*\.\d[\d_]*([eE]-?\d+)?[dD]?$/.test(s)) return 'double'; if (/^-?[\d_.]+[fF]$/.test(s)) return 'float'; if (/^-?[\d_.]+[mM]$/.test(s)) return 'decimal'; return null;
}
/* How well a value goes with what is asked for: below zero, it does not. */
function goes(want, have) {
  if (have === 'null') return /^(byte|short|int|long|float|double|bool|char)$/.test(want) ? -4 : 0; if (have === 'lambda') return SIMPLE.has(want) ? -4 : 1; if (want === have) return 4; if (want === 'object') return 1;
  const a = NUMBERS.indexOf(have), b = NUMBERS.indexOf(want); if (a >= 0 && b >= 0) return b > a ? 3 - (b - a) * .2 : -3; if (have === 'char' && b >= 2) return 1; if (have === 'string' && /^(id|char)$/.test(want)) return 1; return SIMPLE.has(want) || SIMPLE.has(have) ? -4 : 0;
}
/* All methods of one name, by the type that has them. */
function twins(m, L, name) { const key = m.group(L) + name, all = m.twins ||= new Map(); let by = all.get(key); if (!by) { all.set(key, by = new Map()); for (const id of m.methods.get(key) || []) { const o = m.ownerOf(id) || m.info.get(id).path; if (!by.has(o)) by.set(o, []); by.get(o).push(id); } } return by; }

/* k: who follows the links of this file. e: what the name led to. Gives the one that the call means. */
function pick(k, e, callee, ctx) {
  const m = k.m; if (!e || e.k !== 'def' || !m.types || !callee || !callee.node) return e; const x = m.info.get(e.n); if (!x || !MANY.test(x.L.id) || !/^(function|method)$/.test(m.ids.get(e.n).kind) || !x.def.name) return e;
  const by = twins(m, x.L, x.def.name.text), owner = m.ownerOf(e.n) || x.path; if (!by.has(owner) || by.size < 2 && by.get(owner).length < 2) return e;
  /* The nearest type counts first; what it has not may come from one that it builds on. */
  const sets = [], seen = new Set(), todo = [owner]; while (todo.length) { const c = todo.shift(); if (seen.has(c)) continue; seen.add(c); if (by.has(c)) sets.push(by.get(c)); todo.push(...(m.bases.get(c) || [])); }
  if (sets.length < 2 && sets[0].length < 2) return e; for (const c of seen) m.sees(c);
  const args = given(callee.node); if (!args) return e; const g = x.L.id === 'csharp' && [callee.node, callee.node.parent, ...kids(callee.node)].find(c => c && c.type === 'generic_name'), types = g ? kids(kids(g).find(c => c.type === 'type_argument_list') || g).length : 0; const fits = [], had = new Set();
  sets.forEach((s, far) => { for (const id of s) { const y = m.info.get(id), p = params(y); if (!takesIt(p, args) || types && opened(y) !== types || onlyFor(y) && s.length > 1) continue; const sp = spelled(y); if (had.has(sp)) continue; had.add(sp); if (far && fits.some(f => f.far < far && twinOf(m, f.id, [id], m.ownerOf(id)))) continue; fits.push({id, p: p || [], far}); } });
  if (!fits.length) return x.L.id === 'java' && m.isOpen(owner) ? {k: 'ext'} : e; const to = (id, sure) => id === e.n && sure ? e : {k: 'def', n: id, ...(e.g || !sure ? {g: true} : {})}; if (fits.length === 1) return to(fits[0].id, true);
  if ((m.weighing || 0) > 2) return to(fits[0].id, false); m.weighing = (m.weighing || 0) + 1; let told; try { told = args.map(a => kindOfValue(k, a.node, ctx)); } finally { m.weighing--; }
  for (const f of fits) { const o = m.linker(m.info.get(f.id).path), own = {env: new Map(), cls: m.ownerOf(f.id)}; f.score = (f.p.some(p => p.many) ? -.5 : 0) - (!types && opened(m.info.get(f.id)) ? .3 : 0); told.forEach((v, i) => { const p = f.p[Math.min(i, f.p.length - 1)]; if (!p || !p.type || !v) return; const w = plain(p.type.text); let s = v.name ? goes(w, v.name) : 0;
    if (v.name !== w && v.c && !SIMPLE.has(w) && w !== 'object') { const t = o.typeOf(p.type, own); s = t && t.k === 'inst' ? t.c === v.c ? 4 : builds(m, v.c, t.c) ? 3 : -3 : -1; } f.score += s; }); }
  fits.sort((a, b) => b.score - a.score || a.far - b.far); return to(fits[0].id, fits[0].score > fits[1].score);
}
const builds = (m, a, b) => { const seen = new Set(), q = [a]; while (q.length) { const c = q.shift(); if (c === b) return true; if (seen.has(c)) continue; seen.add(c); m.sees(c); q.push(...(m.bases.get(c) || [])); } return false; };
/* What is known about a value: the plain name of its type, and the type itself where it is one of the project. */
function kindOfValue(k, n, ctx) {
  if (!n) return null; const l = literal(n) || /binary|additive/.test(n.type) && /\+/.test(n.text) && kids(n).some(c => literal(c) === 'string') && 'string'; if (l) return {name: l}; const x = k.L.norm(n, k.L); if (!x) return null; let type = null;
  if (x.t === 'member' && x.obj) { const o = k.resolve(x.obj, ctx); if (o && o.k === 'def' && k.m.ids.get(o.n).kind === 'enum') return {name: k.m.ids.get(o.n).name.toLowerCase(), c: o.n}; }
  if (x.t === 'name' && ctx.env.has(x.id)) type = ctx.env.get(x.id).type; else if (x.t === 'new' || x.t === 'as') type = x.type; else if (x.t === 'name' || x.t === 'member' || x.t === 'call') { const e = k.resolve(x.t === 'call' ? x.fn : x, ctx), d = x.t === 'call' ? pick(k, e, x.fn, ctx) : e, i = d && d.k === 'def' && k.m.info.get(d.n); type = d && d.k === 'field' ? d.f.type : i && x.t === 'call' ? i.def.returns : null; }
  const v = k.value(n, ctx), name = type && !/^(var|val|auto|let)$/.test(type.text) ? plain(type.text) : undefined, held = !type && x.t === 'name' && ctx.env.has(x.id) && ctx.env.get(x.id).value, h = held && literal(held);
  return name || h || v && v.k === 'inst' ? {name: name || (/null|lambda/.test(h) ? undefined : h) || undefined, c: v && v.k === 'inst' ? v.c : undefined} : null;
}
/* Among the methods of a type that this one builds on: the one it takes the place of. t: the type they are in.
   sure: no type has a better one, so where it says itself that it overrides one, the last that it could be. */
function twinOf(m, id, others, t, sure) {
  const x = m.info.get(id), a = params(x), T = m.info.get(t), free = new Set(T ? kids(T.at).filter(c => /type_param/.test(c.type)).flatMap(c => c.text.match(/\w+/g) || []) : []), loose = /^(cpp|swift)$/.test(x.L.id); let near = null, last = null;
  for (const o of others) {
    const y = m.info.get(o), b = params(y); if (!a || !b) { near ||= o; continue; } if (a.length !== b.length || a.some((p, i) => p.label !== b[i].label)) continue; last ||= o; if (spelled(x) === spelled(y)) return o;
    if (!near && a.every((p, i) => { const q = b[i]; if (!p.type || !q.type) return true; const v = plain(p.type.text), w = plain(q.type.text); return v === w || free.has(q.type.text.replace(/<[^]*|[?\s\[\]]/g, '')) || /^[A-Z]\d?$/.test(q.type.text) || loose && !(SIMPLE.has(v) && SIMPLE.has(w)); })) near = o;
  }
  return near || sure && (/\boverride\b/i.test(x.at.text.slice(0, x.def.name ? x.def.name.startIndex - x.at.startIndex : 200)) ? last : null);
}
module.exports = {pick, params, spelled, onlyFor, plain, twinOf, MANY};
