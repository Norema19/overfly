/* ---- What pointing at a part does. A card can cover the parts that stand next to it, so there are two other ways.
   "links": pointing only lights the part and its links; the first zoom opens its card, the next goes in.
   "room": the parts beside a card step aside for it, each along its own row or column and inside its own area, and come back after.
   "both" does the two together. ---- */
const PEEKS = {card: 'Point for a glance, stay for more, zoom to go in', links: 'Point at a part to see its links. Zoom in to open it, and keep going to get inside', room: 'Point for a glance, the neighbors make room, zoom to go in', both: 'Point for the links, zoom for the card, zoom again to go in'};
let peek = 'links', peeked = null; try { const v = localStorage.getItem('codemap-hover'); if (PEEKS[v]) peek = v; } catch {}
const linksFirst = () => peek === 'links' || peek === 'both', makesRoom = () => peek === 'room' || peek === 'both';
function setPeek(v, keep) {
  if (!PEEKS[v]) return; peek = v; peeked = null; $('peek').value = v; if (keep) try { localStorage.setItem('codemap-hover', v); } catch {}
  if (!teaching) $('hint').textContent = PEEKS[v]; if (keep) { $('hint').style.opacity = 1; if (root) for (const n of nodes) { n.nets = null; n.leanAt = ''; } dirty(); }
}
/* Where a tile stands right now: its own place, or beside the card it made room for. */
function standsAt(n) { const q = rest(n), o = n.off; if (!o) return q; q.x += o[0]; q.y += o[1]; return q; }
/* How far every part beside this card has to move so that the card covers none of them. A part under the card leaves by the
   shortest way that has room, and takes along what stands in its way. No part leaves its area or the free part of the screen.
   `cost` says how much had to move, and counts dearly what could not get away. */
function pushesFor(L, R, fresh) {
  const p = L.parent, key = !fresh && [L.seq, R.x, R.y, R.w, R.h, k, cx, cy, W, H, air].join(); if (key && pushesFor.key === key) return pushesFor.got;
  const out = new Map(); out.cost = 0; if (key) { pushesFor.key = key; pushesFor.got = out; } if (!p) return out;
  const G = 10, g = 5, m = room(), fx = p === root ? 0 : p.w * .018, X = sx(p.x + fx), Y = sy(p.y + p.head), th = p.w * k * .034;
  const whole = {x0: Math.max(sx(p.x) + 3, m.l), y0: Math.max(Y, m.t), x1: Math.min(sx(p.x + p.w) - 3, W - m.r), y1: Math.min(sy(p.y + p.h) - 3, H - m.b)}, T = [];
  for (const c of p.kids) {
    if (c === L || opened(c) > .5) continue; const q = rest(c); if (q.w < 40) return out; if (q.x > W || q.y > H || q.x + q.w < 0 || q.y + q.h < 0) continue;
    const mx = q.x + q.w / 2, my = q.y + q.h / 2, z = (p.zones || []).find(z => mx >= X + z.x * k && mx <= X + (z.x + z.w) * k && my >= Y + z.y * k && my <= Y + (z.y + z.h) * k);
    const B = z ? {x0: Math.max(whole.x0, X + z.x * k), y0: Math.max(whole.y0, Y + z.y * k + th), x1: Math.min(whole.x1, X + (z.x + z.w) * k), y1: Math.min(whole.y1, Y + (z.y + z.h) * k)} : whole;
    T.push({c, x: q.x, y: q.y, w: q.w, h: q.h, was: [q.x, q.y], B});
  }
  const hit = (a, b, d) => a.x < b.x + b.w + d && a.x + a.w + d > b.x && a.y < b.y + b.h + d && a.y + a.h + d > b.y;
  /* Along one line: up or down (ax 1), left or right (ax 0). */
  const AX = [['x', 'w', 'y', 'h'], ['y', 'h', 'x', 'w']];
  const edge = (t, ax, s) => { const [at, size] = AX[ax]; return Math.max(0, s > 0 ? t.B[at + '1'] - t[at] - t[size] : t[at] - t.B[at + '0']); };
  const free = (t, ax, s) => { const [at, size, co, cs] = AX[ax]; let v = edge(t, ax, s); for (const o of T) if (o !== t && o[co] < t[co] + t[cs] && o[co] + o[cs] > t[co] && (s > 0 ? o[at] > t[at] : o[at] < t[at])) v -= o[size] + g; return v; };
  const need = (t, ax, s) => { const [at, size] = AX[ax]; return s > 0 ? R[at] + R[size] + G - t[at] : t[at] + t[size] + G - R[at]; };
  /* One part leaves in one direction and takes along what stands in its way. If any of them runs out of room, nothing has moved. */
  const push = (t, ax, s, d) => {
    const [at, size] = AX[ax], done = [], go = (o, d) => { if (edge(o, ax, s) < d - .01) return false; done.push([o, o[at]]); o[at] += s * d; return true; }; let ok = go(t, d);
    for (let i = 0; ok && i < done.length && i < 300; i++) { const a = done[i][0]; for (const o of T) { if (o === a || !hit(a, o, g) || (o[at] + o[size] / 2 - a[at] - a[size] / 2) * s <= 0) continue; const d = s > 0 ? a[at] + a[size] + g - o[at] : o[at] + o[size] + g - a[at]; if (d > 0 && !go(o, d)) { ok = false; break; } } }
    if (!ok) for (const [o, v] of done.reverse()) o[at] = v; return ok;
  };
  const ways = t => [[1, 1], [1, -1], [0, 1], [0, -1]].map(([ax, s]) => { const d = need(t, ax, s), f = free(t, ax, s); return {ax, s, d, cost: d + (f < d ? 1e4 + (d - f) * 10 : 0)}; }).sort((a, b) => a.cost - b.cost);
  /* Those with the shortest way out go first. A part that cannot get away inside its own area may step just over its upper or lower edge;
     one that cannot get away at all stays where it is, under the card. */
  const below = T.filter(t => hit(t, R, G)).map(t => [t, ways(t)[0].d]).sort((a, b) => a[1] - b[1]).map(a => a[0]);
  for (const t of below) { const own = t.B; let ok = false; for (const B of own === whole ? [own] : [own, {x0: own.x0, x1: own.x1, y0: Math.max(whole.y0, own.y0 - t.h - 16), y1: Math.min(whole.y1, own.y1 + t.h + 16)}]) { t.B = B; if (ways(t).some(w => push(t, w.ax, w.s, w.d))) { ok = true; break; } } if (!ok) t.B = own; }
  for (const t of T) { const dx = t.x - t.was[0], dy = t.y - t.was[1]; if (dx || dy) { out.set(t.c, [dx, dy]); out.cost += Math.abs(dx) + Math.abs(dy); } if (hit(t, R, 0)) out.cost += 3000; }
  return out;
}
/* Each picture, the parts go a little further towards where they should be, so they glide aside and back. The part you
   point at stays where it was when you reached it: it never slides away under the pointer. */
let shifted = [], asideIn = null, shove = 0;
function stepAside() {
  const L = makesRoom() && lens && lens.grow > 0 && !fly ? lens : null, want = L ? pushesFor(L, lensRect(L)) : null, f = calm.matches ? 1 : 1 - Math.exp(-step / 70);
  const all = new Set(shifted); if (want) for (const c of want.keys()) all.add(c); shifted = []; shove = 0;
  for (const c of all) {
    if (c === L) { if (c.off) shifted.push(c); continue; }
    const t = want && want.get(c) || [0, 0], o = c.off || [0, 0]; let x = o[0] + (t[0] - o[0]) * f, y = o[1] + (t[1] - o[1]) * f;
    if (Math.abs(t[0] - x) + Math.abs(t[1] - y) < .4) { x = t[0]; y = t[1]; } else changing = true;
    if (x || y) { c.off = [x, y]; c.leanAt = ''; shifted.push(c); shove = Math.max(shove, Math.hypot(x, y)); } else c.off = null;
  }
  asideIn = shove && shifted.length ? shifted[shifted.length - 1].parent : null;
}
