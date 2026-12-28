'use strict';
/*
 * What changed between two states of the code, told part by part, so that the map can show it.
 *
 *   --changes               your work that is not committed yet, against the last commit
 *   --changes main          this folder as it is now, against the point where it left main
 *   --changes main..topic   the branch topic as it is committed, against the point where it left main
 *   --changes pr:12         pull request 12 of this project, fetched with git, against the point where it left its target branch
 *   --changes <address>     the same, from the address of the pull request on GitHub or of the merge request on GitLab
 *
 * The map is that of the newer state. Each part that is new or different carries `change`; parts that are gone are added to the
 * map as they were, with their old text, so that they can be seen in the place they had.
 */
const {execFileSync} = require('child_process'), quiet = require('./git.js');

const BEFORE = '(before)/';       /* old text is kept under this name, beside the new */
const SAME = 0, ADDED = 1, REMOVED = 2;
const git = (root, args, input) => quiet.git(root, args, {input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe']});
const said = (root, args) => { try { return git(root, args).toString().trim(); } catch { return null; } };

/* A pull request, named by its number or by its address. Nothing but git is needed: GitHub and GitLab keep every request under a name of its own. */
const PULL = /^(?:#|pr[:\/#]?|pull\/|mr[:\/!]?|!)(\d+)$/i, ADDRESS = /^https?:\/\/([^\/]+)\/(.+?)\/(?:-\/)?(pull|merge_requests)\/(\d+)/i;
const isPull = spec => PULL.test(spec) || ADDRESS.test(spec);
const fetched = (root, args) => {
  const {env, reach} = quiet.own(root); if (reach.length) return `the git settings inside this project start a program of their own to fetch (${reach.join(', ')}), so it was not fetched from here. When you trust this project, fetch it yourself: git fetch ${args.join(' ')}`;
  try { execFileSync('git', ['-C', root, 'fetch', '--no-tags', '--no-recurse-submodules', '--quiet', ...args], {cwd: __dirname, stdio: ['ignore', 'pipe', 'pipe'], timeout: 180000, env: {...env, GIT_TERMINAL_PROMPT: '0'}}); return ''; } catch (e) { return String(e.stderr || e.message).trim().split('\n').filter(l => !/^(hint|From) /.test(l)).slice(-2).join(' ') || 'git could not fetch it'; } };
const plain = url => String(url).toLowerCase().replace(/^\w+:\/\/([^@\/]*@)?/, '').replace(/^[^@\/]*@/, '').replace(':', '/').replace(/\.git$/, '').replace(/\/+$/, '');
function pull(root, spec, target) {
  const m = String(spec).match(ADDRESS), n = m ? m[4] : String(spec).match(PULL)[1], remotes = (said(root, ['remote']) || '').split('\n').filter(Boolean), url = r => said(root, ['remote', 'get-url', r]) || '';
  let from, lab;
  if (m) { const want = plain(m[1] + '/' + m[2]); from = remotes.find(r => plain(url(r)) === want) || `https://${m[1]}/${m[2]}.git`; lab = m[3] !== 'pull'; }
  else { from = ['origin', 'upstream', ...remotes].find(r => remotes.includes(r)); if (!from) throw new Error('This git project has no remote, so there is no pull request to fetch. Give the address of the pull request instead.'); lab = /gitlab/i.test(url(from)) || /^(mr|!)/i.test(spec); }
  const word = lab ? 'merge request' : 'pull request', ref = `refs/codemap/pull/${n}`, tries = lab ? ['merge-requests', 'pull'] : ['pull', 'merge-requests'];
  let why = ''; for (const t of m ? tries.slice(0, 1) : tries) { const w = fetched(root, [from, `+refs/${t}/${n}/head:${ref}`]); if (!w) { why = ''; break; } why = why || w; }
  const head = said(root, ['rev-parse', '--verify', '--quiet', ref + '^{commit}']); if (!head) throw new Error(`Could not fetch ${word} ${n} from ${from}. git says: ${why}`);
  /* What it would be merged into: asked for, or told by gh when it is there, or else the main branch of the remote. */
  let into = target || null, title = '', tip = null;
  if (!into && /github\.com/i.test(url(from) || from)) try { const j = JSON.parse(execFileSync('gh', ['pr', 'view', n, '--repo', plain(url(from) || from), '--json', 'baseRefName,title'], {cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000, env: {...process.env, GH_PROMPT_DISABLED: '1'}}).toString()); into = j.baseRefName; title = j.title || ''; } catch {}
  if (!into) { const s = said(root, ['ls-remote', '--symref', from, 'HEAD']), d = s && s.match(/^ref: refs\/heads\/(\S+)\s+HEAD/m); into = d ? d[1] : null; }
  if (!target && into && !fetched(root, [from, `+refs/heads/${into}:refs/codemap/into/${n}`])) tip = said(root, ['rev-parse', '--verify', '--quiet', `refs/codemap/into/${n}^{commit}`]);
  return {head, into, tip, n, word, title, old: why ? ` It could not be fetched again (${why}), so this is how it was the last time.` : ''};
}

/* The two states that are compared. `head` stays null when the newer one is the folder itself. */
function resolve(root, spec) {
  if (said(root, ['rev-parse', '--is-inside-work-tree']) !== 'true') throw new Error(`${root} is not in a git project, so there is no earlier state to compare with.`);
  const commit = name => said(root, ['rev-parse', '--verify', '--quiet', name + '^{commit}']) || (/^[\w./~^-]+$/.test(name) ? said(root, ['rev-parse', '--verify', '--quiet', 'origin/' + name + '^{commit}']) : null);
  const must = name => { const c = commit(name); if (!c) throw new Error(`git does not know "${name}". Give a branch, a tag or a commit.`); return c; };
  const last = commit('HEAD'); if (!last) throw new Error('This git project has no commit yet, so there is nothing to compare with.');
  const short = c => c.slice(0, 7), branch = said(root, ['rev-parse', '--abbrev-ref', 'HEAD']);
  if (spec === true || spec === '') return {base: last, head: null, baseName: 'the last commit', headName: 'your work that is not committed', about: `Your work that is not committed yet, compared with the last commit (${short(last)}).`};
  const dots = String(spec).match(/^(.*?)\.\.\.?(.*)$/), asked = isPull(spec) ? spec : dots && isPull(dots[2]) ? dots[2] : null;
  if (asked) {
    const given = asked === spec ? null : dots[1] || 'HEAD', p = pull(root, asked, given);
    const a = given ? must(given) : p.tip || (p.into && commit(p.into)) || ['main', 'master'].map(commit).find(Boolean); if (!a) throw new Error(`Could not tell what ${p.word} ${p.n} is to be merged into. Say it, as in --changes main..pr:${p.n}`);
    let base = said(root, ['merge-base', a, p.head]) || a, merged = false; const name = `${p.word[0].toUpperCase() + p.word.slice(1)} ${p.n}`, into = given || p.into || 'the main branch';
    /* Already merged: compared with what its target was just before it went in. */
    if (base === p.head && a !== p.head) { const after = new Set((said(root, ['rev-list', '--ancestry-path', `${p.head}..${a}`]) || '').split('\n')), went = (said(root, ['rev-list', '--first-parent', `${p.head}..${a}`]) || '').split('\n').filter(c => c && after.has(c)).pop(), prior = went && commit(went + '^1'); if (prior) { base = said(root, ['merge-base', prior, p.head]) || prior; merged = base !== p.head; } }
    return {base, head: p.head, baseName: into, headName: name, pull: {n: +p.n, title: p.title}, about: `${name}${p.title ? ', "' + p.title + '",' : ''} ${merged ? 'as it was merged' : 'as it is now'} (${short(p.head)}), compared with ${merged ? into + ' just before' : 'the point where it left ' + into} (${short(base)}).${p.old}`};
  }
  const two = String(spec).match(/^(.*?)\.\.\.?(.*)$/), from = two ? two[1] || 'HEAD' : spec, to = two ? two[2] || 'HEAD' : null;
  const a = must(from), b = to ? must(to) : last, base = said(root, ['merge-base', a, b]) || a;
  if (to) return {base, head: b, baseName: from, headName: to, about: `${to} as it is committed (${short(b)}), compared with ${base === a ? from : 'the point where it left ' + from} (${short(base)}).`};
  return {base, head: null, baseName: from, headName: branch && branch !== 'HEAD' ? branch : 'this folder', about: `This folder as it is now${branch && branch !== 'HEAD' ? ', on ' + branch : ''}, compared with ${base === a ? from : 'the point where it left ' + from} (${short(base)}).`};
}

/* Every file that differs: [{status: 'A' | 'M' | 'D' | 'R', path, from}]. Paths are seen from the folder that is mapped. */
function changedFiles(root, at) {
  const out = [], parts = git(root, ['diff', '--name-status', '-M', '-z', '--relative', '--no-ext-diff', at.base, ...(at.head ? [at.head] : []), '--']).toString().split('\0');
  for (let i = 0; i < parts.length - 1;) { const s = parts[i++][0]; if (s === 'R' || s === 'C') { const from = parts[i++], path = parts[i++]; out.push(s === 'R' ? {status: 'R', path, from} : {status: 'A', path}); } else out.push({status: s === 'A' || s === 'D' ? s : 'M', path: parts[i++]}); }
  if (!at.head) for (const p of git(root, ['ls-files', '-o', '--exclude-standard', '-z']).toString().split('\0')) if (p) out.push({status: 'A', path: p});
  return out;
}
/* The files of a commit, below the folder that is mapped: Map of path to size. Links and other projects inside it are left out. */
function tree(root, commit) {
  const out = new Map(); for (const row of git(root, ['ls-tree', '-r', '-l', '-z', commit]).toString().split('\0')) { const m = row.match(/^(\d+) blob \w+ +(\d+)\t([^]*)$/); if (m && m[1] !== '120000') out.set(m[3], +m[2]); }
  return out;
}
/* Many files of one commit in one go: Map of path to bytes. */
function readAt(root, commit, paths) {
  const out = new Map(), ask = paths.filter(p => !p.includes('\n')); if (!ask.length) return out;
  const top = said(root, ['rev-parse', '--show-prefix']) || '', buf = git(root, ['cat-file', '--batch'], ask.map(p => commit + ':' + top + p + '\n').join('')); let at = 0;
  for (const p of ask) { const end = buf.indexOf(10, at), head = buf.toString('utf8', at, end), m = head.match(/ blob (\d+)$/); at = end + 1; if (!m) continue; out.set(p, buf.subarray(at, at + +m[1])); at += +m[1] + 1; }
  return out;
}

/* Which lines stay, come and go between two texts, in the order they are read: [[SAME | ADDED | REMOVED, line of a, line of b]]. Myers. */
function diffLines(a, b) {
  let s = 0, e = 0; const n = a.length, m = b.length; while (s < n && s < m && a[s] === b[s]) s++; while (e < n - s && e < m - s && a[n - 1 - e] === b[m - 1 - e]) e++;
  const A = a.slice(s, n - e), B = b.slice(s, m - e), N = A.length, M = B.length, out = []; for (let i = 0; i < s; i++) out.push([SAME, i, i]);
  const all = () => { for (let i = 0; i < N; i++) out.push([REMOVED, s + i, -1]); for (let j = 0; j < M; j++) out.push([ADDED, -1, s + j]); };
  if (!N || !M) all(); else {
    const max = Math.min(N + M, 4000), off = max + 1, trace = []; let v = new Int32Array(2 * max + 3), found = -1;
    for (let d = 0; d <= max && found < 0; d++) {
      trace.push(v.slice());
      for (let k = -d; k <= d; k += 2) { let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1, y = x - k; while (x < N && y < M && A[x] === B[y]) { x++; y++; } v[off + k] = x; if (x >= N && y >= M) { found = d; break; } }
    }
    if (found < 0) all(); else {
      const mid = []; let x = N, y = M;
      for (let d = found; d > 0; d--) { const w = trace[d], k = x - y, pk = k === -d || (k !== d && w[off + k - 1] < w[off + k + 1]) ? k + 1 : k - 1, px = w[off + pk], py = px - pk; while (x > px && y > py) { x--; y--; mid.push([SAME, s + x, s + y]); } if (x === px) { y--; mid.push([ADDED, -1, s + y]); } else { x--; mid.push([REMOVED, s + x, -1]); } }
      while (x > 0 && y > 0) { x--; y--; mid.push([SAME, s + x, s + y]); } mid.reverse();
      /* Within one run of changes: what went first, then what came. */
      for (let i = 0; i < mid.length;) { if (mid[i][0] === SAME) { out.push(mid[i++]); continue; } let j = i; while (j < mid.length && mid[j][0] !== SAME) j++; const run = mid.slice(i, j); out.push(...run.filter(r => r[0] === REMOVED), ...run.filter(r => r[0] === ADDED)); i = j; }
    }
  }
  for (let i = 0; i < e; i++) out.push([SAME, n - e + i, m - e + i]); return out;
}
const count = ops => { let add = 0, del = 0; for (const o of ops) if (o[0] === ADDED) add++; else if (o[0] === REMOVED) del++; return {add, del}; };

/*
 * old, now: maps made by buildMap, of all the code before and of all the code now, so that links can be compared as well.
 * files: what changedFiles gave. Returns a copy of `now` with the changes in it; `now` itself is left as it is.
 */
function mark(now, old, files, at) {
  const kidsOf = data => { const m = new Map(); for (const n of data.nodes) { if (!m.has(n.parent)) m.set(n.parent, []); m.get(n.parent).push(n); } return m; };
  const nowById = new Map(now.nodes.map(n => [n.id, n])), nowKids = kidsOf(now), oldById = new Map(old.nodes.map(n => [n.id, n])), oldKids = kidsOf(old), to = new Map();      /* to: where each part of before is now */
  const lines = new Map(), linesOf = (data, path) => { const key = (data === now ? 'n' : 'o') + path; let l = lines.get(key); if (!l) lines.set(key, l = (data.sources[path] || '').split('\n')); return l; };
  const text = (data, n) => n.range ? linesOf(data, n.path).slice(n.range.startLine - 1, n.range.endLine) : [];
  const change = new Map(), ghosts = [], sources = {}, lang = {}, sum = {files: {added: 0, changed: 0, removed: 0}, add: 0, del: 0, other: []};
  const each = (kids, n, f) => { f(n); for (const c of kids.get(n.id) || []) each(kids, c, f); };
  /* A part that is gone is put back where it was: in what holds it now, or in a folder that is gone as well. */
  const holder = id => { if (nowById.has(id)) return id; const g = BEFORE + id; if (!ghosts.some(x => x.id === g)) { const f = oldById.get(id); ghosts.push({...f, id: g, parent: holder(f.parent), path: BEFORE + f.path, loc: 0, doc: null, change: {s: 'removed', add: 0, del: 0}}); } return g; };
  /* Parts that seem gone or new wait here first: one of each may be the same code under another name or in another place. */
  const wait = {gone: [], fresh: []}, met = new Map(), taken = new Set(), spread = new Map(), gone = (b, parent) => wait.gone.push([b, parent]), fresh = a => wait.fresh.push(a);
  const eachBut = (kids, n, skip, f) => { if (skip(n)) return; f(n); for (const c of kids.get(n.id) || []) eachBut(kids, c, skip, f); };
  const leave = (b, parent) => eachBut(oldKids, b, n => met.has(n.id), n => {
    if (n.path && !sources[BEFORE + n.path]) { sources[BEFORE + n.path] = old.sources[n.path]; lang[BEFORE + n.path] = n.language; }
    to.set(n.id, BEFORE + n.id); ghosts.push({...n, id: BEFORE + n.id, parent: n === b ? parent : BEFORE + n.parent, path: BEFORE + n.path, change: {s: 'removed', add: 0, del: n.range ? n.range.endLine - n.range.startLine + 1 : 0}});
  });
  const arrive = a => eachBut(nowKids, a, n => taken.has(n.id), n => change.set(n.id, {s: 'added', add: n.range ? n.range.endLine - n.range.startLine + 1 : 0, del: 0}));
  /* The same code elsewhere or under another name. A wrong match would hide that something was removed, so it takes a clear one: the same name with a body that is
     mostly the same, or another name with a body that is nearly the same and long enough to tell, and no second candidate that is about as good. */
  /* Written beside its type or far from it, `impl Cart` stands in the same place when it is in the same file. Code that others may use from now on, or no longer, is the same code. */
  const JOINS = /^(impl|extension)\b/, OPEN = /^(?:(?:pub(?:\([^)]*\))?|export(?: default)?|public|private|protected|internal|fileprivate)\s+)+/;
  const movable = n => n.range && !/^(file|folder|variable|block|docs|imports|module)$/.test(n.kind), body = (data, n, from, into) => { let l = text(data, n).map(s => s.trim().replace(OPEN, '')).filter(Boolean); if (from) { const re = new RegExp('(?<![\\w$])' + from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w$])', 'g'); l = l.map(s => s.replace(re, into)); } return l; };
  const placeOf = (byId, n) => { const p = byId.get(n.parent); return p && !JOINS.test(n.name) && p.kind !== 'file' && p.kind !== 'folder' ? n.path + ', in ' + p.name : n.path; };
  function settle() {
    while (wait.gone.length || wait.fresh.length) {
      const lost = wait.gone.splice(0), came = wait.fresh.splice(0), olds = [], news = [], inB = new Map(), inA = new Map(), metNow = new Set(), takenNow = new Set();
      for (const [b] of lost) each(oldKids, b, n => { if (movable(n) && !met.has(n.id)) { olds.push(n); inB.set(n.id, b); } }); for (const a of came) each(nowKids, a, n => { if (movable(n) && !taken.has(n.id)) { news.push(n); inA.set(n.id, a); } });
      const scores = [], rooms = olds.length * news.length <= 40000;
      for (const b of olds) for (const a of news) {
        if (b.kind !== a.kind && !(/^(function|method)$/.test(b.kind) && /^(function|method)$/.test(a.kind))) continue; const named = b.name === a.name; if (!named && !rooms) continue;
        const tb = body(old, b, named ? null : b.name, a.name), ta = body(now, a), small = Math.min(tb.length, ta.length), big = Math.max(tb.length, ta.length); if (!small || small * 2 < big) continue;
        const same = tb.length === ta.length && tb.every((l, i) => l === ta[i]), near = same ? 1 : 2 * diffLines(tb, ta).filter(o => o[0] === SAME).length / (tb.length + ta.length), there = placeOf(oldById, b) === placeOf(nowById, a);
        const ok = named ? same && small >= 2 || near >= .6 && small >= 3 : there ? near >= .75 && small >= 4 : near >= .85 && small >= 5;
        scores.push({b, a, near: near + (named ? .5 : 0), ok, size: big});
      }
      /* The largest first, so that a type is matched before its methods; a part inside one that is matched goes with it. */
      const within = (kids, n, set, byId) => { for (let p = byId.get(n.parent); p; p = byId.get(p.parent)) if (set.has(p.id)) return true; return false; }, pairs = [];
      /* An `impl` that now stands beside its type did not come with it. */
      const goes = s => { const o = within(oldKids, s.b, metNow, oldById), n = within(nowKids, s.a, takenNow, nowById); return o && n || (o || n) && !JOINS.test(s.b.name); };
      for (const s of scores.sort((x, y) => y.near - x.near || y.size - x.size)) {
        if (!s.ok || met.has(s.b.id) || taken.has(s.a.id) || goes(s)) continue;
        if (scores.some(o => o !== s && (o.b === s.b && !taken.has(o.a.id) || o.a === s.a && !met.has(o.b.id)) && o.near > s.near - .12)) continue;
        met.set(s.b.id, s.a); taken.add(s.a.id); metNow.add(s.b.id); takenNow.add(s.a.id); pairs.push(s);
      }
      /* A part inside something that is matched goes with it, and is paired there by its name. */
      for (const s of pairs) if (goes(s)) { met.delete(s.b.id); taken.delete(s.a.id); }
      for (const [b, parent] of lost) leave(b, parent); for (const a of came) arrive(a);
      for (const [id, a] of met) { if (to.has(id)) continue; const b = oldById.get(id), moved = placeOf(oldById, b) !== placeOf(nowById, a), named = b.name !== a.name; pair(b, a);
        const c = change.get(a.id) || {s: 'changed', add: 0, del: 0}; if (!moved && !named) { if (c.add || c.del) change.set(a.id, c); continue; } c.from = moved ? placeOf(oldById, b) + (named ? ', as ' + b.name : '') : b.name; if (moved) c.moved = true; if (named) c.named = b.name; change.set(a.id, c); }
    }
  }
  /* Parts keep no name that lasts when lines move, so those of one container are paired by kind and name: first the ones that read the same. */
  const alike = (b, a) => { to.set(b.id, a.id); const bk = oldKids.get(b.id) || [], ak = nowKids.get(a.id) || []; bk.forEach((x, i) => ak[i] ? alike(x, ak[i]) : to.set(x.id, a.id)); };
  function pair(b, a) {
    const tb = text(old, b), ta = text(now, a), same = tb.length === ta.length && tb.every((l, i) => l === ta[i]); if (same) { alike(b, a); return false; } to.set(b.id, a.id);
    const ops = diffLines(tb, ta), c = {s: 'changed', ...count(ops)}; if (b.signature && a.signature && b.signature !== a.signature) c.was = b.signature; change.set(a.id, c);
    const ak = nowKids.get(a.id) || [], bk = oldKids.get(b.id) || [];
    if (!ak.length) {
      /* Code: the lines as they are read now, with those that went in between. */
      if (b.path && !sources[BEFORE + b.path]) { sources[BEFORE + b.path] = old.sources[b.path]; lang[BEFORE + b.path] = b.language; }
      for (const x of bk) each(oldKids, x, n => to.set(n.id, a.id));
      c.old = BEFORE + b.path; c.rows = ops.map(o => o[0] === REMOVED ? (b.range.startLine + o[1]) * 4 + REMOVED : (a.range.startLine + o[2]) * 4 + o[0]); return true;
    }
    const key = n => n.kind + '\0' + n.name, left = new Map(); for (const x of bk) { if (!left.has(key(x))) left.set(key(x), []); left.get(key(x)).push(x); }
    const todo = []; for (const y of ak) { const l = left.get(key(y)) || [], ty = text(now, y).join('\n'), i = l.findIndex(x => text(old, x).join('\n') === ty); if (i >= 0) alike(l.splice(i, 1)[0], y); else todo.push(y); }
    /* Loose code is cut into blocks by length and named after what comes first in it, so one new line can cut everything below it in another way.
       These blocks are told apart by their lines and not by their names: a line that only stands in another block now did not change. */
    const plain = (kids, n) => n.kind === 'block' && n.range && !(kids.get(n.id) || []).length, was = [...left.values()].flat().filter(x => plain(oldKids, x)), are = todo.filter(y => plain(nowKids, y));
    if (was.length && are.length) {
      const over = (set, from) => { const at = new Map(); for (const n of set) for (let i = n.range.startLine; i <= n.range.endLine; i++) at.set(i - from, n); return at; }, inOld = over(was, b.range.startLine), inNew = over(are, a.range.startLine), shared = new Map(), rows = new Map(are.map(y => [y, []]));
      for (const o of ops) if (o[0] === SAME) { const x = inOld.get(o[1]), y = inNew.get(o[2]); if (x && y && /\w.*\w/.test(tb[o[1]])) { if (!shared.has(x)) shared.set(x, new Map()); const m = shared.get(x); m.set(y, (m.get(y) || 0) + 1); } }
      const kept = new Set([...shared.values()].flatMap(m => [...m.keys()]));
      /* A line that went is shown in the block that has the next line that stayed or came, or else the one before it. */
      let wait = [], last = null; const put = y => { if (y && kept.has(y)) rows.get(y).push(...wait); wait = []; };
      for (const o of ops) { if (o[0] === REMOVED) { if (shared.has(inOld.get(o[1]))) wait.push(o); continue; } const y = inNew.get(o[2]); if (!y) { put(last); continue; } put(kept.has(y) ? y : last); if (kept.has(y)) rows.get(y).push(o); last = kept.has(y) ? y : last; }
      put(last);
      for (const [x, m] of shared) { to.set(x.id, [...m].sort((p, q) => q[1] - p[1])[0][0].id); if (m.size > 1) spread.set(x.id, [...m.keys()].map(y => y.id)); const l = left.get(key(x)); l.splice(l.indexOf(x), 1); }
      for (const y of kept) {
        todo.splice(todo.indexOf(y), 1); const mine = rows.get(y), n = count(mine); if (!n.add && !n.del) continue;
        if (!sources[BEFORE + b.path]) { sources[BEFORE + b.path] = old.sources[b.path]; lang[BEFORE + b.path] = b.language; }
        change.set(y.id, {s: 'changed', ...n, old: BEFORE + b.path, rows: mine.map(o => o[0] === REMOVED ? (b.range.startLine + o[1]) * 4 + REMOVED : (a.range.startLine + o[2]) * 4 + o[0])});
      }
    }
    for (const y of todo) { const l = left.get(key(y)) || []; if (l.length) pair(l.shift(), y); else fresh(y); }
    for (const l of left.values()) for (const x of l) gone(x, a.id);
    return true;
  }
  for (const f of files) {
    const a = nowById.get(f.path), b = f.status === 'A' ? null : oldById.get(f.from || f.path);
    if (a && a.kind !== 'file' || b && b.kind !== 'file') continue;
    if (!a && !b) { if (sum.other.length < 300) sum.other.push({path: f.path, s: f.status === 'A' ? 'added' : f.status === 'D' ? 'removed' : 'changed'}); continue; }
    if (a && !b) { fresh(a); sum.files.added++; sum.add += a.range ? a.range.endLine - a.range.startLine + 1 : 0; }
    else if (!a) { gone(b, holder(b.parent)); sum.files.removed++; sum.del += b.range.endLine; }
    else { const did = pair(b, a); if (!did && !f.from) continue; const c = change.get(a.id) || {s: 'changed', add: 0, del: 0}; if (f.from) c.from = f.from; change.set(a.id, c); sum.files.changed++; sum.add += c.add; sum.del += c.del; }
  }
  settle();
  /* A folder that is gone is as long as what was in it. */
  const ghost = new Map(ghosts.map(n => [n.id, n])); for (const n of ghosts) if (n.kind === 'file') for (let p = ghost.get(n.parent); p; p = ghost.get(p.parent)) p.loc += n.loc;
  /* Links: one that is there now and was not before is new; one that was there and is not now is gone. Parts of files that did not change are the same parts. */
  const changed = new Set(files.flatMap(f => [f.path, f.from]).filter(Boolean)), where = id => { if (to.has(id)) return to.get(id); const n = oldById.get(id); return !n || n.kind === 'file' && changed.has(n.path) || n.range && n.kind !== 'file' && changed.has(n.path) ? null : nowById.has(id) ? id : ghost.has(BEFORE + id) ? BEFORE + id : null; };
  const key = (a, b, kind) => a + '\0' + b + '\0' + kind, had = new Set(), has = new Set(now.edges.map(e => key(e.from, e.to, e.kind))), lost = [];
  /* A best guess also comes and goes when some other part gets or loses the same name. In code that reads as before that is no change. */
  const chance = (e, from) => e.confidence === 'guessed' && !change.has(from) && !from.startsWith(BEFORE);
  for (const e of old.edges) { const a = where(e.from), b = where(e.to); if (!a || !b || a === b) continue; if (spread.has(e.from)) { const l = spread.get(e.from).map(y => key(y, b, e.kind)).filter(k => has.has(k)); if (l.length) { l.forEach(k => had.add(k)); continue; } }      /* a block that is cut in another way now */
    const k = key(a, b, e.kind); if (!has.has(k) && !had.has(k) && !(chance(e, a) && !b.startsWith(BEFORE))) lost.push({from: a, to: b, kind: e.kind, count: e.count, confidence: e.confidence, sites: [], change: 'removed'}); had.add(k); }
  const edges = now.edges.map(e => had.has(key(e.from, e.to, e.kind)) || chance(e, e.from) && !(change.get(e.to) || {s: ''}).s.startsWith('added') ? e : {...e, change: 'added'}); sum.links = {added: edges.filter(e => e.change).length, removed: lost.length};
  const head = at.head ? {name: at.headName, commit: at.head} : {name: at.headName, commit: null};
  return {...now, nodes: now.nodes.map(n => change.has(n.id) ? {...n, change: change.get(n.id)} : n).concat(ghosts), edges: edges.concat(lost), sources: {...now.sources, ...sources},
    changes: {about: at.about, base: {name: at.baseName, commit: at.base}, head, ...sum, lang}};
}

module.exports = {isPull, resolve, changedFiles, tree, readAt, diffLines, mark, BEFORE, SAME, ADDED, REMOVED};
