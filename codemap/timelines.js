'use strict';
/* Timelines: when something happened to the code. Each event is a commit or a tag of the project, and its moment is read from git, never from
   whoever draws it. The code of an event is what is still there of it: the lines that git says this commit wrote last. What git cannot show, such as
   an outage, a meeting or a plan, is refused here. That can be drawn as a sketch, which says on the drawing that nothing proves it. */
const fs = require('fs'), os = require('os'), path = require('path'), {createHash} = require('crypto'), {execFileSync} = require('child_process'), {git, later} = require('./git.js'), saved = require('./saved.js');
const MOSTEVENTS = 40, MOSTFILES = 12, MOSTPIECES = 6, DAY = 864e5;
const RULES = `An event is a commit or a tag of this project. Nothing else can prove when something happened, so an alert, a meeting, a deadline or a plan is
refused, and so is a commit that is not in the history of this code. Overfly reads the moment from git. You never give one.

title    What it is about, in one short sentence.
about    One or two sentences more. May be left out.
lanes    The rows from top to bottom, such as Releases, Payments, Storage. May be left out.
zone     The time zone to show the times in, such as Europe/Paris. Without it, everyone sees their own.
events   "name" is a few words for people, "say" one line on what it meant. "lane" is one of the lanes. "commit" is the hash of the commit, or "tag"
         the name of the tag that proves it. Their order does not matter: Overfly puts them in the order of time. Four to twelve read best.
         A commit stands for itself, a merge for all that came in with it, and a tag for all since the tag before it, or since the tag or commit
         that "since" names. "code" may name the pieces that the event is about. Each needs lines in the code of today that come from this event.
         Without it Overfly takes the pieces with the most such lines. Zooming into an event shows them.
Overfly cannot check that your words fit the commit, and shows what the commit says next to them. Read the commit first, and do not claim more than it shows.`;
const text = (v, most = 400) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, most) : '', many = v => v === undefined || v === null || v === '' ? [] : Array.isArray(v) ? v : [v], words = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');
const zoneOf = v => { const z = text(v, 60); if (!z) return {}; try { new Intl.DateTimeFormat('en', {timeZone: z}); return {zone: z}; } catch { return {no: `"${z}" is no time zone. It is written as in Europe/Paris or UTC`}; } };

/* ---- What git knows. Its answers can come from any project, so no question may start a program of that project: no pager, no signature check, no
   converter of texts and no other tool to compare with. ---- */
const PLAIN = ['--no-textconv', '--no-ext-diff'], SEP = '%x00', SAFE = /^(?![-.])[^\s~^:?*[\\\x00-\x1f]+$/, HASH = /^[0-9a-f]{7,64}$/i;
const ask = (root, args, input) => { try { return git(root, args, {input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe']}).toString(); } catch { return null; } };
const line = (root, args) => { const t = ask(root, args); return t === null ? null : t.trim(); };
/* What git says about commits that are named by their whole hash never changes, so it is asked once. */
const facts = new Map(), fact = (root, args) => { const id = args.filter(a => !PLAIN.includes(a)).join(' '), all = factsOf(root); if (id in all) return all[id]; const v = ask(root, args); if (v !== null) { all[id] = v; (held.get(root) || {}).fresh = true; } return v; }, factsOf = root => { if (!facts.has(root)) facts.set(root, {}); return facts.get(root); };
const LOG = ['log', '--no-show-signature', '--no-color', '--no-decorate', '-z', `--format=%H${SEP}%P${SEP}%cI${SEP}%aI${SEP}%s`];
function commits(out) { const p = (out || '').split('\0'), l = []; for (let i = 0; i + 4 < p.length; i += 5) l.push({commit: p[i].trim(), parents: p[i + 1].split(' ').filter(Boolean), iso: p[i + 2], wrote: p[i + 3], subject: text(p[i + 4], 200)}); return l; }
const commitOf = (root, name) => commits(fact(root, [...LOG, '-1', name, '--']))[0] || null;
const inGit = root => line(root, ['rev-parse', '--is-inside-work-tree']) === 'true', shallow = root => line(root, ['rev-parse', '--is-shallow-repository']) === 'true';
/* The moment that the map is of. */
const headOf = (root, data) => { const h = line(root, ['rev-parse', '--verify', '--quiet', 'HEAD^{commit}']), c = data.project.commit; return c && HASH.test(c) && c !== h ? c : h; };
const isIn = (root, a, b) => fact(root, ['merge-base', '--is-ancestor', a, b]) !== null;
/* All tags, the oldest first: name, moment and the commit it is on. */
function tagsOf(root) {
  const rows = (ask(root, ['for-each-ref', '--sort=creatordate', '--format=%(refname)%09%(creatordate:iso-strict)%09%(objecttype)%09%(objectname)%09%(*objecttype)%09%(*objectname)', 'refs/tags']) || '').split('\n').filter(Boolean).map(r => r.split('\t'));
  return rows.map(([ref, iso, type, id, type2, id2]) => ({tag: ref.slice(10), iso, commit: type === 'commit' ? id : type2 === 'commit' ? id2 : ''})).filter(t => t.commit && t.iso);
}
/* What an event stands for: {from: the state before it, or null for the very start, set: the commits in it}. */
function spanOf(root, c, since) {
  const from = since || c.parents[0] || null, set = new Set([c.commit]); if (since || c.parents.length > 1) for (const h of (fact(root, ['rev-list', c.commit, ...(from ? ['^' + from] : []), '--']) || '').split('\n')) if (h) set.add(h); return {from, set};
}
/* The files that differ between two states, seen from the folder of the map: [{path, add, del}]. */
function filesOf(root, from, to) {
  const base = from || (ask(root, ['hash-object', '-t', 'tree', '--stdin'], '') || '').trim(), out = [];      /* before the first commit there was nothing */
  for (const r of (fact(root, ['diff-tree', '-r', '-z', '--numstat', '--no-renames', '--relative', '--ignore-submodules=all', ...PLAIN, base, to, '--']) || '').split('\0')) { const m = /^(\d+|-)\t(\d+|-)\t([^]+)$/.exec(r.trim()); if (m) out.push({path: m[3], add: +m[1] || 0, del: +m[2] || 0}); } return out;
}
/* Files that have another name by now: Map of the name then to the name now. */
function movedSince(root, then, now) {
  const p = (fact(root, ['diff-tree', '-r', '-z', '--name-status', '-M', '--diff-filter=R', '--relative', '--ignore-submodules=all', ...PLAIN, then, now, '--']) || '').split('\0'), out = new Map(); for (let i = 0; i + 2 < p.length; i += 3) out.set(p[i + 1], p[i + 2]); return out;
}

/* Who wrote each line of the code as it is on the map: [[commit, first line, last line]]. A line whose spaces changed is still the same line. Asking git
   takes a moment for each file, so the answers are kept, for as long as neither the file nor the history changes. */
const held = new Map(), keep1 = root => path.join(saved.folder(), 'lines-' + createHash('sha256').update(root).digest('hex').slice(0, 24) + '.json');
function shelfOf(root, head) {
  let h = held.get(root); if (!h || h.head !== head) { h = {head, files: {}, fresh: false}; try { const k = JSON.parse(fs.readFileSync(keep1(root), 'utf8')); if (k.head === head && k.files) h.files = k.files; if (k.facts) facts.set(root, {...k.facts, ...factsOf(root)}); } catch {} held.set(root, h); } return h;
}
function keepShelf(root) { const h = held.get(root); if (!h || !h.fresh) return; h.fresh = false; try { const f = keep1(root), part = f + '.' + process.pid + '.part'; fs.mkdirSync(path.dirname(f), {recursive: true, mode: 0o700}); fs.writeFileSync(part, JSON.stringify({head: h.head, files: h.files, facts: Object.fromEntries(Object.entries(factsOf(root)).filter(([, v]) => v.length < 2e5))}), {mode: 0o600}); fs.renameSync(part, f); } catch {} }
function writersOf(root, data, head, p) {
  const source = data.sources[p]; if (typeof source !== 'string') return []; const shelf = shelfOf(root, head), key = keyOf(source), had = shelf.files[p]; if (had && had.key === key) return had.runs; return put1(shelf, p, key, ask(root, blameOf(line(root, ['rev-parse', 'HEAD']), head, p), source));
}
const keyOf = s => createHash('sha256').update(s).digest('hex').slice(0, 24), blameOf = (now, head, p) => ['blame', '--incremental', '-w', '--no-textconv', '--contents', '-', ...(now === head ? [] : [head]), '--', p];
function put1(shelf, p, key, out) {
  const runs = [];
  for (const l of (out || '').split('\n')) { const m = /^([0-9a-f]{40,64}) \d+ (\d+) (\d+)$/.exec(l); if (m && !/^0+$/.test(m[1])) runs.push([m[1], +m[2], +m[2] + +m[3] - 1]); } runs.sort((a, b) => a[1] - b[1]);
  if (out !== null) { shelf.files[p] = {key, runs}; shelf.fresh = true; } return runs;
}
/* The same for many files, a few at a time next to each other. The check waits for its answers, so this happens in a process of its own. */
function warm(root, data, head, paths) {
  const shelf = shelfOf(root, head), left = [...new Set(paths)].filter(p => typeof data.sources[p] === 'string' && (shelf.files[p] || {}).key !== keyOf(data.sources[p])); if (left.length < 4) return; const now = line(root, ['rev-parse', 'HEAD']);
  try { const out = JSON.parse(execFileSync(process.execPath, [__filename], {cwd: __dirname, input: JSON.stringify({root, jobs: left.map(p => [blameOf(now, head, p), data.sources[p]])}), maxBuffer: 1 << 30, stdio: ['pipe', 'pipe', 'ignore']}).toString()); left.forEach((p, i) => put1(shelf, p, keyOf(data.sources[p]), out[i])); } catch {}
}
async function answers({root, jobs}) { const out = []; let next = 0; await Promise.all(Array.from({length: Math.min(8, Math.max(2, os.cpus().length))}, async () => { while (next < jobs.length) { const i = next++; out[i] = await later(root, ...jobs[i]); } })); process.stdout.write(JSON.stringify(out)); }
if (require.main === module) { answers(JSON.parse(fs.readFileSync(0, 'utf8'))); return; }
/* The pieces of code that lines belong to: a function or method as a whole, else the class or type around them, else the file. */
const pieces1 = new WeakMap(), isDone = n => /^(function|method|component)$/.test(n.kind);
function pieceAt(data, p) {
  if (!pieces1.has(data)) { const by = new Map(); for (const n of data.nodes) if (n.range && n.path && !/#L\d+/.test(n.id) && !/^(file|docs|project|folder|variable|block)$/.test(n.kind)) { if (!by.has(n.path)) by.set(n.path, []); by.get(n.path).push(n); } pieces1.set(data, by); }
  const all = pieces1.get(data).get(p) || [], long = n => n.range.endLine - n.range.startLine;
  return no => { const here = all.filter(n => n.range.startLine <= no && n.range.endLine >= no), f = here.filter(isDone).sort((a, b) => long(b) - long(a))[0]; return f ? f.id : (here.sort((a, b) => long(a) - long(b))[0] || {id: p}).id; };
}
const isTest = p => /(^|\/)(tests?|__tests__|spec|e2e)\/|\.(test|spec)\.\w+$/.test(p);
/* What is left of an event in the code on the map: Map of piece to {id, lines, runs}. Lines that hold nothing but a bracket or a space are not counted. */
function leftOf(root, data, head, paths, set) {
  const out = new Map(); for (const p of paths) {
    const src = (data.sources[p] || '').split('\n'), says = i => /[\p{L}\p{N}]/u.test(src[i - 1] || ''), at = pieceAt(data, p); for (const [c, a, b] of writersOf(root, data, head, p)) if (set.has(c)) for (let i = a; i <= b; i++) { if (!says(i)) continue; const id = at(i); if (!out.has(id)) out.set(id, {id, path: p, lines: 0, runs: []}); const q = out.get(id), r = q.runs[q.runs.length - 1]; q.lines++; if (r && (r[1] === i - 1 || r[1] === i - 2 && !says(i - 1))) r[1] = i; else q.runs.push([i, i]); }
  } return out;
}

/* ---- One timeline, held against git ---- */
function check(d, data, F, root) {
  const problems = [], notes = [], bad = s => problems.push(s), out = {type: 'timeline', title: text(d.title, 120), about: text(d.about), areas: many(d.lanes).map(a => text(a, 40)).filter(Boolean), parts: [], steps: [], refused: [], problems, notes}, z = zoneOf(d.zone); if (z.no) bad(z.no); else if (z.zone) out.zone = z.zone;
  if (!out.title) { bad('it has no "title"'); out.title = 'Timeline without a name'; } const events = many(d.events); if (!events.length) { bad('it has no "events"'); return out; } if (events.length > MOSTEVENTS) bad(`it has ${events.length} events; more than ${MOSTEVENTS} cannot be read`);
  const head = root && inGit(root) ? headOf(root, data) : null; if (!head) { bad(root && inGit(root) ? 'this git project has no commit yet, so nothing proves when something happened' : 'this folder is not one git project, so nothing proves when something happened'); return out; }
  shelfOf(root, head); const part1 = shallow(root), ids = new Set(), used = new Map(), found = []; let tags = null;
  for (const [i, e] of events.slice(0, MOSTEVENTS).entries()) {
    if (!e || typeof e !== 'object') { bad(`event ${i + 1} is not an object`); continue; } const name = text(e.name, 80), say = text(e.say, 200), no = `event ${i + 1}`; let id = text(e.id, 60) || name || no; if (ids.has(id)) { if (e.id !== undefined) { bad(`two events have the id "${id}"`); continue; } id += ' ' + (i + 1); } ids.add(id); if (!name) bad(`${no} has no "name"`);
    const refuse = why => { out.refused.push({from: id, to: id, say: name, no: i + 1, why}); bad(`${no}, "${name}", is not proven by git: ${why}`); }, tag = text(e.tag, 200), hash = text(e.commit, 200), proof = e.proof && typeof e.proof === 'object' ? e.proof : null; let c = null, iso = '', changed = '';
    if (!tag && !hash) { refuse('it names no "commit" and no "tag", and only these prove when something happened. What git cannot show, such as an outage or a plan, can only be drawn with save_sketch'); continue; } if (tag && hash) { refuse('it names a commit and a tag. Take the one that it is about'); continue; }
    if (tag) { const t = (tags ||= tagsOf(root)).find(t => t.tag === tag); if (!t) { refuse(`there is no tag "${tag}"${tags.length ? '. The last ones: ' + tags.slice(-6).map(t => t.tag).join(', ') : ', and there are no other tags either'}${part1 ? '. This copy has only a part of the history' : ''}`); continue; } c = commitOf(root, t.commit); iso = t.iso; }
    else { if (!HASH.test(hash)) { refuse(`"${hash}" is not the hash of a commit. A branch does not count, because it moves`); continue; } const full = line(root, ['rev-parse', '--verify', '--quiet', hash + '^{commit}']); c = full && commitOf(root, full); if (!c) { refuse(`git has no commit ${hash} here${part1 ? '. This copy has only a part of the history: "git fetch --unshallow" gets the rest' : ''}`); continue; } iso = c.iso; }
    if (!c || Number.isNaN(Date.parse(iso))) { refuse('git gives no moment for it'); continue; } const key = c.commit + (tag ? ' ' + tag : ''); if (used.has(key)) { refuse(`event ${used.get(key)} is the same ${tag ? 'tag' : 'commit'}`); continue; }
    const own = isIn(root, c.commit, head); if (!own && !tag) { refuse(`commit ${c.commit.slice(0, 7)} is not in the history of this code`); continue; }
    /* A moment that is given all the same has to be the one that git has. */
    const given = text(e.at || e.date || e.when, 60); if (given) { const day = /^\d{4}-\d\d-\d\d$/.test(given), t = Date.parse(given); if (day ? given !== iso.slice(0, 10) && given !== new Date(iso).toISOString().slice(0, 10) : !(Math.abs(t - Date.parse(iso)) < 6e4)) { refuse(`it says ${given}, and git has ${iso}`); continue; } }
    let since = null; if (e.since !== undefined) { const s = text(e.since, 200), full = SAFE.test(s) && ((tags ||= tagsOf(root)).find(t => t.tag === s) || {}).commit || HASH.test(s) && line(root, ['rev-parse', '--verify', '--quiet', s + '^{commit}']); if (!full || full === c.commit || !isIn(root, full, c.commit)) { refuse(`"since" names "${s}", which is not a tag or commit before it`); continue; } since = full; }
    else if (tag && c.parents.length) { const b = line(root, ['describe', '--tags', '--abbrev=0', c.commit + '^']); since = b && ((tags ||= tagsOf(root)).find(t => t.tag === b) || {}).commit || ''; }
    if (proof && (proof.commit && proof.commit !== c.commit || proof.at && Date.parse(proof.at) !== Date.parse(iso))) { changed = tag ? `the tag ${tag} was moved since this was saved` : 'its moment in git has changed since this was saved'; notes.push(`${no}: ${changed}`); }
    used.set(key, i + 1); const span = since === '' ? {from: null, set: new Set((fact(root, ['rev-list', c.commit, '--']) || '').split('\n').filter(Boolean))} : spanOf(root, c, since), files = filesOf(root, span.from, c.commit);
    const q = {id, name: name || `Event ${i + 1}`, say, area: text(e.lane, 40), kind: tag ? 'release' : c.parents.length > 1 ? 'merge' : 'commit', system: '', when: Date.parse(iso), ids: [], tables: [], gone: [], git: {commit: c.commit, ...(tag ? {tag} : {}), iso, subject: c.subject, many: span.set.size, files: files.length, add: files.reduce((s, f) => s + f.add, 0), del: files.reduce((s, f) => s + f.del, 0)}, own: {}}; if (q.area && !out.areas.includes(q.area)) out.areas.push(q.area);
    if (since && e.since !== undefined) q.git.since = text(e.since, 200); if (Math.abs(Date.parse(c.wrote) - Date.parse(c.iso)) > DAY && !tag) q.git.wrote = c.wrote; if (!own) { q.aside = true; notes.push(`${no}: the tag ${tag} is on another line of the history, so none of the code on this map is said to come from it`); }
    const now = files.some(f => !(f.path in data.sources)) ? movedSince(root, c.commit, head) : new Map(), size = f => (f.add + 1) * (isTest(f.path) ? .3 : 1), here = own ? files.map(f => ({...f, path: f.path in data.sources ? f.path : now.get(f.path)})).filter(f => f.path && f.path in data.sources && f.add).sort((a, b) => size(b) - size(a)) : [];
    const refs = many(e.code).filter(r => typeof r === 'string' && r.trim()).map(r => F.find(r.trim())), lost = refs.find(r => r.no) || refs.find(r => r.table) && {no: 'a table cannot be named here. Name the file that makes it'}; if (lost) { refuse(lost.no); continue; }
    if (refs.length && !own) { refuse(`the tag ${tag} is on another line of the history, so "code" cannot come from it`); continue; }
    const asked = refs.map(r => F.byId.get(r.id)), wants = here.filter(f => asked.some(n => n.path === f.path || n.kind === 'folder' && f.path.startsWith(n.path + '/'))).map(f => f.path), list = [...new Set([...wants, ...here.slice(0, MOSTFILES).map(f => f.path)])]; found.push({q, i, asked, files, now, here, list, set: span.set, refuse, changed});
  }
  warm(root, data, head, found.flatMap(f => f.list)); const drawn = []; for (const {q, i, asked, files, now, here, list, set, refuse, changed} of found) {
    const left = leftOf(root, data, head, list, set);
    if (asked.length) {
      const runs = n => [...left.values()].filter(l => n.kind === 'folder' ? l.path.startsWith(n.path + '/') : l.path === n.path).flatMap(l => l.runs).filter(([a, b]) => !n.range || n.kind === 'file' || b >= n.range.startLine && a <= n.range.endLine), none = asked.find(n => !runs(n).length); if (none) { refuse(files.some(f => (now.get(f.path) || f.path) === none.path) ? `it changed ${none.path}, but no line of ${none.id} as it is now comes from it` : `it did not change ${none.id}`); continue; }
      for (const n of asked) { q.ids.push(n.id); if (n.range && n.kind !== 'file') q.own[n.id] = runs(n).map(([a, b]) => [Math.max(a, n.range.startLine), Math.min(b, n.range.endLine)]); else q.own[n.id] = n.kind === 'folder' ? [] : runs(n); } q.given = true; { const on = new Set(), says = (p, i) => /[\p{L}\p{N}]/u.test((data.sources[p] || '').split('\n')[i - 1] || ''); for (const l of left.values()) for (const n of asked) if (n.kind === 'folder' ? l.path.startsWith(n.path + '/') : l.path === n.path) for (const [a, b] of l.runs) for (let j = a; j <= b; j++) if ((!n.range || n.kind === 'file' || n.kind === 'folder' || j >= n.range.startLine && j <= n.range.endLine) && says(l.path, j)) on.add(l.path + ':' + j); q.mine = on.size; }
    } else {
      const all = [...left.values()], inner = new Set(all.filter(l => l.id !== l.path).map(l => l.path)), weigh = l => l.lines * (isTest(l.path) ? .3 : 1), best = all.filter(l => l.id !== l.path || !inner.has(l.path)).sort((a, b) => weigh(b) - weigh(a)); for (const l of best.slice(0, MOSTPIECES)) { q.ids.push(l.id); q.own[l.id] = l.runs; } if (best.length > MOSTPIECES) q.more = best.length - MOSTPIECES;
    }
    q.left = [...left.values()].reduce((s, l) => s + l.lines, 0); if (here.length > list.length) q.some = list.length; if (changed) q.changed = changed; drawn.push([q, i]);
  }
  keepShelf(root); out.refused.sort((a, b) => a.no - b.no); drawn.sort(([a, i], [b, j]) => a.when - b.when || i - j); for (const [q] of drawn) { if (!q.area && out.areas.length) q.area = out.areas[0]; out.parts.push(q); out.steps.push({from: q.id, to: q.id, say: q.name, how: 'event', via: [], ...(q.ids.length ? {at: q.ids[0], goal: q.ids[0], line: ((q.own[q.ids[0]] || [])[0] || [0])[0]} : {}), ...(q.changed ? {changed: q.changed} : {})}); }
  if (part1) notes.push('this copy of the project has only a part of its history, so older events cannot be proven here'); return out;
}
const pieceSays = q => q.aside ? 'on another line of the history' : !q.ids.length ? 'nothing of it is in the code as it is now' : `${q.given ? `${words(q.mine, 'line')} of ${q.ids.join(', ')} as it is now ${q.mine === 1 ? 'comes' : 'come'} from it, and ${q.left.toLocaleString('en')} in the whole code${q.some ? `, counted in the ${q.some} files it changed most` : ''}` : `${words(q.left, 'line')} of the code as it is now ${q.left === 1 ? 'comes' : 'come'} from it${q.some ? `, in the ${q.some} files it changed most` : ''}: ${q.ids.join(', ')}${q.more ? ` and ${q.more} more` : ''}`}`;
const proves = q => `${q.git.tag ? 'tag ' + q.git.tag + ' on ' : ''}commit ${q.git.commit.slice(0, 10)}, ${q.git.iso}: "${q.git.subject}"${q.git.many > 1 ? `, with ${words(q.git.many, 'commit')}` : ''}\n         ${pieceSays(q)}`;
const report = d => { const by = new Map(d.parts.map(p => [p.id, p])); return d.steps.map((s, i) => `     ${String(i + 1).padStart(2)}. ${s.say}\n         ${proves(by.get(s.from))}`).join('\n'); };
/* As it is kept: what names the event in git, and what git said, so that a tag that was moved is seen. */
const plain = (d, kept) => kept({type: 'timeline', title: d.title, about: d.about, lanes: d.areas, zone: d.zone, events: d.parts.map(p => kept({id: p.id, name: p.name, say: p.say, lane: p.area, tag: p.git.tag, commit: p.git.tag ? undefined : p.git.commit, since: p.git.since, code: p.given ? p.ids : undefined, proof: {commit: p.git.commit, at: p.git.iso, says: p.git.subject}}))});

/* ---- For an AI that builds one: what happened when ---- */
function history(root, data, F, {code, words: find, since, until, limit}) {
  if (!inGit(root)) return {no: 'This folder is not one git project, so nothing proves when something happened.'}; const head = headOf(root, data); if (!head) return {no: 'This git project has no commit yet.'}; const most = Math.min(Number.isInteger(limit) && limit > 0 ? limit : 40, 200), when = v => { const t = Date.parse(text(v, 40)); return Number.isNaN(t) ? null : t; }, from = since === undefined ? -Infinity : when(since), to = until === undefined ? Infinity : /^\d{4}-\d\d-\d\d$/.test(text(until)) ? when(until) + DAY - 1 : when(until); if (from === null || to === null || Number.isNaN(to)) return {no: '"since" and "until" are dates, such as 2026-03-01.'};
  const on = c => { const t = Date.parse(c.iso); return t >= from && t <= to; }, row = c => `${c.commit.slice(0, 10)}  ${c.iso}  ${c.parents.length > 1 ? '[merge] ' : ''}${c.subject}`, note = shallow(root) ? '\n\nThis copy has only a part of the history, so what is older cannot be shown or proven here.' : '', cut = l => l.length > most ? [...l.slice(-most), `(the last ${most}; "since", "until" or "limit" shows others)`] : l;
  let paths = [], own = null; if (code !== undefined) {
    const f = F.find(text(code, 300)); if (f.no || f.table) return {no: f.no || 'A table has no history of its own. Name the file that makes it.'}; const n = F.byId.get(f.id); if (n.path && n.id !== '.') paths = [n.path];
    /* Of one function, those of which lines are left: only they can prove an event about it. */
    if (n.range && n.kind !== 'file' && n.kind !== 'folder') { own = new Map(); for (const [c, a, b] of writersOf(root, data, head, n.path)) { const x = Math.min(b, n.range.endLine) - Math.max(a, n.range.startLine) + 1; if (x > 0) own.set(c, (own.get(c) || 0) + x); } keepShelf(root); const all = [...own.keys()].map(c => commitOf(root, c)).filter(c => c && on(c)).sort((a, b) => Date.parse(a.iso) - Date.parse(b.iso)); return all.length ? `Commits that wrote the lines of ${n.id} as it is now:\n${cut(all.map(c => row(c) + `  (${words(own.get(c.commit), 'line')})`)).join('\n')}${note}` : `No commit in that time wrote a line of ${n.id} as it is now.${note}`; }
  }
  const q = text(find, 200), all = commits(ask(root, [...LOG, ...(q ? ['--regexp-ignore-case', '--fixed-strings', '--grep=' + q] : []), ...(paths.length || q ? [] : ['--first-parent']), '-n', '5000', head, '--', ...paths.map(p => ':(literal)' + p)])).filter(on).reverse().sort((a, b) => Date.parse(a.iso) - Date.parse(b.iso)), low = q.toLowerCase(), tags = paths.length ? [] : tagsOf(root).filter(t => on(t) && (!q || t.tag.toLowerCase().includes(low)));
  if (!all.length && !tags.length) return `Nothing in the history fits.${note}`; return [tags.length ? `Tags (${tags.length}), the oldest first:\n${cut(tags.map(t => `${t.tag}  ${t.iso}  on ${t.commit.slice(0, 10)}`)).join('\n')}` : '', all.length ? `Commits (${all.length}${all.length === 5000 ? ' or more' : ''})${paths.length ? ' of ' + paths[0] : q ? ` with "${q}"` : ' on the main line'}, the oldest first:\n${cut(all.map(row)).join('\n')}` : ''].filter(Boolean).join('\n\n') + note;
}

/* ---- A timeline without proof, for a sketch: what someone tells, such as a plan or an outage. ---- */
const KINDS = ['change', 'alert', 'action', 'recovery', 'plan'], IDEAS = `A timeline can be a sketch as well: "events" in the place of "parts" and "steps", for what git does not know, such as a plan or an outage that the user tells about.
events   "name", "say", "lane" (one of "lanes", the rows from top to bottom), "kind" (${KINDS.join(', ')}) and "at": 2027, 2027-03, 2027-03-15, or a moment
         with its time zone such as 2027-03-15T10:05:00+01:00. All of them have a time of day or none has. Never make up a moment: ask the user, or
         leave the event out.
zone     The time zone to show moments in, such as Europe/Paris.`;
function momentOf(v) {
  const s = text(typeof v === 'number' ? String(v) : v, 40); let m = /^(\d{4})(?:-(\d\d)(?:-(\d\d))?)?$/.exec(s); if (m) { const t = new Date(Date.UTC(+m[1], (m[2] || 1) - 1, m[3] || 1)); return t.toISOString().startsWith(s) ? {when: +t, by: m[3] ? 'day' : m[2] ? 'month' : 'year', at: s} : {no: `"${s}" is no date`}; }
  m = /^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.exec(s); if (!m) return {no: /T\d/.test(s) ? `"${s}" does not say its time zone. End it with Z or, for example, +01:00` : `"${s}" is no moment. Write 2027, 2027-03, 2027-03-15 or 2027-03-15T10:05:00+01:00`}; const day = new Date(m[1] + 'T00:00:00Z'), t = Date.parse(s); return Number.isNaN(t) || Number.isNaN(+day) || !day.toISOString().startsWith(m[1]) ? {no: `"${s}" is no moment`} : {when: t, by: 'time', at: s};
}
/* Fills in a sketch that has events. */
function idea(raw, out, bad, coded) {
  out.form = 'timeline'; out.areas = many(raw.lanes).map(a => text(a, 40)).filter(Boolean); const z = zoneOf(raw.zone), events = many(raw.events), ids = new Set(), were = many(raw.refused).filter(r => r && typeof r === 'object'), all = []; if (z.no) bad(z.no); else if (z.zone) out.zone = z.zone; if (many(raw.parts).length || many(raw.steps).length) bad('it has "events", so it can have no "parts" and "steps"'); if (!events.length) bad('it has no "events"'); if (events.length > MOSTEVENTS) bad(`it has ${events.length} events; more than ${MOSTEVENTS} cannot be read`);
  for (const [i, e] of events.slice(0, MOSTEVENTS).entries()) {
    const no = `event ${i + 1}`; if (!e || typeof e !== 'object') { bad(no + ' is not an object'); continue; } const name = text(e.name, 80), kind = text(e.kind, 20), m = momentOf(e.at), has = [...coded(e).filter(f => f !== 'at'), ...['commit', 'tag', 'since'].filter(f => e[f] !== undefined)]; let id = text(e.id, 60) || name || no; if (ids.has(id)) id += ' ' + (i + 1); ids.add(id);
    if (!name) bad(no + ' has no "name"'); if (has.length) bad(`${no} has "${has.join('", "')}". A sketch cannot name code or commits. What a commit proves belongs in a timeline that is no sketch`); if (kind && !KINDS.includes(kind)) bad(`${no} has the kind "${kind}". There are: ${KINDS.join(', ')}`); if (m.no) { bad(`${no}: ${e.at === undefined ? 'it has no "at"' : m.no}`); continue; }
    const q = {id, name, say: text(e.say, 200), area: text(e.lane, 40), kind: KINDS.includes(kind) ? kind : '', idea: true, system: '', when: m.when, by: m.by, at: m.at, ids: [], tables: [], gone: []}, r = were.find(r => r.from === id && text(r.say, 200) === name); if (q.area && !out.areas.includes(q.area)) out.areas.push(q.area); all.push([q, i, r]);
  }
  if (new Set(all.map(([q]) => q.by === 'time')).size > 1) bad('some events have a time of day and others do not, so they cannot stand on one line'); all.sort(([a, i], [b, j]) => a.when - b.when || i - j); for (const [q, , r] of all) { if (!q.area && out.areas.length) q.area = out.areas[0]; out.parts.push(q); out.steps.push({from: q.id, to: q.id, say: q.name, how: 'idea', via: [], ...(r ? {refused: text(r.why, 400) || 'git does not prove it'} : {})}); } return out;
}
module.exports = {check, plain, proves, report, history, idea, momentOf, RULES, IDEAS, KINDS};
