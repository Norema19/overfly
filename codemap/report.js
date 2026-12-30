'use strict';
/*
 * What to know about a project before changing it: files that go round in a cycle, and files to be careful with.
 *
 * A circle: a file uses another one, and over one or more steps that one uses the first again. In Python, JavaScript and TypeScript a step
 * is an import, exactly as it is written, and in C and C++ an #include. In other languages files also reach each other without one, so
 * there any use counts that the map is sure of. A link that is only a best guess never makes a circle: what would be one with it is told apart, as `maybe`.
 *
 * This text also goes into the page (src/build.sh), so that the page, the command and the AI all say the same.
 */
const REPORT = (() => {
  const USES = new Set(['imports', 'calls', 'references', 'extends']), BYIMPORT = /^(python|javascript|typescript|tsx|jsx|c|cpp)$/, HEADERS = /^(c|cpp)$/;
  const TESTS = /(^|[\/_.-])(tests?|specs?|__tests__|testing|e2e|fixtures?|mocks?)([\/_.-]|$)|Tests?(\/|\.\w+$)|(^|\/)(conftest\.py$|benchmarks?\/)/, ASIDE = /(^|[_.-])(examples?|docs?|samples?)([_.-]|$)/, CODE = /^(src|lib|app|main)$/;
  /* What is left out: tests, and the folders beside the code with examples and documentation. A word such as "samples" says that only of a folder
   * beside the code. Inside the code it is a name like any other: org/springframework/samples, or the page app/docs. Nearly all of the code can
   * also be examples, and then those are what the report is about. What stands under src/main is never a test, unless src itself is in a folder of tests. */
  function side(nodes) {
    const files = nodes.filter(n => n.kind === 'file'), packs = new Set(files.filter(n => /(^|\/)__init__\.pyi?$/.test(n.path)).map(n => n.path.split('/').slice(0, -1).join('/')));
    const isTest = p => { const i = ('/' + p).indexOf('/src/main/'); return TESTS.test(i < 0 ? p : p.slice(0, i)); }, beside = p => { const s = p.split('/').slice(0, -1); for (let i = 0; i < s.length && !CODE.test(s[i]); i++) { if (i && packs.has(s.slice(0, i).join('/'))) return false; if (ASIDE.test(s[i])) return true; } return false; };
    let all = 0, code = 0; for (const n of files) if (!isTest(n.path)) { all += n.loc || 0; if (!beside(n.path)) code += n.loc || 0; }
    const only = code < all / 10; return {only, test: p => isTest(p) || !only && beside(p)};
  }
  /* How firm a step is. At the top: it runs when the file is loaded. Further down: only when that code runs. Only types: gone when it runs. */
  const TOP = 3, LATER = 2, TYPES = 1;
  function firmness(lines, line, language, inside) {
    if (HEADERS.test(language)) return TOP; const at = lines[line - 1] || '';
    if (language === 'python') {
      let far = at.search(/\S/); for (let i = line - 2; i >= 0 && far > 0; i--) { const t = lines[i], n = t.search(/\S/); if (n < 0 || n >= far || t[n] === '#') continue; far = n; if (/^\s*if\s+(\w+\.)?TYPE_CHECKING\s*:/.test(t)) return TYPES; if (/^\s*(async\s+)?def\s/.test(t)) return LATER; }
      return inside ? LATER : TOP;
    }
    let i = line - 1; while (i > 0 && line - i < 200 && !/^\s*(import|export)\b/.test(lines[i])) { if (/^\s*(const|let|var|return|if|function)\b|;\s*$/.test(lines[i]) && i < line - 1) break; i--; }
    const said = lines.slice(i, line).join(' ');
    if (/^\s*(import|export)\b(?!\s*\()/.test(said)) { if (/^\s*(import|export)\s+type\s+(?!from\b|,)/.test(said)) return TYPES; const m = said.match(/^\s*(?:import|export)\s*\{([^}]*)\}/), names = m ? m[1].replace(/\/\*.*?\*\//g, '').split(',').map(s => s.trim()).filter(Boolean) : []; return names.length && names.every(s => /^type\s+\w/.test(s)) ? TYPES : TOP; }
    return inside || /^\s/.test(at) || /\bimport\s*\(/.test(at) ? LATER : TOP;
  }

  /* Python: `from . import tools` names a file beside this one. It needs nothing of the package that both are in, only that file.
   * The package must be the one after "from": in `from shop import tools` a folder tools is what is loaded. */
  function onlyFiles(lines, line, pack, has, own) {
    let i = line - 1; while (i > 0 && line - i < 60 && !/^\s*(from|import)\s/.test(lines[i])) i--; let t = ''; for (let j = i; j < lines.length && j < i + 200; j++) { t += lines[j].replace(/#.*/, '').replace(/\\$/, '') + ' '; if (!/\\$/.test(lines[j]) && (!t.includes('(') || t.includes(')'))) break; }
    const m = t.match(/^\s*from\s+(\.*)(\S*)\s+import\s+\(?([^)]*)/), dir = pack.replace(/__init__\.pyi?$/, ''); if (!m) return false;
    const under = m[1] ? own.split('/').slice(0, -m[1].length) : [], base = [...under, ...m[2].split('.').filter(Boolean)].join('/') + '/'; if (m[1] ? dir !== base && dir + '/' !== base : !('/' + dir).endsWith('/' + base)) return false;
    return m[3].split(',').map(s => s.trim().split(/\s+/)[0]).filter(Boolean).every(n => has(dir + n + '.py') || has(dir + n + '/__init__.py'));
  }

  /* Rust: whether `#[cfg(test)]` or `#[test]` stands on it, above it or as the first of its own lines. */
  function marked(lines, start) {
    const says = t => /^\s*#\[\s*(cfg\s*\(\s*test\s*\)|([\w:]+::)?test\b)/.test(t || ''), other = t => /^\s*(#\[|\/\/)/.test(t || '');
    for (let i = start - 1; other(lines[i]); i++) if (says(lines[i])) return true; for (let i = start - 2; other(lines[i]); i--) if (says(lines[i])) return true; return false;
  }

  /* Groups in which every one reaches every other (Tarjan), without calling itself, so a long chain does no harm. */
  function groups(next) {
    const no = new Map(), low = new Map(), on = new Set(), stack = [], out = []; let count = 0;
    for (const start of next.keys()) {
      if (no.has(start)) continue; const work = [[start, null]];
      while (work.length) {
        const top = work[work.length - 1], v = top[0]; if (!top[1]) { no.set(v, count); low.set(v, count++); stack.push(v); on.add(v); top[1] = [...(next.get(v) || new Map()).keys()][Symbol.iterator](); }
        const s = top[1].next();
        if (!s.done) { const w = s.value; if (!no.has(w)) work.push([w, null]); else if (on.has(w)) low.set(v, Math.min(low.get(v), no.get(w))); continue; }
        work.pop(); if (work.length) { const u = work[work.length - 1][0]; low.set(u, Math.min(low.get(u), low.get(v))); }
        if (low.get(v) === no.get(v)) { const g = []; let w; do { w = stack.pop(); on.delete(w); g.push(w); } while (w !== v); if (g.length > 1) out.push(g.sort()); }
      }
    }
    return out;
  }
  /* The shortest way from one to another, over links that `ok` lets through. */
  function way(next, from, to, ok) {
    const by = new Map([[from, null]]), row = [from];
    for (let i = 0; i < row.length; i++) for (const [w, l] of next.get(row[i]) || []) { if (by.has(w) || !ok(l, w)) continue; by.set(w, row[i]); if (w === to) { const out = [w]; for (let p = row[i]; p !== null; p = by.get(p)) out.unshift(p); return out; } row.push(w); }
    return null;
  }
  const turned = ring => { let i = 0; ring.forEach((v, j) => { if (v < ring[i]) i = j; }); return [...ring.slice(i), ...ring.slice(0, i)]; };
  /* The short circles in one group: for each link, the shortest way back. The firmest first, then the shortest. */
  function rings(group, next) {
    const own = new Set(group), links = []; for (const a of group) for (const [b, l] of next.get(a)) if (own.has(b)) links.push([a, b, l]);
    const back = ([a, b]) => next.get(b).has(a) ? 0 : 1, most = Math.max(60, Math.floor(6e6 / links.length)); links.sort((x, y) => back(x) - back(y) || y[2].firm - x[2].firm);
    const seen = new Map(), take = ring => { ring = turned(ring); const key = ring.join('\n'); if (!seen.has(key)) seen.set(key, {files: ring, steps: ring.map((a, i) => next.get(a).get(ring[(i + 1) % ring.length]))}); };
    for (const [a, b, l] of links.slice(0, most)) for (const firm of l.firm > TYPES ? [l.firm, TYPES] : [TYPES]) { const w = way(next, b, a, (l, w) => own.has(w) && l.firm >= firm); if (w) { take(w); break; } }
    return [...seen.values()].map(r => ({...r, firm: Math.min(...r.steps.map(s => s.firm)), least: Math.min(...r.steps.map(s => s.count))})).sort((x, y) => y.firm - x.firm || x.files.length - y.files.length || x.least - y.least || (x.files.join() < y.files.join() ? -1 : 1));
  }

  /* The files that count, each with its length and its longest function. */
  function measure({nodes, text, test = side(nodes).test}) {
    const byId = new Map(nodes.map(n => [n.id, n])), files = new Map(), fileOf = id => { const i = id.indexOf('#'); return i < 0 ? id : id.slice(0, i); }, held = new Map(), linesOf = p => { if (!held.has(p)) held.set(p, (text(p) || '').split('\n')); return held.get(p); };
    for (const n of nodes) if (n.kind === 'file' && !(n.change && (n.change === 'removed' || n.change.s === 'removed')) && !test(n.path)) files.set(n.id, {id: n.id, path: n.path, loc: n.loc || 0, language: n.language, users: new Set(), long: null});
    /* Rust: tests stand inside the file they test, so they are left out one by one. */
    const isTest = n => !/^(file|folder|project|docs|block)$/.test(n.kind) && (n.kind === 'module' && /^tests?$/.test(n.name) || !!n.range && marked(linesOf(fileOf(n.id)), n.range.startLine)), inTests = id => { for (let n = byId.get(id); n && n.kind !== 'file'; n = byId.get(n.parent && n.parent.id || n.parent)) if (isTest(n)) return true; return false; };
    for (const n of nodes) { const f = files.get(fileOf(n.id)); if (!f) continue; const rust = f.language === 'rust' && isTest(n), up = rust && byId.get(n.parent && n.parent.id || n.parent); if (rust && n.range && !(up && inTests(up.id))) f.loc -= n.range.endLine - n.range.startLine + 1; if (/^(function|method)$/.test(n.kind) && n.loc && (!f.long || n.loc > f.long.loc) && !(f.language === 'rust' && inTests(n.id))) f.long = {id: n.id, name: n.name, loc: n.loc}; }
    return {byId, files, fileOf, linesOf, inTests};
  }
  /* Which file uses which: the links that are sure, and all of them with the best guesses. */
  function uses({nodes, edges, text, gone = () => false}) {
    const beside = side(nodes), test = p => beside.test(p) || gone(p);
    const {byId, files, fileOf, linesOf, inTests} = measure({nodes, text, test});
    const sure = new Map([...files.keys()].map(id => [id, new Map()])), all = new Map([...files.keys()].map(id => [id, new Map()])), firm = new Map();
    const put = (net, a, b, step, f, isSure) => { let l = net.get(a).get(b); if (!l) net.get(a).set(b, l = {from: a, to: b, count: 0, firm: f, sure: isSure, at: step}); l.count++; if (isSure && !l.sure) { l.sure = true; l.at = step; } else if (f > l.firm && isSure === l.sure) l.at = step; l.firm = Math.max(l.firm, f); };
    for (const e of edges) {
      if (!USES.has(e.kind) || e.change === 'removed') continue; const a = fileOf(e.from), b = fileOf(e.to), A = files.get(a); if (a === b || !A || !files.has(b)) continue; const rust = A.language === 'rust'; if (rust && inTests(e.from)) continue;
      const exact = BYIMPORT.test(A.language), from = byId.get(e.from), inside = !!from && /^(function|method)$/.test(from.kind);
      for (const s of e.sites || []) {
        const line = linesOf(a)[s.line - 1] || ''; if (rust && /^\s*(pub(\([^)]*\))?\s+)?mod\s+\w+\s*;/.test(line)) continue;
        /* A header between < and > is looked for in the system first, so it need not be the one of this project. */
        const isSure = e.confidence === 'resolved' && !s.guessed && !/^\s*#\s*include\s*<[^\/>]*>/.test(line); if (A.language === 'python' && e.kind === 'imports' && e.to === b && /(^|\/)__init__\.pyi?$/.test(b) && onlyFiles(linesOf(a), s.line, b, p => byId.has(p), a)) continue;
        /* In C a header names what another file makes: that is a promise, not a use. */
        if (isSure && !(HEADERS.test(A.language) && e.kind === 'references')) files.get(b).users.add(a);
        if (exact && (e.kind !== 'imports' || e.to !== b)) continue; const f = exact ? firmness(linesOf(a), s.line, A.language, inside) : TOP, step = {id: e.from, to: e.to, kind: e.kind, line: s.line};
        if (isSure) put(sure, a, b, step, f, true); put(all, a, b, step, f, isSure);
      }
    }
    return {beside, byId, files, sure, all};
  }
  /* The sure ones as a list, for the layers (layers.js). */
  function links(o) { const {files, sure, beside} = uses(o); return {files, left: beside.only ? 'without tests' : 'without tests and examples', pairs: [...sure.values()].flatMap(m => [...m.values()])}; }
  /* data: nodes and edges of the map. text(path): the code. gone(path): left out. history: {files: {path: changes}} or nothing. */
  function make({history = null, ...o}) {
    const {beside, files, sure, all} = uses(o);
    const lang = g => g.every(id => BYIMPORT.test(files.get(id).language)), heads = g => g.every(id => HEADERS.test(files.get(id).language)), crosses = ring => new Set(ring.map(id => id.split('/').slice(0, -1).join('/'))).size > 1;
    /* How firm a group is, and how many of its files are tied that firmly. The others may hang on it by less. */
    const tied = (g, f) => { const own = new Set(g); return groups(new Map(g.map(a => [a, new Map([...sure.get(a)].filter(([b, l]) => own.has(b) && l.firm >= f))]))).reduce((s, x) => s + x.length, 0); }, firmest = g => { const top = tied(g, TOP), run = top === g.length ? top : tied(g, LATER); return {firm: top ? TOP : run ? LATER : TYPES, top, run}; };
    const found = groups(sure).map(g => { const r = rings(g, sure); return {files: g, rings: r, ...firmest(g), byImport: lang(g), headers: heads(g), crosses: crosses(g)}; }).sort((x, y) => y.byImport - x.byImport || y.firm - x.firm || y.files.length - x.files.length || (x.files[0] < y.files[0] ? -1 : 1));
    /* Only with a best guess: a link that would tie together what no sure circle does. */
    const home = new Map(); found.forEach((c, i) => c.files.forEach(id => home.set(id, i))); const maybe = new Map();
    for (const g of groups(all)) { const own = new Set(g); for (const a of g) for (const [b, l] of all.get(a)) { if (l.sure || !own.has(b) || home.has(a) && home.get(a) === home.get(b) || maybe.size >= 50) continue; const w = way(sure, b, a, () => true); if (!w || w.length > 6) continue; const ring = turned(w); maybe.set(ring.join('\n'), {files: ring, steps: ring.map((x, i) => all.get(x).get(ring[(i + 1) % ring.length])), firm: TOP}); } }
    const guessed = [...maybe.values()].sort((x, y) => x.files.length - y.files.length || (x.files.join() < y.files.join() ? -1 : 1));

    /* Folders side by side that use each other. */
    const inFolder = new Map(); for (const [a, to] of sure) for (const [b, l] of to) {
      const p = a.split('/'), q = b.split('/'); let i = 0; while (p[i] === q[i]) i++; if (i >= p.length - 1 || i >= q.length - 1) continue;
      const at = p.slice(0, i).join('/'), x = p.slice(0, i + 1).join('/'), y = q.slice(0, i + 1).join('/'); if (!inFolder.has(at)) inFolder.set(at, new Map()); const net = inFolder.get(at); for (const f of [x, y]) if (!net.has(f)) net.set(f, new Map());
      const old = net.get(x).get(y); if (!old) net.get(x).set(y, {from: x, to: y, count: l.count, links: 1, firm: l.firm, sure: true, at: l.at, best: l}); else { old.count += l.count; old.links++; if (l.firm > old.firm || l.firm === old.firm && l.count > old.best.count) { old.at = l.at; old.best = l; } old.firm = Math.max(old.firm, l.firm); }
    }
    const folders = [...inFolder].flatMap(([at, net]) => groups(net).map(g => { const r = rings(g, net); return {at, files: g, rings: r, firm: r[0].firm}; })).sort((x, y) => x.at.split('/').length - y.at.split('/').length || y.files.length - x.files.length || (x.at < y.at ? -1 : 1));

    /* Files that stand out: among the first of the project in at least two of three ways. The first are a tenth of the files, but no more than 30. Nothing is added up into a mark that nobody can check. */
    const list = [...files.values()].map(f => ({id: f.id, path: f.path, loc: f.loc, users: f.users.size, changes: history ? history.files[f.path] || 0 : null, long: f.long, circle: home.has(f.id)})), WAYS = [['users', 3], ['loc', 100], ...(history ? [['changes', 3]] : [])], cut = {}, first = Math.max(3, Math.min(30, Math.ceil(files.size / 10)));
    for (const [k, least] of WAYS) { const v = list.map(f => f[k]).sort((a, b) => b - a); cut[k] = Math.max(least, v[Math.min(v.length, first) - 1] || 0); }
    const rank = {}; for (const [k] of WAYS) { const v = list.map(f => f[k]).sort((a, b) => a - b); rank[k] = x => { let lo = 0, hi = v.length; while (lo < hi) { const m = lo + hi >> 1; if (v[m] < x) lo = m + 1; else hi = m; } return lo / v.length; }; }
    const hot = list.map(f => ({...f, why: WAYS.filter(([k]) => f[k] >= cut[k]).map(([k]) => k)})).filter(f => f.why.length > 1).map(f => ({...f, sum: WAYS.reduce((s, [k]) => s + rank[k](f[k]), 0)})).sort((a, b) => b.why.length - a.why.length || b.sum - a.sum || (a.path < b.path ? -1 : 1));
    return {files: files.size, left: beside.only ? 'without tests' : 'without tests and examples', cycles: found, folders, maybe: guessed, hot, cut, first, history: history ? {commits: history.commits, since: history.since, until: history.until, part: history.part} : null};
  }

  const several = (n, one, many = one + 's') => n.toLocaleString('en') + ' ' + (n === 1 ? one : many);
  /* What a circle means, in a few sentences. In a group of many files, `top` of them load each other and `run` of them need each other when the code runs. */
  function means(c) {
    if (!c.byImport) return 'These languages allow this. It means that none of these files can be understood, or moved elsewhere, without the others.';
    if (c.headers) return 'These files include each other. Which one comes first decides what is known by then.';
    const all = c.files.length, k = c.firm === TOP ? c.top : c.run, some = `${(k || 0).toLocaleString('en')} of these ${all.toLocaleString('en')}`, rest = c.firm === TOP && c.run === all ? 'imports that run later' : c.firm === TOP && c.run > c.top ? 'imports that run later or are only for types' : 'imports of types, which are gone when the code runs';
    if (c.firm !== TYPES && k && k < all) return (c.firm === TOP ? `${some} files load each other, because their imports stand at the top. Which one is loaded first can matter.` : `${some} files need each other when the code runs, but only over an import that stands further down. That is often done on purpose, to get round a cycle.`) + ` The others are tied in only by ${rest}.`;
    return c.firm === TOP ? 'Each import stands at the top of its file, so the files load each other. Which one is loaded first can matter.' : c.firm === LATER ? 'It closes only over an import that stands further down, which runs when that code runs. That is often done on purpose, to get round a cycle.' : 'It closes only over an import of types, which is gone when the code runs. It ties the files together for the reader, not for the program.';
  }
  const whyHot = (f, h) => [`${several(f.users, 'other file uses', 'other files use')} it`, several(f.loc, 'line'), ...(h ? [`changed ${several(f.changes, 'time')}`] : [])];
  const span = h => h.since.slice(0, 7) === h.until.slice(0, 7) ? `in ${h.until.slice(0, 7)}` : `from ${h.since.slice(0, 10)} to ${h.until.slice(0, 10)}`;
  /* All of it as text, for a terminal, a file or an AI. */
  function told(r, name, text, unknown) {
    const out = [`# Cycles and hotspots of ${name}`, '', `Read from the code of ${several(r.files, 'file')}, ${r.left}.${unknown ? ` ${several(unknown, 'call')} could not be followed, so a cycle can be missing.` : ''}`], code = s => ((text(s.at.id.split('#')[0]) || '').split('\n')[s.at.line - 1] || '').trim().slice(0, 140);
    const ring = x => x.steps.flatMap(s => [`- ${s.from} -> ${s.to}${s.sure ? '' : '  [only a best guess]'}`, `  ${s.at.id.split('#')[0]}:${s.at.line}  \`${code(s).replace(/`/g, "'")}\`${s.count > 1 ? `  and ${several(s.count - 1, 'more place')}` : ''}`]), most = (list, n) => list.length > n ? ['', `... and ${list.length - n} more of these`] : [];
    out.push('', `## Files in a cycle: ${r.cycles.length || 'none'}`); r.cycles.slice(0, 15).forEach((c, i) => out.push('', `### ${i + 1}. ${several(c.files.length, 'file')}`, '', means(c), '', ...(c.files.length > c.rings[0].files.length ? [`All of them lead to each other. The first of ${several(c.rings.length, 'short cycle')} in it:`, ''] : []), ...ring(c.rings[0]))); out.push(...most(r.cycles, 15));
    out.push('', `## Folders in a cycle: ${r.folders.length || 'none'}`); r.folders.slice(0, 15).forEach((c, i) => out.push('', `### ${i + 1}. ${several(c.files.length, 'folder')} in ${c.at || name}`, '', ...ring(c.rings[0]))); out.push(...most(r.folders, 15));
    if (r.maybe.length) { out.push('', `## Perhaps a cycle: ${r.maybe.length}`, '', 'Each has a step that is only a best guess. Read that line before you believe it.'); r.maybe.slice(0, 5).forEach(m => out.push('', ...ring(m))); out.push(...most(r.maybe, 5)); }
    out.push('', `## Hotspots: ${r.hot.length || 'none'}`, '', `Files that are among the first ${r.first} here in at least two ways: used by many files${r.history ? ', long, or changed often' : ', and long'}. It says where to look, not that the code is bad.`, ...(r.hot.length ? [''] : []));
    r.hot.slice(0, 20).forEach((f, i) => out.push(`${i + 1}. ${f.path}: ${whyHot(f, r.history).join(', ')}${f.long ? `. Longest function: ${f.long.name}, ${several(f.long.loc, 'line')}` : ''}`)); out.push(...most(r.hot, 20)); out.push('', r.history ? `Changes are counted in ${several(r.history.commits, 'commit')} ${span(r.history)}${r.history.part ? ', because this copy of the project has no older ones' : ''}.` : 'How often files change is not known, because git could not tell.');
    return out.join('\n') + '\n';
  }
  const ofMap = data => { const text = p => data.sources[p]; return told(make({nodes: data.nodes, edges: data.edges, text, history: data.history}), data.project.name, text, data.project.calls.unknown); };
  return {make, links, lengths: m => measure(m).files, side, ofMap, means, whyHot, span, several, TOP, LATER, TYPES};
})();
module.exports = REPORT;
