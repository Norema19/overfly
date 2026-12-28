"""Records a real run of a Python program for the code map.

It writes down every function of the project that runs, in order: what it received, each line it
ran, what changed, and what it gave back. Code outside the project runs at full speed and is not
recorded. Values are read without calling any code of the program, so recording changes nothing.

Started by sitecustomize.py when CODEMAP_TRACE names the file to write.
Python 3.12 and later use sys.monitoring; older versions use sys.settrace, which is slower.
"""
import atexit, json, os, sys, threading, time

MAX_EVENTS = int(os.environ.get('CODEMAP_MAX_EVENTS', 400000))
ITEMS, DEPTH, TEXT = 8, 3, 160
SKIP = ('<lambda>', '<genexpr>', '<listcomp>', '<dictcomp>', '<setcomp>')

_getattr = object.__getattribute__
_plain = (bool, int, float, type(None))


def _name(t):
    try: return type.__getattribute__(t, '__name__')
    except Exception: return '?'


def see(v, depth=DEPTH):
    """A value as plain data. Never calls the program's own code (no repr, no properties)."""
    t = type(v)
    if t in _plain: return v if t is not float or v == v and abs(v) != float('inf') else {'~': 'float', '=': str(v)}
    if t is str: return v if len(v) <= TEXT else {'~': 'str', '=': v[:TEXT], 'n': len(v)}
    if t is bytes or t is bytearray:
        return {'~': _name(t), '=': v[:TEXT].decode('utf-8', 'replace'), 'n': len(v)}
    if t is int.__class__ or isinstance(v, type): return {'~': 'class', '=': _name(v)}
    if t in (list, tuple, set, frozenset):
        out = {'~': _name(t), 'n': len(v)}
        if depth > 0:
            try: out['i'] = [see(x, depth - 1) for _, x in zip(range(ITEMS), v)]
            except Exception: pass
        return out
    if t is dict:
        out = {'~': 'dict', 'n': len(v)}
        if depth > 0:
            try: out['k'] = [[see(a, 0) if type(a) is not str else a, see(b, depth - 1)] for _, (a, b) in zip(range(ITEMS), v.items())]
            except Exception: pass
        return out
    name = _name(t)
    out = {'~': name}
    try:
        mod = type.__getattribute__(t, '__module__')
        if mod == 'builtins' or name in ('function', 'method', 'module', 'builtin_function_or_method'):
            n = getattr(v, '__qualname__', None) or getattr(v, '__name__', None) if name in ('function', 'method', 'module', 'builtin_function_or_method', 'code') else None
            if isinstance(n, str): out['='] = n
            elif isinstance(v, BaseException): out['='] = ', '.join(str(see(a, 0)) for a in v.args[:3] if type(a) in (str, int))[:TEXT]
            return out
        if isinstance(v, BaseException):
            out['='] = ', '.join(a for a in v.args[:3] if type(a) is str)[:TEXT]
            return out
        if isinstance(v, (dict, list, tuple, set, frozenset)):     # a subclass of a container: its content, read with the base type
            base = dict if isinstance(v, dict) else list if isinstance(v, list) else tuple if isinstance(v, tuple) else set if isinstance(v, set) else frozenset
            out['n'] = base.__len__(v)
            if depth > 0:
                if base is dict: out['k'] = [[a if type(a) is str else see(a, 0), see(b, depth - 1)] for _, (a, b) in zip(range(ITEMS), base.items(v))]
                else: out['i'] = [see(x, depth - 1) for _, x in zip(range(ITEMS), base.__iter__(v))]
            return out
        if isinstance(v, (str, int, float)) and not isinstance(v, bool):
            base = str if isinstance(v, str) else int if isinstance(v, int) else float
            out['='] = see(base(v) if base is not str else str.__str__(v), 0)
            try:
                n = _getattr(v, '_name_')            # an Enum member
                if type(n) is str: out['='] = n
            except Exception: pass
            return out
        try:
            n = _getattr(v, '_name_')                # an Enum member
            if type(n) is str and '_value_' in _getattr(v, '__dict__'): out['='] = n; return out
        except Exception: pass
        if depth > 0:
            try: d = _getattr(v, '__dict__')
            except Exception: d = None
            if type(d) is dict and d:
                keys = [a for a in d if type(a) is str and not a.startswith('__')]
                out['n'] = len(keys)
                out['f'] = [[a, see(d[a], depth - 1)] for a in keys[:ITEMS]]
            elif d is None:
                slots = []
                for c in type.__getattribute__(t, '__mro__'):
                    s = c.__dict__.get('__slots__', ())
                    slots += [s] if type(s) is str else [a for a in s if type(a) is str]
                got = []
                for a in slots[:ITEMS]:
                    try: got.append([a, see(_getattr(v, a), depth - 1)])
                    except Exception: pass
                if got: out['f'] = got
    except Exception:
        pass
    return out


YIELDS = ('YIELD_VALUE', 'YIELD_FROM', 'SEND', 'RESUME')   # 3.13 stands at the RESUME after a yield
ENDS = YIELDS + ('RETURN_VALUE', 'RETURN_CONST', 'RETURN_GENERATOR')


class Recorder:
    def __init__(self, root, out):
        self.root = os.path.realpath(root) + os.sep
        self.out = out
        self.events = []
        self.files = {}          # real path -> index, or None when outside the project
        self.names = []
        self.quals = {}          # file -> {(line, name): full name}, for Pythons before 3.11
        self.mine = {}           # code object -> file index or None
        self.values = []         # each long value once; events point at it as [index]
        self.known = {}
        self.frames = {}         # id(frame) -> what its variables last looked like
        self.thread = None
        self.heard = set()
        self.threads = []
        self.full = False
        self.t0 = time.time()
        self.lock = threading.Lock()
        self.mocks = None
        self.me = os.path.dirname(os.path.realpath(__file__)) + os.sep

    def file_of(self, code):
        try: return self.mine[code]
        except KeyError: pass
        name = code.co_filename
        idx = self.files.get(name, -1)
        if idx == -1:
            real = os.path.realpath(name) if not name.startswith('<') else name
            idx = None
            if real.startswith(self.root) and not real.startswith(self.me) and (os.sep + 'site-packages' + os.sep not in real[len(self.root):]):
                idx = len(self.names); self.names.append(os.path.relpath(real, self.root).replace(os.sep, '/'))
            self.files[name] = idx
        if code.co_name in SKIP: idx = None if idx is None else -2 - idx
        self.mine[code] = idx
        return idx

    def add(self, ev):
        t = threading.get_ident()
        if t != self.thread:
            self.thread = t
            if t not in self.threads: self.threads.append(t)
            self.events.append(['t', self.threads.index(t), threading.current_thread().name])
        self.events.append(ev)
        if len(self.events) >= MAX_EVENTS: self.full = True; self.stop()

    def mocked(self, i, k):
        # The function that was just called gives the answer of a mock: rule k of mock i.
        if self.full: return
        with self.lock: self.add(['m', i, k])

    def outside(self, ask, args, frame):
        # A call that never gets into code of its own: a library's, or one that is only promised. It is told in full here.
        if self.full: return
        if ask.get('outside'): idx, at = self.file_of(frame.f_code), frame.f_lineno
        else:
            real = os.path.realpath(os.path.join(self.root, *ask['file'].split('/'))); idx, at = self.files.get(real, -1), ask.get('start', 0)
            if idx is None or idx < 0: idx = self.files[real] = len(self.names); self.names.append(ask['file'])
        if idx is None: return
        given = {}
        for k, v in args.items():
            try: given[k] = self.keep(see(v))
            except Exception: given[k] = {'~': '?'}
        with self.lock: self.add(['c', idx if idx >= 0 else -2 - idx, at, ask['qualname'], given]); self.told_outside = True

    def outside_done(self, kind, value):
        if self.full or not getattr(self, 'told_outside', False): return
        self.told_outside = False
        try: v = see(value)
        except Exception: v = {'~': '?'}
        with self.lock: self.add([kind, self.keep(v)])

    def quiet(self): return self.mocks is not None and self.mocks.quiet()

    def changes(self, frame, first=False):
        seen = self.frames.get(id(frame))
        if seen is None: seen = self.frames[id(frame)] = {}
        out = {}
        try: items = list(frame.f_locals.items())
        except Exception: return out
        for name, v in items:
            if name == '_codemap_item': continue
            t = type(v)
            if t in _plain or t is str and len(v) < 60: key = (t, v)
            else:
                try: s = see(v)
                except Exception: s = {'~': _name(t)}
                key = json.dumps(s, separators=(',', ':'), default=str)
                v = s
            if seen.get(name) != key:
                seen[name] = key
                out[name] = v if type(key) is tuple else self.keep(v, key)
        if not first:
            for name in [n for n in seen if n not in frame.f_locals]: del seen[name]
        return out

    def keep(self, v, key=None):
        if type(v) is not dict: return v
        if key is None: key = json.dumps(v, separators=(',', ':'), default=str)
        if len(key) < 48: return v
        i = self.known.get(key)
        if i is None: i = self.known[key] = len(self.values); self.values.append(v)
        return [i]

    # The five things that can happen, the same for both ways of listening.
    def call(self, code, frame, resumed=False):
        idx = self.file_of(code)
        if idx is None or idx < 0 or self.quiet(): return idx
        with self.lock:
            if code.co_name == '<module>': self.add(['c', idx, 0, '<module>', {}])
            elif resumed: self.add(['c', idx, code.co_firstlineno, self.named(code), {}, 1])
            else: self.add(['c', idx, code.co_firstlineno, self.named(code), self.changes(frame, True)])
        return idx

    def line(self, code, frame, n):
        idx = self.file_of(code)
        if idx is None: return None
        if self.mocks:
            if self.quiet(): return idx
            if code.co_name == '<module>': self.mocks.script(sys._getframe(2))
            elif (os.path.realpath(code.co_filename), n) in self.mocks.lines and self.events and self.events[-1][0] == 'c': return idx     # the question of the mock, not a line of the program
        with self.lock:
            if idx < 0 or code.co_name == '<module>': self.add(['l', n])
            else:
                ch = self.changes(frame)
                self.add(['l', n, ch] if ch else ['l', n])
        return idx

    def leave(self, code, frame, kind, value):
        idx = self.file_of(code)
        if idx is None or idx < 0 or self.quiet(): return idx
        with self.lock:
            ch = self.changes(frame) if code.co_name != '<module>' else {}
            if kind != 'y': self.frames.pop(id(frame), None)
            try: v = see(value)
            except Exception: v = {'~': '?'}
            v = self.keep(v); self.add([kind, v, ch] if ch else [kind, v])
        return idx

    def named(self, code):
        # Python 3.11 and later know the full name, such as Cart.add. Before that it is read from the file, once.
        q = getattr(code, 'co_qualname', None)
        if q is not None: return q
        names = self.quals.get(code.co_filename)
        if names is None:
            names = self.quals[code.co_filename] = {}
            try:
                import ast
                with open(code.co_filename, 'rb') as f: tree = ast.parse(f.read())
                def walk(node, pre, inner):
                    for k in ast.iter_child_nodes(node):
                        if isinstance(k, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                            q = pre + k.name
                            for at in [k.lineno] + [d.lineno for d in k.decorator_list]: names.setdefault((at, k.name), q)
                            walk(k, q + ('.' if isinstance(k, ast.ClassDef) else '.<locals>.'), True)
                        else: walk(k, pre, inner)
                walk(tree, '', False)
            except Exception: pass
        return names.get((code.co_firstlineno, code.co_name), code.co_name)

    def start(self):
        mon = getattr(sys, 'monitoring', None)
        if mon and not os.environ.get('CODEMAP_SETTRACE'):
            self.way = 'monitoring'
            T = self.tool = mon.PROFILER_ID if mon.get_tool(mon.DEBUGGER_ID) else mon.DEBUGGER_ID
            mon.use_tool_id(T, 'codemap'); E = mon.events; off = mon.DISABLE; f = sys._getframe
            # Lines are listened to inside project code only; that keeps everything else at full speed.
            def started(code, o):
                idx = self.call(code, f(1))
                if idx is None: return off
                if code not in self.heard: self.heard.add(code); mon.set_local_events(T, code, E.LINE)
            def line(code, n):
                if code.co_name == '<module>' or code.co_name in SKIP: self.line(code, None, n)
                else: self.line(code, f(1), n)
            def left(kind):
                return lambda code, o, v: off if self.leave(code, f(1), kind, v) is None else None
            mon.register_callback(T, E.PY_START, started)
            mon.register_callback(T, E.PY_RESUME, lambda code, o: off if self.call(code, f(1), True) is None else None)
            mon.register_callback(T, E.LINE, line)
            mon.register_callback(T, E.PY_RETURN, left('r'))
            mon.register_callback(T, E.PY_YIELD, left('y'))
            mon.register_callback(T, E.PY_UNWIND, lambda code, o, e: self.leave(code, f(1), 'x', e) and None)
            mon.set_events(T, E.PY_START | E.PY_RESUME | E.PY_RETURN | E.PY_YIELD | E.PY_UNWIND)
        else:
            self.way = 'settrace'
            GEN = 0x20 | 0x80 | 0x200; raised = {}
            def local(frame, event, arg):
                code = frame.f_code
                if event == 'line': self.line(code, frame, frame.f_lineno)
                elif event == 'exception': raised[frame] = arg[1]
                elif event == 'return':
                    # A return of None that is not at a return or yield instruction, after an error came up in this function, is that error leaving.
                    err = raised.pop(frame, None)
                    if err is not None and arg is None and not self._at(frame, ENDS): self.leave(code, frame, 'x', err)
                    else: self.leave(code, frame, 'y' if code.co_flags & GEN and frame.f_lasti >= 0 and self._at(frame, YIELDS) else 'r', arg)
                return local
            def trace(frame, event, arg):
                if event != 'call': return None
                code = frame.f_code
                idx = self.file_of(code)
                if idx is None: return None
                if idx >= 0: self.call(code, frame, bool(code.co_flags & GEN) and frame.f_lasti > 0)
                return local
            self.trace = trace
            threading.settrace(trace); sys.settrace(trace)
        atexit.register(self.save)

    def _at(self, frame, names):
        try:
            import opcode
            return opcode.opname[frame.f_code.co_code[frame.f_lasti]] in names
        except Exception: return False

    def _leaving(self, frame, err):
        tb = err.__traceback__
        while tb is not None:
            if tb.tb_frame is frame: return True
            tb = tb.tb_next
        return False

    def stop(self):
        if self.way == 'monitoring':
            try: sys.monitoring.set_events(self.tool, 0)
            except Exception: pass
        else:
            sys.settrace(None); threading.settrace(None)

    def save(self):
        self.stop()
        if not self.events: return
        data = {'version': 1, 'language': 'python', 'python': sys.version.split()[0], 'way': self.way, 'argv': sys.argv[:20], 'seconds': round(time.time() - self.t0, 3),
                'full': self.full, 'files': self.names, 'values': self.values, 'events': self.events}
        if self.mocks: data['mocks'] = self.mocks.told()
        path = self.out.replace('%p', str(os.getpid()))
        try:
            with open(path, 'w') as f: json.dump(data, f, separators=(',', ':'), default=str)
        except Exception as e:
            sys.stderr.write('codemap: could not write the recording: %s\n' % e)


def begin():
    out, root = os.environ.get('CODEMAP_TRACE'), os.environ.get('CODEMAP_ROOT')
    if not out or not root: return
    recorder, asks = Recorder(root, out), json.loads(os.environ.get('CODEMAP_MOCKS') or '[]')
    if any(a['file'].endswith('.py') for a in asks):
        import codemap_mocks
        recorder.mocks = codemap_mocks.Mocks(root, asks, recorder); recorder.mocks.install()
    recorder.start()
