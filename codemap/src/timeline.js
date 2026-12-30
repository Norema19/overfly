/* ---- Drawn timelines: when something happened. It is a level like any flow: its events are its parts and, one after the other, its steps, so going
   in, playing, pointing and the way back are those of mask.js. Here is what is different: events stand on one axis of time, in lanes, and a long
   time in which nothing happens is cut short and says so. The moments come from git, see timelines.js. Zoom into an event and there is the code that
   is left of it, with its own lines marked. ---- */
const isTime = d => !!d && (d.type === 'timeline' || d.form === 'timeline'), ofTime = p => !!p && p.when !== undefined, MIN1 = 6e4, HOUR1 = 36e5, DAY1 = 864e5;
const TIME = {release: ['Release', 'turn'], merge: ['Merge', 'back'], commit: ['Commit', 'hue']}, timeHue = p => P[(TIME[p.kind] || ['', 'hue'])[1]], timeSign = p => 'time ' + (TIME[p.kind] ? p.kind : 'moment');
Object.assign(DRAWN, {'time release': 'M2 2H8L14 8 8 14 2 8ZM4.8 5H5.2', 'time merge': 'M4 2V14M4 5C4 9 12 6 12 12M12 12V14', 'time commit': 'M8 1.5V5M8 5A3 3 0 1 0 8 11 3 3 0 1 0 8 5M8 11V14.5', 'time moment': 'M8 1.8A6.2 6.2 0 1 0 8 14.2 6.2 6.2 0 1 0 8 1.8M8 4.6V8.2L10.6 9.8'});

/* ---- Moments as people read them, in the time zone of the drawing or else in that of whoever looks at it. ---- */
const MONTHS1 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], clocks1 = new Map(), two1 = v => String(v).padStart(2, '0');
const zoneIn = d => d.zone || '', zoneName = d => d.zone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'your own time zone';
/* What a clock on the wall shows: [year, month from 0, day, hour, minute]. */
function wallOf(t, zone) { let f = clocks1.get(zone); if (!f) clocks1.set(zone, f = new Intl.DateTimeFormat('en-US', {calendar: 'gregory', numberingSystem: 'latn', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', ...(zone ? {timeZone: zone} : {})})); const v = {}; for (const p of f.formatToParts(t)) v[p.type] = +p.value; return [v.year, v.month - 1, v.day, v.hour, v.minute]; }
/* The moment at which that clock shows this, or null where it jumps over it. */
function fromWall(w, zone) { const want = Date.UTC(...w); let t = want; for (let i = 0; i < 3; i++) { const off = Date.UTC(...wallOf(t, zone)) - Math.floor(t / MIN1) * MIN1; t = want - off; } return Date.UTC(...wallOf(t, zone)) === want ? t : null; }
const dayText = ([y, m, d]) => d + ' ' + MONTHS1[m] + ' ' + y, clockText = w => two1(w[3]) + ':' + two1(w[4]);
/* On a card: the time of day only where all of it is within two days. */
const shortOf = d => d.parts.length > 1 && d.parts[d.parts.length - 1].when - d.parts[0].when < 2 * DAY1;
/* Two events of one day also show their time. */
const twinDay = (d, p) => { if (!d.twins) { const n = new Map(), z = zoneIn(d), key = q => dayText(wallOf(q.when, z)); for (const q of d.parts) n.set(key(q), (n.get(key(q)) || 0) + 1); d.twins = new Set(d.parts.filter(q => n.get(key(q)) > 1)); } return d.twins.has(p); };
function momentText(d, p, full) { const w = wallOf(p.when, zoneIn(d)); return full || twinDay(d, p) && !shortOf(d) ? dayText(w) + ', ' + clockText(w) : shortOf(d) ? clockText(w) : dayText(w); }
const longText = ms => { const n = (v, one) => '≈ ' + words(Math.round(v), one); return ms > 700 * DAY1 ? n(ms / 365.25 / DAY1, 'year') : ms > 60 * DAY1 ? n(ms / 30.44 / DAY1, 'month') : ms > 2 * DAY1 ? n(ms / DAY1, 'day') : ms > 2 * HOUR1 ? n(ms / HOUR1, 'hour') : n(ms / MIN1, 'minute'); };
const spanText = d => { const z = zoneIn(d), day = p => dayText(wallOf(p.when, z)), x = day(d.parts[0]), y = day(d.parts[d.parts.length - 1]); return x === y ? x : x + ' to ' + y; };

/* ---- The axis: how far along a moment stands, from 0 to 1. Everywhere the same distance is the same time, except in a break. ---- */
const CUT1 = .055;
function timeAxis(when) {
  const ts = [...new Set(when)].sort((a, b) => a - b), gaps = ts.slice(1).map((t, i) => ({i, ms: t - ts[i]})), sorted = gaps.map(g => g.ms).sort((a, b) => a - b), mid1 = sorted[sorted.length >> 1] || 0, span = ts[ts.length - 1] - ts[0], cut = new Set(gaps.filter(g => gaps.length > 2 && g.ms > 8 * mid1 && g.ms > span * .1).sort((a, b) => b.ms - a.ms).slice(0, 8).map(g => g.i));
  const live1 = gaps.filter(g => !cut.has(g.i)).reduce((s, g) => s + g.ms, 0), room1 = 1 - cut.size * CUT1, segs = [], breaks = []; let u = 0, from = ts[0], u0 = 0; for (const g of gaps) { if (cut.has(g.i)) { segs.push({t0: from, t1: ts[g.i], u0, u1: u}); breaks.push({t0: ts[g.i], t1: ts[g.i + 1], ms: g.ms, u0: u, u1: u + CUT1}); u += CUT1; from = ts[g.i + 1]; u0 = u; } else u += live1 ? g.ms / live1 * room1 : 0; }
  segs.push({t0: from, t1: ts[ts.length - 1], u0, u1: ts.length > 1 ? 1 : .5}); if (ts.length < 2) segs[0].u0 = .5; const at = t => { for (const s of segs) if (t >= s.t0 && t <= s.t1) return s.t1 > s.t0 ? lerp(s.u0, s.u1, (t - s.t0) / (s.t1 - s.t0)) : s.u0; for (const b of breaks) if (t > b.t0 && t < b.t1) return (b.u0 + b.u1) / 2; return t < ts[0] ? 0 : 1; };
  return {segs, breaks, at, rate: live1 ? room1 / live1 : 0};
}
/* Marks on the axis, on round moments of the clock on the wall: [moment, text, whether it begins something larger]. `per` is how many pixels a millisecond has. */
const STEPS1 = [...[1, 2, 5, 10, 15, 30].map(n => ['min', n, n * MIN1]), ...[1, 2, 3, 6, 12].map(n => ['hour', n, n * HOUR1]), ...[1, 2, 7, 14].map(n => ['day', n, n * DAY1]), ...[1, 2, 3, 6].map(n => ['month', n, n * 30.4 * DAY1]), ...[1, 2, 5, 10, 20, 50, 100].map(n => ['year', n, n * 365.25 * DAY1])];
function timeTicks(from, to, per, zone, least) {
  const [unit, n] = STEPS1.find(s => s[2] * per >= least) || STEPS1[STEPS1.length - 1], w = wallOf(from, zone), out = [];
  const next = {min: i => [w[0], w[1], w[2], w[3], Math.floor(w[4] / n) * n + i * n], hour: i => [w[0], w[1], w[2], Math.floor(w[3] / n) * n + i * n, 0], day: i => { const d0 = Math.floor(Date.UTC(w[0], w[1], w[2]) / DAY1) + 3; return [1970, 0, 1 + Math.floor(d0 / n) * n - 3 + i * n, 0, 0]; }, month: i => [w[0], Math.floor(w[1] / n) * n + i * n, 1, 0, 0], year: i => [Math.floor(w[0] / n) * n + i * n, 0, 1, 0, 0]}[unit];
  for (let i = 0; i < 400; i++) { const v = new Date(Date.UTC(...next(i))), x = [v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate(), v.getUTCHours(), v.getUTCMinutes()], t = fromWall(x, zone); if (t === null || t < from) { if (+v > to + 2 * DAY1) break; continue; } if (t > to) break; const first = !out.length, day = x[2] + ' ' + MONTHS1[x[1]];
    out.push(unit === 'year' ? [t, String(x[0]), false] : unit === 'month' ? [t, x[1] === 0 ? String(x[0]) : MONTHS1[x[1]] + (first ? ' ' + x[0] : ''), x[1] === 0] : unit === 'day' ? [t, day + (first ? ' ' + x[0] : ''), x[1] === 0 && x[2] <= n] : [t, x[3] || x[4] ? clockText(x) : day + (first ? ' ' + x[0] : ''), !x[3] && !x[4]]); } return out;
}

/* ---- Where the events stand. Along the axis a card is near its moment, and across it takes the first free row of its lane. When the window is upright
   the axis runs down and the lanes stand next to each other. ---- */
function timePlace(n, fw, fh, page) {
  const d = n.inflow, of = new Map(n.kids.filter(c => c.part).map(c => [c.part.id, c])), axis = timeAxis(d.parts.map(p => p.when)), upright = !page && fh > fw * 1.1, names = [...new Set([...d.areas, ''])].filter(a => d.parts.some(p => (p.area || '') === a)), head1 = names.length > 1 || names[0] ? n.w * (upright ? .07 : .034) : 0, band = page ? 46 : upright ? fw * .15 : Math.min(n.w * .05, fh * .12), m0 = upright ? head1 : 0, A = (upright ? fh : fw) - m0, B = (upright ? fw : fh) - band, form = page ? page.w / page.h : 1.8;
  const lay = w => {
    const h = w / form, a = upright ? h : w, b = upright ? w : h, gap = a * .06, pad = a * .54, rows = new Map(), at = p => m0 + pad + axis.at(p.when) * (A - 2 * pad); let c = band; const lanes = names.map(name => { const end = [], own = d.parts.filter(p => (p.area || '') === name); for (const p of own) { const x = at(p), lo = Math.max(m0, x - a * .93), hi = Math.min(m0 + A - a, x - a * .07); let r = 0, s; for (;; r++) { const free = end[r] === undefined ? -1e9 : end[r] + gap; s = Math.max(free, clamp(x - a / 2, lo, hi)); if (s <= hi + 1e-9) break; if (free <= hi) { s = free; break; } } end[r] = s + a; rows.set(p.id, [r, s]); }
      const top = c + (upright ? 0 : head1) + b * (upright ? .07 : .15), deep = b * (upright ? .1 : .2); c = top + deep + end.length * b * 1.09 + b * .06; return {name, line: top, first: top + deep, from: top - b * (upright ? .07 : .15) - (upright ? 0 : head1), to: c}; }); return {w, h, a, b, rows, lanes, at, pad, high: c};
  };
  let L = null; if (page) L = lay(page.w); else for (let w = fw * (upright ? .4 : .24); w > fw * .035; w *= .94) { L = lay(w); if (L.high <= band + B) break; }
  const over = Math.max(0, band + B - L.high), more = page ? 0 : upright ? 0 : over * .35 / Math.max(1, names.length), push = i => more * i; n.zones = []; L.lanes.forEach((l, i) => { for (const f of ['line', 'first', 'from', 'to']) l[f] += push(i); if (l.name) n.zones.push(upright ? {name: l.name, count: '', x: l.from, y: 0, w: l.to - l.from - L.b * .05, h: fh, note: ''} : {name: l.name, count: '', x: 0, y: l.from, w: fw, h: l.to - l.from, note: ''}); });
  for (const p of d.parts) { const q = of.get(p.id), l = L.lanes[names.indexOf(p.area || '')], [r, s] = L.rows.get(p.id), c = l.first + r * L.b * 1.09; if (q) Object.assign(q, {w: L.w, h: L.h, slot: L.w * 1.1, rx: upright ? c : s, ry: upright ? s : c}); }
  n.tm = {axis, upright, m0, A, pad: L.pad, band, lanes: L.lanes, at: L.at, end: L.lanes[L.lanes.length - 1].to, fx: page ? 0 : n.w * .018}; return [Math.max(2, Math.round(A / L.a)), Math.max(2, names.length * 2)];
}
/* A place on the axis and across it, as pixels. */
const timeXY = (n, m, c) => n.tm.upright ? [sx(n.x + n.tm.fx + c), sy(n.y + n.head + m)] : [sx(n.x + n.tm.fx + m), sy(n.y + n.head + c)], timeU = (n, u) => n.tm.m0 + n.tm.pad + u * (n.tm.A - 2 * n.tm.pad);
const timeLane = (n, p) => n.tm.lanes.find(l => l.name === (p.area || '')) || n.tm.lanes[0], timeRise = n => n !== root ? ease(.45, 1, opened(n)) : mask.born ? ease(RISE, RISE + 450, performance.now() - mask.born) : 1;
const timeSeg = (n, m0, c0, m1, c1) => { g.beginPath(); g.moveTo(...timeXY(n, m0, c0)); g.lineTo(...timeXY(n, m1, c1)); g.stroke(); };
/* Marks for the part that is in sight. The nearer you are, the finer they get. */
function ticksOf(n) {
  const T = n.tm, d = n.inflow, len = (T.A - 2 * T.pad) * k, per = T.axis.rate * len, out = []; if (!per) return d.parts.length ? [[d.parts[0].when, momentText(d, d.parts[0], true), true]] : out; const size = T.upright ? H : W, zero = timeXY(n, T.m0 + T.pad, 0)[T.upright ? 1 : 0];
  for (const s of T.axis.segs) { const at = x => s.t1 > s.t0 ? s.t0 + ((x - zero) / len - s.u0) / (s.u1 - s.u0) * (s.t1 - s.t0) : s.t0, a = Math.max(s.t0, at(-60)), b = Math.min(s.t1, at(size + 60)); if (b > a) out.push(...timeTicks(Math.floor(a), b, per, zoneIn(d), T.upright ? 46 : 78)); } return out;
}
/* Under the cards: the lanes, the axis with its marks, what is cut short, and a stem from each moment to its card. */
function drawTime(n, a) {
  n.lvl.lines = []; if (!mask.seen.includes(n)) mask.seen.push(n); const up1 = n === root ? timeRise(n) : 1; if (up1 < 1) changing = true; a *= up1; if (a <= 0) return; const d = n.inflow, T = n.tm, ax = T.band * .86; g.lineWidth = 1;
  const marks = T.ticks = ticksOf(n); g.strokeStyle = P.line; g.setLineDash([1, 5]); for (const [t, , big] of marks) { g.globalAlpha = a * (big ? 1 : .7); const m = timeU(n, T.axis.at(t)); timeSeg(n, m, ax, m, T.end); } g.setLineDash([]);
  for (const b of T.axis.breaks) { const [x0, y0] = timeXY(n, timeU(n, b.u0 + CUT1 * .22), ax), [x1, y1] = timeXY(n, timeU(n, b.u1 - CUT1 * .22), T.end), w = x1 - x0, h = y1 - y0; g.save(); g.globalAlpha = a * .09; g.fillStyle = P.soft; g.fillRect(x0, y0, w, h); g.restore(); }
  g.strokeStyle = P.dim; g.globalAlpha = a; for (const l of T.lanes) { let from = T.m0; g.strokeStyle = P.dim; for (const b of [...T.axis.breaks, null]) { const to = b ? timeU(n, b.u0 + CUT1 * .22) : T.m0 + T.A; timeSeg(n, from, l.line, to, l.line); if (b) from = timeU(n, b.u1 - CUT1 * .22); } } g.setLineDash([]);
  { let from = T.m0; g.strokeStyle = P.soft; for (const b of [...T.axis.breaks, null]) { const to = b ? timeU(n, b.u0 + CUT1 * .22) : T.m0 + T.A; timeSeg(n, from, ax, to, ax); if (b) { const e = timeU(n, b.u1 - CUT1 * .22), z = T.band * .1; g.beginPath(); [0, .2, .4, .6, .8, 1].forEach((f, i) => g[i ? 'lineTo' : 'moveTo'](...timeXY(n, lerp(to, e, f), ax + (i === 0 || i === 5 ? 0 : i % 2 ? -z : z)))); g.stroke(); from = e; } } }
  for (const p of d.parts) { const c = n.lvl.parts.get(p.id); if (!c) continue; const l = timeLane(n, p), m = T.at(p), on = n.lvl.now === p.id || c === hot || lit() === c; g.globalAlpha = a * (on ? 1 : .6); g.strokeStyle = timeHue(p); g.lineWidth = on ? 2 : 1; timeSeg(n, m, l.line, m, T.upright ? c.x - n.x - T.fx : c.y - n.y - n.head); }
}
/* Above the cards: the words on the axis, the moments, and the dot. When you are further in, the axis stays at the edge of the window. */
function timeTop(n) {
  const d = n.inflow, T = n.tm, a = timeRise(n), m = room(), open1 = n.kids.some(c => opened(c) > .5), mine = mask.lv === n, near = mask.near && mask.near.L === n ? mask.near.i : -1, now1 = near >= 0 ? near : mine ? mask.step : -1, said = []; n.lvl.now = now1 >= 0 ? d.steps[now1].from : null; n.lvl.said = {key: '', tags: [], list: said}; if (a <= 0) return;
  const over = n.kids.filter(c => c.grow > 0 || opened(c) > .5).map(c => opened(c) > .5 ? {x: sx(c.x), y: sy(c.y), w: c.w * k, h: c.h * k} : spot(c)), clear = r => !over.some(o => o.x < r.x + r.w && o.x + o.w > r.x && o.y < r.y + r.h && o.y + o.h > r.y), ground = n === root ? P.bg : P.field; let strip = -1e9;
  if (!open1 || n === root && !shot) { const px = clamp((T.upright ? 11 : T.band * k * .27), 8, 12.5), axis = timeXY(n, T.m0, T.band * .86), end = timeXY(n, T.m0, T.end), i = T.upright ? 0 : 1, edge = (T.upright ? m.l : m.t) + (T.upright ? 52 : 24), held1 = !shot && n === root && axis[i] < edge && end[i] > edge + 30, at = held1 ? edge : axis[i], under1 = over.some(o => o.x <= 0 && o.x + o.w >= W - m.r && o.y < m.t && o.y + o.h > edge); if (held1) strip = edge + 8; if (open1 && !held1 || held1 && under1) {} else {
    if (held1 && !T.upright) { g.globalAlpha = a * .94; g.fillStyle = ground; g.fillRect(0, m.t - 8, W - m.r, edge - m.t + 8); g.globalAlpha = a; g.fillStyle = P.line; g.fillRect(0, at, W - m.r, 1); } let last = -1e9; const labels = [...T.axis.breaks.map(b => [timeU(n, (b.u0 + b.u1) / 2), longText(b.ms), P.dim]), ...(T.ticks || []).map(([t, s, big]) => [timeU(n, T.axis.at(t)), s, big ? P.ink : P.soft])], put1 = [];
    for (const [v, s, hue] of labels) { const [x, y] = timeXY(n, v, 0), w = textW(s, CODE) * px, r = T.upright ? {x: at - w - 6, y: y - px * .7, w: w + 2, h: px * 1.4} : {x: x - w / 2, y: at - px * 1.75, w, h: px * 1.4}; if (r.x + r.w < 0 || r.x > W || r.y > H || r.y + r.h < 0 || put1.some(o => o.x < r.x + r.w + 8 && o.x + o.w + 8 > r.x && o.y < r.y + r.h && o.y + o.h > r.y) || !clear(r)) continue; put1.push(r); g.globalAlpha = a; g.fillStyle = ground; g.fillRect(r.x - 2, r.y, r.w + 4, r.h); g.fillStyle = hue; put(s, r.x, r.y + r.h / 2, px, CODE); }
    if (!held1) { const s = spanText(d) + ', times of ' + zoneName(d), [x, y] = T.upright ? [sx(n.x + T.fx), sy(n.y + n.head) - px * .9] : [sx(n.x + T.fx), at - px * 3.1]; if (!T.upright && T.band * .86 * k > px * 3.6 || shot) { g.globalAlpha = a; g.fillStyle = P.dim; put(s, x, y, px, CODE, W); } } } }
  /* Each moment. One that plays or that you point at is larger, and its card has a frame. */
  const spotOf1 = p => timeXY(n, T.at(p), timeLane(n, p).line), wide1 = Math.min(6, Math.max(2.4, n.kids[0].w * k * .03));
  d.parts.forEach((p, i) => { const [x, y] = spotOf1(p), c = n.lvl.parts.get(p.id), on = i === now1 || c && (c === hot || lit() === c), r = wide1 * (on ? 1.45 : 1); said.push({l: {i, s: d.steps[i]}, q: {x: x - r - 2, y: y - r - 2, w: r * 2 + 4, h: r * 2 + 4}, x, y, rows: [], no: 0}); if (x < -20 || x > W + 20 || y < -20 || y > H + 20 || (T.upright ? x : y) < strip || !clear({x: x - r, y: y - r, w: 2 * r, h: 2 * r})) return; g.globalAlpha = a; g.fillStyle = ground; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill(); g.fillStyle = timeHue(p); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (i === now1 && c && opened(c) < .5 && !(c.grow > 0)) { const q = spot(c); g.globalAlpha = a; g.strokeStyle = P.ink; g.lineWidth = 1.6; g.strokeRect(q.x - 3, q.y - 3, q.w + 6, q.h + 6); } });
  /* The dot goes along the lanes from one moment to the next. */
  const ways1 = d.parts.map((p, i) => { const [x1, y1] = spotOf1(p), [x0, y0] = i ? spotOf1(d.parts[i - 1]) : timeXY(n, T.m0, timeLane(n, p).line), f = v => [lerp(x0, x1, v), lerp(y0, y1, v)]; return {i, s: d.steps[i], way: [[x0, y0, ...f(1 / 3), ...f(2 / 3), x1, y1]]}; }); flowPlays(n, ways1, a);
}
/* An event as a card: when, what, and what it meant. */
function timeTile(n, q, a) {
  const p = n.part, d = levelOver(n).inflow, hue = timeHue(p), s = clamp(Math.min(q.w / 172, q.h / 88), .3, 1.5), px = 13 * s, x = q.x + 13 * s, w = q.x + q.w - 8 * s - x, end = q.y + q.h - 6 * s; g.globalAlpha = a; g.fillStyle = hue; g.fillRect(q.x, q.y, Math.max(1.5, 4 * s), q.h); if (px < 7.4) return smallName(p.name, q, () => q.w > 16 && mark3(timeSign(p), q.x + q.w / 2, q.y + q.h / 2, Math.min(14, q.h * .6), hue));
  let y = q.y + 15 * s; const tp = 10.5 * s, t = momentText(d, p), tag = p.git && p.git.tag && !p.name.includes(p.git.tag) ? p.git.tag : ''; mark3(timeSign(p), x + 5 * s, y, 11 * s, hue, Math.max(.8, 1.2 * s)); g.fillStyle = hue; put(t, x + 15 * s, y + .5, tp, CODEB, w - 26 * s); if (n.kids.length) expand(q.x + q.w - 12 * s, y, 3.6 * s, n === hot ? P.hue : P.dim); if (tag) { g.fillStyle = P.dim; const room1 = w - 34 * s - textW(t, CODEB) * tp; if (textW(tag, CODE) * tp < room1) put(tag, x + 21 * s + textW(t, CODEB) * tp, y + .5, tp, CODE); }
  y += 18 * s; g.fillStyle = P.ink; for (const r of onLines(p.name, BOLD, px, w, Math.max(1, Math.min(3, Math.floor((end - y + px * .6) / (px * 1.22)))))) { put(r, x, y, px, BOLD, w); y += px * 1.22; } y += 2 * s; const sp = 11.5 * s, most = Math.max(0, Math.floor((end - y + sp * .6) / (sp * 1.26))); if (sp < 7) return; g.fillStyle = P.soft; for (const r of p.say && most ? onLines(p.say, TEXT, sp, w, most) : []) { put(r, x, y, sp, TEXT, w); y += sp * 1.26; }
}

/* ---- The code of an event: its own lines are marked, at every distance. ---- */
const own1 = new WeakMap(), timeLines = p => { let m = own1.get(p); if (!m) { own1.set(p, m = new Map()); for (const id in p.own || {}) { const f = id.split('#')[0]; if (!m.has(f)) m.set(f, new Set()); for (const [a, b] of p.own[id]) for (let i = a; i <= b; i++) m.get(f).add(i); } } return m; };
function timeCode(n, L, rows, bx, y0, i0, lh, e, cw, a, near) {
  const h = partHolding(n), all = h && ofTime(h.part) && timeLines(h.part).get(n.path); if (!all) return; const hue = timeHue(h.part), wide1 = (n.colw - GUT) * e; let first = false; for (let i = n.range.startLine; i <= n.range.endLine; i++) if (all.has(i)) { first = i; break; }
  rows.forEach(([no, , of], j) => { if (of !== n || !all.has(no)) return; const y = y0 + (i0 + j) * lh; g.globalAlpha = a * .13; g.fillStyle = hue; g.fillRect(bx - GUT * e * .9, y, wide1 + GUT * e * .8, Math.max(1, lh)); g.globalAlpha = a; g.fillRect(bx - GUT * e * .9, y, Math.max(1.5, e * .22), Math.max(1, lh)); if (no !== first || near < 1 || lh < 9) return;
    const px = Math.min(e * .95, 13), src = (lineSet(n.path)[no - 1] || '').length - n.ind, x = bx + (src + 2.5) * cw, many1 = [...all].filter(i => i >= n.range.startLine && i <= n.range.endLine && /[\p{L}\p{N}]/u.test(lineSet(n.path)[i - 1] || '')).length, s = words(many1, 'line') + ' here ' + (many1 > 1 ? 'come' : 'comes') + ' from ' + momentText(L.inflow, h.part) + ': ' + h.part.name, room1 = Math.min(bx + wide1, W - room().r) - 6 - x; if (room1 > 90) { g.fillStyle = hue; put(clip(s, TEXT, px, room1), x, y + lh / 2 + .5, px, TEXT); } });
}

/* ---- What is said about it ---- */
const timeKind = p => TIME[p.kind] ? TIME[p.kind][0] : 'Event', gitSays = p => (p.git.tag ? 'tag ' + p.git.tag + ', ' : '') + 'commit ' + p.git.commit.slice(0, 7);
function timeSays(d, p) {
  const out = [['When', momentText(d, p, true) + ', ' + zoneName(d)]], G1 = p.git; if (!G1) return out; if (G1.tag) out.push(['Tag', G1.tag]); out.push(['Commit', G1.commit.slice(0, 10) + ': ' + G1.subject]); if (G1.wrote) out.push(['Written', dayText(wallOf(Date.parse(G1.wrote), zoneIn(d))) + ', before it came into this history']);
  if (G1.many > 1) out.push(['Holds', words(G1.many, 'commit') + (G1.since ? ' since ' + G1.since : '')]); if (G1.files) out.push(['Changed', words(G1.files, 'file') + ', +' + G1.add.toLocaleString('en') + ' −' + G1.del.toLocaleString('en') + ' lines']); out.push(['Today', timeLeft(p)]); return out;
}
/* What is left of it in the code on the map. */
function timeLeft(p) { return p.aside ? 'This tag is on another line of the history, so none of this code is said to come from it' : !p.ids.length ? 'Nothing of it is in the code as it is now' : p.given ? words(p.mine, 'line') + ' of the code named here ' + (p.mine === 1 ? 'comes' : 'come') + ' from it, and ' + p.left.toLocaleString('en') + ' in the whole code' + (p.some ? ', counted in the ' + p.some + ' files it changed most' : '') : words(p.left, 'line') + ' of the code ' + (p.left === 1 ? 'comes' : 'come') + ' from it' + (p.some ? ', in the ' + p.some + ' files it changed most' : ''); }
function timeNode(d, p, here, id, own) { return {id, kind: own.length ? 'folder' : 'block', nativeKind: 'event', name: p.name, parent: here, path: '', language: null, loc: own.reduce((s, n) => s + (n.loc || 0), 0), size: momentText(d, p), part: p, says: timeSays(d, p), summary: p.say ? {text: p.say} : null}; }
/* The events in the sidebar, with what proves each of them and the way into its code. */
function timeList(L, d) {
  return el('ol', {className: 'way'}, ...d.steps.map((s, i) => {
    const p = d.parts[i], n = L.lvl.parts.get(p.id), li = el('li', {}, el('button', {className: 'stop', title: 'Show this event', onclick: () => maskStep(i)}, el('i', {textContent: i + 1}), el('b', {textContent: p.name}), el('span', {textContent: momentText(d, p, true) + (p.area ? ', ' + p.area : '')}))); li.dataset.step = i;
    const by = el('div', {className: 'by'}, el('em', {textContent: gitSays(p)}), el('span', {textContent: '“' + p.git.subject + '”'})), way = n ? n.kids : []; for (const c of way) by.append(el('button', {textContent: bare(realId(c)), title: 'Go into the code of ' + title(c), onclick: () => { mask.on = false; mask.step = i; maskMark(); go(c, ((p.own[realId(c)] || [])[0] || [])[0]); }}));
    by.append(el('span', {textContent: timeLeft(p) + (p.more ? ', and in ' + words(p.more, 'more piece') + ' than shown' : '') + '.'})); if (s.changed) by.append(el('span', {textContent: 'Look again: ' + s.changed + '.'})); li.append(by); return li;
  }));
}
const timeFine = d => `Every event you see is a commit or a tag, and its moment is the one git has: that of the clock of the computer that made it. The words are those of whoever drew the timeline, so what the commit says stands next to them. The code is what is left of each event: the lines it wrote last. This timeline is written in ${d.file}.`;
/* For a picture: cards of one size, on an axis as long as they need. */
function timeFrame(d) {
  let best = null; for (const w of [820, 980, 1160, 1360, 1580]) { const L = {id: '', x: 0, y: 0, w, h: 100, head: 0, kind: 'project', inflow: d, sys: [], pairs: [], zones: [], lvl: {parts: new Map(), at: []}}; L.all = L.kids = d.parts.map((p, seq) => ({id: p.id, seq, part: p, parent: L, kids: [], sys: [], kind: 'file', nativeKind: '', name: p.name})); for (const n of L.kids) L.lvl.parts.set(n.part.id, n); timePlace(L, w, 100, {w: PICW, h: 112}); L.h = L.tm.end; for (const n of L.kids) { n.x = n.rx; n.y = n.ry; } const v = L.h + w * .55; if (!best || v < best.v) best = {L, v}; } return best.L;
}
/* The room that the axis and what is written above it take there. */
const timeEdge = L => ({x: sx(0), y: sy(L.tm.band * .86) - 48, w: L.w * k, h: (L.tm.end - L.tm.band * .86) * k + 48});
