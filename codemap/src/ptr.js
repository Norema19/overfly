/* ---- Pointer, wheel, touch, keys ---- */
let overRow = null; const touches = new Map(); let down = null, pinch = null;
cv.addEventListener('wheel', e => {
  if (byKey) { byKey = false; mouse = [e.clientX, e.clientY]; hover(...mouse); } pause(); e.preventDefault(); const unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 400 : 1;
  /* Scrolling zooms. With Option (Alt) or Shift held it moves the map; a mouse wheel with Shift goes sideways. */
  if ((e.altKey || e.shiftKey) && !e.ctrlKey) return e.shiftKey && !e.deltaX && byWheel(e) ? slide(e.deltaY * unit, 0) : slide(e.deltaX * unit, e.deltaY * unit);
  nudge(clamp(-e.deltaY * unit * (e.ctrlKey ? .011 : .0026), -.6, .6), e.clientX, e.clientY);
}, {passive: false});
cv.addEventListener('pointerdown', e => {
  if (e.button) return; byKey = false; try { cv.setPointerCapture(e.pointerId); } catch {}
  touches.set(e.pointerId, [e.clientX, e.clientY]); fly = null; pend = 0; pause();
  if (touches.size === 1) down = {x: e.clientX, y: e.clientY, cx, cy, moved: false}; else { down = null; pinch = null; }
});
cv.addEventListener('pointermove', e => {
  /* The release of a button can get lost, in a menu or outside the page. Without this the map would stay stuck to the mouse. */
  if (down && e.pointerType === 'mouse' && !e.buttons) { touches.delete(e.pointerId); down = null; cv.classList.remove('drag'); }
  if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2) {
    const [a, b] = [...touches.values()], q = {d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2};
    if (!pinch) { q.x0 = q.x; q.y0 = q.y; calmUntil = 0; } if (pinch) { q.x0 = pinch.x0; q.y0 = pinch.y0; const n = current(), free = !live() && !cable && (n.code || k > fitAll(n).k * 1.02); if (free) { cx -= (q.x - pinch.x) / k; cy -= (q.y - pinch.y) / k; } if (!calmUntil) zoomStep(Math.log(q.d / pinch.d), free ? q.x : q.x0, free ? q.y : q.y0, 40); quiet(); dirty(); }
    pinch = q; return;
  }
  if (down && cable) { if (Math.abs(e.clientY - (down.at ?? down.y)) > 5 || down.moved) { down.moved = true; cableSlide((down.at ?? down.y) - e.clientY, (down.ax ?? down.x) - e.clientX); down.at = e.clientY; down.ax = e.clientX; } return; }
  if (down) { const dx = e.clientX - down.x, dy = e.clientY - down.y; if (!down.moved && Math.hypot(dx, dy) > 5) { down.moved = true; dives = []; cv.classList.add('drag'); $('tip').hidden = true; } if (down.moved) { cx = down.cx - dx / k; cy = down.cy - dy / k; hold(); dirty(); } return; }
  if (e.pointerType === 'touch' || keysHold(e)) return;
  mouse = [e.clientX, e.clientY]; hover(e.clientX, e.clientY);
});
function hover(x, y) {
  if (act && act.on) { hot = null; $('tip').hidden = true; return; } if (cable) return cableHover(x, y);
  const e = live(); if (e) { e.cancel = !e.auto && strayed(e, x, y); if (e.cancel) dirty(); }
  let u = under(x, y); const was = hot;
 let next = u.dive ? hot : u.link ? {link: u.link} : u.n === root || u.open ? null : u.n;
  /* On the way from a card to one of its links the links stay a moment. */
  const loose = !next && hot && !hot.link && wires.length && !u.dive && !u.behind; if (loose) { next = hot; if (u.wire) { clearTimeout(letGo); letGo = 0; } else if (!letGo) letGo = setTimeout(() => { letGo = 0; hot = null; dirty(); }, 280); } else { clearTimeout(letGo); letGo = 0; }
  if (!act && lens && next === lens && (lens.stay || 0) > .35) glance = {n: lens, t: performance.now()}; const key = u.side ? u.side.of : null; if (key !== overSide) { overSide = key; dirty(); }
  hot = next; const wired = u.wire || null; if ((wired && wired.to) !== (overWire && overWire.to) || wired && wired.rest && wired !== overWire) dirty(); overWire = wired; cv.classList.toggle('wired', !!wired); const lit = u.row || null; if (lit !== overRow) { overRow = lit; dirty(); }
  const step1 = maskNear(!u.row && !u.side && !u.link && !u.dive && !wired && (u.n === root || u.open) ? stepUnder(x, y) : null); cv.classList.toggle('hit', arrowOver(u.arrow) || !wired && (!!hot || !!u.row || step1));
  if (!was !== !hot || (was && (was.link !== hot.link || (!was.link && was !== hot)))) dirty();
  const t = $('tip'); if (wired) return wireTip(wired, x, y); t.className = ''; t.hidden = !u.link;
  if (u.link) { const n = u.link.to; t.textContent = ''; t.append(el('b', {textContent: exactName(n)}), n.about ? n.about + ' ' : '', el('span', {textContent: where(n) + (u.link.sure ? '' : '. A best guess, from the name alone.')})); t.style.left = Math.min(x + 14, W - 334) + 'px'; t.style.top = (y + 20 + t.offsetHeight > H ? y - t.offsetHeight - 14 : y + 20) + 'px'; }
}
const lift = e => {
  touches.delete(e.pointerId); pinch = null; cv.classList.remove('drag');
  if (cable) { if (down && !down.moved && e.type === 'pointerup') cableClick(e.clientX, e.clientY); } else if (down && !down.moved && e.type === 'pointerup') {
    const u = under(e.clientX, e.clientY), st = !u.row && !u.side && !u.link && !u.dive && !u.wire && !u.behind && (u.n === root || u.open) ? stepUnder(e.clientX, e.clientY) : null; $('tip').hidden = true;
    if (pickClick(u)) { /* the function was taken for the scenario */ } else if (routeClick(u)) { /* or as one end of a route */ } else if (u.arrow) layerGroup(u.arrow); else if (u.behind) { u.behind.cancel = u.behind.back = true; u.behind.top = 1; u.behind.auto = false; dirty(); } else if (u.side) u.side.edit ? editOpen(u.side.of) : u.side.explain ? explainShow(u.side.of) : showIn(u.side.of); else if (u.dive && !u.row && u.n === u.dive.n) { u.dive.auto = true; dirty(); } else if (st) maskPick(st); else if (u.wire) showFlow(u.wire); else if (u.link) go(u.link.to); else if (u.row) go(u.row); else if (u.n.kind === 'system') { hot = u.n; choose(u.n); } else if (act && u.open) { /* a click beside the parts does not end what you are following */ } else if (u.n === root) { hot = null; choose(null); } else if (u.open) choose(u.n); else go(u.n);
  }
  down = null; if (touches.size === 1) { const [x, y] = [...touches.values()][0]; down = {x, y, cx, cy, moved: true}; } if (dives.length) dirty();
};
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
cv.addEventListener('pointerleave', () => { if (byKey) return; if (lens && hot === lens && (lens.stay || 0) > .35) glance = {n: lens, t: performance.now()}; maskNear(null); overSide = null; mouse = null; if (cable) cable.mouse = null; arrowOver(null); $('tip').hidden = true; clearTimeout(letGo); letGo = 0; overWire = null; if (hot) { hot = null; dirty(); } });
function up() { const n = sel || trailKey || root; if (n.parent && n.parent !== root) go(n.parent, 0, n); else whole(n === root ? null : n); }
addEventListener('keydown', e => {
  if ($('dlg').open || sceneOn()) return;
  if (e.key === '/' && e.target !== $('q')) { e.preventDefault(); $('q').focus(); $('q').select(); }
  if (/^d$/i.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) { const n = live() ? live().n : byKey && hot && !hot.link ? hot : lens && hot === lens ? lens : null; return n ? showIn(n) : side(); }
  if (act && e.target !== $('q') && e.target !== $('gap')) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); pause(); toStep(act.i + (e.key === 'ArrowLeft' ? -1 : 1)); return; } if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); play(!act.on); return; } if (e.key === 'Escape') return stopFollow(); }
  if (e.key === 'Escape') { if (e.target === $('q')) { $('q').value = ''; hits([]); cv.focus({preventScroll: true}); } else leave(); }
});
$('in').onclick = () => nudge(.7); $('out').onclick = () => nudge(-.7); $('all').onclick = () => whole(); $('gap').oninput = e => setAir(e.target.value / 100); $('peek').onchange = e => { setPeek(e.target.value, true); e.target.blur(); cv.focus({preventScroll: true}); };
addEventListener('resize', resize);

