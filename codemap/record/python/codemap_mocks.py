"""Mocks for one run: chosen functions of the project give a value, or fail, instead of running.

The files of the project are not changed. When Python loads one of them, a small question is put at the
start of each mocked function, in memory only: "is there an answer for these inputs?". With an answer the
function gives it and its own code does not run; without one it runs as written.

CODEMAP_MOCKS holds the mocks as JSON: for each one the file, the function and its rules, in order. A rule
says when it holds (always, for certain inputs, or when an expression is true), how many times, and what
happens then (give a value, fail with an error, or run for real). The first rule that holds is used.

A function of a library, or a method that is only promised (an abstract one), has no code of the project to put
the question in. Then it goes to the places where the project calls it: `at` holds those lines. An abstract
method also gets it in every method that does the work, `places`.
"""
import ast, builtins, importlib, importlib.machinery, inspect, json, math, os, sys, threading


def stop(text):
    """Better no run at all than a run in which something that should be skipped happens for real."""
    try: sys.stdout.flush()
    except Exception: pass
    sys.stderr.write('codemap: ' + text + '\n'); sys.stderr.flush(); os._exit(2)


def same(a, b):
    if a is b: return True
    try:
        if isinstance(a, float) or isinstance(b, float):
            return math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-12)
    except TypeError: pass
    try: return bool(a == b)
    except Exception: return False


class Mocks:
    def __init__(self, root, asks, recorder=None):
        self.root, self.recorder = root, recorder
        self.asks = [dict(a, no=no) for no, a in enumerate(asks) if a['file'].endswith('.py')]
        self.used = [[0] * len(a['rules']) for a in self.asks]
        self.passed = [0] * len(self.asks)
        self.ready = [False] * len(self.asks)
        self.local = threading.local()
        self.lock = threading.Lock()
        self.files = {}              # real path -> numbers of the mocks in it
        real = lambda rel: os.path.realpath(os.path.join(root, *rel.split('/')))
        self.calls = {}              # real path -> [number of the mock, a place that calls what is mocked]
        for i, a in enumerate(self.asks):
            for p in self.places(a):
                if i not in self.files.setdefault(real(p['file']), []): self.files[real(p['file'])].append(i)
            for c in a.get('at') or []:
                self.files.setdefault(real(c['file']), []); self.calls.setdefault(real(c['file']), []).append((i, c))
        self.loaded = set()          # files that were loaded with their mocks in place
        self.lines = set()           # (real path, line) of the questions, which are not steps of the program
        self.waiting = {}            # the file Python was started with: its functions are changed as they come up
        self.code = {}

    def places(self, ask):
        if ask.get('places') is not None: return ask['places']
        return [] if ask.get('at') is not None else [ask]

    def quiet(self): return getattr(self.local, 'busy', False)

    def install(self):
        builtins.__codemap_mock__, builtins.__codemap_given__, builtins.__codemap_call__ = self.asked, self.given, self.instead
        Loader, me = importlib.machinery.SourceFileLoader, self
        before = Loader.get_code
        def get_code(loader, name):
            path = os.path.realpath(loader.get_filename(name))
            if path not in me.files: return before(loader, name)
            # Compiled here and never written to __pycache__, so nothing of this stays behind.
            return me.compiled(path, loader.get_filename(name))
        Loader.get_code = get_code
        run = Loader.exec_module
        def exec_module(loader, module):
            run(loader, module)
            if module.__name__ == '_pytest.assertion.rewrite': me.pytest(module)
        Loader.exec_module = exec_module

    # pytest reads test files in its own way, and keeps what it made of them. Files with a mock in them are changed there too, and not kept.
    def pytest(self, module):
        mine = lambda p: os.path.realpath(str(p)) in self.files
        me, parse, read, write = self, ast.parse, module._read_pyc, module._write_pyc
        class Ast:
            def __getattr__(_, name): return getattr(ast, name)
            def parse(_, source, filename='<unknown>', *a, **k):
                tree = parse(source, filename, *a, **k)
                if mine(filename): me.change(tree, os.path.realpath(str(filename)))
                return tree
        module.ast = Ast()
        module._read_pyc = lambda source, *a, **k: None if mine(source) else read(source, *a, **k)
        def keep(state, co, *a, **k): return False if mine(co.co_filename) else write(state, co, *a, **k)
        module._write_pyc = keep

    def compiled(self, real, shown):
        with open(real, 'rb') as f: tree = ast.parse(f.read(), shown)
        self.change(tree, real)
        return compile(tree, shown, 'exec', dont_inherit=True)

    def change(self, tree, real):
        for i in self.files[real]:
            for p in self.places(self.asks[i]):
                if os.path.realpath(os.path.join(self.root, *p['file'].split('/'))) == real: self.put(tree, i, real, dict(p, shown=self.asks[i]['qualname']))
        if self.calls.get(real): self.reroute(tree, real)
        self.loaded.add(real)

    # Every call of a mocked function in this file goes through instead().
    def reroute(self, tree, real):
        mocks, found = self.calls[real], set()
        with open(real, encoding='utf-8', errors='replace') as f: lines = f.read().split('\n')
        def which(n):
            f = n.func; name = f.attr if isinstance(f, ast.Attribute) else f.id if isinstance(f, ast.Name) else None
            if name is None: return None
            end, col = getattr(f, 'end_lineno', None) or f.lineno, getattr(f, 'end_col_offset', None)
            for i, c in mocks:
                if name != c['call'] or not f.lineno <= c['line'] <= end: continue
                if c.get('col') is not None and col is not None and (end != c['line'] or len(lines[end - 1].encode()[:col].decode('utf-8', 'ignore').encode('utf-16-le')) // 2 != c['col']): continue
                found.add((i, c['line'], c.get('col'))); return i
        class Turn(ast.NodeTransformer):
            how = 0                  # 1: waited for with "await", 2: used in "with"
            def visit_Await(t, n):
                if isinstance(n.value, ast.Call): n.value = t.call(n.value, 1); return n
                return t.generic_visit(n)
            def visit_withitem(t, n):
                if isinstance(n.context_expr, ast.Call): n.context_expr = t.call(n.context_expr, 2)
                else: n.context_expr = t.visit(n.context_expr)
                if n.optional_vars: n.optional_vars = t.visit(n.optional_vars)
                return n
            def visit_Call(t, n): return t.call(n, 0)
            def call(t, n, how):
                i = which(n); t.generic_visit(n)
                if i is None: return n
                new = ast.Call(func=ast.Name(id='__codemap_call__', ctx=ast.Load()), args=[ast.Constant(value=i), ast.Constant(value=how), n.func] + n.args, keywords=n.keywords)
                ast.copy_location(new, n); ast.copy_location(new.func, n.func)
                for a in new.args[:2]: ast.copy_location(a, n.func)
                return new
        Turn().visit(tree)
        for i, c in mocks:
            if (i, c['line'], c.get('col')) not in found: stop('Could not mock ' + self.asks[i]['qualname'] + ': its call was not found in ' + c['file'] + ', line ' + str(c['line']) + '.')
            self.ready[i] = True

    # Called in place of a function that is mocked where it is called.
    def instead(*all, **named):
        self, i, how, fn, *args = all
        if self.quiet(): return fn(*args, **named)
        ask, inputs = self.asks[i], {}
        for n, v in enumerate(args): inputs['arg' + str(n + 1)] = v
        known = [] if ask.get('outside') else [p['name'] for p in ask.get('params') or [] if p['name'] not in ('self', 'cls')]
        try: inputs.update(inspect.signature(fn).bind(*args, **named).arguments)
        except (TypeError, ValueError): pass
        inputs.update(zip(known, args)); inputs.update(named); on = getattr(fn, '__self__', None)
        if on is not None and not inspect.ismodule(on): inputs.setdefault('self', on)
        shown = {(known[n] if n < len(known) else 'arg' + str(n + 1)): v for n, v in enumerate(args)}; shown.update(named)
        waits = how == 1 or inspect.iscoroutinefunction(fn); frame = sys._getframe(1)
        try: answered = self.asked(i, inputs, frame.f_globals, lambda: self.recorder and self.recorder.outside(ask, shown, frame))
        except BaseException as e:
            if self.recorder: self.recorder.outside_done('x', e)
            if not waits: raise
            async def fail(e=e): raise e
            return fail()
        if not answered:
            # The method that does the work can hold the same question. It was asked here already.
            before = getattr(self.local, 'through', None); self.local.through = i
            try: return fn(*args, **named)
            finally: self.local.through = before
        value = self.given()
        if self.recorder: self.recorder.outside_done('r', value)
        if waits and not inspect.isawaitable(value):
            async def give(): return value
            return give()
        return Held(value) if how == 2 and not (hasattr(value, '__enter__') or hasattr(value, '__aenter__')) else value

    def put(self, tree, i, real, ask):
        at = [tree]
        parts = ask['qualname'].split('.')
        def inside(node, kinds):
            for k in ast.iter_child_nodes(node):
                if isinstance(k, kinds): yield k
                elif not isinstance(k, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda)): yield from inside(k, kinds)
        for p in parts[:-1]: at = [k for n in at for k in inside(n, ast.ClassDef) if k.name == p]
        found = [k for n in at for k in inside(n, (ast.FunctionDef, ast.AsyncFunctionDef)) if k.name == parts[-1]]
        near = [k for k in found if ask.get('start', 0) <= k.lineno <= ask.get('end', 1 << 30)]
        found = near or found
        if not found: stop('Could not mock ' + ask['shown'] + ': it was not found in ' + ask['file'] + '.')
        fn = found[-1]; a = fn.args
        names = [x.arg for x in getattr(a, 'posonlyargs', []) + a.args + ([a.vararg] if a.vararg else []) + a.kwonlyargs + ([a.kwarg] if a.kwarg else [])]
        hands = any(isinstance(k, (ast.Yield, ast.YieldFrom)) for k in self.own(fn))
        call = lambda name, args: ast.Call(func=ast.Name(id=name, ctx=ast.Load()), args=args, keywords=[])
        ask_it = call('__codemap_mock__', [ast.Constant(value=i), ast.Dict(keys=[ast.Constant(value=n) for n in names], values=[ast.Name(id=n, ctx=ast.Load()) for n in names])])
        give = call('__codemap_given__', [])
        if not hands: body = [ast.Return(value=give)]
        elif isinstance(fn, ast.AsyncFunctionDef):
            body = [ast.For(target=ast.Name(id='_codemap_item', ctx=ast.Store()), iter=give, body=[ast.Expr(value=ast.Yield(value=ast.Name(id='_codemap_item', ctx=ast.Load())))], orelse=[]), ast.Return(value=None)]
        else: body = [ast.Expr(value=ast.YieldFrom(value=give)), ast.Return(value=None)]
        new = ast.If(test=ask_it, body=body, orelse=[])
        for n in ast.walk(new): n.lineno = n.end_lineno = fn.lineno; n.col_offset = n.end_col_offset = fn.col_offset
        doc = isinstance(fn.body[0], ast.Expr) and isinstance(getattr(fn.body[0], 'value', None), ast.Constant) and isinstance(fn.body[0].value.value, str)
        fn.body.insert(1 if doc else 0, new)
        self.lines.add((real, fn.lineno)); self.ready[i] = True

    def own(self, fn):
        todo = list(fn.body)
        while todo:
            n = todo.pop(); yield n
            if not isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda)): todo += ast.iter_child_nodes(n)

    # The file that Python was started with, as in "python app.py", is not loaded through a loader. Its functions
    # get their new code as soon as they are there, which is before the line that starts the program.
    def script(self, frame):
        real = os.path.realpath(frame.f_code.co_filename)
        if real not in self.files or real in self.loaded and real not in self.waiting: return
        if real not in self.waiting:
            self.code[real] = self.compiled(real, frame.f_code.co_filename); rel = os.path.relpath(real, os.path.realpath(self.root)).replace(os.sep, '/')
            self.waiting[real] = [p for i in self.files[real] for p in self.places(self.asks[i]) if p['file'] == rel]
            for i, c in self.calls.get(real, []):
                if not c.get('qualname'): stop('Could not mock ' + self.asks[i]['qualname'] + ': ' + rel + ' calls it while it starts, on line ' + str(c['line']) + ', outside any function. Put that line in a function.')
                self.waiting[real].append({'qualname': c['qualname'], 'start': c['start'], 'end': c['end']})
        for ask in list(self.waiting[real]):
            parts, new = ask['qualname'].split('.'), self.code[real]
            for p in parts:
                new = next((c for c in new.co_consts if type(c) is type(new) and c.co_name == p and (p != parts[-1] or c.co_firstlineno <= ask.get('end', 1 << 30) and c.co_firstlineno >= ask.get('start', 0))), None)
                if new is None: break
            obj = frame.f_globals.get(parts[0])
            for p in parts[1:]: obj = getattr(obj, '__dict__', {}).get(p) if obj is not None else None
            if obj is None or new is None: continue
            if isinstance(obj, (staticmethod, classmethod)): obj = obj.__func__
            if isinstance(obj, property): obj = obj.fget
            while hasattr(obj, '__wrapped__'): obj = obj.__wrapped__
            if not hasattr(obj, '__code__') or obj.__code__.co_name != parts[-1]: continue
            obj.__code__ = new; self.waiting[real].remove(ask)

    # Asked at the start of a mocked function.
    def asked(self, i, args, where=None, before=None):
        if self.quiet(): return False
        if before is None and getattr(self.local, 'through', None) == i: self.local.through = None; return False
        ask = self.asks[i]; where = sys._getframe(1).f_globals if where is None else where
        for k, rule in enumerate(ask['rules']):
            if rule.get('times') and self.used[i][k] >= rule['times']: continue
            self.local.busy = True
            try:
                if not self.fits(ask, rule, args, where): continue
                then = rule.get('then', 'give')
                with self.lock:
                    if rule.get('times') and self.used[i][k] >= rule['times']: continue
                    self.used[i][k] += 1
                value = None if then == 'real' or not rule.get('value') else self.read(ask, rule['value'], args, where)
            finally: self.local.busy = False
            if then == 'real': break
            if before: before()
            if self.recorder: self.recorder.mocked(ask['no'], k)
            if then == 'fail':
                if isinstance(value, BaseException) or isinstance(value, type) and issubclass(value, BaseException): raise value
                raise RuntimeError('' if value is None else str(value))
            self.local.value = value
            return True
        self.passed[i] += 1
        return False

    def given(self):
        v = self.local.value; self.local.value = None
        return v

    def fits(self, ask, rule, args, where):
        when = rule.get('when', 'always')
        if when == 'always': return True
        if when == 'test': return bool(self.read(ask, {'kind': 'expr', 'value': rule['test']}, args, where))
        return all(name in args and same(args[name], self.read(ask, v, args, where)) for name, v in (rule.get('values') or {}).items())

    def read(self, ask, item, args, where):
        if item.get('kind') == 'text': return item['value']
        try: return look(self.root, item['value'], ask.get('names') or {}, where, args)
        except Exception as e: stop('Could not read a value in the mock of ' + ask['qualname'] + ': ' + type(e).__name__ + ': ' + str(e) + '\n  ' + item['value'])

    def told(self): return [{'no': a['no'], 'used': u, 'passed': p, 'ready': r} for a, u, p, r in zip(self.asks, self.used, self.passed, self.ready)]


class Held:
    """A value given to a "with" that cannot be used there by itself."""
    def __init__(self, value): self.value = value
    def __enter__(self): return self.value
    def __exit__(self, *a): return False
    async def __aenter__(self): return self.value
    async def __aexit__(self, *a): return False


def mock(kind):
    """An object that stands in for a class. Its methods fail until they are mocked."""
    def fail(name):
        def none(self, *a, **k):
            if name == 'close': return None
            raise NotImplementedError(kind.__name__ + '.' + name + ' is not mocked. Add a mock for it.')
        none.__name__ = name; return none
    promised = set(getattr(kind, '__abstractmethods__', ())) | ({n for n, v in vars(kind).items() if inspect.isfunction(v) and not n.startswith('_')} if getattr(kind, '_is_protocol', False) else set())
    made = type(kind)(kind.__name__, (kind,), dict({n: fail(n) for n in promised}, __init__=lambda self: None, __module__=kind.__module__))
    made.__abstractmethods__ = frozenset(); return made()


def reply(status=200, body=None, headers=None):
    """An answer from the web, the way requests, httpx and urllib give one."""
    return Reply(status, body, headers)


class Reply:
    def __init__(self, status, body, headers):
        self.status_code, self.body, self.headers = status, body, headers or {}
    status = code = property(lambda self: self.status_code)
    ok = property(lambda self: self.status_code < 400)
    is_success = property(lambda self: 200 <= self.status_code < 300)
    content = property(lambda self: self.body if isinstance(self.body, bytes) else (self.body if isinstance(self.body, str) else json.dumps(self.body)).encode())
    text = property(lambda self: self.content.decode('utf-8', 'replace'))
    reason = reason_phrase = url = ''
    def json(self, **k): return json.loads(self.text)
    def read(self, *a): return self.content
    def getcode(self): return self.status
    def raise_for_status(self):
        if self.status >= 400: raise RuntimeError('HTTP ' + str(self.status))
        return self
    def close(self): pass
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def __repr__(self): return 'reply(%r, %r)' % (self.status, self.body)


HELP = {'mock': mock, 'reply': reply}


def module_for(root, rel):
    """The name a file is imported by, and the folder that must be on the path for that."""
    path = os.path.join(root, *rel.split('/'))
    folder, name = os.path.split(path)
    parts = [] if name == '__init__.py' else [name[:-3]]
    while os.path.exists(os.path.join(folder, '__init__.py')):
        folder, pkg = os.path.split(folder)
        parts.insert(0, pkg)
    return '.'.join(parts), folder


def load(root, rel):
    main = sys.modules.get('__main__'); path = os.path.join(root, *rel.split('/'))
    try:
        if main is not None and getattr(main, '__file__', None) and os.path.samefile(main.__file__, path): return main
    except OSError: pass
    name, base = module_for(root, rel)
    if name in sys.modules: return sys.modules[name]
    if base not in sys.path: sys.path.insert(0, base)
    return importlib.import_module(name)


def look(root, text, names, where, have):
    """The value of an expression. It can use `have`, then the names of the file, then those of the project."""
    code = compile(text.strip(), '<value>', 'eval'); scope = dict(where)
    def used(c):
        for n in c.co_names: yield n
        for k in c.co_consts:
            if type(k) is type(c): yield from used(k)
    for n in used(code):
        if n not in scope and n not in have:
            if n in names: scope[n] = getattr(load(root, names[n]), n)
            elif n in HELP: scope[n] = HELP[n]
    scope.update(have)
    return eval(code, scope)
