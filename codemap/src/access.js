
/* ---- Who may use a part, as the code says it, and what belongs together through an interface or a base type.
   The engine reads both (access.js there). A page made before that has neither, and then nothing here shows. ---- */
const NARROW = {class: 'closed', family: 'closed', file: 'ring', package: 'ring', module: 'ring'};
function readAccess() {
  const all = ids => (ids || []).map(id => N.get(id)).filter(m => m && !isGone(m)); let any = false;
  for (const n of nodes) { if (n.access) any = true; n.keepsOf = all(n.keeps); n.swaps = all(n.replaces); n.fitsTo = all(n.fits); n.keptBy = []; n.swappedBy = []; n.fitBy = []; }
  for (const n of nodes) if (!isGone(n)) { n.keepsOf.forEach(m => m.keptBy.push(n)); n.swaps.forEach(m => m.swappedBy.push(n)); n.fitsTo.forEach(m => m.fitBy.push(n)); }
  for (const e of document.querySelectorAll('#key .ac')) e.hidden = !any; for (const e of document.querySelectorAll('#key .pm')) e.hidden = !nodes.some(n => n.promise);
}
/* The word for it: the one in the code, or what the language calls it where nothing is written. */
function accessWord(n) {
  const a = n.access, L = n.language, js = /^(javascript|typescript|tsx|jsx)$/.test(L), w = a.word;
  if (a.habit) return 'private by custom'; if (w === '__' || w === '#') return 'private'; if (L === 'go') return a.to === 'all' ? 'exported' : 'not exported'; if (w === 'export' || w === 'exports') return 'exported'; if (w) return w.replace(', @TestVisible', '');
  if (js && a.to === 'file') return 'not exported';
  return a.to === 'all' || L === 'apex' && a.to === 'module' ? 'public' : a.to === 'package' ? 'package-private' : a.to === 'module' ? 'internal' : a.to === 'file' && !/^(rust|c|cpp)$/.test(L) ? 'this file only' : a.to === 'family' ? 'protected' : 'private';
}
/* Who that is, in this language. */
function accessWho(n) {
  const a = n.access, L = n.language, w = a.word || '', own = 'this ' + (n.parent && group(n.parent) === 'type' ? /^(struct|record|enum|trait|actor)$/.test(n.parent.nativeKind || n.parent.kind) ? n.parent.nativeKind || n.parent.kind : n.parent.kind === 'interface' ? 'interface' : 'class' : 'class');
  switch (a.to) {
    case 'class': return a.habit ? 'meant for ' + own + ' only' : L === 'swift' ? own + ', in this file' : /TestVisible/.test(w) ? own + ', and tests' : own + ' only';
    case 'family': return a.habit ? 'meant for ' + own + ' and its subclasses' : L === 'java' ? 'its package, and subclasses' : L === 'ruby' && w === 'private' ? 'the object itself, also in a subclass' : L === 'apex' ? own + ', inner classes, subclasses' + (/TestVisible/.test(w) ? ', tests' : '') : w === 'private protected' ? 'subclasses in this assembly' : own + ' and its subclasses';
    case 'file': return a.habit ? 'meant for this file only' : L === 'rust' ? 'this module, and those inside it' : 'this file only';
    case 'package': return L === 'rust' ? /super/.test(w) ? 'the module around this one' : 'the module it names' : 'its own package only';
    case 'module': return L === 'apex' ? 'all Apex in this org or package' : L === 'csharp' ? w === 'protected internal' ? 'this assembly, and subclasses' : 'this assembly' : L === 'rust' ? 'this crate' : 'this module';
  }
  return L === 'apex' ? 'also code outside the package' : /^impl /.test(w) ? 'whoever can use the trait' : 'everyone';
}
/* A class can be narrower than what is in it. Then the class decides. */
const REACH = ['class', 'family', 'file', 'package', 'module', 'all'];
function heldBy(n) { let p = n.parent, low = null; for (; p; p = p.parent) if (p.access && !p.access.habit && REACH.indexOf(p.access.to) < REACH.indexOf(n.access.to) && (!low || REACH.indexOf(p.access.to) < REACH.indexOf(low.access.to))) low = p; return low; }
/* Kept inside the class or the file; everything else is there for others. In Go the package is the smallest there is. */
const keptIn = n => !!n.access && (/^(class|family|file)$/.test(n.access.to) || n.language === 'go' && n.access.to === 'package');
/* closed and full: only the class. Closed: subclasses too. A ring: the file, the package or the module. Nothing: everyone. */
function lockMark(n, x, y, r, colour) {
  const a = n.access, form = a && NARROW[a.to]; if (!form) return false; g.strokeStyle = g.fillStyle = colour; g.lineWidth = Math.max(1, r * .26); g.beginPath();
  if (form === 'ring') { g.arc(x, y, r * .72, 0, 7); g.stroke(); return true; }
  g.arc(x, y - r * .2, r * .5, Math.PI, 0); g.stroke(); g.beginPath(); g.rect(x - r * .8, y - r * .15, r * 1.6, r * 1.15); if (a.to === 'class' && !a.habit) g.fill(); g.stroke(); return true;
}
/* The methods of a class, or the functions of a file: what others may use first, then what is kept inside. */
function byAccess(n, zone) {
  const inType = group(n) === 'type' && n.kind !== 'module', list = zone.list, promised = list.filter(c => c.promise), rest = list.filter(c => !c.promise), kept = rest.filter(keptIn), open = rest.filter(c => !keptIn(c));
  if (list.length < 3 || n.kind === 'interface') return [zone]; const of = (name, l) => ({...zone, name, list: l}), go = kept.length && kept[0].language === 'go';
  const out = kept.length && open.length ? [of('Open to others', open), of(go ? 'Only in this package' : inType ? 'Kept inside the class' : 'Only in this file', kept)] : rest.length ? [of(zone.name, rest)] : [];
  if (promised.length) { if (out.length) out.push(of('To be written by subclasses', promised)); else return [zone]; } return out;
}
/* The areas are laid out one by one, so the main links between them are chosen here: each part that is kept inside shows who uses it most. */
function bridge(n, zs) {
  const at = new Map(); zs.forEach((z, i) => z.list.forEach(c => at.set(c, i))); const best = new Map();
  for (const p of n.pairs) { const i = at.get(p.a), j = at.get(p.b); if (i === undefined || j === undefined || i === j) continue; p.main = false; const to = p.ab >= p.ba ? p.b : p.a, b = best.get(to); if (!b || p.count > b.count) best.set(to, p); }
  for (const p of [...best.values()].sort((a, b) => b.count - a.count).slice(0, 24)) p.main = true;
}

/* -- interfaces, abstract types, and the code that carries them out */
function buildersOf(n) {
  if (n.builders) return n.builders; const out = new Set(n.fitBy), from = t => { for (const e of t.ins) if (e.kind === 'extends') { let c = e.a; while (c && group(c) !== 'type') c = c.parent; if (c && c !== n) out.add(c); } }; from(n); for (const c of n.kids) if (c.kind === 'block') from(c); return n.builders = [...out];
}
/* What to say about it on a card: [word, name, part that a click leads to]. */
function pacts(n) {
  if (n.pact) return n.pact; const out = [], one = (word, list, many) => { if (list.length) out.push([word, list.length === 1 ? exactName(list[0]) : many ? words(list.length, many) : exactName(list[0]) + ' and ' + (list.length - 1) + ' more', list[0]]); };
  if (n.promise) { if (n.keptBy.length) one('written out in', n.keptBy, 'type'); else out.push(['no code here', group(n.parent) === 'type' && n.parent.kind === 'interface' ? 'whoever implements it writes it' : 'subclasses write it', null]); }
  one('implements', n.keepsOf); one('overrides', n.swaps); if (!n.promise) one('overridden in', n.swappedBy, 'type');
  if (group(n) === 'type') { const by = buildersOf(n); if (n.kind === 'interface') one('implemented by', by, 'type'); else if (n.unfinished) { const left = n.kids.filter(c => c.promise).length; out.push(['abstract', left ? words(left, 'method') + ' left to subclasses' : 'made to be built on', null]); one('built on by', by, 'type'); } one('fits', n.fitsTo); }
  return n.pact = out;
}
const SHARES = {with: 'leaves out records the user may not see', without: 'sees all records, whoever the user is', inherited: 'does as the class that calls it', unsaid: 'depends on the API version'};
const shareWord = s => s.word || (s.why === 'trigger' ? 'without sharing' : s.why === 'parent' ? 'from ' + s.of : s.why === 'new' ? 'with sharing, unsaid' : 'sharing not said');
/* The lines on a card. */
function accessSteps(n, add) { if (n.access) add('access', 0, 18, true); if (n.sharing) add('share', 0, 18, true); pacts(n).slice(0, 3).forEach((p, i) => add('pact', i, 17.5, i < 2)); }
function accessRow(n, x, y, w, u, p) {
  const m = lockMark(n, x + 4.5 * u, y - .5 * u, 4.6 * u, P.hue) ? 15 * u : 0; g.fillStyle = m ? P.hue : P.soft; const l = put(accessWord(n), x + m, y, 11 * u, CODE, w * .55, p); g.fillStyle = P.soft; put(accessWho(n), x + m + l + 9 * u, y, 11.5 * u, TEXT, w - m - l - 9 * u, p);
}
function shareRow(n, x, y, w, u, p) { g.fillStyle = n.sharing.mode === 'without' ? P.red : P.hue; const l = put(shareWord(n.sharing), x, y, 11 * u, CODE, w * .5, p); g.fillStyle = P.soft; put(SHARES[n.sharing.mode], x + l + 9 * u, y, 11.5 * u, TEXT, w - l - 9 * u, p); }
function pactRow(n, i, x, y, w, u, p, own) {
  const [word, name, to] = pacts(n)[i], hit = to && overRow === to; g.fillStyle = tint(n); const l = put(word, x, y, 10.5 * u, CODE, w * .45, p); g.fillStyle = hit ? tint(n) : to ? P.ink : P.soft; put(name, x + l + 9 * u, y, 12 * u, TEXT, w - l - 9 * u, p); if (to && p > .8) spots.push({x, y: y - 8 * u, w, h: 16 * u, n: to, of: n, link: true, dive: own});
}
/* Among the wires of the part you point at: from a promise to what carries it out, and back. The code has no call there. */
function pactTies(it, from, many) {
  for (const [list, kind, dir] of [[it.keepsOf, 'keeps', 0], [it.keptBy, 'keeps', 1], [it.swaps, 'swaps', 0], [it.swappedBy, 'swaps', 1], [it.fitsTo, 'fits', 0], [it.fitBy, 'fits', 1]]) for (const n of list || []) {
    const t = shown(n); if (t === from || inside(from, t) || inside(t, from)) continue; let m = many.get(t); if (m && !m.pact) continue;
    if (!m) many.set(t, m = {t, count: 0, sure: true, by: [0, 0], kinds: [new Map(), new Map()], edges: [[], []], pact: true, hue: P.back}); m.count++; m.by[dir]++; m.kinds[dir].set(kind, (m.kinds[dir].get(kind) || 0) + 1);
  }
}
/* Building on an interface is called implementing it. n is the part we look from, other the one at the far end. */
function verbTo(n, other, kinds, dir) { const top = dir ? n : other, sub = dir ? other : n; return kinds.has('extends') && (top.kind === 'interface' || top.parent && top.parent.kind === 'interface') && sub.kind !== 'interface' ? VERB.keeps[dir] : verb(kinds, dir); }
/* In the sidebar. */
function accessPart(body, n) {
  const say = text => el('p', {className: 'note', textContent: text}), rows = [];
  if (n.access) {
    const by = heldBy(n), L = (M.syntax && M.syntax[n.language] || {}).title || 'the language', w = n.access.word;
    rows.push(say(upper(accessWho(n)) + '.')); if (n.access.habit) rows.push(say('The underscore is only a custom: ' + L + ' stops no one.')); else if (!w && L !== 'the language') rows.push(say('Nothing is written here, so this is the rule of ' + L + '.'));
    if (by) rows.push(say(title(by) + ', which holds it, is ' + accessWord(by) + ', and that comes first: ' + accessWho(by) + '.')); part(body, 'Who can use it', accessWord(n), ...rows);
  }
  if (n.sharing) { const s = n.sharing, why = {trigger: 'A trigger cannot say with or without sharing. It always runs without.', parent: 'Nothing is written here, so it follows ' + s.of + ', the class it builds on.', new: 'Nothing is written here. From API version 67 on that means with sharing.', old: 'Nothing is written here, and the class is for API version ' + s.api + '. Called from another class it does as that class does; called first it runs without sharing.', unknown: 'Nothing is written here, and its API version was not found. From version 67 on that means with sharing; before, it does as the class that calls it.'}[s.why]; part(body, 'Which records it sees', shareWord(s), say(upper(SHARES[s.mode]) + '.'), ...(why ? [say(why)] : [])); }
  const list = (name, l, note) => { if (!l.length) return; const all = [...new Set(l)], slot = el('div', {className: 'rows'}), add = m => row(m, exactName(m), where(m)); slot.append(...all.slice(0, 6).map(add)); const s = part(body, name, String(all.length), ...(note ? [say(note)] : []), slot); if (all.length > 6) s.append(el('button', {className: 'more', textContent: 'Show ' + (all.length - 6) + ' more', onclick: e => { slot.append(...all.slice(6).map(add)); e.target.remove(); }})); };
  if (n.promise && !n.keptBy.length) part(body, 'Written out in', '0', say('This method is only named here. No type on this map writes it out by name; code can also do so on the spot, in a function or a class without a name.'));
  list('Written out in', n.promise ? n.keptBy : [], 'This method is only named here. Which of these runs depends on the object.'); list('Implements', n.keepsOf); list('Overrides', n.swaps); list('Overridden in', n.swappedBy);
  if (group(n) === 'type') { if (n.kind === 'interface' || n.unfinished) list(n.kind === 'interface' ? 'Implemented by' : 'Built on by', buildersOf(n), n.unfinished && n.kind !== 'interface' ? 'This class is not complete by itself: a subclass writes the rest.' : ''); list('Left to write out', n.unfinished ? n.kids.filter(c => c.promise) : []); list('Fits', n.fitsTo, 'It has every method that these ask for. The code does not say so: in Go that is enough.'); }
}
