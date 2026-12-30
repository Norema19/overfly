'use strict';
/*
 * The layers of a project: its own folders, one above the other, so that what uses something stands above it.
 *
 * Which folders: those of the first folder that does not hold nearly all of the code in one folder. Their order leaves the fewest links that go
 * back up, and is worked out from the links alone, never from a name. `given` is an order someone chose, and then that one counts.
 *
 * A link here is a file that uses another one, once per pair of files. In Python, JavaScript, TypeScript, C and C++ that is an import or an #include,
 * in other languages any use the map is sure of. A best guess never counts. A link goes up when it leads to a layer above. It skips when there is a
 * layer in between that its own layer uses and that uses the other one: without such a way round, nothing was skipped.
 *
 * Folders do not always say anything about layers: where one folder per subject holds the controller, the queries and the data together, the files are
 * put in layers by what each of them does (`by: 'job'`). That is known where the code itself says it, by a route, a query or a mark such as @Service,
 * and a guess where only a name does. A file that says nothing gets no layer.
 *
 * Someone who knows the project, mostly an AI, can also say which layers there are, with a name, a description and the folders and files of each
 * (`described`, by: 'own'). The words are theirs. The links, the files and what goes back up are still read from the code.
 *
 * This text also goes into the page (src/build.sh), so that the page, the command and the AI all say the same.
 */
const LAYERS = (() => {
  const REP = typeof REPORT === 'undefined' ? require('./report.js') : REPORT, NEARLY = .75, MOSTLY = .5, folderOf = p => p.split('/').slice(0, -1).join('/');
  /* The order with the fewest links up. Few enough folders are tried in every place until nothing gets better; the start is by name, so it is the same every time. */
  function sorted(names, w) {
    const val = (a, b) => (w.get(a) && w.get(a).get(b)) || 0, up = o => { let s = 0; for (let i = 0; i < o.length; i++) for (let j = 0; j < i; j++) s += val(o[i], o[j]); return s; };
    const better = o => { let best = up(o), won = true; while (won) { won = false; for (let i = 0; i < o.length; i++) for (let j = 0; j < o.length; j++) { if (i === j) continue; const q = [...o]; q.splice(j, 0, q.splice(i, 1)[0]); const v = up(q); if (v < best) { best = v; o = q; won = true; } } } return {o, best}; };
    const net = n => names.reduce((s, m) => s + val(n, m) - val(m, n), 0), byName = [...names].sort(), byUse = [...byName].sort((a, b) => net(b) - net(a)), a = better(byUse), b = better(byName); return b.best < a.best ? b.o : a.o;
  }
  /* The height of each folder: one above the highest that it uses. Folders that do not use each other can stand side by side. */
  function heights(o, w) {
    const h = new Map(); for (let i = o.length - 1; i >= 0; i--) { let v = 0; for (let j = i + 1; j < o.length; j++) if (w.get(o[i]).get(o[j]) || w.get(o[j]).get(o[i])) v = Math.max(v, h.get(o[j]) + 1); h.set(o[i], v); }
    const top = Math.max(...h.values()), rows = Array.from({length: top + 1}, () => []); for (const n of o) rows[top - h.get(n)].push(n); return rows;
  }
  /* What a file does, from above to below. */
  const JOBS = ['Screens', 'API', 'Logic', 'Data access', 'Data classes'], NOJOB = 'No layer found', JOBSAY = {Screens: 'What people see and press.', API: 'Answers requests from outside, by the routes in the code.', Logic: 'What the project does: services between the requests and the data.', 'Data access': 'Reads and writes the stored data, by queries or repositories.', 'Data classes': 'The things the project works with, such as entities and what is sent over the wire.'}, EMPTY = /(^|\/)(package-info\.java|module-info\.java|__init__\.pyi?)$/, SPLIT = .3;
  const NAMED = [['API', /(^|[._-])(controller|router|routes?|handler)$/i], ['Data access', /(^|[._-])(repository|repo|dao)$|[a-z](Repository|Repo|Dao|DAO)$/i], ['Logic', /[._-](service|usecase)$/i], ['Data classes', /[._-](model|entity|dto|schema)$/i]];
  function jobsOf(files, nodes, touches) {
    const does = new Map(), out = new Map(), fileOf = id => id.split('#')[0]; for (const t of touches || []) { const f = fileOf(t.node); if (!does.has(f)) does.set(f, new Set()); does.get(f).add(t.type); }
    for (const n of nodes) {
      if (n.kind !== 'file' || !files.has(n.id) || EMPTY.test(n.path)) continue; const d = does.get(n.id) || new Set(), r = n.role ? n.role.role : '', s = !!n.role && !!n.role.sure; let job = null;
      if (d.has('endpoint')) job = ['API', true]; else if (d.has('screen')) job = ['Screens', true]; else if (s && r === 'ui') job = ['Screens', true]; else if (s && r === 'controller') job = ['API', true]; else if (s && r === 'service') job = ['Logic', true]; else if (s && r === 'model') job = ['Data classes', true];
      else if (d.has('database')) job = ['Data access', true]; else if (r === 'ui') job = ['Screens', false]; else if (r === 'controller') job = ['API', false]; else if (r === 'service') job = ['Logic', false]; else if (r === 'model') job = ['Data classes', false];
      if (!job) for (const [name, re] of NAMED) if (re.test(n.name.replace(/\.\w+$/, ''))) { job = [name, false]; break; }
      if (job) out.set(n.path, {name: job[0], sure: job[1]});
    }
    return out;
  }
  /* Whether folders hold several layers each: how many of the files with a job, other than data classes, are not of the kind that most in their folder are. */
  function mixed(jobs, folder) {
    const by = new Map(), all = new Map(); for (const [p, j] of jobs) { if (j.name === 'Data classes') continue; const f = folder(p); if (!by.has(f)) by.set(f, new Map()); const m = by.get(f); m.set(j.name, (m.get(j.name) || 0) + 1); all.set(j.name, (all.get(j.name) || 0) + 1); }
    let total = 0, odd = 0; for (const m of by.values()) { const v = [...m.values()], s = v.reduce((a, b) => a + b, 0); total += s; odd += s - Math.max(...v); } return all.size > 1 && total > 3 && odd > total * SPLIT;
  }
  /* Which described layer a file is in: the one that names the folder closest to it. */
  function placer(described) { const all = described.layers.flatMap(f => f.code.map(c => [c, f.name])).sort((a, b) => b[0].length - a[0].length); return p => { const hit = all.find(([c]) => p === c || p.startsWith(c + '/')); return hit ? hit[1] : null; }; }
  function byOwn(r, described, order, paths) {
    const where = placer(described), size = new Map(), pairs = []; for (const p of paths) { const n = where(p); if (n) size.set(n, (size.get(n) || 0) + 1); } const about = new Map(described.layers.map(f => [f.name, f])), names = described.layers.map(f => f.name).filter(n => size.has(n)), w = new Map(names.map(n => [n, new Map()]));
    for (const l of r.pairs) { const a = where(l.from), b = where(l.to); if (!a || !b || a === b) continue; pairs.push({...l, a, b}); w.get(a).set(b, (w.get(a).get(b) || 0) + 1); }
    let rows = []; if (order) { const seen = new Set(); rows = order.map(q => q.filter(n => size.has(n) && !seen.has(n) && seen.add(n))).filter(q => q.length); for (const n of names) if (!seen.has(n)) rows.push([n]); } else for (const n of names) if (about.get(n).beside && rows.length) rows[rows.length - 1].push(n); else rows.push([n]);
    const got = judge(rows, w, pairs); for (const g of got.links) { const s = (described.links || []).find(l => l.from === g.from && l.to === g.to); if (s) g.says = s.says; }
    return {by: 'own', at: '', given: !!order, layers: rows.map(q => q.map(n => ({name: n, path: null, says: about.get(n).says, code: about.get(n).code, files: size.get(n), list: paths.filter(p => where(p) === n)}))), ...got, apart: [], beside: paths.filter(p => !where(p)), elsewhere: 0, files: paths.length, left: r.left};
  }
  /* given: {at: folder, by: 'folder' or 'job', layers: [[name, ...], ...]} from above to below, each part of it only if it was chosen, described: {layers: [{name, says, code, beside}], links: [{from, to, says}]}}. */
  function make({nodes, edges, text, touches = [], gone = () => false, given = null}) {
    const r = REP.links({nodes, edges, text, gone}), paths = [...r.files.values()].map(f => f.path), none = why => ({why, by: 'folder', can, at, layers: [], links: [], beside: [], left: r.left}); let at = '', can = false;
    const inside = p => paths.filter(q => !p || q.startsWith(p + '/')), next = (p, list) => { const m = new Map(), cut = p ? p.length + 1 : 0; for (const q of list) { const s = q.slice(cut).split('/'); if (s.length > 1) m.set(s[0], (m.get(s[0]) || 0) + 1); } return m; };
    if (given && given.at !== undefined) at = given.at; else for (;;) { const list = inside(at), m = next(at, list), big = [...m].find(([, n]) => n >= list.length * NEARLY); if (!big) break; const to = at ? at + '/' + big[0] : big[0]; if (next(to, inside(to)).size < 2 && !inside(to).some(p => next(to, [p]).size)) break; at = to; }
    const cut = at ? at.length + 1 : 0, list = inside(at), nameOf = p => { if (at && !p.startsWith(at + '/')) return null; const s = p.slice(cut).split('/'); return s.length > 1 ? s[0] : null; }, size = next(at, list), w = new Map([...size.keys()].map(n => [n, new Map()])), pairs = [];
    const folder = p => nameOf(p) || '', jobs = jobsOf(r.files, nodes, touches), kinds = new Set([...jobs].filter(([p]) => list.includes(p)).map(([, j]) => j.name)); can = kinds.size > 1; const own = given && given.described && (!given.by || given.by === 'own') ? byOwn(r, given.described, given.by === 'own' && given.layers || null, paths) : null; if (own && own.layers.length) return {...own, can}; const by = given && given.by && given.by !== 'own' ? given.by : can && (size.size < 2 || mixed(new Map([...jobs].filter(([p]) => list.includes(p))), folder)) ? 'job' : 'folder', order = given && given.layers && given.by !== 'own' && (given.by || 'folder') === by ? given.layers : null;
    if (by === 'job') return can ? byJob(r, list, jobs, at, order, paths) : {...none('The code does not say of enough files what they do, so no layers can be told from it.'), by};
    if (size.size < 2) return none('There are not two folders side by side here that hold code, so no layers can be told from them.');
    for (const l of r.pairs) { const a = nameOf(l.from), b = nameOf(l.to); if (!a || !b || a === b) continue; pairs.push({...l, a, b}); w.get(a).set(b, (w.get(a).get(b) || 0) + 1); }
    const tied = [...size.keys()].filter(n => w.get(n).size || [...w.values()].some(m => m.has(n))), apart = [...size.keys()].filter(n => !tied.includes(n)).sort(); if (!tied.length) return none('The folders here do not use each other, so none stands above another.');
    if (!order && tied.reduce((s, n) => s + size.get(n), 0) < list.length * MOSTLY) return none('Most files here stand in no folder, so the folders say little about layers.');
    let rows; if (order) { const seen = new Set(); rows = order.map(row => row.filter(n => size.has(n) && !seen.has(n) && seen.add(n))).filter(row => row.length); const extra = tied.filter(n => !seen.has(n)); if (extra.length) rows.push(...heights(sorted(extra, w), w)); } else rows = heights(sorted(tied, w), w);
    return {by, can, at, given: !!order, layers: rows.map(q => q.map(n => ({name: n, path: at ? at + '/' + n : n, files: size.get(n), list: list.filter(p => nameOf(p) === n)}))), ...judge(rows, w, pairs), apart, beside: list.filter(p => !nameOf(p)), elsewhere: paths.length - list.length, files: paths.length, left: r.left};
  }
  /* The same with a layer for each thing that files do. Their order is fixed, unless someone chose another. */
  function byJob(r, list, jobs, at, order, paths) {
    const inside = new Set(list), size = new Map(), guess = new Map(), pairs = [], jobOf = p => inside.has(p) && jobs.get(p) || null; for (const p of list) { const j = jobOf(p); if (j) { size.set(j.name, (size.get(j.name) || 0) + 1); if (!j.sure) guess.set(j.name, (guess.get(j.name) || 0) + 1); } }
    const names = JOBS.filter(n => size.has(n)), w = new Map(names.map(n => [n, new Map()])); for (const l of r.pairs) { const a = jobOf(l.from), b = jobOf(l.to); if (!a || !b || a.name === b.name) continue; pairs.push({...l, a: a.name, b: b.name, guess: !a.sure || !b.sure}); w.get(a.name).set(b.name, (w.get(a.name).get(b.name) || 0) + 1); }
    let rows = names.map(n => [n]); if (order) { const seen = new Set(); rows = order.map(q => q.filter(n => size.has(n) && !seen.has(n) && seen.add(n))).filter(q => q.length); for (const n of names) if (!seen.has(n)) rows.push([n]); }
    return {by: 'job', can: true, at, given: !!order, layers: rows.map(q => q.map(n => ({name: n, path: null, files: size.get(n), guess: guess.get(n) || 0, list: list.filter(p => jobOf(p) && jobOf(p).name === n)}))), ...judge(rows, w, pairs), apart: [], beside: list.filter(p => !jobOf(p)), elsewhere: paths.length - list.length, files: paths.length, left: r.left};
  }
  /* What each link does in this order: down, past a layer, or back up. */
  function judge(rows, w, pairs) {
    const tied = rows.flat(), row = new Map(); rows.forEach((q, i) => q.forEach(n => row.set(n, i))); const via = (a, b) => tied.filter(m => row.get(m) > row.get(a) && row.get(m) < row.get(b) && w.get(a).has(m) && w.get(m).has(b)).sort((x, y) => row.get(x) - row.get(y));
    const by = new Map(); for (const l of pairs) { const key = l.a + '\n' + l.b; if (!by.has(key)) { const d = row.get(l.b) - row.get(l.a), v = d > 1 ? via(l.a, l.b) : []; by.set(key, {from: l.a, to: l.b, way: d < 0 ? 'up' : d === 0 ? 'beside' : v.length ? 'skips' : 'down', over: v, count: 0, types: 0, guess: 0, list: []}); } const g = by.get(key); g.count++; if (l.firm === REP.TYPES) g.types++; if (l.guess) g.guess++; g.list.push(l); }
    const all = [...by.values()].sort((x, y) => y.count - x.count || (x.from + x.to < y.from + y.to ? -1 : 1)); for (const g of all) { g.back = (w.get(g.to).get(g.from)) || 0; g.list.sort((x, y) => x.from < y.from ? -1 : x.from > y.from ? 1 : x.to < y.to ? -1 : 1); }
    const sum = way => all.filter(g => g.way === way).reduce((s, g) => s + g.count, 0);
    return {links: all, up: sum('up'), skips: sum('skips'), total: pairs.length};
  }
  /* Two folders that use each other about as often: which of them stands above is hardly more than a choice. */
  const even = g => g.way === 'up' && g.back > 0 && g.count * 2 > g.back;
  /* All of it as text, for a terminal or an AI. */
  function told(r, name, text, unknown) {
    const n = REP.several, line = l => ((text(l.at.id.split('#')[0]) || '').split('\n')[l.at.line - 1] || '').trim().slice(0, 140).replace(/`/g, "'"), short = p => r.at && p.startsWith(r.at + '/') ? p.slice(r.at.length + 1) : p, where = r.at || name, out = [`# Layers of ${name}`, ''];
    if (!r.layers.length) return out.concat(r.why).join('\n') + '\n';
    out.push(r.by === 'own' ? `The layers that were described for this project, from what uses to what is used. The names and descriptions are someone's words, the files and links are read from the code.${unknown ? ` ${n(unknown, 'call')} in this project could not be followed.` : ''}` : r.by === 'job' ? `The files in ${where} by what each of them does, because the folders mix them or because that was chosen. A route, a query or a mark such as @Service in the code says so; where only a name does, it is a guess.${unknown ? ` ${n(unknown, 'call')} in this project could not be followed.` : ''}` : `The folders in ${where}, from what uses to what is used. ${r.given ? 'The order was chosen for this project.' : 'The order is the one in which the fewest links go back up. It is worked out from the links, not from what the names mean.'}${unknown ? ` ${n(unknown, 'call')} in this project could not be followed.` : ''}`, '');
    r.layers.forEach((q, i) => out.push(`${i + 1}. ${q.map(f => `${f.name} (${n(f.files, 'file')}${f.guess ? `, ${f.guess} of them guessed from a name` : ''})${f.says ? ': ' + f.says : ''}`).join(' | ')}`)); if (r.apart.length) out.push('', `Not linked to the others: ${r.apart.join(', ')}`); if (r.beside.length) out.push('', r.by !== 'folder' ? `No layer found for ${n(r.beside.length, 'file')}: ${r.beside.slice(0, 12).map(short).join(', ')}${r.beside.length > 12 ? ', ...' : ''}` : `${n(r.beside.length, 'file')} directly in ${where} ${r.beside.length === 1 ? 'is' : 'are'} in no layer.`);
    const part = (title, about, groups, most) => { out.push('', `## ${title}: ${groups.reduce((s, g) => s + g.count, 0) || 'none'} of ${n(r.total, 'link')}`); if (groups.length) out.push('', about); for (const g of groups) { out.push('', `### ${g.from} -> ${g.to}: ${g.count}${g.over.length ? `, past ${g.over.join(', ')}` : ''}`); if (g.types) out.push(`${g.types} of them only for types.`); if (g.guess) out.push(`${g.guess} of them with a file whose layer is a guess.`); if (even(g)) out.push(`${g.to} uses ${g.from} ${n(g.back, 'time')}, so the order of these two is nearly a choice.`); out.push(''); for (const l of g.list.slice(0, most)) out.push(`- ${short(l.at.id.split('#')[0])}:${l.at.line} uses ${short(l.to)}  \`${line(l)}\``); if (g.list.length > most) out.push(`- ... and ${g.list.length - most} more`); } };
    const ways = r.links.filter(g => g.way !== 'up'); if (ways.length) out.push('', '## Who uses whom', '', ...ways.map(g => { const by = new Map(); for (const l of g.list) by.set(l.to, (by.get(l.to) || 0) + 1); const top = [...by].sort((a, b) => b[1] - a[1]); return `- ${g.from} -> ${g.to}: ${n(g.count, 'link')}, to ${top.slice(0, 4).map(([p]) => short(p)).join(', ')}${top.length > 4 ? ` and ${top.length - 4} more` : ''}${g.says ? ` (${g.says})` : ''}`; }));
    part('Links that go back up', 'A layer that uses one above it. Neither can be changed without looking at the other.', r.links.filter(g => g.way === 'up'), 10); part('Links that skip a layer', 'There is a way over the layer in between, and these do not take it. Many projects do that on purpose.', r.links.filter(g => g.way === 'skips'), 3); return out.join('\n') + '\n';
  }
  const ofMap = (data, given) => { const text = p => data.sources[p]; return told(make({nodes: data.nodes, edges: data.edges, touches: data.touches, text, given}), data.project.name, text, data.project.calls.unknown); };
  return {make, ofMap, placer, even, told, JOBS, JOBSAY, NOJOB};
})();
module.exports = LAYERS;
