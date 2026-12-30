'use strict';
/*
 * Changing the code from the page: some lines of one file are replaced by others, and nothing else in that file.
 *
 * This writes to the user's own files, so:
 *   - the page says which text it showed. When the file reads differently by now, nothing is written, and the page gets the file as it is;
 *   - every line that was not touched keeps its bytes: its line ending, a mark at the start of the file, a missing last newline;
 *   - what a file was before is kept as long as the map runs, and is put back only when nobody else changed the file since.
 */
const {diffLines, mark} = require('./changes.js');

class Refused extends Error {}
/* Where an edit is: its first line, and its last line before and after. */
const lines = (start, end, text) => [start, end, text === '' ? start - 1 : start + plain(text).split('\n').length - 1];
const plain = s => s.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');      /* the text as the map reads it */
/* `all` with the lines from start to end (counted from 1) replaced by `text`. No text at all takes the lines away. */
function splice(all, start, end, text) {
  const bom = all.startsWith('\uFEFF') ? '\uFEFF' : '', bits = all.slice(bom.length).split(/(\r\n?|\n)/), lines = []; for (let i = 0; i < bits.length; i += 2) lines.push([bits[i], bits[i + 1] || '']);
  if (!(Number.isInteger(start) && Number.isInteger(end) && start >= 1 && end >= start && end <= lines.length)) throw new Refused('Those lines are not in the file.');
  const old = lines.slice(start - 1, end), now = text === '' ? [] : plain(text).split('\n'), ending = ([...old, ...lines].find(l => l[1]) || ['', '\n'])[1];
  /* Lines that read the same stay the very same. */
  const put = diffLines(old.map(l => l[0]), now).filter(o => o[2] >= 0).map(o => o[1] >= 0 ? old[o[1]] : [now[o[2]], ending]), out = [...lines.slice(0, start - 1), ...put, ...lines.slice(end)];
  return bom + out.map(([t, e], i) => t + (i === out.length - 1 ? '' : e || ending)).join('');
}

/*
 * disk: {read(path) gives the text or throws Refused, write(path, text)}.
 * rebuild() gives the map of the files as they are now; faults(path, text) the places where the text does not read as its language.
 */
function editor({data, disk, rebuild, faults, already = false}) {
  const first = data, undo = []; let shown = data;
  /* What is different since the map was opened, marked the way --changes marks it. With --changes the map has its own marks. */
  function since(now) {
    if (already) return now; const files = []; for (const p of new Set([...Object.keys(first.sources), ...Object.keys(now.sources)])) { const a = first.sources[p], b = now.sources[p]; if (a !== b) files.push({path: p, status: a === undefined ? 'A' : b === undefined ? 'D' : 'M'}); }
    return files.length ? mark(now, first, files, {base: null, head: null, baseName: 'you opened the map', headName: 'now', about: 'What is different in this folder since you opened the map.'}) : now;
  }
  const renew = async () => shown = since(await rebuild()), last = () => { const u = undo[undo.length - 1]; return u ? {label: u.label, file: u.file, n: undo.length, at: u.at} : null; };
  const known = p => typeof p === 'string' && Object.prototype.hasOwnProperty.call(shown.sources, p) && !p.startsWith('(before)/');
  /* A map that could not be made again must not hide that the file was written. */
  const after = async out => { try { return {...out, data: await renew(), undo: last()}; } catch (e) { return {...out, undo: last(), failed: String(e.message || e)}; } };
  return {
    last,
    /* Asked three times for one edit: when it is opened (no text), when the change is looked at, and with `save` when it is to be written. */
    async edit({file, start, end, seen, text, save, label}) {
      if (!known(file) || typeof seen !== 'string') throw new Refused('That file is not on the map.');
      const all = disk.read(file); if (all === null || plain(all) !== seen) return {stale: true, gone: all === null, data: await renew(), undo: last()};
      if (text === undefined) return {ok: true}; if (typeof text !== 'string') throw new Refused('There is no text to write.');
      const next = splice(all, start, end, text), had = await faults(file, seen), has = await faults(file, plain(next)), ending = start + (text === '' ? 0 : text.split('\n').length) - 1, within = f => f.line >= start && f.line <= ending, bad = has.length > had.length ? has.find(f => f.why && within(f)) || has.find(within) || has.find(f => f.line >= start) || has[0] : null,
        /* A fault that the reader only notices elsewhere still comes from what was typed. */
        near = bad && !within(bad) ? {...bad, from: start, to: Math.max(start, ending)} : bad; if (!save) return {ok: true, fault: near};
      if (next === all) return {ok: true, same: true};
      /* Asked again right before writing: finding the faults took a moment. */
      if (disk.read(file) !== all) return {stale: true, data: await renew(), undo: last()};
      disk.write(file, next); undo.push({file, before: all, after: next, at: lines(start, end, text), label: String(label || file).slice(0, 200)}); if (undo.length > 100) undo.shift();
      return after({saved: true, file});
    },
    /* The two texts of a file that a scenario is to run with: around the last edit, or around one that was only looked at. */
    around({last: saved, file, start, end, seen, text}) {
      if (saved) { const u = undo[undo.length - 1]; if (!u) throw new Refused('There is no edit to compare with.'); if (disk.read(u.file) !== u.after) throw new Refused(`${u.file} was changed somewhere else after this edit. Open the function again, so that the map reads the file as it is.`); return u; }
      if (!known(file) || typeof seen !== 'string' || typeof text !== 'string') throw new Refused('That file is not on the map.');
      const all = disk.read(file); return all === null || plain(all) !== seen ? null : {file, before: all, after: splice(all, start, end, text), at: lines(start, end, text), label: file};
    },
    /* The map as the files are now, for when they turned out to be different. */
    async fresh() { return {stale: true, data: await renew(), undo: last()}; },
    async undo() {
      const u = undo[undo.length - 1]; if (!u) throw new Refused('There is nothing to undo.');
      if (disk.read(u.file) !== u.after) throw new Refused(`${u.file} was changed somewhere else after this edit, so undoing it here would lose that. Nothing was written.`);
      disk.write(u.file, u.before); undo.pop(); return after({undone: true, file: u.file, label: u.label});
    },
  };
}

/* The files of a folder. Only a plain file inside it is written, and never halfway: the new text is written beside it and then takes its place. */
function folder(root) {
  const fs = require('fs'), path = require('path'), top = fs.realpathSync(root);
  const at = p => { const f = path.join(root, p), dir = path.relative(top, fs.realpathSync(path.dirname(f))); if (dir === '..' || dir.startsWith('..' + path.sep) || path.isAbsolute(dir) || !fs.lstatSync(f).isFile()) throw new Refused(`${p} is not a file inside this folder.`); return f; };
  return {
    read(p) { let raw; try { raw = fs.readFileSync(at(p)); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } const text = raw.toString('utf8'); if (!Buffer.from(text, 'utf8').equals(raw)) throw new Refused(`${p} is not written in UTF-8, so it can not be changed from here without damage.`); return text; },
    write(p, text) {
      const f = at(p), was = fs.statSync(f), part = path.join(path.dirname(f), `.${path.basename(f)}.${process.pid}.part`); fs.accessSync(f, fs.constants.W_OK);
      try { const fd = fs.openSync(part, 'wx', was.mode); try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } fs.chmodSync(part, was.mode); try { fs.chownSync(part, was.uid, was.gid); } catch {} fs.renameSync(part, f); }
      catch (e) { try { fs.unlinkSync(part); } catch {} throw e; }
    },
  };
}
module.exports = {editor, splice, plain, folder, Refused};
