'use strict';
/* Zooming into a wire: node test.js cable. What a wire is made of, and that zooming keeps what is under the pointer where it is. */
const fs = require('fs'), path = require('path'), vm = require('vm'), read = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
module.exports = tell => {
  const code = read('cable.js'), part = (id, kind, parent, extra) => ({id, seq: seq++, name: id, kind, parent, kids: [], path: 'a.py', range: {startLine: 1, endLine: 9}, ...extra}); let seq = 0;
  const box = {onTone: [], addEventListener() {}, W: 1000, H: 700, k: 1, P: {hue: 'h', soft: 's', back: 'b'}, clamp: (v, a, b) => Math.max(a, Math.min(b, v)), lerp: (a, b, t) => a + (b - a) * t, ease: (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); },
    room: () => ({l: 10, r: 10, t: 50, b: 40}), group: n => n.kind, title: n => n.name, isSys: n => n.kind === 'system', fileOf: n => { while (n && n.kind !== 'file') n = n.parent; return n; }, allRead: f => f, tableOf: new Map(), doing: t => t.op, about2: t => t.detail, words: (n, w) => n + ' ' + w, calm: {matches: true}, dirty() {}, settled() {}};
  vm.createContext(box); vm.runInContext(code + '\nthis.setCable = c => { cable = c; }; this.placesIn = placesIn;', box);
  const f1 = part('one.py', 'file', null), use = Array.from({length: 4}, (_, i) => part('user' + i, 'function', f1)), files = Array.from({length: 5}, (_, i) => part('lib' + i + '.py', 'file', null)), fns = files.flatMap((f, i) => Array.from({length: 4}, (_, j) => part('fn' + i + j, 'function', f)));
  const call = (a, b, line, kind = 'calls', dir = 0) => ({e: {a, b}, kind, line, sure: true, dir, name: b.name, site: {startCol: 4}, sends: [], back: ''}), wire = list => { const ws = [{from: f1, to: files[0], flow: {list, total: list.length}}]; ws.left = () => false; return ws; };
  const shape = n => n.kids.length ? n.kind + '(' + n.kids.map(shape).join(' ') + ')' : n.kind + ':' + n.name;
  let bad = []; const is = (what, got, want) => { if (got !== want) bad.push(what + ': ' + got + ', not ' + want); };
  is('one call opens as that place', shape(box.cableTree(wire([call(use[0], fns[0], 3)]))), 'all(place:fn00)');
  is('the same thing used twice is one wire of two', shape(box.cableTree(wire([call(use[0], fns[0], 3), call(use[1], fns[0], 5), call(use[0], fns[1], 4)]))), 'all(lane(place:fn00 place:fn00) place:fn01)');
  is('an import counts only when there is nothing else', shape(box.cableTree(wire([call(use[0], fns[0], 1, 'imports'), call(use[0], fns[0], 3)]))), 'all(place:fn00)');
  is('only an import', shape(box.cableTree(wire([call(use[0], fns[0], 1, 'imports')]))), 'all(place:fn00)');
  const many = box.cableTree(wire(fns.flatMap((f, i) => [call(use[i % 4], f, i + 1), call(use[(i + 1) % 4], f, i + 40)]))); is('many are grouped by file', many.kids.length + ' ' + many.kids[0].kind + ' of ' + many.kids[0].kids.length, '5 group of 4'); is('no place is lost', box.placesIn(many).length, 40); tell('what a wire is made of', bad);

  bad = []; const c = {tree: many, places: box.placesIn(many), at: [500, 300], s: 1, top: 0, t: 1, to: 1, back: 0, past: 0}; let q = box.cableBox(c); if (q.x < 10 || q.y < 50 || q.x + q.w > 990.01 || q.y + q.h > 660.01) bad.push('the card leaves the free part of the screen: ' + JSON.stringify(q));
  const under = y => { const q = box.cableBox(c), rows = box.cableRows(c, q); return rows.find(r => y >= r.y && y < r.y + r.h); }, holds = (n, m) => n === m || n.kids.some(k => holds(k, m));
  for (const y of [250, 300, 390]) { c.s = 1; c.top = 0; c.at = [500, 300]; let was = null; for (let i = 0; i < 90; i++) { box.cableZoom(c, 1.12, y); const r = under(y); if (!r) { bad.push('nothing under the pointer at ' + y + ', zoom ' + c.s.toFixed(1)); break; } if (was && !holds(was, r.n) && !holds(r.n, was)) { bad.push(`at ${y} the zoom slid from ${was.name} to ${r.n.name}`); break; } was = r.n; } const r = under(y); if (!r || r.n.kids.length || r.h < c.full - 2) bad.push('the zoom at ' + y + ' does not end in one place that fills the card'); const s = c.s; box.cableZoom(c, 1.5, y); if (c.s > s * 1.001) bad.push('it zooms on past a place that fills the card'); }
  const rows = box.cableRows(c, box.cableBox(c)).filter(r => !r.head).map(r => [r.y, r.h]); rows.forEach(([y], i) => { if (i && y < rows[i - 1][0] + rows[i - 1][1] - .01) bad.push('two pieces overlap'); }); tell('zooming in a wire holds on to what you point at', bad);

  bad = []; box.setCable(c); c.s = 1.4; for (let i = 0; i < 60 && c.to; i++) box.cableStep(-.05, 500, 300, 26); if (c.to) bad.push('zooming out does not close the wire'); c.to = 1; c.s = 1; c.back = 0; box.cableStep(-.02, 500, 300, 26); if (!c.to) bad.push('a hand that trembles closes the wire'); tell('zooming out of a wire', bad);
};
