/* ---- Cycles and hotspots: what report.js one folder up finds, in the sidebar, each with its place on the map. A cycle is shown as a route
   that ends where it begins, and hotspots as numbers on the parts they are in: `route.of` says that a route is one of these. ---- */
let reported = null, reportAt = {tab: '', cycle: null, ring: 0};
function report() {
  if (reported && reported.root === root) return reported; const r = REPORT.make({nodes: M.nodes, edges: M.edges, text: p => M.sources[p], gone: p => !N.has(p), history: M.history || null});
  reportAt = {tab: '', cycle: null, ring: 0}; return reported = Object.assign(r, {root});
}
const reportOn = () => routing && $('panel').classList.contains('report') && !$('panel').classList.contains('layers'), lastOf = id => id.split('/').pop() || root.name;
/* Many files are called index.js or __init__.py: those bring their folder along. */
const fileSay = id => N.get(id) && N.get(id).kind === 'file' ? called(N.get(id)) : lastOf(id), ringSay = files => files.length > 4 ? [...files.slice(0, 3).map(fileSay), '…', fileSay(files[files.length - 1])].join(' → ') : files.map(fileSay).join(' → ');
function reportMarks(marks, steps) { if (route) route = null; $('route').setAttribute('aria-pressed', false); if (marks || steps) route = {of: 'report', from: null, to: null, pick: null, marks: marks || null, found: steps ? {ways: [{steps}]} : null, at: 0, step: -1, t0: 0}; dirty(); }
function reportOpen() { if (reportOn()) return reportOff(); if (mask) maskClose(); if (act) stopFollow(); const r = report(); reportAt.cycle = null; reportAt.tab ||= r.cycles.length || r.folders.length || !r.hot.length ? 'cycles' : 'hot'; reportList(); aside(); }
function reportOff() { const on = reportOn(); reportMarks(); if (on) shutSide(); }
/* Escape: from one cycle back to all of them, and from there back to the map. */
function reportBack() { if (reportOn() && reportAt.cycle) { reportAt.cycle = null; reportList(); } else reportOff(); }
function reportHead(name, about) { sel = null; const h = head(root, name, about, ''); h.top.querySelector('.kind').remove(); routing = true; sideState(); $('panel').classList.add('route', 'report'); $('panel').setAttribute('aria-label', 'Cycles and hotspots'); return h; }
/* Pointing at a row brings up what it is about on the map. */
const pointing = (b, n) => { b.onpointerenter = e => { if (e.pointerType === 'touch' || !n) return; const s = shown(n); if (s !== root) { hot = s; dirty(); } }; b.onpointerleave = () => { if (hot) { hot = null; dirty(); } }; return b; };
function reportRows(list, make, most = 12) {
  const slot = el('div', {className: 'rows'}); slot.append(...list.slice(0, most).map(make)); if (list.length <= most) return [slot]; const b = el('button', {className: 'more', textContent: 'Show ' + (list.length - most).toLocaleString('en') + ' more', onclick: () => { slot.append(...list.slice(most).map((v, i) => make(v, i + most))); b.remove(); }}); return [slot, b];
}
function reportList() {
  const r = report(), {top, body} = reportHead('Cycles and hotspots', ''), cycles = r.cycles.length + r.folders.length, note = text => el('p', {className: 'note', textContent: text}), fine = text => body.append(el('section', {className: 'fine'}, note(text)));
  top.append(el('div', {className: 'tabs'}, ...[['cycles', 'Cycles', cycles], ['hot', 'Hotspots', r.hot.length]].map(([key, name, n]) => { const b = el('button', {textContent: name + ' ' + n.toLocaleString('en'), onclick: () => { reportAt.tab = key; reportList(); if (key === 'hot' && current() !== root) whole(); $('panel').querySelector('.tabs [aria-pressed=true]').focus(); }}); b.setAttribute('aria-pressed', reportAt.tab === key); return b; })));
  if (reportAt.tab === 'hot') {
    const h = r.history, list = r.hot; reportMarks(list.slice(0, 20).map((f, i) => [N.get(f.id), i + 1]).filter(m => m[0]));
    body.append(note(list.length ? 'Read these first, and be careful when you change them. Each is among the first ' + r.first + ' here in at least two ways' + (h ? ': used by many files, long, or changed often.' : ': used by many files, and long.') : 'No file stands out in more than one way.'));
    if (list.length) body.append(...reportRows(list, (f, i) => {
      const say = REPORT.whyHot(f, h), keys = ['users', 'loc', 'changes'], b = row(N.get(f.id), plainPath(f.path).split('/').slice(-2).join('/'), '', i + 1), box = el('div', {className: 'hotrow'}, pointing(b, N.get(f.id))); b.title = f.path; b.lastChild.append(...say.flatMap((t, j) => [...(j ? [', '] : []), el(f.why.includes(keys[j]) ? 'strong' : 'span', {textContent: t})]));
      if (f.long && N.get(f.long.id)) box.append(el('button', {className: 'inner', textContent: 'Its longest function: ' + f.long.name + ', ' + words(f.long.loc, 'line'), onclick: () => go(N.get(f.long.id))})); return box;
    }));
    fine('Bright is what a file stands out in: used by ' + words(r.cut.users, 'other file') + ' or more, ' + words(r.cut.loc, 'line') + ' or more' + (h ? ', changed ' + words(r.cut.changes, 'time') + ' or more. Changes are counted in ' + words(h.commits, 'commit') + ' ' + REPORT.span(h) + (h.part ? ', because the copy of the project here has no older ones' : '') + '.' : '. How often files change is not known here, because git could not tell.') + ' ' + (r.left === 'without tests' ? 'Best guesses and tests' : 'Best guesses, tests and examples') + ' do not count. It says where to look, not that the code is bad.');
    return void dirty();
  }
  reportMarks(); const open = c => () => { reportAt.cycle = c; reportAt.ring = 0; reportCycle(true); }, line = (c, name, about) => { const b = el('button', {className: 'row', title: c.files.join('\n'), onclick: open(c)}, el('b', {textContent: name}), el('span', {textContent: about})); return pointing(b, N.get(c.files[0])); };
  if (!cycles) body.append(note('No cycle was found among ' + words(r.files, 'file') + '. Each file can be read after those it uses.')); else body.append(note('In a cycle, a file uses another one that, over one or more steps, uses it again. None of them can be understood without the others.'));
  if (r.cycles.length) part(body, 'Files', r.cycles.length + '', ...reportRows(r.cycles, c => line(c, ringSay(c.rings[0].files), (c.files.length > c.rings[0].files.length ? words(c.files.length, 'file') + ' that all lead to each other' : words(c.files.length, 'file')) + (c.byImport && c.firm !== REPORT.TYPES && (c.firm === REPORT.TOP ? c.top : c.run) < c.files.length ? ', ' + (c.firm === REPORT.TOP ? c.top + ' of them while loading' : c.run + ' of them when the code runs') : !c.byImport || c.firm === REPORT.TOP ? '' : c.firm === REPORT.TYPES ? ', only by types' : ', not while loading'))));
  if (r.folders.length) part(body, 'Folders', r.folders.length + '', ...reportRows(r.folders, c => line(c, c.files.length > 4 ? words(c.files.length, 'folder') + ', such as ' + ringSay(c.rings[0].files) : ringSay(c.rings[0].files), 'in ' + (c.at ? plainPath(c.at) : root.name))));
  if (r.maybe.length) part(body, 'Perhaps', r.maybe.length + '', note('Only a cycle if a best guess is right.'), ...reportRows(r.maybe.map(m => ({files: m.files, rings: [m], guess: true})), c => line(c, ringSay(c.files), words(c.files.length, 'file')), 5));
  const c = M.project.calls || {}; fine('Read from the code of ' + words(r.files, 'file') + ', ' + r.left + '. ' + (c.unknown ? 'This project has ' + words(c.unknown, 'call') + ' that could not be followed, and what is only tied together while the code runs does not show either.' : 'What is only tied together while the code runs does not show.')); dirty();
}
/* One group: its short cycles, one at a time, each step with the line that proves it. */
function reportCycle(move) {
  const c = reportAt.cycle, folder = c.at !== undefined, ring = c.rings[reportAt.ring], unit = folder ? 'folder' : 'file', steps = ring.steps.map(s => ({a: N.get(s.from), b: N.get(s.to), kind: s.at.kind, sure: s.sure, line: s.at.line, s})).filter(l => l.a && l.b), {top, body} = reportHead(c.files.length > ring.files.length ? words(c.files.length, unit) + ' in a cycle' : ringSay(ring.files), '');
  top.prepend(el('button', {className: 'outer', textContent: '← All cycles', onclick: reportBack})); reportMarks(null, steps.length === ring.steps.length ? steps : null);
  const say = t => body.append(el('p', {className: 'note rnote', textContent: t}));
  const many = c.files.length > ring.files.length; say(folder ? 'These folders use each other, so none of them can be read, moved or tested as a whole without the others.' + (ring.files.length > 1 ? ' It need not be one file that goes round.' : '') : c.guess ? 'One step here is only a best guess, drawn as a broken line. Look at that line of code to know whether this is a cycle.' : many ? REPORT.means(c) : REPORT.means({...ring, byImport: c.byImport, headers: c.headers}));
  const shownRings = c.rings.slice(0, 12); if (shownRings.length > 1) { say('Every one of them leads to every other. ' + (c.rings.length > 12 ? 'The first 12 cycles, the shortest of each kind first:' : 'These are the short cycles in it:')); body.append(el('div', {className: 'which', role: 'group', ariaLabel: 'Cycles'}, ...shownRings.map((x, i) => { const b = el('button', {textContent: i + 1, title: ringSay(x.files), onclick: () => { reportAt.ring = i; reportCycle(true); $('panel').querySelector('.which [aria-pressed=true]').focus(); }}); b.setAttribute('aria-pressed', i === reportAt.ring); return b; }))); }
  if (many && !folder && c.byImport && !c.headers) say('In the one shown here, ' + REPORT.means({...ring, byImport: true}).replace(/^./, c => c.toLowerCase()));
  const ol = el('ol', {className: 'way'}), stop = (n, id, no, i) => { const li = el('li', {}, el('button', {className: 'stop', title: id + '\nSee this step on the map', onclick: () => route && routeStep(i)}, el('i', {textContent: no}), el('b', {}, ...fileSay(id).split(/(?<=[._\/])/).flatMap(t => [t, el('wbr')])), el('span', {textContent: plainPath(id)}))); li.dataset.step = i; return li; };
  const few = Math.min(...ring.steps.map(s => s.count)), one = ring.steps.filter(s => s.count === few).length === 1;
  ring.steps.forEach((s, i) => {
    const li = stop(N.get(s.from), s.from, i + 1, i), code = (fileText(s.at.id.split('#')[0]).split('\n')[s.at.line - 1] || '').trim(), by = el('div', {className: 'by' + (s.sure ? '' : ' far')}, el('em', {textContent: stepSay({kind: s.at.kind, a: N.get(s.at.id) || root, b: N.get(s.at.to) || root}) + (folder ? ', in ' + fileSay(s.at.id.split('#')[0]) : '')})), at = N.get(s.at.id) || N.get(s.at.id.split('#')[0]);
    if (at) by.append(el('button', {textContent: 'line ' + s.at.line, title: 'See it in the code', onclick: () => go(at, s.at.line)})); by.append(el('code', {textContent: code.length > 160 ? code.slice(0, 159) + '…' : code}));
    const more = [s.count > 1 ? 'and ' + words(s.count - 1, 'more place') + (folder && s.links > 1 ? ', from ' + s.links + ' pairs of files' : '') : '', one && ring.steps.length > 1 && s.count === few ? 'the fewest places of all steps, so the easiest to look at if you want to undo the cycle' : '', c.byImport && s.firm === REPORT.LATER ? 'runs only when that code runs' : c.byImport && s.firm === REPORT.TYPES ? 'only types, gone when the code runs' : '', s.sure ? '' : 'best guess'].filter(Boolean).join('; '); if (more) by.append(el('span', {textContent: upper(more)})); li.append(by); ol.append(li);
  });
  ol.append(el('li', {className: 'apart', textContent: 'and so back to ' + fileSay(ring.files[0])})); body.append(ol);
  if (c.files.length > ring.files.length) part(body, 'All of them', c.files.length + '', ...reportRows(c.files, id => { const n = N.get(id); return n ? pointing(row(n, fileSay(id), plainPath(id)), n) : el('div', {className: 'row', textContent: id}); }, 8));
  if (move && route) routeShow(); dirty();
}
/* In the sidebar of someone who is new here. */
function reportPart(body) { if (alone() || nodes.filter(n => n.kind === 'file').length < 4) return; part(body, 'Before you change something', '', el('div', {className: 'rows'}, el('button', {className: 'row', onclick: () => reportOpen()}, el('b', {textContent: 'Cycles and hotspots'}), el('span', {textContent: 'Files that need each other, and files to be careful with'})))); }
