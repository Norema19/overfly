'use strict';
/*
 * What stands in the way of saying that a function is only called from inside. Who calls it follows from the links, and is worked out in the page
 * (src/used.js there); this adds what the links cannot tell. On a function:
 *   beyond  true   it belongs to a type that builds on one of a library, which may call it
 *   heard   true   its name is also called in another file, at a place that could not be linked
 */
const FN = /function|method/, TEST = /(^|[\/_.-])(tests?|specs?|__tests__)([\/_.-]|$)/i;
function used(m) {
  const ids = m.ids, kindOf = n => n.part || n.kind, fns = m.nodes.filter(n => FN.test(kindOf(n)) && m.info.has(n.id));
  for (const n of fns) { const x = m.info.get(n.id), p = m.info.get(n.parent), cls = x.cls && x.cls !== n.id ? x.cls : p && p.def.extends && p.cls || n.parent; if (/class|interface|enum|type/.test(kindOf(ids.get(cls) || {kind: ''})) && !(n.access && n.access.to === 'class' && !n.access.habit) && !n.keeps && (n.language === 'rust' ? /^impl /.test(n.access && n.access.word) : m.isOpen(cls))) n.beyond = true; }
  const linked = new Set(), named = new Set(), seen = new Map(); for (const e of m.edges.values()) { const p = ids.get(e.from).path; for (const s of e.sites) linked.add(p + ':' + s.line + ':' + s.startCol); }
  for (const x of m.info.values()) if (x.def.name) named.add(x.path + ':' + (x.def.name.startPosition.row + 1) + ':' + x.def.name.startPosition.column);
  /* A name that no one outside can use is not looked for. */
  for (const n of fns) if (!(n.access && !n.access.habit && /^(class|file)$/.test(n.access.to))) seen.set(n.name, new Set());
  for (const [path, {L}] of m.trees) if (!TEST.test(path)) m.lines.get(path).forEach((raw, i) => {
    if (!/[.>:]/.test(raw) || /^\s*(\*|\/\/|#(?!\[))/.test(raw)) return;
    for (const q of raw.matchAll(/(?:\.|->|::)\s*([\w$]+)/g)) { const s = seen.get(q[1]); if (!s || s.size > 2) continue; const at = path + ':' + (i + 1) + ':' + (q.index + q[0].length - q[1].length); if (!linked.has(at) && !named.has(at)) s.add(L.family + '\0' + path); }
  });
  for (const n of fns) { const s = seen.get(n.name), f = m.trees.get(n.path).L.family; if (s && [...s].some(v => { const [family, path] = v.split('\0'); return family === f && path !== n.path; })) n.heard = true; }
}
module.exports = {used};
