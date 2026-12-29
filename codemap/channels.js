'use strict';
/* Rust: who sends to whom over a channel inside the program, and who wakes whom with a Notify or a CancellationToken. A channel is followed
   from where it is made, over variables, the inputs of functions and the fields of types, to where something is sent and where it is waited
   for. Only when all of that comes from one channel is the link certain. */
const kids = n => n ? n.namedChildren.filter(c => c && !/comment|attribute/.test(c.type)) : [], field = (n, f) => n && n.childForFieldName(f);
const ABOUT = /\b(mpsc|broadcast|oneshot|watch|flume|crossbeam_channel|async_channel|Notify|CancellationToken)\b/, KIND = /\b(\w*Sender|\w*Receiver|Notify|CancellationToken)\b/;
const MAKES = /(^|::)(channel|sync_channel|unbounded_channel|bounded|unbounded)(::<[^()]*>)?$/, NEWS = /(^|::)(Notify|CancellationToken)::(new|default|const_new)$/, WRAPS = /(^|::)(Arc|Rc|Box|Some|Ok|Mutex|RwLock|OnceLock|OnceCell|RefCell)(::(new|from|clone))?$/;
const SAME = /^(clone|unwrap|expect|lock|read|write|borrow|borrow_mut|as_ref|as_mut|as_deref|subscribe|child_token|downgrade|upgrade|context|with_context|take|get|get_mut|ok_or|ok_or_else|to_owned|ok|cloned|await)$/;
const SENDS = /^(send|try_send|blocking_send|send_async|send_timeout|send_replace|send_modify|send_if_modified|notify_one|notify_waiters|notify_last|cancel)$/, WAITS = /^(recv|try_recv|blocking_recv|recv_many|recv_async|recv_timeout|notified|changed|cancelled|cancelled_owned|iter|into_iter)$/;
/* `#[cfg(test)] mod tests { }` makes channels of its own. */
const tested = n => { const l = n.parent ? n.parent.namedChildren.filter(Boolean) : []; for (let i = l.findIndex(c => c.id === n.id) - 1; i >= 0 && /attribute|comment/.test(l[i].type); i--) if (/^#\[cfg\(.*\btest\b/.test(l[i].text)) return true; return false; };

/* Every piece of a file, with the variables that can be seen from it. */
function each(m, path, look) {
  const k = m.linker(path), defs = m.defs.get(path), visit = (n, ctx) => {
    if (/comment|^use_declaration$/.test(n.type)) return; if (n.type === 'mod_item' && tested(n)) return;
    const id = defs.get(n.id); if (id) { const x = m.info.get(id), kind = m.ids.get(id).kind; if (kind === 'function' || kind === 'method') { const cls = x.def.owner ? x.cls : ctx.cls; ctx = {env: k.envOf(n), cls, self: null}; } else ctx = {env: new Map(), cls: kind === 'module' ? null : (x && x.cls) || id}; }
    if (n.type === 'closure_expression') ctx = k.inClosure(n, ctx); look(n, ctx); for (const c of kids(n)) visit(c, ctx);
  }; visit(m.trees.get(path).tree.rootNode, {env: new Map(), cls: null});
}
module.exports = function channels(m) {
  const files = [...m.trees].filter(([p, t]) => t.id === 'rust' && !m.types.files.get(p).test); if (!files.some(([p]) => ABOUT.test(m.files[p]))) return;
  const up = new Map(), top = x => { while (up.has(x)) x = up.get(x); return x; }, one = (a, b) => { if (!a || !b) return; a = top(a); b = top(b); if (a !== b) up.set(a, b); };
  const own = new Set(), held = (id, t) => { if (/\b(Notify|CancellationToken)\b/.test(t.text)) own.add(id); return id; }, made = new Set(), sends = [], waits = [], at = (path, n) => path + ':' + n.startIndex;
  const row = n => n.startPosition.row + 1, fits = t => !!t && KIND.test(t.text);

  for (const [path] of files) {
    const k = m.linker(path), defs = m.defs.get(path), text = m.files[path];
    /* What a piece of code stands for: a channel, a field, an input or a variable. */
    const is = (n, ctx, deep = 0) => {
      if (!n || deep > 12) return null; const go = c => is(c, ctx, deep + 1);
      switch (n.type) {
        case 'reference_expression': case 'try_expression': case 'await_expression': case 'parenthesized_expression': case 'unary_expression': return go(kids(n).filter(c => c.type !== 'mutable_specifier')[0]);
        case 'identifier': return name(n, ctx, deep);
        case 'field_expression': { const e = field(n, 'value') && k.resolve(k.L.norm(n, k.L), ctx); return e && e.k === 'field' && !e.g && fits(e.f.type) ? held('field ' + e.f.path + ':' + e.f.line + ':' + field(n, 'field').text, e.f.type) : null; }
        case 'call_expression': {
          const f = field(n, 'function'), t = f.text.replace(/\s+/g, ''), first = kids(field(n, 'arguments'))[0]; if (NEWS.test(t)) { const id = 'new ' + at(path, n); made.add(id); return id; } if (WRAPS.test(t)) return first ? go(first) : null;
          return f.type === 'field_expression' && (SAME.test(field(f, 'field').text) || k.passes(field(f, 'field').text).length) ? go(field(f, 'value')) : null;
        }
      }
      return null;
    };
    const name = (n, ctx, deep = 0) => {
      const own = ctx.env.get(n.text), d = own && (own.all ? k.declared(own, n) : own); if (!d || !d.name) return null; let p = d.name.parent;
      while (p && /pattern$/.test(p.type)) p = p.parent; if (!p) return null;
      if (p.type === 'let_declaration') { const v = field(p, 'value'), pat = field(p, 'pattern'); let c = v; while (c && /^(try|await|parenthesized)_expression$/.test(c.type)) c = kids(c)[0]; if (pat.type === 'tuple_pattern') { if (!c || c.type !== 'call_expression' || !MAKES.test(field(c, 'function').text.replace(/\s+/g, ''))) return null; const id = 'new ' + at(path, c); made.add(id); return id; } return is(v, ctx, deep + 1); }
      if (p.type === 'parameter') { const list = p.parent, fn = list && list.parent, id = fn && defs.get(fn.id); return id && fits(field(p, 'type')) ? 'input ' + id + ' ' + kids(list).filter(c => c.type === 'parameter').findIndex(c => c.id === p.id) : null; }
      return d.value ? is(d.value, ctx, deep + 1) : null;
    };
    const say = (to, id, n) => { if (id) to.push({id, path, line: row(n), a: n.startPosition.column, b: n.endPosition.column}); };
    /* `rx.recv()` inside a macro such as select! is loose words. */
    const loose = (n, ctx) => { const all = kids(n.parent), i = all.findIndex(c => c.id === n.id), gap = (a, b) => text.slice(a.endIndex, b.startIndex).replace(/\s+/g, ''); if (i < 1 || !all[i + 1] || all[i + 1].type !== 'token_tree' || gap(n, all[i + 1])) return null; let j = i - 1; const back = () => { while (j > 0 && all[j].type === 'token_tree' && /^\??\.?$/.test(gap(all[j], all[j + 1])) && SAME.test(all[j - 1].text) && !gap(all[j - 1], all[j])) j -= 2; return j; }; back(); if (j < 0 || !/^\??\.$/.test(gap(all[j], all[j + 1]))) return null;
      const e = all[j]; if (e.type !== 'identifier') return null; if (j && /^\??\.$/.test(gap(all[j - 1], e))) { const x = k.L.norm(e, k.L), o = x && k.resolve(x, ctx); return o && o.k === 'field' && !o.g && fits(o.f.type) ? held('field ' + o.f.path + ':' + o.f.line + ':' + e.text, o.f.type) : null; } return name(e, ctx); };
    each(m, path, (n, ctx) => {
      if (n.type === 'call_expression') {
        const f = field(n, 'function'), own = f.type === 'field_expression' && field(f, 'field'); if (own && SENDS.test(own.text)) say(sends, is(field(f, 'value'), ctx), own); else if (own && WAITS.test(own.text)) say(waits, is(field(f, 'value'), ctx), own);
        const args = kids(field(n, 'arguments')); if (args.length) { const e = k.resolve(k.L.norm(f, k.L), ctx); if (e && e.k === 'def' && !e.g && /function|method/.test(m.ids.get(e.n).kind)) { const x = m.info.get(e.n), fn = x && x.L.id === 'rust' && (x.def.body ? x.def.body.parent : x.def.name.parent), list = kids(field(fn, 'parameters')), self = list.some(p => p.type === 'self_parameter'), given = self && f.type !== 'field_expression' ? args.slice(1) : args; list.filter(p => p.type === 'parameter').forEach((p, i) => { if (given[i] && fits(field(p, 'type'))) one('input ' + e.n + ' ' + i, is(given[i], ctx)); }); } }
      }
      /* A oneshot is waited for by itself, and a loop can go over a receiver. */
      if (n.type === 'await_expression' && /^(identifier|field_expression|reference_expression)$/.test(kids(n)[0].type)) say(waits, is(kids(n)[0], ctx), kids(n)[0]);
      if (n.type === 'for_expression') { const v = field(n, 'value'); if (/^(identifier|field_expression|reference_expression)$/.test(v.type)) say(waits, is(v, ctx), v); }
      if (n.type === 'struct_expression') {
        const e = k.typeOf(field(n, 'name'), ctx), own = e && e.k === 'inst' && !e.g && m.fields.get(e.c); if (own) for (const c of kids(field(n, 'body'))) { const key = c.type === 'shorthand_field_initializer' ? kids(c)[0] : c.type === 'field_initializer' ? field(c, 'field') || field(c, 'name') : null, fl = key && own.get(key.text); if (fl && fits(fl.type)) one('field ' + fl.path + ':' + fl.line + ':' + key.text, is(c.type === 'shorthand_field_initializer' ? key : field(c, 'value'), ctx)); }
      }
      if (n.type === 'assignment_expression') one(is(field(n, 'left'), ctx), is(field(n, 'right'), ctx));
      if (n.type === 'identifier' && n.parent.type === 'token_tree') { if (SENDS.test(n.text)) say(sends, loose(n, ctx), n); else if (WAITS.test(n.text)) say(waits, loose(n, ctx), n); }
    });
  }
  const from = new Map(); for (const id of made) { const t = top(id); from.set(t, (from.get(t) || 0) + 1); }
  /* A Notify that nobody is seen to make, as with a derived Default, comes with the one field that it is kept in. */
  const alone = new Map(); for (const id of own) { const t = top(id); if (!from.has(t)) alone.set(t, (alone.get(t) || 0) + 1); }
  for (const s of sends) for (const w of waits) {
    const t = top(s.id); if (t !== top(w.id)) continue; const a = m.leafAt(s.path, s.line), b = m.leafAt(w.path, w.line), n = from.get(t) || alone.get(t); if (!a || !b || a === b || !n) continue;
    const site = m.place(a, b, 'sends', s.line, s.a, s.b, n > 1); if (site && !site.toLine) site.toLine = w.line;
  }
};
Object.assign(module.exports, {each, kids, field, tested});
