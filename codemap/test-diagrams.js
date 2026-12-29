'use strict';
/* Drawn flows: node test.js diagrams. What the check says about a flow that fits the code and about one that does not, and how the page lays it out. */
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), {map} = require('./codemap.js'), {readDiagrams, check, report, GUIDE, DIR} = require('./diagrams.js');
const SHOP = {
  'package.json': '{"name": "shop", "dependencies": {"express": "4", "pg": "8"}}', 'schema.sql': 'CREATE TABLE orders (\n  id INT PRIMARY KEY,\n  cart TEXT\n);\nCREATE TABLE mails (\n  id INT PRIMARY KEY\n);\n',
  'src/button.js': "export function press(cart) {\n  return fetch(window.home + cart.path, {method: 'POST'});\n}\n",
  'src/desk.js': "import { price } from './price.js';\nimport { keep } from './keep.js';\nexport function place(cart) {\n  const sum = price(cart);\n  return keep(cart, sum);\n}\n",
  'src/price.js': 'export function price(cart) {\n  return cart.length * 2;\n}\n',
  'src/keep.js': "import { save } from './store.js';\nexport function keep(cart, sum) {\n  return save(cart, sum);\n}\n",
  'src/store.js': "import pg from 'pg';\nconst db = own(pg);\nexport function save(cart, sum) {\n  return db.writeRawQuery(`\n    insert into orders (id, cart) values (1, $1)`, [cart]);\n}\n"};
const FLOW = {title: 'An order is placed', about: 'From button to row.', areas: ['Browser', 'Server', 'Storage'], parts: [
  {id: 'button', name: 'Button', say: 'Sends the cart', area: 'Browser', code: 'src/button.js#press'}, {id: 'desk', name: 'Desk', area: 'Server', code: 'src/desk.js'}, {id: 'price', name: 'Price', area: 'Server', code: 'price'},
  {id: 'store', name: 'Store', area: 'Server', code: ['src/store.js']}, {id: 'db', name: 'Database', area: 'Storage', kind: 'database', code: 'table orders'}, {id: 'mail', name: 'Mail', kind: 'email', area: 'Storage'}],
  steps: [{from: 'button', to: 'desk', say: 'Sends it'}, {from: 'desk', to: 'price', say: 'What does it cost?'}, {from: 'desk', to: 'store', say: 'Keep it'}, {from: 'store', to: 'db', say: 'One row'}, {from: 'desk', to: 'desk', say: 'Thinks'}, {from: 'desk', to: 'mail', say: 'Tells the buyer'}, {from: 'desk', to: 'button', say: 'The number'}]};
const read = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
module.exports = async tell => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-diagrams-'));
  try {
    const put = (f, text) => { fs.mkdirSync(path.dirname(path.join(top, f)), {recursive: true}); fs.writeFileSync(path.join(top, f), text); }; for (const f in SHOP) put(f, SHOP[f]);
    const {data} = await map(top, 'shop'); let wrong = []; const same = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) wrong.push(`${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
    /* A flow that fits. */
    same('without the folder', readDiagrams(top, data), []); put(path.join(DIR, 'order.json'), JSON.stringify(FLOW)); const [d] = readDiagrams(top, data); same('problems', d.problems, []);
    same('steps', d.steps.map(s => [s.how, s.line || '-', (s.via || []).length, s.of ?? '-'].join(' ')), ['unseen - 0 -', 'direct 4 0 -', 'through 5 1 -', 'direct 4 0 -', 'own - 0 -', 'unseen - 0 -', 'answer - 0 0']);
    if (!/NOT SEEN/.test(report(d, data)) || !/^ok/.test(report(d, data))) wrong.push('the report should say which step was not seen, and that nothing has to be repaired');
    tell('a drawn flow against the code', wrong);
    /* Flows that do not fit: each is told, none stops the others. */
    wrong = []; const says = (what, change, want) => { const c = JSON.parse(JSON.stringify(FLOW)); change(c); fs.rmSync(path.join(top, DIR), {recursive: true}); put(path.join(DIR, 'order.json'), JSON.stringify(c)); const [r] = readDiagrams(top, data); if (!r || !r.problems.some(p => want.test(p))) wrong.push(`${what}: ${JSON.stringify(r && r.problems)}, expected ${want}`); return r; };
    says('a function with a new name', c => c.parts[0].code = 'src/button.js#pres', /not in the code\. Did you mean src\/button\.js#press/); const gone = says('a file that is gone', c => c.parts[2].code = 'src/old.js', /src\/old\.js" is not in the code/); if (!/its code is gone/.test(report(gone, data))) wrong.push('a step to a part whose code is gone should say so');
    says('an unknown table', c => c.parts[4].code = 'table order', /no table "order".*orders/); says('a step to nowhere', c => c.steps[0].to = 'dsk', /dsk/); says('one piece of code in two parts', c => c.parts[2].code = 'src/desk.js#place', /desk/);
    put(path.join(DIR, 'broken.json'), '{"title": "No'); const both = readDiagrams(top, data); if (both.length !== 2 || !both.some(b => b.file.endsWith('broken.json') && b.problems.length && !b.parts.length)) wrong.push('a file that is not JSON should be told and leave the others alone');
    for (const odd of [null, [], 'x', {title: 5, parts: 3, steps: {}}, {parts: [null, {id: {}}], steps: [null, 7]}]) try { fs.writeFileSync(path.join(top, DIR, 'broken.json'), JSON.stringify(odd)); readDiagrams(top, data); } catch (e) { wrong.push('odd content stops it: ' + JSON.stringify(odd) + ' ' + e.message); }
    const sample = JSON.parse(GUIDE.slice(GUIDE.indexOf('{\n'), GUIDE.indexOf('\n}\n') + 2)); if (check({...sample, file: 'x', key: 'x'}, data).steps.length !== sample.steps.length) wrong.push('the example in the guide should be a flow');
    tell('drawn flows that do not fit the code', wrong);
    /* The layout on the page: parts apart from each other and inside, areas from left to right, and a way for each step that is not its own. */
    wrong = []; const code = read('mask.js'), piece = (a, b) => { const i = code.indexOf(a), j = code.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found in mask.js: ' + a); return code.slice(i, j); };
    const box = {ASPECT: 1.5, lerp: (a, b, t) => a + (b - a) * t}; vm.createContext(box); vm.runInContext('var mask;\n' + piece('function flowPlace', '/* ---- Drawing') + piece('function flowTracks', '/* Which steps are bright'), box);
    const many = {areas: ['A', 'B'], parts: Array.from({length: 16}, (_, i) => ({id: 'p' + i, area: i < 8 ? 'A' : 'B'})), steps: [...Array.from({length: 15}, (_, i) => ({from: 'p' + i, to: 'p' + (i + 1)})), {from: 'p12', to: 'p2'}, {from: 'p3', to: 'p3'}]};
    for (const [name, f] of [['the shop', d], ['one part', {areas: [], parts: [{id: 'a'}], steps: []}], ['many parts', many]]) for (const [w, h] of [[1500, 900], [400, 900]]) {
      const kids = f.parts.map((part, seq) => ({part, seq})), n = {x: 0, y: 0, w, h, kids}; box.mask = {d: f, parts: new Map(kids.map(c => [c.part.id, c]))}; box.flowPlace(n, w, h); for (const c of kids) { c.x = c.rx; c.y = c.ry; } const at = `${name}, ${w} by ${h}`;
      if (kids.some(c => !(c.x >= 0 && c.y >= 0 && c.x + c.w <= w + .01 && c.y + c.h <= h + .01))) wrong.push(at + ': a part sticks out'); if (kids.some(a => kids.some(b => a !== b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h))) wrong.push(at + ': two parts overlap');
      if (w > h && f.areas.length) { const mid = a => kids.filter(c => c.part.area === a).map(c => c.x); for (let i = 1; i < f.areas.length; i++) if (Math.max(...mid(f.areas[i - 1])) >= Math.min(...mid(f.areas[i]))) wrong.push(at + ': the areas are not from left to right'); }
      const ways = box.flowTracks(n); if (ways.length !== f.steps.filter(s => s.from !== s.to).length || ways.some(l => l.pts && l.pts.flat().some(v => !Number.isFinite(v)))) wrong.push(at + ': a step has no way');
      for (const l of ways) if (l.by === 'side') for (const c of kids) if (c !== l.a && c !== l.b) for (let i = 1; i < l.pts.length; i++) { const [p, q] = [l.pts[i - 1], l.pts[i]]; if (Math.min(p[0], q[0]) < c.x + c.w - .01 && Math.max(p[0], q[0]) > c.x + .01 && Math.min(p[1], q[1]) < c.y + c.h - .01 && Math.max(p[1], q[1]) > c.y + .01) wrong.push(at + `: step ${l.i + 1} runs through ${c.part.id}`); }
    }
    tell('where the parts and steps of a drawn flow stand', wrong);
  } finally { fs.rmSync(top, {recursive: true, force: true}); }
};
