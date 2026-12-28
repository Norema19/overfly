# Put on PYTHONPATH by codemap for one run: starts the recorder, then hands over to the
# sitecustomize the project would have had without it.
import os, sys
_here = os.path.dirname(os.path.abspath(__file__))
try:
    if os.environ.get('CODEMAP_TRACE'):
        import codemap_recorder
        codemap_recorder.begin()
except Exception as e:  # the program must run even when recording cannot start
    sys.stderr.write('codemap: recording did not start: %r\n' % (e,))
    if os.environ.get('CODEMAP_MOCKS'):  # but not with the real thing in place of a mock
        sys.stderr.flush(); os._exit(2)
try:
    import importlib.machinery as _m
    _spec = _m.PathFinder.find_spec('sitecustomize', [p for p in sys.path if os.path.abspath(p or '.') != _here])
    if _spec and _spec.loader:
        _mod = __import__('importlib.util').util.module_from_spec(_spec); _spec.loader.exec_module(_mod)
except Exception:
    pass
