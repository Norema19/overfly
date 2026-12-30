/* ---- The route between two parts: how one reaches the other, over calls, web requests, messages and tables. Both ends are picked
   on the map or by name. The route is read from the same links as the rest of the map, so it says what can happen, not what did.
   Calls count as near; what only names, imports or holds something is far, so such a step is taken only where no call leads on. ---- */
let route = null, routing = false;                 /* {from, to, pick, found, at, step, t0}. routing: the sidebar shows it */
const NEAR = {next: 1, calls: 2, asks: 2, sends: 2, readies: 2, fires: 2, runs: 1, setup: 0, leads: 1, table: 2, touches: 5, stored: 4, hands: 3, points: 6, holds: 6, names: 8, extends: 8, imports: 14};
/* Steps that are no proof that one sets off the other. */
const LOOSE = new Set(['points', 'holds', 'names', 'extends', 'imports']);
/* A part stands for itself, whatever copy of it was picked: a field for its table, code beside a table for that code. */
function routeEnd(n) { if (n.twin) return n.twin; if (n.deed && !isSys(n)) return n.deed.zones[0].list[0].n; if (n.fld || n.def) n = n.parent; return n.ent && N.get(n.ent.id) || n; }
/* All that can be the start or the end when this part is picked: everything in it. */
function routeParts(n) {
  const out = new Set(); if (isSys(n)) { out.add(n); for (const e of n.ents || []) if (N.has(e.id)) out.add(N.get(e.id)); return out; }
  (function walk(m) { if (m.ent) return void out.add(N.get(m.ent.id) || m); out.add(m); m.kids.forEach(walk); })(n); return out;
}
let routeNet = null;
/* Everything that one part leads to, each with what the step is. */
function leadsTo(n) {
  if (!routeNet || routeNet.of !== root) {
    routeNet = {of: root, out: new Map(), tables: new Map(), back: null}; const put = (id, l) => { if (!routeNet.tables.has(id)) routeNet.tables.set(id, []); routeNet.tables.get(id).push(l); };
    for (const e of tableOf.values()) { const b = N.get(e.id); if (!b) continue; for (const [id, op] of e.uses || []) put(id, {b, kind: op ? 'table' : 'touches', op}); if (e.node) put(e.node, {b, kind: 'stored'}); }
  }
  let v = routeNet.out.get(n); if (v) return v; const by = new Map(), add = (b, kind, more = {}) => { if (!b || b === n) return; const w = NEAR[kind] + (more.sure === false ? 3 : 0), old = by.get(b); if (!old || w < old.w) by.set(b, {sure: true, ...more, a: n, b, kind, w}); };
  if (n.ent) { for (const f of n.kids) for (const e of f.outs) add(routeEnd(e.b), 'points', {sure: e.sure, op: f.name}); }
  else if (!isSys(n)) {
    /* A name of what this stands in itself, as a log has, leads nowhere. */
    for (const e of n.outs) if (!inside(n, e.b)) add(e.b, e.kind === 'references' ? group(e.b) === 'function' ? 'hands' : 'names' : NEAR[e.kind] === undefined ? 'names' : e.kind, {e, sure: e.sure});
    for (const l of routeNet.tables.get(n.id) || []) { const t = (n.touch || []).find(t => t.ent && t.ent === l.b.ent.id); add(l.b, l.kind, {op: l.op, line: t && t.lines && t.lines[0]}); }
    if (group(n) === 'function') { const all = versions(n), only = all.length === 1; for (const m of all) add(m, 'runs', {sure: only || undefined, many: all.length}); }
    else if (group(n) === 'type') { const m = maker(n); for (const c of n.kids) add(c, c === m ? 'setup' : 'holds'); }
    else if (n.kind === 'file' || n.kind === 'folder') for (const c of n.kids) add(c, 'holds');
  }
  routeNet.out.set(n, v = [...by.values()]); return v;
}
/* A tile at the edge is no part of the code: its links are those of the places it stands for. */
function tileLinks(ts) {
  const out = new Map(), put = l => { if (!out.has(l.a)) out.set(l.a, []); out.get(l.a).push(l); };
  for (const t of ts) for (const i of t.items) { const by = i.t.via && i.t.via.length ? i.t.via[i.t.via.length - 1] : i.t.n, l = {kind: t.side === 'in' ? 'leads' : 'table', w: 2, sure: !i.t.guess, t: i.t, op: doing(i.t), line: i.t.lines && i.t.lines[0]}; t.side === 'in' ? put({...l, a: t, b: by}) : put({...l, a: by, b: t}); }
  return out;
}
/* The nearest way from any of these parts to any of those. The costs are small whole numbers, so parts wait in one row for each cost. */
function nearestWay(from, to, more, dear) {
  const cost = new Map(), by = new Map(), rows = [[...from]]; for (const n of from) cost.set(n, 0);
  for (let c = 0; c < rows.length; c++) for (let i = 0; rows[c] && i < rows[c].length; i++) {
    const n = rows[c][i]; if (cost.get(n) !== c) continue;
    if (to.has(n)) { const steps = []; for (let p = n; by.has(p); p = by.get(p).a) steps.unshift(by.get(p)); return {steps, w: c}; }
    for (const l of more.has(n) ? leadsTo(n).concat(more.get(n)) : leadsTo(n)) { const v = c + l.w + (dear && dear.get(l.a.seq + ' ' + l.b.seq) || 0); if (cost.has(l.b) && cost.get(l.b) <= v) continue; cost.set(l.b, v); by.set(l.b, l); (rows[v] ||= []).push(l.b); }
  }
  return null;
}
const loose = w => w.steps.some(l => LOOSE.has(l.kind));
/* The nearest way first, then others that are not much longer: each time, what was already used costs more. */
function someWays(from, to, more) {
  const first = nearestWay(from, to, more); if (!first || !first.steps.length) return []; const out = [first], dear = new Map(), keys = new Set(), key = w => w.steps.map(l => l.b.seq).join(' ') + ' ' + w.steps[0].a.seq; keys.add(key(first)); let last = first;
  for (let turn = 0; turn < 9 && out.length < 5; turn++) {
    for (const l of last.steps) { const k2 = l.a.seq + ' ' + l.b.seq; dear.set(k2, (dear.get(k2) || 0) + 4); } last = nearestWay(from, to, more, dear); if (!last) break;
    last.w = last.steps.reduce((s, l) => s + l.w, 0); if (keys.has(key(last)) || last.w > first.w * 2 + 4 || loose(last) && !loose(first)) continue; keys.add(key(last)); out.push(last);
  }
  return out.sort((a, b) => a.w - b.w);
}
/* Where neither leads to the other, they can still meet: in a part that sets off both, or in a table that both work with. */
function meeting(S, T, more) {
  const firm = n => (more.has(n) ? leadsTo(n).concat(more.get(n)) : leadsTo(n)).filter(l => !LOOSE.has(l.kind));
  if (!routeNet.back) { routeNet.back = new Map(); for (const n of nodes) for (const l of leadsTo(n)) if (!LOOSE.has(l.kind)) { if (!routeNet.back.has(l.b)) routeNet.back.set(l.b, []); routeNet.back.get(l.b).push(l); } }
  const spread1 = (from, next, end) => { const cost = new Map(), by = new Map(), rows = [[...from]]; for (const n of from) cost.set(n, 0); for (let c = 0; c < rows.length; c++) for (let i = 0; rows[c] && i < rows[c].length; i++) { const n = rows[c][i]; if (cost.get(n) !== c) continue; for (const l of next(n)) { const m = l[end], v = c + l.w; if (cost.has(m) && cost.get(m) <= v) continue; cost.set(m, v); by.set(m, l); (rows[v] ||= []).push(m); } } return {cost, by}; };
  let best = null; const into = n => { const l = routeNet.back.get(n) || []; return isSys(n) && n.side === 'out' ? [...more.values()].flat().filter(x => x.b === n) : l; };
  const look1 = (x, y, up) => { for (const [m, c] of x.cost) { const d = y.cost.get(m); if (d === undefined || S.has(m) || T.has(m) || (up ? isTest(m) : !m.ent)) continue; if (!best || c + d < best.w) best = {w: c + d, m, up, x, y}; } };
  look1(spread1(S, into, 'a'), spread1(T, into, 'a'), true); look1(spread1(S, firm, 'b'), spread1(T, firm, 'b'), false); if (!best) return null;
  const way = v => { const steps = []; let p = best.m; while (v.by.has(p)) { const l = v.by.get(p); if (best.up) { steps.push(l); p = l.b; } else { steps.unshift(l); p = l.a; } } return steps; }, one = way(best.x), two = way(best.y);
  return {steps: [...one, ...two], w: best.w, meet: best.m, up: best.up, cut: one.length};
}
/* What there is to say about two parts: {ways, back, meet}. `back`: the route runs from the second to the first. */
function findRoute(A, B) {
  let S = routeParts(A), T = routeParts(B); const less = (x, y) => new Set([...x].filter(n => !y.has(n))); if (S.size > T.size) S = less(S, T); else T = less(T, S); const more = tileLinks([A, B].filter(isSys));
  const there = someWays(S, T, more), firm = there.length && !loose(there[0]), back = firm ? [] : someWays(T, S, more); if (firm) return {ways: there};
  if (back.length && (!there.length || !loose(back[0]))) return {ways: back, back: true}; if (there.length) return {ways: there}; const m = meeting(S, T, more); return m ? {ways: [m], meet: m.meet} : {ways: []};
}

/* ---- What a step says ---- */
const siteOf = l => l.e && l.e.sites && l.e.sites[0], lineOf1 = l => { const s = siteOf(l); return s ? s.line : l.line || 0; };
const opSay = op => { const w = (op || '').split(' and ').filter(Boolean); return w.length ? listOf(['reads', 'writes', 'deletes'].filter(x => w.includes(x)).concat(w.filter(x => !/^(reads|writes|deletes)$/.test(x)))) : 'uses'; };
function stepSay(l) {
  const s = siteOf(l), label = s && s.label ? ' ' + s.label : ''; if (isSys(l.a)) return 'leads to'; if (isSys(l.b)) return l.op || 'uses';
  return {calls: group(l.b) === 'type' ? 'makes a new' : 'calls', asks: 'asks' + label, sends: 'sends a message' + (label ? ' on' + label : ''), fires: 'sets off', readies: 'first has Spring run', next: 'goes on to', hands: 'uses', names: 'uses', extends: 'is a kind of', imports: 'imports', runs: 'is done by', setup: 'starts with', holds: 'has inside', table: opSay(l.op), touches: 'uses', stored: 'is kept in', points: 'points to, by ' + l.op}[l.kind] || 'uses';
}
/* The conditions that stand before a call, as the scenarios say them. */
function stepWhen(l) {
  if (!l.e || !/^(calls|asks|sends)$/.test(l.kind)) return ''; const all = callsIn(l.a).list.filter(c => c.e === l.e), c = all.length === 1 ? all[0] : null; return c ? c.ctx.filter(x => !/^(asks|sends|readies|maybe)$/.test(x.t)).map(says2).join('; ') : '';
}
const routeName = n => isSys(n) ? n.name + (n.mono ? ' ' + n.sub : '') : title(n), routeWhere = n => isSys(n) ? SYS[n.type].one : n.ent ? unitOf(n) + ' in ' + n.store.name : where(n);
/* In the list a long path is cut to its end, with the service in front. The whole path shows when you point at it. */
const routeNear = n => { if (isSys(n) || n.ent) return routeWhere(n); let s = n; while (s && !s.svc) s = s.parent; const p = where(n).split('/'); return (s && s !== n ? s.name + ', ' : '') + (p.length > 3 ? '…/' + p.slice(-2).join('/') : p.join('/')); };

/* ---- Picking the two ends ---- */
const routeWay = () => route && route.found && route.found.ways[route.at] || null;
function routeOff() { const had = routing; route = null; routing = false; $('route').setAttribute('aria-pressed', false); if (had) shutSide(); dirty(); }
function routeStart(n) {
  n = maskLeave(n);
  if (act) stopFollow(); route = {from: null, to: null, pick: 'from', found: null, at: 0, step: -1, t0: 0}; hot = null; peeked = null; if (n && n !== root) { const end = n.ent || n.fld || isSys(n) && n.side === 'out' ? 'to' : 'from'; return routeSet(end, n); } routePanel(); dirty();
}
function routeSet(end, n) {
  n = routeEnd(n); if (n === root) return; const other = end === 'from' ? 'to' : 'from'; route.no = ''; if (route[other] === n) { route.no = 'That is the other end already. Pick another part.'; return routePanel(); }
  route[end] = n; route.pick = route[other] ? null : other; route.found = null; route.at = 0; route.step = -1; if (route.from && route.to) routeFind(); else routePanel(); dirty();
}
function routeFind(still) { route.found = findRoute(route.from, route.to); route.at = 0; route.step = -1; routePanel(); if (!still) routeShow(); }
function routeSwap() { [route.from, route.to] = [route.to, route.from]; if (route.pick) route.pick = route.from ? 'to' : 'from'; if (route.from && route.to) routeFind(); else routePanel(); dirty(); }
/* The button at the top and the R key: on, back to the sidebar of the route, off. */
function routeKey() {
  if (route && route.of) routeOff();
  if (route) return routing ? routeOff() : routePanel(); const g2 = glance && performance.now() - glance.t < 4000 ? glance.n : null, c = current(); routeStart(live() ? live().n : lens && hot === lens ? lens : g2 || sel || (c.code || c.ent ? c : null));
}
const routeButton = n => { const to = n.ent || n.fld || isSys(n) && n.side === 'out'; return el('button', {textContent: to ? 'Route to here' : 'Route from here', title: 'Pick another part, and see how one reaches the other (R)', onclick: () => { routeStart(n); routeType(); }}); };
/* The end that is still missing can be typed at once. On a touch screen that would bring up the keyboard over the map, so there it waits for a tap. */
function routeType() { const i = route && route.pick && matchMedia('(hover: hover)').matches && $('route-' + route.pick); i ? i.focus({preventScroll: true}) : cv.focus({preventScroll: true}); }
/* A click on the map while an end is missing. True when it was taken. */
function routeClick(u) {
  if (!route || !route.pick || act || u.side || u.behind) return false; const n = u.row || (u.dive ? u.dive.n : u.n); if (!n || n === root || !u.row && !u.dive && u.open && !n.code) return !!u.wire; routeSet(route.pick, n); return true;
}

/* ---- The sidebar ---- */
function routePanel() {
  sel = null; const {top, body} = head(root, 'Route', '', ''); routing = true; sideState(); $('route').setAttribute('aria-pressed', true); $('panel').classList.add('route'); $('panel').setAttribute('aria-label', 'Route between two parts'); top.querySelector('.kind').remove();
  const flip = el('button', {className: 'swap', title: 'Swap the two ends', ariaLabel: 'Swap the two ends', onclick: routeSwap}); flip.append(glyph('M8 4v15M4.5 15.5L8 19l3.5-3.5M16 20V5M12.5 8.5L16 5l3.5 3.5')); top.append(el('div', {className: 'ends'}, routeField('from', 'From'), routeField('to', 'To'), flip));
  const say = t => body.append(el('p', {className: 'note rnote', textContent: t}));
  if (route.no) say(route.no); if (!route.from || !route.to) { say('Click ' + (route.from || route.to ? 'the other part' : 'two parts') + ' on the map, or type a name. Zoom in as you always do to reach a function or a table.'); return void dirty(); }
  const f = route.found, w = routeWay(), A = routeName(route.from), B = routeName(route.to);
  const acts = () => body.append(el('div', {className: 'acts'}, ...(w ? [el('button', {textContent: 'See all of it', onclick: () => { route.step = -1; routeMark(); routeShow(); }})] : []), el('button', {textContent: 'New route', onclick: () => routeStart()}), el('button', {textContent: 'Close route', title: 'Take the route off the map (Escape)', onclick: () => { routeOff(); cv.focus({preventScroll: true}); }})));
  if (!w) { say('No route was found from ' + A + ' to ' + B + ', or back, and nothing that sets off both. They can still be linked in a way that only shows while the code runs.'); acts(); }
  else {
    if (f.meet) say(A + ' and ' + B + ' do not lead to each other. ' + (w.up ? 'Both are set off by ' + routeName(f.meet) + '.' : 'They meet in ' + routeName(f.meet) + '.')); else if (f.back) say(A + ' does not lead to ' + B + '. It is the other way round: ' + B + ' leads to ' + A + '.');
    if (loose(w)) say('Not every step here is a call. What only uses, imports or holds something shows a link, not that one sets off the other.');
    if (f.ways.length > 1) body.append(el('div', {className: 'which', role: 'group', ariaLabel: 'Other routes'}, el('span', {textContent: 'Routes'}), ...f.ways.map((x, i) => { const b = el('button', {textContent: i + 1, title: words(x.steps.length, 'step') + (i ? '' : ', the shortest'), onclick: () => { route.at = i; route.step = -1; routePanel(); routeShow(); $('panel').querySelector('.which [aria-pressed=true]').focus(); }}); b.setAttribute('aria-pressed', i === route.at); return b; })));
    acts(); const ol = el('ol', {className: 'way'}); let no = 0; const stop1 = (n, i, step1) => { const b = el('button', {className: 'stop', title: (isSys(n) || n.ent ? '' : where(n) + '\n') + 'See this step on the map', onclick: () => routeStep(step1)}, el('i', {textContent: no}), el('b', {}, ...routeName(n).split(/(?<=[._\/])/).flatMap(t => [t, el('wbr')])), el('span', {textContent: routeNear(n)})); const li = el('li', {}, b); li.dataset.step = step1; return li; };
    w.steps.forEach((l, i) => {
      if (!i || i === w.cut) { no++; if (i) ol.append(el('li', {className: 'apart', textContent: w.up ? 'and from there also' : 'and on the other side'})); ol.append(stop1(l.a, i, i)); }
      const line = lineOf1(l), when = stepWhen(l), v = el('div', {className: 'by' + (LOOSE.has(l.kind) ? ' far' : '')}, el('em', {textContent: stepSay(l)})); if (line && !isSys(l.a)) v.append(el('button', {textContent: 'line ' + line, title: 'See it in the code', onclick: () => go(l.a, line)}));
      const more = [when, l.many > 1 ? 'one of ' + l.many + ' versions; which one runs depends on the object' : '', l.kind === 'touches' ? 'whether it reads or writes is not clear' : '', l.sure === false ? 'best guess' : ''].filter(Boolean).join('; '); if (more) v.append(el('span', {textContent: more})); ol.lastChild.append(v); no++; ol.append(stop1(l.b, i + 1, i));
    });
    body.append(ol); routeMark();
  }
  if (w) body.append(el('section', {className: 'fine'}, el('p', {className: 'note', textContent: 'Read from the code, not from a real run: this is a way it can go, not one it always goes.'}))); dirty();
}
function routeField(end, name) {
  const n = route[end], box = el('div', {className: 'end' + (route.pick === end ? ' now' : '')}), i = el('input', {id: 'route-' + end, type: 'text', autocomplete: 'off', spellcheck: false, value: n ? routeName(n) : '', title: n ? routeWhere(n) : '', placeholder: route.pick === end ? 'Click on the map, or type' : ''}), list = el('div', {className: 'offer', hidden: true}); let got = [], on = 0;
  const mark4 = () => [...list.children].forEach((b, j) => b.setAttribute('aria-selected', j === on)), take = n => { routeSet(end, n); const next = route && route.pick && $('route-' + route.pick); next ? next.focus() : cv.focus({preventScroll: true}); };
  const fill = () => { const q = i.value.trim().toLowerCase(); got = q ? search(q).slice(0, 8).map(o => o[1]).filter(n => !/block|docs/.test(n.kind)) : []; on = 0; list.hidden = !got.length; list.replaceChildren(...got.map(n => el('button', {className: 'row', tabIndex: -1, onpointerdown: e => e.preventDefault(), onclick: () => take(n)}, el('b', {textContent: title(n)}), el('span', {textContent: kindOf(n) + ', ' + where(n)})))); mark4(); };
  i.oninput = fill; i.onfocus = () => { if (route.pick !== end) { route.pick = end; for (const e of $('panel').querySelectorAll('.end')) e.classList.toggle('now', e === box); } i.select(); };
  i.onblur = () => setTimeout(() => { list.hidden = true; if (route && route.from && route.to && document.activeElement !== i && route.pick === end) { route.pick = null; box.classList.remove('now'); i.value = routeName(route[end]); } }, 200);
  i.onkeydown = e => { if (e.key === 'Enter') { if (got[on]) take(got[on]); } else if (e.key === 'ArrowDown') on = Math.min(on + 1, got.length - 1); else if (e.key === 'ArrowUp') on = Math.max(0, on - 1); else return; e.preventDefault(); mark4(); };
  box.append(el('label', {htmlFor: i.id, textContent: name}), i, list); return box;
}
function routeMark() { for (const li of $('panel').querySelectorAll('.way li')) li.classList.toggle('now', route.step >= 0 && +li.dataset.step === route.step && li.previousElementSibling !== null); }

/* ---- On the map ---- */
/* A table or a tile stands at the edge of every open place whose code works with it. The nearest one is where the step ends. */
function edgeOf(p, a, b) {
  const key = 'edge ' + a.seq + ' ' + b.seq; const got = p.edgeAt ||= new Map(); if (got.has(key)) return got.get(key); const code = isSys(a) ? b : a, tile = isSys(a) ? a : b, same = tile.ent ? t => (t.ents || []).some(e => e.id === tile.ent.id) : t => t.type === tile.type && t.side === tile.side && t.items.some(i => tile.items.some(j => j.t === i.t));
  const list = (p.sys || []).filter(t => same(t) && [...t.links.keys()].some(c => inside(code, c))), t = list.find(t => tile.ent && t.table && t.ents.length === 1) || list[0] || null; got.set(key, t); return t;
}
function routeStands(l) {
  const out = [l.a, l.b]; for (const j of [0, 1]) { const n = out[j], code = out[1 - j]; if (!(n.ent || isSys(n)) || code.ent || isSys(code)) continue; if (inside(route.here, n.store || n)) continue; for (let p = shown(code).parent; p; p = p.parent) { const t = edgeOf(p, l.a, l.b); if (t) { out[j] = t; break; } } } return out;
}
/* The smallest place that shows these steps, with the table at its edge. */
function routeFrame(steps) {
  const code = [...new Set(steps.flatMap(l => [l.a, l.b]))].filter(n => !n.ent && !isSys(n)), out = steps.filter(l => l.a.ent || l.b.ent || isSys(l.a) || isSys(l.b)); if (!code.length) { let p = steps[0].a.parent; while (p.parent && !steps.every(l => inside(l.a, p) && inside(l.b, p))) p = p.parent; return p; }
  let p = code[0].parent; while (p.parent && !code.every(n => inside(n, p) && n !== p)) p = p.parent; while (p.parent && !out.every(l => l.a.ent && l.b.ent || edgeOf(p, l.a, l.b))) p = p.parent; return p;
}
function routeShow() { const w = routeWay(); if (!w) return; route.t0 = 0; remember(); hot = null; marked = null; moveTo(fit(routeFrame(w.steps))); }
function routeStep(i) { const w = routeWay(); route.step = i; route.t0 = 0; routeMark(); remember(); hot = null; marked = null; const f = routeFrame([w.steps[i]]); moveTo(fit(f, 0, mid(w.steps[i].b.ent || isSys(w.steps[i].b) ? w.steps[i].a : w.steps[i].b))); }
/* Which parts are on the route: these stay bright, and so does what they are in. */
const routeLit = () => !!route && !act && (!!routeWay() || !!(route.from || route.to || route.marks));
const offRoute = n => !!mask && maskDims(n) || !!routeWay() && !act && !(route.now && route.now.has(n));
function drawRoute() {
  const w = routeWay(), now1 = route.now = new Map(), put1 = (n, no) => { if (!now1.has(n)) now1.set(n, []); if (!now1.get(n).includes(no)) now1.get(n).push(no); }; route.lines = []; if (!w) { for (const [n, t] of route.marks || [[route.from, 'From'], [route.to, 'To']]) if (n) put1(shown(n), t); return; }
  route.here = current(); let no = 0; w.steps.forEach((l, i) => {
    if (!i || i === w.cut) no++; const [a, b] = routeStands(l), A = shown(a), B = shown(b); put1(A, no); if (!route.of || i < w.steps.length - 1) put1(B, ++no); if (A === B) return; const v = wayOf({up: {n: a}, n: b}); if (!v) return;
    const on = route.step < 0 || route.step === i; g.globalAlpha = on ? 1 : .5; g.strokeStyle = g.fillStyle = P.hue; g.lineWidth = route.step === i ? 3 : 2.2; g.setLineDash(l.sure === false ? [5, 5] : []); g.beginPath(); trace(v.way); g.stroke(); g.setLineDash([]); tip(v.way, 5); route.lines.push({l, i, way: v.way, on});
  });
  if (route.lines.length && !calm.matches && routeLap() < LAPS) moving = true;
}
const LAPS = 6, LEG = 1100;
/* The dot goes along the whole route a few times, and then rests. A new look at the route starts it again. */
function routeLap() { if (!route.t0 || fly) route.t0 = now; return (now - route.t0) / (LEG * route.lines.length + 700); }
/* Above the parts: what each step does, and the dot. A label may stand over parts that are not on the route, never over one that is. */
function drawRouteTop() {
  if (!route.lines || !route.lines.length || dives.length) return; const m = room(), used = [...route.now.keys()].map(n => opened(n) > .5 ? null : spot(n)).filter(Boolean); if (lens && lens.grow > .3) used.push(spot(lens));
  const hits3 = q => q.x < m.l - 8 || q.x + q.w > W - m.r + 8 || q.y < m.t - 8 || q.y + q.h > H - m.b + 8 || used.some(u => u.x < q.x + q.w && u.x + u.w > q.x && u.y < q.y + q.h && u.y + u.h > q.y);
  for (const {l, way, on} of route.lines) { if (!on) continue; const s = clip(stepSay(l), CODE, 11, 190), w = textW(s, CODE) * 11 + 12; for (const t of [.5, .35, .65, .2, .8]) { const [x, y] = along(way, t), q = {x: x - w / 2, y: y - 9, w, h: 18}; if (hits3(q)) continue; used.push(q); g.globalAlpha = 1; g.fillStyle = P.bg; g.fillRect(q.x, q.y, w, 18); g.strokeStyle = P.hue; g.lineWidth = 1; g.strokeRect(q.x, q.y, w, 18); g.fillStyle = P.hue; put(s, q.x + 6, y + .5, 11, CODE); break; } }
  if (calm.matches || fly || routeLap() >= LAPS) return; const n = route.lines.length, t = (now - route.t0) % (LEG * n + 700) / LEG, i = Math.floor(t); if (i >= n) return; const [x, y] = along(route.lines[i].way, ease(0, 1, t - i)); if (lens && lens.grow > .3 && hits2(spot(lens), x, y)) return; g.globalAlpha = 1; g.fillStyle = P.ink; g.beginPath(); g.arc(x, y, 4.6, 0, 7); g.fill();
}
/* The frame and the numbers on a part of the route. A part that is still shut can hold several steps: "2–4". */
function routeTag(n, q) {
  const nos = route.now && route.now.get(n); if (nos) numberTag(nos, q);
}
function numberTag(nos, q) {
  if (q.w < 10) return; const runs1 = []; for (const v of nos) { const r = runs1[runs1.length - 1]; if (r && typeof v === 'number' && r[1] === v - 1) r[1] = v; else runs1.push([v, v]); } const t = runs1.map(([a, b]) => a === b ? a : a + '–' + b).join(', ');
  g.save(); g.setLineDash([]); g.globalAlpha = 1; g.strokeStyle = P.hue; g.lineWidth = 2; g.strokeRect(q.x - 1, q.y - 1, q.w + 2, q.h + 2); const s = q.w > 60 ? 11.5 : 9, w = textW(t, CODEB) * s + s, h = s * 1.45, x = q.x - 2, y = q.y - h + 2; g.fillStyle = P.hue; g.fillRect(x, y, w, h); g.fillStyle = P.on; put(t, x + s / 2, y + h / 2 + .5, s, CODEB); g.restore();
}
/* The route again after the map was made anew: the same parts by their ids. Tiles at the edge are new ones, so with those it ends. */
function routeAgain(was) { const a = N.get(was.from), b = N.get(was.to); if (!a || !b) return false; route = {from: a, to: b, pick: null, found: null, at: 0, step: -1, t0: 0}; if (was.shown) routeFind(true); else { route.found = findRoute(a, b); $('route').setAttribute('aria-pressed', true); } return true; }
/* By name, for a page that opens on a route. */
function routeFor(a, b) { const at = s => N.get(s) || [...nodes, ...tables].find(n => !n.fld && !/block|docs/.test(n.kind) && title(n) === s); const A = at(a), B = at(b); if (!A || !B) return false; routeStart(); route.from = A; routeSet('to', B); return true; }
$('route').onclick = () => { routeKey(); if (route && route.pick) routeType(); };
addEventListener('keydown', e => {
  if (!M || $('dlg').open || edBox.open || sceneOn() || picking || document.body.classList.contains('running') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape' && (route || reportOn()) && e.target !== $('q') && $('key').hidden) { e.stopImmediatePropagation(); !route || route.of ? reportBack() : routeOff(); cv.focus({preventScroll: true}); return; }
  if (/^r$/i.test(e.key) && !alone() && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); routeKey(); if (route && route.pick && routing) routeType(); }
}, true);

