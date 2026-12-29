'use strict';
/* Drawn sequences: node test.js sequences. The same small function in each language, what the code says about the order of two calls, and what is refused. */
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), {map} = require('./codemap.js'), D = require('./diagrams.js'), Q = require('./sequences.js'), M = require('./mcp.js');
/* An order that is not right ends early. Then it is charged or billed, everything is packed, and it is wrapped before it is sent: wrap stands behind
   send on its line, and runs first. */
const SAME = {
  'shop.ts': 'function check(o) { return o; }\nfunction charge(o) { return 1; }\nfunction bill(o) { return 2; }\nfunction pack(o) { return 3; }\nfunction wrap(o) { return 4; }\nfunction send(o) { return 5; }\nfunction place(o) {\n if (!check(o)) return 0;\n if (o.paid) { charge(o); } else { bill(o); }\n for (const x of o.items) { pack(x); }\n return send(wrap(o));\n}\n',
  'shop.js': 'const check = o => o;\nfunction charge(o) { return 1; }\nfunction bill(o) { return 2; }\nfunction pack(o) { return 3; }\nfunction wrap(o) { return 4; }\nfunction send(o) { return 5; }\nfunction place(o) {\n if (!check(o)) return 0;\n if (o.paid) charge(o); else bill(o);\n o.items.forEach(x => pack(x));\n return send(wrap(o));\n}\n',
  'shop.py': 'def check(o):\n    return o\ndef charge(o):\n    return 1\ndef bill(o):\n    return 2\ndef pack(o):\n    return 3\ndef wrap(o):\n    return 4\ndef send(o):\n    return 5\ndef place(o):\n    if not check(o):\n        return 0\n    if o.paid:\n        charge(o)\n    else:\n        bill(o)\n    for x in o.items:\n        pack(x)\n    return send(wrap(o))\n',
  'shop.go': 'package shop\n\nfunc check(o int) bool { return o > 0 }\nfunc charge(o int) int { return 1 }\nfunc bill(o int) int { return 2 }\nfunc pack(o int) int { return 3 }\nfunc wrap(o int) int { return 4 }\nfunc send(o int) int { return 5 }\nfunc place(o int, paid bool, items []int) int {\n\tif !check(o) {\n\t\treturn 0\n\t}\n\tif paid {\n\t\tcharge(o)\n\t} else {\n\t\tbill(o)\n\t}\n\tfor _, x := range items {\n\t\tpack(x)\n\t}\n\treturn send(wrap(o))\n}\n',
  'shop.rs': 'fn check(o: i32) -> bool { o > 0 }\nfn charge(o: i32) -> i32 { 1 }\nfn bill(o: i32) -> i32 { 2 }\nfn pack(o: i32) -> i32 { 3 }\nfn wrap(o: i32) -> i32 { 4 }\nfn send(o: i32) -> i32 { 5 }\nfn place(o: i32, paid: bool, items: Vec<i32>) -> i32 {\n    if !check(o) { return 0; }\n    if paid { charge(o); } else { bill(o); }\n    for x in items { pack(x); }\n    send(wrap(o))\n}\n',
  'Shop.java': 'class Shop {\n boolean check(int o) { return o > 0; }\n int charge(int o) { return 1; }\n int bill(int o) { return 2; }\n int pack(int o) { return 3; }\n int wrap(int o) { return 4; }\n int send(int o) { return 5; }\n int place(int o, boolean paid, int[] items) {\n  if (!check(o)) return 0;\n  if (paid) { charge(o); } else { bill(o); }\n  for (int x : items) { pack(x); }\n  return send(wrap(o));\n }\n}\n',
  'shop.kt': 'class Shop {\n fun check(o: Int): Boolean { return o > 0 }\n fun charge(o: Int): Int { return 1 }\n fun bill(o: Int): Int { return 2 }\n fun pack(o: Int): Int { return 3 }\n fun wrap(o: Int): Int { return 4 }\n fun send(o: Int): Int { return 5 }\n fun place(o: Int, paid: Boolean, items: List<Int>): Int {\n  if (!check(o)) return 0\n  if (paid) { charge(o) } else { bill(o) }\n  for (x in items) { pack(x) }\n  return send(wrap(o))\n }\n}\n',
  'Shop.cs': 'class Shop {\n bool check(int o) { return o > 0; }\n int charge(int o) { return 1; }\n int bill(int o) { return 2; }\n int pack(int o) { return 3; }\n int wrap(int o) { return 4; }\n int send(int o) { return 5; }\n int place(int o, bool paid, int[] items) {\n  if (!check(o)) return 0;\n  if (paid) { charge(o); } else { bill(o); }\n  foreach (var x in items) { pack(x); }\n  return send(wrap(o));\n }\n}\n',
  'shop.swift': 'class Shop {\n func check(_ o: Int) -> Bool { return o > 0 }\n func charge(_ o: Int) -> Int { return 1 }\n func bill(_ o: Int) -> Int { return 2 }\n func pack(_ o: Int) -> Int { return 3 }\n func wrap(_ o: Int) -> Int { return 4 }\n func send(_ o: Int) -> Int { return 5 }\n func place(_ o: Int, paid: Bool, items: [Int]) -> Int {\n  guard check(o) else { return 0 }\n  if paid { charge(o) } else { bill(o) }\n  for x in items { pack(x) }\n  return send(wrap(o))\n }\n}\n',
  'shop.rb': 'class Shop\n  def check(o)\n    o\n  end\n  def charge(o)\n    1\n  end\n  def bill(o)\n    2\n  end\n  def pack(o)\n    3\n  end\n  def wrap(o)\n    4\n  end\n  def send_off(o)\n    5\n  end\n  def place(o)\n    return 0 unless check(o)\n    if o.paid\n      charge(o)\n    else\n      bill(o)\n    end\n    o.items.each { |x| pack(x) }\n    send_off(wrap(o))\n  end\nend\n',
  'Shop.php': '<?php\nclass Shop {\n function check($o) { return $o; }\n function charge($o) { return 1; }\n function bill($o) { return 2; }\n function pack($o) { return 3; }\n function wrap($o) { return 4; }\n function send($o) { return 5; }\n function place($o) {\n  if (!$this->check($o)) { return 0; }\n  if ($o->paid) { $this->charge($o); } else { $this->bill($o); }\n  foreach ($o->items as $x) { $this->pack($x); }\n  return $this->send($this->wrap($o));\n }\n}\n',
  'shop.c': 'int check(int o) { return o > 0; }\nint charge(int o) { return 1; }\nint bill(int o) { return 2; }\nint pack(int o) { return 3; }\nint wrap(int o) { return 4; }\nint send(int o) { return 5; }\nint place(int o, int paid, int n) {\n if (!check(o)) return 0;\n if (paid) { charge(o); } else { bill(o); }\n for (int i = 0; i < n; i++) { pack(i); }\n return send(wrap(o));\n}\n',
  'shop.cpp': 'class Shop {\n bool check(int o) { return o > 0; }\n int charge(int o) { return 1; }\n int bill(int o) { return 2; }\n int pack(int o) { return 3; }\n int wrap(int o) { return 4; }\n int send(int o) { return 5; }\n int place(int o, bool paid, int n) {\n  if (!check(o)) return 0;\n  if (paid) { charge(o); } else { bill(o); }\n  for (int i = 0; i < n; i++) { pack(i); }\n  return send(wrap(o));\n }\n};\n',
  'Shop.cls': 'public class Shop {\n Boolean check(Integer o) { return o > 0; }\n Integer charge(Integer o) { return 1; }\n Integer bill(Integer o) { return 2; }\n Integer pack(Integer o) { return 3; }\n Integer wrap(Integer o) { return 4; }\n Integer send(Integer o) { return 5; }\n Integer place(Integer o, Boolean paid, List<Integer> items) {\n  if (!check(o)) { return 0; }\n  if (paid) { charge(o); } else { bill(o); }\n  for (Integer x : items) { pack(x); }\n  return send(wrap(o));\n }\n}\n'};
const project = async files => { const top = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-sequences-')); for (const f in files) { fs.mkdirSync(path.dirname(path.join(top, f)), {recursive: true}); fs.writeFileSync(path.join(top, f), files[f]); } return {top, ...await map(top, 'shop')}; };
const done = p => fs.rmSync(p.top, {recursive: true, force: true});
/* The calls of one function as participants, and messages to them in the order that is given. */
const drawn = (data, file, fn, names, more = {}) => { const F = D.finder(data), id = n => [...F.byId.keys()].find(k => k.startsWith(file + '#') && k.split(/[#.:]/).pop() === n); return D.check({type: 'sequence', title: 'x', who: [{id: 'go', name: 'Go', code: id(fn)}, ...names.map(n => ({id: n, name: n, code: id(n)}))], messages: names.map(n => ({from: 'go', to: n, say: n, ...more[n]})), key: 'x', file: 'x'}, data, F); };
const framesOf = s => (s.frames || []).map(f => f.kind + (f.when === 'no' ? ' not' : '')).join('+') || '-';
/* Two calls, a() and b(), in one piece of TypeScript. What the code says when the drawing has a first: "ok", "no" when that is the wrong way round,
   "open" when it cannot be told. With the frames that b stands in. */
const WAYS = [
  ['one after the other', 'a(); b();', 'ok -'], ['the other way round', 'b(); a();', 'no'], ['what a call is given', 'b(a());', 'ok -'], ['a call that is given something else', 'a(b());', 'no'], ['one after the other in a chain', 'a().then(() => b());', 'ok later'],
  ['a chain that is waited for', 'await a().then(() => b());', 'ok -'], ['a condition', 'if (a()) b();', 'ok if'], ['either of two', 'if (x) a(); else b();', 'ok if not'], ['after a return', 'if (x) { a(); return; } b();', 'ok -'], ['and', 'a() && b();', 'ok if'], ['a choice', 'switch (x) { case 1: a(); break; default: b(); }', 'ok case'],
  ['a loop', 'for (const y of x) { a(); b(); }', 'ok loop'], ['each of a list', 'a(); x.map(() => b());', 'ok loop'], ['if it fails', 'try { a(); } catch (e) { b(); }', 'ok fails'], ['at the end of a try', 'try { a(); } finally { b(); }', 'ok -'], ['at the same time', 'await Promise.all([a(), b()]);', 'open together'],
  ['a timer', 'a(); setTimeout(() => b(), 5);', 'ok later'], ['a timer that comes first', 'setTimeout(() => b(), 5); a();', 'open later'], ['handed to someone else', 'a(); x.when(() => b());', 'ok later'], ['after a timer is set', 'setTimeout(() => a(), 5); b();', 'open -'], ['called by a function of this project', 'a(); twice(() => b());', 'ok -']];
const HEAD = 'function a(): any { return 1; }\nfunction b(q?: any): any { return 2; }\nfunction twice(f: any) { f(); }\n';
const SHOP = {'src/web.ts': `import { place } from './orders';
import express from 'express';
const app = express();
app.post('/orders', async (req, res) => {
  const order = await place(req.body);
  res.json(order);
});
`, 'src/orders.ts': `import { priceOf } from './price';
import { note } from './log';
import { db } from './db';
export async function place(cart: any) {
  if (!cart.items) throw new Error('empty');
  const price = await priceOf(cart);
  if (price > 100) {
    await approve(price);
  }
  note('placed');
  return finish(price);
}
async function approve(price: number) { return price; }
async function finish(price: number) { return { price }; }
`, 'src/price.ts': `export async function priceOf(cart: any) {
  if (cart.free) return 0;
  const rate = await rateOf('eur');
  return cart.sum * rate;
}
export async function rateOf(c: string) { return 2; }
`, 'src/log.ts': `export async function note(s: string) { await write(s); }
export async function write(s: string) { return s; }
`, 'src/db.ts': 'export const db = 1;\n'};
const SEQUENCE = {type: 'sequence', title: 'An order is placed', who: [{id: 'browser', name: 'Browser', kind: 'endpoint'}, {id: 'orders', name: 'Orders', code: ['src/web.ts', 'src/orders.ts']}, {id: 'price', name: 'Price', code: 'src/price.ts'}, {id: 'log', name: 'Log', code: 'src/log.ts'}],
  messages: [{from: 'browser', to: 'orders', say: 'Orders'}, {from: 'orders', to: 'price', say: 'Asks the price'}, {from: 'price', to: 'price', say: 'Looks up the rate', code: 'src/price.ts#rateOf'}, {from: 'price', to: 'orders', say: 'The price', answer: true, line: 4}, {from: 'orders', to: 'orders', say: 'Has it approved', code: 'src/orders.ts#approve', when: 'It is a lot'}, {from: 'orders', to: 'log', say: 'Notes it'}]};
module.exports = async say => {
  /* Every language next to the others: one project for each, all at once. */
  await Promise.all(Object.keys(SAME).map(async f => {
    const wrong = [], p = await project({[f]: SAME[f]}); try {
      const last = /\.rb$/.test(f) ? 'send_off' : 'send', right = ['check', 'charge', 'bill', 'pack', 'wrap', last], d = drawn(p.data, f, 'place', right), got = d.steps.map(s => s.to + ' ' + framesOf(s)).join(', '), want = `check -, charge if, bill if not, pack loop, wrap -, ${last} -`;
      if (d.problems.length) wrong.push(...d.problems); if (got !== want) wrong.push(`${got}, expected ${want}`); const w = drawn(p.data, f, 'place', ['check', 'pack', 'charge', last, 'wrap']); if (w.refused.map(r => r.no).join() !== '3,5' || !w.refused.every(r => /it comes before message/.test(r.why))) wrong.push('the wrong way round: ' + JSON.stringify(w.refused.map(r => [r.no, r.why])));
      if (d.steps.some(s => s.open)) wrong.push('open: ' + d.steps.filter(s => s.open).map(s => s.to + ' ' + s.why).join()); const F = D.finder(p.data), text = Q.follow(F, [...F.byId.keys()].find(k => /[#.:]place$/.test(k))), at = right.map(n => text.search(new RegExp(`calls \\S*[#.:]${n}\\b`))); if (at.some((x, i) => x < 0 || i && x < at[i - 1])) wrong.push('the calls in order: ' + text);
    } finally { done(p); } say('the order of calls in ' + f, wrong);
  }));
  let wrong = [], p = await project(Object.fromEntries(WAYS.map(([, code], i) => [`w${i}.ts`, HEAD + `export async function go(x: any) {\n ${code}\n}\n`])));
  try { WAYS.forEach(([name, , want], i) => { const d = drawn(p.data, `w${i}.ts`, 'go', ['a', 'b']), r = d.refused[0], s = d.steps[1], got = r ? /comes before|it calls/.test(r.why) ? 'no' : 'refused: ' + r.why : (s.open ? 'open ' : 'ok ') + framesOf(s); if (got !== want) wrong.push(`${name}: ${got}, expected ${want}`); }); } finally { done(p); }
  say(`what comes first, in ${WAYS.length} ways to write it`, wrong); await drawings(say);
};
async function drawings(say) {
  let wrong = [], p = await project(SHOP), {data} = p; const {top} = p, copy = v => JSON.parse(JSON.stringify(v)), draw = d => D.check({...d, key: 'x', file: 'x'}, data);
  const same = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) wrong.push(`${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); }, has = (what, got, want) => { if (!want.test(String(got))) wrong.push(`${what}: ${String(got).slice(0, 500)}, expected ${want}`); };
  try {
    const d = draw(SEQUENCE); same('problems', d.problems, []); same('the lines', d.steps.map(s => s.line), [4, 6, 3, 4, 8, 10]); same('the frames', d.steps.map(framesOf), ['-', '-', '-', '-', 'if', '-']); same('the words of a frame', ((d.steps[4] || {}).frames || [{}])[0].words, 'It is a lot'); same('what is not waited for', d.steps.map(s => !!s.async), [false, false, false, false, false, true]); has('the report', D.report(d, data), /ok[^]*message|ok[^]*Orders/); say('a drawn sequence against the code', wrong);
    wrong = []; const refuses = (what, change, want, left) => { const c = copy(SEQUENCE); change(c.messages, c); const r = draw(c); has(what, r.problems.join(' | ') || 'nothing', want); if (left !== undefined && r.steps.length !== left) wrong.push(`${what}: ${r.steps.length} drawn, expected ${left}`); }, put = (l, i, m) => l.splice(i, 0, m);
    refuses('the wrong way round', m => m.push(m.splice(1, 3)[0]), /comes before message/); refuses('the same call twice', m => m.push(copy(m[4])), /it is the same call as message 5/, 6); refuses('an answer too early', m => m.splice(2, 0, m.splice(3, 1)[0]), /comes before/); refuses('a second answer', m => put(m, 4, copy(m[3])), /has its answer already/, 6);
    refuses('an answer to what nobody waits for', m => m.push({from: 'log', to: 'orders', say: 'Done', answer: true}), /nobody waits for it/, 6); refuses('a line that gives nothing back', m => m[3].line = 3, /gives nothing back/, 5); refuses('code that is not reached', (m, c) => { c.who[0] = {id: 'browser', name: 'Approval', code: 'src/orders.ts#approve'}; m.splice(0, 6, {from: 'price', to: 'price', say: 'Rate', code: 'src/price.ts#rateOf'}, {from: 'orders', to: 'log', say: 'Notes'}); }, /nothing before it comes to/, 1);
    refuses('a call that is not there', m => m.push({from: 'log', to: 'price', say: 'Asks'}), /is not proven/, 6); refuses('words for a condition that is not there', m => m[1].when = 'Sometimes', /the code makes it whatever happens/, 6); refuses('a decision that takes part', (m, c) => c.who.push({id: 'q', name: 'Big?', kind: 'decision', code: 'src/orders.ts#place', line: 7}), /cannot be a decision|needs|which/);
    for (const odd of [{who: null}, {who: [null, 3], messages: [null, 'x', {}]}, {who: {}, messages: {}}, {messages: [{from: 'a', to: 'b', answer: true}]}]) try { draw({type: 'sequence', ...odd}); } catch (e) { wrong.push('odd content stops it: ' + JSON.stringify(odd) + ' ' + e.stack.slice(0, 300)); } say('sequences that do not fit the code', wrong);
    /* What is kept: code that moved is no news, a line that reads differently is, and code whose order changed refuses the message. */
    wrong = []; D.writeDiagram(top, 'order', d); const kept = JSON.parse(fs.readFileSync(path.join(top, D.DIR, 'order.json'), 'utf8')); same('the file', [kept.type, kept.who.length, kept.messages.length, kept.messages[3].answer, kept.messages[4].when], ['sequence', 4, 6, true, 'It is a lot']);
    const after = async change => { fs.writeFileSync(path.join(top, 'src/orders.ts'), change(SHOP['src/orders.ts'])); return D.readDiagrams(top, (await map(top, 'shop')).data)[0]; }; let r = await after(t => '// new\n' + t); same('moved', [r.problems, r.steps.some(s => s.changed), r.steps[1].line], [[], false, 7]); r = await after(t => t.replace('await priceOf(cart);', 'await priceOf(cart); // now')); has('a changed line', r.steps[1].changed, /line 6 was/);
    r = await after(t => t.replace("  note('placed');\n", '').replace('  const price', "  note('placed');\n  const price")); has('an order that changed', r.problems.join(' | ') + (r.steps[5] && r.steps[5].open ? 'open' : ''), /comes before|open/); r = await after(t => t.replace("  note('placed');\n", '')); has('a call that is gone', r.problems, /message 6, "Notes it", is not proven/); fs.writeFileSync(path.join(top, 'src/orders.ts'), SHOP['src/orders.ts']);
    fs.writeFileSync(path.join(top, D.DIR, 'shop.json'), JSON.stringify({title: 'Shop', parts: [{id: 'web', name: 'Web', kind: 'endpoint'}, {id: 'order', name: 'Order', flow: 'order'}], steps: [{from: 'web', to: 'order', say: 'Orders'}]})); ({data} = await map(top, 'shop')); const shop = D.readDiagrams(top, data).find(x => x.key === 'shop'); same('a sequence inside a flow', shop.problems, []); say('the proof that a drawn sequence keeps, and one inside a flow', wrong);
    wrong = []; const t = M.tools(top, async () => ({data, F: D.finder(data)})), tool = (name, args) => t[name](args).catch(e => 'NO ' + e.message), {type, ...one} = SEQUENCE; has('the calls in order', await tool('follow_calls', {code: 'src/orders.ts#place'}), /priceOf[^]*rateOf[^]*approve[^]*note[^]*finish/);
    const bad = copy(one); bad.messages.push({from: 'log', to: 'price', say: 'Made up', proof: {at: 'x', line: 1}}); has('an invented message', await tool('save_sequence', {name: 'two', ...bad}), /^NO Nothing was saved[^]*REFUSED message 7/); if (fs.existsSync(path.join(top, D.DIR, 'two.json'))) wrong.push('a refused sequence was saved'); has('one that fits', await tool('save_sequence', {name: 'two', ...one}), /^Saved in/); has('read again', await tool('get_flow', {name: 'two'}), /An order is placed[^]*"messages"/); say('building sequences with an AI (MCP)', wrong);
    /* The page: a frame is around all messages under one condition, and a message never stands in a frame that is not its own. */
    wrong = []; const box = {DRAWN: {}, console}; vm.createContext(box); vm.runInContext(fs.readFileSync(path.join(__dirname, 'src/sequences.js'), 'utf8') + '\nglobalThis.rows = seqRows;', box); const g = box.rows(d); same('rows', g.at.length, 6); same('frames', g.boxes.length, 1); say('where the messages of a sequence stand', wrong);
  } finally { done(p); }
}
if (require.main === module) module.exports((what, wrong) => { console.log((wrong.length ? 'FAIL ' : 'ok   ') + what); wrong.forEach(w => console.log('     ' + w)); });
