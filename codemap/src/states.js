/* ---- Drawn states: what something can be, such as an order, and what moves it from one to the next. It is a level like any flow: the states are
   its parts and the changes its steps, so going in, playing, pointing and the way back are those of mask.js. Here is what is different: where
   the states stand, how they look, and what is said about them. Zoom into a state and there is the code that leads into it and on from it. ---- */
Object.assign(DRAWN, {state: 'M8 3A5 5 0 1 1 8 13 5 5 0 1 1 8 3Z', last: 'M8 2A6 6 0 1 1 8 14 6 6 0 1 1 8 2ZM8 5.4A2.6 2.6 0 1 1 8 10.6 2.6 2.6 0 1 1 8 5.4Z', any: 'M8 2.5V13.5M3.2 5.2 12.8 10.8M12.8 5.2 3.2 10.8'});
const isStates = d => !!d && d.type === 'states', isSketch = d => !!d && d.type === 'sketch', stepWord = d => isTime(d) ? 'event' : isStates(d) ? 'change' : isSeq(d) ? 'message' : 'step', partWord = d => isTime(d) ? 'event' : isStates(d) ? 'state' : isSeq(d) ? 'participant' : 'part', ofStates = p => /^(state|start|any)$/.test(p.kind), stateCount = d => d.parts.filter(p => p.kind === 'state').length;
const stateSize = p => p.kind === 'start' ? [.11, .11 * ASPECT] : p.kind === 'any' ? [.78, .4] : [1, .62];
/* Where the states stand: on a grid, tried out until the changes are short, go to the right and do not cross. A state no change leads away from
   goes to the end. Gives columns and rows, as flowLanes does. */
const grids1 = new WeakMap();
function stateGrid(d, size) { const k1 = [size(9, 1), size(1, 7)].join(), had = grids1.get(d); if (had && had.k1 === k1) return had.cols; const cols = stateFit(d, size); grids1.set(d, {k1, cols}); return cols; }
function stateFit(d, size) {
  const P0 = d.parts, N0 = P0.length, no = new Map(P0.map((p, i) => [p.id, i])), E = [...new Set(d.steps.filter(s => s.from !== s.to && no.has(s.from) && no.has(s.to)).map(s => no.get(s.from) * 100 + no.get(s.to)))].map(v => [Math.floor(v / 100), v % 100]), rank = P0.map(p => p.kind === 'start' ? 0 : -1);
  if (!rank.includes(0)) rank[Math.max(0, P0.findIndex((p, i) => p.kind === 'state' && !E.some(e => e[1] === i)))] = 0; for (let i = 0; i < N0; i++) if (P0[i].kind === 'any') rank[i] = 0;
  for (;;) { let more = false; for (let r = 0; r < N0; r++) for (const [a, b] of E) if (rank[a] === r && rank[b] < 0) { rank[b] = r + 1; more = true; } const lone = rank.indexOf(-1); if (lone < 0) break; if (!more) rank[lone] = 0; }
  const side = (ax, ay, bx, by, cx1, cy1) => Math.sign((bx - ax) * (cy1 - ay) - (by - ay) * (cx1 - ax));
  const cost = (at, C) => {
    let c = 0; P0.forEach((p, i) => { if (p.kind === 'start') c += at[i][0] * 4; else if (rank[i] <= 1) c += at[i][0] * .4; if (p.last) c += (C - 1 - at[i][0]) * .7; });
    E.forEach(([a, b], i) => { const [ac, ar] = at[a], [bc, br] = at[b], x = bc - ac, y = Math.abs(br - ar); c += x === 1 ? y * .8 : x === 0 ? 1.2 + (y - 1) * 2 : x > 1 ? (x - 1) * 2 + y * .5 : 1.6 - x * .8 + y * .5;
      for (let j = 0; j < N0; j++) if (j !== a && j !== b) { const [px, py] = at[j], l = Math.hypot(bc - ac, br - ar), t = ((px - ac) * (bc - ac) + (py - ar) * (br - ar)) / (l * l); if (t > 0 && t < 1 && Math.abs((bc - ac) * (ar - py) - (ac - px) * (br - ar)) / l < .3) c += 4; }
      for (let j = 0; j < i; j++) { const [u, v] = E[j]; if (u === a || u === b || v === a || v === b) continue; const [uc, ur] = at[u], [vc, vr] = at[v]; if (side(ac, ar, bc, br, uc, ur) * side(ac, ar, bc, br, vc, vr) < 0 && side(uc, ur, vc, vr, ac, ar) * side(uc, ur, vc, vr, bc, br) < 0) c += Math.abs(bc - ac) === 1 && Math.abs(vc - uc) === 1 ? 6 : 4; } }); return c;
  };
  const grids = []; for (let C = 1; C <= 9; C++) for (let R = 1; R <= 7; R++) if (C * R >= N0 && C * R <= N0 * 2 + 3) grids.push([C, R, size(C, R)]); grids.sort((a, b) => b[2] - a[2]); const top = grids[0][2]; let best = null;
  for (const [C, R, w] of grids.slice(0, N0 > 12 ? 3 : 12)) {
    const cell = Array(C * R).fill(-1), at = []; [...P0.keys()].sort((a, b) => rank[a] - rank[b]).forEach(i => { let q = null; for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) if (cell[c * R + r] < 0) { const far = Math.abs(c - Math.min(rank[i], C - 1)) * 3 + r; if (!q || far < q[2]) q = [c, r, far]; } at[i] = [q[0], q[1]]; cell[q[0] * R + q[1]] = i; });
    let now1 = cost(at, C); for (let more = true, n = 0; more && n < 12; n++) { more = false; for (let i = 0; i < N0; i++) for (let v = 0; v < cell.length; v++) { const j = cell[v], from = at[i]; if (j === i) continue; at[i] = [Math.floor(v / R), v % R]; if (j >= 0) at[j] = from; const c = cost(at, C); if (c < now1 - 1e-6) { now1 = c; cell[from[0] * R + from[1]] = j; cell[v] = i; more = true; } else { if (j >= 0) at[j] = at[i]; at[i] = from; } } }
    const all = now1 + 16 * (top / w - 1); if (!best || all < best.all) best = {all, at: at.map(q => [...q])};
  }
  /* Rows and columns that stayed empty are taken out. */
  const used = i => [...new Set(best.at.map(q => q[i]))].sort((a, b) => a - b), cs = used(0), rs = used(1), set = {a: '', cols: cs.map(c => P0.filter((p, i) => best.at[i][0] === c))}, cols = set.cols.map(list => ({s: set, list})); cols.rows = new Map(P0.map((p, i) => [p.id, rs.indexOf(best.at[i][1])])); cols.high = rs.length; return cols;
}
/* A state looks like a tile with round corners; one that nothing leads away from has a second line around it, and where a new one begins is a dot. */
const stateRound = (p, h) => p.kind === 'state' ? Math.min(16, h * .2) : h / 2;
function startDot(q, hue) { g.fillStyle = hue; pill(q.x, q.y, q.w, q.h, q.h / 2); g.fill(); g.shadowBlur = 0; }
function lastLine(p, q, m, hue) { const e = clamp(q.w / 172 * 3.6, 2, 5), a = g.globalAlpha; g.globalAlpha = a * m * .8; g.strokeStyle = hue; g.lineWidth = 1; pill(q.x + e, q.y + e, q.w - 2 * e, q.h - 2 * e, Math.max(1, stateRound(p, q.h) - e)); g.stroke(); g.globalAlpha = a; }
function stateTile(n, q, a) {
  const p = n.part, hue = partHue(p); g.globalAlpha = a; if (p.kind === 'start') return; const s = clamp(q.w / (172 * stateSize(p)[0]), .3, 1.5), px = 13.5 * s, sign = p.kind === 'any' ? 'any' : p.last ? 'last' : 'state'; if (px < 7.4) return smallName(p.name, q, () => mark3(sign, q.x + q.w / 2, q.y + q.h / 2, Math.min(12, q.h * .5), hue));
  const x = q.x + 32 * s, end = q.x + q.w - 12 * s, open1 = n.kids.length, w = end - x - (open1 ? 12 * s : 0), code = p.gone.length ? 'no longer in the code' : p.state && p.state.toLowerCase().replace(/[^a-z0-9]/g, '') !== p.name.toLowerCase().replace(/[^a-z0-9]/g, '') ? p.state : '', cp = 10.5 * s, sp = 11.5 * s, name = onLines(p.name, BOLD, px, w, 2), room1 = q.h - 14 * s - name.length * px * 1.2 - (code ? cp * 1.4 : 0), say = p.say && sp >= 7 ? onLines(p.say, TEXT, sp, end - x, Math.max(0, Math.floor(room1 / (sp * 1.25)))) : [];
  let y = q.y + (q.h - name.length * px * 1.2 - (code ? cp * 1.4 : 0) - say.length * sp * 1.25) / 2 + px * .6; mark3(sign, q.x + 18 * s, y, 13 * s, hue, Math.max(.9, 1.3 * s)); if (open1) expand(end - 1 * s, y, 4 * s, n === hot ? P.hue : P.dim);
  g.fillStyle = P.ink; for (const t of name) { put(t, x, y + .5, px, BOLD, w); y += px * 1.2; } if (code) { g.fillStyle = p.gone.length ? P.red : P.dim; put(clip(code, CODE, cp, end - x), x, y, cp, CODE); y += cp * 1.4; } g.fillStyle = P.soft; for (const t of say) { put(t, x, y, sp, TEXT, end - x); y += sp * 1.25; }
}
/* The lines of a change: where it is made, where the code makes sure of what it was, and the other places that do the same. */
function stateLines(s, i, L, find, on, mark) {
  const all = [s, ...s.done || [], ...s.places || []]; for (const x of all) { const a = [s.to, s.from].map(id => [find(x.at, id), L.lvl.parts.get(id)]).filter(([n, p]) => n && p && inside(n, p)).map(q => q[0]); L.lvl.at[i] ||= a[0]; for (const n of new Set(a)) { on(n, i + 1); } if (a[0]) { mark(a[0], x.line, i, false); if ((s.done || []).includes(x)) ((L.lvl.sets ||= [])[i] ||= []).push({n: a[0], line: x.line}); } } const n = L.lvl.at[i]; if (n) for (const line of s.lines || []) if (line !== s.line) mark(n, line, i, 'was');
}
/* In a state, only the changes into it and out of it are marked: a list of all that is allowed is in each of them. */
function stateMarks(n, list) { const p = partHolding(n); return p && p.part.kind === 'state' ? list.filter(v => { const s = v.L.inflow.steps[v.i]; return v.L.lvl.parts.get(p.part.id) !== p || s.from === p.part.id || s.to === p.part.id; }) : list; }
function stateProof(s) {
  const at = bare(s.at), loose = /^L\d+$/.test(at); return s.does + (loose ? '' : ' in ' + at) + (s.lines && s.lines.length ? ', and line ' + s.lines.join(' and ') + ' makes sure of what it was' : '') + (s.event ? ', on ' + s.event : '') + (s.only ? ', only if ' + s.only.join(' and ') : '') + (s.done ? '. It is set in ' + [...new Set(s.done.map(x => bare(x.at)))].join(', ') : '') + (s.places ? '. ' + words(s.places.length, 'more place') + ' ' + (s.places.length > 1 ? 'do' : 'does') + ' the same' : '');
}
/* Changes that the code makes and the drawing leaves out. */
function statesLeft(body, d) { const l = isStates(d) && d.left || []; if (!l.length) return; const slot = el('div', {className: 'rows'}); for (const x of l.slice(0, 30)) slot.append(el('button', {className: 'row', title: 'Close the drawing and go to this line', onclick: () => { maskClose(); const n = N.get(x.at); if (n) go(n, x.line); }}, el('b', {textContent: x.from + ' → ' + x.to}), el('span', {textContent: bare(x.path) + ', line ' + x.line}))); part(body, 'Also in the code', 'not in this drawing', slot); if (l.length > 30) body.append(el('p', {className: 'note', textContent: 'And ' + (l.length - 30) + ' more.'})); }
