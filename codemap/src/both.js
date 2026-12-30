/* ---- An edit, tried out: one scenario runs with the code as it was and with the edit in it, and the two are laid side by side.
   The command does it in a copy of the project (twice.js there), so it can be done before the edit is saved. ---- */
/* The edit it is about: {n, file, label, edit: what the command is asked with, ed: the window it came from, while it is not saved}. */
let trial = null;
const trialIs = run => !!(run && run.pair && run.pair[0].side === 0 && run.pair[1].side === 1 && run.pair[0].edit && run.pair[1].edit);
const bothName = r => r.command + (r.side === 0 ? '  (before the edit)' : r.side === 1 ? '  (after the edit)' : '');
/* Asked from the window that shows the change. What was typed waits until you come back. */
function bothFromEdit() {
  if (!ed || ed.busy || !runLive()) return; const me = ed; trial = {n: me.n, file: me.file, label: title(me.n), ed: me, edit: {file: me.file, start: me.start, end: me.end, seen: M.sources[me.file], text: me.text, label: title(me.n)}};
  ed = null; edBox.close(); edBox.textContent = ''; bothPick();
}
/* The smallest part of the map that holds these lines. */
function bothPart(file, from, to) { let n = null; for (const m of nodes) if (m.path === file && m.range && !isGone(m) && m.kind !== 'file' && m.range.startLine <= from && m.range.endLine >= to && (!n || m.loc <= n.loc)) n = m; return n; }
/* Asked after saving, about the last edit. */
function bothLast() {
  const u = runLive() && M.live.undo; if (!u || !u.at) return; untoast(); const n = bothPart(u.file, u.at[0], u.at[2]);
  trial = {n: n || N.get(u.file) || null, file: u.file, label: u.label, ed: null, edit: {last: true}}; bothPick();
}
function bothBack(t) {
  if (act && act.real || !$('dock').hidden) runStop(); ed = t.ed; ed.look = true; ed.busy = false; if (M.sources[ed.file] !== t.edit.seen) ed.look = false; dives = []; moveTo(fit(ed.n)); editDraw(); edBox.showModal(); editPlace(); const b = edBox.querySelector('.go'); if (b && ed.look) b.focus({preventScroll: true});
}
/* The scenario is closed: with an edit that is not saved, that leads back to it. */
function bothShut() { const t = trial; trial = null; if (t && t.ed) bothBack(t); }

/* Everything that can lead to a part: what uses it, what uses that, and what they are in. Each with how many steps away it is, so that the nearest can stand first. */
function bothReach(n) {
  const all = new Map(), todo = n ? [[n, 0]] : [];
  for (let i = 0; i < todo.length && all.size < 20000; i++) {
    const [m, far] = todo[i]; if (all.has(m)) continue; all.set(m, far); const from = list => { for (const u of list || []) if (u && u.kind) todo.push([u, far + 1]); };
    from(m.usedBy); from(m.hiddenBy); if (m.kind === 'class' || m.kind === 'file' && m === n) for (const c of m.kids) todo.push([c, far]); if (m.kind === 'method' && m.parent && m.parent.kind === 'class') { from(m.parent.usedBy); from(m.parent.hiddenBy); }
  }
  for (const [m, far] of [...all]) for (let p = m.parent; p; p = p.parent) if ((p.kind === 'file' || p.kind === 'class') && !(all.get(p) <= far)) all.set(p, far); return all;
}

/* Which scenario should run. The ones that are known to come by the changed code stand first. */
function bothPick(note) {
  const t = trial, n = t.n, box = $('rform') || (runBuild(), $('rform')); runPause(); own = null; $('rsug').hidden = true; $('dock').hidden = false; $('dock').classList.add('both'); document.body.classList.add('running'); box.classList.remove('own'); box.hidden = false; box.textContent = ''; runSay('');
  const say = el('p', {className: 'bothsay', textContent: note || ''}), all = []; say.setAttribute('role', 'status');
  const offer = (list, text, small, what) => { const b = el('button', {textContent: text, onclick: () => bothRun(what, b, say)}); if (small) b.append(el('small', {textContent: small})); all.push(b); list.push(b); return b; }, had = new Set();
  box.append(el('h3', {}, 'Run before and after your edit of ', el('code', {textContent: t.label})), el('p', {textContent: 'Pick what should happen. It runs twice, with the code as it was and with your edit, and you see what behaves differently. Both runs use a copy of the project, so your files stay as they are' + (t.ed ? ' and the edit is not saved yet' : '') + '. Things outside the project, such as a database, are the real ones.'}));
  const part = (name, list) => { if (list.length) box.append(el('h4', {textContent: name}), el('div', {className: 'lst'}, ...list)); };
  /* One that was run before, and went through the changed code. */
  const past2 = [], reach = bothReach(n); for (const r of [...(M.runs || [])].reverse()) { if (r.read || r.pair || !r.events || !r.events.length || past2.length > 4) continue; const key = r.flow ? 'flow ' + r.command : r.call ? 'call ' + r.command : r.command; if (had.has(key)) continue; if (!r.calls) readKeep(r); if (n && !r.touched.has(n)) continue; had.add(key); offer(past2, r.command, r.flow ? 'your flow' : r.call ? 'one function, with these values' : '', r.flow ? {flow: r.flow} : r.call ? {call: r.call} : {command: r.command}); }
  part('Went through this code before', past2);
  const i = el('input', {type: 'text', spellcheck: false, autocomplete: 'off', placeholder: 'A command, the way you would type it in a terminal', ariaLabel: 'The command to run before and after the edit'}), b = el('button', {textContent: 'Run both', className: 'go', onclick: () => { if (i.value.trim()) bothRun({command: i.value.trim()}, b, say); else i.focus(); }}); all.push(b);
  i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') b.click(); if (e.key === 'Escape') i.blur(); }); box.append(el('h4', {textContent: 'A command'}), el('div', {className: 'cmd'}, i, b));
  if (n && runnable(n)) part('Only this function', [el('button', {textContent: title(n) + ' with your values', onclick: () => runForm(n, undefined, {both: true})})]);
  const flows = []; for (const f of (M.live && M.live.flows || []).slice(0, 12)) if (!had.has('flow ' + f.name)) offer(flows, f.name, f.kind === 'command' ? f.command : '', {flow: f}); part('Your flows', flows);
  const tests = []; const near = ([, m]) => m.of ? reach.get(m.of) : m.kind ? reach.get(m) : 1e9; for (const [cmd, m] of runTests(() => true, m => reach.has(m), {most: 5000, at: t.file}).sort((a, b) => near(a) - near(b)).slice(0, 12)) if (!had.has(cmd)) { had.add(cmd); offer(tests, cmd, m.about || m.name.replace(/^test_?/, '').replace(/_/g, ' '), {command: cmd}); } part('Tests that can reach it', tests);
  const old = []; for (const c of runPast().slice().reverse()) if (!had.has(c) && old.length < 5) { had.add(c); offer(old, c, '', {command: c}); } part('Run before', old);
  box.append(say, el('div', {className: 'does'}, el('button', {textContent: t.ed ? 'Back to the edit' : 'Cancel', onclick: () => { if (act && act.real && trialIs(R)) { box.hidden = true; runSize(); runTo(act.m, {fresh: true}); } else runStop(); }}))); trial.all = all; bothBar(); box.scrollTop = 0; const first = box.querySelector('.lst button') || i; first.focus({preventScroll: true});
}
/* Without a scenario there is only the form. */
function bothBar() { if (!(act && act.real)) { $('rbody').hidden = $('rnav').hidden = true; $('rcard').hidden = true; $('rout').hidden = $('rfail').hidden = $('rcmp').hidden = $('rpair').hidden = true; $('dock').classList.remove('two'); } runSize(); if (act && act.real) runTo(act.m, {fresh: true}); dirty(); }
/* Runs it twice. `b` is the button that was pressed, `say` the line that tells how it went. */
async function bothRun(what, b, say) {
  const t = trial; if (rbusy || !t) return false; const word = b.firstChild.data, off = v => { for (const x of $('rform').querySelectorAll('button')) if (x.textContent !== 'Back to the edit' && x.textContent !== 'Cancel') x.disabled = v; }; off(true); b.firstChild.data = 'Running before and after…'; say.textContent = ''; say.className = 'bothsay';
  if (what.command) try { localStorage.setItem('codemap-runs:' + root.name, JSON.stringify([...runPast().filter(c => c !== what.command), what.command].slice(-12))); } catch {}
  const r = await runAsk({...what, edit: t.edit}, '/both'); if (trial !== t) return false; off(false); b.firstChild.data = word; const bad = text => { say.textContent = ''; say.className = 'bothsay bad'; say.append(...text); say.scrollIntoView({block: 'nearest'}); runSize(); return false; };
  /* The file changed on disk: back to the window of the edit, which knows what to do then. */
  if (r.stale) { trial = null; if (t.ed) { bothBack(t); editStale(r); } else { runStop(); renewMap(r.data); toast(t.file + ' had changed on disk, so the map read it again.', true); } return false; }
  if (r.error) return bad([r.error]); const [x, y] = r.runs, ran = q => !!(q.events && q.events.length), end = q => ran(q) ? 'It ran' + (q.exit ? ' and ended with exit code ' + q.exit : '') + '.' : 'It did not get to the code of this project. ' + (q.error || ''), tail = q => !ran(q) && q.output ? [el('pre', {textContent: q.output.slice(-1800)})] : [];
  M.runs = M.runs || []; for (const q of r.runs) if (ran(q)) M.runs.push(q); while (M.runs.length > 14) M.runs.shift();
  if (!ran(x) || !ran(y)) { const only = ran(x) ? x : ran(y) ? y : null; return bad([el('b', {textContent: only ? 'Only one of the two could run.' : 'Neither of the two could run.'}), ...[x, y].map((q, i) => el('div', {className: 's' + 'ab'[i]}, el('span', {className: 'to'}, abTag(i), (i ? 'After the edit: ' : 'Before the edit: ') + end(q)), ...tail(q))), ...(only ? [el('button', {textContent: 'Watch the one that ran', onclick: () => runShow(only)})] : [])]); }
  bothShow(x, y); return true;
}
function bothShow(x, y) { testsRan(x, y); for (const q of [x, y]) if (!q.calls) readKeep(q); const run = pairRuns(x, null, y, null); run.base = run.first.depth; bothFirst(run); runShow(run); }
/* Did a run come by the edit? 0: no, 1: only by lines around it that stayed the same, 2: by a changed line. */
function bothPast(run) { const {file, at} = run.edit, to = run.side ? at[2] : at[1]; const other = lineDiff(...R.pair.map(r => r.texts[file].split('\n'))), odd = new Set(other.filter(r => r[0] === (run.side ? 1 : 2)).map(r => r[run.side ? 2 : 1] + 1)); let got = 0;
  for (const q of run.moments) { if (q.c.path !== file) continue; const no = ownNo(run, file, q.line); if (odd.has(no)) return 2; if (no >= at[0] && no <= to) got = 1; } return got; }
/* The story starts at the changed code, when both came by it and it is a function: at the call of it that differs. */
function bothFirst(run) { const {file, at} = run.pair[1].edit, both = run.calls.filter(c => c.a && c.b && !c.mod && c.path === file && ownNo(run.pair[1], file, c.b.line0) >= at[0] && ownNo(run.pair[1], file, c.b.line0) <= at[2]); if (both.length) run.first = both.find(c => run.splits.some(s => s.c === c) || withRun(run, () => pairBack(c)).length) || both[0]; }

/* What the list of all differences says about an edit, above and between the rest. */
function bothHead(box) {
  const [A, B] = R.pair, {file, label} = B.edit, past2 = R.pair.map(bothPast), ends = R.pair.map(bothEnd), gave = bothGave(), same = !R.splits.length && !bothAlone().length && !gave.length && !pairPrint().some(l => l.length) && ends[0] === ends[1];
  const rows = lineDiff(A.texts[file].split('\n'), B.texts[file].split('\n')), add = rows.filter(r => r[0] === 1).length, del = rows.filter(r => r[0] === 2).length;
  box.append(el('p', {className: 'chg-say'}, el('i', {className: 'added', textContent: '+' + add}), el('i', {className: 'removed', textContent: '−' + del}), 'lines in ' + label + (label === file ? '' : ', ' + file)));
  /* A constant or a type does its work without a line that runs. */
  const part = bothPart(file, B.edit.at[0], M.sources[file] === A.texts[file] ? B.edit.at[1] : B.edit.at[2]), runs = !!part && group(part) === 'function';
  box.append(el('p', {className: 'verdict' + (same ? '' : ' odd'), textContent: !past2[0] && !past2[1] ? runs ? 'This scenario never came to the changed code, so it says nothing about the edit.' + (same ? '' : ' What differs below has another cause, such as the time or chance.') : same ? 'Nothing behaves differently in this scenario. The recording can not show whether it uses what you changed.' : 'This scenario behaves differently with the edit.' : same && past2[0] < 2 && past2[1] < 2 ? 'The code ran, but none of the changed lines did, so this scenario says little about the edit.' : same ? 'Nothing behaves differently in this scenario: the same path, the same results and the same output.' : !R.splits.length && !bothAlone().length && !gave.length && ends[0] === ends[1] ? 'The same path and the same results. Only what was printed differs, which can also be the time or chance.' : 'The edit makes a difference in this scenario.'}));
  if (ends[0] !== ends[1]) box.append(el('h3', {textContent: 'How it ended'}), ...ends.map((t, i) => el('div', {className: 'split'}, el('span', {className: 'to s' + 'ab'[i]}, abTag(i), el('span', {textContent: t})))));
}
/* The outermost calls that only one of the two made, where no split says why: something went wrong while a file was loading, for instance. */
const bothAlone = () => R.calls.filter(c => !c.a !== !c.b && (!c.up || c.up.a && c.up.b));
function bothPaths(note) {
  const out = []; for (const c of R.calls) if (c.a && c.b && c.mod) for (const i of [0, 1]) { const me = c['ab'[i]]; if (me.how === 'x' && c['ab'[1 - i]].how !== 'x' && !c.kids.some(k => k['ab'[i]] && k['ab'[i]].how === 'x')) out.push(el('button', {className: 'split', title: 'Go there', onclick: () => pairGo({c, m: c.m1})}, el('span', {className: 'to s' + 'ab'[i]}, abTag(i), el('span', {textContent: 'stops while loading ' + c.path + ': ' + pairSaid(me.ret, i, 300)})))); }
  if (out.length) return out; const names = i => [...new Set(bothAlone().filter(c => c['ab'[i]]).map(rname))], both = [0, 1].map(names); if (!both[0].length && !both[1].length) return null;
  return both.flatMap((l, i) => l.length ? [el('div', {className: 'split'}, el('span', {className: 'to s' + 'ab'[i]}, abTag(i), el('span', {textContent: 'only here: ' + l.slice(0, 8).join(', ') + (l.length > 8 ? ' and ' + (l.length - 8) + ' more' : '')})))] : []);
}
const bothEnd = r => { const bad = (r.said || []).filter(s => s.ok === false).length; return r.flow && r.said && r.said.some(s => s.ok !== undefined) ? bad ? words(bad, 'check') + ' of the flow failed' : 'every check of the flow is good' : r.exit ? 'ended with exit code ' + r.exit : 'ran to the end'; };
/* Every function that gave something else back, once for each pair of answers, the deepest one first. */
function bothGave() { if (R.gave) return R.gave; const out = [], seen = new Map(); for (const c of [...R.calls].sort((a, b) => a.m1 - b.m1)) { if (!c.a || !c.b || c.mod || out.length > 200 || c.a.how === 'y' || c.b.how === 'y') continue; const d = pairBack(c); if (!d.length) continue; const say = pairTwo(c.a.ret, c.b.ret, 70), key = callKey(c) + '|' + exactly(() => pairTwo(c.a.ret, c.b.ret, 70)).join('|'), had = seen.get(key); if (had) had.times++; else { const q = {c, d, say, times: 1}; seen.set(key, q); out.push(q); } } return R.gave = out; }
function bothGaveBox(box) {
  const list = bothGave(); if (!list.length) return; box.append(el('h3', {textContent: 'What gave something else back'}));
  list.slice(0, 12).forEach(({c, d, say, times}) => { const b = el('button', {className: 'split', title: 'Go to where it gives this back', onclick: () => pairGo({c, m: c.m1})}, el('b', {textContent: rname(c)}), times > 1 ? ' ' + times + ' times' : ''); for (const [name, x, y] of d.slice(0, 3)) b.append(el('span', {className: 'why'}, name ? name + ': ' : '', ...(name ? twoSaid(x, y, 44) : twoSaid(c.a.ret, c.b.ret, 70)))); if (d.length > 3) b.append(el('span', {className: 'why', textContent: 'and ' + (d.length - 3) + ' more'})); box.append(b); });
  if (list.length > 12) box.append(el('p', {className: 'like say', textContent: 'and ' + (list.length - 12) + ' more'}));
}
