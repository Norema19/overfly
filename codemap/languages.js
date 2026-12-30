'use strict';
/*
 * What the engine must know about each language.
 *
 * Every entry answers the same questions, in tree-sitter's vocabulary:
 *   defs      which syntax nodes are items on the map, and of what kind
 *   through   nodes that only wrap items (export, namespace, decorator)
 *   norm      an expression as one of: name, member, call, new, this, super
 *   decls     names that a node declares, with their type or value
 *   imports   what a file brings in
 * The engine itself has no knowledge of any language.
 */
const kids = n => n.namedChildren.filter(Boolean);
const f = (n, name) => n.childForFieldName(name);
const kid = (n, ...types) => kids(n).find(c => types.includes(c.type)) || null;
const last = a => a[a.length - 1];
const unquote = s => s.replace(/^[^"'`<]*["'`<]|["'`>]$/g, '');

const name = node => ({t: 'name', id: node.text, node});
const member = (obj, node) => obj && node ? {t: 'member', obj, id: node.text, node} : null;
const call = fn => fn ? {t: 'call', fn} : null;
const make = node => node ? {t: 'new', type: node} : null;
const SELF = {t: 'this'}, SUPER = {t: 'super'};
const unwrap = (n, L) => { const c = kids(n)[0]; return c ? L.norm(c, L) : null; };

const NAMES = new Set(['identifier', 'type_identifier', 'constant', 'simple_identifier', 'namespace_identifier', 'name',
  'field_identifier', 'property_identifier', 'package_identifier']);

/* C and C++ bury the declared name inside pointers, arrays and parameter lists. */
function declared(d) {
  while (d) {
    if (/^(identifier|field_identifier|type_identifier|qualified_identifier|destructor_name|operator_name)$/.test(d.type)) return d;
    d = f(d, 'declarator') || kids(d)[0];
  }
  return null;
}

/* ------------------------------------------------ JavaScript and TypeScript */

/* The last value in a = b = value. */
function assigned(v) { while (v && v.type === 'assignment_expression') v = f(v, 'right'); return v; }
function required(v) { const g = v && v.type === 'call_expression' && f(v, 'function').text === 'require' && f(v, 'arguments'), s = g && kid(g, 'string'); return s ? s.text.slice(1, -1) : null; }
const jsFunction = /^(arrow_function|function_expression|function|generator_function)$/;
const jsKeywords = 'async await break case catch class const continue debugger default delete do else export extends finally for from function get if implements import in instanceof interface let new of return set static super switch this throw try type typeof var void while with yield enum abstract as declare namespace private protected public readonly satisfies keyof infer null true false undefined';

const js = {
  ext: ['js', 'jsx', 'mjs', 'cjs'], grammar: 'javascript', family: 'js', keywords: jsKeywords, strings: '`',
  comments: ['comment'],
  through: ['export_statement', 'internal_module', 'module', 'statement_block', 'ambient_declaration', 'expression_statement'],
  defs(n) {
    switch (n.type) {
      case 'class_declaration': case 'abstract_class_declaration': case 'class':
        return f(n, 'name') && {kind: 'class', name: f(n, 'name'), body: f(n, 'body')};
      case 'internal_module': case 'module': { const id = f(n, 'name'); return id && id.type === 'identifier' ? {kind: 'module', name: id, body: f(n, 'body')} : null; }
      case 'interface_declaration': return {kind: 'interface', name: f(n, 'name'), within: f(n, 'body')};
      case 'enum_declaration': return {kind: 'enum', name: f(n, 'name')};
      /* A method that is only named here. Where the code follows in the same class, that one counts. */
      case 'method_signature': case 'abstract_method_signature': return f(n, 'name') && {kind: 'method', name: f(n, 'name'), returns: f(n, 'return_type'), minor: true};
      case 'type_alias_declaration': return {kind: 'type', name: f(n, 'name'), small: true};
      case 'function_declaration': case 'generator_function_declaration': case 'function_signature':
        return {kind: 'function', name: f(n, 'name'), body: f(n, 'body'), returns: f(n, 'return_type')};
      case 'method_definition':
        return {kind: 'method', name: f(n, 'name'), body: f(n, 'body'), returns: f(n, 'return_type'), property: /^\s*(static\s+)?get\s/.test(n.text.slice(0, 20))};
      case 'public_field_definition': case 'field_definition': {
        const v = f(n, 'value');
        return v && jsFunction.test(v.type) ? {kind: 'method', name: f(n, 'name') || f(n, 'property'), body: f(v, 'body'), returns: f(v, 'return_type')} : null;
      }
      case 'lexical_declaration': case 'variable_declaration': {
        const d = kids(n).filter(c => c.type === 'variable_declarator'); if (d.length !== 1) return null;
        const v = assigned(f(d[0], 'value')), id = f(d[0], 'name'); if (!v || id.type !== 'identifier') return null;
        if (jsFunction.test(v.type)) return {kind: 'function', name: id, body: f(v, 'body'), returns: f(v, 'return_type')};
        if (v.type === 'class') return {kind: 'class', name: id, body: f(v, 'body')};
        return null;
      }
      case 'assignment_expression': {
        const l = f(n, 'left'), r = assigned(f(n, 'right'));
        if (!r || !jsFunction.test(r.type) || l.type !== 'member_expression') return null;
        const o = f(l, 'object');       /* X.name = function, X.prototype.name = function */
        return {kind: 'function', name: f(l, 'property'), body: f(r, 'body'), returns: f(r, 'return_type'), on: o.text.replace(/\.prototype$/, '')};
      }
    }
    return null;
  },
  bases(n) {
    const h = kid(n, 'class_heritage', 'extends_type_clause', 'extends_clause'); if (!h) return [];
    const out = []; (function go(x) { for (const c of kids(x)) { if (c.type === 'type_arguments') continue; if (/clause/.test(c.type)) go(c); else out.push(c.type === 'generic_type' ? kids(c)[0] : c); } })(h);
    return out;
  },
  norm(n, L) {
    switch (n.type) {
      case 'identifier': case 'type_identifier': case 'shorthand_property_identifier': return name(n);
      case 'member_expression': return member(L.norm(f(n, 'object'), L) || {t: 'other', node: f(n, 'object')}, f(n, 'property'));
      case 'nested_type_identifier': case 'nested_identifier': { const k = kids(n); return member(L.norm(k[0], L), last(k)); }
      case 'call_expression': return call(L.norm(f(n, 'function'), L));
      case 'new_expression': return make(f(n, 'constructor'));
      case 'this': return SELF; case 'super': return SUPER;
      case 'await_expression': case 'parenthesized_expression': case 'non_null_expression': case 'as_expression': case 'satisfies_expression': return unwrap(n, L);
      case 'jsx_opening_element': case 'jsx_self_closing_element': { const c = f(n, 'name'); return c && !/^[a-z]/.test(c.text) ? call(L.norm(c, L)) : null; }
    }
    return null;
  },
  decls(n) {
    switch (n.type) {
      case 'required_parameter': case 'optional_parameter': return pattern(f(n, 'pattern'), f(n, 'type'), f(n, 'value'), !!kid(n, 'accessibility_modifier'));
      case 'variable_declarator': return pattern(f(n, 'name'), f(n, 'type'), f(n, 'value'));
      case 'formal_parameters': return kids(n).filter(c => c.type !== 'required_parameter' && c.type !== 'optional_parameter').flatMap(c => pattern(c));
      case 'arrow_function': return f(n, 'parameter') ? pattern(f(n, 'parameter')) : [];
      case 'catch_clause': return f(n, 'parameter') ? pattern(f(n, 'parameter')) : [];
      case 'for_in_statement': return f(n, 'left') ? pattern(f(n, 'left')) : [];
      case 'public_field_definition': case 'field_definition': return [{name: f(n, 'name') || f(n, 'property'), type: f(n, 'type'), value: f(n, 'value'), field: true, declared: true}];
      case 'property_signature': return [{name: f(n, 'name'), type: f(n, 'type'), field: true}];
      case 'assignment_expression': { const l = f(n, 'left'); return l.type === 'member_expression' && f(l, 'object').type === 'this' ? [{name: f(l, 'property'), value: f(n, 'right'), field: true}] : []; }
    }
    return [];
  },
  imports(root) {
    const out = [];
    for (const n of kids(root)) {
      const src = f(n, 'source');
      if (n.type === 'import_statement' && src) {
        const clause = kid(n, 'import_clause'), from = unquote(src.text); out.push({from, node: src});
        for (const c of clause ? kids(clause) : []) {
          if (c.type === 'identifier') out.push({from, name: 'default', as: c.text, node: c});
          else if (c.type === 'namespace_import') out.push({from, as: kids(c)[0].text, node: kids(c)[0], whole: true});
          else for (const s of kids(c)) if (s.type === 'import_specifier') { const a = f(s, 'name'); out.push({from, name: a.text, as: (f(s, 'alias') || a).text, node: a}); }
        }
      } else if (n.type === 'export_statement' && src) {
        const from = unquote(src.text), clause = kid(n, 'export_clause'), ns = kid(n, 'namespace_export'); out.push({from, node: src, star: !clause && !ns});
        if (ns) out.push({from, as: kids(ns)[0].text, node: kids(ns)[0], whole: true, silent: true});
        for (const s of clause ? kids(clause).filter(c => c.type === 'export_specifier') : []) { const a = f(s, 'name'); out.push({from, name: a.text, as: (f(s, 'alias') || a).text, node: a, again: true}); }
      }
    }
    for (const d of root.descendantsOfType('variable_declarator')) {
      let v = f(d, 'value'), part = null; if (v && v.type === 'member_expression') { part = f(v, 'property'); v = f(v, 'object'); }
      const from = required(v); if (from === null) {
        /* `require('express')()` and `require('express').Router()`: the module is brought in, only what it made gets a name. */
        let c = v; while (c && required(c) === null) c = /^(call|member)_expression$/.test(c.type) ? f(c, c.type === 'call_expression' ? 'function' : 'object') : null; if (c) out.push({from: required(c), node: kid(f(c, 'arguments'), 'string')}); continue;
      }
      const id = f(d, 'name'); out.push({from, node: kid(f(v, 'arguments'), 'string')});
      if (part) { if (id.type === 'identifier') out.push({from, name: part.text, as: id.text, node: part}); }
      else if (id.type === 'identifier') out.push({from, as: id.text, node: id, whole: true, silent: true});
      else for (const c of kids(id)) if (/shorthand/.test(c.type)) out.push({from, name: c.text, as: c.text, node: c});
    }
    return out;
  },
  /* CommonJS: what module.exports is, and what is put on it. */
  commonjs(root) {
    const out = {main: null, names: new Map(), object: null};
    const isMain = l => l.text === 'module.exports' || l.text === 'exports';
    for (const s of kids(root)) for (const n of s.type === 'expression_statement' ? kids(s) : /declaration$/.test(s.type) ? kids(s).filter(c => c.type === 'variable_declarator') : []) {
      let v = n, main = false, own = null; const names = [];
      for (;;) {
        if (v && v.type === 'variable_declarator') { own = f(v, 'name').text; v = f(v, 'value'); continue; }
        if (!v || v.type !== 'assignment_expression') break;
        const l = f(v, 'left'); if (isMain(l)) main = main || l.text === 'module.exports'; else if (l.type === 'member_expression' && isMain(f(l, 'object'))) names.push(f(l, 'property').text);
        v = f(v, 'right');
      }
      if (!v) continue;
      for (const x of names) if (!out.names.has(x)) out.names.set(x, v);
      if (main && v.type === 'object') {
        out.object = own;
        for (const c of kids(v)) { if (c.type === 'shorthand_property_identifier') out.names.set(c.text, c); else if (c.type === 'pair' && f(c, 'value')) out.names.set(f(c, 'key').text.replace(/['"]/g, ''), f(c, 'value')); else if (c.type === 'method_definition') out.names.set(f(c, 'name').text, c); }
      } else if (main) out.main = v;
    }
    return out;
  },
  required,
  /* A property of an object literal: {name: value} */
  property(v, id) {
    while (v && /^(as_expression|satisfies_expression|parenthesized_expression)$/.test(v.type)) v = kids(v)[0];
    if (!v || v.type !== 'object') return null;
    for (const c of kids(v)) { if (c.type === 'shorthand_property_identifier' && c.text === id) return {node: c, name: c}; if (c.type === 'pair' && f(c, 'key').text === id) return {node: c, name: f(c, 'value').type === 'identifier' ? f(c, 'value') : null}; if (c.type === 'method_definition' && f(c, 'name').text === id) return {node: c}; }
    return null;
  },
  /* X.name = value at the top of a file */
  attached: root => kids(root).filter(s => s.type === 'expression_statement').map(s => kids(s)[0]).filter(n => n && n.type === 'assignment_expression' && f(n, 'left').type === 'member_expression' && f(f(n, 'left'), 'object').type === 'identifier').map(n => ({on: f(f(n, 'left'), 'object').text, name: f(f(n, 'left'), 'property').text, value: f(n, 'right'), node: n})),
  exportNames(root) {
    const out = new Map();
    for (const n of kids(root)) if (n.type === 'export_statement' && !f(n, 'source')) { const c = kid(n, 'export_clause'); if (c) for (const s of kids(c)) if (f(s, 'alias')) out.set(f(s, 'alias').text, f(s, 'name').text); }
    return out;
  },
  exportsDefault(root) {
    for (const n of kids(root)) if (n.type === 'export_statement' && /^export\s+default\b/.test(n.text.slice(0, 20))) {
      const d = f(n, 'declaration'), v = f(n, 'value'); if (d && f(d, 'name')) return f(d, 'name').text; if (v && v.type === 'identifier') return v.text;
    }
    return null;
  },
};
function pattern(p, type, value, field) {
  if (!p) return [];
  if (/^(identifier|shorthand_property_identifier_pattern)$/.test(p.type)) return [{name: p, type, value, field}];
  if (p.type === 'assignment_pattern') return pattern(f(p, 'left'), type, value);
  if (/pattern/.test(p.type)) return kids(p).flatMap(c => pattern(c.type === 'pair_pattern' ? f(c, 'value') : c));
  return [];
}
const ts = {...js, ext: ['ts', 'mts', 'cts'], grammar: 'typescript'}, tsx = {...js, ext: ['tsx'], grammar: 'tsx'};

/* ------------------------------------------------ Python */

const python = {
  ext: ['py', 'pyi'], grammar: 'python', family: 'python', hash: true, comments: ['comment'],
  keywords: 'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield None True False match case',
  through: ['decorated_definition'],
  defs(n) {
    if (n.type === 'class_definition') return {kind: 'class', name: f(n, 'name'), body: f(n, 'body')};
    if (n.type === 'function_definition') {
      const p = n.parent, marks = p && p.type === 'decorated_definition' ? kids(p).filter(c => c.type === 'decorator').map(c => c.text) : [];
      return {kind: 'function', name: f(n, 'name'), body: f(n, 'body'), returns: f(n, 'return_type'), property: marks.some(m => /property\b/.test(m)), minor: marks.some(m => /\.(setter|deleter)|overload/.test(m)), fixed: marks.some(m => /staticmethod/.test(m)), selfName: firstParam(n), ofClass: marks.some(m => /classmethod/.test(m))};
    }
    return null;
  },
  bases: n => f(n, 'superclasses') ? kids(f(n, 'superclasses')).filter(c => c.type !== 'keyword_argument' && c.type !== 'comment') : [],
  docstring(n) { const b = f(n, 'body') || n, s = kids(b).find(c => c.type !== 'comment'), t = s && s.type === 'expression_statement' && kids(s)[0]; return t && t.type === 'string' ? t.text.replace(/^[a-zA-Z]*("""|'''|"|')|("""|'''|"|')$/g, '') : null; },
  norm(n, L) {
    switch (n.type) {
      case 'identifier': return name(n);
      case 'attribute': return member(L.norm(f(n, 'object'), L) || {t: 'other', node: f(n, 'object')}, f(n, 'attribute'));
      case 'call': { const fn = f(n, 'function'); return fn.type === 'identifier' && fn.text === 'super' ? SUPER : call(L.norm(fn, L)); }
      case 'await': case 'parenthesized_expression': return unwrap(n, L);
      case 'dotted_name': return kids(n).slice(1).reduce((o, c) => member(o, c), name(kids(n)[0]));
    }
    return null;
  },
  skip: n => n.type === 'keyword_argument' ? f(n, 'name') : null,
  decls(n) {
    const names = (p, more = {}) => !p ? [] : p.type === 'identifier' ? [{name: p, ...more}] : p.type === 'as_pattern_target' ? kids(p).flatMap(c => names(c, more)) : /pattern|tuple|list|splat/.test(p.type) ? kids(p).flatMap(c => names(c)) : [];
    switch (n.type) {
      case 'typed_parameter': return names(kids(n)[0], {type: f(n, 'type')});
      case 'typed_default_parameter': return names(f(n, 'name'), {type: f(n, 'type')});
      case 'default_parameter': return names(f(n, 'name'));
      case 'parameters': case 'lambda_parameters': return kids(n).flatMap(c => names(c));
      case 'for_statement': case 'for_in_clause': return names(f(n, 'left'));
      case 'named_expression': return names(f(n, 'name'), {value: f(n, 'value')});
      case 'as_pattern': return names(f(n, 'alias'), {value: kids(n)[0]});
      case 'assignment': {
        const l = f(n, 'left'), more = {type: f(n, 'type'), value: f(n, 'right')};
        if (l.type === 'attribute' && f(l, 'object').type === 'identifier') return [{name: f(l, 'attribute'), ...more, field: true, on: f(l, 'object').text}];
        return names(l, more);
      }
    }
    return [];
  },
  imports(root) {
    const out = [];
    for (const n of root.descendantsOfType(['import_statement', 'import_from_statement'])) {
      const local = inDefinition(n);
      if (n.type === 'import_statement') {
        for (const c of kids(n)) { const a = c.type === 'aliased_import' ? f(c, 'name') : c; out.push({from: a.text, as: c === a ? null : f(c, 'alias').text, node: a, whole: true, dotted: c === a, local}); }
        continue;
      }
      const m = f(n, 'module_name'), from = m.text; out.push({from, node: m, star: !!kid(n, 'wildcard_import'), local});
      for (const c of kids(n)) {
        if (c.id === m.id) continue;
        const a = c.type === 'aliased_import' ? f(c, 'name') : c.type === 'dotted_name' ? c : null;
        if (a) out.push({from, name: a.text, as: c === a ? a.text : f(c, 'alias').text, node: a, again: true, local});
      }
    }
    return out;
  },
};
function firstParam(n) { const p = f(n, 'parameters'), c = p && kids(p)[0]; return c ? (c.type === 'identifier' ? c.text : (kids(c)[0] || {}).text) : null; }
function inDefinition(n) { for (n = n.parent; n; n = n.parent) if (/function_definition|class_definition/.test(n.type)) return true; return false; }

/* ------------------------------------------------ Java, Kotlin, C#, PHP, Swift */

const java = {
  ext: ['java'], grammar: 'java', family: 'c', comments: ['line_comment', 'block_comment'], scope: 'package', implicitThis: true,
  keywords: 'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long native new package private protected public record return sealed permits short static strictfp super switch synchronized this throw throws transient try var void volatile while yield null true false',
  through: ['enum_body_declarations'],
  defs(n) {
    const b = {name: f(n, 'name'), body: f(n, 'body')};
    switch (n.type) {
      case 'class_declaration': return {kind: 'class', ...b};
      case 'record_declaration': return {kind: 'class', native: 'record', ...b};
      case 'interface_declaration': return {kind: 'interface', ...b};
      case 'annotation_type_declaration': return {kind: 'interface', native: 'annotation', ...b};
      case 'enum_declaration': return {kind: 'enum', ...b};
      case 'method_declaration': return {kind: 'method', ...b, returns: f(n, 'type')};
      case 'constructor_declaration': case 'compact_constructor_declaration': return {kind: 'method', native: 'constructor', ...b};
    }
    return null;
  },
  bases: n => ['superclass', 'super_interfaces', 'extends_interfaces'].flatMap(t => { const c = kid(n, t); return c ? kids(c).flatMap(x => x.type === 'type_list' ? kids(x) : [x]) : []; }).map(t => t.type === 'generic_type' ? kids(t)[0] : t),
  norm(n, L) {
    switch (n.type) {
      case 'identifier': case 'type_identifier': return name(n);
      case 'field_access': return member(L.norm(f(n, 'object'), L) || {t: 'other', node: f(n, 'object')}, f(n, 'field'));
      case 'scoped_type_identifier': case 'scoped_identifier': { const k = kids(n); return member(L.norm(k[0], L), last(k)); }
      case 'method_invocation': { const o = f(n, 'object'), id = f(n, 'name'); return call(o ? member(L.norm(o, L) || {t: 'other', node: o}, id) : name(id)); }
      case 'method_reference': { const k = kids(n); return k.length > 1 ? member(L.norm(k[0], L), last(k)) : null; }
      case 'object_creation_expression': return make(f(n, 'type'));
      case 'this': return SELF; case 'super': return SUPER;
      case 'parenthesized_expression': return unwrap(n, L);
      case 'cast_expression': return make(f(n, 'type')) && {t: 'as', type: f(n, 'type')};
    }
    return null;
  },
  skip: n => n.type === 'element_value_pair' ? f(n, 'key') : null,
  decls(n) {
    switch (n.type) {
      case 'formal_parameter': case 'enhanced_for_statement': case 'resource': { const id = f(n, 'name'); return id ? [{name: id, type: f(n, 'type'), value: f(n, 'value')}] : []; }
      case 'catch_formal_parameter': return [{name: f(n, 'name')}];
      case 'inferred_parameters': return kids(n).map(name => ({name}));
      case 'lambda_expression': { const p = f(n, 'parameters'); return p && p.type === 'identifier' ? [{name: p}] : []; }
      case 'instanceof_expression': return f(n, 'name') ? [{name: f(n, 'name'), type: f(n, 'right')}] : [];
      case 'local_variable_declaration': case 'field_declaration': case 'constant_declaration':
        return kids(n).filter(c => c.type === 'variable_declarator').map(d => ({name: f(d, 'name'), type: f(n, 'type').text === 'var' ? null : f(n, 'type'), value: f(d, 'value'), field: n.type !== 'local_variable_declaration'}));
    }
    return [];
  },
  package(root) { const p = kid(root, 'package_declaration'); return p ? last(kids(p)).text : ''; },
  imports: root => kids(root).filter(n => n.type === 'import_declaration').map(n => {
    const p = kids(n).find(c => /identifier/.test(c.type)), t = p.text, i = t.lastIndexOf('.'), all = !!kid(n, 'asterisk');
    return all ? {qual: t, star: true, node: p} : {qual: t, as: t.slice(i + 1), node: last(kids(p)) || p};
  }),
};

const kotlin = {
  ext: ['kt', 'kts'], grammar: 'kotlin', family: 'c', comments: ['line_comment', 'multiline_comment'], scope: 'package', implicitThis: true, strings: '"""',
  keywords: 'abstract actual as break by catch class companion const constructor continue crossinline data do else enum expect external false final finally for fun get if import in infix init inline inner interface internal is lateinit null object open operator out override package private protected public reified return sealed set super suspend tailrec this throw true try typealias val var vararg when where while',
  through: ['companion_object'],
  body: n => kid(n, 'class_body', 'enum_class_body'),
  defs(n) {
    switch (n.type) {
      case 'class_declaration': { const h = n.text.slice(0, 300).split('{')[0], k = /\benum\s+class\b/.test(h) ? 'enum' : /(^|\s)interface\s/.test(h) ? 'interface' : 'class'; return {kind: k, native: k === 'class' && /\bdata\s+class\b/.test(h) ? 'data class' : null, name: kid(n, 'type_identifier'), body: kid(n, 'class_body', 'enum_class_body')}; }
      case 'object_declaration': return {kind: 'class', native: 'object', name: kid(n, 'type_identifier'), body: kid(n, 'class_body')};
      case 'function_declaration': {
        const k = kids(n), i = k.findIndex(c => c.type === 'function_value_parameters'), r = k[i + 1], on = k.findIndex(c => c.type === 'simple_identifier'), recv = k.slice(0, on).find(c => c.type === 'user_type');
        return {kind: 'function', name: k[on], body: kid(n, 'function_body'), returns: r && /type/.test(r.type) ? r : null, receiver: recv || null};
      }
      case 'type_alias': return {kind: 'type', name: kid(n, 'type_identifier'), small: true};
    }
    return null;
  },
  bases: n => kids(n).filter(c => c.type === 'delegation_specifier').map(c => c.descendantsOfType('type_identifier')[0]).filter(Boolean),
  norm(n, L) {
    switch (n.type) {
      case 'simple_identifier': case 'type_identifier': return name(n);
      case 'navigation_expression': { const k = kids(n), s = last(k), id = kid(s, 'simple_identifier'); return id ? member(L.norm(k[0], L) || {t: 'other', node: k[0]}, id) : null; }
      case 'call_expression': return call(L.norm(kids(n)[0], L));
      case 'callable_reference': { const k = kids(n); return k.length > 1 ? member(L.norm(k[0], L), last(k)) : null; }
      case 'constructor_invocation': return null;
      case 'this_expression': return SELF; case 'super_expression': return SUPER;
      case 'parenthesized_expression': case 'postfix_expression': return unwrap(n, L);
    }
    return null;
  },
  skip: n => n.type === 'value_argument' && kids(n).length > 1 && kids(n)[0].type === 'simple_identifier' ? kids(n)[0] : null,
  decls(n) {
    const type = n => kids(n).find(c => /type$/.test(c.type));
    switch (n.type) {
      case 'parameter': case 'class_parameter': case 'lambda_parameters': case 'variable_declaration': {
        if (n.type === 'variable_declaration' && n.parent && n.parent.type === 'property_declaration') return [];
        if (n.type === 'lambda_parameters') return kids(n).filter(c => c.type === 'simple_identifier').map(name => ({name}));
        return [{name: kid(n, 'simple_identifier'), type: type(n), field: n.type === 'class_parameter'}].filter(d => d.name);
      }
      case 'property_declaration': {
        const v = kid(n, 'variable_declaration'); if (!v) return [];
        const k = kids(n), after = k.slice(k.findIndex(c => c.id === v.id) + 1).find(c => /expression|identifier|literal/.test(c.type));
        return [{name: kid(v, 'simple_identifier'), type: type(v), value: after, field: n.parent && /class_body/.test(n.parent.type)}];
      }
    }
    return [];
  },
  package(root) { const p = kid(root, 'package_header'); return p ? kids(p)[0].text : ''; },
  imports: root => root.descendantsOfType('import_header').map(n => {
    const p = kids(n)[0], t = p.text, alias = kid(n, 'import_alias');
    return kid(n, 'wildcard_import') ? {qual: t, star: true, node: p} : {qual: t, as: alias ? kids(alias)[0].text : t.slice(t.lastIndexOf('.') + 1), node: last(kids(p)) || p};
  }),
};

const csharp = {
  ext: ['cs'], grammar: 'c_sharp', family: 'c', comments: ['comment'], scope: 'global', implicitThis: true, strings: '',
  keywords: 'abstract as async await base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach get global goto if implicit in init int interface internal is lock long namespace new null object operator out override params partial private protected public readonly record ref required return sbyte sealed set short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using var virtual void volatile when where while with yield',
  through: ['namespace_declaration', 'file_scoped_namespace_declaration', 'declaration_list'],
  defs(n) {
    const b = {name: f(n, 'name'), body: f(n, 'body')};
    switch (n.type) {
      case 'class_declaration': return {kind: 'class', ...b};
      case 'struct_declaration': return {kind: 'class', native: 'struct', ...b};
      case 'record_declaration': case 'record_struct_declaration': return {kind: 'class', native: 'record', ...b};
      case 'interface_declaration': return {kind: 'interface', ...b};
      case 'enum_declaration': return {kind: 'enum', ...b};
      case 'method_declaration': return {kind: 'method', ...b, returns: f(n, 'type') || f(n, 'returns')};
      case 'constructor_declaration': return {kind: 'method', native: 'constructor', ...b};
      case 'property_declaration': return n.endPosition.row - n.startPosition.row > 3 ? {kind: 'method', native: 'property', name: f(n, 'name'), body: f(n, 'accessors'), returns: f(n, 'type'), property: true} : null;
      case 'local_function_statement': return {kind: 'function', ...b, returns: f(n, 'type')};
    }
    return null;
  },
  bases: n => { const b = f(n, 'bases') || kid(n, 'base_list'); return b ? kids(b).map(t => t.type === 'primary_constructor_base_type' ? kids(t)[0] : t).filter(t => t && t.type !== 'argument_list').map(t => t.type === 'generic_name' ? kids(t)[0] : t) : []; },
  norm(n, L) {
    switch (n.type) {
      case 'identifier': return name(n);
      case 'generic_name': return name(kids(n)[0]);
      case 'member_access_expression': { const id = f(n, 'name'); return member(L.norm(f(n, 'expression'), L) || {t: 'other', node: f(n, 'expression')}, id.type === 'generic_name' ? kids(id)[0] : id); }
      case 'qualified_name': { const k = kids(n); return member(L.norm(k[0], L), last(k)); }
      case 'invocation_expression': return call(L.norm(f(n, 'function'), L));
      case 'object_creation_expression': return make(f(n, 'type'));
      case 'this_expression': case 'this': return SELF; case 'base_expression': case 'base': return SUPER;
      case 'await_expression': case 'parenthesized_expression': return unwrap(n, L);
    }
    return null;
  },
  skip: n => n.type === 'name_colon' || n.type === 'name_equals' ? kids(n)[0] : null,
  decls(n) {
    switch (n.type) {
      case 'parameter': return f(n, 'name') ? [{name: f(n, 'name'), type: f(n, 'type'), field: !!(n.parent && n.parent.parent && /^(class|record|struct)_declaration$/.test(n.parent.parent.type))}] : [];
      case 'variable_declaration': return kids(n).filter(c => c.type === 'variable_declarator').map(d => { const v = kid(d, 'equals_value_clause'); return {name: kids(d)[0], type: f(n, 'type').type === 'implicit_type' ? null : f(n, 'type'), value: v ? kids(v)[0] : kids(d)[1], field: n.parent && n.parent.type === 'field_declaration'}; });
      case 'property_declaration': return [{name: f(n, 'name'), type: f(n, 'type'), field: true}];
      case 'foreach_statement': case 'for_each_statement': { const l = f(n, 'left'); return l && l.type === 'identifier' ? [{name: l, type: f(n, 'type') && f(n, 'type').type !== 'implicit_type' ? f(n, 'type') : null}] : []; }
      case 'declaration_pattern': case 'declaration_expression': { const k = kids(n); return k[1] && k[1].type === 'identifier' ? [{name: k[1], type: k[0].type === 'implicit_type' ? null : k[0]}] : []; }
      case 'catch_declaration': return f(n, 'name') ? [{name: f(n, 'name'), type: f(n, 'type')}] : [];
      case 'lambda_expression': { const p = f(n, 'parameters'); return p && p.type !== 'parameter_list' ? [{name: p.type === 'identifier' ? p : kids(p)[0] || p}] : []; }
    }
    return [];
  },
  imports: () => [],
};

const php = {
  ext: ['php'], grammar: 'php', family: 'c', hash: true, comments: ['comment'], scope: 'global',
  keywords: 'abstract and array as break callable case catch class clone const continue declare default do echo else elseif empty enum extends final finally fn for foreach function global goto if implements include include_once instanceof insteadof interface isset list match namespace new null or print private protected public readonly require require_once return self static switch throw trait true false try unset use var while xor yield',
  through: ['namespace_definition', 'compound_statement'],
  defs(n) {
    const b = {name: f(n, 'name'), body: f(n, 'body')};
    switch (n.type) {
      case 'class_declaration': return {kind: 'class', ...b};
      case 'trait_declaration': return {kind: 'class', native: 'trait', ...b};
      case 'interface_declaration': return {kind: 'interface', ...b};
      case 'enum_declaration': return {kind: 'enum', ...b};
      case 'method_declaration': return {kind: 'method', ...b, returns: f(n, 'return_type')};
      case 'function_definition': return {kind: 'function', ...b, returns: f(n, 'return_type')};
    }
    return null;
  },
  bases: n => ['base_clause', 'class_interface_clause'].flatMap(t => { const c = kid(n, t); return c ? kids(c) : []; }),
  norm(n, L) {
    switch (n.type) {
      case 'name': return name(n);
      case 'qualified_name': return name(last(kids(n)));
      case 'variable_name': return n.text === '$this' ? SELF : name(n);
      case 'relative_scope': return n.text === 'parent' ? SUPER : SELF;
      case 'member_access_expression': case 'nullsafe_member_access_expression': return member(L.norm(f(n, 'object'), L) || {t: 'other', node: f(n, 'object')}, f(n, 'name'));
      case 'member_call_expression': case 'nullsafe_member_call_expression': return call(member(L.norm(f(n, 'object'), L) || {t: 'other', node: f(n, 'object')}, f(n, 'name')));
      case 'scoped_call_expression': return call(member(L.norm(f(n, 'scope'), L) || {t: 'other', node: f(n, 'scope')}, f(n, 'name')));
      case 'class_constant_access_expression': { const k = kids(n); return member(L.norm(k[0], L), last(k)); }
      case 'object_creation_expression': return make(kids(n)[0]);
      case 'function_call_expression': return call(L.norm(f(n, 'function'), L));
      case 'parenthesized_expression': return unwrap(n, L);
    }
    return null;
  },
  decls(n) {
    switch (n.type) {
      case 'simple_parameter': case 'property_promotion_parameter': return [{name: f(n, 'name'), type: f(n, 'type')}, ...(n.type === 'property_promotion_parameter' ? [{name: f(n, 'name'), type: f(n, 'type'), field: true}] : [])];
      case 'assignment_expression': {
        const l = f(n, 'left'); if (l.type === 'variable_name') return [{name: l, value: f(n, 'right')}];
        return l.type === 'member_access_expression' && f(l, 'object').text === '$this' ? [{name: f(l, 'name'), value: f(n, 'right'), field: true}] : [];
      }
      case 'property_declaration': return kids(n).filter(c => c.type === 'property_element').map(c => ({name: kids(c)[0], type: f(n, 'type'), field: true}));
      case 'const_declaration': return kids(n).filter(c => c.type === 'const_element').map(c => ({name: kids(c)[0], field: true}));
      case 'foreach_statement': return kids(n).filter(c => c.type === 'variable_name').map(name => ({name}));
      case 'catch_clause': return f(n, 'name') ? [{name: f(n, 'name')}] : [];
    }
    return [];
  },
  fieldName: s => s.replace(/^\$/, ''),
  imports: root => root.descendantsOfType('namespace_use_clause').map(n => { const p = kids(n)[0], t = p.text, al = kid(n, 'namespace_aliasing_clause'), i = t.lastIndexOf('\\'); return {global: t.slice(i + 1), as: al ? last(kids(al)).text : t.slice(i + 1), node: last(kids(p)) || p}; }),
};

const swift = {
  ext: ['swift'], grammar: 'swift', family: 'c', comments: ['comment', 'multiline_comment'], scope: 'global', implicitThis: true, strings: '"""',
  keywords: 'actor any as associatedtype async await break case catch class continue convenience default defer deinit do dynamic else enum extension fallthrough false fileprivate final for func get guard if import in indirect infix init inout internal is lazy let mutating nil nonisolated open operator optional override package postfix precedencegroup prefix private protocol public repeat required rethrows return self Self set some static struct subscript super switch throw throws true try typealias unowned var weak where while',
  through: [],
  defs(n) {
    switch (n.type) {
      case 'class_declaration': {
        const w = (n.text.slice(0, 400).match(/\b(class|struct|enum|extension|actor)\b/) || [])[1], id = f(n, 'name');
        if (w === 'extension') return {extends: id.type === 'user_type' ? kids(id)[0] : id, name: id, body: f(n, 'body')};
        return {kind: w === 'enum' ? 'enum' : 'class', native: w === 'struct' || w === 'actor' ? w : null, name: id, body: f(n, 'body')};
      }
      case 'protocol_declaration': return {kind: 'interface', native: 'protocol', name: f(n, 'name'), within: f(n, 'body')};
      case 'protocol_function_declaration': return f(n, 'name') && {kind: 'function', name: f(n, 'name'), returns: kids(n).filter(c => /user_type|optional_type/.test(c.type)).pop() || null};
      case 'function_declaration': return {kind: 'function', name: f(n, 'name'), body: f(n, 'body'), returns: kids(n).filter(c => /user_type|optional_type/.test(c.type)).pop() || null};
      case 'init_declaration': return {kind: 'method', native: 'initializer', name: null, label: 'init', body: f(n, 'body')};
      case 'property_declaration': { const c = f(n, 'computed_value') || kid(n, 'computed_property'); return c && n.endPosition.row - n.startPosition.row > 2 && patternName(n) ? {kind: 'method', native: 'property', name: patternName(n), body: c, property: true, returns: annotation(n)} : null; }
    }
    return null;
  },
  bases: n => kids(n).filter(c => c.type === 'inheritance_specifier').map(c => c.descendantsOfType('type_identifier')[0]).filter(Boolean),
  norm(n, L) {
    switch (n.type) {
      case 'simple_identifier': case 'type_identifier': return name(n);
      case 'navigation_expression': { const s = f(n, 'suffix'), id = s && (f(s, 'suffix') || kids(s)[0]), t = lastOf(f(n, 'target')); return id && id.type === 'simple_identifier' ? member(t && t.text === 'Self' ? SELF : L.norm(t, L) || {t: 'other', node: t}, id) : null; }
      case 'call_expression': return call(L.norm(lastOf(kids(n)[0]), L));
      case 'self_expression': return SELF; case 'super_expression': return SUPER;
      case 'try_expression': case 'await_expression': case 'optional_chain_expression': case 'postfix_expression': return unwrap(n, L);
    }
    return null;
  },
  skip: n => n.type === 'value_argument' ? f(n, 'name') : null,
  decls(n) {
    if (n.type === 'parameter') { const id = kids(n).filter(c => c.type === 'simple_identifier').pop(); return id ? [{name: id, type: kids(n).find(c => /type/.test(c.type))}] : []; }
    if (n.type === 'property_declaration') { const id = patternName(n); return id ? [{name: id, type: annotation(n), value: f(n, 'value'), field: n.parent && /class_body/.test(n.parent.type)}] : []; }
    if (n.type === 'lambda_parameter') return kids(n).filter(c => c.type === 'simple_identifier').map(name => ({name}));
    return [];
  },
  imports: () => [],
};
/* The grammar reads `!self.open` as (!self).open, and `1 + a.b` as (1 + a).b. What stands before the dot is only the last of it. With brackets it is a tuple, and stays whole. */
function lastOf(n) {
  while (n && (/^(additive_expression|multiplicative_expression|as_expression|check_expression|user_type)$/.test(n.type) || n.type === 'prefix_expression' && !n.text.startsWith('.'))) { const k = kids(n), last = k[k.length - 1]; if (!last || n.type === 'user_type' && k.length > 1) break; n = last; } return n;
}
function patternName(n) { const p = f(n, 'name'); return p && p.descendantsOfType('simple_identifier')[0] || null; }
function annotation(n) { const a = kid(n, 'type_annotation'); return a ? kids(a)[0] : null; }

/* ------------------------------------------------ Go, Rust, Ruby, C, C++ */

const go = {
  ext: ['go'], grammar: 'go', family: 'c', comments: ['comment'], scope: 'folder', strings: '`',
  keywords: 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false iota',
  through: ['type_declaration'],
  defs(n) {
    if (n.type === 'type_spec' || n.type === 'type_alias') { const t = f(n, 'type'), k = t && t.type; return {kind: k === 'interface_type' ? 'interface' : k === 'struct_type' ? 'class' : 'type', native: k === 'struct_type' ? 'struct' : null, name: f(n, 'name'), small: k !== 'struct_type' && k !== 'interface_type', open: true, within: k === 'interface_type' ? t : null}; }
    if (n.type === 'method_elem' || n.type === 'method_spec') return {kind: 'method', name: f(n, 'name'), returns: f(n, 'result')};
    if (n.type === 'function_declaration') return {kind: 'function', name: f(n, 'name'), body: f(n, 'body'), returns: f(n, 'result')};
    if (n.type === 'method_declaration') { const r = kids(f(n, 'receiver'))[0]; return {kind: 'method', name: f(n, 'name'), body: f(n, 'body'), returns: f(n, 'result'), owner: r && f(r, 'type') && f(r, 'type').descendantsOfType('type_identifier')[0] || null, selfName: r && f(r, 'name') ? f(r, 'name').text : null}; }
    return null;
  },
  bases: n => { const t = f(n, 'type'), l = t && t.type === 'struct_type' && kids(t)[0]; return l ? kids(l).filter(c => c.type === 'field_declaration' && !f(c, 'name') && f(c, 'type')).map(c => f(c, 'type').type === 'pointer_type' ? kids(f(c, 'type'))[0] : f(c, 'type')) : []; },
  norm(n, L) {
    switch (n.type) {
      case 'identifier': case 'type_identifier': case 'package_identifier': return name(n);
      case 'selector_expression': return member(L.norm(f(n, 'operand'), L) || {t: 'other', node: f(n, 'operand')}, f(n, 'field'));
      case 'qualified_type': return member(L.norm(f(n, 'package'), L), f(n, 'name'));
      case 'call_expression': return call(L.norm(f(n, 'function'), L));
      case 'composite_literal': return make(f(n, 'type'));
      case 'unary_expression': return f(n, 'operand') ? L.norm(f(n, 'operand'), L) : null;
      case 'parenthesized_expression': return unwrap(n, L);
      case 'type_assertion_expression': return {t: 'as', type: f(n, 'type')};
    }
    return null;
  },
  skip: n => n.type === 'keyed_element' ? kids(n)[0] : null,
  decls(n) {
    switch (n.type) {
      case 'parameter_declaration': case 'variadic_parameter_declaration': return kids(n).filter(c => c.type === 'identifier').map(name => ({name, type: f(n, 'type')}));
      case 'short_var_declaration': { const l = kids(f(n, 'left')), r = kids(f(n, 'right')); return l.filter(c => c.type === 'identifier').map((name, i) => ({name, value: r.length === l.length ? r[i] : i === 0 ? r[0] : null, ...(r.length === 1 && l.length > 1 && r[0].type === 'call_expression' ? {pick: {value: r[0], i}} : {})})); }
      case 'var_spec': case 'const_spec': { const v = f(n, 'value'), e = v ? kids(v) : []; return kids(n).filter(c => c.type === 'identifier').map((name, i) => ({name, type: f(n, 'type'), value: e[i]})); }
      case 'range_clause': return f(n, 'left') ? kids(f(n, 'left')).filter(c => c.type === 'identifier').map(name => ({name})) : [];
      case 'field_declaration': return kids(n).filter(c => c.type === 'field_identifier').map(name => ({name, type: f(n, 'type'), field: true}));
    }
    return [];
  },
  imports: root => root.descendantsOfType('import_spec').map(n => { const p = f(n, 'path'), t = unquote(p.text), as = f(n, 'name'); return {folder: t, as: as ? as.text : t.replace(/\/v\d+$/, '').split('/').pop(), node: p}; }),
};

/* What is inside the brackets of a macro, such as assert!(cart.total() > 0), comes from the parser as loose words and brackets. Here the
   dots, colons and brackets between them are read again, so that `total` there is the method of cart and not whatever else has that name. */
const between = (a, b) => a.table.text.slice(a.endIndex, b.startIndex).replace(/\s+/g, ''), WORD = /^(identifier|self|super|crate)$/;
/* The inputs of closures written in there, `|row| row.id`: each name with the place from which it stands for that input. */
function given(p) {
  if (p.given) return p.given; const k = kids(p), out = p.given = new Map(); if (!/\|/.test(p.text)) return out;
  for (let i = 0; i < k.length; i++) {
    const gap = i ? between(k[i - 1], k[i]) : p.table.text.slice(p.startIndex + 1, k[i].startIndex).trim(), open = /(^|[^|])\|&*(mut)?$/.test(gap) ; if (!open) continue;
    /* What stands between the two bars: names, or brackets around names. */
    let e = i; while (e + 1 < k.length && /^,&*(mut)?$/.test(between(k[e], k[e + 1]))) e++; if (e + 1 < k.length ? !/^(\||:(?!:))/.test(between(k[e], k[e + 1])) : !/^\s*\|/.test(p.table.text.slice(k[e].endIndex, p.endIndex))) continue;
    for (let q = i; q <= e; q++) for (const c of k[q].type === 'token_tree' ? k[q].descendantsOfType('identifier') : [k[q]]) if (c.type === 'identifier' && /^[a-z_]/.test(c.text) && !out.has(c.text)) out.set(c.text, c.startIndex);
    i = e;
  }
  return out;
}
const isGiven = n => { for (let p = n.parent; p && p.type === 'token_tree'; p = p.parent) { const at = given(p).get(n.text); if (at !== undefined && at <= n.startIndex) return true; } return false; };
function loose(n) {
  const p = n.parent, all = kids(p); if (!p.at) p.at = new Map(all.map((c, i) => [c.id, i]));
  const chain = (i, before = false) => {
    const e = all[i], gap = i ? between(all[i - 1], e) : '';
    if (e.type === 'token_tree') { const c = i && !gap && e.text[0] === '(' && WORD.test(all[i - 1].type) ? chain(i - 1) : null; return call(c) || {t: 'other', node: e}; }
    if (e.type === 'metavariable' && e.text === '$crate') return {t: 'crate'};
    if (!WORD.test(e.type)) return {t: 'other', node: e};
    if (i && /^\??\.(await\??\.)?$/.test(gap)) return member(chain(i - 1), e);
    if (i && /^(<.*>)?::$/.test(gap)) return WORD.test(all[i - 1].type) || all[i - 1].type === 'metavariable' ? member(route(chain(i - 1, true)), e) : {t: 'other', node: e};
    return e.type === 'identifier' ? !before && isGiven(e) ? {t: 'other', node: e} : name(e) : rust.norm(e, rust);
  };
  const i = p.at.get(n.id), next = all[i + 1], after = next ? between(n, next) : '', x = chain(i);
  if (/^:(?!:)/.test(after) && p.text[0] === '{' && x.t === 'name') return null;      /* the name of a field that is filled in */
  return next && !after && next.type === 'token_tree' && next.text[0] === '(' ? call(x) : x.t === 'other' ? null : x;
}

/* What stands before `::` is a module or a type, never a variable with the same name. */
const route = x => x && x.t === 'name' ? {...x, route: true} : x;
const rust = {
  ext: ['rs'], grammar: 'rust', family: 'c', comments: ['line_comment', 'block_comment'], scope: 'folder', noChar: true,
  keywords: 'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type union unsafe use where while',
  through: [],
  defs(n) {
    const b = {name: f(n, 'name'), body: f(n, 'body')};
    switch (n.type) {
      case 'struct_item': case 'union_item': return {kind: 'class', native: 'struct', name: b.name};
      case 'enum_item': return {kind: 'enum', name: b.name};
      case 'trait_item': return {kind: 'interface', native: 'trait', ...b};
      case 'impl_item': { const t = f(n, 'type'), id = t && (/^type_identifier$/.test(t.type) ? t : t.descendantsOfType('type_identifier').find(Boolean)); return id ? {extends: id, name: t, body: b.body, bases: f(n, 'trait') ? [f(n, 'trait')] : []} : null; }
      case 'function_item': case 'function_signature_item': return {kind: 'function', ...b, returns: f(n, 'return_type'), selfName: 'self'};
      case 'mod_item': return b.body ? {kind: 'module', ...b} : null;
      case 'macro_definition': return {kind: 'function', native: 'macro', name: b.name};
      case 'type_item': return {kind: 'type', name: b.name, small: true};
    }
    return null;
  },
  bases: () => [],
  norm(n, L) {
    switch (n.type) {
      case 'identifier': return n.parent.type === 'token_tree' ? loose(n) : name(n);
      case 'type_identifier': return n.text === 'Self' ? SELF : name(n);
      case 'self': return SELF; case 'crate': return {t: 'crate'}; case 'super': return {t: 'above', at: n};
      case 'field_expression': return member(L.norm(f(n, 'value'), L) || {t: 'other', node: f(n, 'value')}, f(n, 'field'));
      case 'scoped_identifier': case 'scoped_type_identifier': return f(n, 'path') ? member(route(L.norm(f(n, 'path'), L)) || {t: 'other', node: f(n, 'path')}, f(n, 'name')) : route(name(f(n, 'name')));
      case 'generic_type': return L.norm(f(n, 'type'), L);
      case 'generic_function': return L.norm(f(n, 'function'), L);
      case 'call_expression': return call(L.norm(f(n, 'function'), L));
      case 'macro_invocation': return call(L.norm(f(n, 'macro'), L));
      case 'struct_expression': return make(f(n, 'name'));
      case 'reference_expression': case 'try_expression': case 'await_expression': case 'parenthesized_expression': case 'unary_expression': return unwrap(n, L);
    }
    return null;
  },
  decls(n) {
    /* `Some(x)` and `Ok(x)` give what is in it, so x has the type that the value has without them. A name with a capital is a constant. */
    const names = (p, more = {}) => {
      if (!p) return []; if (p.type === 'identifier' || p.type === 'shorthand_field_identifier') return /^[A-Z]/.test(p.text) ? [] : [{name: p, ...more}]; if (!/pattern/.test(p.type)) return [];
      const t = p.type === 'tuple_struct_pattern' ? f(p, 'type') : null, in1 = kids(p).filter(c => !(t && c.id === t.id) && !/specifier/.test(c.type)), same = in1.length === 1 && (t ? /^(Some|Ok)$/.test(t.text) : /^(mut|ref|reference|match)_pattern$/.test(p.type));
      if (p.type === 'struct_pattern') return in1.filter(c => c.type === 'field_pattern').flatMap(c => { const n = f(c, 'name'), q = f(c, 'pattern'); return names(q || n, {pick: {of: f(p, 'type'), field: n.text}}); });
      if (p.type === 'tuple_pattern' && (more.type || more.value) && !more.pick) { let i = 0, at = 0; const text = p.text; return kids(p).flatMap(c => { const a = c.startIndex - p.startIndex; i += text.slice(at, a).split(',').length - 1; if (c.type === 'remaining_field_pattern' || /\.\./.test(text.slice(at, a))) i = NaN; at = c.endIndex - p.startIndex; return names(c, {...more, pick: {i}}); }); }
      return p.type === 'match_pattern' ? names(in1[0], more) : in1.flatMap(c => names(c, same ? more : {}));
    };
    switch (n.type) {
      case 'parameter': return names(f(n, 'pattern'), {type: f(n, 'type')});
      case 'let_declaration': return names(f(n, 'pattern'), {type: f(n, 'type'), value: f(n, 'value')});
      case 'closure_parameters': return kids(n).flatMap(c => names(c));
      case 'for_expression': return names(f(n, 'pattern'));
      case 'match_arm': return names(f(n, 'pattern'), {value: f(n.parent.parent, 'value')});
      case 'let_condition': return names(f(n, 'pattern'), {value: f(n, 'value')});
      case 'const_item': case 'static_item': return [{name: f(n, 'name'), type: f(n, 'type')}];
      case 'field_declaration': return [{name: f(n, 'name'), type: f(n, 'type'), field: true}];
    }
    return [];
  },
  /* From where to where in the file the names of a declaration stand for it. */
  reach(n) {
    const up = re => { let p = n.parent; while (p && !re.test(p.type)) p = p.parent; return p; }; const all = [0, Infinity];
    switch (n.type) {
      case 'let_declaration': return [n.endIndex, (up(/^(block|source_file)$/) || {endIndex: Infinity}).endIndex];
      case 'const_item': case 'static_item': { const b = up(/^(block|declaration_list|source_file)$/); return b ? [b.startIndex, b.endIndex] : all; }
      case 'for_expression': return [f(n, 'body').startIndex, n.endIndex];
      case 'match_arm': return [(kids(f(n, 'pattern'))[0] || f(n, 'pattern')).endIndex, n.endIndex];
      case 'let_condition': { const p = up(/^(if_expression|while_expression|match_arm|block)$/); if (!p) return all; const yes = p.type === 'if_expression' && f(p, 'consequence'); return [n.endIndex, (yes || p).endIndex]; }
      default: { const p = up(/^(function_item|function_signature_item|closure_expression)$/); if (!p) return all; const b = f(p, 'body'); return [b ? b.startIndex : p.startIndex, p.endIndex]; }
    }
  },
  imports(root) {
    const out = [];
    const walk = (n, path) => {
      if (!n) return;
      if (n.type === 'use_list') return kids(n).forEach(c => walk(c, path));
      if (n.type === 'scoped_use_list') return walk(f(n, 'list'), path.concat(f(n, 'path') ? f(n, 'path').text.split('::') : []));
      if (n.type === 'use_wildcard') return void out.push({rust: path.concat(kids(n)[0] ? kids(n)[0].text.split('::') : []), star: true, node: last(kids(kids(n)[0] || n)) || n});
      const al = n.type === 'use_as_clause' ? f(n, 'alias') : null, p = al ? f(n, 'path') : n;
      const parts = path.concat(p.text.split('::')); if (last(parts) === 'self') parts.pop();
      out.push({rust: parts, as: al ? al.text : last(parts), node: f(p, 'name') || p});
    };
    for (const n of root.descendantsOfType('use_declaration')) walk(f(n, 'argument'), []);
    for (const n of root.descendantsOfType('mod_item')) if (!f(n, 'body')) out.push({rust: ['self', f(n, 'name').text], as: f(n, 'name').text, node: f(n, 'name'), mod: true});
    return out;
  },
};

const ruby = {
  ext: ['rb', 'rake'], grammar: 'ruby', family: 'ruby', hash: true, comments: ['comment'], scope: 'global', implicitThis: true,
  keywords: 'alias and begin break case class def defined? do else elsif end ensure false for if in module next nil not or redo rescue retry return self super then true undef unless until when while yield require require_relative include extend attr_reader attr_writer attr_accessor private protected public raise',
  through: ['body_statement'],
  body: n => f(n, 'body'),
  defs(n) {
    const id = f(n, 'name');
    switch (n.type) {
      case 'module': return {kind: 'module', name: id, body: f(n, 'body') || n};
      case 'class': return {kind: 'class', name: id, body: f(n, 'body') || n};
      case 'method': return {kind: 'function', name: id, body: f(n, 'body') || n};
      case 'singleton_method': return {kind: 'function', name: id, body: f(n, 'body') || n};
      case 'call': { const k = f(n, 'arguments') && !f(n, 'receiver') ? kids(f(n, 'arguments')) : []; return k.length === 1 && /^(singleton_)?method$/.test(k[0].type) ? {kind: 'function', name: f(k[0], 'name'), body: f(k[0], 'body') || k[0]} : null; }
    }
    return null;
  },
  bases: n => f(n, 'superclass') ? kids(f(n, 'superclass')).slice(0, 1) : [],
  norm(n, L) {
    switch (n.type) {
      case 'identifier': case 'constant': return name(n);
      case 'scope_resolution': return f(n, 'scope') ? member(L.norm(f(n, 'scope'), L) || {t: 'other', node: f(n, 'scope')}, f(n, 'name')) : name(f(n, 'name'));
      case 'call': {
        const r = f(n, 'receiver'), m = f(n, 'method'); if (!m) return r ? L.norm(r, L) : null;
        if (r && m.text === 'new') return make(r);
        return call(r ? member(L.norm(r, L) || {t: 'other', node: r}, m) : name(m));
      }
      case 'self': return SELF;
      case 'instance_variable': return member(SELF, n);
      case 'parenthesized_statements': return unwrap(n, L);
    }
    return null;
  },
  decls(n) {
    switch (n.type) {
      case 'method_parameters': case 'block_parameters': case 'lambda_parameters': return kids(n).map(c => c.type === 'identifier' ? c : f(c, 'name') || kids(c)[0]).filter(c => c && c.type === 'identifier').map(name => ({name}));
      case 'assignment': {
        const l = f(n, 'left'), value = f(n, 'right'); if (l.type === 'identifier' || l.type === 'constant') return [{name: l, value}];
        if (l.type === 'instance_variable') return [{name: l, value, field: true}];
        return l.type === 'left_assignment_list' ? kids(l).filter(c => c.type === 'identifier').map(name => ({name})) : [];
      }
      case 'exception_variable': return kids(n).map(name => ({name}));
    }
    return [];
  },
  imports: root => root.descendantsOfType('call').filter(n => !f(n, 'receiver') && f(n, 'method') && /^require(_relative)?$/.test(f(n, 'method').text) && f(n, 'arguments')).map(n => { const s = kid(f(n, 'arguments'), 'string'); return s && {from: (f(n, 'method').text === 'require_relative' ? './' : '') + unquote(s.text), node: s}; }).filter(Boolean),
};

const c = {
  ext: ['c', 'h'], grammar: 'c', family: 'c', comments: ['comment'], scope: 'global',
  keywords: 'auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while NULL true false bool include define ifdef ifndef endif',
  through: ['preproc_if', 'preproc_ifdef', 'preproc_else', 'preproc_elif', 'linkage_specification', 'declaration_list', 'type_definition', 'declaration'],
  defs(n) {
    switch (n.type) {
      case 'function_definition': {
        const d = declared(f(n, 'declarator')); if (!d) return null;
        if (d.type === 'qualified_identifier') { let q = d; const scopes = []; while (q && q.type === 'qualified_identifier') { scopes.push(f(q, 'scope')); q = f(q, 'name'); } const o = scopes.filter(Boolean).pop(); return q ? {kind: 'method', name: q, body: f(n, 'body'), returns: f(n, 'type'), owner: o ? (o.type === 'template_type' ? f(o, 'name') : o) : null} : null; }
        return {kind: 'function', name: d, body: f(n, 'body'), returns: f(n, 'type')};
      }
      /* virtual void go() = 0; */
      case 'field_declaration': { const d = /=\s*0\s*;\s*$/.test(n.text) && n.descendantsOfType('function_declarator')[0], id = d && declared(f(d, 'declarator')); return id ? {kind: 'method', name: id, returns: f(n, 'type')} : null; }
      case 'struct_specifier': case 'union_specifier': case 'class_specifier': case 'enum_specifier': {
        if (!f(n, 'body')) return null;
        const p = n.parent, alias = p && p.type === 'type_definition' ? declared(f(p, 'declarator')) : null, id = f(n, 'name') || alias; if (!id || id.type === 'qualified_identifier') return null;
        return {kind: n.type === 'enum_specifier' ? 'enum' : 'class', native: n.type === 'struct_specifier' ? 'struct' : n.type === 'union_specifier' ? 'union' : null, name: id, alias: alias && alias.text !== id.text ? alias.text : null, body: f(n, 'body')};
      }
    }
    return null;
  },
  bases: n => { const b = kid(n, 'base_class_clause'); return b ? kids(b).filter(x => /type|qualified/.test(x.type) && x.type !== 'access_specifier').map(t => t.type === 'template_type' ? f(t, 'name') : t) : []; },
  norm(n, L) {
    switch (n.type) {
      case 'identifier': case 'type_identifier': case 'namespace_identifier': return name(n);
      case 'field_expression': { const id = f(n, 'field'); return member(L.norm(f(n, 'argument'), L) || {t: 'other', node: f(n, 'argument')}, id && id.type === 'template_method' ? f(id, 'name') : id); }
      case 'qualified_identifier': return f(n, 'scope') ? member(L.norm(f(n, 'scope'), L) || {t: 'other', node: f(n, 'scope')}, f(n, 'name')) : L.norm(f(n, 'name'), L);
      case 'template_type': case 'template_function': return L.norm(f(n, 'name'), L);
      case 'call_expression': return call(L.norm(f(n, 'function'), L));
      case 'new_expression': return make(f(n, 'type'));
      case 'this': return SELF;
      case 'parenthesized_expression': case 'pointer_expression': return unwrap(n, L);
    }
    return null;
  },
  decls(n) {
    switch (n.type) {
      case 'parameter_declaration': case 'optional_parameter_declaration': { const d = declared(f(n, 'declarator')); return d ? [{name: d, type: f(n, 'type')}] : []; }
      case 'declaration': return kids(n).filter(x => /declarator$|^identifier$/.test(x.type)).filter(x => !/function_declarator/.test(x.type)).map(x => ({name: declared(x), type: /auto/.test(f(n, 'type') ? f(n, 'type').type : '') ? null : f(n, 'type'), value: f(x, 'value')})).filter(d => d.name && d.name.type !== 'qualified_identifier');
      case 'field_declaration': { const d = f(n, 'declarator'); return d && !/function_declarator/.test(d.type) && declared(d) ? [{name: declared(d), type: f(n, 'type'), field: true}] : []; }
      case 'for_range_loop': { const d = declared(f(n, 'declarator')); return d ? [{name: d, type: f(n, 'type')}] : []; }
      case 'preproc_def': case 'preproc_function_def': return [{name: f(n, 'name')}];
    }
    return [];
  },
  imports: root => root.descendantsOfType('preproc_include').map(n => f(n, 'path')).filter(Boolean).map(p => ({include: unquote(p.text), node: p})),
};
const cpp = {
  ...c, ext: ['cc', 'cpp', 'cxx', 'hpp', 'hh', 'hxx', 'ipp', 'inl'], grammar: 'cpp', implicitThis: true,
  keywords: c.keywords + ' alignas and bitand catch class co_await co_return co_yield concept consteval constexpr const_cast decltype delete dynamic_cast explicit export final friend mutable namespace new noexcept not nullptr operator or override private protected public reinterpret_cast requires static_assert static_cast template this throw try typename using virtual',
  through: [...c.through, 'namespace_definition', 'template_declaration', 'field_declaration_list'],
};

const apex = require('./apex.js')({kids, f, kid, last, name, member, call, make, SELF, SUPER, unwrap}), flows = require('./flows.js');
const LANGUAGES = {python, javascript: js, typescript: ts, tsx, java, kotlin, csharp, php, swift, go, rust, ruby, c, cpp, apex, ...flows.LANGUAGES};
const TITLES = {apex: 'Apex', ...flows.TITLES, python: 'Python', javascript: 'JavaScript', typescript: 'TypeScript', tsx: 'TypeScript', java: 'Java', kotlin: 'Kotlin', csharp: 'C#', php: 'PHP', swift: 'Swift', go: 'Go', rust: 'Rust', ruby: 'Ruby', c: 'C', cpp: 'C++'};
const BY_EXT = {};
for (const [id, L] of Object.entries(LANGUAGES)) { L.id = id; for (const e of L.ext) BY_EXT[e] = id; }
/* The language of a file, by its name. A flow is told by more than its last ending, as in Close_Case.flow-meta.xml. */
const languageOf = path => { const b = path.slice(path.lastIndexOf('/') + 1); return flows.languageOf(path) || (b.includes('.') && BY_EXT[b.split('.').pop().toLowerCase()]) || null; };

module.exports = {LANGUAGES, TITLES, BY_EXT, languageOf, NAMES, kids, field: f};
