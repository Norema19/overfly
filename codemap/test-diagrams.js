'use strict';
/* Drawn flows: node test.js diagrams. What the check says about a flow that fits the code and about one that does not, and how the page lays it out. */
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), {map} = require('./codemap.js'), {spawn} = require('child_process'), {readDiagrams, check, report, writeDiagram, GUIDE, DIR} = require('./diagrams.js');
const SHOP = {
  'package.json': '{"name": "shop", "dependencies": {"express": "4", "pg": "8"}}', 'schema.sql': 'CREATE TABLE orders (\n  id INT PRIMARY KEY,\n  cart TEXT\n);\nCREATE TABLE mails (\n  id INT PRIMARY KEY\n);\n',
  'src/button.js': "export function press(cart) {\n  return fetch(window.home + cart.path, {method: 'POST'});\n}\n",
  'src/desk.js': "import { price } from './price.js';\nimport { keep } from './keep.js';\nexport function place(cart) {\n  const sum = price(cart);\n  think(sum);\n  return keep(cart, sum);\n}\nfunction think(sum) {\n  return sum;\n}\n",
  'src/server.js': "import express from 'express';\nimport { place } from './desk.js';\nconst app = express();\napp.post('/orders', function order(req, res) {\n  res.json(place(req.body));\n});\n",
  'src/list.js': "import { price } from './price.js';\nexport const all = [price];\n",
  'src/price.js': 'export function price(cart) {\n  return cart.length * 2;\n}\n',
  'src/keep.js': "import { save } from './store.js';\nexport function keep(cart, sum) {\n  return save(cart, sum);\n}\n",
  'src/store.js': "import pg from 'pg';\nconst db = own(pg);\nexport function save(cart, sum) {\n  return db.writeRawQuery(`\n    insert into orders (id, cart) values (1, $1)`, [cart]);\n}\n"};
const FLOW = {title: 'An order is placed', about: 'From request to row.', areas: ['Outside', 'Server', 'Storage'], parts: [
  {id: 'web', name: 'Web', say: 'Brings the cart', area: 'Outside', kind: 'endpoint'}, {id: 'desk', name: 'Desk', area: 'Server', code: ['src/desk.js', 'src/server.js']}, {id: 'price', name: 'Price', area: 'Server', code: 'price'},
  {id: 'store', name: 'Store', area: 'Server', code: ['src/store.js']}, {id: 'db', name: 'Database', area: 'Storage', kind: 'database', code: 'table orders'}],
  steps: [{from: 'web', to: 'desk', say: 'Sends it'}, {from: 'desk', to: 'price', say: 'What does it cost?'}, {from: 'price', to: 'desk', say: 'This much'}, {from: 'desk', to: 'desk', say: 'Thinks', code: 'src/desk.js#think'}, {from: 'desk', to: 'store', say: 'Keep it'}, {from: 'store', to: 'db', say: 'One row'}, {from: 'desk', to: 'web', say: 'The number'}]};
const DAEMON = {
  'core/Cargo.toml': '[package]\nname = "core1"\n', 'core/src/lib.rs': 'pub mod index;\npub mod shared;\npub mod agent;\n',
  'core/src/index.rs': 'pub struct NewPlan { pub title: String }\npub struct Index { rows: Vec<String> }\nimpl Index {\n    pub fn propose(&mut self, new: &NewPlan) { self.rows.push(new.title.clone()); }\n    pub fn count(&self) -> usize { self.rows.len() }\n}\n',
  'core/src/shared.rs': 'use crate::index::Index;\npub struct Shared { inner: std::sync::Mutex<Index> }\nimpl Shared {\n    pub fn write<F, R>(&self, change: F) -> R\n    where\n        F: FnOnce(&mut Index) -> R,\n    {\n        change(&mut self.inner.lock().unwrap())\n    }\n    pub fn read<R>(&self, look: impl Fn(&Index) -> R) -> R { look(&self.inner.lock().unwrap()) }\n}\n',
  'core/src/agent.rs': 'use crate::index::NewPlan;\nuse crate::shared::Shared;\nrequest! { AgentAsk = "agent.ask"; }\npub struct Daemon { index: Shared }\nimpl Daemon {\n    pub fn ask(&self, text: String) -> usize {\n        let new = NewPlan { title: text };\n        self.index.write(|index| index.propose(&new));\n        self.index.read(|index| index.count())\n    }\n    pub fn again(&self, new: &NewPlan) {\n        self.index.write(|index| { let index = other(index); index.propose(new) });\n    }\n}\nimpl Answered for AgentAsk {\n    fn answer(&self) -> String { String::new() }\n}\n',
  'ui/package.json': '{"name": "ui", "dependencies": {"@tauri-apps/api": "2"}}', 'ui/bar.ts': "import { invoke } from '@tauri-apps/api/core';\nexport async function ask(text: string) {\n  return invoke<string>('ask', { text });\n}\nexport function title() {\n  return words('agent.ask');\n}\n",
  'ui/make.ts': "export function post() { return 1; }\nexport class Mailer {\n  constructor() { post(); }\n}\nexport class Letter {\n  constructor(public text: string) { this.text = text; }\n}\nexport function start() {\n  new Letter('a');\n  return new Mailer();\n}\n",
  'ui/src-tauri/Cargo.toml': '[package]\nname = "ui"\n', 'ui/src-tauri/src/main.rs': 'struct Client;\nimpl Client { fn call(&self, name: &str, text: String) -> String { text } }\n#[tauri::command]\nasync fn ask(client: tauri::State<\'_, Client>, text: String) -> String {\n    client.call("agent.ask", text)\n}\n'};
const WINDOW = {
  'ui/package.json': '{"name": "ui", "dependencies": {"react": "19", "@tauri-apps/api": "2"}}',
  'ui/backend.tsx': "import { createContext, useContext } from 'react';\nimport { invoke } from '@tauri-apps/api/core';\nexport interface Backend {\n  ask<T>(text: string): Promise<T>;\n  send1<T>(name: string, more: unknown): Promise<T>;\n}\nexport const real: Backend = {\n  ask: text => invoke('ask', { text }),\n  async send1(name, more) {\n    return invoke('call', { name, more });\n  },\n};\nexport const Context = createContext<Backend>(real);\nexport function useBackend() {\n  return useContext(Context);\n}\n",
  'ui/Bar.tsx': "import { useBackend } from './backend';\nexport function Bar() {\n  const backend = useBackend();\n  return <button onClick={() => backend.ask<string>('hi')} />;\n}\nfunction words(s: string) { return s; }\nexport function label() { return words('agent.ask'); }\n",
  'ui/Card.tsx': "import { useBackend } from './backend';\nexport function Card() {\n  const backend = useBackend();\n  return <button onClick={() => backend.send1(yes ? 'plans.approve' : 'plans.deny', {})} />;\n}\n",
  'ui/two.ts': "export interface Shape { area(): number }\nexport class A implements Shape { area() { return 1; } }\nexport class B implements Shape { area() { return 2; } }\nexport function use(s: Shape) { return s.area(); }\n",
  'tauri/Cargo.toml': '[package]\nname = "tauri1"\n', 'tauri/src/main.rs': 'mod daemon;\n#[tauri::command]\nasync fn ask(text: String) -> String { daemon::ask(text) }\n#[tauri::command]\nfn call(name: String, more: String) -> String { daemon::stream(&name, more) }\n',
  'tauri/src/daemon.rs': 'use std::os::unix::net::UnixStream;\nfn open() -> UnixStream { UnixStream::connect("/tmp/x").unwrap() }\npub fn stream(name: &str, more: String) -> String { open(); more }\npub fn ask(text: String) -> String { stream("agent.ask", text) }\n',
  'core/Cargo.toml': '[package]\nname = "core1"\n', 'core/src/lib.rs': 'pub mod index;\npub mod agent;\n',
  'core/src/index.rs': 'pub const TABLES: &str = "CREATE TABLE plans (id INTEGER PRIMARY KEY, title TEXT)";\npub struct Index { c: rusqlite::Connection }\nimpl Index {\n    pub fn log_change(&mut self, new: &str) { self.c.execute("INSERT INTO plans (title) VALUES (?1)", [new]).unwrap(); }\n}\n',
  'core/src/agent.rs': 'use std::sync::Arc;\nuse crate::index::Index;\nrequest! { AgentAsk = "agent.ask"; PlansApprove = "plans.approve"; }\nimpl Answered for AgentAsk { fn answer(&self) -> u8 { 1 } }\nimpl Answered for PlansApprove { fn answer(&self) -> u8 { 1 } }\npub struct Shared { i: Index }\nimpl Shared {\n    pub fn write<R>(&self, f: impl FnOnce(&mut Index) -> R) -> R { todo!() }\n}\npub struct Core { index: Shared }\nimpl Core { pub fn index(&self) -> &Shared { &self.index } }\npub struct Handle { core: Arc<Core> }\nimpl Handle {\n    pub fn core(self) -> u8 { 1 }\n\n    /// Logs.\n    pub fn log(&self, new: &str) {\n        self.core.index().write(|index| index.log_change(new));\n    }\n    pub fn go(&self) {\n        self.log("x");\n    }\n    pub fn other(&self, i: &mut Index) { i.log_change("y"); }\n}\n',
  'finance/package.json': '{"name": "finance", "dependencies": {"better-sqlite3": "9"}}', 'finance/plans.ts': "import Database from 'better-sqlite3';\nconst db = new Database('x.db');\ndb.exec(`CREATE TABLE plans (id INTEGER PRIMARY KEY, months INTEGER)`);\nexport function add(m: number) { db.prepare('INSERT INTO plans (months) VALUES (?)').run(m); }\n"};
const TILL = `export async function pay(cart) {
  if (!cart.length) return refuse(cart);
  for (const one of cart) {
    count(one);
  }
  await Promise.all([mail(cart), pack(cart)]);
  try {
    await ship(cart);
  } catch (e) {
    sorry(e);
  }
  return cart;
}
export function refuse(c) { return c; }
export function count(c) { return c; }
export function mail(c) { return c; }
export function pack(c) { return c; }
export function ship(c) { return c; }
export function sorry(c) { return c; }
`;
const DESK = {
  'package.json': '{"name": "desk", "dependencies": {"react": "19", "pg": "8"}}', 'schema.sql': 'CREATE TABLE jobs (\n  id INT PRIMARY KEY,\n  state TEXT\n);\n',
  'ui.tsx': `import { start, approve } from './desk';
export function Jobs({ job }) {
  return <div onLoad={() => start(job)}>
    <button onClick={() => start(job)}>Start</button>
  </div>;
}
export function Finished({ job }) {
  return <button onClick={() => approve(job)}>Merge</button>;
}
export function Plain({ job }) { return start(job); }
`,
  'desk.ts': `import pg from 'pg';
const db = new pg.Pool();
export function start(job) { return db.query('INSERT INTO jobs (id) VALUES ($1)', [job]); }
export function approve(job) { return merge(job); }
export function merge(job) { return job; }
export function answer(gate) { gate.open(1); }
`,
  'work.ts': `import pg from 'pg';
const db = new pg.Pool();
export async function round(gate) {
  for (;;) {
    const jobs = await db.query('SELECT * FROM jobs');
    if (!jobs.length) return idle();
    const read = look(jobs);
    if (read.bad) continue;
    let state;
    if (read.good) { state = 'passed'; } else { state = 'failed'; }
    await waitFor(gate);
    keep(state);
    if (jobs.last) { finish(); break; }
  }
}
export function idle() { return 0; }
export function look(jobs) { return jobs; }
export function keep(state) { return state; }
export function finish() { return 1; }
export async function waitFor(gate) { return gate; }
`
};
const HELD = {'Cargo.toml': '[package]\nname = "held"\n[dependencies]\ntokio = "1"\n', 'src/lib.rs': 'pub mod held;\n', 'src/held.rs': `use tokio::sync::{mpsc, Notify};
use std::sync::Arc;
use std::time::Duration;

pub struct Desk { answered: Arc<Notify>, checked: mpsc::Sender<i64> }

impl Desk {
    pub fn answer(&self) { self.answered.notify_one(); }

    pub async fn hold(&self) -> &'static str {
        ask();
        self.answered.notified().await;
        go_on()
    }
}

pub async fn follow() {
    let (sender, mut checked) = mpsc::channel(8);
    tokio::spawn(run_checks(sender));
    loop {
        tokio::select! {
            Some(id) = checked.recv() => { keep(id); }
            () = tokio::time::sleep(Duration::from_secs(1)) => tidy(),
            else => return,
        }
        look();
    }
}

async fn run_checks(sender: mpsc::Sender<i64>) { sender.send(1).await; }
fn ask() {}
fn go_on() -> &'static str { "fine" }
fn keep(id: i64) {}
fn tidy() {}
fn look() {}
`};
const LEAVES = {'core/Cargo.toml': '[package]\nname = "core1"\n', 'core/src/lib.rs': 'pub mod agent;\n', 'core/src/agent.rs': `pub struct Agent { c: rusqlite::Connection }
impl Agent {
    pub fn ask(&self, needs_ok: bool) {
        self.count();
        self.look();
        if needs_ok {
            self.propose();
        } else {
            self.run_now();
        }
    }
    fn propose(&self) { self.c.execute("INSERT INTO plans (id) VALUES (1)", []).unwrap(); }
    fn run_now(&self) { self.write_action(); }
    fn write_action(&self) { self.c.execute("INSERT INTO actions (id) VALUES (1)", []).unwrap(); }
    fn count(&self) { self.c.execute("UPDATE counts SET n = n + 1", []).unwrap(); }
    fn look(&self) { self.c.query_row("SELECT id FROM actions", [], |r| r.get(0)).unwrap(); }
}
`};
const copy = v => JSON.parse(JSON.stringify(v));
const read = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const D3 = id => id ? id.split('#')[0].split('/').pop() : '-';
module.exports = async tell => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-diagrams-'));
  try {
    const put = (f, text) => { fs.mkdirSync(path.dirname(path.join(top, f)), {recursive: true}); fs.writeFileSync(path.join(top, f), text); }; for (const f in SHOP) put(f, SHOP[f]);
    const {data} = await map(top, 'shop'); let wrong = []; const same = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) wrong.push(`${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
    /* A flow that fits. */
    same('without the folder', readDiagrams(top, data), []); put(path.join(DIR, 'order.json'), JSON.stringify(FLOW)); const [d] = readDiagrams(top, data); same('problems', d.problems, []);
    same('steps', d.steps.map(s => [s.how, D3(s.at), s.line || '-', s.via.length, s.of ?? '-', s.text ? 'text' : '-'].join(' ')), ['enter server.js 4 0 - text', 'direct desk.js 4 0 - text', 'answer - - 0 1 -', 'own desk.js 5 0 - text', 'through desk.js 6 1 - text', 'direct store.js 4 0 - text', 'answer - - 0 0 -']); if (d.notes.length) wrong.push('nothing to look at was expected: ' + d.notes);
    if (!/^ok/.test(report(d, data)) || !/desk\.js:4 .*price/.test(report(d, data))) wrong.push('the report should say that all is well, and the line behind each step');
    tell('a drawn flow against the code', wrong);
    /* Flows that do not fit: each is told, none stops the others. */
    wrong = []; const says = (what, change, want) => { const c = JSON.parse(JSON.stringify(FLOW)); change(c); fs.rmSync(path.join(top, DIR), {recursive: true}); put(path.join(DIR, 'order.json'), JSON.stringify(c)); const [r] = readDiagrams(top, data); if (!r || !r.problems.some(p => want.test(p))) wrong.push(`${what}: ${JSON.stringify(r && r.problems)}, expected ${want}`); return r; };
    const part = (c, id) => c.parts.find(p => p.id === id);
    says('a function with a new name', c => part(c, 'price').code = 'src/price.js#pric', /not in the code\. Did you mean src\/price\.js#price/); says('a file that is gone', c => part(c, 'price').code = 'src/old.js', /src\/old\.js" is not in the code/); says('a step to code that is gone', c => part(c, 'price').code = 'src/old.js', /step 2.*code of "price" is gone/);
    says('an unknown table', c => part(c, 'db').code = 'table order', /no table "order".*orders/); says('a step to nowhere', c => c.steps[0].to = 'dsk', /dsk/); says('one piece of code in two parts', c => part(c, 'price').code = 'src/desk.js#place', /already in part "desk"/);
    says('a system that the code does not use', c => c.parts.push({id: 'mail', name: 'Mail', kind: 'email'}), /no email was found/); says('something that is neither', c => c.parts.push({id: 'buyer', name: 'Buyer'}), /needs "code"/);
    /* What is not proven is refused, not drawn, and the rest stays. */
    const refuses = (what, change, why, left) => { const r = says(what, change, why); if (r && (r.refused.length !== 1 || r.steps.length !== left)) wrong.push(`${what}: ${r.steps.length} drawn and ${r.refused.length} refused, expected ${left} and 1`); };
    refuses('an address that the code does not show', c => { c.parts.push({id: 'button', name: 'Button', code: 'src/button.js'}); c.steps.push({from: 'button', to: 'desk', say: 'Sends it'}); }, /no link in the code/, 7); refuses('the wrong way round', c => c.steps.push({from: 'store', to: 'desk', say: 'Calls'}) && c.steps.splice(4, 1), /other way round there is one, at src\/desk\.js:6/, 6);
    refuses('only a name', c => { c.parts.push({id: 'list', name: 'List', code: 'src/list.js'}); c.steps.push({from: 'list', to: 'price', say: 'Asks'}); }, /only names it, at src\/list\.js/, 7); refuses('a step to itself without its code', c => delete c.steps[3].code, /needs "code"/, 6); refuses('the wrong line', c => c.steps[4].line = 4, /nothing on line 4 leads to it\. That line goes to price\. The two parts do meet at src\/desk\.js:6/, 6);
    put(path.join(DIR, 'broken.json'), '{"title": "No'); const both = readDiagrams(top, data); if (both.length !== 2 || !both.some(b => b.file.endsWith('broken.json') && b.problems.length && !b.parts.length)) wrong.push('a file that is not JSON should be told and leave the others alone');
    for (const odd of [null, [], 'x', {title: 5, parts: 3, steps: {}}, {parts: [null, {id: {}}], steps: [null, 7]}]) try { fs.writeFileSync(path.join(top, DIR, 'broken.json'), JSON.stringify(odd)); readDiagrams(top, data); } catch (e) { wrong.push('odd content stops it: ' + JSON.stringify(odd) + ' ' + e.message); }
    const sample = JSON.parse(GUIDE.slice(GUIDE.indexOf('{\n'), GUIDE.indexOf('\n}\n') + 2)), c1 = check({...sample, file: 'x', key: 'x'}, data); if (c1.steps.length + c1.refused.length !== sample.steps.length) wrong.push('the example in the guide should be a flow');
    tell('drawn flows that do not fit the code', wrong);
    /* A flow keeps the lines behind its steps. Code that only moved is no news; a line that reads differently is, and a call that is gone is refused. */
    wrong = []; fs.rmSync(path.join(top, DIR), {recursive: true}); same('the file', writeDiagram(top, 'order', d), '.overfly/diagrams/order.json'); const kept = JSON.parse(fs.readFileSync(path.join(top, DIR, 'order.json'), 'utf8')); same('proof', kept.steps[1].proof, {at: 'src/desk.js#place', line: 4, text: 'const sum = price(cart);', to: 'src/price.js#price'});
    const after = async change => { put('src/desk.js', change(SHOP['src/desk.js'])); return readDiagrams(top, (await map(top, 'shop')).data)[0]; };
    let r = await after(t => '// new\n// lines\n' + t); same('moved code', [r.problems, r.notes, r.steps[1].line], [[], [], 6]); r = await after(t => t.replace('price(cart)', 'price(cart, 1)')); if (r.problems.length || !r.steps[1].changed || !/step 2 has changed/.test(r.notes.join())) wrong.push('a line that changed should be something to look at: ' + r.notes); r = await after(t => t.replace('price(cart)', '2')); if (!r.refused.some(s => s.no === 2) || !r.refused.some(s => s.no === 3)) wrong.push('a call that is gone should be refused, and its answer too: ' + r.problems); put('src/desk.js', SHOP['src/desk.js']);
    for (const key of ['../x', 'A', '', 'a/b']) try { writeDiagram(top, key, d); wrong.push('wrote to ' + key); } catch {} fs.rmSync(path.join(top, '.overfly'), {recursive: true}); const away = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-away-')); fs.symlinkSync(away, path.join(top, '.overfly')); try { writeDiagram(top, 'order', d); wrong.push('wrote through a link'); } catch {} if (fs.existsSync(path.join(away, 'diagrams', 'order.json'))) wrong.push('a file outside the project'); fs.rmSync(path.join(top, '.overfly')); fs.rmSync(away, {recursive: true});
    tell('the proof that a drawn flow keeps', wrong);
    /* A flow inside a part of another one: its code is that of the parts inside, and the steps out of it rest on the same lines. */
    wrong = []; const nest = (files, name) => { fs.rmSync(path.join(top, DIR), {recursive: true, force: true}); for (const k in files) put(path.join(DIR, k + '.json'), JSON.stringify(files[k])); return readDiagrams(top, data).find(r => r.key === name); };
    const TOP = {title: 'The shop', parts: [{id: 'web', name: 'Web', kind: 'endpoint'}, {id: 'order', name: 'Orders', flow: 'order'}, {id: 'db', name: 'Database', code: 'table orders'}], steps: [{from: 'web', to: 'order', say: 'Orders'}, {from: 'order', to: 'db', say: 'Keeps it'}, {from: 'order', to: 'web', say: 'Done'}]}, turn = change => { const c = copy(TOP); change(c); return c; };
    let o = nest({order: FLOW, top: TOP}, 'top'); same('an overview', [o.problems, o.notes, o.deep, o.steps.map(s => [s.how, D3(s.at), s.line || '-', s.inside || '-'])], [[], [], 2, [['enter', 'server.js', 4, {to: [0]}], ['direct', 'store.js', 4, {from: [5]}], ['answer', '-', '-', '-']]]); same('its code', o.parts[1].ids, ['src/desk.js', 'src/server.js', 'src/price.js#price', 'src/store.js']);
    writeDiagram(top, 'top', o); same('as it is saved', JSON.parse(fs.readFileSync(path.join(top, DIR, 'top.json'), 'utf8')).parts[1], {id: 'order', name: 'Orders', flow: 'order'}); same('and read again', readDiagrams(top, data).find(r => r.key === 'top').problems, []);
    const tells = (what, files, want, notes) => { const r = nest(files, 'top'), l = notes ? r.notes : r.problems; if (!l.some(p => want.test(p))) wrong.push(`${what}: ${JSON.stringify(l)}, expected ${want}`); return r; };
    tells('a flow that is not there', {order: FLOW, top: turn(c => c.parts[1].flow = 'ordr')}, /there is no flow "ordr"\. There are: order, top/); tells('a flow inside itself', {order: {...copy(FLOW), parts: [...copy(FLOW).parts, {id: 'more', name: 'More', flow: 'top'}]}, top: TOP}, /inside itself: order > top > order/); tells('a flow in its own part', {top: turn(c => c.parts[1].flow = 'top')}, /inside itself: top > top/); tells('something to repair inside', {order: {...copy(FLOW), steps: [...copy(FLOW).steps, {from: 'price', to: 'db', say: 'Invented'}]}, top: TOP}, /"order", has 1 thing to repair/);
    r = tells('an invented step of an overview', {order: {...copy(FLOW), parts: copy(FLOW).parts.filter(p => p.id !== 'store'), steps: copy(FLOW).steps.slice(0, 4)}, top: turn(c => { c.parts.push({id: 'list', name: 'List', code: 'src/list.js'}); c.steps.push({from: 'order', to: 'list', say: 'Lists it'}); })}, /step 4, "Lists it", is not proven/); same('what is left of it', [r.steps.length, r.refused.length], [3, 1]); if (!r.notes.some(n => /step 2 leads out of "order", but the flow in it/.test(n))) wrong.push('a step that the flow inside does not show should be told: ' + r.notes);
    /* Showing where a flow leads out to does not take that code away from the flow that it leads to. */
    const FIRST = {...copy(FLOW), parts: copy(FLOW).parts.filter(p => p.id !== 'db'), steps: copy(FLOW).steps.slice(0, 5)}, KEEP = {title: 'Keeping it', parts: copy(FLOW).parts.filter(p => /^(store|db)$/.test(p.id)), steps: [copy(FLOW).steps[5]]}, TWO = {title: 'Both', parts: [{id: 'first', name: 'First', flow: 'first'}, {id: 'keep', name: 'Keep', flow: 'keep'}], steps: [{from: 'first', to: 'keep', say: 'Hands it over'}]};
    o = nest({first: FIRST, keep: KEEP, top: TWO}, 'top'); same('leading out is shown inside', [o.problems, o.notes, o.steps.map(s => [D3(s.at), s.inside])], [[], [], [['desk.js', {from: [4]}]]]); o = nest({first: {...FIRST, parts: FIRST.parts.filter(p => p.id !== 'store'), steps: FIRST.steps.slice(0, 4)}, keep: KEEP, top: TWO}, 'top'); if (o.problems.length || !/does not show that\. Add .* there as a part/.test(o.notes.join())) wrong.push('the advice when it is not: ' + o.problems + o.notes);
    /* What both have, and neither does something in by itself, belongs to the one that goes on from it. */
    { const both = path.join(top, 'both'); fs.mkdirSync(path.join(both, DIR), {recursive: true}); fs.writeFileSync(path.join(both, 'a.js'), 'function start() { open(); }\nfunction open() { return 1; }\nfunction drive() { keep(); }\nfunction keep() { return 2; }\n'); const part = (id, ...code) => ({id, name: id, code: code.map(c => 'a.js#' + c)});
      for (const [k, v] of Object.entries({begin: {title: 'Start', parts: [part('go', 'start'), part('session', 'open')], steps: [{from: 'go', to: 'session', say: 'Opens it'}]}, work: {title: 'Work', parts: [part('task', 'open', 'drive'), part('store', 'keep')], steps: [{from: 'task', to: 'store', say: 'Keeps it'}]}, all: {title: 'All', parts: [{id: 'begin', name: 'Start', flow: 'begin'}, {id: 'work', name: 'Work', flow: 'work'}], steps: [{from: 'begin', to: 'work', say: 'Hands it over'}]}})) fs.writeFileSync(path.join(both, DIR, k + '.json'), JSON.stringify(v));
      const {data: B} = await map(both, 'both'), a = readDiagrams(both, B).find(r => r.key === 'all'); same('code that neither does something in', [a.problems, a.notes, a.steps.map(s => s.inside)], [[], [], [{from: [0]}]]); fs.rmSync(both, {recursive: true}); }
    tells('the same flow twice', {order: FLOW, top: turn(c => c.parts.push({id: 'again', name: 'Again', flow: 'order'}))}, /all code of the flow "order" is in other parts as well/); tells('a folder that has nothing of the flow', {order: FLOW, top: turn(c => c.parts[1].code = 'src/list.js')}, /nothing of the flow "order" is in the code/); o = nest({order: FLOW, top: turn(c => c.parts[1].code = 'src')}, 'top'); same('a service with a flow in it', [o.problems, o.parts[1].ids, o.steps.length], [[], ['src'], 3]);
    /* The map of it: each level has its own parts, and code that is on two levels keeps a name of its own on each. */
    { const code = read('mask.js'), i = code.indexOf('const levelOf'), j = code.indexOf('/* A part put together'), all = {...data, diagrams: null, model: null, edges: data.edges}, box = {words: (n, w) => n + ' ' + w, upper: s => s, DRAWN: {}, ASPECT: 1, console}; vm.createContext(box); vm.runInContext(read('states.js') + read('sequences.js') + read('timeline.js'), box); vm.runInContext(code.slice(i, j) + code.slice(code.indexOf('const bare ='), code.indexOf('const partHolding')), box);
      nest({order: FLOW, mid: {...copy(TOP), parts: [...copy(TOP).parts, {id: 'desk', name: 'Desk', code: 'src/desk.js#place'}], steps: [...TOP.steps, {from: 'desk', to: 'order', say: 'Asks'}]}, top: {...copy(TOP), parts: copy(TOP).parts.map(p => p.id === 'order' ? {...p, flow: 'mid'} : p)}}); all.diagrams = readDiagrams(top, data); same('three levels fit', all.diagrams.map(d => [d.key, d.problems, d.deep]), [['mid', [], 2], ['order', [], 1], ['top', [], 3]]);
      const m = box.maskData(all, all.diagrams[2]), ids = m.nodes.map(n => n.id), twice = m.nodes.filter(n => n.real === 'src/desk.js#place'); same('names used once', new Set(ids).size, ids.length); same('levels', m.nodes.filter(n => n.inflow).map(n => n.inflow.key), ['top', 'mid', 'order']); same('code on two levels', twice.map(n => n.id), ['src/desk.js#place', 'src/desk.js#place (2)']); if (m.nodes.some(n => n.parent !== null && !ids.includes(n.parent))) wrong.push('a part without a place'); }
    fs.rmSync(path.join(top, DIR), {recursive: true}); tell('flows inside the parts of a flow', wrong);
    /* The server for an AI, as an AI tool starts it: old and new ways to say hello, and a flow that is only saved when all of it is proven. */
    wrong = []; const child = spawn(process.execPath, [path.join(__dirname, 'overfly.js'), '--mcp', top], {stdio: ['pipe', 'pipe', 'ignore']}), got = new Map(), waits = new Map(); let rest = '', no = 0; child.stdout.setEncoding('utf8');
    child.stdout.on('data', b => { const l = (rest + b).split('\n'); rest = l.pop(); for (const x of l) { let m; try { m = JSON.parse(x); } catch { wrong.push('not a message: ' + x.slice(0, 80)); continue; } (waits.get(m.id) || (v => got.set(m.id, v)))(m); } }); const ended = new Promise(ok => child.on('close', ok));
    const ask = (method, params, raw) => { const id = raw ? null : ++no, p = Promise.race([new Promise(ok => waits.set(id, ok)), new Promise((_, bad) => setTimeout(() => bad(new Error('no answer to ' + method)), 30000).unref())]); child.stdin.write((raw || JSON.stringify({jsonrpc: '2.0', id, method, params})) + '\n'); return p; }, tool = async (name, args) => { const {result} = await ask('tools/call', {name, arguments: args}); return (result.isError ? 'NO ' : '') + result.content[0].text; }, meta = v => ({_meta: {'io.modelcontextprotocol/protocolVersion': v, 'io.modelcontextprotocol/clientCapabilities': {}}});
    const says2 = (what, text, want) => { if (!want.test(text)) wrong.push(`${what}: ${String(text).slice(0, 300)}, expected ${want}`); };
    try {
      same('an older client', (await ask('initialize', {protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {name: 't', version: '1'}})).result.protocolVersion, '2025-06-18'); child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n'); const {result: hello} = await ask('server/discover', meta('2026-07-28')); same('a new client', [hello.resultType, hello.supportedVersions[0], hello.capabilities], ['complete', '2026-07-28', {tools: {}}]);
      const {result: list} = await ask('tools/list', meta('2026-07-28')); same('the list of tools', [list.resultType, list.cacheScope, list.tools.length > 5, list.tools.every(t => t.inputSchema.type === 'object')], ['complete', 'public', true, true]); same('a version of later', (await ask('tools/list', meta('2030-01-01'))).error.code, -32022); same('no such method', (await ask('nothing', {})).error.code, -32601); same('no such tool', (await ask('tools/call', {name: 'constructor', arguments: {}})).error.code, -32602); same('not JSON', (await ask('', {}, '{oops')).error.code, -32700);
      says2('find_code', await tool('find_code', {query: 'POST /orders'}), /^src\/server\.js.*answers to endpoint POST \/orders/); says2('find a table', await tool('find_code', {query: 'orders'}), /table orders/); says2('read_code', await tool('read_code', {code: 'src/desk.js#place'}), /4\t  const sum = price\(cart\);/); says2('get_links', await tool('get_links', {code: 'src/desk.js#place'}), /line 4 {2}calls src\/price\.js#price\n {2}line 5 .*think\n {2}line 6 .*keep/); says2('a path', await tool('find_path', {from: 'src/desk.js', to: 'table orders'}), /^Proven, over 3 links/); says2('no path', await tool('find_path', {from: 'src/button.js', to: 'src/desk.js'}), /^Not proven/); says2('no such code', await tool('read_code', {code: '../../etc/passwd'}), /^NO /); says2('no words', await tool('find_code', {}), /^NO /); says2('the overview', await tool('project_overview', {}), /POST \/orders[^]*orders/);
      const bad1 = copy(FLOW); bad1.steps.push({from: 'price', to: 'db', say: 'Invented'}); says2('an invented step', await tool('save_flow', {name: 'order', ...bad1}), /^(?![^]*(\' \+|\+ \'))NO Nothing was saved[^]*REFUSED step 8/); if (fs.existsSync(path.join(top, DIR))) wrong.push('a refused flow was saved'); says2('only a look', await tool('save_flow', {name: 'order', ...FLOW, dry_run: true}), /^The code proves every step/); if (fs.existsSync(path.join(top, DIR))) wrong.push('a dry run was saved');
      says2('a name with a path', await tool('save_flow', {name: '../order', ...FLOW}), /^NO /); says2('a flow that fits', await tool('save_flow', {name: 'order', ...FLOW}), /^Saved in \.overfly\/diagrams\/order\.json/); says2('the same name again', await tool('save_flow', {name: 'order', ...FLOW}), /^NO There is a flow/); same('what was saved', JSON.parse(fs.readFileSync(path.join(top, DIR, 'order.json'), 'utf8')), kept);
      says2('an overview', await tool('save_flow', {name: 'top', ...TOP}), /^Saved in [^]*step 1 of the flow it leads to[^]*step 6 of the flow in it/); says2('without the flow inside', await tool('save_flow', {name: 'top2', ...turn(c => c.parts[1].flow = 'nothing')}), /^NO [^]*no flow "nothing"/); says2('the overview names it', await tool('project_overview', {}), /top {2}"The shop" {2}fits the code {2}holds order/);
      const less = copy(FLOW); less.parts = less.parts.filter(p => p.id !== 'desk'); less.steps = [{from: 'store', to: 'db', say: 'One row'}]; less.parts = less.parts.filter(p => /store|db/.test(p.id)); says2('a change of a flow inside', await tool('save_flow', {name: 'order', ...less, replace: true}), /It is inside the flow "top", which now has something to repair: step 1/); await tool('save_flow', {name: 'order', ...FLOW, replace: true});
      put('src/desk.js', SHOP['src/desk.js'].replace('price(cart)', '2')); says2('after the code changed', await tool('get_flow', {name: 'order'}), /repair: step 2/); child.stdin.end(); same('the end', await ended, 0);
    } catch (e) { wrong.push(e.message); child.kill(); } put('src/desk.js', SHOP['src/desk.js']);
    tell('building a flow with an AI (MCP)', wrong);
    /* What was too easy and what was missed when an AI first used this on a real program: records, closures, and names over a bridge. */
    wrong = []; const far1 = path.join(top, 'far'), rs = (f, t) => { fs.mkdirSync(path.dirname(path.join(far1, f)), {recursive: true}); fs.writeFileSync(path.join(far1, f), t); };
    for (const f in DAEMON) rs(f, DAEMON[f]); const {data: D2} = await map(far1, 'daemon'), ASK = 'core/src/agent.rs#Daemon.ask', two = (a, b, more, choose) => check({title: 'x', parts: [{id: 'a', name: 'A', code: a}, {id: 'b', name: 'B', code: b}], steps: [{from: 'a', to: 'b', say: 'Does it', ...more}]}, D2, undefined, {choose}), step = (what, d, want) => { const got = d.steps[0] ? `${d.steps[0].does} ${d.steps[0].goal}` : d.problems.join(); if (!want.test(got)) wrong.push(`${what}: ${got}, expected ${want}`); };
    step('filling in a record', two(ASK, 'core/src/index.rs', {at: ASK, line: 7}), /agent\.rs:7 only builds a NewPlan/); step('a call inside a closure', two(ASK, 'core/src/index.rs', {at: ASK, line: 8}), /^calls core\/src\/index\.rs#Index\.propose$/); step('the same with impl Fn', two(ASK, 'core/src/index.rs#Index.count'), /^calls .*Index\.count$/);
    step('a name that is given again', two('core/src/agent.rs#Daemon.again', 'core/src/index.rs'), /agent\.rs:12 .*best guess/); step('a guess on the line that was named', two('core/src/agent.rs#Daemon.again', 'core/src/index.rs', {line: 12}), /agent\.rs:12 .*Index\.propose, but that is only a best guess/);
    step('several places', two(ASK, 'core/src/index.rs', {}, true), /2 places could prove it: .*agent\.rs:8 calls Index\.propose; .*agent\.rs:9 calls Index\.count/); const loose = two(ASK, 'core/src/index.rs'); if (!loose.steps.length || !/2 places could prove it.*first was taken/.test(loose.notes.join())) wrong.push('by hand, several places are only something to look at: ' + loose.notes);
    step('from the window to its program', two('ui/bar.ts#ask', 'ui/src-tauri/src/main.rs'), /^asks ui\/src-tauri\/src\/main\.rs#ask$/); step('a request by its name', two('ui/src-tauri/src/main.rs', 'core/src/agent.rs#AgentAsk.answer'), /^asks core\/src\/agent\.rs#AgentAsk\.answer$/); step('the same words, not sent', two('ui/bar.ts#title', 'core/src/agent.rs#AgentAsk.answer'), /no link in the code/);
    step('a constructor that does something', two('ui/make.ts#start', 'ui/make.ts#Mailer'), /^builds .*#Mailer$/); step('through that constructor', two('ui/make.ts#start', 'ui/make.ts#post'), /^calls .*#post$/); step('a constructor that only keeps', two('ui/make.ts#start', 'ui/make.ts#Letter'), /only builds a Letter/);
    tell('what proves a step in Rust, and what only looks like it', wrong);
    /* A window with a promise in between, a bridge, a daemon, two tables with one name, and a flow whose proof is gone. */
    wrong = []; const far2 = path.join(top, 'far2'), app = (f, t) => { fs.mkdirSync(path.dirname(path.join(far2, f)), {recursive: true}); fs.writeFileSync(path.join(far2, f), t); }; for (const f in WINDOW) app(f, WINDOW[f]); let D4 = (await map(far2, 'window')).data;
    const pair = (a, b, more, choose, ...rest) => check({title: 'x', parts: [{id: 'a', name: 'A', code: a}, {id: 'b', name: 'B', code: b}], steps: [...rest, {from: 'a', to: 'b', say: 'Does it', ...more}]}, D4, undefined, {choose}), last = (what, d, want) => { const x = d.steps[d.steps.length - 1], got = d.refused.length || !x ? d.problems.join() : `${x.how} ${x.does} ${x.goal}`; if (!want.test(got)) wrong.push(`${what}: ${got}, expected ${want}`); };
    last('over useContext to the promise', pair('ui/Bar.tsx', 'ui/backend.tsx', {line: 4}), /^direct calls ui\/backend\.tsx#Backend\.ask$/); last('to the one that carries it out, and only its lines', pair('ui/Bar.tsx', 'tauri/src/main.rs#ask'), /^through asks tauri\/src\/main\.rs#ask$/); last('not over the lines of its neighbor', pair('ui/Bar.tsx', 'tauri/src/main.rs#call'), /no link in the code/);
    last('one of two names', pair('ui/Card.tsx', 'core/src/agent.rs#PlansApprove.answer'), /^direct asks .*PlansApprove\.answer$/); last('a function that comes to a socket', pair('tauri/src/daemon.rs#ask', 'core/src/agent.rs#AgentAsk.answer'), /^direct asks .*AgentAsk\.answer$/); last('a function that only makes words', pair('ui/Bar.tsx#label', 'core/src/agent.rs#AgentAsk.answer'), /no link in the code/);
    last('a field with the name of a method', pair('core/src/agent.rs#Handle.log', 'core/src/index.rs#Index.log_change'), /^direct calls .*Index\.log_change$/); last('over a function in the same part', pair('core/src/agent.rs', 'core/src/index.rs', {at: 'core/src/agent.rs#Handle.go', line: 21}), /^through calls .*Index\.log_change$/);
    last('one of two that could run', pair('ui/two.ts#use', 'ui/two.ts#A'), /promise that 2 pieces of code carry out/); last('the answer, though there are other links', pair('core/src/index.rs', 'core/src/agent.rs', {answer: true}, true, {from: 'b', to: 'a', say: 'Asks', at: 'core/src/agent.rs#Handle.log', line: 18}), /^answer /); last('an answer to nothing', pair('core/src/index.rs', 'core/src/agent.rs', {answer: true}), /nothing it can be the answer to/);
    last('two tables with one name', pair('core/src/index.rs', 'table plans'), /can be 2 tables: table plans in core\/src\/index\.rs, table plans in finance\/plans\.ts/); last('the right one', pair('core/src/index.rs', 'table plans in core/src/index.rs'), /^direct writes table t:core:plans$/); last('not the other one', pair('core/src/index.rs', 'table plans in finance/plans.ts'), /no link in the code/);
    const saved = pair('core/src/agent.rs', 'core/src/index.rs', {at: 'core/src/agent.rs#Handle.log', line: 18}); writeDiagram(far2, 'log', saved); const again = async (what, change, want) => { app('core/src/agent.rs', change(WINDOW['core/src/agent.rs'])); const [r] = readDiagrams(far2, (await map(far2, 'window')).data); if (!want.test(r.problems.join() || 'fine ' + r.steps[0].line)) wrong.push(`${what}: ${r.problems.join() || 'fine ' + r.steps[0].line}, expected ${want}`); };
    await again('lines above it', t => '// new\n' + t, /^fine 19$/); await again('the call is gone, another function still leads there', t => t.replace('index.log_change(new)', 'drop(index)'), /was its proof when the flow was saved.*that is gone/); await again('the line is there and does something else', t => t.replace('pub struct Handle { core: Arc<Core> }', 'pub struct Handle { core: Other }'), /best guess|leads to it|gone/);
    tell('a flow from a window over a bridge to a daemon', wrong);
    /* Decisions, loops, work at the same time and ends: each is a line of the code, and only what runs after an answer can follow it. */
    wrong = []; const far3 = path.join(top, 'logic'), lg = (f, t) => { fs.mkdirSync(path.dirname(path.join(far3, f)), {recursive: true}); fs.writeFileSync(path.join(far3, f), t); };
    lg('till.js', TILL); lg('till.py', 'def pay(cart):\n    if not cart:\n        return refuse(cart)\n    for one in cart:\n        count(one)\n    return thank(cart)\ndef refuse(cart):\n    return 0\ndef count(one):\n    return one\ndef thank(cart):\n    return 1\n');
    const {data: D7} = await map(far3, 'till'), PAY = 'till.js#pay', at = (id, kind, line, more) => ({id, name: id, kind, code: PAY, line, ...more}), fn = id => ({id, name: id, code: 'till.js#' + id});
    const ROAD = {title: 'Paying', parts: [fn('pay'), at('full', 'decision', 2, {opposite: true}), at('no', 'end', 2), at('all', 'loop', 3), fn('count'), at('both', 'parallel', 6), fn('mail'), fn('pack'), at('sure', 'decision', 7), fn('ship'), fn('sorry'), at('end', 'end', 12)],
      steps: [{from: 'pay', to: 'full', say: 'Looks'}, {from: 'full', to: 'no', when: 'no'}, {from: 'full', to: 'all', when: 'yes'}, {from: 'all', to: 'count', when: 'each', say: 'Adds it'}, {from: 'all', to: 'both', when: 'done'}, {from: 'both', to: 'mail', say: 'Writes'}, {from: 'both', to: 'pack', say: 'Packs'}, {from: 'both', to: 'sure', when: 'done'}, {from: 'pay', to: 'ship', say: 'Sends'}, {from: 'sure', to: 'sorry', when: 'fails', say: 'Says so'}, {from: 'sorry', to: 'end', say: 'Then'}]};
    const road1 = c => check({...c, key: 'x', file: 'x'}, D7), good = road1(ROAD); same('the road', good.problems, []); same('what each is', good.parts.filter(p => p.logic).map(p => [p.id, p.logic.type, p.logic.line, p.logic.text].join(' ')), ['full decision 2 !cart.length', 'no end 2 return refuse(cart);', 'all loop 3 for (const one of cart)', 'both parallel 6 Promise.all([mail(cart), pack(cart)])', 'sure decision 7 catch (e)', 'end end 12 return cart;']);
    same('the proof', good.steps.map(s => [s.how, s.when || '-', s.line].join(' ')), ['holds - 2', 'reach no 2', 'reach yes 3', 'direct each 4', 'reach done 6', 'direct - 6', 'direct - 6', 'reach done 7', 'direct - 8', 'direct fails 10', 'answer - 12']);
    const not = (what, change, want) => { const c = copy(ROAD); change(c); const r = road1(c); if (!r.problems.some(p => want.test(p))) wrong.push(`${what}: ${JSON.stringify(r.problems)}, expected ${want}`); };
    not('a decision that is not there', c => c.parts[1].line = 4, /no decision on line 4 .*There is: line 2/); not('no line', c => delete c.parts[1].line, /line/); not('a loop called a decision', c => Object.assign(c.parts[3], {kind: 'decision'}), /no decision on line 3/);
    not('the wrong answer', c => c.steps[2].when = 'no', /line 3 /); not('no answer', c => delete c.steps[2].when, /when/); not('an answer it does not have', c => c.steps[9].when = 'maybe', /works.*fails/); not('what runs for the other answer', c => c.steps[9].when = 'works', /line 10/);
    not('on after an end', c => c.steps.push({from: 'no', to: 'count', say: 'More'}), /nothing comes after/); not('"when" on a plain part', c => c.steps[0].when = 'yes', /no decision, loop or parallel/); not('back up the road', c => c.steps.push({from: 'all', to: 'full', when: 'done'}), /comes before/);
    const py = road1({title: 'x', parts: [{id: 'a', name: 'a', kind: 'decision', code: 'till.py#pay', line: 2}, {id: 'l', name: 'l', kind: 'loop', code: 'till.py#pay', line: 4}, {id: 'c', name: 'c', code: 'till.py#count'}, {id: 'r', name: 'r', code: 'till.py#refuse'}], steps: [{from: 'a', to: 'r', when: 'yes'}, {from: 'a', to: 'l', when: 'no'}, {from: 'l', to: 'c', when: 'each'}]}); same('the same in Python', py.problems, []);
    /* The saved file finds a line that moved, and tells when the condition is another one. */
    writeDiagram(far3, 'road', good); lg('till.js', '\n\n' + TILL); const {data: D8} = await map(far3, 'till'), [moved] = readDiagrams(far3, D8); same('a condition that moved', [moved.problems, moved.parts.find(p => p.id === 'full').logic.line, moved.steps.some(s => s.changed)], [[], 4, false]);
    lg('till.js', TILL.replace('!cart.length', 'cart.closed')); const {data: D9} = await map(far3, 'till'), [other] = readDiagrams(far3, D9); if (![...other.problems, ...other.notes].some(t => /full|step 1/.test(t)) && !other.steps.some(s => s.changed)) wrong.push('a condition that became another one was not told');
    tell('decisions, loops and ends in a drawn flow', wrong);
    /* A person who acts, work that is picked up later, a loop that goes round, a wait that another ends, and what it comes to. */
    wrong = []; const far4 = path.join(top, 'desk'); for (const f in DESK) { fs.mkdirSync(far4, {recursive: true}); fs.writeFileSync(path.join(far4, f), DESK[f]); }
    const {data: D10} = await map(far4, 'desk'), ROUND = 'work.ts#round', lo = (id, kind, line, more) => ({id, name: id, kind, code: ROUND, line, ...more}), co = (id, code) => ({id, name: id, code: code || 'work.ts#' + id});
    /* What the map will know of a message that is sent to a line that waits. */
    D10.edges.push({from: 'desk.ts#answer', to: ROUND, kind: 'calls', confidence: 'resolved', sites: [{line: 6, toLine: 11}]});
    const JOB = {title: 'A job', parts: [{id: 'owner', name: 'Owner', kind: 'person'}, co('jobs', 'ui.tsx#Jobs'), co('done', 'ui.tsx#Finished'), co('desk', ['desk.ts#start', 'desk.ts#approve', 'desk.ts#merge']), co('answer', 'desk.ts#answer'), co('table', 'table jobs'), co('round'), lo('all', 'loop', 4), co('idle'), co('look'), lo('bad', 'decision', 8), lo('good', 'decision', 10), lo('passed', 'outcome', 10, {value: 'passed'}), lo('failed', 'outcome', 10, {value: "'failed'"}), lo('held', 'wait', 11), co('keep')],
      steps: [{from: 'owner', to: 'jobs', say: 'Presses start'}, {from: 'jobs', to: 'desk', say: 'Asks', line: 4}, {from: 'desk', to: 'table', say: 'Puts it aside'}, {from: 'table', to: 'round', say: 'Is picked up'}, {from: 'round', to: 'all', say: 'Goes over them'}, {from: 'all', to: 'look', when: 'each', say: 'Reads'}, {from: 'look', to: 'bad', say: 'Any good?'}, {from: 'bad', to: 'all', when: 'yes', say: 'Again'}, {from: 'bad', to: 'good', when: 'no'},
        {from: 'good', to: 'passed', when: 'yes'}, {from: 'good', to: 'failed', when: 'no'}, {from: 'passed', to: 'held', say: 'Then'}, {from: 'answer', to: 'held', say: 'The owner answers', later: true}, {from: 'held', to: 'keep', say: 'Goes on'}, {from: 'keep', to: 'all', say: 'And again'}, {from: 'done', to: 'owner', say: 'Merge it?', later: true}, {from: 'owner', to: 'done', say: 'Yes'}, {from: 'done', to: 'desk', say: 'Merges', line: 8}, {from: 'round', to: 'idle', say: 'Rests'}]};
    const job1 = c => check({...c, key: 'x', file: 'x'}, D10, undefined, {choose: true}), jr = job1(JOB); same('the job', jr.problems, []); same('its proof', jr.steps.map(s => [s.how, s.line, s.later ? 'later' : '-'].join(' ')), ['enter 4 -', 'direct 4 -', 'direct 3 -', 'picks 5 -', 'holds 4 -', 'direct 7 -', 'answer 8 -', 'round 4 -', 'reach 10 -', 'reach 10 -', 'reach 10 -', 'reach 11 -', 'wakes 6 later', 'direct 12 -', 'round 4 -', 'asks 8 later', 'enter 8 -', 'direct 8 -', 'direct 6 -']); same('nothing to look at', jr.notes.filter(n => !/stands above|"done"$/.test(n)), []);
    const bad2 = (what, change, want, notes) => { const c = copy(JOB); change(c); const r = job1(c), l = notes ? r.notes : r.problems; if (!l.some(p => want.test(p))) wrong.push(`${what}: ${JSON.stringify(l)}, expected ${want}`); }, more = (c, id, s, code) => { c.parts.push(co(id, code)); c.steps.push(s); };
    bad2('a person where nobody presses anything', c => more(c, 'plain', {from: 'owner', to: 'plain', say: 'Presses'}, 'ui.tsx#Plain'), /takes in what a person does/); bad2('a person with code', c => c.parts[0].code = 'ui.tsx', /a person has no code/); bad2('a page that loads is no person', c => c.steps[0].line = 3, /line 3 does not take in/); bad2('asked by code that shows nothing', c => c.steps.push({from: 'keep', to: 'owner', say: 'Asks'}), /asks a person to do something/);
    bad2('picked up by code that does not read it', c => c.steps.push({from: 'table', to: 'keep', say: 'Reads'}), /in part "keep" reads "table"/); bad2('round after the way out', c => { more(c, 'finish', {from: 'round', to: 'finish', say: 'Ends'}); c.steps.push({from: 'finish', to: 'all', say: 'Again'}); }, /after line 13, .*does not start again/);
    bad2('"later" in the same run', c => c.steps[5].later = true, /code of step \d+ comes to round by itself/); bad2('two outcomes on a line', c => delete c.parts[12].value, /line 10 has 2 outcomes.*passed.*failed/); bad2('an outcome that is not there', c => c.parts[12].value = 'maybe', /no outcome on line 10 .*"maybe"/); bad2('a wait that this message does not end', c => { c.parts.find(p => p.id === 'held').line = 5; }, /no wait on line 5/);
    bad2('a loop that seems to end', c => c.steps.splice(14, 1) && c.steps.splice(7, 1), /goes round again/, true); bad2('answers that lead nowhere', c => c.steps = c.steps.filter(s => s.from !== 'good'), /no step leaves "good", so its answers "yes", "no" lead nowhere/, true); bad2('a question that hangs on the wrong part', c => c.steps[6].from = 'round', /"bad" asks about what "look" gives \(line 7\)/, true); bad2('a second moment that is not told', c => delete c.steps[15].later && c.steps.splice(15, 2), /leads to "done"\. When it happens at another time/, true);
    writeDiagram(far4, 'job', jr); const kept4 = readDiagrams(far4, D10)[0]; same('as it was saved', [kept4.problems, kept4.steps.map(s => s.how), kept4.steps.filter(s => s.later).length], [[], jr.steps.map(s => s.how), 2]);
    tell('people, waits, rounds, outcomes and other moments in a drawn flow', wrong);
    /* What a flow leaves out: rows, requests and the other way of a decision. It has to be said why, and what is new later is told. */
    wrong = []; const loop9 = path.join(top, 'loop9'), files9 = {'y.ts': "import {db} from './db';\nexport function a(n: number) { db.run('UPDATE one SET n = ?', n); }\nexport function b(n: number) { db.run('UPDATE two SET n = ?', n); }\nexport function c(n: number) { db.run('UPDATE three SET n = ?', n); }\n", 'x.ts': "import {a, b, c} from './y';\nexport function go(list: number[]) {\n  for (const n of list) {\n    if (n === 1) {\n      a(n);\n    } else if (n === 2) {\n      b(n);\n    }\n  }\n  c(0);\n}\n"}; fs.mkdirSync(loop9, {recursive: true}); for (const f in files9) fs.writeFileSync(path.join(loop9, f), files9[f]);
    const LO = (await map(loop9, 'loop9')).data; await require('./diagrams.js').ready(LO); const behind = check({title: 'Numbers', parts: [{id: 'go', name: 'Go', code: 'x.ts#go'}, {id: 'one', name: 'One', code: 'y.ts#a'}, {id: 'two', name: 'Two', code: 'y.ts#b'}], steps: [{from: 'go', to: 'one', say: 'Keeps one'}, {from: 'go', to: 'two', say: 'Keeps two'}]}, LO, undefined, {choose: true}), c9 = (behind.left || []).find(x => /> c$/.test(x.what)); if (!c9 || c9.when) wrong.push('what comes behind a loop has no condition of a decision inside it: ' + JSON.stringify(behind.left) + behind.problems);
    const far9 = path.join(top, 'far9'), desk = (f, t) => { fs.mkdirSync(path.dirname(path.join(far9, f)), {recursive: true}); fs.writeFileSync(path.join(far9, f), t); }; for (const f in LEAVES) desk(f, LEAVES[f]); let D5 = (await map(far9, 'leaves')).data; await require('./diagrams.js').ready(D5);
    const ASK5 = 'core/src/agent.rs#Agent.ask', story = {title: 'A change is asked for', parts: [{id: 'agent', name: 'Agent', code: [ASK5, 'core/src/agent.rs#Agent.propose']}, {id: 'plans', name: 'Plans', code: 'table plans'}], steps: [{from: 'agent', to: 'agent', say: 'Makes a plan', code: 'core/src/agent.rs#Agent.propose'}, {from: 'agent', to: 'plans', say: 'Keeps the plan'}]};
    const told5 = (extra, choose = true) => check({...story, ...extra}, D5, undefined, {choose}), first = told5({}); same('what is left out', (first.left || []).map(x => x.what), [ASK5 + ' > Agent.count', ASK5 + ' > Agent.run_now']); if (!/when "needs_ok" \(line \d+\) is "no", calls Agent\.run_now, which writes table actions/.test(((first.left || [])[1] || {}).says)) wrong.push('the other way of a decision should say so: ' + JSON.stringify(first.left)); if (first.problems.length !== 2 || !first.problems.every(p => /^the flow leaves out/.test(p))) wrong.push('an AI has to answer for each: ' + first.problems);
    const why = [{what: [ASK5 + ' > Agent.run_now'], why: 'This is about changes that need an OK'}, {what: ASK5 + ' > Agent.count', why: 'Only counts how often it is used'}], fine = told5({left_out: why}); same('with reasons', [fine.problems, fine.notes, fine.left.map(x => !!x.why)], [[], [], [true, true]]); if (told5({left_out: [why[0], {...why[1], why: 'no'}]}).problems.length !== 1) wrong.push('a reason has to say something');
    if (!/explains what is not left out: "nothing"/.test(told5({left_out: [...why, {what: 'nothing', why: 'just to be sure'}]}).notes.join())) wrong.push('a reason for nothing should be told'); const hand = told5({}, false); if (hand.problems.length || !/also does 2 things/.test(hand.notes.join())) wrong.push('by hand it is only something to look at: ' + hand.problems + hand.notes);
    { const reads = check({...story, parts: [{id: 'agent', name: 'Agent', code: [ASK5, 'core/src/agent.rs#Agent.run_now', 'core/src/agent.rs#Agent.write_action']}, {id: 'look', name: 'Look', code: 'core/src/agent.rs#Agent.look'}, {id: 'log', name: 'Log', code: 'table actions'}], steps: [{from: 'agent', to: 'look', say: 'Looks'}, {from: 'agent', to: 'log', say: 'Keeps it', at: 'core/src/agent.rs#Agent.write_action', line: 14}]}, D5, undefined, {choose: true}); if (!reads.left || !reads.left.some(x => /what the flow wrote is read here: reads table actions/.test(x.says))) wrong.push('reading back what the flow wrote: ' + JSON.stringify([reads.left, reads.problems])); }
    writeDiagram(far9, 'ask', fine); same('kept', JSON.parse(fs.readFileSync(path.join(far9, DIR, 'ask.json'), 'utf8')).left_out, [...why].reverse().map(x => ({what: [].concat(x.what)[0], why: x.why}))); desk('core/src/agent.rs', '// a line more\n' + LEAVES['core/src/agent.rs'].replace('self.count();', 'self.count();\n        self.c.execute("INSERT INTO bills (id) VALUES (1)", []).unwrap();')); D5 = (await map(far9, 'leaves')).data; const [later] = readDiagrams(far9, D5); if (later.problems.length || !/also does something that the flow does not show.*table bills/.test(later.notes.join())) wrong.push('a new row should be told: ' + later.problems + later.notes);
    /* The sidebar opens with it. A list like this one is also kept for states, with other fields, and must not be read as that. */
    { const page = vm.createContext({DRAWN: {}, ASPECT: 1.5, rows: [], words: (n, one) => n + ' ' + one, bare: id => id.split('#').pop(), el: (tag, props, ...kids) => ({tag, ...props, kids, append(...k) { kids.push(...k); }})}); vm.runInContext(read('states.js') + "\nfunction part(body, name) { rows.push(name); }", page); page.flow = fine; page.life = {type: 'states', left: [{from: 'open', to: 'paid', path: 'a.js#pay', line: 3, at: 'a.js#pay'}]};
      try { vm.runInContext('statesLeft({append() {}}, flow)', page); same('a flow in the list of states', [...page.rows], []); vm.runInContext('statesLeft({append() {}}, life)', page); same('changes that a drawing of states leaves out', [...page.rows], ['Also in the code']); } catch (e) { wrong.push('the sidebar of a flow that leaves something out does not open: ' + e.message); } }
    tell('what a drawn flow leaves out', wrong);
    /* The layout on the page: parts apart from each other and inside, areas from left to right, and a way for each step that is not its own. */
    wrong = []; const code = read('mask.js'), piece = (a, b) => { const i = code.indexOf(a), j = code.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found in mask.js: ' + a); return code.slice(i, j); };
    const box = {ASPECT: 1.5, DRAWN: {}, handSpots: () => null, lerp: (a, b, t) => a + (b - a) * t}; vm.createContext(box); vm.runInContext(read('states.js') + read('sequences.js') + read('timeline.js'), box); vm.runInContext('var mask;\n' + piece('const partSize', '/* The map of one flow') + piece('function flowPlace', '/* ---- Drawing') + piece('function flowTracks', '/* Which steps are bright'), box);
    const many = {areas: ['A', 'B'], parts: Array.from({length: 16}, (_, i) => ({id: 'p' + i, area: i < 8 ? 'A' : 'B'})), steps: [...Array.from({length: 15}, (_, i) => ({from: 'p' + i, to: 'p' + (i + 1)})), {from: 'p12', to: 'p2'}, {from: 'p3', to: 'p3'}]};
    const L1 = {line: 1}, road = {areas: ['In', 'Work'], parts: [{id: 'a', area: 'In'}, {id: 'q', area: 'Work', kind: 'decision', logic: L1}, {id: 'no', area: 'Work', kind: 'end', logic: L1}, {id: 'r', area: 'Work', kind: 'loop', logic: L1}, {id: 'b', area: 'Work'}, {id: 'q2', area: 'Work', kind: 'decision', logic: L1}, {id: 'c', area: 'Work'}, {id: 'no2', area: 'Work', kind: 'end', logic: L1}], steps: [['a', 'q'], ['q', 'no'], ['q', 'r'], ['r', 'b'], ['r', 'q2'], ['q2', 'c'], ['q2', 'no2'], ['c', 'a']].map(([from, to]) => ({from, to}))};
    for (const [name, f] of [['the shop', d], ['one part', {areas: [], parts: [{id: 'a'}], steps: []}], ['many parts', many], ['a road with decisions', road]]) for (const [w, h] of [[1500, 900], [400, 900]]) {
      const kids = f.parts.map((part, seq) => ({part, seq})), n = {x: 0, y: 0, w, h, kids, inflow: f, lvl: {parts: new Map(kids.map(c => [c.part.id, c]))}}; box.flowPlace(n, w, h); for (const c of kids) { c.x = c.rx; c.y = c.ry; } const at = `${name}, ${w} by ${h}`;
      if (kids.some(c => !(c.x >= 0 && c.y >= 0 && c.x + c.w <= w + .01 && c.y + c.h <= h + .01))) wrong.push(at + ': a part sticks out'); if (kids.some(a => kids.some(b => a !== b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h))) wrong.push(at + ': two parts overlap');
      if (w > h && f.areas.length) { const mid = a => kids.filter(c => c.part.area === a).map(c => c.x); for (let i = 1; i < f.areas.length; i++) if (Math.max(...mid(f.areas[i - 1])) >= Math.min(...mid(f.areas[i]))) wrong.push(at + ': the areas are not from left to right'); }
      const ways = box.flowTracks(n); if (ways.length !== f.steps.length || ways.some(l => l.a === l.b && !l.pts) || ways.some(l => l.pts && l.pts.flat().some(v => !Number.isFinite(v)))) wrong.push(at + ': a step has no way');
      for (const l of ways) if (l.by === 'side') for (const c of kids) if (c !== l.a && c !== l.b) for (let i = 1; i < l.pts.length; i++) { const [p, q] = [l.pts[i - 1], l.pts[i]]; if (Math.min(p[0], q[0]) < c.x + c.w - .01 && Math.max(p[0], q[0]) > c.x + .01 && Math.min(p[1], q[1]) < c.y + c.h - .01 && Math.max(p[1], q[1]) > c.y + .01) wrong.push(at + `: step ${l.i + 1} runs through ${c.part.id}`); }
    }
  /* Messages in Rust: what is sent ends the wait of another, also when that waits for whichever comes first in a loop. */
  {
    const wrong = [], same = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) wrong.push(`${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); }, far11 = path.join(top, 'far11');
    for (const f in HELD) { fs.mkdirSync(path.dirname(path.join(far11, f)), {recursive: true}); fs.writeFileSync(path.join(far11, f), HELD[f]); } const {data: D11} = await map(far11, 'held'), IN = 'src/held.rs#', co = (id, code) => ({id, name: id, code: IN + (code || id)}), lo = (id, kind, fn, line) => ({id, name: id, kind, code: IN + fn, line}), SLEEP = 'tokio::time::sleep(Duration::from_secs(1))';
    const held = {key: 'held', file: 'x', title: 'A call is held', parts: [co('hold', 'Desk.hold'), lo('wait', 'wait', 'Desk.hold', 12), co('answer', 'Desk.answer'), co('go_on'), co('follow'), co('run_checks'), lo('loop', 'loop', 'follow', 20), lo('first', 'decision', 'follow', 21), co('keep'), co('tidy')],
      steps: [{from: 'hold', to: 'wait', say: 'Holds'}, {from: 'answer', to: 'wait', say: 'The owner answers', later: true}, {from: 'wait', to: 'go_on', say: 'Goes on'}, {from: 'follow', to: 'run_checks', say: 'Starts'}, {from: 'follow', to: 'loop', say: 'Follows'}, {from: 'loop', to: 'first', when: 'each'}, {from: 'run_checks', to: 'first', say: 'Is done'}, {from: 'first', to: 'keep', when: 'checked.recv()'}, {from: 'first', to: 'tidy', when: SLEEP}, {from: 'keep', to: 'loop', say: 'Again'}, {from: 'tidy', to: 'loop', say: 'Again'}]};
    const go = steps => check({...held, steps}, D11), good = go(held.steps); same('what is held', good.problems, []); same('its proof', good.steps.map(s => s.how + ' ' + s.line), ['holds 12', 'wakes 8', 'direct 13', 'direct 19', 'holds 20', 'reach 21', 'wakes 30', 'direct 22', 'direct 23', 'round 20', 'round 20']);
    for (const [what, step] of [['a message for another wait', {from: 'answer', to: 'first', say: 'x'}], ['the message of the checks does not end the hold', {from: 'run_checks', to: 'wait', say: 'x'}], ['the way out goes round', {from: 'first', to: 'loop', when: 'else', say: 'x'}]]) if (go([...held.steps, step]).problems.length !== 1) wrong.push(what + ' should be refused');
    tell('messages that end a wait, in a drawn flow', wrong);
    /* A request to a server of the project is one thing, not also something that was left out. */
    const far12 = path.join(top, 'far12'), WEB = {'web/package.json': '{"name": "web"}', 'web/api.ts': "export async function give(words: string) {\n  return fetch('http://daemon:4000/tasks', { method: 'POST', body: words });\n}\n", 'daemon/package.json': '{"name": "daemon", "dependencies": {"express": "5"}}', 'daemon/server.ts': "import express from 'express';\nconst app = express();\napp.post('/tasks', async function start(req, res) {\n  res.json(1);\n});\n"};
    for (const f in WEB) { fs.mkdirSync(path.dirname(path.join(far12, f)), {recursive: true}); fs.writeFileSync(path.join(far12, f), WEB[f]); } const {data: D12} = await map(far12, 'web'), sent = check({key: 'x', file: 'x', title: 'Sent', parts: [{id: 'a', name: 'A', code: 'web/api.ts#give'}, {id: 'b', name: 'B', code: 'daemon/server.ts'}], steps: [{from: 'a', to: 'b', say: 'Sends'}]}, D12, undefined, {choose: true});
    tell('a request that a step shows is not left out', sent.problems.length || sent.steps.length !== 1 || (sent.left || []).length ? [JSON.stringify([sent.problems, sent.left])] : []);
  }
    /* No two steps on one line: up and down between the same columns, and past a part in the same column. */
    const line2 = ways => { const segs = ways.flatMap(l => l.pts ? l.pts.slice(1).map((q, i) => ({i: l.i, p: l.pts[i], q})) : []).filter(s => Math.abs(s.p[0] - s.q[0]) < .01 && Math.abs(s.p[1] - s.q[1]) > 2); return segs.flatMap((s, i) => segs.slice(i + 1).filter(t => t.i !== s.i && Math.abs(t.p[0] - s.p[0]) < 2 && Math.min(Math.max(s.p[1], s.q[1]), Math.max(t.p[1], t.q[1])) - Math.max(Math.min(s.p[1], s.q[1]), Math.min(t.p[1], t.q[1])) > 3).map(t => `${s.i + 1} and ${t.i + 1}`)); };
    const lay = (parts, steps, areas = []) => { const f = {areas, parts, steps: steps.map(([from, to]) => ({from, to}))}, kids = parts.map((part, seq) => ({part, seq})), n = {x: 0, y: 0, w: 1100, h: 800, kids, inflow: f, lvl: {parts: new Map(kids.map(c => [c.part.id, c]))}}; box.flowPlace(n, 1100, 800); for (const c of kids) { c.x = c.rx; c.y = c.ry; } return box.flowTracks(n); }, six = ['A', 'B'].flatMap(area => [1, 2, 3].map(i => ({id: area + i, area})));
    same('up and down', line2(lay(six, [['A1', 'B3'], ['A2', 'A1'], ['A3', 'B1'], ['B2', 'A2']], ['A', 'B'])), []); same('past a part', line2(lay(six, [['A1', 'A3'], ['A3', 'A1'], ['A2', 'B2'], ['B1', 'B3'], ['A1', 'B1']], ['A', 'B'])), []);
    { const kid = (x, y) => ({x, y, w: 100, h: 60}), a = kid(0, 0), b = kid(300, 0), c = kid(300, 300), moved = box.flowApart([{i: 0, a, b, pts: [[100, 30], [300, 30]]}, {i: 1, a, b: c, far: true, pts: [[100, 30], [200, 30], [200, 330], [300, 330]]}], [a, b, c], 8).get(1); if (Math.abs(moved[0][1] - 30) < 6 || moved[0][1] !== moved[1][1] || moved[0][1] < 5 || moved[0][1] > 55 || moved[3][1] !== 330) wrong.push('a found way should leave beside the other: ' + JSON.stringify(moved)); }
    tell('where the parts and steps of a drawn flow stand', wrong);
  } finally { fs.rmSync(top, {recursive: true, force: true}); }
};
