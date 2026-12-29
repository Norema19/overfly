'use strict';
/* node test.js rust: which function a Rust call leads to, what tokio::select! decides, and who a channel wakes. */
const fs = require('fs'), os = require('os'), path = require('path'), {map} = require('./codemap.js'), logic = require('./logic.js');
const FILES = {
  'Cargo.toml': '[package]\nname = "desk"\n',
  'src/checks.rs': 'pub struct Checks { pub note: String }\npub fn run(checks: &mut Checks) -> bool { checks.note.is_empty() }\npub fn gates() -> Vec<String> { vec![] }\n',
  'src/control.rs': `use std::sync::{Arc, Mutex, MutexGuard};
#[derive(Default)]
pub struct Control { n: i64 }
impl Control { pub fn talk(&self) {} }
pub struct Other { n: i64 }
impl Other { pub fn talk(&self) {} }
pub struct Sessions { n: i64 }
impl Sessions {
    pub fn control(&self) -> Option<Arc<Control>> { None }
    pub fn other(&self) -> Option<Other> { None }
    pub fn need(&self) -> Result<Arc<Control>, Other> { Err(Other { n: 1 }) }
}
pub struct Index { n: i64 }
impl Index { pub fn begin(&self, id: i64) {} }
pub fn lock(index: &Mutex<Index>) -> Result<MutexGuard<'_, Index>, String> { index.lock().map_err(|_| String::new()) }
pub struct Pair { pub left: Control, pub right: Other }
pub fn three() -> Result<(Control, i64, Other), String> { Err(String::new()) }
pub trait Grip<T: ?Sized> { fn grip(&self) -> MutexGuard<'_, T>; }
impl<T: ?Sized> Grip<T> for Mutex<T> { fn grip(&self) -> MutexGuard<'_, T> { self.lock().unwrap() } }
pub struct Taken<'a>(MutexGuard<'a, Index>);
impl std::ops::Deref for Taken<'_> {
    type Target = Index;
    fn deref(&self) -> &Index { &self.0 }
}
pub struct Shared { index: Mutex<Index> }
pub struct Hand { n: i64 }
impl Hand { pub fn grip(&self) -> i64 { self.n } }
impl Shared { pub fn open(&self) -> Result<Taken<'_>, String> { Ok(Taken(self.index.lock().unwrap())) } }
pub fn held<T>(of: &Mutex<T>) -> MutexGuard<'_, T> { of.lock().unwrap() }
`,
  'src/daemon/mod.rs': 'pub mod coding;\n', 'src/daemon/coding/mod.rs': 'pub mod ship;\n', 'src/daemon/coding/ship.rs': 'pub async fn run_checks(id: i64) {}\n',
  'src/main.rs': `mod checks; mod control; mod daemon; mod wake; mod plot;
use std::sync::{Arc, Mutex};
use checks::Checks;
use control::{Control, Sessions, Index, lock, held};
fn module() { let mut checks = Checks { note: String::new() }; checks::run(&mut checks); }
fn module2() { let gates = checks::gates(); let checks = 3; }
fn some(s: &Sessions) { match s.control() { Some(control) => control.talk(), None => {} } }
fn iflet(s: &Sessions) { if let Some(control) = s.control() { control.talk(); } }
fn orelse(s: &Sessions) { let Ok(control) = s.need() else { return }; control.talk(); }
fn error(s: &Sessions) { if let Err(control) = s.need() { control.talk(); } }
fn arc() { let control = Arc::new(Control::default()); control.talk(); }
fn mutex() { let control = Arc::new(Mutex::new(Control::default())); control.lock().unwrap().talk(); }
fn context(s: &Sessions) -> anyhow::Result<()> { let control = s.control().with_context(|| "none")?; control.talk(); Ok(()) }
fn chosen(s: &Sessions) { let control = match s.control() { Some(c) => c, None => return }; control.talk(); }
fn twice(s: &Sessions) { let x = s.control().unwrap(); x.talk(); let x = s.other().unwrap(); x.talk(); }
fn hidden(s: &Sessions) { let x = s.control().unwrap(); for x in names() { x.talk(); } }
fn locked(index: &Mutex<Index>) -> Result<(), String> { lock(index)?.begin(1); Ok(()) }
fn generic(index: &Mutex<Index>) { held(index).begin(1); }
fn far() { tokio::spawn(crate::daemon::coding::ship::run_checks(1)); }
fn beside() { crate::plot::bend(1); }
fn passed() { plot::turn(1); }
fn beyond() { plot::bend::half(1); use crate::plot::bend; bend(2); }
fn unwrapped(control: Arc<Control>) { if let Ok(control) = Arc::try_unwrap(control) { control.talk(); } }
fn apart(e: Option<control::Pair>) { if let Some(control::Pair { left, right: mut one }) = e { left.talk(); one.talk(); } }
fn tuple() { let (a, _, c) = control::three().unwrap(); a.talk(); c.talk(); }
fn gripped(index: &Mutex<Index>) { index.grip().begin(1); }
fn guard(s: &control::Shared) -> Result<(), String> { s.open()?.begin(1); Ok(()) }
`,
  'src/plot.rs': 'mod bend;\nmod turn;\npub use self::turn::turn;\npub fn bend(n: i64) -> i64 { bend::half(n) }\n/* An input is not the function of that name. */\npub fn named(bend: i64) -> i64 { bend + 1 }\n', 'src/plot/bend.rs': 'pub fn half(n: i64) -> i64 { n / 2 }\n', 'src/plot/turn.rs': 'pub fn turn(n: i64) -> i64 { -n }\n',
  'src/wake.rs': `use std::sync::Arc;
use tokio::sync::{mpsc, oneshot, Notify};
pub struct Ship { checked: mpsc::Sender<i64> }
impl Ship {
    pub fn new(checked: mpsc::Sender<i64>) -> Self { Self { checked } }
    pub async fn done(&self, id: i64) { let _ = self.checked.send(id).await; }
}
pub struct Gate { wake: Arc<Notify>, stop: Notify }
impl Gate {
    fn mark(&self) { self.wake.notify_one(); }
    async fn rest(&self) { self.wake.notified().await; }
    async fn end(&self) { self.stop.notified().await; }
}
fn start() {
    let (sender, checked) = mpsc::channel::<i64>(8);
    let ship = Ship::new(sender.clone());
    tokio::spawn(follow(checked));
    let (a, b) = mpsc::channel::<i64>(8);
    push(a);
    tokio::spawn(drain(b));
    let (tx, rx) = oneshot::channel();
    answer(tx);
    tokio::spawn(hear(rx));
}
async fn follow(mut checked: mpsc::Receiver<i64>) {
    loop {
        tokio::select! {
            biased;
            Some(id) = checked.recv(), if id > 2 => { if id > 3 { go(id); } }
            () = tokio::time::sleep(PAUSE) => return,
        }
    }
}
async fn drain(mut rx: mpsc::Receiver<i64>) { while let Some(x) = rx.recv().await { go(x); } }
fn push(tx: mpsc::Sender<i64>) { let _ = tx.try_send(4); }
fn go(id: i64) {}
fn answer(tx: oneshot::Sender<i64>) { tx.send(1).ok(); }
async fn hear(rx: oneshot::Receiver<i64>) { let x = rx.await; }
#[cfg(test)]
mod tests { fn t() { let (tx, rx) = tokio::sync::mpsc::channel(1); super::follow(rx); super::push(tx); } }
`};
const CALLS = {module: 'Checks, run', module2: 'gates', some: 'Control.talk, Sessions.control', iflet: 'Control.talk, Sessions.control', orelse: 'Control.talk, Sessions.need', error: 'Sessions.need', arc: 'Control.talk', mutex: 'Control.talk', context: 'Control.talk, Sessions.control',
  chosen: 'Control.talk, Sessions.control', twice: 'Control.talk, Other.talk, Sessions.control, Sessions.other', hidden: 'Sessions.control', locked: 'Index.begin, lock', generic: 'Index.begin, held', far: 'run_checks', beside: 'bend', passed: 'turn', beyond: 'bend, half', unwrapped: 'Control.talk', apart: 'Control.talk, Other.talk', tuple: 'Control.talk, Other.talk, three', gripped: 'Index.begin, Mutex<T>.grip', guard: 'Index.begin, Shared.open'};
const SENDS = ['Gate.mark > Gate.rest:11', 'Ship.done > follow:29', 'answer > hear:38', 'push > drain:34'];

/* Functions in tables: rows in a macro, functions kept in a field, and names that a window sends. */
const TABLES = {'Cargo.toml': '[package]\nname = "hub"\nversion = "0.1.0"\n',
  'src/main.rs': 'mod asks;\nmod hub;\nmod listed;\nmod tools;\nmod twice;\nfn main() { let door = std::os::unix::net::UnixListener::bind("/tmp/x"); }\n',
  'src/asks.rs': `pub trait Ask { const NAME: &'static str; }
macro_rules! ask { ($kind:ident = $name:literal) => { pub struct $kind; impl Ask for $kind { const NAME: &'static str = $name; } }; }
ask!(PotStart = "pot.start");
ask!(PotStop = "pot.stop");
ask!(PotCount = "pot.count");
`,
  'src/listed.rs': `use crate::hub::Hub;
pub type Run = for<'a> fn(&'a Hub, i64) -> i64;
pub struct Entry { pub name: &'static str, run: Run }
impl Entry {
    pub const fn new(name: &'static str, run: Run) -> Self { Self { name, run } }
    pub fn run(&self, hub: &Hub) -> i64 { (self.run)(hub, 1) }
}
pub trait Replies { fn reply(hub: &Hub) -> i64; }
macro_rules! rows {
    ($of:path; $($kind:ident $(=> |$x:ident, $p:pat_param| $body:expr)?),* $(,)?) => { vec![] };
}
pub(crate) use rows;
`,
  'src/hub.rs': `use crate::asks::*;
use crate::listed::{rows, Entry, Replies};
pub struct Hub { rows: Vec<Entry> }
pub struct Handle<'a> { hub: &'a Hub }
impl<'a> Handle<'a> {
    fn start(&self, at: i64) -> i64 { at }
    fn stop(&self) -> i64 { 2 }
    fn unused(&self) -> i64 { 3 }
}
impl Hub {
    pub fn handle(&self) -> Handle<'_> { Handle { hub: self } }
    pub fn answer(&self) { for entry in &self.rows { entry.run(self); } }
}
impl Replies for PotCount {
    fn reply(hub: &Hub) -> i64 { 4 }
}
pub fn entries() -> Vec<Entry> {
    rows![Hub::handle;
        PotStart => |pots, params| pots.start(params),
        PotStop => |pots, _| { pots.stop() },
        PotCount,
    ]
}
`,
  'src/tools.rs': `use crate::hub::Hub;
pub type Work = fn(&Hub, i64) -> i64;
pub struct Tool { name: &'static str, work: Work }
impl Tool {
    pub const fn new(name: &'static str, work: Work) -> Self { Self { name, work } }
}
macro_rules! run { ($f:path) => { |hub, n| $f(hub, n) }; }
const FIRE: Tool = Tool::new("fire", run!(fire));
const PEEK: Tool = Tool::new("peek", peek);
static ALL: [&Tool; 2] = [&FIRE, &PEEK];
const OTHER: Work = other;
fn fire(hub: &Hub, n: i64) -> i64 { n }
fn peek(hub: &Hub, n: i64) -> i64 { n }
fn other(hub: &Hub, n: i64) -> i64 { n }
pub fn lookup(name: &str) -> Work { ALL.iter().find(|t| t.name == name).map_or(OTHER, |t| t.work) }
pub fn call(hub: &Hub, name: &str) -> i64 { lookup(name)(hub, 1) }
#[cfg(test)]
mod tests { fn door() { let door = std::os::unix::net::UnixListener::bind("/tmp/y"); } }
pub fn knock() { let s = std::os::unix::net::UnixStream::connect("/tmp/x"); }
`,
  'src/twice.rs': `pub type Step = fn(i64) -> i64;
pub struct Up { go: Step }
pub struct Down { go: Step }
fn more(n: i64) -> i64 { n + 1 }
fn less(n: i64) -> i64 { n - 1 }
pub fn up() -> Up { Up { go: more } }
pub fn down() -> Down { Down { go: less } }
impl Up {
    fn climb(&self) -> i64 { (self.go)(1) }
}
`,
  'web/app.ts': `import { invoke } from '@tauri-apps/api/core';
const call = (name: string) => invoke('pass', { name });
export function start() { return call('pot.start'); }
export function count() { return call('pot.count'); }
`,
  'web/Pot.tsx': `import { useState, useCallback } from 'react';
import { sendNamed, type Reach } from './send';
type Act = (name: string, params: object) => Promise<unknown>;
function Row({ act, label }: { act: Act; label: (name: string) => string }) {
  return <button onClick={() => void act('pot.stop', {})}>{label('pot.count')}</button>;
}
export function Pot({ reach, id }: { reach: Reach; id: number }) {
  const act = useCallback(async (name: string, params: object) => sendNamed(reach, name, { id, ...params }), [id]);
  const label = (name: string) => name.toUpperCase();
  if (id < 0) return <><b>none</b></>;
  return <div title={label('pot.start')}><button onClick={() => void act('pot.start', {})}>Again</button><Row act={act} label={label} /></div>;
}
`,
  'web/plain.tsx': `export default function () { const [one] = [1]; return <><React.Fragment key="a" /><a:b /></>; }
`,
  'web/send.ts': `export interface Reach { call(name: string): Promise<unknown> }
export function sendNamed(reach: Reach, name: string, params: object = {}) {
  return (reach as { call(name: string, params: object): Promise<unknown> }).call(name, params);
}
`};
const ASKS = ['Entry.run > Handle<\'a>.start: pot.start', 'Entry.run > Handle<\'a>.stop: pot.stop', 'Entry.run > PotCount.reply: pot.count', 'Up.climb > less: a function in the table ?', 'Up.climb > more: a function in the table ?',
  'call > fire: fire', 'call > other: a function in the table', 'call > peek: peek', 'count > PotCount.reply: pot.count', 'Pot > Handle<\'a>.start: pot.start', 'Row > Handle<\'a>.stop: pot.stop', 'knock > main: a Unix socket ?', 'start > Handle<\'a>.start: pot.start'];

module.exports = async () => {
  let failed = 0; const tell = (what, wrong) => { console.log(`${wrong.length ? 'FAIL' : 'ok  '} Rust, ${what}`); if (wrong.length) { failed++; wrong.forEach(w => console.log('     ' + w)); } }, top = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-')), bare = id => id.split('#')[1];
  try {
    for (const f in FILES) { fs.mkdirSync(path.dirname(path.join(top, f)), {recursive: true}); fs.writeFileSync(path.join(top, f), FILES[f]); }
    const {edges} = (await map(top)).data, sure = edges.filter(e => e.confidence === 'resolved'); let wrong = [];
    for (const f in CALLS) { const got = sure.filter(e => e.kind === 'calls' && e.from === 'src/main.rs#' + f).map(e => bare(e.to)).sort().join(', '); if (got !== CALLS[f]) wrong.push(`${f} leads to ${got || 'nothing'}, expected ${CALLS[f]}`); } wrong.push(...edges.filter(e => e.kind === 'references' && e.from === 'src/plot.rs#named').map(e => 'an input leads to ' + e.to)); tell('which function a call leads to', wrong);
    const sent = edges.filter(e => e.kind === 'sends').map(e => `${bare(e.from)} > ${bare(e.to)}:${e.sites[0].toLine}${e.confidence === 'resolved' ? '' : ' ?'}`).sort(); tell('who a channel or a notify wakes', JSON.stringify(sent) === JSON.stringify(SENDS) ? [] : ['got ' + sent.join(', ')]);
    const shop = path.join(top, 'shop'); for (const f in TABLES) { fs.mkdirSync(path.dirname(path.join(shop, f)), {recursive: true}); fs.writeFileSync(path.join(shop, f), TABLES[f]); }
    const asked = (await map(shop)).data.edges.filter(e => e.kind === 'asks').map(e => `${bare(e.from)} > ${bare(e.to)}: ${e.sites[0].label}${e.confidence === 'resolved' ? '' : ' ?'}`).sort(); tell('which functions a table leads to, and by what name', JSON.stringify(asked) === JSON.stringify([...ASKS].sort()) ? [] : asked); fs.rmSync(shop, {recursive: true, force: true});
    wrong = []; await logic.load(['rust']); const text = FILES['src/wake.rs'], at = text.slice(0, text.indexOf('async fn follow')).split('\n').length, all = logic.look('rust', text, {startLine: at, endLine: at + 8}), says = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) wrong.push(`${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
    says('what is in it', all.map(s => s.type + ' ' + (s.line - at)), ['loop 1', 'decision 2', 'wait 4', 'decision 4', 'wait 5', 'end 5']); const s = all[1]; says('answers', s.answers.map(a => a.when), ['checked.recv(), if id > 2', 'tokio::time::sleep(PAUSE)']);
    const go = text.indexOf('go(id)'), back = text.indexOf('return,'); says('what belongs to which', [logic.belongs(s, s.answers[0], go), !!logic.belongs(s, s.answers[1], go), logic.belongs(s, s.answers[1], back), !!logic.belongs(s, s.answers[0], back), logic.belongs(all[4], all[4].answers[0], back)], ['', true, '', true, '']); tell('tokio::select! as a decision', wrong);
    /* After an edit elsewhere only what it touches is followed again, and the map is the one that a full reading gives. */
    wrong = []; const was = process.env.CODEMAP_CACHE, cache = process.env.CODEMAP_CACHE = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-')), plain = r => JSON.stringify({...r.data, project: {...r.data.project, generatedAt: 0}}); try {
      (await map(top, 'desk', {keep: true})).save({always: true}); let text = FILES['src/control.rs'];
      for (const [what, a, b, from, to] of [['a lock that gives something else', 'impl Hand { pub fn grip', 'impl<T> Hand<T> for Mutex<T> { pub fn grip', 'gripped', ''], ['and as it was', 'impl<T> Hand<T> for Mutex<T> { pub fn grip', 'impl Hand { pub fn grip', 'gripped', 'Index.begin, Mutex<T>.grip'], ['another Target', 'type Target = Index;', 'type Target = Other;', 'guard', 'Shared.open'], ['and back', 'type Target = Other;', 'type Target = Index;', 'guard', 'Index.begin, Shared.open'], ['another type inside', 'pub fn control(&self) -> Option<Arc<Control>>', 'pub fn control(&self) -> Option<Arc<Other>>', 'some', 'Other.talk, Sessions.control'], ['another input that gives the type', 'held<T>(of: &Mutex<T>) -> MutexGuard<\'_, T>', 'held<T>(of: &Mutex<T>) -> MutexGuard<\'_, Other>', 'generic', 'held'], ['a method that a wrapper has too', 'impl Control { pub fn talk(&self) {} }', 'impl Control { pub fn talk(&self) {}\n pub fn lock(&self) -> i64 { 1 } }', 'mutex', 'Control.lock']]) {
        if (!text.includes(a)) wrong.push('nothing to change: ' + what); text = text.replace(a, () => b); fs.writeFileSync(path.join(top, 'src/control.rs'), text); const r = await map(top, 'desk', {keep: true}), got = r.data.edges.filter(e => e.confidence === 'resolved' && e.kind === 'calls' && e.from === 'src/main.rs#' + from).map(e => bare(e.to)).sort().join(', ');
        if (got !== to) wrong.push(`${what}: ${from} leads to ${got || 'nothing'}, expected ${to}`); if (plain(r) !== plain(await map(top, 'desk'))) wrong.push(what + ': not the map a full reading gives'); r.save({always: true}); }
    } finally { if (was === undefined) delete process.env.CODEMAP_CACHE; else process.env.CODEMAP_CACHE = was; fs.rmSync(cache, {recursive: true, force: true}); } tell('after an edit elsewhere', wrong);
  } finally { fs.rmSync(top, {recursive: true, force: true}); }
  return failed;
};
if (require.main === module) module.exports().then(f => process.exit(f ? 1 : 0));
