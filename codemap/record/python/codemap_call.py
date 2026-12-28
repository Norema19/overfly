"""Calls one function of the project with the values typed into the map, or the steps of a flow one after
another, so that they can be recorded.

The request is JSON in CODEMAP_CALL: the file, the function, and for each input either plain text or a
Python expression. Expressions can use every name of the function's own file, and any class or
function of the project by its name. A flow has a list of such steps; a step can keep its result under a
name that later steps use, and say what it should give back. How each step went is written to the file
CODEMAP_SAID names, one line of JSON for each.
"""
import asyncio, inspect, json, os, sys, traceback
from codemap_mocks import load, look, same


def stop(text):
    sys.stderr.write('codemap: ' + text + '\n'); sys.exit(2)


def show(v):
    try: return repr(v)[:2000]
    except Exception: return 'a ' + type(v).__name__


def read(root, ask, item, what, where, have):
    if item.get('kind') == 'text': return item['value']
    try: return look(root, item['value'], ask.get('names') or {}, where, have)
    except Exception as e: stop('Could not read the value for ' + what + ': ' + type(e).__name__ + ': ' + str(e) + '\n  ' + item['value'])


def ready_file(root, ask):
    try: return load(root, ask['file'])
    except Exception: stop('Could not load ' + ask['file'] + ':\n' + traceback.format_exc(limit=-3))


def ready(root, ask, names, have):
    """The call of one function with its inputs read, but not made yet."""
    module = ready_file(root, ask)
    where = vars(module); ask = dict(ask, names=names)
    target = module
    try:
        for part in ask['qualname'].split('.'): target = getattr(target, part)
    except AttributeError: stop(ask['qualname'] + ' was not found in ' + ask['file'] + '.')
    args, kwargs = [], {}
    if ask.get('self') and not inspect.ismethod(target): args.append(read(root, ask, ask['self'], 'the object it is called on', where, have))
    try: params = inspect.signature(target).parameters
    except (TypeError, ValueError): params = {}
    for item in ask.get('args') or []:
        v = read(root, ask, item, item['name'], where, have); p = params.get(item['name'].lstrip('*'))
        if item['name'].startswith('**'): kwargs.update(v)
        elif item['name'].startswith('*'): args.extend(v)
        elif p is not None and p.kind is p.POSITIONAL_ONLY: args.append(v)
        else: kwargs[item['name']] = v
    return target, args, kwargs


def settle(result, loop=None):
    if inspect.iscoroutine(result): return loop.run_until_complete(result) if loop else asyncio.run(result)
    if inspect.isgenerator(result): return list(result)
    return result


def flow(root, ask):
    names, have, wrong = ask.get('names') or {}, {}, 0
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    def say(i, **told):
        with open(os.environ['CODEMAP_SAID'], 'a') as f: f.write(json.dumps(dict(told, step=i)) + '\n')
    # The files are loaded first, so that the steps stand next to each other in the recording.
    for s in ask['steps']:
        if s.get('kind') != 'value': ready_file(root, s)
    for i, s in enumerate(ask['steps']):
        name, check, error = s.get('as'), s.get('check'), None
        if s.get('kind') == 'value':
            have[name] = read(root, ask, s['value'], name, {}, have)
            say(i, got=show(have[name])); print(name + ' = ' + show(have[name])); continue
        target, args, kwargs = ready(root, s, names, have); result = None
        try: result = settle(target(*args, **kwargs), loop)
        except Exception as e: error = e
        text = type(error).__name__ + (': ' + str(error) if str(error) else '') if error is not None else show(result)
        print((name or s['qualname']) + (' failed with ' if error is not None else ' = ') + text)
        want = check and check['kind']
        if want == 'fails':
            told = check['value'].strip(); ok = error is not None and (not told or told.lower() in text.lower())
            say(i, check=want, ok=ok, got=text, failed=error is not None); wrong += not ok; error = None if ok else error
        elif error is not None: say(i, check=want, ok=False, got=text, failed=True); wrong += 1
        elif want == 'equals':
            hope = read(root, ask, check['value'], 'the check of ' + s['qualname'], vars(load(root, s['file'])), have)
            ok = same(result, hope); say(i, check=want, ok=ok, got=text, want=show(hope)); wrong += not ok
        elif want == 'true':
            ok = bool(read(root, ask, check['value'], 'the check of ' + s['qualname'], vars(load(root, s['file'])), dict(have, result=result)))
            say(i, check=want, ok=ok, got=text); wrong += not ok
        else: say(i, got=text)
        if error is not None:
            traceback.print_exception(type(error), error, error.__traceback__.tb_next); break
        if name: have[name] = result
    sys.exit(1 if wrong else 0)


def main():
    ask = json.loads(os.environ['CODEMAP_CALL']); root = os.environ['CODEMAP_ROOT']
    if os.getcwd() not in sys.path: sys.path.insert(0, os.getcwd())
    if 'steps' in ask: return flow(root, ask)
    target, args, kwargs = ready(root, ask, ask.get('names'), {})
    print('Result: ' + show(settle(target(*args, **kwargs))))


if __name__ == '__main__':
    main()
