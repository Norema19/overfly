'use strict';
/*
 * Which AI explains the code, and how it is asked. That is up to the person who uses the map: none (as it is at first),
 * a service on the internet with a key of their own, a model that runs on their computer, or an AI tool that is installed there. Nearly every service speaks one of
 * three languages: that of OpenAI, that of Anthropic, or that of Ollama.
 *
 * The choice and the keys are kept in one file in the home folder, which only its owner can read. They are never read from a project, so a
 * project cannot send its reader's code or key somewhere. A key goes only to the address it was given for, and never to the page.
 */
const fs = require('fs'), os = require('os'), path = require('path');
class Plain extends Error {}      /* its message is meant for the reader */

const SERVICES = [
  {id: 'anthropic', name: 'Anthropic', says: 'Anthropic API', url: 'https://api.anthropic.com', speaks: 'anthropic', key: true},
  {id: 'deepseek', name: 'DeepSeek', says: 'DeepSeek API', url: 'https://api.deepseek.com', speaks: 'openai', key: true, extra: {reasoning_effort: 'low'}},
  {id: 'google', name: 'Google Gemini', says: 'Google Gemini API', url: 'https://generativelanguage.googleapis.com/v1beta/openai', speaks: 'openai', key: true},
  {id: 'mistral', name: 'Mistral', says: 'Mistral API', url: 'https://api.mistral.ai/v1', speaks: 'openai', key: true},
  {id: 'openai', name: 'OpenAI', says: 'OpenAI API', url: 'https://api.openai.com/v1', speaks: 'openai', key: true},
  {id: 'openrouter', name: 'OpenRouter', says: 'OpenRouter, for models of many makers', url: 'https://openrouter.ai/api/v1', speaks: 'openai', key: true},
  {id: 'ollama', name: 'Ollama', says: 'Ollama on this computer', url: 'http://localhost:11434', speaks: 'ollama'},
  {id: 'lmstudio', name: 'LM Studio', says: 'LM Studio on this computer', url: 'http://localhost:1234/v1', speaks: 'openai'},
  {id: 'claude', name: 'Claude Code', says: 'Claude Code on this computer'},
  {id: 'other', name: 'Another service', says: 'Another service, by its address'},
];
const serviceOf = id => SERVICES.find(s => s.id === id) || null, SPEAKS = ['openai', 'anthropic', 'ollama'];
const LOCAL = /^(localhost|127(\.\d+){3}|\[::1\])$/, NEAR = /^(10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2}|[^.:]+|.+\.(local|lan|internal|home\.arpa))$/;

/* The website of a service is not where its API is. Sent there, a key is refused as if it were wrong, so that is said before anything is sent. */
const SITE = /^(www|platform|console|chat|app|docs|api-docs|admin|help)\./;
function website(url) {
  const host = new URL(url).hostname, bare = host.replace(SITE, ''), s = SERVICES.find(s => s.key && s.id !== 'google' && new URL(s.url).hostname !== host && new URL(s.url).hostname.replace(/^api\./, '') === bare);
  if (s) throw new Plain(`${host} is the website of ${s.name}, not the address of its API. Choose "${s.says}" in the list above, or use ${s.url}`);
}
/* An address as it was typed, as the start of every request. Pasting the whole address of a request works too. */
const guess = url => { try { const u = new URL(url); return /(^|\.)anthropic\.com$/.test(u.hostname) || /\/anthropic(\/|$)/.test(u.pathname) ? 'anthropic' : u.port === '11434' && !/\/v1/.test(u.pathname) ? 'ollama' : 'openai'; } catch { return 'openai'; } };
function clean(text, speaks) {
  let u; try { u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text = String(text || '').trim()) ? text : (/^(localhost|127\.|\[::1\])/.test(text) ? 'http://' : 'https://') + text); } catch { throw new Plain('That is not an address. It looks like https://api.example.com/v1'); }
  if (!/^https?:$/.test(u.protocol)) throw new Plain('The address must begin with https:// or http://'); if (u.username || u.password || u.search) throw new Plain('Leave names, passwords and everything after a question mark out of the address. The key has a field of its own.');
  if (u.protocol === 'http:' && !LOCAL.test(u.hostname) && !NEAR.test(u.hostname)) throw new Plain('This address begins with http://, so your code and key could be read on the way. Use https://');
  let p = u.pathname.replace(/\/+$/, '').replace(/\/(chat\/completions|messages|models|api\/chat|api\/tags)$/, ''); if (speaks !== 'openai') p = p.replace(/\/(v1|api)$/, ''); else if (!p) { const s = SERVICES.find(s => s.speaks === 'openai' && new URL(s.url).origin === u.origin); return s ? s.url : u.origin + '/v1'; } return u.origin + p;
}

/* -- what was chosen: {use, last, models: {service: model}, other: {url, speaks}, keys: {address: key}} */
const home = () => process.env.OVERFLY_CONFIG ? path.resolve(process.env.OVERFLY_CONFIG) : process.platform === 'win32' ? path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'overfly') : path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'overfly');
const file = () => path.join(home(), 'ai.json'), shown = () => { const f = file(), h = os.homedir() + path.sep; return f.startsWith(h) ? '~' + path.sep + f.slice(h.length) : f; };
function load() {
  const d = {use: 'off', last: '', models: {}, other: {url: '', speaks: 'openai'}, keys: {}}; let s; try { s = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { return d; } if (!s || typeof s !== 'object') return d;
  const words = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => typeof v === 'string')); d.models = words(s.models); d.keys = words(s.keys); if (serviceOf(s.use)) d.use = s.use; if (serviceOf(s.last)) d.last = s.last;
  if (s.other && typeof s.other.url === 'string') d.other = {url: s.other.url, speaks: SPEAKS.includes(s.other.speaks) ? s.other.speaks : 'openai'}; return d;
}
function store(d) {
  const part = file() + '.' + process.pid + '.part'; try { fs.mkdirSync(home(), {recursive: true, mode: 0o700}); fs.rmSync(part, {force: true}); fs.writeFileSync(part, JSON.stringify({version: 1, ...d}, null, 2) + '\n', {mode: 0o600, flag: 'wx'}); fs.renameSync(part, file()); }
  catch (e) { throw new Plain(`The choice could not be kept in ${shown()}: ${e.message}`); }
}

/* -- one request. Not with fetch, which gives up on a slow model after five minutes and follows an address that sends it elsewhere, key and all. */
function send(url, {key, speaks, body, wait}) {
  const u = new URL(url), text = body && JSON.stringify(body), headers = {accept: 'application/json', 'user-agent': 'overfly'}; if (text) { headers['content-type'] = 'application/json'; headers['content-length'] = Buffer.byteLength(text); }
  if (speaks === 'anthropic') { headers['anthropic-version'] = u.hostname === 'api.anthropic.com' ? '2026-10-21' : '2023-06-01'; if (key) headers['x-api-key'] = key; } else if (key) headers.authorization = 'Bearer ' + key;
  return new Promise((ok, no) => {
    const req = require(u.protocol === 'https:' ? 'https' : 'http').request(u, {method: text ? 'POST' : 'GET', headers}, res => { const got = []; let size = 0; res.on('data', b => { got.push(b); if ((size += b.length) > 2e7) req.destroy(new Error('The answer was far too long.')); }).on('error', e => end(no, e)).on('end', () => { let data = null; const t = Buffer.concat(got).toString('utf8'); try { data = JSON.parse(t); } catch {} end(ok, {code: res.statusCode, data, text: t}); }); });
    const timer = setTimeout(() => req.destroy(Object.assign(new Error('late'), {late: true})), wait), end = (f, v) => { clearTimeout(timer); f(v); }; req.on('error', e => end(no, e)); req.end(text);
  });
}
/* What went wrong, in words that say what to do. A service may repeat the key in its answer, so that is taken out. */
function trouble(to, r, e) {
  const local = LOCAL.test(new URL(to.url).hostname);
  if (e) return new Plain(e.late ? `${to.name} took longer than ${Math.round(to.wait / 60000)} minutes, so the question was stopped.` : local && e.code === 'ECONNREFUSED' ? `Nothing answers at ${to.url}. Start ${to.id === 'other' ? 'the program that should' : to.name} and try again.` : `${to.name} could not be reached at ${new URL(to.url).host}: ${e.code || e.message}`);
  const d = Array.isArray(r.data) ? r.data[0] : r.data, m = d && (d.error && (d.error.message || typeof d.error === 'string' && d.error) || d.message || d.detail) || (/^\s*</.test(r.text) ? '' : r.text); let why = String(typeof m === 'string' ? m : JSON.stringify(m)).trim(); if (to.key) why = why.split(to.key).join('(your key)'); why = why.slice(0, 400); const said = why ? ' It said: ' + why : '';
  /* An API says no in JSON. Anything else is most likely a web page. */
  if (!r.data && (r.code < 300 || r.code >= 400) && r.code < 500 && r.code !== 429) return new Plain(`${new URL(to.url).host} did not answer like an AI service (${r.code}). The address is probably that of a website and not of the API, which often begins with https://api. The documentation of the service has the right one.`);
  if (r.code === 401 || r.code === 403) return new Plain(`${to.name} did not accept ${to.key ? 'the key' : 'a question without a key'}.${said}`); if (r.code === 404) return new Plain(`${to.name} does not know ${to.model ? `the model "${to.model}", or the address is not right` : 'this address'}.${said}`);
  if (r.code === 402) return new Plain(`${to.name} asks for payment or credit first.${said}`); if (r.code === 429) return new Plain(`${to.name} takes no more questions right now, because of a limit on speed or spending.${said}`); if (r.code >= 300 && r.code < 400) return new Plain(`${new URL(to.url).host} sends on to another address. For safety that is not followed; fill in the right address.`);
  return new Plain(`${to.name} could not answer (${r.code}).${said}`);
}
/* The JSON in an answer. Some models think aloud first, or put a fence around it. */
function dig(text) { const t = String(text || '').replace(/^\s*<think>[^]*?<\/think>/, ''), a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b < a) return null; try { const v = JSON.parse(t.slice(a, b + 1)); return v && typeof v === 'object' ? v : null; } catch { return null; } }

/* One question to a service: {url, speaks, key, model, name, id, wait}. Gives an object in the given shape. */
async function put(to, {rules, shape, text}) {
  const asJson = `${rules}\n\nAnswer with one JSON object and nothing around it. It follows this JSON schema:\n${JSON.stringify(shape)}`, talk = system => [{role: 'system', content: system}, {role: 'user', content: text}]; let url, tries;
  if (to.speaks === 'anthropic') { url = to.url + '/v1/messages'; const body = {model: to.model, max_tokens: 16000, system: asJson, messages: [{role: 'user', content: text}]}, format = {type: 'json_schema', schema: shape}; tries = [{...body, output_config: {effort: 'low', format}}, {...body, output_config: {format}}, body]; }
  /* Ollama leaves out the start of a long question without a word when its window is small, so the window is asked for. */
  else if (to.speaks === 'ollama') { url = to.url + '/api/chat'; const body = {model: to.model, stream: false, messages: talk(asJson), options: {num_ctx: Math.ceil(((asJson.length + text.length) / 3 + 4000) / 8192) * 8192}}; tries = [{...body, format: shape}, body]; }
  else { url = to.url + '/chat/completions'; const body = {model: to.model, messages: talk(asJson), ...to.extra}; tries = [{...body, response_format: {type: 'json_schema', json_schema: {name: 'explanation', strict: true, schema: shape}}}, {...body, response_format: {type: 'json_object'}}, {model: body.model, messages: body.messages}]; }
  /* Not every model can be held to a shape. One that refuses that is asked in words alone. */
  const go = async (url, body) => { try { return await send(url, {...to, body}); } catch (e) { throw trouble(to, null, e); } }; let r;
  for (const body of tries) {
    r = await go(url, body);
    /* Not every service has its API under /v1, which is only a guess when an address without a path was typed. */
    if (r.code === 404 && to.speaks === 'openai' && /^https?:\/\/[^/]+\/v1\//.test(url)) { const plain = url.replace('/v1/', '/'), again = await go(plain, body); if (again.data && again.code !== 404) { r = again; url = plain; } }
    if (r.code !== 400 && r.code !== 422) break;
  }
  if (r.code !== 200 || !r.data) throw trouble(to, r);
  const d = r.data, pick = d.choices && d.choices[0], stop = d.stop_reason || d.done_reason || pick && pick.finish_reason, blocks = Array.isArray(d.content) ? d.content.filter(b => b && b.type === 'text') : [], got = to.speaks === 'anthropic' ? (blocks[blocks.length - 1] || {}).text : to.speaks === 'ollama' ? d.message && d.message.content : pick && pick.message && pick.message.content;
  if (stop === 'refusal' || stop === 'content_filter' || pick && pick.message && pick.message.refusal) throw new Plain(`${to.name} declined to explain this code.`);
  const out = stop === 'schema_enforcement_failed' ? null : dig(Array.isArray(got) ? got.map(b => b && b.text || '').join('') : got); if (!out) throw new Plain(/^(max_tokens|length)$/.test(stop) ? `The answer of ${to.model} was cut off because it became too long. Try a smaller part, or another model.` : `${to.model} did not answer in the form that the map needs. Try again, or choose a larger model.`);
  return out;
}
const NOTALK = /embed|whisper|tts|transcri|moderation|dall-e|image|audio|realtime|rerank|ocr|sora|veo|imagen/i;
async function names(to) {
  let r; const get = url => send(url + (to.speaks === 'anthropic' ? '/v1/models?limit=1000' : to.speaks === 'ollama' ? '/api/tags' : '/models'), {...to, wait: 20000});
  try { r = await get(to.url); if (r.code === 404 && to.speaks === 'openai' && to.url === new URL(to.url).origin + '/v1') { const again = await get(new URL(to.url).origin); if (again.code === 200 && again.data) r = again; } } catch (e) { throw trouble({...to, model: ''}, null, e.late ? new Error('no answer in 20 seconds') : e); }
  const list = r.code === 200 && r.data && (r.data.data || r.data.models || (Array.isArray(r.data) ? r.data : null)); if (!list) throw r.code === 200 && r.data ? new Plain('This service gave no list of models. Type the name of one.') : trouble({...to, model: ''}, r);
  return [...new Set(list.map(m => String(m && (m.id || m.name || m.model) || '').replace(/^models\//, '')).filter(m => m && !NOTALK.test(m)))].sort((a, b) => a.localeCompare(b, 'en', {numeric: true}));
}

/* The choice of this start: what was kept, or what the command line says. `cli(question, {command, model})` asks the AI tool on this computer. */
function chooser(o, cli) {
  const envKey = (process.env.OVERFLY_AI_KEY || '').trim(); delete process.env.OVERFLY_AI_KEY;      /* so that the code that is run from the map does not get it */
  let now = load(); const use = id => { now.use = id; };
  if (o.noAi) use('off');
  else if (o.aiUrl) { const speaks = guess(o.aiUrl), url = clean(o.aiUrl, speaks), s = SERVICES.find(s => s.url === url); use(s ? s.id : 'other'); if (!s) now.other = {url, speaks: now.other.url === url ? now.other.speaks : speaks}; }
  else if (o.claude) use('claude'); else if (o.ai && now.use === 'off') { if (!now.last) throw new Plain('No AI is chosen yet. Start without --ai and choose one in the page, under Explore, or name one with --ai-url and --ai-model.'); use(now.last); }
  if (o.aiModel && now.use !== 'off') now.models[now.use] = o.aiModel;
  const keyFor = (d, url) => { let k = ''; try { k = d.keys[new URL(url).origin] || ''; } catch {} return k || envKey; };
  /* Everything needed to ask, or a reason why that cannot be done. */
  function aim(d, id = d.use, typed = '') {
    const s = serviceOf(id); if (!s) throw new Plain('Choose an AI first.'); const model = (d.models[id] || '').trim(); if (id === 'claude') return {id, name: s.name, model};
    const speaks = s.speaks || d.other.speaks, url = s.url || clean(d.other.url, speaks), known = SERVICES.find(k => k.url === url), key = typed || keyFor(d, url), local = LOCAL.test(new URL(url).hostname); if (/[^\x21-\x7e]/.test(key)) throw new Plain('This key has characters that no key has. Copy it again.');
    return {id, extra: known && known.extra, name: s.id === 'other' ? new URL(url).host : s.name, url, speaks, key, model, local, wait: local ? 600000 : 180000};
  }
  const whole = to => { if (to.url) website(to.url); if (to.id !== 'claude' && !to.model) throw new Plain('Choose a model first.'); if (to.id !== 'claude' && serviceOf(to.id).key && !to.key) throw new Plain(`${to.name} needs a key.`); return to; };
  const ask = (to, q) => to.id === 'claude' ? cli(q, {command: o.claude, model: to.model}) : put(to, q);
  /* Settings as the page sends them, laid over what is known. */
  function draft(q) {
    const d = JSON.parse(JSON.stringify(now)), t = (v, most) => typeof v === 'string' ? v.trim().slice(0, most) : ''; if (q.use !== 'off' && !serviceOf(q.use)) throw new Plain('Choose an AI first.'); d.use = q.use; if (q.use === 'off') return {d, typed: ''};
    d.models[q.use] = t(q.model, 200); if (q.use === 'other') { const speaks = SPEAKS.includes(q.speaks) ? q.speaks : guess(t(q.url, 500)); d.other = {url: clean(t(q.url, 500), speaks), speaks}; } return {d, typed: t(q.key, 2000)};
  }
  return {
    get on() { return now.use !== 'off'; },
    /* For the page and the terminal: who gets the code. */
    to() { const to = aim(now), cloud = to.speaks === 'ollama' && /[:-]cloud$/.test(to.model); return {name: to.name, model: to.model, where: to.url ? new URL(to.url).host : '', local: !!to.local && !cloud, ...(cloud ? {cloud} : {})}; },
    /* A small model on this computer gets lost in a long question. */
    get most() { return aim(now).local ? 24000 : 60000; },
    async ask(q) { const to = whole(aim(now)); return {structured_output: await ask(to, q), by: to.model ? `${to.model} (${to.name})` : to.name}; },
    /* For the page. Of the keys it only hears for which address there is one. */
    settings() { return {use: now.use, last: now.last, models: now.models, other: now.other, keys: Object.keys(now.keys), env: !!envKey, file: shown(), services: SERVICES.map(({id, name, says, url, speaks, key}) => ({id, name, says, url, speaks, key: !!key, origin: url ? new URL(url).origin : ''}))}; },
    /* Another map that is open may have kept a key in the meantime, so the keys are read again. */
    save(q) { const {d, typed} = draft(q), keys = load().keys; if (d.use !== 'off') { const to = whole(aim(d, d.use, typed)); if (typed && to.url) keys[new URL(to.url).origin] = typed; d.last = d.use; } d.keys = keys; store(d); now = d; },
    forget(q) { const {d} = draft(q), to = aim(d); if (!to.url) return; const at = new URL(to.url).origin, disk = load(); delete now.keys[at]; delete disk.keys[at]; store(disk); },
    models(q) { const {d, typed} = draft(q), to = aim(d, d.use, typed); if (!to.url) throw new Plain('Claude Code uses its own model unless you name one, such as "opus" or "sonnet".'); website(to.url); return names(to); },
    async attempt(q, question) { const {d, typed} = draft(q); return ask(whole(aim(d, d.use, typed)), question); },
    off() { use('off'); }, check() { if (now.use !== 'off') whole(aim(now)); },
  };
}
module.exports = {chooser, clean, guess, dig, put, names, Plain, SERVICES};
