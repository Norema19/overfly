/* ---- Sketches: drawings of ideas that have no code yet. They are laid out, played and entered like flows, but nobody should take one for the
   other: here everything has the colors of a building plan, all lines are dashed, and the words "not proven" stand on the drawing itself,
   at every zoom and in every picture that is made of it. They have a list of their own. ---- */
const sketchesHere = () => M && M.sketches || [], sameKind = d => isSketch(d) ? sketchesHere() : flowsHere(), onSketch = () => !!mask && isSketch(mask.d);
/* A page of sketches alone: there is no map of code behind it to go back to. */
const alone = () => !!M && !!M.alone;
TONES.plan = {bg: '#0c2446', field: '#0f2a50', tile: '#12315c', card: '#15365f', line: '#44689c', ink: '#f3f8ff', soft: '#c0d1ea', dim: '#96aed1', faint: '#4a6a99', hue: '#a9d2ff', red: '#ff8f97', k: '#a9d2ff', s: '#d8e6a8', c: '#96aed1', n: '#ffc9a3', d: '#ffffff', p: '#dbe6f6', l: '#cfe5ff', back: '#b9e3cd', turn: '#ffd98a', sIn: '#a9d2ff', sKeep: '#d3c5ff', sQueue: '#e2ec9f', sOut: '#a8eadd'};
let toneWas = null;
function sketchTone(on) { if (on === !!toneWas) return; if (on) { toneWas = P; P = TONES.plan; } else { P = toneWas; toneWas = null; } document.documentElement.dataset.tone = on ? 'plan' : P === TONES.cool ? 'cool' : 'warm'; }
$('tone').addEventListener('click', e => { if (!onSketch()) return; e.stopImmediatePropagation(); toast('A sketch always has the colors of a plan, so that it is never taken for real code.'); }, true);
/* The ground of a sketch: paper with dots, and what it is. Words that stand under the parts and are never the only sign. */
function sketchGround() {
  if (!onSketch()) return; const gap = 26, r = room(); g.fillStyle = P.faint; g.globalAlpha = .55; for (let y = r.t + gap / 2; y < H - r.b; y += gap) for (let x = gap / 2; x < W - (r.r || 0); x += gap) g.fillRect(x, y, 1.4, 1.4); g.globalAlpha = 1;
}
/* On top of everything, so that no zoom, no open card and no picture is without it. */
function sketchMark() {
  if (!onSketch()) return; const r = room(), s = 'SKETCH, NOT PROVEN', px = 12, w = textW(s, CODEB) * px + 22, h = 24, x = 12, y = H - r.b - h - 8; g.globalAlpha = 1; g.fillStyle = P.turn; g.fillRect(x, y, w, h); g.fillStyle = '#0c2446'; put(s, x + 11, y + h / 2 + .5, px, CODEB);
}
/* What a part says about itself, with nothing about code. */
function sketchSays(d, p) { return d.steps.map((s, i) => [s, i]).filter(([s]) => s.from === p.id || s.to === p.id).map(([s, i]) => ['Step ' + (i + 1), (s.when && s.say ? upper(s.when) + ': ' : '') + stepSays(s) + (s.from === s.to ? '' : s.from === p.id ? ' → ' + partOf1(d, s.to).name : ' ← ' + partOf1(d, s.from).name)]); }
function sketchPart(n, body, top) { top.querySelector('.kind').after(sketchWarn('No code yet. Drawn from a description.')); if (n.says.length) part(body, 'In the sketch', '', el('dl', {className: 'doc1'}, ...n.says.flatMap(([a, b]) => [el('dt', {textContent: a}), el('dd', {textContent: b})]))); body.append(el('section', {}, el('div', {className: 'acts inset'}, el('button', {textContent: 'Back to the steps', onclick: () => { maskPanel(); toFlow(); }})))); }
const ideaKind = p => p.logic ? LOGIC[p.kind][0] : p.kind === 'event' ? 'Event' : SYS[p.kind] ? SYS[p.kind].one : p.kind ? upper(p.kind) : 'Part';
const sketchWarn = s => el('p', {className: 'unproven'}, el('b', {textContent: 'Not proven. '}), s);
/* Under a step: nothing, or that it was tried as a flow and refused. */
const sketchStep = s => s.refused ? el('div', {className: 'by refused1'}, el('em', {textContent: 'Refused as a flow'}), el('span', {textContent: 'The code does not prove this: ' + s.refused + '.'})) : '';
function sketchesShow() {
  if (onSketch()) return $('panel').classList.contains('mask') && !$('panel').hidden ? shutSide() : maskPanel(); if (mask) maskClose(); const all = sketchesHere(), tops = all.filter(topFlow); if (tops.length === 1 && tops[0].parts.length) return maskOpen(tops[0]);
  const {top, body} = head(root, 'Sketches', 'Ideas that have no code yet, drawn from a description. Nothing in them is proven.', ''); top.querySelector('.kind').remove(); routing = true; sideState(); flowRows(body, 'Drawn for this project', all); dirty();
}
/* Without code there is nothing to list, to route or to run. */
addEventListener('keydown', e => { if (!alone() || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || !/^[lrtcxe]$/i.test(e.key)) return; e.preventDefault(); e.stopImmediatePropagation(); toast('That key works on code, and this page has only a sketch.'); }, true);
