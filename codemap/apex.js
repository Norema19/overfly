'use strict';
/*
 * Apex, the language of Salesforce. It looks like Java, with four differences that matter here: names may be written in any case,
 * there are no imports because all classes of an org know each other, queries and saves are part of the language, and a trigger is a
 * piece of code that Salesforce itself starts when it saves records.
 */
module.exports = ({kids, f, kid, last, name, member, call, make, SELF, SUPER, unwrap}) => ({
  ext: ['cls', 'trigger', 'apex'], grammar: 'apex', family: 'c', comments: ['line_comment', 'block_comment'], scope: 'global', implicitThis: true, anyCase: true,
  keywords: 'abstract after before break catch class continue delete do else enum extends false final finally for get global if implements in inherited insert instanceof interface merge new null on override private protected public return select set sharing static super switch testmethod this throw transient trigger true try undelete update upsert virtual void webservice when where while with without from',
  through: [],
  defs(n) {
    const b = {name: f(n, 'name'), body: f(n, 'body')};
    switch (n.type) {
      case 'class_declaration': return {kind: 'class', ...b};
      case 'interface_declaration': return {kind: 'interface', ...b};
      case 'enum_declaration': return {kind: 'enum', ...b};
      case 'method_declaration': return {kind: 'method', ...b, returns: f(n, 'type')};
      case 'constructor_declaration': return {kind: 'method', native: 'constructor', ...b};
      case 'trigger_declaration': return {kind: 'function', native: 'trigger', ...b};
    }
    return null;
  },
  bases: n => ['superclass', 'interfaces', 'extends_interfaces'].flatMap(t => { const c = kid(n, t); return c ? kids(c).flatMap(x => x.type === 'type_list' ? kids(x) : [x]) : []; }).map(t => t.type === 'generic_type' ? kids(t)[0] : t),
  norm(n, L) {
    switch (n.type) {
      case 'identifier': case 'type_identifier': return name(n);
      case 'field_access': return member(L.norm(f(n, 'object'), L) || {t: 'other', node: f(n, 'object')}, f(n, 'field'));
      case 'java_field_access': return unwrap(n, L);
      case 'scoped_type_identifier': case 'scoped_identifier': { const k = kids(n); return k.length > 1 ? member(L.norm(k[0], L), last(k)) : unwrap(n, L); }
      case 'java_type': return unwrap(n, L);
      case 'method_invocation': { const o = f(n, 'object'), id = f(n, 'name'); return call(o ? member(L.norm(o, L) || {t: 'other', node: o}, id) : name(id)); }
      case 'object_creation_expression': return make(f(n, 'type'));
      case 'this': return SELF; case 'super': return SUPER;
      case 'parenthesized_expression': return unwrap(n, L);
      case 'cast_expression': return f(n, 'type') && {t: 'as', type: f(n, 'type')};
    }
    return null;
  },
  /* The names in a query are fields and objects of the database, not names of the code. */
  skip(n) {
    if (/^(field_identifier|storage_identifier|storage_alias|field_list|alias_expression|type_of_clause|using_clause|annotation|dotted_identifier|with_data_cat_expression|term)$/.test(n.type)) return n;
    if (n.type === 'function_expression' || n.type === 'count_expression' || n.type === 'geo_location_type') return f(n, 'function_name');
    if (n.type === 'trigger_declaration') return f(n, 'object'); if (n.type === 'sobject_return') return kid(n, 'identifier'); return null;
  },
  decls(n) {
    switch (n.type) {
      case 'formal_parameter': case 'enhanced_for_statement': { const id = f(n, 'name'); return id ? [{name: id, type: f(n, 'type')}] : []; }
      case 'when_sobject_type': { const id = kid(n, 'identifier'); return id ? [{name: id, type: kids(n)[0]}] : []; }
      case 'local_variable_declaration': case 'field_declaration': case 'constant_declaration':
        return kids(n).filter(c => c.type === 'variable_declarator').map(d => ({name: f(d, 'name'), type: f(n, 'type'), value: f(d, 'value'), field: n.type !== 'local_variable_declaration'}));
    }
    return [];
  },
  imports: () => [],
});

/* Two ways of writing one name are one name. Where code writes a name in another way than its declaration, it is read the way it was
   declared. Only the case of letters changes, so every place in the text stays where it is. Gives the words to read differently.
   `Account account` stays as it is: there the first is an object of the database and the second a value of this code. */
const DECLARES = /\b(?:class|interface|enum|trigger)\s+(\w+)|(?:[\w>\]])[ \t]+(\w+)[ \t]*(?=[(=;{,):])/gi;
const NOT_A_TYPE = /\b(return|new|insert|update|delete|upsert|undelete|merge|throw|else|instanceof|on|in|from|where|and|or|not|like|by|when|as|user|system|returning|find|select|having|public|private|global|static|final)[ \t]+$/i;
const STANDARD = /^(Account|Asset|Attachment|Campaign|CampaignMember|Case|Contact|Contract|Event|Group|Lead|Name|Note|Opportunity|Order|Pricebook2|Product2|Profile|Quote|Solution|Task|User)$/;
const plain = s => s.replace(/\/\*[^]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'/g, m => m.replace(/[^\n]/g, ' '));
function spelling(texts) {
  const said = new Map(), used = new Map(), more = new Set(), out = {};      /* more: names of types and methods, not only of values */
  for (const text of texts) {
    const s = plain(text);
    for (const m of s.matchAll(DECLARES)) { const w = m[1] || m[2]; if (m[2] && NOT_A_TYPE.test(s.slice(Math.max(0, m.index - 12), m.index + m[0].indexOf(m[2])))) continue; const k = w.toLowerCase(); if (m[1] || s[m.index + m[0].length] === '(') more.add(k); if (!said.has(k)) said.set(k, new Map()); const c = said.get(k); c.set(w, (c.get(w) || 0) + (m[1] ? 1000 : 1)); }
    for (const w of s.match(/[A-Za-z_]\w*/g) || []) used.set(w, true);
  }
  for (const w of [...used.keys()].sort()) { const c = said.get(w.toLowerCase()); if (c && !c.has(w) && !STANDARD.test(w) && (more.has(w.toLowerCase()) || !/^[A-Z]/.test(w))) out[w] = [...c].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]; }
  return out;
}
const respell = (text, by) => Object.keys(by).length ? text.replace(/\/\*[^]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|[A-Za-z_]\w*/g, w => Object.hasOwn(by, w) ? by[w] : w) : text;
Object.assign(module.exports, {spelling, respell, STANDARD: new Map(STANDARD.source.slice(2, -2).split('|').map(w => [w.toLowerCase(), w]))});
