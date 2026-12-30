'use strict';
/*
 * The last map of each large project, kept on this computer, so that a project that has not changed opens at once.
 *
 * A saved map is used only when the code, its settings files and this tool are exactly what they were. The text of the code is not
 * in it: that is read from the project every time.
 */
const fs = require('fs'), os = require('os'), path = require('path'), {createHash} = require('crypto'), {factsOf, byFile, renew, hash} = require('./again.js'), {Table, read: readLegend} = require('./trees.js');
const KEEP = 30 * 24 * 3600 * 1000;

function folder() {
  if (process.env.CODEMAP_CACHE) return path.resolve(process.env.CODEMAP_CACHE);
  const home = os.homedir(); return path.join(process.platform === 'darwin' ? path.join(home, 'Library', 'Caches') : process.platform === 'win32' ? process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local') : process.env.XDG_CACHE_HOME || path.join(home, '.cache'), 'codemap');
}
const fileOf = (root, name) => path.join(folder(), createHash('sha256').update(root + '\0' + name).digest('hex').slice(0, 24) + '.json');
/* This tool, as it is now. */
let tool = null;
function toolKey() {
  if (tool) return tool; const h = createHash('sha256'); for (const f of ['access.js', 'again.js', 'apex.js', 'channels.js', 'codemap.js', 'datamodel.js', 'engine.js', 'flows.js', 'handed.js', 'languages.js', 'libraries.js', 'machines.js', 'members.js', 'overloads.js', 'salesforce.js', 'saved.js', 'schema.js', 'services.js', 'tables.js', 'setup.js', 'standard.js', 'trees.js', 'types.js', 'used.js']) h.update(fs.readFileSync(path.join(__dirname, f)));
  for (const f of fs.readdirSync(path.join(__dirname, 'vendor')).sort()) h.update(f + ' ' + fs.statSync(path.join(__dirname, 'vendor', f)).size); return tool = h.digest('hex');
}
/* Everything that the map follows from. The commit does not count: it is only written on the map. */
function keyOf(name, files, extra) {
  const h = createHash('sha256'), put = s => h.update(s.length + ':').update(s);
  put(toolKey()); put(name); put(JSON.stringify({...extra, commit: null})); for (const p of Object.keys(files).sort()) { put(p); put(files[p]); } return h.digest('hex');
}
function load(root, name, key, files, commit) {
  const file = fileOf(root, name); let text;
  try { const fd = fs.openSync(file, 'r'), first = Buffer.alloc(key.length); try { fs.readSync(fd, first, 0, first.length, 0); if (first.toString() !== key) return null; } finally { fs.closeSync(fd); } text = fs.readFileSync(file, 'utf8'); } catch { return null; }
  try {
    const data = JSON.parse(text.slice(key.length)), failed = new Set(data.project.failed.map(f => f.path)); data.sources = {}; for (const p of Object.keys(files).sort()) if (!failed.has(p)) data.sources[p] = files[p];
    data.project.commit = commit || null; data.project.generatedAt = new Date().toISOString(); try { fs.utimesSync(file, new Date(), new Date()); } catch {} return data;
  } catch { return null; }
}
/* Saving is a courtesy: when it does not work, the next start only takes longer. */
function save(root, name, key, data, state) {
  const file = fileOf(root, name), part = file + '.' + process.pid + '.part', {sources, runs, compare, history, ...map} = data;
  try {
    fs.mkdirSync(folder(), {recursive: true, mode: 0o700}); fs.writeFileSync(part, key + JSON.stringify(map), {mode: 0o600}); fs.renameSync(part, file); if (state) state.mapper.plainly(() => saveParts(root, name, state));
    for (const f of fs.readdirSync(folder())) if (/^(lines-)?[0-9a-f]{24}\.(json|parts)(\.\d+\.part)?$/.test(f)) { const p = path.join(folder(), f); if (Date.now() - fs.statSync(p).mtimeMs > KEEP) fs.unlinkSync(p); }
  } catch { try { fs.unlinkSync(part); } catch {} }
}
/* -- what each file came to, so that after a change only a part of the work is done again. One file: a line of JSON, then the syntax trees as numbers. -- */
const partsOf = (root, name) => fileOf(root, name).replace(/json$/, 'parts'), MAGIC = 'codemap1';
const partsKey = (name, extra) => hash(toolKey() + '\0' + name + '\0' + JSON.stringify([extra.packages, extra.crates, extra.configs, extra.goModule, extra.spelling]));
function hashes(files) { const out = Object.create(null); for (const p in files) out[p] = hash(files[p]); return out; }
function loadParts(root, name, extra) {
  try {
    const b = fs.readFileSync(partsOf(root, name)), size = b.readUInt32LE(8), at = 16 + size; if (b.toString('latin1', 0, 8) !== MAGIC) return null;
    const head = JSON.parse(b.toString('utf8', 16, at)); if (head.key !== partsKey(name, extra) || b.length !== at + head.size * 4) return null;
    const rows = b.byteOffset % 4 ? new Int32Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + b.length)) : new Int32Array(b.buffer, b.byteOffset + at, head.size), files = Object.setPrototypeOf(head.files, null), legends = new Map(head.legends.map(([g, l]) => [g, readLegend(l)]));
    for (const p in files) { Object.setPrototypeOf(files[p].facts, null); Object.setPrototypeOf(files[p].classes, null); }      /* names such as "constructor" */
    return {files, tree: (path, text) => { const f = files[path]; return new Table(text, rows.subarray(f.from, f.from + f.size), legends.get(f.grammar)); }};
  } catch { return null; }
}
function saveParts(root, name, {mapper: m, extra, hashes, before}) {
  const file = partsOf(root, name), part = file + '.' + process.pid + '.part', files = {}, legends = new Map(), fresh = [...m.trees.keys()].filter(p => !m.facts.has(p) && !(before && !m.plan.stale && before.files[p] && before.files[p].hash === hashes[p])), own = byFile(m, fresh), rows = []; let from = 0;
  for (const [p, {tree, L}] of m.trees) {
    const known = m.facts.get(p) || (own.has(p) ? factsOf(m, p, own.get(p)) : renew(before.files[p], m.plan.news.get(p), m.plan.moved)); legends.set(L.grammar, tree.grammar.raw);
    files[p] = {hash: hashes[p], group: m.group(L), grammar: L.grammar, from, size: tree.rows.length, facts: known.facts, marks: known.marks, classes: known.classes, record: m.records.get(p), test: m.types.files.get(p).test}; rows.push(tree.rows); from += tree.rows.length;
  }
  let head = Buffer.from(JSON.stringify({key: partsKey(name, extra), size: from, legends: [...legends], files})); head = Buffer.concat([head, Buffer.alloc((4 - head.length % 4) % 4, ' ')]); const first = Buffer.alloc(16); first.write(MAGIC, 'latin1'); first.writeUInt32LE(head.length, 8);
  try { const fd = fs.openSync(part, 'w', 0o600); try { fs.writeSync(fd, first); fs.writeSync(fd, head); for (const r of rows) { const b = Buffer.from(r.buffer, r.byteOffset, r.byteLength); for (let i = 0; i < b.length;) i += fs.writeSync(fd, b, i); } } finally { fs.closeSync(fd); } fs.renameSync(part, file); } catch (e) { try { fs.unlinkSync(part); } catch {} throw e; }
}
/* A page that is only looked at stands with what is kept, one for each project, and old ones go. */
function pageFile(root, name) {
  const home = path.join(folder(), 'pages'), own = path.join(home, createHash('sha256').update(root).digest('hex').slice(0, 24)); fs.mkdirSync(own, {recursive: true, mode: 0o700});
  try { for (const d of fs.readdirSync(home)) if (/^[0-9a-f]{24}$/.test(d) && path.join(home, d) !== own && Date.now() - fs.statSync(path.join(home, d)).mtimeMs > KEEP) fs.rmSync(path.join(home, d), {recursive: true, force: true}); } catch {}
  return path.join(own, name);
}
module.exports = {pageFile, keyOf, load, save, folder, hashes, loadParts, saveParts};
