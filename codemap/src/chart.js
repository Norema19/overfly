/* ---- A Salesforce flow, drawn as the flow that it is: its steps from left to right in the order they run, a branch in a lane of
   its own, and every wire with the name of the outcome that takes it. Everywhere else on the map a "flow" is one that you make
   yourself, so on screen this is always a "Salesforce flow". ---- */
Object.assign(DRAWN, {
  start: 'M4.5 2.5 13 8 4.5 13.5Z', decision: 'M8 1.5 14.5 8 8 14.5 1.5 8ZM8 5V8.6M8 10.6V11', assignment: 'M2.5 5.5H13.5M2.5 10.5H13.5', loop: 'M13 8A5 5 0 1 1 11.2 4.2M11.4 1.6V4.6H8.4',
  'get records': 'M6.8 2A4.8 4.8 0 1 0 6.8 11.6 4.8 4.8 0 1 0 6.8 2M10.3 10.3 14.2 14.2', 'create records': 'M2 2H14V14H2ZM8 5V11M5 8H11', 'update records': 'M2.5 13.5 3.3 10.3 11 2.6 13.4 5 5.7 12.7ZM9.4 4.2 11.8 6.6', 'delete records': 'M2 2H14V14H2ZM5.5 5.5 10.5 10.5M10.5 5.5 5.5 10.5', 'roll back records': 'M5.5 3 2.5 6 5.5 9M2.5 6H10A3.5 3.5 0 0 1 10 13H6',
  action: DRAWN.cache, 'Apex action': DRAWN.cache, subflow: 'M2 3H8V8H2ZM8 5.5H11.2V10.5M8.5 10.5H14V14H8.5Z', wait: DRAWN.schedule, collection: 'M2 4H14M4 8H12M6 12H10', transform: 'M2 5H11M8.5 2.5 11 5 8.5 7.5M14 11H5M7.5 8.5 5 11 7.5 13.5', 'error message': 'M8 1.8 14.5 13.8H1.5ZM8 6V9.5M8 11.4V11.9', stage: 'M1.8 5H10.5L14 8 10.5 11H1.8Z', step: 'M1.8 5H10.5L14 8 10.5 11H1.8Z', end: 'M4 4H12V12H4Z', experiment: 'M6 2H10M7 2V6L3 13H13L9 6V2',
});
/* What one part can set off: a call, the next step of a flow, or an automation that starts because a record is saved. */
const SETOFF = new Set(['calls', 'next', 'fires', 'asks', 'sends', 'readies']);
/* A description of settings, not program text. */
const isXml = n => n.language === 'flow' || n.language === 'sfrule';

/* The links from step to step, one for each pair, with the names of the branches that take it. Those that lead back, as at the end of a loop, are marked. */
function chartOf(n) {
  if (n.chart) return n.chart; const steps = n.kids.filter(c => c.step), links = [], from = new Map(steps.map(c => [c, []]));
  for (const c of steps) for (const e of c.outs) if (e.kind === 'next') { const names = e.sites.map(s => s.label).filter(Boolean), tones = new Set(e.sites.map(s => s.tone || '')), l = {a: c, b: e.b, e, names, count: 1, main: true, fault: tones.size === 1 && tones.has('fault'), last: tones.size === 1 && tones.has('else')}; links.push(l); from.get(c).push(l); }
  const start = steps.find(c => c.step.type === 'start') || steps[0], state = new Map(), after = [];
  /* The road that goes on after a loop, or takes the first outcome, comes first; faults come last. */
  for (const [c, list] of from) list.sort((p, q) => p.fault - q.fault || (c.step.type === 'loop' ? q.last - p.last : 0));
  if (start) { const todo = [[start, 0]]; state.set(start, 1); while (todo.length) { const top = todo[todo.length - 1], l = from.get(top[0])[top[1]++]; if (!l) { state.set(top[0], 2); after.push(top[0]); todo.pop(); continue; } const s = state.get(l.b); if (s === 1) l.back = true; else if (!s) { state.set(l.b, 1); todo.push([l.b, 0]); } } }
  const rank = new Map(), line = after.reverse(); for (const c of line) rank.set(c, 0); for (const c of line) for (const l of from.get(c)) if (!l.back) rank.set(l.b, Math.max(rank.get(l.b), rank.get(c) + 1));
  return n.chart = {steps, links, from, start, rank, line, lost: steps.filter(c => !rank.has(c))};
}
/* Which lane every step stands in: the main road on top, each branch below the step it leaves. */
function lanesOf(chart) {
  if (chart.lane) return chart.lane; const {from, rank, start} = chart, lane = new Map(), taken = new Set(), free = (r, l) => { while (taken.has(r + ' ' + l)) l++; return l; };
  (function put(c, want) { const l = free(rank.get(c), want); lane.set(c, l); taken.add(rank.get(c) + ' ' + l); let i = 0; for (const x of from.get(c)) if (!x.back && !lane.has(x.b)) put(x.b, l + (i++ ? 1 : 0)); })(start, 0); return chart.lane = lane;
}
/* A long flow goes on in the next line, like text. The number of steps in a line is the one that gives them the most room. */
function chart(n, fw, fh) {
  const C = chartOf(n), tall = n.w * .034, held = n.kids.filter(c => !c.step), lost = C.lost, side = held.length ? clamp(.17 + held.length * .008, .19, .27) : 0, gap = side ? fw * .02 : 0, mw = fw * (1 - side) - gap, low = lost.length ? clamp(.12 + Math.ceil(lost.length / 7) * .1, .2, .4) * fh : 0, mh = fh - low - tall * 1.4, rim = fw * .01; n.zones = [];   /* rim: the parts stay off the border of their area */
  if (C.line.length) {
    const lane = lanesOf(C), most = Math.max(...C.rank.values()) + 1; let best = null;
    for (let c = Math.min(3, most); c <= most; c++) {
      const bands = Array.from({length: Math.ceil(most / c)}, () => new Set()); for (const s of C.line) bands[Math.floor(C.rank.get(s) / c)].add(lane.get(s)); const rows = bands.map(b => [...b].sort((a, b) => a - b)), high = rows.reduce((s, r) => s + r.length, 0) + (rows.length - 1) * .4, cw = mw / c, ch = mh / high, w = Math.min(cw * .56, ch * .62 * ASPECT, fw * .2), score = w * Math.pow(.86, rows.length - 1); if (!best || score > best.score * 1.001) best = {score, c, rows, cw, ch, w};
    }
    const {c, rows, cw, ch, w} = best, h = w / ASPECT, tops = []; let y = tall * 1.2; for (const r of rows) { tops.push(y); y += (r.length + .4) * ch; }
    for (const s of C.line) { const r = C.rank.get(s), b = Math.floor(r / c); s.w = w; s.h = h; s.slot = Math.min(cw * .72, ch * 3); s.rx = (r % c + .5) * cw - w / 2; s.ry = tops[b] + (rows[b].indexOf(lane.get(s)) + .5) * ch - h / 2; }
    n.zones.push({name: 'Steps', count: C.line.length, x: 0, y: 0, w: mw, h: fh - low, plain: rows.length > 1 ? 'runs left to right, then on in the next line' : 'runs left to right'});
  }
  if (lost.length) { n.zones.push({name: 'Never reached', count: lost.length, x: 0, y: fh - low, w: mw, h: low}); scatter(lost, [], mw - rim * 2, low - tall * 1.3, rim, fh - low + tall); }
  if (held.length) { n.zones.push({name: 'Holds', count: held.length, x: mw + gap, y: 0, w: fw - mw - gap, h: fh}); scatter(held, [], fw - mw - gap - rim * 2, fh - tall * 1.3, mw + gap + rim, tall); }
  return [12, 8];
}
const chartWays = n => ways(n, 'rest', () => chartOf(n).links.map((p, i) => ({a: p.a, b: p.b, p, net: 'n' + i, first: true})));

/* The wires with their names. A name stands on its wire where it covers no part and no other name, near the step it leads to if it can. */
function drawChart(n, a, ground) {
  const near2 = Math.max(1, k / fitAll(n).k), one = chartOf(n).steps[0], wide1 = one ? formNow(one).w : 0, px = clamp(wide1 * .072, 7, 13 * Math.min(near2, 1.6)), boxes = n.kids.map(formNow), done = [], names = [], it = lit(), own = it && it.parent === n ? it : null;
  for (const r of chartWays(n)) {
    if (!r.pts) continue; const p = r.link.p, s = curves(r.pts, formNow(p.a), formNow(p.b)), hue = p.fault ? P.red : p.back ? P.turn : P.soft; if (!s.length) continue;
    g.globalAlpha = a * (own && own !== p.a && own !== p.b ? .45 : p.fault ? .75 : .85); g.strokeStyle = g.fillStyle = hue; g.lineWidth = clamp(wide1 * .011, 1, 2.2); g.setLineDash(p.fault ? [6, 4] : []); g.beginPath(); trace(s); g.stroke(); g.setLineDash([]); tip(s, clamp(wide1 * .035, 3.5, 7));
    if (p.names.length && wide1 > 64) names.push({r, p, hue});
  }
  const hits = (x, y, w, h, list, d) => list.some(b => b.x < x + w + d && b.x + b.w > x - d && b.y < y + h + d && b.y + b.h > y - d);
  for (const {r, p, hue} of names) {
    const full = p.names.length > 2 ? p.names.slice(0, 2).join(', ') + ' + ' + (p.names.length - 2) : p.names.join(', '), pts = r.pts.map(([x, y]) => [sx(x), sy(y)]), legs = []; for (let i = 1; i < pts.length; i++) legs.push([pts[i - 1], pts[i]]); legs.reverse(); let spot1 = null;
    for (const text of [full, clip(full, BOLD, px, wide1 * .62), clip(full, BOLD, px, wide1 * .4)]) {
      const w = textW(text, BOLD) * px, h = px * 1.3; if (text.length < 3 && text !== full) break;
      for (const [u, v] of legs) { const flat = Math.abs(u[1] - v[1]) < 1, len = Math.hypot(u[0] - v[0], u[1] - v[1]); if (flat ? len < w + px * 1.2 : len < h * 1.6) continue; for (const t of [.5, .3, .7]) { const x = lerp(v[0], u[0], t) - w / 2, y = lerp(v[1], u[1], t) - h / 2; if (!hits(x, y, w, h, boxes, 2) && !hits(x, y, w, h, done, 1)) { spot1 = {x, y, w, h, text}; break; } } if (spot1) break; }
      if (spot1) break;
    }
    if (!spot1) continue; done.push(spot1); const {x, y, w, h, text} = spot1; g.globalAlpha = a; g.fillStyle = ground; g.fillRect(x - 3, y, w + 6, h); g.globalAlpha = a * (own && own !== p.a && own !== p.b ? .5 : 1); g.fillStyle = hue === P.soft ? P.ink : hue; put(text, x, y + h / 2 + .5, px, BOLD);
  }
  /* Where a road ends: a stop below the step, with the outcomes that end there. */
  for (const c of chartOf(n).steps) if (c.step.ends && wide1 > 30) {
    const q = formNow(c), x = q.x + q.w * .86, y = q.y + q.h, d = clamp(wide1 * .06, 4, 9), z = d * .42, text = c.step.ends.map(e => e[0]).filter(Boolean); g.globalAlpha = a * .85; g.strokeStyle = g.fillStyle = P.dim; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + d); g.stroke(); g.beginPath(); g.arc(x, y + d + z, z, 0, 7); g.fill(); g.beginPath(); g.arc(x, y + d + z, z * 1.8, 0, 7); g.stroke();
    if (wide1 > 90) { const t = clip((text.length > 2 ? text.length + ' outcomes' : text.join(', ')) + (text.length ? ': end' : 'end'), CODE, px * .92, q.w * .72), w = textW(t, CODE) * px * .92, bx = x - z * 3.2 - w; if (!hits(bx, y + 2, w, d + z * 2, done, 0)) { g.fillStyle = ground; g.fillRect(bx - 2, y + 2, w + 4, d + z * 2); g.fillStyle = P.dim; put(t, bx, y + d + z, px * .92, CODE); } }
  }
}

/* What a step does, as rows of a name and a text. They are broken into lines once for each width. */
function sayRows(n, chars) {
  const key = 'wrapsay' + chars; if (n[key]) return n[key]; const out = [];
  for (const [name, text] of n.says || []) { let line = '', first = true; const end = () => { out.push([first ? name : '', line]); first = false; }; for (const w of String(text).split(' ')) { const t = line ? line + ' ' + w : w; if (line && textW(t, TEXT) > chars) { end(); line = w; } else line = t; } end(); }
  return n[key] = out;
}
/* The same rows at the deepest zoom, next to the settings as they stand in the file. */
function drawSays(n, a) {
  const x = sx(n.x + n.w * .03), y0 = sy(n.y + n.head + n.h * .035), w = n.sayw * k * .94, room1 = (n.h - n.head) * k * .93; let px = clamp(w / 34, 1, 40), rows; for (;;) { rows = sayRows(n, Math.floor((w - px * 8.5) / px)); if (rows.length * px * 1.65 < room1 || px < 2) break; px *= .9; }
  if (px < 3) return; let y = y0 + px; g.globalAlpha = a; for (const [name, text] of rows) { if (y > -px && y < H + px) { if (name) { g.fillStyle = P.line; g.fillRect(x, y - px * .95, w, 1); g.fillStyle = tint(n); put(name, x, y, px * .84, CODE, px * 7.8); } g.fillStyle = P.ink; put(text, x + px * 8.5, y, px, TEXT, w - px * 8.5); } y += px * 1.65; }
}

/* ---- Playing a flow. Its start sets off every step, in an order in which they can run, each under the outcomes that lead to it.
   A step that several roads lead to is under those that all of them share. ---- */
function chartCalls(n) {
  const own = n.outs.filter(e => e.kind === 'calls' || e.kind === 'fires').flatMap(e => e.sites.map(s => ({e, site: s}))), list = [], add = (e, site, ctx) => list.push({e, site, i: 0, j: 0, a: 0, b: 0, parts: null, sure: true, ctx, key: [list.length, 0, 0]});
  if (n.step && n.step.type === 'start') {
    const C = chartOf(n.parent), lane = lanesOf(C), under = new Map([[n, []]]), into = new Map(), same = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i].t === b[i].t && a[i].s === b[i].s) i++; return a.slice(0, i); };
    for (const c of C.line) for (const l of C.from.get(c)) { if (l.back) continue; const site = l.e.sites[0], t = c.step.type, many = l.names.map(x => '“' + x + '”').join(' or '), more = l.fault ? [{t: 'error', s: 'in ' + c.name}] : t === 'loop' && !l.last ? [{t: 'loop', s: 'for each item of ' + (c.step.short || 'the list')}] : t === 'decision' ? [{t: 'if', s: 'the outcome of ' + c.name + ' is ' + many}] : t === 'wait' ? [{t: 'if', s: many + ' happens'}] : t === 'start' && many ? [{t: 'case', s: l.names.join(', ')}] : [], ctx = [...(under.get(c) || []), ...more]; under.set(l.b, under.has(l.b) ? same(under.get(l.b), ctx) : ctx); if (!into.has(l.b)) into.set(l.b, [l.e, site]); }
    /* One road is read to its end before the next one begins. */
    const seen = new Set([n]), walk = c => { for (const l of c.step.type === 'loop' ? [...C.from.get(c)].sort((p, q) => p.last - q.last) : C.from.get(c)) if (!l.back && !seen.has(l.b) && [...C.links].every(o => o.back || o.b !== l.b || seen.has(o.a))) { seen.add(l.b); const [e, site] = into.get(l.b); add(e, site, under.get(l.b)); walk(l.b); } }; walk(n);
  }
  for (const {e, site} of own) if (callable(e.b)) add(e, site, e.kind === 'fires' ? [{t: 'case', s: site.label}] : []);
  return n.calls = {list, away: [], cmp: (p, q) => p.key[0] - q.key[0]};
}
/* What passes along a link that is no plain call: the branch that is taken, the save that sets something off, what an action is given. */
function chartReading(e, site, r) {
  if (e.kind === 'next') return Object.assign(r, {back: '', leg: site.label ? site.label : 'then'}); if (e.kind === 'fires') return Object.assign(r, {back: '', leg: site.label || 'a save'}); if (CROSSES.has(e.kind)) return Object.assign(r, {back: '', leg: crossing(e, site)});
  if (!isXml(e.a)) return null; const says = e.a.says || [], of = w => says.filter(s => s[0] === w).map(s => s[1].replace(' = ', ': '));
  if (e.kind === 'calls') return Object.assign(r, {name: e.b.name === 'Start' && e.b.step ? title(e.b) : e.b.name, sends: of('Gives'), back: of('Keeps').map(s => s.replace(/ in (\S+)$/, ' → $1')).join(', ')});
  const tag = (rawSet(e.a.path)[site.line - 1] || '').slice(site.startCol).match(/^<(\w+)/); if (tag && /^(assignToReference|outputReference|assignNextValueToReference|assignRecordIdToReference)$/.test(tag[1])) return Object.assign(r, {back: '', leg: 'fills ' + e.b.name}); return Object.assign(r, {back: e.b.name});
}
