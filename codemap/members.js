'use strict';
/*
 * What a class, a struct, an interface or an object literal holds: its fields, as they are written, for every language in one shape.
 *
 *   {name, node, type, value, marks, doc, line, end, opt}
 *
 * type and value are syntax nodes (or null), marks is the text of the decorators, annotations, attributes and tags that go with a field.
 */
const {kids, field} = require('./languages.js');
const row = n => n.startPosition.row + 1, last = n => n.endPosition.row + 1, squash = s => s.replace(/\s+/g, ' ').trim(), COMMENT = /comment/;
const ROOM = /^(class_body|interface_body|object_type|block|declaration_list|field_declaration_list|enum_variant_list|formal_parameters|parameter_list|primary_constructor)$/, FUNCTION = /^(method_\w+|function_\w+|constructor_declaration|init_declaration|secondary_constructor|decorated_definition|class_definition|companion_object|anonymous_initializer|static_block|accessor_list|getter|setter|statement_block|function_body)$/;
const clean = s => squash(s.split('\n').map(l => l.replace(/^\s*(\/\*\*?|\/\/[\/!]?|#+!?|\*+(?!\/)|--)\s?/, '').replace(/\s*\*+\/\s*$/, '')).filter(l => !/^\s*(@\w+|eslint|noinspection|noqa|pylint:|type: ignore|prettier)/.test(l)).join(' '));

/* The nodes that hold the fields. A record in Java has two: what stands behind its name, and its body. */
function rooms(at) {
  const out = [], go = (n, d) => { for (const c of kids(n)) { if (ROOM.test(c.type)) out.push(c); else if (d && !FUNCTION.test(c.type) && !/^(decorator|modifiers|attribute_list|attribute_item|type_parameters|superclass|super_interfaces|class_heritage|argument_list|inheritance_specifier)$/.test(c.type)) go(c, d - 1); } };
  go(at, 4); return out;
}
/* Comments right above a field, or behind it on its line. */
function said(list, i) {
  const n = list[i], out = []; for (let j = i - 1, top = row(n); j >= 0; j--) { const c = list[j]; if (/^(attribute_item|decorator)$/.test(c.type)) { top = row(c); continue; } if (!COMMENT.test(c.type) || last(c) < top - 1 || (list[j - 1] && last(list[j - 1]) === row(c) && !COMMENT.test(list[j - 1].type))) break; out.unshift(c.text); top = row(c); }
  const next = list[i + 1]; if (next && COMMENT.test(next.type) && row(next) === last(n)) out.push(next.text); if (next && next.type === 'expression_statement' && kids(next).length === 1 && kids(next)[0].type === 'string') out.push(kids(next)[0].text.replace(/^\w*["']+|["']+$/g, ''));
  return clean(out.join('\n')).slice(0, 400) || undefined;
}
function members(at, L, text) {
  const out = [];
  for (const room of rooms(at)) {
    const list = kids(room);
    list.forEach((c, i) => {
      if (COMMENT.test(c.type) || c.type === 'enum_variant') return;
      if (FUNCTION.test(c.type)) { /* fields that are declared in the brackets of a PHP constructor */ if (L.id === 'php') for (const p of c.descendantsOfType ? c.descendantsOfType('property_promotion_parameter') : []) out.push(...one(p, p, [p], 0)); return; }
      out.push(...one(c, c, list, i));
    });
  }
  function one(c, top, list, i) {
    const find = (n, d) => { const l = L.decls(n).filter(x => x.name); if (l.length || !d) return l; return kids(n).filter(k => !FUNCTION.test(k.type) && !ROOM.test(k.type) && !/^(decorator|modifiers|attribute_list)$/.test(k.type)).flatMap(k => find(k, d - 1)); };
    let before = ''; for (let j = i - 1; j >= 0 && /^(attribute_item|decorator)$/.test(list[j].type); j--) before = list[j].text + '\n' + before;
    return find(c, 2).filter((d, n, all) => all.findIndex(x => x.name.id === d.name.id) === n).map(d => {
      const tag = L.id === 'go' && kids(c).find(k => /string/.test(k.type)), marks = before + text.slice(top.startIndex, d.name.startIndex) + (tag ? tag.text : ''), type = d.type || null;
      const inner = type && /^(type_annotation|type)$/.test(type.type) && kids(type)[0] || type, near = text.slice(d.name.endIndex, d.name.endIndex + 3);
      return {name: d.name.text.replace(/^['"$]|['"]$/g, ''), node: c, type: inner, value: d.value || null, marks, doc: said(list, i), line: row(top), end: last(top), opt: /^\s*\?/.test(near) || !!inner && optional(inner)};
    });
  }
  return out;
}
/* May this be left empty, going by the type? Undefined is what the code does not say. */
function optional(t) {
  if (/^(nullable_type|optional_type)$/.test(t.type)) return true; const s = t.text;
  return /^(Optional|Option|Maybe|NotRequired)\s*[<\[]/.test(s) || /^(Mapped|InstrumentedAttribute)\[\s*(Optional\[|[^\[\]]*(\[[^\]]*\])?[^\[\]]*\|\s*None)/.test(s) || /(^|[|\s])(None|null|undefined)\s*($|\|)/.test(s) || (t.type === 'pointer_type') || /^\?\w/.test(s) || /^nil$/.test(s);
}
/* The rows of an object literal: {name: value}. */
function pairs(o) {
  const list = kids(o); return list.flatMap((c, i) => {
    if (c.type === 'shorthand_property_identifier') return [{name: c.text, value: c, node: c, line: row(c), end: last(c), doc: said(list, i)}]; if (c.type === 'spread_element') return [{spread: kids(c)[0], node: c}];
    if (c.type !== 'pair') return []; const k = field(c, 'key'), v = field(c, 'value'); return k && v ? [{name: k.text.replace(/^['"`\[]+|['"`\]]+$/g, ''), value: v, node: c, line: row(c), end: last(c), doc: said(list, i)}] : [];
  });
}
/* a(...).b(...).c(...) as steps, from the inside out: [{call: 'a', args}, {call: 'b', args}, ...]. */
function chain(n) {
  const out = []; while (n) {
    if (/^(parenthesized_expression|as_expression|satisfies_expression|non_null_expression|await_expression)$/.test(n.type)) { n = kids(n)[0]; continue; }
    if (n.type === 'call_expression' || n.type === 'call' || n.type === 'new_expression') { const f = field(n, 'function') || field(n, 'constructor') || kids(n)[0], a = field(n, 'arguments'), args = a ? kids(a).filter(c => !COMMENT.test(c.type)) : []; if (/^(member_expression|attribute)$/.test(f.type)) { out.unshift({call: (field(f, 'property') || field(f, 'attribute') || kids(f)[1]).text, args, node: n}); n = field(f, 'object') || kids(f)[0]; continue; } out.unshift({call: f.text, args, node: n}); return out; }
    if (/^(member_expression|attribute)$/.test(n.type)) { out.unshift({name: (field(n, 'property') || field(n, 'attribute') || kids(n)[1]).text, node: n}); n = field(n, 'object') || kids(n)[0]; continue; }
    out.unshift({name: n.text, node: n}); return out;
  }
  return out;
}
module.exports = {members, pairs, chain, optional, rooms, clean, squash, row, last};
