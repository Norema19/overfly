'use strict';
/*
 * The files of a Salesforce project that are no program text but do work: flows, validation rules, workflow rules, and the markup of
 * components and pages. All are written in XML or something close to it.
 *
 * read()   takes such a text apart into elements, each with its place in the text. It never fails: what is not closed ends with its parent.
 * table()  gives the same table of numbers that trees.js makes of program text, so that the engine can treat these files like any other.
 *          Only the parts that go on the map are in it: the steps, what a flow holds, and rules.
 */
const NAME = /[A-Za-z_][\w:.-]*/y, EMPTY = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const ENTITY = {lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' '};
const decode = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(Math.min(0x10ffff, /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) || 32) : ENTITY[e] ?? m);

/* Elements as {tag, start, end, attrs: [{name, value, start, end}], kids, parent, from, to}. from and to hold what stands between its tags. */
function read(text, html = false) {
  const root = {tag: '', start: 0, end: text.length, from: 0, to: text.length, attrs: [], kids: [], parent: null}; let at = root, i = 0;
  while ((i = text.indexOf('<', i)) >= 0) {
    if (text.startsWith('<!--', i)) { const e = text.indexOf('-->', i + 4); i = e < 0 ? text.length : e + 3; continue; }
    if (text.startsWith('<![CDATA[', i)) { const e = text.indexOf(']]>', i); i = e < 0 ? text.length : e + 3; continue; }
    if (text[i + 1] === '?' || text[i + 1] === '!') { const e = text.indexOf('>', i); i = e < 0 ? text.length : e + 1; continue; }
    const closes = text[i + 1] === '/'; NAME.lastIndex = i + (closes ? 2 : 1); const m = NAME.exec(text); if (!m) { i++; continue; }
    const tag = m[0]; let j = NAME.lastIndex;
    if (closes) { let e = at; while (e && e.tag !== tag) e = e.parent; const z = text.indexOf('>', j); j = z < 0 ? text.length : z + 1; if (e && e !== root) { for (; at !== e; at = at.parent) { at.to = i; at.end = i; } e.to = i; e.end = j; at = e.parent; } i = j; continue; }
    const e = {tag, start: i, end: text.length, from: 0, to: text.length, attrs: [], kids: [], parent: at}; at.kids.push(e); let single = false;
    for (;;) {
      while (j < text.length && /\s/.test(text[j])) j++; if (j >= text.length) break; if (text[j] === '>') { j++; break; } if (text[j] === '/') { j++; single = text[j] === '>'; continue; }
      NAME.lastIndex = j; const a = NAME.exec(text); if (!a) { j++; continue; } j = NAME.lastIndex; const s = a.index; while (/\s/.test(text[j] || '')) j++;
      if (text[j] !== '=') { e.attrs.push({name: a[0], value: '', start: s, end: s + a[0].length}); continue; } j++; while (/\s/.test(text[j] || '')) j++;
      const q = text[j]; let from = j, to; if (q === '"' || q === "'") { from = j + 1; to = text.indexOf(q, from); if (to < 0) to = text.length; j = to + 1; } else if (q === '{') { to = text.indexOf('}', j); to = to < 0 ? text.length : to + 1; j = to; } else { while (j < text.length && !/[\s>]/.test(text[j])) j++; to = j; }
      e.attrs.push({name: a[0], value: decode(text.slice(from, to)), start: from, end: to});
    }
    e.from = j; if (single || html && EMPTY.has(tag.toLowerCase())) { e.end = e.to = j; } else at = e; i = j;
    if (html && /^(script|style)$/i.test(tag) && at === e) { const z = text.toLowerCase().indexOf('</' + tag.toLowerCase(), i); i = z < 0 ? text.length : z; }
  }
  return root;
}
const all = (e, tag) => e ? e.kids.filter(k => k.tag === tag) : [], one = (e, tag) => e ? e.kids.find(k => k.tag === tag) || null : null;
/* What an element says, as plain text, and an element of it by name. */
const says = (e, text) => e ? decode(text.slice(e.from, e.to).replace(/<!\[CDATA\[([^]*?)\]\]>/g, '$1')).trim() : '';
const attr = (e, name) => (e.attrs.find(a => a.name.toLowerCase() === name.toLowerCase()) || {value: ''}).value;

/* What each element at the top of a flow is. The names are those of Flow Builder. */
const STEPS = {
  start: 'start', startElementReference: 'start', screens: 'screen', decisions: 'decision', assignments: 'assignment', loops: 'loop', recordLookups: 'get records', recordCreates: 'create records', recordUpdates: 'update records', recordDeletes: 'delete records', recordRollbacks: 'roll back records',
  actionCalls: 'action', apexPluginCalls: 'Apex action', subflows: 'subflow', waits: 'wait', collectionProcessors: 'collection', transforms: 'transform', customErrors: 'error message', orchestratedStages: 'stage', steps: 'step', endElements: 'end', experiments: 'experiment',
};
const HOLDS = {variables: 'variable', formulas: 'formula', constants: 'constant', textTemplates: 'text template', choices: 'choice', dynamicChoiceSets: 'choice set', stages: 'stage name'};
const RULES = {validationRules: 'validation rule', ValidationRule: 'validation rule', rules: 'workflow rule', fieldUpdates: 'field update', alerts: 'email alert', outboundMessages: 'outbound message', tasks: 'task'};

/* The kinds of node in the tables below, with their number. */
const TYPES = ['file', 'step', 'holds', 'rule', 'result', 'name', 'markup'], KIND = new Map(TYPES.map((t, i) => [t, i])), LEGEND = {types: TYPES.map(name => ({name, named: true})), fields: [null, 'name']};
function table(grammar, text) {
  const root = read(text, grammar === 'markup'), rows = [], add = (type, field, start, end, parent) => { rows.push(KIND.get(type), field, start, end, parent, rows.length / 6 + 1); return rows.length / 6 - 1; };
  add('file', 0, 0, text.length, -1);
  if (grammar === 'markup') { if (text.trim()) add('markup', 0, text.search(/\S/), text.trimEnd().length, 0); }
  else {
    const top = root.kids[0] || root, parts = top.tag === 'ValidationRule' ? [top] : top.kids;
    for (const e of parts) {
      const type = grammar === 'flow' ? STEPS[e.tag] && (e.tag !== 'start' && e.tag !== 'startElementReference' || e.tag === 'startElementReference' && !!says(e, text) || one(e, 'connector') || one(e, 'object') || one(e, 'scheduledPaths') || one(e, 'triggerType')) ? 'step' : HOLDS[e.tag] ? 'holds' : null : RULES[e.tag] ? /ule$/.test(RULES[e.tag]) ? 'rule' : 'result' : null; if (!type) continue;
      const n = one(e, 'name') || one(e, 'fullName'), at = add(type, 0, e.start, e.end, 0); if (n) { const raw = text.slice(n.from, n.to), a = n.from + raw.length - raw.trimStart().length; add('name', 1, a, a + raw.trim().length, at); } rows[at * 6 + 5] = rows.length / 6;
    }
  }
  rows[5] = rows.length / 6; return Int32Array.from(rows);
}

/* ---- As languages, see languages.js ---- */
const plainly = {family: 'xml', comments: [], keywords: '', through: [], bases: () => [], norm: () => null, decls: () => [], imports: () => [], quiet: true};
const tagOf = n => (n.table.text.slice(n.startIndex, n.startIndex + 60).match(/^<([\w:]+)/) || [])[1];
const part = (kind, native, n) => ({kind, native, name: n.childForFieldName('name'), ...(n.childForFieldName('name') ? {} : {label: native[0].toUpperCase() + native.slice(1)})});
const LANGUAGES = {
  flow: {...plainly, ext: [], grammar: 'flow', defs: n => n.type === 'step' ? part('function', STEPS[tagOf(n)], n) : n.type === 'holds' ? part('variable', HOLDS[tagOf(n)], n) : null},
  sfrule: {...plainly, ext: [], grammar: 'sfrule', defs: n => n.type === 'rule' ? part('function', RULES[tagOf(n)], n) : n.type === 'result' ? part('variable', RULES[tagOf(n)], n) : null},
  markup: {...plainly, ext: [], grammar: 'markup', quiet: false, defs: () => null},
};
const TITLES = {flow: 'Salesforce Flow', sfrule: 'Salesforce rules', markup: 'Salesforce markup'};
/* Which of these a file is, by its name and where it stands. */
function languageOf(path) {
  if (/\.flow(-meta\.xml)?$/i.test(path)) return 'flow'; if (/\.(validationRule-meta\.xml|workflow(-meta\.xml)?|object(-meta\.xml)?)$/i.test(path)) return 'sfrule';
  if (/(^|\/)lwc\/(.*\/)?[^\/]+\.html$/i.test(path) || /(^|\/)aura\/[^\/]+\/[^\/]+\.(cmp|app|evt|intf)$/i.test(path) || /(^|\/)(pages\/[^\/]+\.page|components\/[^\/]+\.component)$/i.test(path)) return 'markup'; return null;
}
/* Most descriptions of an object hold no rules, and then there is nothing in them that does any work. */
const works = (path, text) => !/\.object(-meta\.xml)?$/i.test(path) || /<validationRules>/.test(text);

module.exports = {read, all, one, says, attr, decode, table, LEGEND, LANGUAGES, TITLES, STEPS, HOLDS, RULES, languageOf, works, GRAMMARS: new Set(['flow', 'sfrule', 'markup'])};
