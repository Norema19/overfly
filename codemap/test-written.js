'use strict';
/* Written answers and guided stories: node test.js written. Above all that a claim which the code does not bear out is never kept, and that a sentence
   without proof never looks like one that has it. */
const fs = require('fs'), os = require('os'), path = require('path'), {spawnSync} = require('child_process'), W = require('./written.js');
const FILES = {
  'orders.js': `import { charge } from './pay.js';
import { save } from './store.js';

/* Orders above 500 are looked at by hand. */
export function place(cart) {
  if (cart.length === 0) throw new Error('empty');
  if (cart.total > 500) return wait(cart);
  const paid = charge(cart.total);
  save(cart, paid);
  return paid;
}
function wait(cart) { return cart; }
`,
  'pay.js': `import { send } from './wire.js';
export function charge(sum) { return send(sum); }
export function refund(sum) { return send(-sum); }
`,
  'wire.js': 'export function send(sum) { return sum; }\n',
  'store.js': 'export function save(cart, paid) { return [cart, paid]; }\nexport function lost() { return 1; }\n',
};
const P = 'orders.js#place', line = (n, shows, code = P) => ({code, line: n, shows}), leads = (from, to, more) => ({from, to, ...more}), say = (s, ...proof) => ({say: s, proof});
const FLOW = {name: 'pay', title: 'An order is paid', parts: [{id: 'o', name: 'Orders', code: 'orders.js'}, {id: 'p', name: 'Payment', code: 'pay.js'}, {id: 's', name: 'Store', code: 'store.js'}], steps: [{from: 'o', to: 'p', say: 'takes the money'}, {from: 'o', to: 's', say: 'keeps the order'}]};
const ANSWER = {name: 'when', question: 'When is an order refused?', answer: say('When the cart is empty, `place` stops.', line(6, 'cart.length === 0')), sections: [{title: 'After that', points: [say('`charge` takes the money.', leads(P, 'pay.js#charge'), {flow: 'pay', step: 1}), {say: 'Empty orders would spoil the reports.', unproven: 'The code does not say why'}]}], scope: 'Only the shop'};
const STORY = {name: 'round', title: 'One order', stops: [{title: 'In', ...say('It comes in at `place`.', line(5, 'function place'))}, {title: 'Paid', ...say('The money goes out over the wire.', leads(P, 'wire.js#send'))}, {title: 'Later', say: 'Somebody packs the box.', unproven: 'That happens outside this program', place: {code: 'store.js#save', line: 1}}]};
module.exports = async tell => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'overfly-written-')), shop = path.join(top, 'shop'), env = {...process.env, CODEMAP_CACHE: path.join(top, 'cache')}, cmd = (args, input) => spawnSync(process.execPath, [path.join(__dirname, 'overfly.js'), ...args], {cwd: shop, env, input, encoding: 'utf8', timeout: 60000});
  const ask = calls => { const r = cmd(['--mcp'], calls.map(([name, args], id) => JSON.stringify({jsonrpc: '2.0', id, method: 'tools/call', params: {name, arguments: args}})).join('\n') + '\n'), by = new Map(r.stdout.trim().split('\n').filter(Boolean).map(l => JSON.parse(l)).map(m => [m.id, m.result])); return calls.map((_, i) => by.get(i) ? (by.get(i).isError ? 'NO ' : '') + by.get(i).content[0].text : 'nothing came back: ' + r.stderr.slice(0, 200)); };
  const put = (name, text) => fs.writeFileSync(path.join(shop, name), text), file = (type, name) => path.join(shop, W.DIRS[type], name + '.json'), dataOf = f => JSON.parse(fs.readFileSync(f, 'utf8').match(/<script[^>]*id="data"[^>]*>([^]*?)<\/script>/)[1]), out = path.join(top, 'page.html'), page = (...more) => { const r = cmd(['--page', '-o', out, '--no-open', ...more]); return r.status ? {no: r.stderr + r.stdout} : dataOf(out); };
  let wrong; const has = (what, text, ...res) => { for (const re of res) if (!re.test(text)) wrong.push(`${what}: ${re} is not in ${String(text).slice(0, 400)}`); };
  try {
    fs.mkdirSync(shop); for (const f in FILES) put(f, FILES[f]);
    /* [sentence, what the reply has to say]. The first list holds, the second is refused. */
    wrong = []; const holds = [
      [say('a', leads(P, 'pay.js')), /place calls charge {2}\(orders\.js:8\)/], [say('b', leads(P, 'wire.js#send')), /place leads to send, through charge/], [say('c', line(7, 'cart.total>500')), /place has the line/], [say('d', {code: 'pay.js', holds: ['charge', 'refund']}), /pay\.js has charge and refund in it/],
      [say('e', {code: 'wire.js#send', used_by: ['pay.js#charge', 'pay.js#refund']}), /nothing else was found that leads to send than charge and refund/], [say('f', {flow: 'pay', step: 2}), /step 2 of "An order is paid": keeps the order/], [say('g', line(4, 'by hand', 'orders.js')), /a comment says/, /LOOK AT .* is a comment/], [say('it never fails', line(6, 'throw')), /LOOK AT .* all of the code/], [say('h, because it is slow', line(6, 'throw')), /LOOK AT .* a reason or a guess/]];
    const bad = [
      [say('a', leads('wire.js', 'orders.js')), /does not hold/], [say('b', line(6, 'total > 500')), /line 6 of orders\.js does not have "total > 500"\. It says: if \(cart\.length === 0\)[^\n]* It is on line 7/], [say('c', line(1, 'import')), /line 1 is not in place, which is line 4 to 11/], [say('d', {code: P, line: 6}), /needs "shows"/], [say('d2', line(6, '(')), /needs "shows"/],
      [say('e', {code: 'pay.js', holds: ['charge', 'gift']}), /"gift" is not in pay\.js/], [say('f', {code: 'wire.js#send', used_by: ['pay.js#charge']}), /these lead to send as well: pay\.js#refund/], [say('g', {code: 'wire.js#send', used_by: ['pay.js', 'store.js#save']}), /save does not lead to it/], [say('h', {flow: 'pay', step: 9}), /has 2 steps, and no step 9/], [say('i', {flow: 'nope'}), /no flow "nope"/],
      [say('j'), /has no "proof"/], [{say: 'k', unproven: 'no'}, /has to say why/], [say('`chargeTwice` runs.', line(6, 'throw')), /names `chargeTwice`, which is nowhere in the code/], [say('l', leads('nobody.js', P)), /does not hold/], [say('m', 'pay.js'), /not an object/], [say('n', leads(P, 'pay.js', {does: 'eats'})), /reads, writes or deletes/], [say('o', {}), /a name of code is missing/], [say(''), /has no "say"/]];
    const one = (q, i) => ['save_answer', {name: 'n' + i, dry_run: true, question: 'Q', answer: q[0]}], [saved, ...said] = ask([['save_flow', FLOW], ...holds.map(one), ...bad.map(one)]); has('the flow', saved, /^Saved/);
    holds.forEach(([, ...res], i) => has('holds ' + i, said[i], /^All claims about the code hold/, ...res)); bad.forEach(([, ...res], i) => has('refused ' + i, said[holds.length + i], /^NO Nothing was saved/, ...res)); if (fs.existsSync(path.join(shop, W.DIRS.answer))) wrong.push('something was saved'); tell('claims about the code hold, or are refused', wrong);

    wrong = []; const got = ask([['get_written', {}], ['save_answer', ANSWER], ['save_answer', ANSWER], ['save_answer', {...ANSWER, replace: true}], ['save_story', STORY], ['save_story', {...STORY, name: '../out'}], ['save_story', {name: 'x', title: 'X', stops: [{title: 'A', say: 'b', unproven: 'only a thought'}]}], ['save_answer', {name: 'odd', question: 3, answer: [], sections: 'x'}], ['get_written', {}], ['get_written', {name: 'round'}], ['get_written', {name: 'gone'}], ['project_overview', {}]]);
    has('none', got[0], /no answers or stories/); has('answer', got[1], /^Saved/, /not proven: 1\.2/, /NOT PROVEN: The code does not say why/); has('twice', got[2], /^NO There is an answer "when" already/); has('replaced', got[3], /^Saved/); has('story', got[4], /^Saved/, /not proven: 3\. Later/); has('a name that leaves the folder', got[5], /^NO "name"/); has('no place to go', got[6], /^NO [^]*stop 1 needs a "place"/); has('odd things', got[7], /^NO [^]*no "question"/);
    has('list', got[8], /answer {2}when/, /story {2}round/); has('read', got[9], /ok {3}One order/, /"stops"/); if (/"goal"|"text"/.test(got[9])) wrong.push('what is only for Overfly is given back'); has('gone', got[10], /^NO There is no answer or story/); has('overview', got[11], /when/, /round/);
    const again = ask([['save_story', {...JSON.parse(got[9].slice(got[9].indexOf('\n\n{'))), name: 'round2'}]])[0]; has('what is read can be saved again', again, /^Saved/); fs.rmSync(file('story', 'round2')); tell('answers and stories by an AI', wrong);

    /* The same page, as the reader gets it, and after the code has changed. */
    wrong = []; let d = page(); if (d.no) wrong.push(d.no); else {
      const a = d.answers[0], s = d.stories[0]; if (a.answer.proof[0].at !== P || a.answer.proof[0].line !== 6 || a.answer.names.place !== P) wrong.push('the answer does not lead to its line: ' + JSON.stringify(a.answer)); if (a.sections[0].points[1].proof.length || !a.sections[0].points[1].unproven) wrong.push('the sentence without proof does not say so'); if (s.stops[2].place.at !== 'store.js#save') wrong.push('the last stop has no place'); if (/"raw"/.test(JSON.stringify([a, s]))) wrong.push('claims are in the page twice'); }
    const chk = () => cmd(['--check-diagrams']); let c = chk(); has('all fits', c.stdout, /ok {3}When is an order refused/, /ok {3}One order/); if (c.status) wrong.push('the check fails, and all fits');
    put('orders.js', '// new\n// lines\n' + FILES['orders.js']); d = page(); if (d.answers[0].answer.proof[0].line !== 8 || d.answers[0].problems.length) wrong.push('a line that moved was not found: ' + JSON.stringify(d.answers[0].answer)); if (chk().status) wrong.push('the check fails on lines that only moved');
    put('orders.js', FILES['orders.js'].replace("if (cart.length === 0) throw new Error('empty');", '').replace('const paid = charge(cart.total);', 'const paid = 1;')); d = page(); c = chk(); if (c.status !== 1) wrong.push('the check passes what is gone');
    if (d.answers[0].answer.proof.length || !d.answers[0].answer.broken.length || !d.answers[0].problems.length) wrong.push('a claim that is gone still stands there: ' + JSON.stringify(d.answers[0].answer)); if (!d.stories[0].stops[1].broken.length) wrong.push('a call that is gone still stands there'); has('it says so', c.stdout, /FAIL When is an order refused/, /no longer/); put('orders.js', FILES['orders.js']);
    fs.writeFileSync(file('story', 'half'), '{"type": "story", "title": '); d = page(); if (!(d.stories || []).some(s => s.key === 'half' && s.problems.length)) wrong.push('a file that is no JSON is passed over in silence'); has('that file, for an AI', ask([['get_written', {name: 'half'}]])[0], /FAIL/); fs.writeFileSync(file('story', 'half'), JSON.stringify({type: 'answer', question: 'x'})); if (!page().stories.find(s => s.key === 'half').problems.length) wrong.push('an answer passes for a story'); fs.rmSync(file('story', 'half')); tell('looked up again each time', wrong);

    wrong = []; if (page('--story', 'One order').story !== 'round') wrong.push('--story does not take a title'); if (page('--answer', 'when').answer !== 'when') wrong.push('--answer does not take a name'); has('no such story', page('--story', 'zzz').no, /no story called "zzz"/);
    const many = ask([['save_story', {...STORY, name: 'long', stops: Array.from({length: 21}, () => STORY.stops[0])}], ['save_answer', {...ANSWER, name: 'long', answer: say('x'.repeat(700), line(6, 'throw'))}], ['save_answer', {...ANSWER, name: 'long', answer: say('x', ...Array.from({length: 7}, () => line(6, 'throw')))}]]); has('too many stops', many[0], /^NO [^]*21 stops/); has('too long', many[1], /^NO [^]*longer than 600/); has('too many proofs', many[2], /^NO [^]*more than 6 proofs/);
    fs.rmSync(path.join(shop, '.overfly'), {recursive: true}); d = page(); if (d.answers || d.stories) wrong.push('a project without any has a list of them'); tell('options and limits', wrong);

    /* The viewer: what it says about a sentence. It never calls the words themselves proven. */
    wrong = []; const src = fs.readFileSync(path.join(__dirname, 'src', 'written.js'), 'utf8'), cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b)), {unprovenIn, taleText} = new Function(cut('const answersHere', 'const shortPath') + cut('const taleText', 'async function taleCopy') + '\nreturn {unprovenIn, taleText};')(), s1 = (o = {}) => ({say: 'S', proof: [], broken: [], names: {}, ...o}), ok = s1({proof: [{says: 'place has the line', at: P, line: 6, text: 'secret()'}]}), t = {type: 'story', title: 'T', about: '', stops: [{title: 'A', ...ok}, {title: 'B', ...s1({unproven: 'why'})}, {title: 'C', ...s1({broken: [{why: 'gone'}]})}, {title: 'D', ...s1()}]};
    if (unprovenIn(t) !== 3) wrong.push('it counts ' + unprovenIn(t) + ' as not proven, and there are 3'); const text = taleText(t); has('as text', text, /place \(orders\.js:6\)/, /Not proven: why/, /Does not hold any more: gone/); if (/secret/.test(text)) wrong.push('the text has code in it'); if (/innerHTML/.test(src)) wrong.push('words of an AI could become part of the page'); tell('how they are shown', wrong);

    /* The way between two stops: even, and never faster than the eye can follow, however far apart they are. One step is a zoom of about 3.9 times. */
    wrong = []; const {taleFly, evenly} = new Function('const clamp = (v, a, b) => Math.max(a, Math.min(b, v));' + cut('const taleFly', 'function talePace') + '\nreturn {taleFly, evenly};')(); if (evenly(0) !== 0 || Math.abs(evenly(1) - 1) > 1e-9) wrong.push('it does not go from the start to the end');
    for (const far of [.2, 1, 5, 9, 13.5, 20]) { let top = 0; for (let t = 0; t < 1; t += .01) { const step = evenly(Math.min(1, t + .01)) - evenly(t); if (step < 0) wrong.push('it goes back'); top = Math.max(top, step); } const pace = top * 100 * far / taleFly(far) * 1000; if (pace > 4) wrong.push(`a way of ${far} steps goes at ${pace.toFixed(1)} steps a second`); } 
    /* From one stop to the next: out level by level to what holds both, then in again, and never past a level. */
    const lv = (id, k, parent) => ({id, k, parent}), root1 = lv('root', 1), A = lv('A', 4, root1), A2 = lv('A2', 16, A), f1 = lv('f1', 64, A2), B = lv('B', 4.2, root1), B2 = lv('B2', 5, B), B3 = lv('B3', 20, B2), f2 = lv('f2', 80, B3), walk = new Function('root', 'fitAll', cut('function taleLevels', 'function taleSteps') + '\nreturn taleLevels;')(root1, n => ({k: n.k, n})), way = (a, b, k1, k2) => walk(a, b, k1, {k: k2}).map(w => w.n.id).join(' ');
    for (const [got1, want] of [[way(f1, f2, 64, 80), 'A2 A root B B3'], [way(f1, f1, 64, 70), ''], [way(f1, A2, 64, 16), ''], [way(root1, f1, 1, 64), 'A A2'], [way(f2, B2, 80, 5), 'B3'], [way(A2, f1, 16, 200), 'f1']]) if (got1 !== want) wrong.push(`it goes by "${got1}" and not by "${want}"`);
    tell('the pace between two stops', wrong);
    /* A method that takes a table in as its input has no line that names it. The claim is shown at the start of the method, and holds as long as the input is there. */
    wrong = []; fs.rmSync(shop, {recursive: true}); fs.mkdirSync(shop); put('pom.xml', '<project><artifactId>a</artifactId><dependencies><dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-data-jpa</artifactId></dependency></dependencies></project>\n');
    put('Owner.java', 'package a;\nimport jakarta.persistence.*;\n@Entity\n@Table(name = "owners")\npublic class Owner {\n  @Id Integer id;\n}\n'); const desk = 'package a;\nclass Desk {\n  /* Takes in an owner. */\n  String greet(Owner owner) {\n    return "Hello";\n  }\n}\n'; put('Desk.java', desk);
    has('a table without a line', ask([['save_answer', {name: 'in', question: 'What comes in?', answer: say('An owner.', leads('Desk.java#Desk.greet', 'table owners'))}]])[0], /^Saved/, /uses the table Owner/); c = chk(); if (c.status) wrong.push('what was just saved does not hold: ' + c.stdout.slice(0, 400)); d = page(); if (!(d.answers || []).length || d.answers[0].problems.length || !d.answers[0].answer.proof[0].line) wrong.push('it does not hold on the page');
    put('Desk.java', '// one more line\n' + desk); if (chk().status) wrong.push('it does not hold when the method only moved'); put('Desk.java', desk.replace('Owner owner', 'String owner')); if (chk().status !== 1) wrong.push('it still holds, and the input is gone'); tell('a table that no line names', wrong);
  } finally { fs.rmSync(top, {recursive: true, force: true}); }
};
