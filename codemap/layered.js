'use strict';
/* The order of the layers that someone chose, in .overfly/layers.json: {"at": "src", "layers": [["app"], ["lib", "tools"]]}, from what uses to what is used.
   "at" is the folder that holds them, and may be left out. A layer can hold several folders.
   "by": "job" puts the files in layers by what they do, and then the names are those of LAYERS.JOBS. Without this file the order is worked out (layers.js).
   "described" has the layers as someone who knows the project sees them, mostly an AI: a name, what it is for and its folders and files, and words for the
   links between them. It stays when an order is chosen, so nothing that was written gets lost by a click. */
const fs = require('fs'), path = require('path'), D = require('./diagrams.js');
const HOME = '.overfly', NAME = 'layers.json', FILE = HOME + '/' + NAME;
class Refused extends Error {}
/* Only names of folders, so nothing else gets into the file or the page. */
function clean(raw) {
  const word = s => typeof s === 'string' && s.length > 0 && s.length <= 200 && !/[\\\0\r\n]/.test(s), no = why => { throw new Refused(why); };
  const file = s => word(s) && !s.startsWith('/') && !s.split('/').includes('..'), say = (s, most, what) => { if (typeof s !== 'string' || !s.trim() || s.length > most || /[\0-\x1f]/.test(s)) no(`${what} is one line of 1 to ${most} characters.`); return s.trim(); };
  if (raw && typeof raw === 'object' && raw.described !== undefined) {
    const {described: d, ...order} = raw; if (!d || !Array.isArray(d.layers) || !d.layers.length || d.layers.length > 20) no('There are 1 to 20 described layers.'); const names = new Set(), code = new Set();
    const layers = d.layers.map(f => { const name = say(f && f.name, 60, 'The name of a layer'); if (name.includes('/')) no(`The name "${name}" has a slash in it, which only folders have.`); if (names.has(name)) no(`"${name}" is in there twice.`); names.add(name); if (!Array.isArray(f.code) || !f.code.length || f.code.length > 200 || !f.code.every(file)) no(`"code" of "${name}" is a list of folders and files of the project, such as ["src/api"].`); const list = f.code.map(c => c.replace(/\/+$/, '')); for (const c of list) { if (code.has(c)) no(`"${c}" is in there twice.`); code.add(c); } return {name, says: say(f.says, 300, `The description of "${name}"`), code: list, ...(f.beside ? {beside: true} : {})}; });
    const links = (Array.isArray(d.links) ? d.links : []).slice(0, 400).map(l => { if (!l || !names.has(l.from) || !names.has(l.to) || l.from === l.to) no('A link goes from one of the layers to another, by their names.'); return {from: l.from, to: l.to, says: say(l.says, 90, `What stands at the link from "${l.from}" to "${l.to}"`)}; });
    return {...(order.by || order.layers ? clean(order) : {}), described: {layers, ...(links.length ? {links} : {})}};
  }
  if (!raw || typeof raw !== 'object') no('This is no order of layers.'); if (raw.by !== undefined && !/^(folder|job|own)$/.test(raw.by)) no('"by" is "folder", "job" or "own".'); if (raw.at !== undefined && raw.at !== '' && (!word(raw.at) || raw.at.startsWith('/') || raw.at.split('/').includes('..'))) no('"at" is a folder of the project, such as "src".');
  const head = {...(raw.at === undefined ? {} : {at: raw.at.replace(/\/+$/, '')}), ...(raw.by ? {by: raw.by} : {})}; if (raw.layers === undefined && raw.by) return head; if (!Array.isArray(raw.layers)) no('"layers" is a list of layers, from what uses to what is used.'); if (!raw.layers.length || raw.layers.length > 60) no('There are 1 to 60 layers.');
  const seen = new Set(), layers = raw.layers.map(row => { const q = Array.isArray(row) ? row : [row]; if (!q.length || q.length > 60 || !q.every(s => word(s) && !s.includes('/'))) no('A layer is a list of names of folders that stand side by side, such as ["api"].'); for (const s of q) { if (seen.has(s)) no(`"${s}" is in there twice.`); seen.add(s); } return q; });
  return {...head, layers};
}
/* A file that cannot be read changes nothing: the order is then worked out. */
function read(root) { try { const file = path.join(root, HOME, NAME); if (fs.statSync(file).size > 1e5) return null; return clean(JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))); } catch { return null; } }
function write(root, order) {
  const old = read(root), kept = old && old.described && !(order && order.described) ? {described: old.described} : null; if (kept) return D.putFile(root, HOME, NAME, clean({...order, ...kept}));
  if (order === null) { fs.rmSync(path.join(D.ownFolder(root, HOME), NAME), {force: true}); return FILE; } return D.putFile(root, HOME, NAME, clean(order));
}
module.exports = {read, write, clean, Refused, FILE};
