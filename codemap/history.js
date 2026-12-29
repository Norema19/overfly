'use strict';
/*
 * How often each file was changed in the last year that this project was worked on, read from git. Only numbers: no names of people and no
 * messages. null when there is no git, or when it cannot tell.
 *
 * A commit that touches very many files, such as new formatting or a new licence line, says nothing about any of them and is left out.
 */
const {git} = require('./git.js');
const YEAR = 365 * 24 * 3600 * 1000, WIDE = 100, known = new Map();

function one(root, at) {
  const ask = args => git(root, args, {timeout: 20000, stdio: ['ignore', 'pipe', 'ignore']}).toString();
  try {
    const [head, until] = ask(['log', '-1', '--format=%H %cI', ...(at ? [at] : [])]).trim().split(' '); if (!until) return null; const key = root + '\0' + head; if (known.has(key)) return known.get(key);
    const start = new Date(new Date(until) - YEAR).toISOString(), out = {files: Object.create(null), commits: 0, since: start, until, part: false}, now = new Map(), part = ask(['rev-parse', '--is-shallow-repository']).trim() === 'true';
    /* Only a file that moved without another change is followed: looking for more would mean reading every version of every file. */
    const text = ask(['log', head, '--since=' + start, '--no-merges', '--name-status', '-M100%', '--relative', '-z', '--format=%x01%cI']); let first = null;
    for (const c of text.split('\x01').slice(1)) {
      const t = c.split('\0'), when = t.shift().trim(), rows = []; for (let i = 0; i < t.length; i++) { const s = t[i].trim(); if (!s) continue; const p = t[++i]; if (/^[RC]/.test(s)) rows.push([s[0], t[++i], p]); else rows.push([s[0], p]); }
      out.commits++; first = when; for (const [s, p, was] of rows) { const own = now.get(p) || p; if (s === 'R') now.set(was, own); if ('MT'.includes(s) && rows.length <= WIDE) out.files[own] = (out.files[own] || 0) + 1; }
    }
    if (part && first && !ask(['log', '-1', '--before=' + start, '--format=%H', head]).trim()) { out.part = true; out.since = new Date(first).toISOString(); } known.clear(); known.set(key, out); return out;
  } catch { return null; }
}
/* With several folders on one map, each can be a git project of its own. */
function history(root, given = [], at = null) {
  if (!given.length) return one(root, at); let sum = null;
  for (const d of given) { const h = one(require('path').join(root, d), null); if (!h) return null; if (!sum) sum = {files: Object.create(null), commits: 0, since: h.since, until: h.until, part: false}; for (const p in h.files) sum.files[d + '/' + p] = h.files[p]; sum.commits += h.commits; sum.part ||= h.part; if (new Date(h.since) < new Date(sum.since)) sum.since = h.since; if (new Date(h.until) > new Date(sum.until)) sum.until = h.until; }
  return sum;
}
module.exports = {history};
