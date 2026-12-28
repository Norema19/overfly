/* Puts the questions of the mocks into ES modules while they are loaded (see codemap_place.js). Node's debugger can
   change a CommonJS script after it is read, but not an ES module. */
import place from './codemap_place.js';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
const root = fs.realpathSync(process.env.CODEMAP_ROOT), all = JSON.parse(process.env.CODEMAP_MOCKS || '[]').map((m, no) => ({...m, no})), byFile = new Map();
for (const m of place.spec(all)) if (/\.[cm]?[jt]sx?$/.test(m.file)) { let p = path.join(root, m.file); try { p = fs.realpathSync(p); } catch {} byFile.set(p, [...(byFile.get(p) || []), m]); }
export async function load(url, context, next) {
  const got = await next(url, context); if (!url.startsWith('file:') || !got || got.source === null || got.source === undefined) return got;
  let p; try { p = fs.realpathSync(fileURLToPath(url)); } catch { return got; } const mocks = byFile.get(p); if (!mocks || got.format && !/module|typescript/.test(got.format) || /^commonjs/.test(got.format || '')) return got;
  const text = typeof got.source === 'string' ? got.source : Buffer.from(got.source).toString('utf8'); if (text.includes(place.MARK) || text.includes(place.VIA)) return got;
  /* The text can be translated already. Then its source map knows the lines, and without one the name alone has to do. */
  const same = text === fs.readFileSync(p, 'utf8'), starts = [0]; for (let j = text.indexOf('\n'); j >= 0; j = text.indexOf('\n', j + 1)) starts.push(j + 1);
  let map = null; if (!same) try { const m = /\/\/# sourceMappingURL=data:[^,]*;base64,([\w+/=]+)\s*$/.exec(text); if (m) map = place.readMap(Buffer.from(m[1], 'base64').toString('utf8')); } catch {}
  const lineOf = i => { let a = 0, b = starts.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (starts[c] <= i) a = c; else b = c - 1; } if (same) return a + 1; if (!map) return -1; let hit = null; for (const seg of map.lines[a] || []) { if (seg[0] <= i - starts[a]) hit = seg; else break; } return hit ? hit[2] + 1 : 0; };
  /* Names alone cannot tell two calls of the same name apart, so such a mock is left out here, and the recorder says so. */
  const made = place.put(text, mocks.filter(m => same || map || !m.call), lineOf, same); if (made.missing.length) return got;
  return {...got, source: made.text + (same ? '' : '\n' + place.AFTER)};
}
