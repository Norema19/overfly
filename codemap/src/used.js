
/* ---- Who really calls a function, next to who may. A helper is one that only its own class or file calls.
   Tests do not count as callers. Where something could call it unseen, the page says so and does not call it a helper. ---- */
const ENTRY = /^(__\w+__|main|init|initialize|constructor|run|setUp|tearDown|toString|equals|hashCode)$/;
function usedBy(n) {
  if (n.used) return n.used; if (group(n) !== 'function' || !n.range || isGone(n) || n.nativeKind === 'declaration') return n.used = {};
  const home = n.parent, own = group(home) === 'type', callers = new Set(), files = new Set(); const checks = new Set(); let tests = 0, near = false, all = true, front = 0;
  for (const e of n.ins) { if (inside(e.a, n)) continue; if (e.kind === 'readies') { front++; continue; } if (isTest(e.a) && !isTest(n)) { tests++; checks.add(e.a); continue; } callers.add(e.a); const f = fileOf(e.a); if (f !== fileOf(n)) files.add(f); if (inside(e.a, home)) near = true; else all = false; }
  const spring = 'by Spring, before ' + words(front, 'request handler'), maybe = front && callers.size ? 'It is also run ' + spring + '.' : n.promise ? '' : (n.keepsOf || []).length ? 'It can also be called through ' + title(n.keepsOf[0]) + '.' : (n.swaps || []).length ? 'It can also be called through ' + title(n.swaps[0]) + '.' : n.beyond ? 'Its class builds on a library, which may call it as well.' : n.heard ? 'Its name is also used in other files, at places that could not be followed.' : outside(n) ? 'It runs for ' + outside(n) + '.' : ENTRY.test(n.name) || n.name === home.name || n.nativeKind === 'constructor' ? 'It may be called without its name being written.' : '';
  const kind = files.size ? 'others' : callers.size && all && near ? 'in' : callers.size ? 'file' : front ? 'front' : tests ? 'tests' : 'none';
  return n.used = {kind, own, spring, callers: [...callers], files: files.size, tests: checks.size, maybe, helper: kind === 'in' && !maybe && !n.promise, wide: kind === 'in' && !maybe && !n.promise && !!n.access && !keptIn(n)};
}
const isHelper = n => group(n) === 'function' && !!usedBy(n).helper;
function usedSaid(n) {
  const u = usedBy(n); if (n.idle) return 'by nothing in this project'; const by = u.callers && words(u.callers.filter(c => group(c) === 'function').length || u.callers.length, 'caller');
  const more = u.tests && u.kind !== 'tests' ? ', and ' + words(u.tests, 'test') : '';
  const s = {in: (u.own ? 'only inside its class' : 'only inside its file') + ', ' + by, file: 'only in its own file, ' + by, others: 'from ' + words(u.files, 'other file'), front: u.spring, tests: 'only by tests', none: 'no caller found'}[u.kind] || ''; return s && s + more;
}
function usedRow(n, x, y, w, u, p) { const h = isHelper(n); g.fillStyle = h ? P.back : P.soft; const l = put(h ? 'helper' : 'called', x, y, 11 * u, CODE, w * .4, p); g.fillStyle = P.soft; put(usedSaid(n), x + l + 9 * u, y, 11.5 * u, TEXT, w - l - 9 * u, p); }
function usedPart(body, n) {
  if (n.idle) part(body, 'Unused', '', el('p', {className: 'note', textContent: idleSaid(n)}));
  const say = text => el('p', {className: 'note', textContent: text}), list = (name, l, note) => { if (!l.length) return; const slot = el('div', {className: 'rows'}), add = m => row(m, m.name, 'called ' + usedSaid(m)); slot.append(...l.slice(0, 6).map(add)); const s = part(body, name, String(l.length), say(note), slot); if (l.length > 6) s.append(el('button', {className: 'more', textContent: 'Show ' + (l.length - 6) + ' more', onclick: e => { slot.append(...l.slice(6).map(add)); e.target.remove(); }})); };
  if (group(n) === 'function') { const u = usedBy(n); if (!u.kind) return; part(body, 'Who calls it', u.helper ? 'helper' : '', say(upper(usedSaid(n)) + '.'), ...(u.maybe ? [say(u.maybe)] : []), ...(u.wide ? [say('It is open to others, but no one else uses it in this project.')] : [])); return; }
  if (n.kind !== 'file' && group(n) !== 'type') return; const at = n.kind === 'file' ? 'file' : 'class', help = n.kids.filter(isHelper);
  list('Helpers', help.filter(c => !usedBy(c).wide), 'Only this ' + at + ' calls them.'); list('Open, but only used in here', help.filter(c => usedBy(c).wide), 'Others may use these, but nothing else in this project does.');
}
