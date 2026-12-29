'use strict';
/* JavaScript and TypeScript: a name that a window asks for, such as 'pot.start', often goes through small functions first: a button calls
   act('pot.start'), act calls send(reach, name), and only that one asks. Here a value is followed from the call it is written in, over the
   inputs of functions and the properties of components, to the call that asks. */
const {field} = require('./channels.js'), said = (n, f) => (field(n, f) || {text: ''}).text, DEPTH = 6, kids = n => n ? n.namedChildren.filter(c => c && c.type !== 'comment') : [];
const FUNCTION = /^(arrow_function|function_expression|function|function_declaration|generator_function_declaration|method_definition)$/, WRAPS = /(^|\.)(useCallback|useEvent|useEffectEvent|useMemo|memo|forwardRef)$/;

/* asks(path, call, word): whether this call sends what it is given out of the program. */
module.exports = function handed(m, files, asks) {
  const root = path => m.trees.get(path).tree.rootNode, known = new Map(), row = n => n.startPosition.row + 1;
  const bare = n => { while (n && /^(parenthesized_expression|as_expression|satisfies_expression|non_null_expression|await_expression)$/.test(n.type)) n = kids(n)[0]; return n; };
  const working = n => { n = bare(n); for (let i = 0; i < 4 && n && n.type === 'call_expression' && WRAPS.test(said(n, 'function')); i++) n = bare(kids(field(n, 'arguments'))[0]); return n && FUNCTION.test(n.type) ? n : null; };
  const inputs = fn => { const one = field(fn, 'parameter'); return one ? [one] : kids(field(fn, 'parameters')).map(p => /_parameter$/.test(p.type) ? field(p, 'pattern') || kids(p)[0] : p.type === 'assignment_pattern' ? field(p, 'left') : p); };
  /* The names that a pattern such as `{act, onEnd: end = none}` takes out, with the property each comes from. */
  const taken = p => p && p.type === 'object_pattern' ? kids(p).flatMap(c => { if (c.type === 'object_assignment_pattern') c = field(c, 'left') || kids(c)[0]; if (c.type === 'shorthand_property_identifier_pattern') return [[c.text, c.text]]; if (c.type !== 'pair_pattern') return []; let v = field(c, 'value'); if (v.type === 'assignment_pattern') v = field(v, 'left'); return v.type === 'identifier' ? [[v.text, said(c, 'key')]] : []; }) : [];
  /* What a name stands for at a place: a function, or the property of a component. The nearest one that is around it. */
  const stands = (path, name, from) => {
    for (let p = from.parent; p; p = p.parent) {
      if (FUNCTION.test(p.type)) for (const q of inputs(p)) { if (q && q.type === 'identifier' && q.text === name) return null; const t = taken(q).find(t => t[0] === name); if (t) return {prop: t[1], of: p, path}; }
      if (!/^(statement_block|program)$/.test(p.type)) continue;
      for (let c of kids(p)) { if (c.type === 'export_statement') c = field(c, 'declaration') || c; if (c.type === 'function_declaration' && said(c, 'name') === name) return {fn: c, path}; if (/^(lexical_declaration|variable_declaration)$/.test(c.type)) for (const d of kids(c)) if (d.type === 'variable_declarator') { const n = field(d, 'name'); if (n.type === 'identifier' && n.text === name) { const fn = field(d, 'value') && working(field(d, 'value')); return fn ? {fn, path} : null; } if (taken(n).some(t => t[0] === name)) return null; } }
    }
    const e = m.linker(path).name(name, {env: new Map()}); return e && e.k === 'def' && !e.g ? declared(e.n) : null;
  };
  /* The function that a part of the map is. */
  const declared = id => { const x = m.info.get(id), n = m.ids.get(id); if (!n || !m.trees.get(n.path) || m.lang(n.path).family !== 'js') return null; if (x && x.def.body) { for (let p = x.def.body; p; p = p.parent) if (FUNCTION.test(p.type)) return {fn: p, path: n.path}; } const v = m.vars.get(n.path).get(n.name), fn = v && v.value && working(v.value); return fn ? {fn, path: n.path} : null; };
  const nameOf = fn => { let p = fn; for (let i = 0; i < 6 && p; i++, p = p.parent) { if (p.type === 'function_declaration') return said(p, 'name'); if (p.type === 'variable_declarator') return said(p, 'name'); if (p !== fn && !/^(arguments|call_expression|parenthesized_expression)$/.test(p.type)) return ''; } return ''; };
  /* Whether the input number i of a function gets to a call that asks. */
  const through = (at, i, deep) => {
    const key = at.path + ':' + at.fn.startIndex + ':' + i; if (known.has(key)) return known.get(key); known.set(key, false); const p = inputs(at.fn)[i], name = p && p.type === 'identifier' && p.text, body = field(at.fn, 'body'); if (!name || !body) return false; let hit = false;
    const visit = n => {
      if (hit) return; if (FUNCTION.test(n.type) && inputs(n).some(q => q && (q.type === 'identifier' && q.text === name || taken(q).some(t => t[0] === name)))) return;
      if (n.type === 'variable_declarator' && said(n, 'name') === name) return;
      if (n.type === 'call_expression') { const a = kids(field(n, 'arguments')), j = a.findIndex(c => { c = bare(c); return c && c.type === 'identifier' && c.text === name; }); if (j >= 0 && follow(at.path, n, j, deep + 1)) { hit = true; return; }
        if (j < 0 && a.some(c => c.type === 'object' && kids(c).some(x => x.type === 'shorthand_property_identifier' && x.text === name || x.type === 'pair' && said(x, 'value') === name)) && /^(invoke|fetch|postMessage)$/.test(last(n))) { hit = true; return; } }
      for (const c of kids(n)) visit(c);
    }; visit(body); known.set(key, hit); return hit;
  };
  const last = call => { const f = bare(field(call, 'function')); return f.type === 'member_expression' ? said(f, 'property') : f.type === 'identifier' ? f.text : ''; };
  const follow = (path, call, i, deep) => {
    if (deep > DEPTH) return false; const f = bare(field(call, 'function')); if (asks(path, call, last(call))) return true; if (f.type !== 'identifier') return false; return given(stands(path, f.text, call), i, deep);
  };
  const given = (at, i, deep) => {
    if (!at || deep > DEPTH) return false; if (at.fn) return through(at, i, deep);
    /* A property: every place that uses the component has to hand it such a function. */
    const name = nameOf(at.of); if (!/^[A-Z]/.test(name)) return false; let some = false;
    for (const p of files) { if (!m.files[p].includes('<' + name)) continue; for (const n of root(p).descendantsOfType(['jsx_opening_element', 'jsx_self_closing_element'])) {
      if (said(n, 'name') !== name) continue;      /* a fragment, `<> </>`, has no name */
      const to = stands(p, name, n); if (!to || !to.fn || to.fn.id !== at.of.id || to.path !== at.path) continue; const a = kids(n).find(c => c.type === 'jsx_attribute' && kids(c)[0].text === at.prop); if (!a) continue;
      const v = kids(a)[1], x = v && v.type === 'jsx_expression' && bare(kids(v)[0]); if (!x) return false; const own = working(x); if (!given(own ? {fn: own, path: p} : x.type === 'identifier' ? stands(p, x.text, n) : null, i, deep + 1)) return false; some = true; } }
    return some;
  };
  /* The call that has the bracket at this place, and the input that the text at `at` is. */
  return (path, open, at) => { let n = root(path), call = null; for (;;) { const c = kids(n).find(c => c.startIndex <= open && c.endIndex > at); if (!c) break; n = c; if (n.type === 'call_expression' && field(n, 'arguments') && field(n, 'arguments').startIndex === open) { call = n; break; } } if (!call) return false; const i = kids(field(call, 'arguments')).findIndex(c => c.startIndex <= at && c.endIndex >= at); return i >= 0 && follow(path, call, i, 0); };
};
