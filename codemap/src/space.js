/* ---- Spacing. How far the parts of one place stand apart. More space makes the parts smaller inside the place that holds
   them, and the camera goes nearer by as much, so tiles keep their size on the screen and only the gaps between them grow.
   A place that no longer fits the screen is moved by dragging. The order of the parts never changes with the spacing. ---- */
const AIRMAX = 3; let air = 1; try { air = clamp(+localStorage.getItem('codemap-spacing') || 1, 1, AIRMAX); } catch {}
/* A drawn flow has room between its parts already, so there the slider changes nothing. */
const airOf = n => n.inflow || n.bands ? 1 : n.pairs.length || n.sys.length ? air : 1;
/* The layout without extra space, kept in the measure of each place, so a change of spacing needs no new layout. */
function keepBase(from = root) {
  (function walk(n) {
    const own = c => c.base = {x: c.x + c.w / 2 - n.x, y: c.y + c.h / 2 - n.y, left: c.x - n.x, w: c.w, h: c.h, slot: c.slot, head: c.head, em: c.em, fx: c.fx};
    n.kids.forEach(own); n.sys.forEach(own); if (n.zones) n.zoneBase = n.zones.map(z => ({...z})); n.kids.forEach(walk); n.sys.forEach(t => { if (t.kids.length) walk(t); });
  })(from); if (from === root) root.base = {w: root.w, h: root.h, head: root.head}; else from.inBase = {w: from.w, h: from.h};
}
function spread(from = root) {
  (function walk(n) {
    const q = n.w / (n.inBase || n.base).w, a = airOf(n);
    const set = c => { const b = c.base; c.w = b.w * q / a; c.h = b.h * q / a; c.slot = b.slot * q / a; c.x = n.x + b.x * q - c.w / 2; c.y = n.y + b.y * q - c.h / 2; const s = c.w / b.w; c.head = b.head * s; if (c.code) { c.em = b.em * s; c.fx = b.fx * s; } };
    n.kids.forEach(set); n.sys.forEach(t => { set(t); t.x = n.x + t.base.left * q; }); if (n.zones) n.zones = n.zoneBase.map(z => ({...z, x: z.x * q, y: z.y * q, w: z.w * q, h: z.h * q}));
    n.nets = null; n.leanAt = ''; if (n.kids.length) n.least = Math.min(...n.kids.map(c => c.w)); n.kids.forEach(walk); n.sys.forEach(t => { if (t.kids.length) walk(t); });
  })(from);
}
/* How much nearer than "all of it in view" the camera goes: only as much as the tiles need to stay readable. A place with few parts still fits the screen. */
function nearer(n, z) {
  const a = airOf(n); if (a === 1 || !n.kids.length) return 1; let f = 1;
  for (const c of n.kids) f = Math.max(f, CHIP / (.9 * c.slot * z)); for (const t of n.sys) f = Math.max(f, Math.min(150 / t.w, 37 / tileH(t)) / z); return Math.min(f, a);
}
/* A place on the map, said in the measure of what holds it, so it can be found again after the spacing changed. */
function anchor(v) {
  const old = [cx, cy, k]; [cx, cy, k] = [v.x, v.y, v.k]; const n = holder(); [cx, cy, k] = old; const all = fitAll(n).k;
  return {v, n, x: (v.x - n.x) / n.w, y: (v.y - n.y) / n.h, rel: v.k / all, f: nearer(n, all)};
}
function regain({v, n, x, y, rel, f}) { const all = fitAll(n).k; v.k = all * (rel < f * .98 ? rel : rel * nearer(n, all) / f); v.x = n.x + x * n.w; v.y = n.y + y * n.h; }
/* The place that fills the screen, also for a view that is not the one on the screen now. */
function holder() { const m = room(), x = ((m.l + W - m.r) / 2 - W / 2) / k + cx, y = ((m.t + H - m.b) / 2 - H / 2) / k + cy; let n = root; for (;;) { const c = doors(n).find(c => c.w * k > openAt() * .92 && (c.w * k > (W - m.l - m.r) * .85 || c.h * k > (H - m.t - m.b) * .85) && x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h); if (!c) return n; n = c; } }
function setAir(v) {
  v = clamp(v, 1, AIRMAX); if (v === air) return; if (fly) { [cx, cy, k] = [fly.v.x, fly.v.y, fly.v.k]; fly = null; } pend = 0; dives = []; if (lens) lens.grow = 0; lens = hot = null;
  /* While steps play, the part of this step stays where it is on the screen, if it is in sight. */
  const m = room(), part = act && act.list[act.i] ? shown(act.list[act.i].n) : null, px = part && sx(part.x + part.w / 2), py = part && sy(part.y + part.h / 2), seen = part && px > m.l && px < W - m.r && py > m.t && py < H - m.b;
  const now = {x: cx, y: cy, k}, held = [now, ...past, ...ahead].map(anchor); air = v; try { localStorage.setItem('codemap-spacing', v); } catch {}
  spread(); held.forEach(regain); [cx, cy, k] = [now.x, now.y, now.k]; if (seen) { cx = part.x + part.w / 2 - (px - W / 2) / k; cy = part.y + part.h / 2 - (py - H / 2) / k; } hold(); whole.k = fitAll(root).k; showAir();
  const n = holder(); if (nearer(n, fitAll(n).k) > 1.05) { $('hint').textContent = matchMedia('(pointer: coarse)').matches ? 'Drag to move around, pinch to zoom' : 'Drag to move around, or hold ' + MOVEKEY + ' and scroll'; $('hint').style.opacity = 1; } else if (!teaching) $('hint').style.opacity = 0; dirty();
}
function showAir() { const e = $('gap'); e.value = Math.round(air * 100); e.setAttribute('aria-valuetext', air === 1 ? 'Compact' : air.toFixed(1) + ' times the space'); e.style.setProperty('--at', (air - 1) / (AIRMAX - 1) * 100 + '%'); }

/* ---- Moving by scrolling, while Option (Alt) or Shift is held. A page is never told how many fingers are on a trackpad,
   and four-finger gestures stay with the system, so a key tells moving from zooming. ---- */
const MOVEKEY = /Mac|iP/.test(navigator.platform) ? 'Option' : 'Alt';
const byWheel = e => e.deltaMode === 1 || !e.deltaX && !!e.deltaY && (e.deltaY % 4.000244140625 === 0 || !!e.wheelDeltaY && e.wheelDeltaY % 120 === 0 && Math.abs(e.wheelDeltaY + 3 * e.deltaY) > 1);
let slid = 0;
function slide(dx, dy) {
  /* It stops at the edges of the place, and never pulls the map back from where you dragged it. */
  const n = current(), m = room(), edge = 24, reach = (at, size, from, to, full, c) => { const a = at + ((full / 2 - from) - edge) / k, b = at + size + (full / 2 - (full - to)) / k + edge / k, mid = (a + b) / 2; return a < b ? [Math.min(a, c), Math.max(b, c)] : [Math.min(mid, c), Math.max(mid, c)]; };
  const [x0, x1] = reach(n.x, n.w, m.l, m.r, W, cx), [y0, y1] = reach(n.y, n.h, m.t, m.b, H, cy);
  fly = null; pend = 0; dives = []; cx = clamp(cx + dx / k, x0, x1); cy = clamp(cy + dy / k, y0, y1); hot = null; $('tip').hidden = true; quiet(); dirty();
  clearTimeout(slid); slid = setTimeout(() => { if (mouse) hover(mouse[0], mouse[1]); dirty(); }, 160);
}
