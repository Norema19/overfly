'use strict';
/* An object that stands in for one of the program: every method fails until it is mocked. */
exports.mock = (name = 'mock', fields = {}) => new Proxy(fields, {get(t, k) {
  if (k in t || typeof k === 'symbol' || k === 'then' || k === 'toJSON' || k === 'inspect') return t[k];
  if (/^(close|end|release)$/.test(k)) return () => undefined;
  return () => { throw new Error((typeof name === 'function' ? name.name : name) + '.' + k + ' is not mocked. Add a mock for it.'); };
}});
