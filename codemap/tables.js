'use strict';
/* Rust: tables of functions. `Tool::new("kiln_fire", run!(kiln_tool))` or a macro such as `rows![PotStart => |kiln, params| kiln.start(params)]`
   ties a name to the function that answers to it, and somewhere else the table is asked by name and what it gives is called. The type of what is
   kept there, `type Run = fn(...)`, says which calls and which functions belong together. */
const {each, kids, field} = require('./channels.js');
const FN = /^(for\s*<[^>]*>\s*)?((unsafe|extern(\s*"[^"]*")?)\s+)*fn\s*\(|^((\w+::)*(Box|Arc|Rc|Pin)\s*<\s*)+dyn\s+(for\s*<[^>]*>\s*)?Fn(Mut|Once)?\s*\(/, OPENS = /^(\w+::)*(Box|Arc|Rc|Some|LazyLock)(::(new|pin|from))?$/;

module.exports = function tables(types) {
  const m = types.m, files = [...types.files].filter(([, f]) => f.lang === 'rust' && !f.test).map(([p]) => p), rows = [], fills = new Map(), calls = [], kinds = new Set();
  const row = n => n.startPosition.row + 1, offset = (path, line, col) => { types.lineOf(path, 0); return types.files.get(path).starts[line - 1] + col; }, fit = id => { const x = m.info.get(id), n = m.ids.get(id); return !!n && /^(function|method)$/.test(n.kind) && !(x && x.def && x.def.native === 'macro'); };
  /* The types that are functions, by the name they are given. */
  for (const p of files) if (/\btype\s+\w+/.test(m.files[p])) for (const n of m.trees.get(p).tree.rootNode.descendantsOfType('type_item')) if (n && FN.test(field(n, 'type').text)) { const e = m.linker(p).name(field(n, 'name').text, {env: new Map()}); if (e && e.k === 'def') kinds.add(e.n); }
  if (!kinds.size && !files.some(p => /=>\s*(move\s*)?\|/.test(m.files[p]))) return {rows, fills, calls};
  const kindOf = (k, n, ctx) => { if (!n) return null; while (n && n.type === 'reference_type') n = field(n, 'type'); if (!n || !/^(type_identifier|scoped_type_identifier|generic_type)$/.test(n.type)) return null; const x = k.L.norm(n, k.L), e = x && k.resolve(x, {env: new Map(), cls: ctx.cls}); return e && e.k === 'def' && kinds.has(e.n) ? e.n : null; };
  /* Two tables can share a type. Then nothing says which functions are in which, so a link is certain only with one place that keeps them:
     one field, or without a field one input or variable. */
  const homes = new Map(), home = (kind, at, id) => { if (!kind) return; if (!homes.has(kind)) homes.set(kind, {field: new Set(), other: new Set()}); homes.get(kind)[at].add(id); }, sure = c => { const h = homes.get(c.kind) || {field: new Set(), other: new Set()}; return c.plain ? !h.field.size && h.other.size === 1 : h.field.size === 1 || !h.field.size && !h.other.size; };
  const slot = f => f && f.type ? kindOf(m.linker(f.path), f.type, {}) : null;
  /* The function types that are kept in what a type names: `Vec<Entry>`, when an Entry has a field of one. */
  const keeps = (k, t, ctx) => { const out = new Set(); if (t) for (const n of /identifier$/.test(t.type) ? [t] : t.descendantsOfType('type_identifier')) { const own = n && kindOf(k, n, ctx), e = n && !own && k.typeOf(n, ctx); if (own) out.add(own); else if (e && e.k === 'inst' && !e.g) for (const f of (m.fields.get(e.c) || new Map()).values()) { const s = slot(f); if (s) out.add(s); } } return [...out]; };
  const inside = new Map(); for (const e of m.edges.values()) if (e.kind === 'calls') for (const s of e.sites) if (!s.guessed && fit(e.to)) { const p = m.ids.get(e.from).path; if (!inside.has(p)) inside.set(p, []); inside.get(p).push({to: e.to, s}); }
  const within = (path, a, b) => [...new Set((inside.get(path) || []).filter(({s}) => { const i = offset(path, s.line, s.startCol); return i >= a && i < b; }).map(x => x.to))];
  const fill = (kind, ids, label) => { if (!fills.has(kind)) fills.set(kind, []); for (const id of ids) fills.get(kind).push({id, label}); };

  for (const [, own] of m.fields) for (const [name, f] of own) if (f.path && types.files.get(f.path) && types.files.get(f.path).lang === 'rust') { const s = slot(f); if (s) home(s, 'field', f.path + ':' + f.line + ':' + name); }
  for (const path of files) {
    const k = m.linker(path), text = m.files[path], mask = types.masked(path);
    const known = (n, ctx) => { const x = n && k.L.norm(n, k.L), e = x && x.t !== 'call' ? k.resolve(x, ctx) : null; return e && e.k === 'def' && !e.g && fit(e.n) ? [e.n] : []; };
    /* The functions that a value stands for: a name, a macro around a name, a closure. */
    const given = (n, ctx, deep = 0) => {
      if (!n || deep > 5) return []; if (/^(identifier|scoped_identifier|generic_function)$/.test(n.type)) return known(n, ctx); if (/^(reference_expression|parenthesized_expression|type_cast_expression)$/.test(n.type)) return given(kids(n)[0], ctx, deep + 1);
      if (n.type === 'closure_expression') return within(path, field(n, 'body').startIndex, n.endIndex); if (n.type === 'call_expression' && OPENS.test(field(n, 'function').text)) return given(kids(field(n, 'arguments'))[0], ctx, deep + 1);
      if (n.type === 'macro_invocation') { const t = kids(n).find(c => c.type === 'token_tree'), l = kids(t); return l.length && /^[[({]\s*(\w+\s*::\s*)*\w+\s*,?\s*[\])}]$/.test(t.text) ? known(l[l.length - 1], ctx) : []; } return [];
    };
    const told = list => { const s = kids(list).map(c => c.type === 'field_initializer' ? field(c, 'value') : c).find(c => c && c.type === 'string_literal'); return s ? s.text.replace(/^"|"$/g, '') : ''; };

    each(m, path, (n, ctx) => {
      switch (n.type) {
        case 'const_item': case 'static_item': case 'let_declaration': { const kind = kindOf(k, field(n, 'type'), ctx); if (kind) { fill(kind, given(field(n, 'value'), ctx), ''); home(kind, 'other', path + ':' + n.startIndex); } break; }
        case 'struct_expression': { const e = k.typeOf(field(n, 'name'), ctx), own = e && e.k === 'inst' && !e.g && m.fields.get(e.c); if (own) for (const c of kids(field(n, 'body'))) if (c.type === 'field_initializer') { const f = own.get((field(c, 'field') || field(c, 'name')).text), kind = slot(f); if (kind) fill(kind, given(field(c, 'value'), ctx), told(field(n, 'body'))); } break; }
        case 'call_expression': {
          const f = field(n, 'function'), list = field(n, 'arguments'), args = kids(list), at = (kind, plain) => { if (kind) calls.push({kind, plain, from: m.leafAt(path, row(n)), path, n}); };
          /* A call of what a table gave: `(self.run)(..)`, `lookup(name)(..)`, or of a variable or an input that holds it. */
          if (f.type === 'parenthesized_expression') { const x = kids(f)[0], e = x && x.type === 'field_expression' && k.resolve(k.L.norm(x, k.L), ctx); if (e && e.k === 'field' && !e.g) at(slot(e.f)); }
          else if (f.type === 'call_expression') { const e = k.resolve(k.L.norm(field(f, 'function'), k.L), ctx), x = e && e.k === 'def' && !e.g && m.info.get(e.n); if (x && x.def && x.def.returns) at(kindOf(m.linker(x.path), x.def.returns, {cls: m.ownerOf(e.n)})); }
          else if (f.type === 'identifier') { const own = ctx.env.get(f.text), d = own && (own.all ? k.declared(own, f) : own); if (d && d.type) at(kindOf(k, d.type, ctx), true); }
          if (args.length) { const e = k.resolve(k.L.norm(f, k.L), ctx), x = e && e.k === 'def' && !e.g && fit(e.n) && m.info.get(e.n), fn = x && x.L.id === 'rust' && (x.def.body ? x.def.body.parent : x.def.name.parent); if (fn) { const l = kids(field(fn, 'parameters')), self = l.some(p => p.type === 'self_parameter'), own = self && f.type !== 'field_expression' ? args.slice(1) : args; l.filter(p => p.type === 'parameter').forEach((p, i) => { const kind = own[i] && kindOf(m.linker(x.path), field(p, 'type'), {cls: m.ownerOf(e.n)}); if (kind) { fill(kind, given(own[i], ctx), told(list)); home(kind, 'other', e.n + ':' + i); } }); } }
          break;
        }
        case 'macro_invocation': {
          const t = kids(n).find(c => c.type === 'token_tree'), all = kids(t); if (!t || !all.length) break; let p = n.parent; while (p && !/^(function_item|const_item|static_item|let_declaration)$/.test(p.type)) p = p.parent; const into = p ? keeps(k, field(p, p.type === 'function_item' ? 'return_type' : 'type'), ctx) : [];
          for (let i = 0; i < all.length; i++) {
            const c = all[i], name = c.type === 'identifier' && /^[A-Z]\w*[a-z]/.test(c.text) ? c.text : c.type === 'string_literal' ? c.text.replace(/^"|"$/g, '') : '', before = mask.slice(i ? all[i - 1].endIndex : t.startIndex + 1, c.startIndex).trim(); if (!name || before && !/[,;\])}]$/.test(before)) continue;
            const after = mask.slice(c.endIndex, t.endIndex - 1), arrow = /^\s*=>\s*/.exec(after); if (!arrow) { if (c.type === 'identifier' && /^\s*(,|$)/.test(after)) rows.push({name, alone: true, into, path, line: row(c)}); continue; }
            let a = c.endIndex + arrow[0].length, b = a; const bars = /^(move\s+)?\|[^|]*\|/.exec(mask.slice(a, t.endIndex)); if (bars) b = a + bars[0].length; let d = 0; for (; b < t.endIndex - 1; b++) { const q = mask[b]; if (/[([{]/.test(q)) d++; else if (/[)\]}]/.test(q)) d--; else if (q === ',' && !d) break; }
            const last = all.filter(x => x.startIndex >= a && x.endIndex <= b).pop(), ids = bars ? within(path, a, b) : /^(\w+\s*::\s*)*\w+\s*$/.test(text.slice(a, b)) ? known(last, ctx) : []; if (ids.length) rows.push({name, text: c.type === 'string_literal', ids, into, path, line: row(c)});
          }
        }
      }
    });
  }
  return {rows, fills, calls, fill, sure};
};
