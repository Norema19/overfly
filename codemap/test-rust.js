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
pub fn held<T>(of: &Mutex<T>) -> MutexGuard<'_, T> { of.lock().unwrap() }
`,
  'src/daemon/mod.rs': 'pub mod coding;\n', 'src/daemon/coding/mod.rs': 'pub mod ship;\n', 'src/daemon/coding/ship.rs': 'pub async fn run_checks(id: i64) {}\n',
  'src/main.rs': `mod checks; mod control; mod daemon; mod wake;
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
`,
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
  chosen: 'Control.talk, Sessions.control', twice: 'Control.talk, Other.talk, Sessions.control, Sessions.other', hidden: 'Sessions.control', locked: 'Index.begin, lock', generic: 'Index.begin, held', far: 'run_checks'};
const SENDS = ['Gate.mark > Gate.rest:11', 'Ship.done > follow:29', 'answer > hear:38', 'push > drain:34'];

module.exports = async () => {
  let failed = 0; const tell = (what, wrong) => { console.log(`${wrong.length ? 'FAIL' : 'ok  '} Rust, ${what}`); if (wrong.length) { failed++; wrong.forEach(w => console.log('     ' + w)); } }, top = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-')), bare = id => id.split('#')[1];
  try {
    for (const f in FILES) { fs.mkdirSync(path.dirname(path.join(top, f)), {recursive: true}); fs.writeFileSync(path.join(top, f), FILES[f]); }
    const {edges} = (await map(top)).data, sure = edges.filter(e => e.confidence === 'resolved'); let wrong = [];
    for (const f in CALLS) { const got = sure.filter(e => e.kind === 'calls' && e.from === 'src/main.rs#' + f).map(e => bare(e.to)).sort().join(', '); if (got !== CALLS[f]) wrong.push(`${f} leads to ${got || 'nothing'}, expected ${CALLS[f]}`); } tell('which function a call leads to', wrong);
    const sent = edges.filter(e => e.kind === 'sends').map(e => `${bare(e.from)} > ${bare(e.to)}:${e.sites[0].toLine}${e.confidence === 'resolved' ? '' : ' ?'}`).sort(); tell('who a channel or a notify wakes', JSON.stringify(sent) === JSON.stringify(SENDS) ? [] : ['got ' + sent.join(', ')]);
    wrong = []; await logic.load(['rust']); const text = FILES['src/wake.rs'], at = text.slice(0, text.indexOf('async fn follow')).split('\n').length, all = logic.look('rust', text, {startLine: at, endLine: at + 8}), says = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) wrong.push(`${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
    says('what is in it', all.map(s => s.type + ' ' + (s.line - at)), ['loop 1', 'decision 2', 'wait 4', 'decision 4', 'wait 5', 'end 5']); const s = all[1]; says('answers', s.answers.map(a => a.when), ['checked.recv(), if id > 2', 'tokio::time::sleep(PAUSE)']);
    const go = text.indexOf('go(id)'), back = text.indexOf('return,'); says('what belongs to which', [logic.belongs(s, s.answers[0], go), !!logic.belongs(s, s.answers[1], go), logic.belongs(s, s.answers[1], back), !!logic.belongs(s, s.answers[0], back), logic.belongs(all[4], all[4].answers[0], back)], ['', true, '', true, '']); tell('tokio::select! as a decision', wrong);
    /* After an edit elsewhere only what it touches is followed again, and the map is the one that a full reading gives. */
    wrong = []; const was = process.env.CODEMAP_CACHE, cache = process.env.CODEMAP_CACHE = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-')), plain = r => JSON.stringify({...r.data, project: {...r.data.project, generatedAt: 0}}); try {
      (await map(top, 'desk', {keep: true})).save({always: true}); let text = FILES['src/control.rs'];
      for (const [what, a, b, from, to] of [['another type inside', 'pub fn control(&self) -> Option<Arc<Control>>', 'pub fn control(&self) -> Option<Arc<Other>>', 'some', 'Other.talk, Sessions.control'], ['another input that gives the type', 'held<T>(of: &Mutex<T>) -> MutexGuard<\'_, T>', 'held<T>(of: &Mutex<T>) -> MutexGuard<\'_, Other>', 'generic', 'held'], ['a method that a wrapper has too', 'impl Control { pub fn talk(&self) {} }', 'impl Control { pub fn talk(&self) {}\n pub fn lock(&self) -> i64 { 1 } }', 'mutex', 'Control.lock']]) {
        if (!text.includes(a)) wrong.push('nothing to change: ' + what); text = text.replace(a, () => b); fs.writeFileSync(path.join(top, 'src/control.rs'), text); const r = await map(top, 'desk', {keep: true}), got = r.data.edges.filter(e => e.confidence === 'resolved' && e.kind === 'calls' && e.from === 'src/main.rs#' + from).map(e => bare(e.to)).sort().join(', ');
        if (got !== to) wrong.push(`${what}: ${from} leads to ${got || 'nothing'}, expected ${to}`); if (plain(r) !== plain(await map(top, 'desk'))) wrong.push(what + ': not the map a full reading gives'); r.save({always: true}); }
    } finally { if (was === undefined) delete process.env.CODEMAP_CACHE; else process.env.CODEMAP_CACHE = was; fs.rmSync(cache, {recursive: true, force: true}); } tell('after an edit elsewhere', wrong);
  } finally { fs.rmSync(top, {recursive: true, force: true}); }
  return failed;
};
if (require.main === module) module.exports().then(f => process.exit(f ? 1 : 0));
