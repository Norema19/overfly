"""Records a real run of a Rust program for the code map.

It is LLDB, the debugger that comes with Xcode's command line tools and with every Linux, used as a recorder.
Cargo starts each program through a "runner" (record/rust/index.js names this one), so `cargo run` and
`cargo test` are covered without a change to the project. Every line of the project's own functions gets a stop;
at a stop the calls, the line and the values are written down and the program goes on. Libraries have no stops
and run at full speed. Values are read from memory with the layout the compiler wrote down: no code of the
program is called.

How calls are followed: a stop at the first instruction of a function notes where the stack stands and where the
function goes back to; a stop at that place, with the stack as high as it was, is its end. A panic takes functions
away without passing there, which the height of the stack shows at the next stop.

Runs inside LLDB:  lldb --batch -o "command script import codemap_recorder.py" -- program inputs...
CODEMAP_ROOT is the project, CODEMAP_TRACE the file to write, CODEMAP_WORK a folder for this one program.
"""
import json, os, re, struct, threading, time

import lldb

MAX_EVENTS = int(os.environ.get('CODEMAP_MAX_EVENTS') or 200000)
MAX_SECONDS = float(os.environ.get('CODEMAP_MAX_SECONDS') or 120)
CALLS, HITS = 200, 600          # after that a function, or a line, runs at full speed
SHARE = json.loads(os.environ.get('CODEMAP_SHARE') or 'null')
# One of several parts of the same tests: each follows less of what is called over and over, and all of them together more.
if SHARE: CALLS, HITS = max(40, 2 * CALLS // SHARE['of']), max(120, 2 * HITS // SHARE['of'])
LOOPS = re.compile(r'\b(for|while|loop)\b')
SAME = 4                        # a stop that so often told nothing new, and never anything else, is taken away
ITEMS, DEPTH, TEXT = 8, 3, 160
VOID = {'~': 'void'}
LIBRARY = ('core::', 'alloc::', 'std::', 'hashbrown::', 'compiler_builtins::', '__rustc')
STD = ('core::', 'alloc::', 'std::', 'hashbrown::')


def bare(name):
    """alloc::vec::Vec<shop::Item, alloc::alloc::Global> is Vec, and &mut [u8] stays as it is."""
    depth, out = 0, ''
    for i, c in enumerate(name):
        if c == '<': depth += 1
        elif c == '>' and name[i - 1:i] != '-': depth -= 1
        elif not depth: out += c
    return out.split('::')[-1].strip() if out and out[0] not in '&*([{' else name


def head(name):
    """The path of a type without what stands between < and >."""
    return name.split('<', 1)[0]


class Memory:
    """The program's memory. Between two stops nothing changes, so what was read is kept until the next one."""
    def __init__(self, process): self.process = process; self.error = lldb.SBError(); self.had = {}; self.part = None

    def read(self, at, size):
        if size <= 0: return b''
        if at < 4096 or size > 1 << 20: return None
        p = self.part
        if p and p[0] <= at and at + size <= p[1]: return p[2][at - p[0]:at - p[0] + size]
        key = (at, size); got = self.had.get(key)
        if got is None:
            got = self.process.ReadMemory(at, size, self.error)
            if not self.error.Success() or got is None or len(got) != size: return None
            self.had[key] = got
        return got

    def ahead(self, at, size):
        """The room of one function, read at once: every question to the program costs time, however small."""
        self.part = None; b = self.read(at, size)
        if b: self.part = (at, at + size, b)

    def word(self, at):
        b = self.read(at, 8)
        return None if b is None else int.from_bytes(b, 'little')


class Types:
    """For every type of the program a small function that turns its bytes into plain data."""
    def __init__(self, target, memory): self.target = target; self.memory = memory; self.known = {}; self.tables = None

    def reader(self, t):
        t = t.GetCanonicalType(); key = (t.GetName(), t.GetByteSize())
        f = self.known.get(key)
        if f is None:
            self.known[key] = lambda b, at, d: {'~': '…'}
            try: f = self.make(t, key[0] or '')
            except Exception: f = None
            if f is None: f = (lambda n: lambda b, at, d: {'~': n})(bare(key[0] or '?'))
            self.known[key] = f
        return f

    def see(self, t, at, d=DEPTH):
        size = t.GetByteSize(); b = self.memory.read(at, size) if size else b''
        if b is None: return {'~': bare(t.GetName() or '?')}
        try: return self.reader(t)(b, at, d)
        except Exception: return {'~': bare(t.GetName() or '?')}

    @staticmethod
    def fields(t): return [(f.GetName() or '', f.GetOffsetInBytes(), f.GetType()) for f in (t.GetFieldAtIndex(i) for i in range(t.GetNumberOfFields()))]

    def field(self, t, *path):
        """The place and the type of a field inside a field, by name."""
        at = 0
        for want in path:
            for n, o, ft in self.fields(t):
                if n == want: at += o; t = ft; break
            else: return None
        return at, t

    def deep(self, t, name, limit=6):
        """The first field with this name, however deep: library types wrap their parts in several layers."""
        level = [(0, t)]
        for _ in range(limit):
            nxt = []
            for at, u in level:
                for n, o, ft in self.fields(u):
                    if n == name: return at + o, ft
                    if ft.GetTypeClass() == lldb.eTypeClassStruct: nxt.append((at + o, ft))
            level = nxt
        return None

    def items(self, t, at, n, d, name, stride=None):
        out = {'~': name, 'n': n}
        if d > 0:
            size = stride or t.GetByteSize(); k = min(n, ITEMS); b = self.memory.read(at, size * k) if size and k else b''
            if b is None: return {'~': name, 'n': n}
            f = self.reader(t); own = t.GetByteSize(); out['i'] = [f(b[i * size:i * size + own], at + i * size, d - 1) for i in range(k)]
        return out

    def text(self, at, n):
        if n == 0: return ''
        b = self.memory.read(at, min(n, TEXT * 4))
        if b is None: return {'~': 'str', '=': '', 'n': n}
        s = b.decode('utf-8', 'ignore')
        return s if len(s) <= TEXT and n <= TEXT * 4 else {'~': 'str', '=': s[:TEXT], 'n': n}

    def dynamic(self, at, table, d, trait):
        """What stands behind a `dyn Trait`: the name of the real type is in the name of its table of methods."""
        if self.tables is None:
            self.tables = {}
            for v in self.target.FindGlobalVariables('vtable[}$]', 1 << 20, lldb.eMatchTypeRegex): self.tables[v.GetLoadAddress()] = v.GetName()
        m = re.match(r'^<(.+) as .+>::\{vtable', self.tables.get(table) or ''); name = m.group(1) if m else None
        for i, how in ((0, r'(?:drop_in_place|drop_glue)(?:::)?<(.+?)>(?:::h[0-9a-f]{16})?$'), (3, r'^<(.+) as .+>::\w+')):
            code = None if name else self.memory.word(table + 8 * i)
            m = code and re.search(how, self.target.ResolveLoadAddress(code).GetSymbol().GetName() or '')
            if m: name = m.group(1)
        self.tables[table] = '<' + (name or '') + ' as >::{vtable}'
        if name:
            t = self.target.FindFirstType(name)
            if t.IsValid(): return self.see(t, at, d) if t.GetByteSize() else {'~': bare(name)}
            return {'~': bare(name)}
        return {'~': 'dyn ' + trait.split('<')[0].split('::')[-1]}

    def make(self, t, name):
        T, kind, size, mem = lldb, t.GetTypeClass(), t.GetByteSize(), self.memory
        if kind == T.eTypeClassBuiltin: return self.plain(t, name, size)
        if kind == T.eTypeClassEnumeration:
            names = {}; ms = t.GetEnumMembers()
            for i in range(ms.GetSize()):
                m = ms.GetTypeEnumMemberAtIndex(i); names[m.GetValueAsUnsigned() & (1 << 8 * size) - 1] = m.GetName().split('::')[-1]
            own = bare(name); return lambda b, at, d: {'~': own, '=': names.get(int.from_bytes(b, 'little'), '?'), 'e': 1}
        if kind == T.eTypeClassArray:
            el = t.GetArrayElementType(); n = size // el.GetByteSize() if el.GetByteSize() else 0
            f, w = self.reader(el), el.GetByteSize()
            return lambda b, at, d: {'~': 'array', 'n': n, 'i': [f(b[i * w:i * w + w], at + i * w if at else 0, d - 1) for i in range(min(n, ITEMS))]} if d > 0 else {'~': 'array', 'n': n}
        if kind in (T.eTypeClassPointer, T.eTypeClassReference):
            to = t.GetPointeeType()
            if to.GetTypeClass() == T.eTypeClassFunction or to.IsFunctionType():
                return lambda b, at, d: {'~': 'function', '=': bare(self.target.ResolveLoadAddress(int.from_bytes(b, 'little')).GetFunction().GetName() or 'fn')}
            raw = name.startswith('*') or to.GetName() in ('void', '()'); hollow = to.GetByteSize() == 0
            def through(b, at, d):
                p = int.from_bytes(b, 'little')
                if hollow and not raw: return self.reader(to)(b'', 0, d)
                if raw or p < 4096: return {'~': 'pointer', '=': hex(p)}
                return self.see(to, p, d)
            return through
        if kind not in (T.eTypeClassStruct, T.eTypeClassUnion, T.eTypeClassClass): return None
        h, own, fs = head(name), bare(name), self.fields(t)
        by = {n: (o, ft) for n, o, ft in fs}
        word = lambda b, o: int.from_bytes(b[o:o + 8], 'little')
        # Pointers that also carry a length or a table of methods.
        if 'data_ptr' in by and 'length' in by:
            p, n = by['data_ptr'][0], by['length'][0]; el = by['data_ptr'][1].GetPointeeType()
            if re.search(r'\bstr\b', name.split('<')[-1]) and el.GetByteSize() == 1: return lambda b, at, d: self.text(word(b, p), word(b, n))
            if re.search(r'\b(Path|OsStr)\b', name): return lambda b, at, d: self.text(word(b, p), word(b, n))
            return lambda b, at, d: self.items(el, word(b, p), word(b, n), d, 'slice')
        if 'pointer' in by and 'vtable' in by:
            p, v = by['pointer'][0], by['vtable'][0]; trait = re.sub(r'^.*?\bdyn\s+', '', name).split(',')[0].split(' + ')[0].rstrip('>')
            return lambda b, at, d: self.dynamic(word(b, p), word(b, v), d, trait)
        if re.search(r'\{async_\w+_env#\d+\}$', name): return lambda b, at, d: {'~': 'future'}
        if '$variants$' in by: return self.enum(t, name, by['$variants$'])
        lib = name.startswith(STD)
        if lib:
            f = self.library(t, h, own, by, size)
            if f: return f
        # A tuple, a tuple struct, or a struct with names.
        if fs and all(re.match(r'^__\d+$', n) for n in by):
            parts = [(o, ft) for _, o, ft in fs if ft.GetByteSize() or not (ft.GetName() or '').startswith('core::marker')]; tup = name.startswith('(')
            if lib and not tup: return None
            def seen(b, at, d):
                out = {'~': 'tuple' if tup else own, 'n': len(parts)}
                if not tup: out['u'] = 1
                if d > 0 or tup: out['i'] = [self.part(b, at, o, ft, d - 1) for o, ft in parts[:ITEMS]]
                return out
            return seen
        if name in ('()', 'void'): return lambda b, at, d: {'~': 'tuple', 'n': 0, 'i': []}
        if lib: return None
        if 'closure_env' in name: return lambda b, at, d: {'~': 'closure'}
        named = [(n, o, ft) for n, o, ft in fs if not (ft.GetName() or '').startswith('core::marker::PhantomData')]
        def struct_(b, at, d):
            out = {'~': own}
            if named: out['n'] = len(named)
            if d > 0 and named: out['f'] = [[n, self.part(b, at, o, ft, d - 1)] for n, o, ft in named[:ITEMS]]
            return out
        return struct_

    def part(self, b, at, o, t, d): return self.reader(t)(b[o:o + t.GetByteSize()], at + o if at else 0, d)

    def plain(self, t, name, size):
        T, k = lldb, t.GetBasicType()
        if k == T.eBasicTypeVoid or size == 0: return lambda b, at, d: {'~': 'tuple', 'n': 0, 'i': []}
        if k == T.eBasicTypeBool: return lambda b, at, d: b[0] == 1
        if k in (T.eBasicTypeFloat, T.eBasicTypeDouble, T.eBasicTypeHalf):
            code = {2: '<e', 4: '<f', 8: '<d'}[size]
            def number(b, at, d):
                v = struct.unpack(code, b)[0]
                if v != v or abs(v) == float('inf'): return {'~': 'float', '=': str(v).replace('nan', 'NaN')}
                return float('%.7g' % v) if size == 4 else v
            return number
        if k == T.eBasicTypeChar32 or name in ('char32_t', 'char') and size == 4:
            return lambda b, at, d: {'~': 'char', '=': chr(int.from_bytes(b, 'little')) if int.from_bytes(b, 'little') < 0x110000 else '?'}
        signed = k in (T.eBasicTypeSignedChar, T.eBasicTypeChar, T.eBasicTypeShort, T.eBasicTypeInt, T.eBasicTypeLong, T.eBasicTypeLongLong, T.eBasicTypeInt128)
        def whole(b, at, d):
            v = int.from_bytes(b, 'little', signed=signed)
            return v if abs(v) < 1 << 53 else {'~': 'number', '=': str(v)}
        return whole

    def enum(self, t, name, variants):
        """An enum that carries values. Which variant it is stands in a number, or is told by a value that cannot otherwise be there."""
        base, u = variants; own, discr, table, other = bare(name), None, {}, None
        std = head(name) in ('core::option::Option', 'core::result::Result', 'core::ops::control_flow::ControlFlow', 'core::task::poll::Poll', 'alloc::borrow::Cow')
        for n, o, vt in self.fields(u):
            inner = {a: (b, c) for a, b, c in self.fields(vt)}
            if '$discr$' in inner and discr is None: discr = (base + o + inner['$discr$'][0], inner['$discr$'][1].GetByteSize())
            if 'value' not in inner: continue
            # The places of its parts are counted from the start of the whole enum.
            value = inner['value'][1]; label = bare(value.GetName() or '?')
            fs = [(a, base + o + b, c) for a, b, c in self.fields(value)]
            it = (label, fs, bool(fs) and all(re.match(r'^__\d+$', a) for a, _, _ in fs)); num = n[len('$variant$'):]
            if num: table[int(num)] = it
            else: other = it
        table = {self.told(k, discr, other): v for k, v in table.items()} if discr else {}
        cow = head(name) == 'alloc::borrow::Cow'
        def seen(b, at, d):
            it = table.get(int.from_bytes(b[discr[0]:discr[0] + discr[1]], 'little'), other) if discr else other
            if it is None: return {'~': own}
            label, fs, tup = it
            if not fs: return {'~': label, '=': ''} if std else {'~': own, '=': label, 'e': 1}
            if cow: return self.part(b, at, fs[0][1], fs[0][2], d)
            out = {'~': label if std else own + '::' + label, 'n': len(fs)}
            if tup: out['u'] = 1
            # Some(...) and Ok(...) are wrapping, not a level of their own.
            e = d if std else d - 1
            if e >= 0:
                if tup: out['i'] = [self.part(b, at, o, ft, e) for _, o, ft in fs[:ITEMS]]
                else: out['f'] = [[a, self.part(b, at, o, ft, e)] for a, o, ft in fs[:ITEMS]]
            return out
        return seen

    def told(self, number, discr, other):
        """The number that stands for a variant. LLDB keeps only the lower half of a long one, so the rest is worked out:
        unused values are taken from the top, or, where a capacity stands, from the first one that is too large for it."""
        at, size = discr
        if size < 8 or number >= 1 << 32: return number & (1 << 8 * size) - 1
        if number >= 1 << 31: return (1 << 64) - (1 << 32) + number
        level = [(o, t) for _, o, t in other[1]] if other else []; high = False
        while level and not high:
            level = [(o, t) for o, t in level if o <= at < o + t.GetByteSize()]
            high = any(re.search(r'NoHighBit|raw_vec::Cap$', t.GetName() or '') for _, t in level)
            level = [(o + b, c) for o, t in level for _, b, c in self.fields(t)]
        return (1 << 63) + number if high else number

    def library(self, t, h, own, by, size):
        """The types of the standard library that hold other values."""
        mem = self.memory; word = lambda b, o: int.from_bytes(b[o:o + 8], 'little'); arg = lambda u, i: u.GetTemplateArgumentType(i)
        if h in ('alloc::vec::Vec', 'alloc::string::String', 'std::path::PathBuf', 'std::ffi::os_str::OsString'):
            v = t; base = 0
            while head(v.GetName()) != 'alloc::vec::Vec':
                _, o, v = next(f for f in self.fields(v) if f[2].GetByteSize()); base += o
            n = self.deep(v, 'len'); p = self.deep(v, 'pointer')
            if not n or not p: return None
            no, po = base + n[0], base + p[0]
            if own != 'Vec': return lambda b, at, d: self.text(word(b, po), word(b, no))
            el = arg(v, 0); return lambda b, at, d: self.items(el, word(b, po), word(b, no), d, 'Vec')
        if h == 'alloc::collections::vec_deque::VecDeque':
            n, p, s, c = self.deep(t, 'len'), self.deep(t, 'pointer'), self.deep(t, 'head'), self.deep(t, 'cap'); el = arg(t, 0); w = el.GetByteSize()
            if not (n and p and s and c): return None
            def deque(b, at, d):
                k, cap, first = word(b, n[0]), word(b, c[0]), word(b, s[0]); out = {'~': own, 'n': k}
                if d > 0 and w: out['i'] = [self.see(el, word(b, p[0]) + (first + i) % max(cap, 1) * w, d - 1) for i in range(min(k, ITEMS))]
                return out
            return deque
        if h in ('std::collections::hash::map::HashMap', 'std::collections::hash::set::HashSet', 'hashbrown::map::HashMap', 'hashbrown::set::HashSet'):
            c, m, n = self.deep(t, 'ctrl', 9), self.deep(t, 'bucket_mask', 9), self.deep(t, 'items', 9)
            if not (c and m and n): return None
            co = c[0]; K, V = arg(t, 0), arg(t, 1); keyed = own == 'HashMap'
            pair = self.pair(t)
            def table(b, at, d):
                k = word(b, n[0]); out = {'~': own, 'n': k}
                if d <= 0: return out
                ctrl, mask = word(b, co), word(b, m[0]); got = []; w = pair.GetByteSize()
                if k and w:
                    marks = mem.read(ctrl, min(mask + 1, 1 << 16)) or b''
                    for i, x in enumerate(marks):
                        if x < 128:
                            got.append(self.see(pair, ctrl - (i + 1) * w, d + 1))
                            if len(got) >= min(k, ITEMS): break
                rows = [g['i'] for g in got if isinstance(g, dict) and g.get('i')]
                if keyed: out['k'] = [[r[0], self.cut(r[1], d - 1)] for r in rows if len(r) > 1]
                else: out['i'] = [r[0] for r in rows]
                return out
            return table
        if h in ('alloc::collections::btree::map::BTreeMap', 'alloc::collections::btree::set::BTreeSet'):
            return self.tree(t, own)
        if h in ('alloc::rc::Rc', 'alloc::sync::Arc'):
            p = self.deep(t, 'pointer')
            if not p or p[1].GetTypeClass() != lldb.eTypeClassPointer: return None
            box = p[1].GetPointeeType(); inner = self.field(box, 'value') or self.field(box, 'data')
            if not inner: return None
            return lambda b, at, d: self.see(inner[1], word(b, p[0]) + inner[0], d)
        if h == 'alloc::boxed::Box':
            p = self.deep(t, 'pointer') or self.deep(t, '__0')
            return (lambda b, at, d: self.part(b, at, p[0], p[1], d)) if p else None
        if h in ('core::cell::Cell', 'core::cell::UnsafeCell', 'core::mem::manually_drop::ManuallyDrop', 'core::pin::Pin', 'core::num::wrapping::Wrapping', 'core::num::nonzero::NonZero', 'core::cmp::Reverse', 'core::mem::maybe_uninit::MaybeUninit', 'core::mem::maybe_dangling::MaybeDangling') or h.startswith('core::sync::atomic::') or h.startswith('core::num::niche_types::'):
            f = [x for x in self.fields(t) if x[2].GetByteSize()]
            return (lambda b, at, d: self.part(b, at, f[-1][1], f[-1][2], d)) if f else None
        if h in ('core::cell::RefCell', 'std::sync::poison::mutex::Mutex', 'std::sync::poison::rwlock::RwLock', 'std::sync::mutex::Mutex', 'std::sync::rwlock::RwLock'):
            f = by.get('value') or by.get('data')
            return (lambda b, at, d: {'~': own, 'n': 1, 'u': 1, 'i': [self.part(b, at, f[0], f[1], d)]}) if f else None
        if h in ('core::cell::Ref', 'core::cell::RefMut'):
            p = self.deep(t, 'pointer')
            return (lambda b, at, d: self.see(p[1].GetPointeeType(), word(b, p[0]), d)) if p and p[1].GetTypeClass() == lldb.eTypeClassPointer else None
        if own in ('MutexGuard', 'RwLockReadGuard', 'RwLockWriteGuard') and 'lock' in by:
            return lambda b, at, d: self.part(b, at, by['lock'][0], by['lock'][1], d)
        if h == 'core::time::Duration':
            return lambda b, at, d: {'~': 'Duration', '=': '%gs' % (word(b, by['secs'][0]) + int.from_bytes(b[by['nanos'][0]:by['nanos'][0] + 4], 'little') / 1e9)}
        if h.startswith('core::ops::range::Range'):
            fs = [(n, o, ft) for n, (o, ft) in by.items() if n in ('start', 'end')]
            return (lambda b, at, d: {'~': own, 'n': len(fs), 'f': [[n, self.part(b, at, o, ft, d - 1)] for n, o, ft in fs]}) if fs else None
        return None

    def cut(self, v, d):
        """A value that was read deeper than is wanted, made as shallow as the others."""
        if type(v) is not dict or not any(k in v for k in 'ikf'): return v
        if d <= 0 and '~' in v and v['~'] not in ('tuple',) and 'u' not in v: return {k: x for k, x in v.items() if k not in 'ikf'}
        out = dict(v)
        for k in 'if':
            if k in out: out[k] = [[r[0], self.cut(r[1], d - 1)] for r in out[k]] if k == 'f' else [self.cut(x, d - 1) for x in out[k]]
        return out

    def pair(self, t):
        """(K, V) as the table of a HashMap stores it."""
        level = [t]
        for _ in range(9):
            nxt = []
            for u in level:
                if head(u.GetName() or '') == 'hashbrown::raw::RawTable': return u.GetTemplateArgumentType(0)
                nxt += [ft for _, _, ft in self.fields(u) if ft.GetTypeClass() == lldb.eTypeClassStruct]
            level = nxt
        raise KeyError('RawTable')

    def tree(self, t, own):
        mem, base = self.memory, 0
        if own == 'BTreeSet':
            f = self.field(t, 'map')
            if not f: return None
            base, t = f
        root, length = self.field(t, 'root'), self.field(t, 'length')
        if not root or not length: return None
        some = self.reader; ref = None
        for n, o, vt in self.fields(self.field(root[1], '$variants$')[1]):
            v = self.field(vt, 'value', '__0')
            if v and self.deep(v[1], 'height'): ref = (o + v[0], v[1])
        height, node = self.deep(ref[1], 'height'), self.deep(ref[1], 'pointer') or self.deep(ref[1], 'node')
        leaf = node[1].GetPointeeType(); keys, vals, count = self.field(leaf, 'keys'), self.field(leaf, 'vals'), self.field(leaf, 'len')
        K, V, wide = keys[1].GetArrayElementType(), vals[1].GetArrayElementType() if vals else None, (leaf.GetByteSize() + 7) // 8 * 8
        ro = base + root[0] + ref[0]; word = lambda b, o: int.from_bytes(b[o:o + 8], 'little')
        def seen(b, at, d):
            n = word(b, base + length[0]); out = {'~': own, 'n': n}
            if d <= 0: return out
            rows = []
            def walk(p, h):
                c = int.from_bytes(mem.read(p + count[0], 2) or b'\0\0', 'little')
                for i in range(min(c, 11) + 1):
                    if h > 0:
                        e = mem.word(p + wide + 8 * i)
                        if e: walk(e, h - 1)
                    if len(rows) >= ITEMS: return
                    if i < c: rows.append((self.see(K, p + keys[0] + i * K.GetByteSize(), d - 1), self.see(V, p + vals[0] + i * V.GetByteSize(), d - 1) if V and V.GetByteSize() else None))
            if n: walk(word(b, ro + node[0]), word(b, ro + height[0]))
            if own == 'BTreeSet': out['i'] = [k for k, _ in rows]
            else: out['k'] = [[k, v] for k, v in rows]
            return out
        return seen


class Function:
    """One function of the project as the compiler made it (a generic function is made once for each type it is used with)."""
    __slots__ = ('fn', 'file', 'line', 'name', 'start', 'end', 'body', 'stops', 'armed', 'calls', 'off', 'back', 'args', 'mock', 'poll', 'hidden', 'iter', 'closure')


class Call:
    __slots__ = ('f', 'top', 'back', 'out', 'line', 'seen', 'event', 'ready', 'future', 'mocked', 'index', 'again', 'spot')


class Strand:
    __slots__ = ('id', 'name', 'stack', 'error')


class Recorder:
    def __init__(self, debugger):
        self.debugger = debugger; self.target = debugger.GetSelectedTarget(); self.work = os.environ['CODEMAP_WORK']
        self.root = os.path.realpath(os.environ['CODEMAP_ROOT']) + os.sep
        # A copy of the project, when one function runs with typed values: its files stand for the real ones.
        self.copy = os.environ.get('CODEMAP_COPY'); self.copy = self.copy and (os.path.realpath(self.copy) + os.sep, os.path.realpath(os.environ['CODEMAP_COPY_OF']) + os.sep)
        self.arm64 = self.target.GetTriple().startswith(('arm64', 'aarch64'))
        self.events, self.files, self.at, self.values, self.known = [], [], {}, [], {}
        self.paths, self.text, self.places, self.functions, self.iters = {}, {}, {}, [], {}
        self.marks = []; self.hushed = False; self.asks = None; self.strands, self.current, self.full, self.thinned, self.trouble = {}, None, False, 0, None
        self.points, self.returns, self.hits, self.same, self.room, self.futures = {}, {}, {}, {}, {}, set()
        self.sent = [0, 0]; self.crash = 0
        self.mocks = {i: {'no': i, 'used': [0] * len(m['rules']), 'passed': 0, 'ready': True} for i, m in enumerate(json.loads(os.environ.get('CODEMAP_MOCKS') or '[]')) if m['file'].endswith('.rs')}
        self.t0 = time.time()

    # ---- Which code belongs to the project ----
    def place(self, spec):
        """The path of a source file inside the project, or None."""
        key = (spec.GetDirectory(), spec.GetFilename())
        if key in self.paths: return self.paths[key]
        full = os.path.join(key[0] or '', key[1] or ''); real = os.path.realpath(full)
        meant = self.copy[1] + real[len(self.copy[0]):] if self.copy and real.startswith(self.copy[0]) else real
        rel = meant[len(self.root):] if meant.startswith(self.root) else None
        if rel and (re.search(r'(^|/)(target|\.cargo|vendor)/', rel) or not rel.endswith('.rs')): rel = None
        self.paths[key] = rel = rel and rel.replace(os.sep, '/')
        if rel and rel not in self.text:
            try:
                with open(real, encoding='utf-8', errors='replace') as f: self.text[rel] = f.read().split('\n')
            except OSError: self.text[rel] = []
        return rel

    def source(self, file, line):
        t = self.text.get(file) or []; return t[line - 1] if 0 < line <= len(t) else ''

    def find(self):
        """Every function of the project. In a large program most of the code is made from libraries, and the names tell that much sooner than the lines do."""
        module = self.target.GetModuleAtIndex(0); seen = set()
        for y in module.symbols:
            if y.GetType() != lldb.eSymbolTypeCode or (y.GetName() or '').startswith(LIBRARY): continue
            a = y.GetStartAddress(); lo = a.GetFileAddress()
            if lo in seen: continue
            seen.add(lo); first = a.GetLineEntry(); file = first.IsValid() and self.place(first.GetFileSpec())
            if not file: continue
            fn = a.GetFunction()
            if not fn.IsValid() or fn.GetStartAddress().GetFileAddress() != lo: continue
            f = self.function(fn, file, first.GetLine())
            if f: self.functions.append(f)

    def lines(self, f):
        """The first instruction of each line of a function, looked up when it is called for the first time."""
        cu = f.start.GetCompileUnit(); lo, hi = f.start.GetFileAddress(), f.end.GetFileAddress(); a, b, last, out = 0, cu.GetNumLineEntries(), None, []; n = b
        while a < b:
            m = (a + b) // 2
            if cu.GetLineEntryAtIndex(m).GetStartAddress().GetFileAddress() < lo: a = m + 1
            else: b = m
        for i in range(a, n):
            e = cu.GetLineEntryAtIndex(i); at = e.GetStartAddress(); line = e.GetLine()
            if at.GetFileAddress() >= hi: break
            if not line or self.place(e.GetFileSpec()) != f.file: last = None; continue
            if line != last and at.GetFileAddress() != lo: out.append((at, line))
            last = line
        # Constants that are put ready at the start of a function carry the line where they are used: not a line that runs yet.
        low = min((n for _, n in out if n > f.line), default=0)
        while low and out and out[0][1] > low: out.pop(0)
        return out

    def function(self, fn, file, line):
        name = fn.GetName() or ''; src = self.source(file, line)
        if 'codemap_' in name.replace('codemap_recorder', ''):
            if 'codemap_mocked__' in name: self.marks.append(fn)
            return False
        closure = '{closure' in name.split('>::')[-1] or re.search(r'\{\{?(closure|async)', name.split('::')[-1])
        poll = bool(re.search(r'\{(async_fn|async_block|async_closure)|\{\{?closure', name)) and 'async' in ' '.join(self.source(file, l) for l in range(max(1, line - 1), line + 1)) and bool(closure)
        short = bare(re.sub(r'(::\{[^}]*\}+(#\d+)?)+$', '', self.plainly(name)))
        # What a derive or a macro writes is not in the file: a function of the project has its name on its first line.
        if not closure and not re.search(r'\bfn\s+(r#)?' + re.escape(short) + r'\b', ' '.join(self.source(file, l) for l in range(line, line + 3))): return False
        if closure and not poll and '|' not in src and '|' not in self.source(file, line + 1): return False
        f = Function(); f.fn = fn; f.file = file; f.line = line; f.poll = poll; f.closure = bool(closure); f.hidden = not closure and bool(re.search(r'\basync\s+(unsafe\s+)?fn\b', src))
        f.name = self.shown(name, short) if not closure or poll and 'fn' in src else '(anonymous)'
        # The compiler names what a `for` goes through `iter`: only a program that writes such a name itself has it shown.
        if file not in self.iters: self.iters[file] = max((i for i, l in enumerate(self.text.get(file) or [], 1) if 'iter' in l and re.search(r'\biter\b\s*[:,)=|]', l)), default=0)
        f.iter = self.iters[file] >= line
        f.stops, f.armed, f.calls, f.off, f.body, f.mock = None, None, 0, False, None, None
        f.start, f.end = fn.GetStartAddress(), fn.GetEndAddress(); f.back = None
        return f

    @staticmethod
    def plainly(name):
        """<shop::Bulk as shop::Discount>::amount::<T> without what it was made for."""
        name = re.sub(r'::h[0-9a-f]{16}$', '', name)
        while name.endswith('>') and '::<' in name:
            depth = 0
            for i in range(len(name) - 1, -1, -1):
                if name[i] == '>' and name[i - 1:i] != '-': depth += 1
                elif name[i] == '<':
                    depth -= 1
                    if not depth: break
            if name[i - 2:i] != '::': break
            name = name[:i - 2]
        return name

    def shown(self, name, short):
        """Cart::add for a method, round for a function on its own."""
        name = re.sub(r'(::\{(?!impl)[^}]*\}+(#\d+)?)+$', '', self.plainly(name))
        if name.startswith('<'):
            depth = 0
            for i, c in enumerate(name):
                if c == '<': depth += 1
                elif c == '>' and name[i - 1] != '-':
                    depth -= 1
                    if not depth: break
            inner, depth = name[1:i], 0
            for j, c in enumerate(inner):
                if c == '<': depth += 1
                elif c == '>' and inner[j - 1] != '-': depth -= 1
                elif not depth and inner.startswith(' as ', j): inner = inner[:j]; break
            return bare(inner) + '::' + short
        parts = re.sub(r'<.*>', '', name).split('::')
        return parts[-2] + '::' + short if len(parts) > 1 and parts[-2][:1].isupper() else short

    # ---- Stops ----
    def point(self, address, what):
        at = address.GetLoadAddress(self.target); had = self.points.get(at)
        if had: had[1].append(what); return
        b = self.target.BreakpointCreateBySBAddress(address); self.points[at] = [b, [what]]

    def drop(self, at, what):
        p = self.points.get(at)
        if not p: return
        p[1] = [w for w in p[1] if w is not what and w != what]
        if not p[1]: self.target.BreakpointDelete(p[0].GetID()); del self.points[at]

    def arm(self, f):
        """The lines of a function get their stops when it is called for the first time."""
        if f.stops is None: f.stops = self.lines(f); t = f.fn.GetType().GetFunctionReturnType(); f.back = t if t.IsValid() else None
        f.armed = []; body = f.start.GetFileAddress() + f.fn.GetPrologueByteSize(); first = None
        for a, line in f.stops:
            if a.GetFileAddress() < body: continue
            what = ('l', f, line); self.point(a, what); f.armed.append((a.GetLoadAddress(self.target), what))
            if a.GetFileAddress() == body: first = True
        if not first:
            a = lldb.SBAddress(f.start); a.OffsetAddress(f.fn.GetPrologueByteSize()); what = ('b', f, 0); self.point(a, what); f.armed.append((a.GetLoadAddress(self.target), what))

    def quiet(self, f):
        """A function that is called over and over: from here on it runs at full speed."""
        if f.off or f.mock: return
        f.off = True; self.thinned += 1; self.drop(f.start.GetLoadAddress(self.target), ('e', f, 0))
        if not any(c.f is f for s in self.strands.values() for c in s.stack): self.disarm(f)

    def disarm(self, f):
        for at, what in f.armed or []: self.drop(at, what)
        f.armed = []

    # ---- Writing down ----
    def add(self, s, ev):
        if s is not self.current:
            self.current = s; self.events.append(['t', s.id, s.name])
        self.events.append(ev)
        if len(self.events) >= MAX_EVENTS: self.end()

    def end(self):
        if self.full: return
        self.full = True
        for b, what in self.points.values():
            if what[0][0] != 'm': b.SetEnabled(False)          # how often a mock answers is still counted

    def keep(self, v):
        if type(v) is not dict: return v
        key = json.dumps(v, separators=(',', ':'))
        if len(key) < 48: return v
        i = self.known.get(key)
        if i is None: i = self.known[key] = len(self.values); self.values.append(v)
        return [i]

    def variables(self, c, frame, at, now):
        """What each name holds now. Where a name lives is worked out once for each stop, and then only the memory is read."""
        key = (at, c.f.start.GetFileAddress()); plan = self.places.get(key); sp = frame.GetSP()
        if plan is None:
            plan, seen = [], {}
            for v in frame.GetVariables(True, True, False, True):
                n, a, t = v.GetName(), v.GetLoadAddress(), v.GetType()
                if not n or n.startswith(('__', '_task_context', '{')) or n == 'iter' and not c.f.iter or a == lldb.LLDB_INVALID_ADDRESS or not t.IsValid(): continue
                line = v.GetDeclaration().GetLine()
                seen[n] = (n, a - sp if sp <= a <= c.top + 256 else None, t, v.GetValueType() == lldb.eValueTypeVariableArgument, line)
            self.places[key] = plan = list(seen.values()); own = [(p[1], p[1] + p[2].GetByteSize()) for p in plan if p[1] is not None]
            lo, hi = min((a for a, _ in own), default=0), max((b for _, b in own), default=0); self.room[key] = (lo, hi - lo) if len(own) > 1 and hi - lo <= 4096 else None
        room = self.room[key]
        if room: self.memory.ahead(sp + room[0], room[1])
        slow = {v.GetName(): v.GetLoadAddress() for v in frame.GetVariables(True, True, False, True)} if any(p[1] is None for p in plan) else {}
        out = []
        for n, off, t, arg, line in plan:
            if not arg and line >= now and not (c.f.poll and line == c.f.line or now == 0 and c.f.closure): continue        # it gets its value on this line or later
            # When an async function goes on, only what it kept in its future is still there; the rest is made anew.
            a = slow.get(n) if off is None else sp + off
            if c.again and line < c.again and not (a and c.future[0] <= a < c.future[0] + c.future[3]): continue
            if a and a != lldb.LLDB_INVALID_ADDRESS: out.append((n, self.types.see(t, a), arg))
        return out

    def changes(self, c, frame, at, now=0):
        out = {}
        for n, v, arg in self.variables(c, frame, at, now):
            key = json.dumps(v, separators=(',', ':'))
            if c.seen.get(n) == key: continue
            # In a function with much room of its own the inputs are only in place at its first line.
            fresh = n not in c.seen; c.seen[n] = key; v = self.keep(v)
            if (arg or now == 0 or c.f.poll) and fresh and c.event is not None and not c.line: c.event[4][n] = v
            else: out[n] = v
        return out

    # ---- What can happen ----
    def strand(self, thread):
        s = self.strands.get(thread.GetThreadID())
        if s is None:
            s = self.strands[thread.GetThreadID()] = Strand(); s.id = len(self.strands) - 1; s.name = 'main' if thread.GetIndexID() == 1 else thread.GetName() or 'thread'; s.stack = []; s.error = None
        return s

    def gone(self, s, sp, entry=False):
        """Functions the stack has already left: a panic went through them."""
        while s.stack and (sp > s.stack[-1].top or entry and sp == s.stack[-1].top):
            self.leave(s, 'x' if s.error else 'r', s.error or VOID)
        if not entry: s.error = None if s.error and not self.panicking(s) else s.error

    def panicking(self, s): return bool(s.stack)

    def leave(self, s, how, value):
        c = s.stack.pop(); n = self.returns.get(c.back)
        if n: n[0] -= 1
        if c.f.hidden: return
        if c.f.poll and how == 'r' and type(value) is dict:
            if value.get('~') == 'Pending': how, value = 'y', VOID
            elif value.get('~') == 'Ready': value = (value.get('i') or [VOID])[0]; self.futures.discard(c.future); value = VOID if value == {'~': 'tuple', 'n': 0, 'i': []} else value
        self.add(s, [how, self.keep(value)])
        if c.f.off and c.f.armed and not any(k.f is c.f for t in self.strands.values() for k in t.stack): self.disarm(c.f)

    def entered(self, s, f, frame, sp):
        self.gone(s, sp, True); s.error = None if not s.stack else s.error
        if s.stack and s.stack[-1].mocked: return
        f.calls += 1
        if f.calls > CALLS: self.quiet(f); return
        if f.armed is None: self.arm(f)
        c = Call(); c.f, c.top, c.line, c.seen, c.ready, c.out, c.future = f, sp, 0, {}, False, 0, None; c.mocked = False; c.index = 0; c.again = 0; c.spot = None
        reg = lambda n: frame.FindRegister(n).GetValueAsUnsigned()
        if self.arm64: c.back = reg('lr') & 0x0000ffffffffffff; c.out = reg('x8')
        else: c.back = self.memory.word(sp) or 0; c.out = reg('rdi')
        r = self.returns.get(c.back)
        if r is None:
            r = self.returns[c.back] = [0, 0]; self.point(lldb.SBAddress(c.back, self.target), ('r', None, 0))
        r[0] += 1; r[1] = 0
        s.stack.append(c)
        if f.hidden: c.event = None; return
        i = self.at.get(f.file)
        if i is None: i = self.at[f.file] = len(self.files); self.files.append(f.file)
        c.event = ['c', i, f.line, f.name, {}]; self.add(s, c.event); c.index = len(self.events) - 1

    def begun(self, s, frame, at):
        """The function has put its inputs in place: now they can be read."""
        c = s.stack[-1]; c.ready = True
        if c.event is None: return
        if c.f.poll:
            at0, size = self.first(frame); c.future = (at0, c.f.name, c.f.line, size)
            if c.future in self.futures: c.event.append(1); c.again = -1; return
            self.futures.add(c.future)
            if self.opening(c.f, frame): return
        c.event[4].update(self.changes(c, frame, at))

    @staticmethod
    def first(frame):
        for v in frame.GetVariables(True, False, False, False): 
            p = v.GetChildAtIndex(0) if v.GetChildAtIndex(0).GetValueAsUnsigned() else v; return p.GetValueAsUnsigned(), p.GetType().GetPointeeType().GetByteSize()
        return 0, 0

    def line(self, s, f, frame, sp, at, n):
        self.gone(s, sp)
        if not s.stack or s.stack[-1].f is not f: return
        # A panic on its way out tidies up at the first or last line of a function. The step stays where it went wrong.
        if s.error and (n == f.line or self.source(f.file, n).strip() == '}'): return
        c = s.stack[-1]; h = self.hits[at] = self.hits.get(at, 0) + 1
        if not c.ready: self.begun(s, frame, at)
        if not c.line and self.opening(f, frame): return
        if c.again < 0: c.again = n
        if c.mocked or c.event is None: return
        # The same place again within one call is the next round of a loop.
        if c.line == n and c.spot != at:
            # One line has several places where it begins, such as each part of a chain of calls. Most are only ever passed on the way through that line.
            # The line of a loop is come back to from inside it, so that one stays: its first rounds can have been empty.
            k = self.same.get(at, 0)
            if k >= 0:
                self.same[at] = k + 1
                if k + 1 >= SAME and not LOOPS.search(self.source(f.file, n)): self.drop(at, ('l', f, n))
            return
        self.same[at] = -1
        ch = self.changes(c, frame, at, n); c.line = n; c.spot = at; self.add(s, ['l', n, ch] if ch else ['l', n])
        if h > HITS: self.thinned += 1; self.drop(at, ('l', f, n))

    def opening(self, f, frame):
        """An async function first stops at its opening brace, before its inputs are in place."""
        e = frame.GetLineEntry(); src = self.source(f.file, e.GetLine()); k = e.GetColumn()
        return f.poll and 0 < k <= len(src) and (src[k - 1] == '{' or e.GetLine() == f.line and src.rstrip().endswith('{'))

    def returned(self, s, at, frame, sp):
        while s.stack and s.stack[-1].top < sp and s.stack[-1].back != at: self.leave(s, 'x' if s.error else 'r', s.error or VOID)
        r = self.returns.get(at)
        if s.stack and s.stack[-1].back == at and sp >= s.stack[-1].top:
            c = s.stack[-1]
            try: v = self.result(c, frame)
            except Exception as e: v = {'~': '?'}; self.trouble = self.trouble or 'result: %r' % e
            self.leave(s, 'r', v); s.error = None
        elif r:
            r[1] += 1
            if r[1] > 40 and r[0] <= 0: self.drop(at, ('r', None, 0)); del self.returns[at]

    def mocked(self, s, frame):
        """The lines that were put into a mocked function say which answer it gives, or -1 when it runs for real."""
        a, b = ('x0', 'x1') if self.arm64 else ('rdi', 'rsi'); no, rule = (struct.unpack('<i', struct.pack('<I', frame.FindRegister(n).GetValueAsUnsigned() & 0xffffffff))[0] for n in (a, b))
        if no == -1: self.hushed = rule == 1
        m = self.mocks.get(no)
        if not m: return
        if rule < 0: m['passed'] += 1
        else: m['used'][rule] += 1
        c = s.stack[-1] if s.stack else None
        if self.full or not c or c.event is None: return
        # What it took to choose the answer is not part of the run.
        if self.current is s and not any(e[0] == 't' for e in self.events[c.index + 1:]): del self.events[c.index + 1:]; c.line = 0
        if rule >= 0 and not self.real(no, rule): self.add(s, ['m', no, rule]); c.mocked = True

    def real(self, no, rule):
        if self.asks is None: self.asks = json.loads(os.environ['CODEMAP_MOCKS'])
        return self.asks[no]['rules'][rule].get('then') == 'real'

    # ---- What a function gave back ----
    def scalars(self, t, at=0, out=None):
        """The simple values a type is made of, and where they stand in it."""
        out = [] if out is None else out; k = t.GetCanonicalType(); kind = k.GetTypeClass()
        if kind == lldb.eTypeClassArray:
            el = k.GetArrayElementType(); w = el.GetByteSize()
            for i in range(k.GetByteSize() // w if w else 0): self.scalars(el, at + i * w, out)
        elif k.GetNumberOfFields():
            for n, o, ft in Types.fields(k): self.scalars(ft, at if n == 'value' and '$Variant' in (k.GetName() or '') else at + o, out)
        elif k.GetByteSize() and kind not in (lldb.eTypeClassStruct, lldb.eTypeClassUnion): out.append((at, k.GetByteSize(), k.GetBasicType() in (lldb.eBasicTypeFloat, lldb.eBasicTypeDouble)))
        return out

    def result(self, c, frame):
        t = c.f.back; size = t.GetByteSize() if t else 0
        if not size: return VOID
        reg = lambda n: frame.FindRegister(n).GetValueAsUnsigned()
        if size > 16: return self.types.see(t, c.out)
        ints, floats = [('x0', 'x1'), ('v0', 'v1')] if self.arm64 else [('rax', 'rdx'), ('xmm0', 'xmm1')]
        def real(i, n):
            d = frame.FindRegister(floats[i]).GetData(); e = lldb.SBError(); return bytes(d.ReadRawData(e, 0, n))
        parts, same = {}, True
        for o, n, fl in self.scalars(t): same = same and parts.get(o, (n, fl)) == (n, fl); parts[o] = (n, fl)
        # Parts of one kind that share a place (the variants of an enum) are one value for the machine.
        places = sorted(parts); apart = same and all(a + parts[a][0] <= b for a, b in zip(places, places[1:])); out = bytearray(16)
        if apart and 0 < len(places) <= 2 and not (t.GetTypeClass() == lldb.eTypeClassArray and len(places) > 1):
            i = j = 0
            for o in places:
                n, fl = parts[o]
                if n > 8: out[o:o + 16] = reg(ints[0]).to_bytes(8, 'little') + reg(ints[1]).to_bytes(8, 'little'); continue
                if fl: out[o:o + n] = real(j, n); j += 1
                else: out[o:o + n] = (reg(ints[i]) & (1 << 8 * n) - 1).to_bytes(n, 'little'); i += 1
        # Several parts at once: some compilers use two registers, others leave the value in the room the caller made.
        elif size > 8 and c.top - 64 <= c.out < c.top + (1 << 20) and (self.arm64 or reg('rax') == c.out): return self.types.see(t, c.out)
        else: out[:] = reg(ints[0]).to_bytes(8, 'little') + reg(ints[1]).to_bytes(8, 'little')
        return self.types.reader(t)(bytes(out[:size]), 0, DEPTH)

    # ---- The run ----
    def said(self):
        """The message of the panic, as the program printed it."""
        try:
            with open(os.path.join(self.work, 'err'), encoding='utf-8', errors='replace') as f: text = f.read()[-8000:]
        except OSError: text = ''
        i = text.rfind(' panicked at ')
        if i < 0: return {'~': 'panic', '=': ''}
        return {'~': 'panic', '=': re.split(r'\nnote: |\nstack backtrace:', text[i:].split('\n', 1)[-1])[0].strip()[:600]}

    def forward(self):
        """What the program printed goes on to where it would have gone."""
        for i, name in enumerate(('out', 'err')):
            try:
                with open(os.path.join(self.work, name), 'rb') as f: f.seek(self.sent[i]); b = f.read()
                self.sent[i] += len(b)
                while b: b = b[os.write(3 + i, b):]
            except OSError: pass

    def stop(self, thread):
        frame = thread.GetFrameAtIndex(0); at, sp = frame.GetPC(), frame.GetSP(); p = self.points.get(at)
        if not p: return
        s = self.strand(thread); what = sorted(p[1], key=lambda w: 'rpmebl'.index(w[0]))
        for w in what:
            k = w[0]
            if k == 'm': self.mocked(s, frame)
            if self.hushed and k in 'el': continue
            if self.full: return
            if k == 'r': self.returned(s, at, frame, sp)
            elif k == 'e': self.entered(s, w[1], frame, sp)
            elif k == 'b':
                if s.stack and s.stack[-1].f is w[1] and not s.stack[-1].ready: self.begun(s, frame, at)
            elif k == 'l': self.line(s, w[1], frame, sp, at, w[2])
            elif k == 'p': s.error = self.said()

    def run(self):
        self.find(); info = self.target.GetLaunchInfo(); e = lldb.SBError(); T = lldb
        for name in ('out', 'err'): open(os.path.join(self.work, name), 'wb').close()
        info.AddOpenFileAction(0, '/dev/null', True, False)
        info.AddOpenFileAction(1, os.path.join(self.work, 'out'), False, True); info.AddOpenFileAction(2, os.path.join(self.work, 'err'), False, True)
        info.SetWorkingDirectory(os.getcwd()); info.SetLaunchFlags(T.eLaunchFlagStopAtEntry)
        info.SetEnvironment(self.environment(), False)
        # One stop at a time, each waited for: LLDB on Linux loses its place now and then when it is not waited for.
        self.debugger.SetAsync(False); process = self.target.Launch(info, e)
        if not e.Success() or not process.IsValid() or process.GetState() != T.eStateStopped:
            return self.write('launch', 'LLDB could not start the program: ' + (e.GetCString() or process.GetExitDescription() or 'no reason given'))
        self.process = process; self.memory = Memory(process); self.types = Types(self.target, self.memory)
        for f in self.functions: self.point(f.start, ('e', f, 0))
        for fn in self.marks: self.point(fn.GetStartAddress(), ('m', None, 0))
        for s in self.panics(): self.point(s.GetStartAddress(), ('p', None, 0))
        self.t0 = time.time()          # getting ready takes a while in a large program, and is not part of the run
        self.over = False; clock = threading.Thread(target=self.watch, daemon=True); clock.start()
        while process.GetState() == T.eStateStopped:
            self.memory.had = {}; self.memory.part = None; bad = False
            for thread in process:
                r = thread.GetStopReason()
                if r == T.eStopReasonBreakpoint:
                    try: self.stop(thread)
                    except Exception as x:
                        at = x.__traceback__
                        while at.tb_next: at = at.tb_next
                        self.trouble = self.trouble or '%s: %s (line %s)' % (type(x).__name__, x, at.tb_lineno)
                elif r == T.eStopReasonException or r == T.eStopReasonSignal and thread.GetStopReasonDataAtIndex(0) in (4, 6, 7, 8, 10, 11):
                    bad = True; s = self.strand(thread); s.error = s.error or {'~': 'crash', '=': thread.GetStopDescription(200) or ''}
            self.crash = self.crash + 1 if bad else 0
            if self.crash > 3: process.Kill(); break
            if time.time() - self.t0 > MAX_SECONDS: self.end()
            process.Continue()
        self.over = True; clock.join(2)
        self.forward()
        for s in self.strands.values():
            while s.error and s.stack: self.leave(s, 'x', s.error)
        code = process.GetExitStatus(); sig = process.GetExitDescription() or ''
        m = re.search(r'\((\d+)\)|signal (\d+)', sig); self.write(code if code >= 0 and not (m and 'sig' in sig.lower()) else 134)

    def watch(self):
        """Beside the run: passes on what the program prints, and ends what takes too long."""
        pid, told = self.process.GetProcessID(), False; end = os.environ.get('CODEMAP_STOP')
        while not self.over:
            time.sleep(0.1); self.forward()
            if end and os.path.exists(end):
                try: os.kill(pid, 9)
                except OSError: return
            if not told and not self.full and time.time() - self.t0 > MAX_SECONDS + 1: told = True; self.process.SendAsyncInterrupt()

    def panics(self):
        """The function every panic goes through; new compilers write its name as __rustc[...]::rust_panic."""
        return [s for s in self.target.GetModuleAtIndex(0).symbols if s.GetType() == lldb.eSymbolTypeCode and re.search(r'(^|::)rust_panic$', s.GetName() or '')]

    @staticmethod
    def environment():
        e = lldb.SBEnvironment(); hide = ('CODEMAP_WORK', 'CODEMAP_TRACE', 'LLDB_')
        for k, v in os.environ.items():
            if k.startswith(hide): continue
            if k == 'CODEMAP_PYTHONPATH': k = 'PYTHONPATH'
            try: e.Set(k, v, True)
            except TypeError: pass          # text that is not UTF-8
        return e

    def write(self, code, error=None):
        with open(os.path.join(self.work, 'code'), 'w') as f: f.write('1' if error else str(code))
        if error:
            with open(os.path.join(self.work, 'failed'), 'w') as f: f.write(error)
            return
        if not self.events: return
        info = self.target.GetLaunchInfo(); argv = [os.path.basename(self.target.GetExecutable().GetFilename() or '')] + [info.GetArgumentAtIndex(i) for i in range(info.GetNumArguments())]
        data = {'version': 1, 'language': 'rust', 'way': 'lldb', 'argv': argv[:20], 'seconds': round(time.time() - self.t0, 3), 'full': self.full, 'files': self.files, 'values': self.values, 'events': self.events}
        if self.thinned: data['thinned'] = self.thinned
        if SHARE: data['share'] = SHARE
        if self.mocks: data['mocks'] = list(self.mocks.values())
        if self.trouble: data['trouble'] = self.trouble
        path = os.environ['CODEMAP_TRACE'].replace('%p', 'rust-' + str(os.getpid()))
        with open(path + '.part', 'w') as f: json.dump(data, f, separators=(',', ':'))
        os.rename(path + '.part', path)


def __lldb_init_module(debugger, _):
    try: Recorder(debugger).run()
    except Exception:
        import traceback
        with open(os.path.join(os.environ['CODEMAP_WORK'], 'failed'), 'w') as f: f.write('The recorder stopped: ' + traceback.format_exc(limit=-3))
