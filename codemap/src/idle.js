/* ---- What nothing in the project uses. Many files are like that on purpose: documents, settings, scripts, examples and whatever a framework or a person starts.
   Those say nothing. Only a part that should have a user, and has none, says "unused". Tests count as users, also while they are hidden.
   A name that is written anywhere else could be a use that was not followed, so then nothing is said either. ---- */
const LONELY = /^(__\w+__|package-info|module-info|index|main|app|application|program|setup|manage|conf|config|settings|conftest|noxfile|fabfile|tasks|wsgi|asgi|build|doc|lib|mod|env|server|cli|gulpfile|gruntfile|rakefile|gemfile|package|page|layout|route|loading|error|not-found|template|default|middleware|instrumentation|sw|service-?worker)$/i;
const LONELYFILE = /\.(d\.ts|(config|conf|setup|stories|story|gradle|test|spec)\.\w+|gradle|kts|html?|xml|md|rst|txt|json|ya?ml|toml|ini|css|scss|sql|sh|ps1|cmp|page|trigger|ru|rake|gemspec|podspec)$|^\.|^(vite|webpack|rollup|babel|jest|eslint|postcss|tailwind|next|nuxt|svelte|metro|karma)\b/i;
const LONELYPLACE = /(^|\/)(docs?|documentation|examples?|samples?|demos?|tutorials?|scripts?|tools?|bin|cmd|bench(marks?)?|migrations?|alembic|versions|seeds?|fixtures?|templates?|stories|static|public|assets|vendor|third[-_]?party|pages|routes|plugins?|\.[^/]+)\//i;
const STARTED = /^#!|^\s*if\s+__name__\s*==|\bstatic\s+(async\s+)?(void|int|Task)\s+[mM]ain\s*\(|^\s*(pub\s+)?(async\s+)?(fun|fn|func)\s+main\s*\(|^package main\b|^@main\b/m;
/* A mark such as @Component hands the part to a framework. These hand it to nobody. */
const NOHANDS = /^(dataclass|property|staticmethod|classmethod|cached_property|abstractmethod|override|Override|Deprecated|SuppressWarnings|Nullable|NonNull|Getter|Setter|Data|Value|Builder|ToString|EqualsAndHashCode|lru_cache|cache|inline|discardableResult|JvmStatic|JvmField|FunctionalInterface)$/;
function handsOver(n) { const L = lineSet(n.path); if (!n.range) return false; for (let i = Math.max(0, n.range.startLine - 5); i < n.range.startLine + 5; i++) { const s = L[i] || ''; if (i < n.range.startLine - 1 && !/^\s*(@|\[|#\[)/.test(s)) continue; const m = s.match(/^\s*(?:@|\[|#\[)([\w.]+)/); if (m && !NOHANDS.test(m[1].split('.').pop())) return true; if (!m && i >= n.range.startLine - 1) break; } return false; }
function usualAlone(f) {
  const text = M.sources[f.path] || '', stem = f.name.replace(/\..*$/, ''); if (!text.trim() || LONELY.test(stem) || LONELYFILE.test(f.name) || LONELYPLACE.test(f.path) || isTest(f) || STARTED.test(text)) return true;
  if (/^(apex|xml|html|css|markdown)$/.test(f.language) || f.role && /controller|config|test/.test(f.role.role) || TYPES.some(t => SYS[t].side === 'in' && f.tally.has(t))) return true;
  if (/^(javascript|typescript|tsx|jsx)$/.test(f.language) && !/^\s*(import|export)\b|\brequire\(|\bexports\b/m.test(text)) return true;   /* a page loads it */
  const own = f.kids.filter(c => /^(type|function)$/.test(group(c))); return !own.length || own.some(handsOver);
}
function readIdle() {
  if (M.mask || !M.sources) return; const found = [];
  for (const n of nodes) {
    if (isGone(n) || n.ent || !n.path) continue; n.idle = false;
    if (n.kind === 'file') { if (!n.usedBy.size && !n.hiddenBy && !usualAlone(n)) found.push(n); }
    else if (/^(type|function)$/.test(group(n)) && n.range && n.access && keptIn(n) && !n.hiddenBy && !isTest(n) && n.name.length > 2) {
      if ([...n.usedBy].some(m => !inside(m, n)) || n.touch.length || handsOver(n)) continue; if (group(n) === 'function') { const u = usedBy(n); if (u.kind !== 'none' || u.maybe) continue; } found.push(n);
    }
  }
  if (!found.length) return; const wanted = new Set(), stems = new Set(), stemOf = n => n.name.replace(/\.\w+$/, '');
  for (const n of found) if (n.kind === 'file') { stems.add(stemOf(n)); for (const c of n.kids) if (/^(type|function)$/.test(group(c))) wanted.add(c.name); } else wanted.add(n.name);
  /* Where each name is written, and which files a text such as "./tools/clean.js" or "shop.jobs.clean" names. */
  const at = new Map(), named = new Map(), note = (map, w, path) => { let m = map.get(w); if (!m) map.set(w, m = new Map()); m.set(path, (m.get(path) || 0) + 1); };
  for (const path in M.sources) { const text = M.sources[path] || ''; for (const m of text.matchAll(/[\p{L}_$][\p{L}\p{N}_$]*/gu)) if (wanted.has(m[0])) note(at, m[0], path);
    for (const m of text.matchAll(/(["'`])([^"'`\n]{1,200})\1/g)) if (/[./]/.test(m[2])) for (const w of m[2].split(/[\/\\]|\.(?=\w)|[^\w.\/\\-]+/)) if (stems.has(w)) note(named, w, path); }
  const others = (map, w, path) => [...(map.get(w) || new Map()).keys()].some(p => p !== path);
  for (const n of found) {
    if (n.kind === 'file' ? others(named, stemOf(n), n.path) || n.kids.some(c => /^(type|function)$/.test(group(c)) && others(at, c.name, n.path)) : [...(at.get(n.name) || new Map()).values()].reduce((s, v) => s + v, 0) > 1) continue;
    n.idle = true; n.role = {role: 'unused', sure: true}; for (let p = n; p; p = p.parent) p.roles.set('unused', (p.roles.get('unused') || 0) + 1);
  }
  if (root.roles.has('unused')) kindsHere.push('unused');
}
const idleSaid = n => 'Nothing in this project uses it, and its name is written nowhere else. ' + (n.kind === 'file' ? 'Something outside the project may still use it.' : 'It can only be used from here, so it may be left over.');
