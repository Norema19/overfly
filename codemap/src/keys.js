/* ---- Places you have been, a link to where you are, and moving about with the keys. ---- */

/* The view on the screen, or the one the camera is on its way to. */
/* Where a move ends, over all its legs. */
const goal = () => fly.next && fly.next.length ? fly.next[fly.next.length - 1] : fly.v;
function standing() { const v = here(), d = live(), to = fly ? goal() : d && d.out ? d.view : null; if (to) { v.x = to.x; v.y = to.y; v.k = to.k; } v.at = byKey ? hot : null; return v; }
function backs() { $('back').disabled = !past.length; $('fwd').disabled = !ahead.length; }
/* Back and forward are one road. Places that look the same as the one you are at are passed over, so every press shows something else. */
const sameSpot = (a, b) => !a.act === !b.act && Math.abs(a.k / b.k - 1) < .015 && Math.hypot(a.x - b.x, a.y - b.y) * a.k < 4;
function travel(from, to, keyed) {
  const at = standing(); let v; do v = from.pop(); while (v && sameSpot(v, at)); if (!v) return backs();
  to.push(at); if (to.length > 60) to.shift(); backs(); pend = 0; hot = peeked = null; const shows = !$('panel').hidden;
  if (v.act) { act = v.act; showSteps(); mark2(); act.t0 = performance.now(); return moveTo(v); }
  choose(v.sel); if (!v.sel && shows && wide() && v.k < fit(root).k * 1.3) overview(); moveTo(v); if (v.at) pointTo(v.at); else byKey = keyed === true;
}
const goBack = keyed => travel(past, ahead, keyed), goOn = keyed => travel(ahead, past, keyed);

/* ---- A link to a place. It names the part you are in and says where in that part, so it fits another window size and mostly also
   later code: a part that is gone leads to what held it. The address of the page always has the link of the place you are at. ---- */
const framed = (() => { try { return self !== top || !/^(https?|file):$/.test(location.protocol); } catch { return true; } })();
const linkId = n => n.kind === 'system' ? '~' + n.type + '~' + n.name + '~' + n.parent.id : n.id;
function byLink(id) { if (N.has(id)) return N.get(id); if (id[0] === '~') for (const p of nodes) for (const t of p.sys) if (id.startsWith(linkId(t) + ' > ')) furnish(t); const all = [root]; for (let i = 0; i < all.length && i < 2e5; i++) for (const c of all[i].kids.concat(all[i].sys || [])) { if (linkId(c) === id) { if (isSys(c)) furnish(c); return c; } all.push(c); } return null; }
const screenMid = () => { const m = room(); return [(m.l - m.r) / 2, (m.t - m.b) / 2]; };
function linkHere() {
  if (act) return ''; const v = standing(), old = [cx, cy, k], out = [], add = (key, s) => out.push(key + '=' + encodeURIComponent(s).replace(/%2F/g, '/').replace(/%2C/g, ',').replace(/%20/g, '+')); [cx, cy, k] = [v.x, v.y, v.k];
  try {
    const n = holder(), all = fitAll(n).k, [mx, my] = screenMid(), x = cx + mx / k, y = cy + my / k, rel = k / all, r = (f, d) => +f.toFixed(d);
    if (mask) add(isSketch(mask.d) ? 'sketch' : 'flow', mask.d.key); if (telling()) { add(tale.d.type, tale.d.key); if (isStory(tale.d)) add('stop', String(tale.i + 1)); } if (n !== root) add('in', linkId(n));
    if (n.code && rel > 1.05) { const i = marked && marked.n === n ? 0 : rowNear(n, x, y); add('line', i ? i : marked.line); }
    else if (Math.abs(rel - 1) > .03 || Math.hypot(x - n.x - n.w / 2, y - n.y - n.h / 2) * k > 12) add('at', [r((x - n.x) / n.w, 4), r((y - n.y) / n.h, 4), r(rel, 3), r(nearer(n, all), 3)].join());
    if (v.at && !v.at.link) add('on', linkId(v.at)); if (sel && !listing) add('show', linkId(sel)); return out.length ? '#' + out.join('&') : '';
  } finally { [cx, cy, k] = old; }
}
/* The line of code nearest to a point, as the file counts it. */
function rowNear(n, x, y) { const c = clamp(Math.floor((x - n.x - n.fx) / n.em / n.colw), 0, n.fold - 1), i = clamp(Math.floor(((y - n.y - n.head) / n.em - 1) / LH), 0, n.per - 1); for (let j = c * n.per + i; j >= 0; j--) { const r = rowAt(n, j); if (r && r[2] === n) return r[0]; } return n.range ? n.range.startLine : 1; }
/* Goes where a link says. `now` is for a page that has just opened: there is nothing to fly from. */
function openLink(hash, now) {
  const q = new Map(); for (const s of hash.replace(/^#/, '').split('&')) { const i = s.indexOf('='); if (i > 0) try { q.set(s.slice(0, i), decodeURIComponent(s.slice(i + 1).replace(/\+/g, ' '))); } catch {} }
  const idea = q.get('sketch'), flow = idea || q.get('flow'), drawn = flow && (idea ? sketchesHere() : flowsHere()).find(d => d.key === flow); if (opens1(drawn)) { if (!mask || mask.d.key !== flow || isSketch(mask.d) !== !!idea) { maskOpen(drawn, q.size > 1); if (now && isSketch(drawn) && !$('panel').hidden) shutSide(); } if (q.size < 2) return true; } else if (mask) maskClose(); if (taleLink(q, drawn)) return true;
  if (!['in', 'at', 'on', 'show', 'line'].some(key => q.has(key))) return false; const id = q.get('in');
  /* A link into the tests brings them back, for this visit. */
  if (testsOff && [id, q.get('on'), q.get('show')].some(s => s && !N.has(s) && isHidden(s))) bringTests();
  let n = id ? byLink(id) : root, gone = ''; if (!n) { gone = id; let s = id; while (!n && (s = s.replace(/^~.*~|[.#/]?[^.#/]*$/, ''))) n = N.get(s); n ||= root; }
  if (now) past.length = 0; else remember(); dives = []; pend = 0; fly = null; hot = peeked = null; byKey = false; marked = null; if (lens) lens.grow = 0; lens = null;
  const s = q.get('show') && byLink(q.get('show')); if (s) choose(s); else if (!listing && (n !== root || !now)) choose(null);
  const line = !gone && n.code && +q.get('line') || 0, at = !gone && (q.get('at') || '').split(',').map(Number); let v = line ? fit(n, line) : fitAll(n); if (line) marked = {n, line};
  if (at && at.length === 4 && at.every(Number.isFinite) && at[2] > 0 && at[3] > 0) { const all = v.k, [mx, my] = screenMid(), z = all * (at[2] < at[3] * .98 ? at[2] : at[2] * nearer(n, all) / at[3]); v = {x: n.x + clamp(at[0], -.5, 1.5) * n.w - mx / z, y: n.y + clamp(at[1], -.5, 1.5) * n.h - my / z, k: z}; }
  if (now) { [cx, cy, k] = [v.x, v.y, v.k]; hold(); quiet(); dirty(); } else moveTo(v); const on = !gone && q.get('on') && byLink(q.get('on')); if (on && shown(on) !== root) pointTo(on);
  if (gone) toast((gone.split(/[#/~]/).filter(Boolean).pop() || gone) + ' is not in this code any more. This is what is left of its place.', true); backs(); return true;
}
let linkTimer = 0, linkWas = null;
function linkSoon() { if (framed || linkTimer) return; linkTimer = setTimeout(() => { linkTimer = 0; if (!root || act || fly || live() || touches.size) return; const s = linkHere(); if (s === linkWas) return; linkWas = s; try { history.replaceState(null, '', s || location.pathname + location.search); } catch {} }, 350); }
/* In an app that shows the page in a pane of its own, the page has no address you could open again. There the copy is only the
   last part of a link. "Find a name" takes both kinds, so either one always leads back. */
async function copyLink() {
  if (act) return toast('A link leads to a place in the code, not to a step of a scenario. Close the scenario first.', true);
  const s = (framed ? '' : location.href.replace(/#.*$/, '')) + (linkHere() || '#in=' + encodeURIComponent(root.id)); let ok = true;
  try { await navigator.clipboard.writeText(s); } catch { const t = el('textarea', {value: s, style: 'position:fixed;opacity:0'}); document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } t.remove(); cv.focus({preventScroll: true}); }
  const n = current(), way = framed ? 'To come back here, paste it in "Find a name" at the top.' : 'To come back here, open it in a browser, or paste it in "Find a name" at the top.';
  toast((ok ? 'Link to ' + (n === root ? 'the whole project' : title(n)) + ' copied. ' : 'Copying was blocked here, so copy this link yourself. ') + way, !ok);
  /* The link itself is in view too, so you see what was copied, and can take it by hand. */
  const i = el('input', {className: 'copyit', type: 'text', readOnly: true, value: s, title: s, ariaLabel: 'Link to this place', onfocus: () => i.select()}); tip2.firstChild.after(i); if (!ok) i.focus(); clearTimeout(toastAt); toastAt = setTimeout(untoast, 15000);
}
/* A link that is pasted in the search field opens right away. */
function pastedLink(v) { const m = v.match(/#(?:in|at|on|show|line|story|answer|flow|sketch)=\S+/); if (!m) return false; $('q').value = ''; hits([]); $('hits').hidden = true; cv.focus({preventScroll: true}); return openLink(m[0]); }

/* ---- The keys. An arrow goes to the nearest part on that side and lights its links, as pointing does. ---- */
let byKey = false, keyRest = null, sideLater = 0, keysTold = false;
const boxNow = n => opened(n) > .5 ? {x: sx(n.x), y: sy(n.y), w: n.w * k, h: n.h * k} : n.kind === 'system' ? spot(n) : standsAt(n);
/* Every part you could point at in the place you are in. */
function partsIn(place) { const out = []; (function walk(n) { const door = within1(n); if (door) return walk(door); for (const c of n.kids) opened(c) > .5 && !c.code ? walk(c) : out.push(c); for (const t of n.sys) out.push(t); })(place); return out; }
/* The nearest box on one side: what stands straight ahead goes before what is nearer but off to the side. */
function nextTo(a, list, dx, dy, most = Infinity) {
  let best = null, bd = Infinity; const ax = a.x + a.w / 2, ay = a.y + a.h / 2;
  for (const b of list) {
    const q = b.q, ux = q.x + q.w / 2 - ax, uy = q.y + q.h / 2 - ay, ahead = ux * dx + uy * dy; if (ahead < (dx ? Math.min(a.w, q.w) : Math.min(a.h, q.h)) * .4 + .5) continue;
    const gap = Math.max(0, dx > 0 ? q.x - a.x - a.w : dx < 0 ? a.x - q.x - q.w : dy > 0 ? q.y - a.y - a.h : a.y - q.y - q.h), off = dx ? Math.max(0, q.y - a.y - a.h, a.y - q.y - q.h) : Math.max(0, q.x - a.x - a.w, a.x - q.x - q.w); if (gap > most) continue;
    const d = gap + (off ? off * 3 + 80 : 0) + Math.abs(dx ? uy : ux) * .3; if (d < bd) { bd = d; best = b; }
  }
  return best;
}
/* The names in open code that lead somewhere, with their place on the screen. */
function codeLinks(n) {
  const e = n.em * k, out = []; if (e < 4.7) return out;
  for (let c = 0; c < n.fold; c++) for (let i = 0; i < n.per; i++) {
    const y = sy(n.y + n.head) + e + i * LH * e, x = sx(n.x + n.fx) + (GUT + c * n.colw) * e; if (y < -H || y > 2 * H) continue; const at = rowAt(n, c * n.per + i); if (!at) break; if (at[2] !== n) continue;
    for (const r of lineRuns(n, at[0])) if (r[3]) out.push({link: r[3], q: {x: x + r[0] * CW * e, y, w: r[1].length * CW * e, h: LH * e}});
  }
  return out;
}
const linkBox = l => { const n = current(), b = n.code && codeLinks(n).find(b => b.link === l); return b ? b.q : null; };
/* What the keys are on. It is what pointing would light, so the card, the links and the other keys follow. */
function pointTo(n) {
  clearTimeout(letGo); letGo = 0; if (mouse) keyRest = mouse; mouse = null; overWire = overSide = overRow = null; $('tip').hidden = true; cv.classList.remove('hit', 'wired');
  const had = !!hot && peeked === hot; hot = n; byKey = true; peeked = had && !n.link ? n : null; const m = n.link ? n.link.to : n; $('said').textContent = (n.link ? 'Link to ' : '') + title(m) + ', ' + kindName(m); dirty();
  /* An open sidebar goes along. */
  clearTimeout(sideLater); if (!n.link) sideLater = setTimeout(() => { if (hot === n && byKey && !act && !live() && !$('panel').hidden && (wide() || listing) && sel !== n) choose(n); }, 180);
}
/* The camera moves only when it has to, and only as far as it has to. */
function bringIn(q) {
  const m = room(), pad = 26, off = (at, size, from, to) => size + 2 * pad > to - from ? at + size / 2 - (from + to) / 2 : Math.min(0, at - from - pad) + Math.max(0, at + size - to + pad), dx = off(q.x, q.w, m.l, W - m.r), dy = off(q.y, q.h, m.t, H - m.b);
  if (dx || dy) moveTo({x: cx + dx / k, y: cy + dy / k, k});
}
function land() { if (fly) { const v = goal(); [cx, cy, k] = [v.x, v.y, v.k]; fly = null; turn++; } }
/* Where to begin in a place: at the mouse, or else at the top left, where reading starts. */
function firstOf(list, from) { const m = room(), [x, y] = from || [m.l, m.t]; let best = null, bd = Infinity; for (const b of list) { const q = b.q, d = Math.hypot(Math.max(q.x - x, 0, x - q.x - q.w), Math.max(q.y - y, 0, y - q.y - q.h)) + (from ? 0 : Math.max(0, q.y - y) * .5); if (d < bd) { bd = d; best = b; } } return best; }
function enterFirst(n) { if (n.code) return; const b = firstOf(partsIn(n).map(c => ({n: c, q: boxNow(c)}))); if (b) pointTo(b.n); }
const linkedTo = n => { const out = new Set(); if (n.kind === 'system') for (const m of n.links.keys()) out.add(shown(m)); else { const e = ends(n); for (const set of [e.out, e.into]) for (const v of set.values()) out.add(shown(v.n)); for (const t of n.parent ? n.parent.sys : []) if (t.links.has(n)) out.add(t); } return out; };
function arrow(dx, dy, linked) {
  land(); if (live()) return; const n = current();
  if (n.code) {
    const all = codeLinks(n), at = hot && hot.link && all.find(b => b.link === hot.link), m = room(), to = at ? nextTo(at.q, all, dx, dy, dx ? Infinity : (H - m.t - m.b) * .6) : firstOf(all.filter(b => b.q.y > m.t && b.q.y + b.q.h < H - m.b && b.q.x > m.l && b.q.x < W - m.r));
    if (to && !(at && dx && Math.abs(to.q.y - at.q.y) > 1 && to.q.x < at.q.x + at.q.w === dx > 0)) { pointTo({link: to.link}); return bringIn(to.q); }
    cx += dx * 90 / k; cy += dy * 90 / k; hold(); byKey = true; if (at && (at.q.y < m.t || at.q.y > H - m.b)) hot = null; return dirty();
  }
  let all = partsIn(n).map(c => ({n: c, q: boxNow(c)})); const on = hot && !hot.link && all.find(b => b.n === hot) || !hot && sel && all.find(b => b.n === sel);
  if (!on) { const b = firstOf(all, mouse); if (b) { pointTo(b.n); bringIn(b.q); } return; }
  if (linked) { const kin = linkedTo(on.n); all = all.filter(b => kin.has(b.n)); }
  const to = nextTo(on.q, all, dx, dy); if (to) { pointTo(to.n); bringIn(to.q); } else if (!byKey) pointTo(on.n);
  if (!keysTold && !teaching) { keysTold = true; const say = () => { if (teaching || !tip2.hidden) return; $('hint').textContent = 'Arrows go from part to part, Enter goes in, Escape goes out, Space shows the card'; $('hint').style.opacity = 1; }; say(); setTimeout(say, 420); setTimeout(() => { if (!teaching) { $('hint').style.opacity = 0; setTimeout(() => { if (!teaching) $('hint').textContent = PEEKS[peek]; }, 450); } }, 7000); }
}
/* Into the part you are on. What has nothing inside opens in the sidebar. */
function enter() {
  if (live()) { live().auto = true; live().keys = true; return dirty(); } land(); if (!hot) return current().code ? undefined : arrow(0, 1); if (hot.link) return hot.link.to && go(hot.link.to); if (picking && pickClick({n: hot})) return; if (routeClick({n: hot})) return;
  if (stillGo(hot)) return; let n = hot, to = n; if (n.kind === 'system') furnish(n); else to = realPlace(n);
  if (!to.kids.length && !to.code) return choose(n); const q = spot(n); byKey = true; dives = []; const d = dive(to, {x: q.x, y: q.y, w: Math.max(q.w, 40), h: Math.max(q.h, 16)}, q.x + q.w / 2, q.y + q.h / 2); d.wide = openness(to) > .5; d.auto = true; dirty();
}
/* Out again: first the card closes, then you go to what holds this place, on the part you came from. */
function leave() {
  const d = live(); if (d) { d.cancel = true; d.auto = false; return dirty(); } if (byKey && peeked && peeked === hot) { peeked = null; return dirty(); } if (!byKey) return up();
  land(); const n = current(), p = n.parent; if (!p) { hot = null; return whole(); }
  remember(); hot = peeked = null; if (!$('panel').hidden && wide()) p === root ? overview() : choose(p); else if (!$('panel').hidden) choose(null); const v = fit(p, 0, mid(n)); moveTo(v); if (n.w * v.k <= openAt() * .92) pointTo(n);
}
/* Space: the card of the part you are on, all of it, and again to put it away. With the card open, the arrows go from card to card. */
function glanceAt() { if (!hot || hot.link || live()) return; if (!byKey) pointTo(hot); if (!hot.inflow && stillGo(hot, true) || onSketch()) return; if (linksFirst()) peeked = peeked === hot ? null : hot; dirty(); }
function drawKey() {
  if (!byKey || !hot || live()) return; const q = hot.link ? linkBox(hot.link) : (n => n === hot ? spot(n) : boxNow(n))(shown(hot)); if (!q) return; const o = hot.link ? 2 : 5;
  g.globalAlpha = 1; g.setLineDash([]); g.lineWidth = 2; g.strokeStyle = P.ink; g.strokeRect(q.x - o, q.y - o, q.w + 2 * o, q.h + 2 * o);
}
/* A mouse that only trembles, or a page that moved under it, does not take over from the keys. */
function keysHold(e) { if (!byKey) return false; if (keyRest && Math.hypot(e.clientX - keyRest[0], e.clientY - keyRest[1]) < 6) return true; byKey = false; keyRest = null; return false; }
const ARROWS = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}, APPLE = /Mac|iP/.test(navigator.platform);
/* These come first, also while you type: the browser would leave the page. */
addEventListener('keydown', e => {
  if (!M) return; const way = (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey ? e.key === '[' || e.code === 'BracketLeft' ? goBack : e.key === ']' || e.code === 'BracketRight' ? goOn : null : e.altKey && !APPLE && !e.metaKey && !e.ctrlKey && !e.shiftKey ? {ArrowLeft: goBack, ArrowRight: goOn}[e.key] : null; if (!way) return;
  e.preventDefault(); e.stopImmediatePropagation(); if ($('dlg').open || edBox.open || sceneOn()) return; way(true);
}, true);
for (const type of ['mousedown', 'mouseup']) addEventListener(type, e => { if (e.button !== 3 && e.button !== 4) return; e.preventDefault(); if (type === 'mouseup' && M && !$('dlg').open && !edBox.open && !sceneOn()) e.button === 3 ? goBack() : goOn(); });
addEventListener('keydown', e => {
  const t = e.target, key = e.key; if (!M || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || $('dlg').open || edBox.open || sceneOn() || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
  const free = t === cv || t === document.body, way = ARROWS[key]; let hit = true;
  if (way) { if (!free && !t.closest('footer,header')) return; if (act) { if (way[0]) return; cy += way[1] * 90 / k; fly = null; hold(); dirty(); } else { pause(); arrow(...way, e.shiftKey); } }
  else if (/^k$/i.test(key)) copyLink();
  else if (!free) return;
  else if (key === '+' || key === '=' || key === '-') { const d = live(), q = hot && !hot.link && !d && opened(hot) <= .5 ? spot(hot) : null, v = key === '-' ? -.45 : .45; if (!mouse) byKey = true; d ? nudge(v, ...d.at) : q ? nudge(v, q.x + q.w / 2, q.y + q.h / 2) : nudge(v); }
  else if (key === '0') whole(); else if (key === 'Backspace') e.shiftKey ? goOn(true) : goBack(true);
  else if (key === 'Enter' && !act) enter(); else if (key === ' ' && !act) glanceAt(); else hit = false;
  if (hit) e.preventDefault();
});
addEventListener('hashchange', () => { if (M && location.hash !== linkWas) { linkWas = null; openLink(location.hash); } });
$('back').onclick = goBack; $('fwd').onclick = goOn; $('link').onclick = copyLink;
if (APPLE) { $('back').title = 'Back (⌘[)'; $('fwd').title = 'Forward (⌘])'; $('keyb').textContent = '⌘[ ⌘]'; }
/* An open card in a sketch hears these first: this file comes before those that edit and close. */
for (const [type, f] of [['pointerdown', e => stillPress(e)], ['pointermove', e => stillMove(e)], ['pointerup', e => stillLift(e)], ['pointercancel', e => stillLift(e)], ['keydown', e => stillKey(e)]]) addEventListener(type, f, true);
