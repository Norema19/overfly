
/* ---- A real run, replayed. The code ran once on your computer and every step was written down: here it plays on the map.
        Below the map is the run as a timeline you can zoom, and beside it one card for the step you are on. ---- */
const RUN_CSS = `
#runbtn svg{width:11px;height:11px;fill:currentColor;margin-right:7px;vertical-align:-1px}
#dock{position:fixed;z-index:3;left:0;right:0;bottom:var(--foot);background:var(--bg);border-top:1px solid var(--line);font:13px var(--sans);color:var(--ink)}
#dock[hidden],#rcard[hidden]{display:none}
#dock .say{display:flex;align-items:center;gap:5px;min-height:36px;margin:0;padding:4px 8px;border-bottom:1px solid var(--line);position:relative}
#rmode{font:500 12px var(--sans);white-space:nowrap;padding:3px 8px;border:1px solid var(--hue);color:var(--hue)}#rmode.read{border-style:dashed;border-color:var(--soft);color:var(--soft)}#dock:has(#rbody[hidden]) #rmode{display:none}
#dock .say>b{font:500 12px var(--sans);color:var(--hue);white-space:nowrap;margin:0 5px 0 4px}#dock:has(#rbody[hidden]) #rdeck,#dock:has(#rbody[hidden]) #rdetail,#dock:has(#rbody[hidden]) #rspeed,#dock:has(#rbody:not([hidden])) .say>b{display:none}
#rcmd{flex:1;min-width:60px;height:27px;background:var(--well);border:1px solid var(--line);color:var(--ink);font:12.5px var(--mono);padding:0 9px}
#rcmd:focus{outline:1px solid var(--hue);outline-offset:-1px}
#dock button{height:27px;padding:0 9px;font-size:12.5px;border:1px solid var(--line);color:var(--soft);white-space:nowrap}
#dock button:hover{background:var(--lift);color:var(--ink)}#dock button:disabled{opacity:.4;pointer-events:none}
#dock button.go{background:var(--hue);border-color:var(--hue);color:var(--on);font-weight:600}#dock button.go:hover{background:var(--hue);filter:brightness(1.1)}
#dock button svg,#rcard button svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;vertical-align:-2px}
#rsug{position:absolute;left:8px;right:8px;bottom:100%;max-height:min(50vh,340px);overflow:auto;background:var(--panel);border:1px solid var(--line);border-top:2px solid var(--hue)}
#rsug h4{margin:0;padding:10px 12px 4px;font:500 11px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--dim)}
#rsug button{display:block;width:100%;height:auto;min-height:32px;text-align:left;border:0;padding:6px 12px;font:13px var(--mono);color:var(--ink);white-space:normal;word-break:break-all}
#rsug button small{display:block;font:12px var(--sans);color:var(--soft)}#rsug button[aria-selected=true]{background:var(--lift)}
#rsug p{margin:0;padding:10px 12px;color:var(--soft);line-height:1.5}#rsug code{font:12px var(--mono);color:var(--ink);background:var(--well);padding:2px 5px}
#rwait{padding:10px 12px;color:var(--soft);border-bottom:1px solid var(--line)}#rwait b{color:var(--ink);font-weight:500}
#rmsg{padding:14px 12px;color:var(--soft);line-height:1.55;max-width:900px}#rmsg b{color:var(--ink);font-weight:500}#rmsg pre{font:12px/1.5 var(--mono);color:var(--soft);background:var(--well);border:1px solid var(--line);padding:8px 10px;max-height:150px;overflow:auto;white-space:pre-wrap;margin:8px 0 0}
#rmsg.bad b{color:var(--red)}
/* During a run, what a button has to say lies over the map for as long as it is open, so the bar keeps its height. */
#dock:has(#rbody:not([hidden])) #rmsg:not([hidden]){position:absolute;right:8px;bottom:calc(100% + 8px);z-index:1;width:max-content;max-width:min(680px,calc(100vw - 16px));max-height:min(50vh,420px);overflow:auto;padding:10px 12px;background:var(--panel);border:1px solid var(--line);border-top:2px solid var(--hue)}#dock:has(#rbody:not([hidden])) #rmsg.bad{border-top-color:var(--red)}
#rout[aria-expanded=true],#rres[aria-expanded=true]{background:var(--lift);color:var(--ink)}#rsug{z-index:2}
#rform{padding:12px;border-bottom:1px solid var(--line);max-height:min(52vh,420px);overflow:auto}
#rform h3{margin:0 0 2px;font:500 16px var(--sans)}#rform h3 code{font:500 15px var(--mono);color:var(--hue)}#rform>p{margin:0 0 10px;color:var(--soft);max-width:760px;line-height:1.5}
#rform .rrow{display:grid;grid-template-columns:minmax(90px,170px) minmax(0,620px) auto;gap:10px;align-items:start;margin:6px 0}
#rform label{font:13px var(--mono);padding-top:8px;overflow-wrap:anywhere}#rform label small{display:block;font:12px var(--sans);color:var(--dim)}
#rform input,#rform textarea{width:100%;background:var(--well);border:1px solid var(--line);color:var(--ink);font:13px/1.5 var(--mono);padding:6px 10px;resize:vertical;min-height:34px;display:block}
#rform input:focus,#rform textarea:focus{outline:1px solid var(--hue);outline-offset:-1px}#rform .bad input,#rform .bad textarea{border-color:var(--red)}
#rform .hint{font:12px var(--sans);color:var(--dim);margin-top:3px}#rform .hint b{color:var(--red);font-weight:400}
#rform .pick{display:flex;gap:2px}#rform .pick button{height:34px}#rform .pick button[aria-pressed=true]{background:var(--hue);border-color:var(--hue);color:var(--on);font-weight:600}
#rform .ins{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px;align-items:center;font:12px var(--sans);color:var(--dim)}#rform .ins button{height:24px;padding:0 8px;font:12px var(--mono)}
#rform .does{display:flex;gap:8px;margin-top:12px;align-items:center}#rform .does button{flex:none}#rform .does span{color:var(--soft)}
@media(max-width:700px){#rform .rrow{grid-template-columns:1fr}#rform label{padding-top:4px}}
#rnav{flex:1;display:flex;align-items:center;gap:4px;padding:0 8px;border-left:1px solid var(--line);font:12px var(--mono);color:var(--soft)}#rnav[hidden],body:not(.running) #rnav{display:none}#rpath{flex:1;display:flex;align-items:center;gap:2px;overflow:hidden;white-space:nowrap}
footer #rnav button{width:auto;height:23px;padding:0 6px;display:block;font:12px var(--mono);color:var(--soft);white-space:nowrap}#rnav button.at{color:var(--ink)}#rnav button:hover{color:var(--hue)}#rnav>button{font:12.5px var(--sans)!important}#rpath i{font-style:normal;color:var(--hue)}
#rpath span.r{margin-left:auto;color:var(--dim);padding-left:12px}
#rtl{position:static;display:block;width:100%;height:42px;cursor:pointer;touch-action:none}
#dock.tall #rtl{height:88px}
/* One row at every width. What does not fit goes behind the button with the dots, and opens over the map. The order is that of the eye. */
#rdeck,#rmore{display:contents}#dock .say>*,#rdeck>*,#rmore>*{flex:none}#rdeck>*{order:1}#rmore>*{order:2}#dock .say>#rcmd,#rmore>#rcmd{flex:1 1 150px;min-width:150px}#rfail,#rpair{order:3}#rmore>#rcmp,#rmore>#rback,#rmore>#rres,#rmore>#rout{order:4}#rdots{order:5}#rtall{order:6}#rshut{order:7}#rback{display:flex;gap:5px}#rback:empty{display:none}
#rdots,#dock:has(#rbody[hidden]) #rtall{display:none}#dock .say.less #rdots{display:block}#dock .say.less #rmore{display:none;position:absolute;right:8px;bottom:calc(100% + 8px);z-index:1;width:max-content;max-width:min(560px,calc(100vw - 16px));flex-wrap:wrap;align-items:center;gap:8px;padding:10px;background:var(--panel);border:1px solid var(--line);border-top:2px solid var(--hue)}#dock .say.less.open #rmore{display:flex}#rdots[aria-expanded=true]{background:var(--lift);color:var(--ink)}.say.less #rmore>#rcmd{flex:1 0 100%}.say.less.open #rsug{bottom:calc(100% + var(--more,0px) + 14px)}
.say.less #rpair[hidden]~#rdots{margin-left:auto}.say.least #rplay{min-width:0!important}.say.least #rtall,.say.least #rno,.say.least #rsplit,.say.least #rpair .who{display:none!important}#rplay{min-width:82px}
#rdeck .no{font:12px var(--mono);color:var(--soft);margin:0 8px 0 3px;min-width:74px;white-space:nowrap}
#rdetail,#rspeed{height:27px;background:var(--bg);color:var(--soft);border:1px solid var(--line);font:13px var(--sans);padding:0 6px}
#rdeck .steps{display:flex}#rdeck .steps button+button{margin-left:-1px}
@media(max-width:1120px){#rpath span.r{display:none}}
#rcard{position:fixed;z-index:2;right:0;top:var(--head);width:var(--side);background:var(--panel);border-left:1px solid var(--line);border-top:2px solid var(--hue);display:flex;flex-direction:column;font:13px var(--sans);color:var(--ink)}
#rcard.bad{border-top-color:var(--red)}
#rcard .hd{padding:8px 12px 7px}#rcard .nm{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 12px}
#rcard .k{font:400 12px/1.4 var(--mono);color:var(--soft);display:flex;gap:8px;align-items:flex-start}#rcard .k span{overflow-wrap:anywhere}#rcard .k b{color:var(--hue);font-weight:600}
#rcard .k button{margin:-3px -5px 0 auto;color:var(--soft);width:24px;height:24px;display:grid;place-items:center;flex:none}#rcard .k button:hover{color:var(--ink)}#rcard .nm button{color:var(--hue);font-size:12.5px;height:24px}#rcard .nm button:hover{text-decoration:underline}#rcard .nm button:disabled{color:var(--dim);opacity:.6;pointer-events:none}
#rcard h2{margin:0 auto 0 0;font:500 17px/1.4 var(--sans);overflow-wrap:anywhere}#rcard .about{color:var(--soft);line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#rcard .k em{font-style:normal;color:var(--dim)}#rcard .rnotes{padding:0 12px 8px;color:var(--soft);font:13px/1.45 var(--sans)}#rcard .rnotes p{margin:0 0 4px}#rcard .rnotes button{height:24px;padding:0 8px;margin-left:4px;font:12px var(--sans)}
#rcard .io{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:0 12px 9px}
#rcard .io.one{grid-template-columns:1fr}#rcard .io>div{background:var(--well);border:1px solid var(--line);padding:5px 8px;min-width:0;max-height:150px;overflow:auto}
#rcard .io h4{margin:0 0 1px;font:500 12px var(--sans);color:var(--hue)}
#rcard .io .out h4{color:var(--back)}#rcard .io .out.fail h4,#rcard .io .out.fail .v{color:var(--red)}
#rcard .v{display:block;width:100%;text-align:left;font:12px/1.55 var(--mono);color:var(--ink);overflow-wrap:anywhere;white-space:pre-wrap;padding:0;border:0}
#rcard .v b{color:var(--soft);font-weight:400}#rcard .out .v{color:var(--back)}#rcard .v.wait{color:var(--dim)}
#rcard .v:hover{background:var(--lift)}
#rcode{flex:1;min-height:60px;overflow:auto;border-top:1px solid var(--line);padding:5px 0;font:12px/1.6 var(--mono)}
#rcode div{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:0 10px;padding:0 12px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--dim);opacity:1}
#rcode div:not(.ran):not(.cur) .t{opacity:.8}#rcode div.ran{color:color-mix(in srgb,var(--ink) 86%,transparent)}#rcode div.cur{background:var(--lift);color:var(--ink);box-shadow:inset 2px 0 var(--hue)}
#rcode .n{text-align:right;color:var(--dim);user-select:none}#rcode div.ran .n{cursor:pointer}
#rcode .a{grid-column:2/-1;color:var(--hue);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#rcode .rx{white-space:nowrap;color:var(--dim);margin-left:-2px}
#rtip{position:fixed;z-index:6;pointer-events:none;background:var(--panel);border:1px solid var(--hue);padding:6px 9px;font:12px/1.5 var(--mono);color:var(--ink);max-width:420px;white-space:pre-wrap;overflow-wrap:anywhere}
#rtip small{display:block;color:var(--soft);font:12px var(--sans)}
body.running #types,body.running #hint{display:none}body.stepped #grip{bottom:var(--dock,0)}
@media(max-width:820px){#rcard{left:0;width:auto;top:auto;max-height:36dvh}#rcard .io>div{max-height:70px}#rnav>button{display:none!important}}
`;
const ICON = {back: 'M15 6l-6 6 6 6', fwd: 'M9 6l6 6-6 6', over: 'M4 14a8 8 0 0116 0M20 14l-4-3M20 14l1-5M12 19v.01', out: 'M12 19V6M6 11l6-6 6 6', whole: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', x: 'M6 6l12 12M18 6L6 18', dots: 'M5 12h.01M12 12h.01M19 12h.01', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6'};
const ricon = d => { const b = el('span'); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return b.firstElementChild; };
let R = null, rview = {a: 0, b: 1}, rtimer = 0, rbusy = false, rwide = null, rhover = null;

/* ---- Values, as short text and in full ---- */
/* A number with many decimals is shown short: 34.739999999999995 is 34.74, and one third is 0.3333… with a mark for what is left out.
   Only the text is shorter, the value stays what it is. How many digits: 0 is short, 99 is all of them. */
let rdigits = 0;
const withDigits = (d, f) => { const was = rdigits; rdigits = d; try { return f(); } finally { rdigits = was; } }, exactly = f => withDigits(99, f);
function rnum(v) {
  const s = String(v), [, sign, whole, part, e = ''] = /^(-?)(\d+)\.(\d+)(e[+-]?\d+)?$/i.exec(s) || []; if (rdigits === 99 || !part || s.length <= 8) return s;
  /* What a computer adds when it counts in twos is not worth a mark. */
  if (!rdigits && whole.length + part.length <= 18) { const near = String(+(+s).toPrecision(12)); if (near.length <= 10 && near.length < s.length - 3) return near; }
  const zeros = whole === '0' ? /^0*/.exec(part)[0].length : 0, keep = Math.max(2, (rdigits || 6) - (whole === '0' ? 2 - zeros : whole.length)); return keep >= part.length ? s : sign + whole + '.' + part.slice(0, keep) + '…' + e;
}
/* Two texts of two values that differ: with as many digits as it takes to see that they do. */
function apart(f) { let first; for (const d of [0, 8, 10, 12, 14, 99]) { const two = withDigits(d, f); if (two[0] !== two[1]) return two; first ||= two; } return first; }
/* The same for numbers in a text that the program wrote itself. */
const rshort = t => String(t).replace(/(?<![\w.])-?\d+\.\d{6,}(e[+-]?\d+)?(?![\w.])/gi, rnum);
const rval = v => Array.isArray(v) && R ? R.values[v[0]] : v;
function rtext(v, max = 80, top = true) {
  if (R && R.language === 'rust') return rustText(v, max);
  v = rval(v); const js = R && (R.language === 'javascript' || R.language === 'java'); if (v === null) return js ? 'null' : 'None'; if (v === true) return js ? 'true' : 'True'; if (v === false) return js ? 'false' : 'False'; if (typeof v === 'number') return rnum(v);
  if (typeof v === 'string') { const s = JSON.stringify(v); return s.length > max ? s.slice(0, Math.max(4, max - 2)) + '…"' : s; }
  if (typeof v !== 'object') return String(v);
  const T = v['~'], more = n => n > 0 ? (', …+' + n) : '', fit = (parts, total, open, close) => { let s = open, used = 0; for (const p of parts) { if (s.length + p.length > max - 4 && used) break; s += (used ? ', ' : '') + p; used++; } return s + more(total - used) + close; };
  if (T === 'str' || T === 'bytes' || T === 'bytearray') return (T === 'str' ? '' : 'b') + JSON.stringify(v['='].length > max ? v['='].slice(0, max) : v['=']) + (v.n > v['='].length || v['='].length > max ? '… (' + v.n.toLocaleString('en') + ' long)' : '');
  if (T === 'class') return v['='];
  if (T === 'undefined') return 'undefined'; if (T === 'pause') return v['=']; if (T === 'void') return 'nothing'; if (T === 'not followed') return 'not followed'; if (v.e) return T + '.' + v['='];
  if (v.i) { const [o, c] = T === 'list' || T === 'Array' ? ['[', ']'] : T === 'tuple' ? ['(', ')'] : T === 'set' || T === 'frozenset' ? ['{', '}'] : [T + '[', ']']; return v.n ? fit(v.i.map(x => rtext(x, 30, false)), v.n, o, c) : T === 'set' ? 'set()' : o + c; }
  if (v.k) return v.n ? fit(v.k.map(([a, b]) => (typeof a === 'string' ? (top ? a : JSON.stringify(a)) : rtext(a, 20, false)) + ': ' + rtext(b, 30, false)), v.n, T === 'dict' || T === 'Object' ? '{' : T + '{', '}') : T === 'dict' || T === 'Object' ? '{}' : T + '{}';
  if (v.f) return fit(v.f.map(([a, b]) => a + '=' + rtext(b, 26, false)), v.n || v.f.length, T + '(', ')');
  if (js && '=' in v && typeof v['='] === 'string' && T !== 'function') return !v['='] || v['='] === T ? T : T + ': ' + (T === 'BigDecimal' ? rshort(v['=']) : v['=']);
  if ('=' in v) return typeof v['='] === 'string' && !/^(function|method|module|builtin_function_or_method)$/.test(T) ? (v['='] ? T + (/(Error|Exception|Exit|Interrupt|Warning)$/.test(T) ? ': ' : '.') + v['='] : T) : typeof v['='] === 'string' ? v['='] + '()' : T + '(' + rtext(v['='], max - T.length, false) + ')';
  if ('n' in v) return T + ' with ' + words(v.n, 'item');
  return '<' + T + '>';
}
/* The same for Rust, close to how {:?} writes it: Some(5), Cart { items: [..] }, ShopError::EmptyCart. */
function rustText(v, max = 80) {
  v = rval(v); if (v === null) return '()'; if (typeof v === 'string') { const s = JSON.stringify(v); return s.length > max ? s.slice(0, Math.max(4, max - 2)) + '…"' : s; } if (typeof v !== 'object') return rnum(v);
  const T = v['~'], fit = (parts, total, open, close) => { let s = open, used = 0; for (const p of parts) { if (s.length + p.length > max - 4 && used) break; s += (used ? ', ' : '') + p; used++; } return s + (total > used ? (used ? ', ' : '') + '…+' + (total - used) : '') + close; };
  if (v.i) { const [o, c] = v.u ? [T + '(', ')'] : T === 'tuple' ? ['(', ')'] : /^(Vec|slice|array)$/.test(T) ? ['[', ']'] : /Set$/.test(T) ? [T + ' {', '}'] : [T + ' [', ']']; return fit(v.i.map(x => rustText(x, 30)), v.n === undefined ? v.i.length : v.n, o, c); }
  if (v.k) return fit(v.k.map(([a, b]) => rustText(a, 20) + ': ' + rustText(b, 30)), v.n === undefined ? v.k.length : v.n, T + ' {', '}');
  if (v.f) return v.f.length ? fit(v.f.map(([a, b]) => a + ': ' + rustText(b, 26)), v.n || v.f.length, T + ' { ', ' }') : T;
  if (T === 'void') return 'nothing'; if (T === 'panic') return 'panic' + (v['='] ? ': ' + v['='] : ''); if (v.e) return T + '::' + v['=']; if (T === 'number' || T === 'pause' || T === 'float') return v['=']; if (T === 'char') return "'" + v['='] + "'";
  if (T === 'str' || T === 'String') return JSON.stringify(v['='].slice(0, max)) + (v.n > v['='].length || v['='].length > max ? '… (' + v.n.toLocaleString('en') + ' long)' : '');
  if (typeof v['='] === 'string') return v['='] ? T + ': ' + v['='] : T; if ('n' in v) return T + ' with ' + words(v.n, 'item'); return T === 'not followed' || rustClass(T) ? T : '<' + T + '>';
}
/* All that was written down about one value, on as many lines as it takes. */
function rfull(v, ind = '') { return exactly(() => rall(v, ind)); }
function rall(v, ind) {
  v = rval(v); if (v === null || typeof v !== 'object') return rtext(v, 4000);
  const T = v['~'], rs = R && R.language === 'rust', rows = v.i ? v.i.map(x => rall(x, ind + '  ')) : v.k ? v.k.map(([a, b]) => (typeof a === 'string' ? JSON.stringify(a) : rtext(a, 40)) + ': ' + rall(b, ind + '  ')) : v.f ? v.f.map(([a, b]) => a + ' = ' + rall(b, ind + '  ')) : null;
  if (!rows || !rows.length) return rtext(v, 4000); const total = v.n === undefined ? rows.length : v.n, [o, c] = v.i ? (T === 'tuple' || v.u ? ['(', ')'] : ['[', ']']) : ['{', '}'];
  return (/^(list|tuple|dict|set|Array|Object)$/.test(T) || rs && /^(Vec|slice|array)$/.test(T) ? '' : T + (v.u ? '' : ' ')) + o + '\n' + rows.map(r => ind + '  ' + r).join(',\n') + (total > rows.length ? ',\n' + ind + '  … ' + (total - rows.length) + ' more' : '') + '\n' + ind + c;
}

/* ---- A run that brings its own text of a file, from before or after an edit ----
   Its lines are counted the way the page counts them, so that two such runs and the map speak of the same lines. A line that was
   changed is still that line. A line that the page does not have gets a place between two others: 12.0000014 is its own line 14. */
function ownText(run, path) {
  const mine = run.texts && run.texts[path], now = mine === undefined ? undefined : M.sources[path]; if (mine === undefined || now === undefined || mine === now) return null;
  const kept = run.ownText || (run.ownText = {}); if (kept[path] && kept[path].now === now) return kept[path];
  const text = mine.split('\n'), page = now.split('\n'), at = [], rows = lineDiff(text, page); let last = 0;
  for (let i = 0; i < rows.length;) {
    if (!rows[i][0]) { at[rows[i][1]] = last = rows[i][2] + 1; i++; continue; }
    const gone = [], came = []; for (; i < rows.length && rows[i][0]; i++) rows[i][0] === 2 ? gone.push(rows[i][1]) : came.push(rows[i][2]);
    const pairs = new Map(sameLines(gone.map(j => text[j]), came.map(j => page[j])));
    gone.forEach((j, x) => { if (pairs.has(x)) at[j] = last = came[pairs.get(x)] + 1; else at[j] = last + (run.side ? .5 : 0) + (j + 1) / 1e7; }); if (came.length) last = came[came.length - 1] + 1;
  }
  return kept[path] = {now, text, at, no: new Map(at.map((l, j) => [l, j + 1]))};
}
/* Which of the lines that went became which of the lines that came: in order, and only when they are much alike. */
function sameLines(a, b) {
  if (a.length * b.length > 40000) return []; const parts = s => s.match(/[\w$]+|[^\s\w$]/g) || [], names = s => (/\b(?:def|function|fn|func|class)\s+([\w$]+)/.exec(s) || [])[1], A = a.map(parts), B = b.map(parts);
  const like = (i, j) => { if (!A[i].length || !B[j].length) return 0; if (names(a[i]) && names(a[i]) === names(b[j])) return 1; const left = [...B[j]]; let n = 0; for (const w of A[i]) { const k = left.indexOf(w); if (k >= 0) { left.splice(k, 1); n++; } } const v = 2 * n / (A[i].length + B[j].length); return v >= .5 ? v : 0; };
  const T = a.map(() => []), S = a.map((_, i) => b.map((_, j) => like(i, j))), get = (i, j) => i < a.length && j < b.length ? T[i][j] : 0; for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) T[i][j] = Math.max(get(i + 1, j), get(i, j + 1), S[i][j] ? S[i][j] + get(i + 1, j + 1) : 0);
  const out = []; let i = 0, j = 0; while (i < a.length && j < b.length) if (S[i][j] && T[i][j] === S[i][j] + get(i + 1, j + 1)) out.push([i++, j++]); else if (T[i][j] === get(i + 1, j)) i++; else j++; return out;
}
/* The number and the text a line has in the code of a run. */
const ownNo = (run, path, line) => { const o = ownText(run, path); return o ? o.no.get(line) : Number.isInteger(line) ? line : undefined; };
const ownLine = (run, path, line) => { const o = ownText(run, path); return o ? o.text[o.no.get(line) - 1] || '' : lineSet(path)[line - 1] || ''; };
/* The lines from a to b that a run has: [line, its number, its text]. */
function ownLines(run, path, a, b) { const o = ownText(run, path), out = []; if (o) o.at.forEach((l, j) => { if (l >= a && l < b + 1) out.push([l, j + 1, o.text[j]]); }); else { const ls = lineSet(path); for (let i = Math.max(1, a); i <= b && i <= ls.length; i++) out.push([i, i, ls[i - 1]]); } return out; }
/* What a line is called: its number after the edit, or, when it is gone, the one it had. */
function lineName(path, line, run = R) { if (!run.pair) return ownNo(run, path, line) || Math.floor(line); const [a, b] = run.pair, n = ownNo(b, path, line); return n || (trialIs(run) ? ownNo(a, path, line) + ' (before)' : Math.floor(line)); }

/* ---- Reading a recording: calls inside calls, and one moment for every line that ran ---- */
function readRun(run) {
  const byPath = new Map(); for (const n of nodes) if (n.range && n.path && n.kind !== 'file' && n.kind !== 'docs' && n.kind !== 'variable') { if (!byPath.has(n.path)) byPath.set(n.path, []); byPath.get(n.path).push(n); }
  const fileOf = p => { let n = N.get(p); while (n && n.gone) n = N.get(n.id); return n && n.kind === 'file' ? n : null; };
  const find = (p, line) => { let best = null; for (const n of byPath.get(p) || []) if (n.range.startLine <= line && line <= n.range.endLine && /function|type/.test(group(n)) && (!best || n.loc <= best.loc)) best = n; return best || fileOf(p); };
  const calls = [], moments = [], tops = [], stacks = new Map(); let stack = []; stacks.set(0, stack); const names = [];
  const leave = (c, how, v) => { c.how = how; c.ret = v; c.m1 = moments.length - 1; };
  R = run;
  for (const e of run.events) {
    const t = e[0], top = stack[stack.length - 1];
    if (t === 't') { if (!stacks.has(e[1])) stacks.set(e[1], []); stack = stacks.get(e[1]); names[e[1]] = e[2]; continue; }
    if (t === 'c') {
      const path = run.files[e[1]], mod = e[3] === '<module>', o = ownText(run, path), line = o && o.at[e[2] - 1] || e[2], n = mod ? fileOf(path) : find(path, line);
      /* Node only knows a function's own name: the map knows whose method it is. */
      let name = e[3]; if (!mod && n && run.language === 'javascript' && n.kind !== 'file' && n.range) { const exact = n.range.startLine === line, own = n.kind === 'method' && n.parent ? n.parent.name + '.' + n.name : n.name; name = exact ? own : line % 1 && name !== '(anonymous)' ? name : name === '(anonymous)' ? 'function in ' + own : name; } else if (!mod && name === '(anonymous)') name = 'function at line ' + e[2];
      const c = {id: calls.length, path, own2: o, line0: line, name: mod ? path.split('/').pop() : name, mod, args: e[4] || {}, again: !!e[5], n: n || (top && top.n) || root, lost: !n, up: top || null, depth: stack.length, kids: [], own: [], m0: moments.length, m1: moments.length, sure: true, thread: stack, run};
      calls.push(c); (top ? top.kids : tops).push(c); stack.push(c);
      moments.push({c, line: mod ? 1 : line, k: 'c'}); c.own.push(moments.length - 1); continue;
    }
    if (!top) continue;
    if (t === 'm') { top.mock = {no: e[1], rule: e[2]}; const lib = ((run.mocks || [])[e[1]] || {}).outside; if (lib) top.lib = top.name = lib; continue; }
    if (t === 'l') {
      const line = top.own2 && top.own2.at[e[1] - 1] || e[1];
      const last = moments[top.own[top.own.length - 1]]; if (e[2] && last) last.set = e[2];
      /* Arriving at a function and its first line are one moment. */
      if (last.k === 'c' && top.own.length === 1 && !last.first) { last.line = line; last.first = true; continue; }
      moments.push({c: top, line, k: 'l'}); top.own.push(moments.length - 1); continue;
    }
    if (e[2]) { const last = moments[top.own[top.own.length - 1]]; if (last) last.set = Object.assign(last.set || {}, e[2]); }
    leave(top, t, e[1]); stack.pop();
  }
  for (const st of stacks.values()) for (const c of st) c.m1 = moments.length - 1;
  /* What the dot on the map says: what went in, and what came back. */
  for (const c of calls) {
    const a = Object.entries(c.args).filter(([name]) => !/^(self|cls)$/.test(name));
    c.read = {sends: a.slice(0, 3).map(([name, v]) => name + ' = ' + rtext(v, 34)).concat(a.length > 3 ? ['…'] : []), back: c.how === 'x' ? (rval(c.ret) && rval(c.ret)['~'] === 'SystemExit' ? 'ends the program' : 'fails: ' + rtext(c.ret, 60)) : c.how && rval(c.ret) !== null ? rtext(c.ret, 70) : ''};
    if (c.again) c.read.sends = ['goes on']; if (c.mod) c.read = {sends: ['load ' + c.name], back: ''};
  }
  const touched = new Set(); for (const c of calls) for (let n = c.n; n && !touched.has(n); n = n.parent) touched.add(n);
  Object.assign(run, {calls, moments, tops, touched, names}); run.mockedAt = new Set(calls.filter(c => c.mock && !c.lib).map(c => c.n)); ownRead(run);
  /* Where the story starts: the test when there is one, or else the first function the program itself calls. */
  const test = /pytest|unittest|nose/.test(run.command || '') && calls.find(c => !c.mod && /^test|\.test/.test(c.name) && /(^|\/)(test_[^/]*|[^/]*_test)\.py$|(^|\/)tests?\//.test(c.path)) || run.language === 'rust' && calls.find(c => rustTest(c.n)) || run.language === 'java' && calls.find(c => /(^|\/)src\/test\/|Tests?\.(java|kt)$|IT\.java$/.test(c.path) && !/\.(constructor|static)$/.test(c.name)) || run.language === 'javascript' && calls.find(c => !c.mod && (!c.up || c.up.mod) && /\.(test|spec)\.[cm]?[jt]sx?$|(^|\/)(tests?|__tests__)\//.test(c.path));
  /* What runs while files are loaded is not the story yet. The program's own file is the last one that no other file loaded; without one, such as
     for an installed command, it is what runs outside of every file. */
  const main = stacks.get(0), files = tops.filter(c => c.mod && c.thread === main), own0 = files[files.length - 1] || null, big = c => !c.mod && group(c.n) === 'function' && c.m1 - c.m0 > 2;
  const begin = own0 && own0.kids.find(big) || tops.find(c => c.thread === main && big(c)) || own0 && own0.kids.find(c => !c.mod && group(c.n) === 'function');
  let first = test || begin || calls.find(c => !c.mod && c.up && c.up.mod && group(c.n) === 'function' && c.m1 - c.m0 > 2) || calls.find(c => !c.mod && group(c.n) === 'function') || calls.find(c => !c.mod) || calls[0];
  const asked = run.call && calls.find(c => !c.mod && c.n.id === run.call.file + '#' + run.call.qualname); if (asked) first = asked; const own1 = run.steps && run.steps.find(Boolean); if (own1) first = own1;
  /* A function that only hands on to one other is a wrapper: the story starts where the work divides. */
  for (let i = 0; i < 6 && !test && !asked && !own1; i++) { const real = first.kids.filter(k => !k.mod); if (real.length !== 1 || real[0].m1 - real[0].m0 < 20) break; first = real[0]; }
  run.first = first; run.program = !test && !asked && !own1 ? own0 : null;
  /* Where an error started: the deepest step of the last error that nothing caught on its way up. */
  const isQuit = c => rval(c.ret) && rval(c.ret)['~'] === 'SystemExit', lost = calls.filter(c => c.how === 'x' && !isQuit(c) && !(c.said && c.said.ok) && !(c.up && c.up.how === 'x' && c.up.m1 <= c.m1 + 1)); let f = lost[lost.length - 1];
  while (f) { const k = [...f.kids].reverse().find(k => k.how === 'x' && k.m1 >= f.m1 - 1); if (!k) break; f = k; } run.failed = f || null;
  return run;
}
const rname = c => c.mod || c.lib && !/^java/.test(c.lib) ? c.name : c.name.replace(/\.<locals>\./g, ' › ').split('.').slice(-2).join('.');

/* ---- Showing a run ---- */
function runBuild() {
  if ($('dock')) return; document.head.append(el('style', {textContent: RUN_CSS + PAIR_CSS + OWN_CSS}));
  const btn = el('button', {id: 'runbtn', className: 'main', title: 'Pick what should happen and watch it step by step on the map: run for real, or read from the code', onclick: () => R && act && act.real ? runStop() : runOpen()}); btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/></svg>' + BOTH; $('ways').before(btn);
  const b = (label, d, f, cls = '', word = '') => { const x = el('button', {ariaLabel: label, title: label, onclick: f, className: cls + (word ? ' word' : '')}); x.append(ricon(d)); if (word) x.append(el('span', {textContent: word})); return x; };
  const cmd = el('input', {id: 'rcmd', type: 'text', spellcheck: false, autocomplete: 'off', placeholder: 'What should happen? A function name, or a command such as  python -m pytest tests/test_login.py  or  mvn -q test', ariaLabel: 'A function name or the command to run'});
  const play = el('button', {id: 'rplay', className: 'go', onclick: () => runPlay(!act.on)});
  const speed = el('select', {id: 'rspeed', ariaLabel: 'Speed', title: 'Speed', onchange: () => setPace(+speed.value)}, ...[.5, 1, 2, 4].map(v => el('option', {value: v, textContent: v === .5 ? '½×' : v + '×', selected: v === pace})));
  /* How much Play shows: the main steps, every call, or every line. */
  const detail = el('select', {id: 'rdetail', ariaLabel: 'How much detail Play shows', title: 'How much detail Play shows. Modules: only when the run goes into another file. Classes: only when it goes into another class or file. Main steps: the start, the functions it calls, and the ones those call. Every call: each function that runs. Every line: each line that runs. The arrows always go line by line.', onchange: () => { rdetail = detail.value; try { localStorage.setItem('codemap-detail', rdetail); } catch {} detail.blur(); }}, ...[['files', 'Modules'], ['classes', 'Classes'], ['main', 'Main steps'], ['calls', 'Every call'], ['lines', 'Every line']].map(([v, t]) => el('option', {value: v, textContent: t, selected: v === rdetail})));
  const dots = b('More', ICON.dots, () => { const say = dots.parentNode, on = !say.classList.contains('open'); runSay(''); runLess(on); if (on) say.style.setProperty('--more', $('rmore').offsetHeight + 'px'); }), tall = b('', ICON.up, () => { rtall = !rtall; try { localStorage.setItem('codemap-tall', rtall ? 1 : ''); } catch {} runTall(); runSize(); runTo(act.m, {fresh: true, still: !act.on}); }), shut = b('Close the run (Escape)', ICON.x, runStop); dots.id = 'rdots'; tall.id = 'rtall'; shut.id = 'rshut';
  document.body.append(el('div', {id: 'dock', hidden: true},
    el('div', {className: 'say'}, el('b', {id: 'rkind', textContent: 'Scenario'}), el('div', {id: 'rdeck'}, play, el('div', {className: 'steps'}, b('Back one line (Left arrow)', ICON.back, () => runStep(-1)), b('Next line, going into what it calls (Right arrow)', ICON.fwd, () => runStep(1)), b('Next line here, without going into what it calls (Shift + Right arrow)', ICON.over, () => runOver(1)), b('Out, to the line that called this (Up arrow)', ICON.out, runOut)), el('span', {className: 'no', id: 'rno'})), el('div', {id: 'rmore'}, detail, speed, el('span', {id: 'rmode'}), cmd, el('button', {id: 'rgo', className: 'go', textContent: 'Run it', onclick: () => runAgain()}), el('button', {id: 'rcmp', textContent: 'Compare', title: 'Put this run next to another one, with other values, and see where the paths split', hidden: true, onclick: () => runCompare()}), el('button', {id: 'rres', hidden: true, title: 'How the steps, the checks and the mocks went', onclick: () => ownResults()}), el('span', {id: 'rback'}), el('button', {id: 'rout', textContent: 'What it printed', onclick: runOutput})), el('button', {id: 'rfail', textContent: 'Go to the failure', title: 'Jump to the line where the error started', hidden: true, onclick: () => { runPause(); const c = R.failed; runZoomTo(c.up || c); runTo(c.own[c.own.length - 1]); }}), el('div', {id: 'rpair', hidden: true}), dots, tall, shut, el('div', {id: 'rsug', hidden: true})),
    el('div', {id: 'rwait', hidden: true, role: 'status'}), el('div', {id: 'rmsg', hidden: true}), el('div', {id: 'rform', hidden: true}),
    el('div', {id: 'rbody'}, el('canvas', {id: 'rtl'}))),
    el('aside', {id: 'rcard', hidden: true, ariaLabel: 'The step you are on'}), el('div', {id: 'rtip', hidden: true}));
  $('rmore').addEventListener('click', e => { if (e.target.closest('button')) runLess(false); }); runTall(); addEventListener('pointerdown', e => { if (!e.target.closest || !e.target.closest('#rmsg,#rout,#rres')) runPop(); if (!e.target.closest || !e.target.closest('#rmore,#rdots,#rsug')) runLess(false); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && (runPop() || runLess(false))) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  cmd.addEventListener('keydown', e => { e.stopPropagation(); const box = $('rsug'), rows = [...box.querySelectorAll('button')], at = rows.findIndex(r => r.getAttribute('aria-selected') === 'true'); if (e.key === 'Enter') { e.preventDefault(); at >= 0 && !box.hidden ? rows[at].click() : runAgain(); } else if (e.key === 'Escape') { box.hidden ? cmd.blur() : box.hidden = true; } else if (/^Arrow(Up|Down)$/.test(e.key) && rows.length) { e.preventDefault(); const to = clamp(at + (e.key === 'ArrowDown' ? 1 : -1), 0, rows.length - 1); rows.forEach((r, i) => r.setAttribute('aria-selected', i === to)); rows[to].scrollIntoView({block: 'nearest'}); } });
  cmd.addEventListener('input', () => { if (R && R.read && act && act.real === R) { const same = cmd.value === R.command; $('rgo').textContent = same ? 'Run it for real' : 'Run it'; $('rgo').disabled = same ? !(runLive() && runnable(R.start)) : !runLive(); } runSuggest(); }); cmd.addEventListener('focus', runSuggest); cmd.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== cmd) $('rsug').hidden = true; }, 200));
  /* Who called whom, and how much of the run the timeline shows, stand in the bar at the bottom. */
  $('fill').append(el('div', {id: 'rnav', hidden: true}, el('div', {id: 'rpath'}), el('button', {textContent: 'Zoom to this step', title: 'Show only the step you are in on the timeline, with what happens inside it', onclick: () => runZoomTo(runAt().c)}), el('button', {textContent: 'Whole run', title: 'Show the whole run on the timeline', onclick: () => runView(0, R.moments.length)})));
  new MutationObserver(runSide).observe($('rcard'), {attributes: true, attributeFilter: ['hidden']});
  runTimeline();
  addEventListener('keydown', e => { if (!act || !act.real || own || $('dlg').open || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; const k = e.key; let hit = true;
    if (k === 'ArrowRight') e.shiftKey ? runOver(1) : runStep(1); else if (k === 'ArrowLeft') e.shiftKey ? runOver(-1) : runStep(-1); else if (k === 'ArrowUp') runOut(); else if (k === ' ' && e.target.tagName !== 'BUTTON') runPlay(!act.on); else if (k === 'Escape') runStop(); else hit = false;
    if (hit) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  addEventListener('resize', () => { if (R && act && act.real) { runSize(); runDraw(); } });
}
const runLive = () => M.live && !M.live.demo && location.protocol.startsWith('http');
/* The bar on its own: nothing has run yet, or you asked for another run. */
function runOpen() {
  if (mask) maskClose();
  runBuild(); const runs = (M.runs || []).filter(r => r.events && r.events.length);
  if (runs.length && !(act && act.real)) return runShow(runs[runs.length - 1]);
  $('dock').hidden = false; document.body.classList.add('running'); $('rbody').hidden = $('rnav').hidden = true; $('rout').hidden = $('rfail').hidden = $('rcmp').hidden = $('rpair').hidden = true; $('dock').classList.remove('two'); $('rcard').hidden = true; runFit(); runSay('<b>Pick what should happen, then watch it step by step on the map.</b> ' + (runLive() ? 'Type a command the way you would in a terminal, or the name of a function, or pick below. <b>Build a scenario</b> opens a builder: you pick a function or a method, fill in its values in a form, and can skip parts of the code with mocks. <b>A real run</b> runs it once on your computer and writes down every step with its real values. It does real things, such as writing to a database, so a test is the safest thing to run. It works for Python, JavaScript, TypeScript, Java and Rust. <b>Read from the code</b> runs nothing: it shows which calls the code makes, in order, without values.' : 'Type the name of a function, or pick a start below: its steps are <b>read from the code</b>, so nothing runs and there are no values. For a <b>real run</b>, with the real values, type <code>overfly</code> in the folder of the code (Python, JavaScript, TypeScript, Java and Rust), or record one into the page with <code>--run "your command"</code>.')); $('rcmd').readOnly = false; $('rgo').textContent = 'Run it'; $('rgo').disabled = !runLive(); $('rcmd').focus(); runSuggest(); dirty();
}
function runSay(html, bad) { const m = $('rmsg'); m.dataset.own = m.dataset.out = ''; for (const id of ['rout', 'rres']) $(id).setAttribute('aria-expanded', false); m.hidden = !html; m.className = bad ? 'bad' : ''; m.innerHTML = html || ''; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
/* Tests of the project and earlier commands, narrowed by what is typed. */
function runSuggest() {
  const box = $('rsug'), q = $('rcmd').value.trim().toLowerCase(), wordsQ = q.split(/\s+/).filter(Boolean), has = s => wordsQ.every(w => s.toLowerCase().includes(w)); box.textContent = ''; const kept = (M.runs || []).filter(r => r.calls || (r.events && r.events.length)), live2 = runLive();
  const pickOwn = (text, note, f) => { const b = el('button', {textContent: text, onmousedown: e => e.preventDefault(), onclick: () => { box.hidden = true; $('rcmd').value = ''; $('rcmd').blur(); f(); }}); b.append(el('small', {textContent: note})); b.setAttribute('aria-selected', 'false'); return b; }; box.append(...ownRows(pickOwn, has));
  const past = live2 ? runPast().filter(c => c && has(c) && c.toLowerCase() !== q && !kept.some(r => r.command === c)).slice(-6).reverse() : [];
  const tests = runTests(has);
  const row = (cmd, note) => { const b = el('button', {textContent: cmd, onmousedown: e => e.preventDefault(), onclick: () => { $('rcmd').value = cmd; box.hidden = true; runCommand(cmd); }}); if (note) b.append(el('small', {textContent: note})); b.setAttribute('aria-selected', 'false'); return b; };
  if (kept.length > (R && act && act.real ? 1 : 0)) box.append(el('h4', {textContent: 'Recorded, ready to replay'}), ...kept.filter(r => !(act && act.real === r)).reverse().map(r => { const b = el('button', {textContent: bothName(r), onmousedown: e => e.preventDefault(), onclick: () => { box.hidden = true; $('rcmd').blur(); runShow(r); }}); b.append(el('small', {textContent: (r.exit ? 'Ended with exit code ' + r.exit : 'Ran to the end') + (r.wall ? ', ' + r.wall.toFixed(1) + ' s' : '')})); b.setAttribute('aria-selected', 'false'); return b; }));
  if (past.length) box.append(el('h4', {textContent: 'Run before'}), ...past.map(c => row(c)));
  /* Any function of the project, by its name: read from the code, or run for real with a form for its inputs. */
  const pickRow = (text, note, f) => { const b = el('button', {textContent: text, onmousedown: e => e.preventDefault(), onclick: () => { box.hidden = true; f(); }}); b.append(el('small', {textContent: note})); b.setAttribute('aria-selected', 'false'); return b; };
  if (q.length > 1 && !/\s/.test(q)) {
    const hit = n => title(n).toLowerCase().includes(q), byLen = (a, b) => a.name.length - b.name.length, runs2 = live2 ? nodes.filter(n => runnable(n) && hit(n)).sort(byLen).slice(0, 5) : [], reads = nodes.filter(n => group(n) === 'function' && hit(n) && follows(n)).sort(byLen).slice(0, 5);
    if (runs2.length) box.append(el('h4', {textContent: 'A scenario for one function, run for real with your values'}), ...runs2.map(n => pickRow(title(n) + (takes(n) || '()'), where(n), () => { $('rcmd').value = ''; ownFor(n); })));
    if (reads.length) box.append(el('h4', {textContent: 'Read its steps from the code (nothing runs)'}), ...reads.map(n => pickRow(title(n), where(n), () => runRead(n))));
  } else if (!q) { const starts = entries().slice(0, 5); if (starts.length) box.append(el('h4', {textContent: 'Good places to start, read from the code (nothing runs)'}), ...starts.map(n => pickRow(title(n), (outside(n) ? 'Runs for ' + outside(n) + '. ' : '') + where(n), () => runRead(n)))); }
  if (tests.length) box.append(el('h4', {textContent: 'Tests in this project'}), ...tests.map(([c, n]) => row(c, n.about || n.name.replace(/^test_?/, '').replace(/_/g, ' '))));
  box.hidden = !box.children.length;
}
/* The tests of the project, each with the command that runs it. `keep` says which ones matter, `at` the file they are wanted for. */
function runTests(has, keep = () => true, {most = 40, at: near = null} = {}) {
  const live2 = runLive(), rel = live2 && M.live.rel ? M.live.rel + '/' : '', tests = []; for (const n of everyPart()) { if (!live2) break; if (tests.length > most) break; if (group(n) !== 'function' || !/^test/.test(n.name) || n.language !== 'python' || !/(^|\/)(test_[^/]*|[^/]*_test)\.py$/.test(n.path)) continue; const cmd = 'python -m pytest ' + rel + n.path + '::' + (n.kind === 'method' ? n.parent.name + '::' : '') + n.name; if (keep(n) && (has(cmd) || has(n.name.replace(/_/g, ' ')))) tests.push([cmd, n]); }
  /* JavaScript and TypeScript tests, started the way the project's package.json says. */
  { const js = live2 && M.live.js, RUN1 = {vitest: 'npx vitest run ', jest: 'npx jest ', mocha: 'npx mocha ', node: 'node --test '}, homes = js && js.homes || [], first = tests.length, sh = p => /[^\w.\/@+-]/.test(p) ? '"' + p + '"' : p; if (js && js.npm && has('npm test')) tests.push(['npm test', {about: 'All the tests of this project', name: ''}]);
    for (const h of homes) { const cmd = 'cd ' + sh(rel + h.dir) + ' && npm test'; if (h.npm && (near ? near.startsWith(h.dir + '/') : tests.length - first < 6) && has(cmd)) tests.push([cmd, {about: 'All the tests in ' + h.dir, name: ''}]); }
    if (live2) for (const n of everyPart()) {
      if (tests.length > most) break; if (n.kind !== 'file' || !isJs(n) || !/\.(test|spec)\.[cm]?[jt]sx?$|(^|\/)__tests__\//.test(n.path) || !keep(n)) continue;
      /* The nearest folder that says how its tests run, or else what the file itself asks for. */
      let home = null; for (const h of homes) if (h.runner && n.path.startsWith(h.dir + '/') && (!home || h.dir.length > home.dir.length)) home = h;
      const own = /\.[cm]?js$/.test(n.path) && /\b(from\s+|require\(\s*)["']node:test["']/.test(M.sources[n.path] || ''), cmd = own ? RUN1.node + sh(rel + n.path) : home ? 'cd ' + sh(rel + home.dir) + ' && ' + RUN1[home.runner] + sh(n.path.slice(home.dir.length + 1)) : js && js.runner ? RUN1[js.runner] + sh(rel + n.path) : null;
      if (cmd && has(cmd)) tests.push([cmd, {about: n.about || 'The tests in ' + n.name, name: '', of: n}]); } }
  /* Java tests, started with the build tool of the project. */
  { const jv = live2 && M.live.java; if (jv && jv.tool) { const all = jv.tool === 'maven' ? jv.cmd + ' -q test' : jv.cmd + ' test --rerun'; if (has(all)) tests.push([all, {about: 'All the tests of this project', name: ''}]);
    for (const n of everyPart()) { if (tests.length > most) break; if (n.language !== 'java' || n.kind !== 'method' || !n.parent || n.parent.kind !== 'class' || !/(^|\/)src\/test\/|Tests?\.java$|IT\.java$/.test(n.path) || /\bstatic\b|\(\s*[^)\s]/.test(n.signature || '') || n.name === n.parent.name) continue;
      const pack = (/(?:^|\/)src\/(?:test|main)\/java\/(.*)\/[^/]+$/.exec(n.path) || [])[1], cls = n.parent.name, cmd = jv.tool === 'maven' ? jv.cmd + ' -q test -Dtest=' + cls + '#' + n.name : jv.cmd + ' test --rerun --tests "' + (pack ? pack.replace(/\//g, '.') + '.' : '') + cls + '.' + n.name + '"'; if (keep(n) && (has(cmd) || has(n.name.replace(/([a-z])([A-Z])/g, '$1 $2')))) tests.push([cmd, n]); } } }
  /* Rust tests: Cargo knows which crate and module each file is. */
  { const rs = live2 && M.live.rust; if (rs) { for (const c of rs.cmds) if (has(c)) tests.push([c, {about: rs.cmds.length > 1 ? 'All the tests of one of the Rust projects' : 'All the tests of this project', name: ''}]);
    for (const n of everyPart()) { if (tests.length > most) break; const at = n.language === 'rust' && rs.files[n.path]; if (!at || !rustTest(n)) continue; const cmd = rs.cmds[at[2] || 0] + ' ' + at[0] + ' ' + (at[1] ? at[1] + '::' : '') + n.id.split('#')[1].replace(/~\d+$/, '').replace(/\./g, '::') + ' -- --exact'; if (keep(n) && (has(cmd) || has(n.name.replace(/_/g, ' ')))) tests.push([cmd, n]); } } }
  return tests;
}
const runPast = () => { try { return JSON.parse(localStorage.getItem('codemap-runs:' + root.name) || '[]'); } catch { return []; } };
async function runCommand(command) {
  command = command.trim(); if (!command || rbusy) return; if (!runLive()) return runSay('<b>This page cannot run commands.</b> It is a file. For real runs, type <code>overfly</code> in the folder of the code. A function name can still be read from the code: pick it from the list.', true), runSize(); rbusy = true; $('rsug').hidden = true; $('rgo').disabled = true; $('rgo').textContent = 'Running…'; runSay('<b>Running for real:</b> ' + esc(command));
  try { localStorage.setItem('codemap-runs:' + root.name, JSON.stringify([...runPast().filter(c => c !== command), command].slice(-12))); } catch {}
  let run = await runAsk({command}); if (!run.command) run.command = command;
  rbusy = false; $('rgo').disabled = false; $('rgo').textContent = 'Run it';
  if (!run.events || !run.events.length) return runSay('<b>Nothing to replay.</b> ' + esc(run.error || '') + (run.output ? '<pre>' + esc(run.output.slice(-3000)) + '</pre>' : ''), true);
  (M.runs = M.runs || []).push(run); runShow(run);
}
function runShow(run) {
  runBuild(); $('dock').classList.remove('both'); $('rsug').hidden = true; $('rcmd').blur(); $('rform').hidden = true; sceneHide(); own = null; if (!run.calls) readRun(run); R = run; remember(); hot = marked = null; listing = false; choose(null);
  act = {real: run, list: run.calls, i: 0, on: false, t0: 0, depth: 0, stop: null, given: new Map(), said: new Map(), top: run.calls[0], m: 0, over: !!run.pair};
  document.body.classList.add('running'); $('dock').hidden = false; $('rbody').hidden = $('rnav').hidden = false; $('rcard').hidden = cardOff; $('dock').classList.toggle('two', !!run.pair); $('rcard').classList.toggle('two', !!run.pair); $('rpair').hidden = !run.pair; $('rcmp').hidden = !!(run.read || run.pair) || !(runLive() || (M.runs || []).some(r => r !== run && r.events && r.events.length)); $('rback').textContent = ''; if (run.pair) pairBar(); $('rout').hidden = !(run.pair || [run]).some(r => r.output); $('rout').textContent = run.pair ? 'What they printed' : 'What it printed'; $('rfail').hidden = !run.failed; ownButton(run); $('rfail').style.color = 'var(--red)'; $('rcmd').value = run.command || ''; $('rcmd').readOnly = false; $('rmode').textContent = run.read ? 'Read from the code' : 'Real run'; $('rmode').className = run.read ? 'read' : ''; $('rmode').title = run.read ? 'Nothing ran: these steps are what the code says it calls' : 'This really ran: the steps and values are what happened'; $('rgo').textContent = run.read ? 'Run it for real' : 'Run it'; $('rgo').disabled = run.read ? !(runLive() && runnable(run.start)) : !runLive(); $('rgo').title = $('rgo').disabled ? (runLive() ? 'This function cannot be run on its own from here' : 'This page is a file. Type overfly in the folder of the code to run it from the map') : ''; $('runbtn').lastChild.textContent = 'Close the scenario';
  const bad = run.exit ? 'It ended with exit code ' + run.exit + '. ' : '', cut = run.full ? 'Recording stopped at ' + run.events.length.toLocaleString('en') + ' steps, so the end of the run is missing. ' : '';
  const thin = run.thinned ? 'Recording JavaScript slows it down, so a function called more than 200 times, or a line that ran more than 600 times, was only followed at first. ' : '';
  runSay(bad || cut || thin ? '<b>' + esc(bad + cut) + '</b>' + esc(thin) : '', !!bad); if (bad || cut || thin) setTimeout(() => { if (R === run && !$('rmsg').dataset.own && !$('rmsg').dataset.out) { runSay(''); runSize(); } }, 6000);
  if (run.steps && run.steps.filter(Boolean).length > 1) { const all = run.steps.filter(Boolean), z = all[all.length - 1], pad = (z.m1 - run.first.m0) * .03 + 1; runSize(); runView(run.first.m0 - pad, z.m1 + 1 + pad, true); return runTo(run.first.m0); }
  runSize(); const f = run.first, pad = (f.m1 - f.m0) * .03 + 1; runView(f.m0 - pad, f.m1 + 1 + pad, true); runTo(f.m0);
}
function runStop() { clearTimeout(rtimer); /* while a function is picked on the map for the builder, the builder stays */ if (!picking) { sceneHide(); own = null; } if ($('rform')) $('rform').hidden = true; const was = act && act.real; act = null; if ($('dock')) { $('dock').classList.remove('both'); $('dock').hidden = $('rcard').hidden = true; $('rtip').hidden = $('rbody').hidden = true; runFit(); $('runbtn').lastChild.textContent = BOTH; $('rgo').textContent = 'Run it'; } document.body.classList.remove('running'); if (was) { whole.k = fitAll(root).k; moveTo(fit(root)); } dirty(); bothShut(); }
function runOutput() { const m = $('rmsg'); if (!m.hidden && m.dataset.out) { m.dataset.out = ''; runSay(''); } else { runSay(R.pair ? '<div class="both">' + R.pair.map((r, i) => '<div><b>What ' + 'AB'[i] + ' printed</b> (' + esc(R.said[i]) + ')<pre>' + esc(r.output || 'Nothing') + '</pre></div>').join('') + '</div>' : '<b>What the program printed</b> (the end of it)<pre>' + esc(R.output || '') + '</pre>'); m.dataset.out = 1; $('rout').setAttribute('aria-expanded', true); } }
/* A click elsewhere or Escape puts it away. */
function runPop() { const m = $('rmsg'); if (!act || !act.real || !m || m.hidden || !(m.dataset.own || m.dataset.out)) return false; runSay(''); return true; }
/* Called on every frame of the map: the run's parts go away with it. */
function runFrame() { const d = $('dock'); if (d && !d.hidden && !$('rbody').hidden && !(act && act.real)) runStop(); else if (act && act.real && (!d || d.hidden)) { act = null; dirty(); } }
function runRoom() { const d = $('dock'), wideNow = innerWidth > 820, c = $('rcard'); return {l: 16, r: wideNow ? c.offsetWidth + 16 : 8, t: TOPH + 12, b: FOOTH + d.offsetHeight + 16 + (wideNow ? 0 : c.offsetHeight + 8)}; }

/* The card of the step takes the place of the sidebar, and the same button and key put it away. */
let cardOff = false;
function runCard() { cardOff = !$('rcard').hidden; $('rcard').hidden = cardOff; runSize(); runTo(act.m, {fresh: true}); }
function runSide() { const on = !$('rcard').hidden; document.body.classList.toggle('stepped', on); if (!on && !(act && act.real)) return $('side').setAttribute('aria-pressed', !$('panel').hidden); $('side').setAttribute('aria-pressed', on); $('side').title = (on ? 'Hide' : 'Show') + ' the step you are on (D)'; }

/* ---- Moving through the run ---- */
const runAt = () => R.moments[act.m];
/* A call has a way in and a way back, and the dot goes each of them once, when it happens: 'in' when the call starts, 'out' when it is
   really finished. A call with no steps of its own to show does both at once. In between, 'rest', the dot stays where the work is. */
const runEnd = c => c.m1 + .5 - c.depth / 1e5;             /* when a call is over: after all that is inside it, and the inner ones first */
function runTrip(m, line) { const c = R.moments[m].c, end = c.how && m === c.m1 && m === c.own[c.own.length - 1]; return m === c.own[0] ? end || c.how && !line && !c.kids.some(k => !k.mod) ? 'both' : 'in' : end ? 'out' : 'rest'; }
/* Where the run is: a call that gives back stands at its last line, and all that was inside it is over. */
const runNow = () => act.trip === 'out' ? Math.max(act.m, runAt().c.m1) : act.m;
function runTo(m, o = {}) {
  if (!act || !act.real) return; m = clamp(m, 0, R.moments.length - 1); const was = runAt().c, at = R.moments[m]; if (m !== act.m) act.ended = false; act.m = m;
  const trip = act.trip = o.trip || runTrip(m, o.line); act.t = o.t || (trip === 'out' || trip === 'both' ? runEnd(at.c) : m); act.split = R.pair && R.splits.find(s => s.times.includes(m)) && trip !== 'out' ? R.splits.find(s => s.times.includes(m)) : null; if (at.c !== was || o.fresh || !at.c.place) at.c.place = runPlace(at.c, trip !== 'in' && trip !== 'rest');
  if (at.c !== was || o.fresh || !act.shownOnce) { act.shownOnce = true; toStep(at.c.id, !!o.still); } else { act.t0 = performance.now(); if (trip !== 'rest') { act.gave = null; act.rang = 0; } runMark(); dirty(); } if (trip === 'out' && !act.rang) act.rang = 1; if (trip === 'rest') act.rang = 2;
  /* The timeline keeps the moment you are at in sight. */
  m = runNow(); const span = rview.b - rview.a; if (m < rview.a || m > rview.b - span * .02) runView(m - span * (m < rview.a ? .7 : .25), m - span * (m < rview.a ? .7 : .25) + span, true); else runDraw();
}
/* A file being loaded is passed over in one go, unless you are inside it: its steps are there when you ask for them. */
/* The place on the map that shows a call. The view stays where it is as long as both ends can be told apart there, or when a call goes
   on inside one file and has nothing more to show. When it has to move, it takes a place where the next calls of the same function fit too. */
function runPlace(c, alone) {
  const near = frameOf({n: c.n, up: c.up}), u = c.up && c.up.n, s = c.n; if (!u) return near;
  const tile = (F, n) => { let p = n; while (p && p.parent !== F) p = p.parent; return p; }, filed = n => { for (; n; n = n.parent) if (n.kind === 'file') return true; return false; }, fits = F => { const a = tile(F, u), b = tile(F, s); return !!a && !!b && (a !== b || !!alone && filed(a)); };
  const shows = q => q.kids.slice(0, 1000).filter(runShown), all = [...new Set(shows(c.up).map(k => k.n))], F = act.frame;
  if (F && fits(F)) return F;
  /* Going in is not worth it for one short call, or when what the call does next is seen best from here. The name then says who calls whom. */
  if (F && tile(F, u) && tile(F, s) && !(R.stops && c.own.some(m => R.stops.has(m)))) { const mine = shows(c); if (mine.length ? mine.every(k => ![undefined, null, tile(F, s)].includes(tile(F, k.n))) : alone && all.length === 1 && c.up.place === F) return F; }
  let best = near;
  for (let p = near; p && fits(p); p = p.parent) { best = p; if (all.every(n => inside(n, p))) break; } return best;
}
function runSkip(m, d, here = runAt().c) {
  const M2 = R.moments; if (m < 0 || m >= M2.length) return m; let c = M2[m].c, load = null; const mine = new Set(); for (let p = here; p; p = p.up) mine.add(p);
  for (let p = c; p && !mine.has(p); p = p.up) if (p.mod) load = p; return load ? (d > 0 ? load.m1 + 1 : load.m0 - 1) : m;
}
function runStep(d) { runPause(); let m = runSkip(act.m + d, d); if (m >= R.moments.length || m < 0) m = act.m; runTo(m, {line: true}); }
function runOver(d) { runPause(); const c = runAt().c, i = c.own.indexOf(act.m), to = c.own[i + d]; if (to !== undefined) return runTo(to); d > 0 ? runTo(c.m1 + 1) : runOut(); }
function runOut() { runPause(); const c = runAt().c; if (!c.up) return; let to = c.up.own[0]; for (const m of c.up.own) { if (m > c.m0) break; to = m; } runTo(to); }
function runPause() { if (act && act.on) { act.on = false; clearTimeout(rtimer); runDeck(); } }
/* Playing goes from step to step as the detail setting says: the main steps, every call, or every line. */
/* The file, or the class, a call belongs to. */
function runHome(c, level) { if (!c) return null; if (level === 'files' || !c.n) return c.path; for (let p = c.n; p; p = p.parent) if (/^(class|interface|struct|trait|enum|type)$/.test(p.kind)) return p; return c.path; }
let rdetail = 'main'; try { const v = localStorage.getItem('codemap-detail'); if (/^(files|classes|main|calls|lines)$/.test(v)) rdetail = v; } catch {}
/* Whether Play shows a call, as the detail setting says. With two runs, the way to a place where they split is always shown. */
function runShown(c) {
  if (c.mod) return false; if (rdetail === 'lines' || rdetail === 'calls') return true; if (rdetail === 'files' || rdetail === 'classes') return runHome(c, rdetail) !== runHome(c.up, rdetail);
  const base = R.base === undefined ? R.first ? R.first.depth : 0 : R.base; return c.depth <= base + 2 && !/^(function (in|at) |\(anonymous\)|<)/.test(c.name) || !!R.pair && (c.splits ??= R.splits.some(s => s.m >= c.m0 && s.m <= c.m1));
}
/* The next moment that Play shows, up to a moment. */
function runFind(m, here, to) { for (; m <= to; m++) { const s = runSkip(m, 1, here); if (s !== m) { m = s - 1; continue; } const q = R.moments[m]; if (R.stops && R.stops.has(m) || rdetail === 'lines' || q.k === 'c' && runShown(q.c)) return m; } return -1; }
/* The next step of Play: into the next call, or back out of one that is finished. Nothing when all has been shown. */
function runNext() {
  const M2 = R.moments, here = runAt().c, m = runFind(Math.floor(act.t) + 1, here, M2.length - 1); let back = null;
  for (let c = here; c; c = c.up) { const t = runEnd(c); if (c.how && !R.read && t > act.t && (m < 0 || t < m) && (!back || t < back.t) && runShown(c)) back = {m: c.own[c.own.length - 1], t, trip: 'out'}; }
  if (back) return back; if (m < 0) return R.pair || act.trip === 'out' || act.m >= M2.length - 1 ? null : {m: M2.length - 1};
  const c = M2[m].c; return m !== c.own[0] ? {m, trip: runTrip(m, true)} : {m, trip: c.how && runFind(m + 1, c, c.m1) < 0 ? 'both' : 'in'};
}
/* How long a step stays: the dot has to come and go, and a person has to read what stands there. */
const SPLITHOLD = 3000;
function runHold(jump) {
  const at = runAt(), len = r => r.reduce((n, q) => n + q.slice(1, 4).filter(t => typeof t === 'string').join(' ').length, 0), trip = act.trip, go = act.way || at.c.up && !at.c.up.mod ? CYCLE : 0;
  /* Where two runs split there is something to understand, so Play stays longer. */
  if (act.split) return Math.min(10000, SPLITHOLD + 45 * len(splitRows(act.split)));
  if (!jump || trip === 'rest') { const c = at.c, i = c.own.indexOf(act.m), was = R.moments[c.own[i - 1]], set = was && was.set; return 700 + (set ? Math.min(1800, 300 + 12 * JSON.stringify(set).length) : R.pair ? 500 : 0); }
  /* Only what is new now has to be read: what goes in on the way in, what comes back on the way back. */
  const rows = plateRows(act.list[act.i]), back = trip === 'in' ? [] : rows.filter(r => r[5]), ins = trip === 'out' ? [] : rows.filter(r => !r[5]), move = go * (trip === 'both' && back.length ? .6 : .34);
  /* Two runs: what is the same in both, or was shown a step ago, is passed over quickly. What differs for the first time gets its time. */
  if (R.pair) { const told = R.told || (R.told = new Set()), fresh = [...ins, ...back].filter(r => { if (r[3] === undefined) return false; const key = String(r[1]).split('.').pop() + '|' + r[2] + '|' + r[3]; return !told.has(key) && told.add(key); }), late = fresh.some(r => back.includes(r)); return fresh.length ? Math.min(9000, Math.max(late ? move : go * .34, 1200 + 50 * len(fresh)) + (late ? 1500 : 800)) : Math.max(1500, move + 600); }
  return Math.min(9000, Math.max(move, trip === 'out' ? 0 : 900 + 50 * len(ins)) + 800 + 40 * len(back));
}
function runPlay(on) {
  if (!act || !act.real) return; clearTimeout(rtimer); act.on = on; runDeck(); if (!on) return dirty();
  const live2 = () => act && act.real && act.on;
  /* While the camera travels nothing goes on. The time to read starts when it is there. */
  const stay = jump => { rtimer = setTimeout(function look() { if (!live2()) return; if (fly) return rtimer = setTimeout(look, 100); rtimer = setTimeout(next, runHold(jump) / pace); }, 60); };
  const next = () => {
    if (!live2()) return; const s = runNext();
    if (!s) { act.on = false; act.ended = true; runDeck(); if (R.pair) pairHome(); return; }     /* two runs end on the list of all that differs */
    const jump = R.moments[s.m].c !== runAt().c || s.trip !== 'rest'; runTo(s.m, s); stay(jump);
  };
  /* The step it starts from is part of the story: it gets its time too. */
  const again2 = act.ended || !runNext(); if (again2) R.told = null; if (again2 || act.over || act.m === R.first.m0) { const m = again2 ? R.first.m0 : act.m, c = R.moments[m].c; act.over = act.ended = false; runTo(m, {fresh: true, trip: m === c.own[0] ? c.how && runFind(m + 1, c, c.m1) < 0 ? 'both' : 'in' : undefined}); return stay(true); }
  rtimer = setTimeout(next, 250); dirty();
}
function runDeck() { const p = $('rplay'); p.replaceChildren(glyph(act.on ? GLYPH.pause : GLYPH.play), act.on ? ' Pause' : ' Play'); $('rno').textContent = (runNow() + 1).toLocaleString('en') + ' / ' + R.moments.length.toLocaleString('en'); $('rno').style.minWidth = R.moments.length.toLocaleString('en').length * 2 + 3 + 'ch'; $('rno').title = 'Moment ' + $('rno').textContent.replace('/', 'of') + ' of this run'; }

/* ---- The card of the step you are on ---- */
function runMark() {
  if (R.pair) return pairCard();
  const at = runAt(), c = at.c, card = $('rcard'), done = c.how && runNow() >= c.m1, last = act.m === c.own[c.own.length - 1]; const quit = c.how === 'x' && rval(c.ret) && rval(c.ret)['~'] === 'SystemExit'; card.classList.toggle('bad', c.how === 'x' && !quit);
  /* What every name holds right now: the inputs, then each change up to this moment. */
  const now2 = new Map(Object.entries(c.args)), setAt = new Map(), ran = new Map(); for (const m of c.own) { const q = R.moments[m]; ran.set(q.line, (ran.get(q.line) || 0) + 1); if (m >= act.m) continue; if (q.set) { for (const [a, v] of Object.entries(q.set)) now2.set(a, v); setAt.set(q.line, [q.set, m]); } }
  const val = (v, cls = '') => { const b = el('button', {className: 'v ' + cls, title: 'Show all of it'}), short = () => { b.textContent = ''; b.append(...v); }; short(); return b; };
  const pair = (name, v) => { let open = false; const b = el('button', {className: 'v', title: exactly(() => rtext(v, 600)) === rtext(v, 600) ? 'Show all of it' : 'Exactly: ' + exactly(() => rtext(v, 600))}), draw = () => { b.textContent = ''; b.append(el('b', {textContent: name + (name ? ' = ' : '')}), open ? rfull(v) : rtext(v, name ? 150 : 220)); }; b.onclick = () => { open = !open; draw(); }; draw(); return b; };
  const args = Object.entries(c.args).filter(([a]) => !/^(self|cls|this)$/.test(a)), me = c.args.self || c.args.this;
  const got = el('div', {}, el('h4', {textContent: c.mod ? 'Loading' : c.again ? 'It goes on' : 'It received'}), ...(c.mod ? [el('span', {className: 'v wait', textContent: 'This file is read for the first time: its functions and classes are set up.'})] : c.again ? [el('span', {className: 'v wait', textContent: 'It had handed out a result and waited. Now it is asked for the next one.'})] : args.length ? args.map(([a, v]) => pair(a, v)) : [el('span', {className: 'v wait', textContent: 'Nothing'})]));
  const gave = el('div', {className: 'out' + (c.how === 'x' && !quit ? ' fail' : '')}, el('h4', {textContent: quit ? 'It ended the program' : c.how === 'x' ? 'It failed with' : c.how === 'y' ? 'It handed out' : c.how ? 'It gave back' : 'It never finished'}), c.how ? pair('', c.ret) : el('span', {className: 'v wait', textContent: 'The recording ends inside it.'}));
  if (c.mock) gave.querySelector('h4').textContent = c.how === 'x' ? 'The mock failed with' : 'The mock gave back';
  if (!done && c.how && !c.mock) { gave.querySelector('.v').classList.add('wait'); gave.querySelector('h4').textContent = quit ? 'It will end the program' : c.how === 'x' ? 'It will fail with' : c.how === 'y' ? 'It will hand out' : 'It will give back'; }
  /* Its code. Lines that ran in this call are bright, the others never ran. Beside a line: what it set. */
  const n = c.n, inNode = !c.lost && n.range && n.path === c.path && (c.mod || n.kind !== 'file' && group(n) === 'function' || n.range.startLine === c.line0), a0 = inNode && !c.mod ? n.range.startLine : Math.max(1, Math.floor(Math.min(...ran.keys())) - 2), b0 = inNode && !c.mod ? n.range.endLine : Math.min(lineSet(c.path).length, Math.floor(Math.max(...ran.keys())) + 2), lines = ownLines(R, c.path, a0, b0), code = el('div', {id: 'rcode'});
  let ind = 99; for (const [, , t] of lines) { if (t.trim()) ind = Math.min(ind, t.length - t.trimStart().length); } if (ind === 99) ind = 0; let cur = null;
  for (const [i, no, text] of lines.slice(0, 1500)) {
    const times = R.read ? 1 : ran.get(i) || 0, row = el('div', {className: (times ? 'ran' : '') + (i === at.line ? ' cur' : '')}, el('span', {className: 'n', textContent: no}), el('span', {className: 't', textContent: text.slice(ind) || ' '}));
    { const t = row.lastChild, in2 = t.textContent.length - t.textContent.trimStart().length + 2; t.style.paddingLeft = in2 + 'ch'; t.style.textIndent = -in2 + 'ch'; }   /* a long line goes on below, a little further in */
    if (times > 1) row.append(el('span', {className: 'rx', textContent: '×' + times, title: 'This line ran ' + times + ' times in this call'}));
    const s = setAt.get(i); if (s) row.append(el('span', {className: 'a', textContent: Object.entries(s[0]).map(([a, v]) => a + ' = ' + rtext(v, 46)).join(', '), title: exactly(() => Object.entries(s[0]).map(([a, v]) => a + ' = ' + rtext(v, 600)).join('\n'))}));
    if (times && c.own.some(m => R.moments[m].line === i)) { const first = c.own.find(m => R.moments[m].line === i); row.firstChild.title = 'Go to this line'; row.firstChild.onclick = () => { runPause(); const later = c.own.find(m => m > act.m && R.moments[m].line === i); runTo(later === undefined ? first : later); }; }
    if (i === at.line) cur = row; code.append(row);
  }
  const b = (text, tip, f, off) => el('button', {textContent: text, title: tip, onclick: f, disabled: !!off});
  const notes = [];
  if (R.read) {                                             /* read from the code: what is written, not what happened */
    const st = c.step, wait = t => el('span', {className: 'v wait', textContent: t}), parts = c.call && c.call.parts ? c.call.parts : [];
    got.replaceChildren(el('h4', {textContent: c.up ? 'It is called with' : 'It starts here'}), ...(c.up ? parts.length ? parts.map(p => el('span', {className: 'v', textContent: p})) : [wait('Nothing')] : [wait('The start you picked. What comes in is not known until the code runs.')]));
    gave.className = 'out'; gave.replaceChildren(el('h4', {textContent: c.up ? 'It happens' : 'Read from the code'}), ...(c.up ? c.ctx.length ? c.ctx.map(x => el('span', {className: 'v', textContent: says2(x), title: says3(x)})) : [wait('every time ' + rname(c.up) + ' gets to this line')] : [wait('Nothing ran. These are the calls the code makes, in the order they are written. Real values need a real run.')]));
    if (!c.sure) notes.push('A best guess: more than one part has this name, or only the name matched.');
    if (st.made) notes.push(st.n === st.made ? 'Makes a new ' + st.made.name + '. It has no setup code of its own.' : 'Makes a new ' + st.made.name + ', and this is its setup.');
    if (st.via) notes.push('The code calls it ' + st.via + ', the name under which it was handed over.');
    if (st.only) notes.push('The code asks for this method without saying whose. This is the only version in the project.');
    if (st.pick) notes.push(words(st.pick.length, 'version') + ' of this method exist (' + st.pick.slice(0, 5).map(p => p.parent.name).join(', ') + (st.pick.length > 5 ? '…' : '') + '). Which one runs depends on the object.');
    if (c.shut === 'again') notes.push('It is already running further up, so its steps are not repeated here.');
    if (st.away && st.away.length && !c.shut) notes.push('Not followed, because it is outside this project or could not be found: ' + st.away.slice(0, 6).join(', ') + (st.away.length > 6 ? ' and ' + (st.away.length - 6) + ' more' : '') + '.');
  }
  const more = R.read ? el('div', {className: 'rnotes'}, ...notes.map(t => el('p', {textContent: t})), ...(c.shut === 'more' ? [el('p', {}, c.seen ? 'Its own steps are shown where it first comes up. ' : 'Its own steps are left out here, to keep this short. ', ...(c.seen ? [b('Go there', 'Go to step ' + (c.seen.id + 1), () => { runPause(); runZoomTo(c.seen); runTo(c.seen.m0); })] : []), b('Start from it', 'Read ' + rname(c) + ' on its own', () => runRead(n)))] : [])) : null;
  const scroll = $('rcode') ? $('rcode').scrollTop : 0, same = card.dataset.call === String(c.id);
  const hide = el('button', {title: 'Hide this card (D)', ariaLabel: 'Hide this card', onclick: runCard}); hide.append(ricon(ICON.x));
  card.replaceChildren(el('div', {className: 'hd'}, el('div', {className: 'k'}, el('span', {}, el('b', {textContent: c.mod ? 'Loading' : 'Step ' + (c.id + 1).toLocaleString('en')}), ' ' + c.path + ', line ' + lineName(c.path, at.line), ...(R.side === undefined ? [] : [el('em', {textContent: R.side ? ' · after the edit' : ' · before the edit'})]), ...(R.read ? [el('em', {textContent: ' · read from the code, nothing ran'})] : [])), hide),
    el('div', {className: 'nm'}, el('h2', {textContent: c.mod ? c.path : rname(c)}), b('Show on map', 'Go to its code on the map', () => { runPause(); remember(); marked = {n, line: Math.floor(at.line)}; moveTo(fit(n, n.code ? Math.floor(at.line) : 0)); }), ...(R.read ? [] : [b('To the result', 'Jump to where this function ends', () => { runPause(); runTo(c.own[c.own.length - 1]); }, last)]), ...(runLive() && !c.lost && !c.lib && runnable(n) && !c.again ? [b(R.read ? 'Run it for real' : 'Try other values', R.read ? 'Run ' + rname(c) + ' for real, with values you type, and see what really happens' : 'Run ' + rname(c) + ' again on its own, with values you change', () => { runPause(); runForm(n, R.read ? undefined : c); })] : []), ...(!c.lost && !c.again && !c.mock && !R.read && c.stepNo === undefined && c !== (c.run || R).first && mockable(n) ? [b('Mock it', 'Skip ' + rname(c) + ' next time: it gives an answer you choose, and its code does not run', () => ownMockStep(c))] : [])),
    el('div', {className: 'about', textContent: c.mod ? '' : (me ? 'On ' + rtext(me, 70) + '. ' : '') + (n.about && !c.lost && group(n) === 'function' ? n.about : '')})),
    el('div', {className: 'io' + (c.mod ? ' one' : '')}, got, ...(c.mod ? [] : [gave])), ...(c.mock ? [ownCard(c)] : []), ...(more && more.children.length ? [more] : []), code);
  card.dataset.call = c.id; runDock();
  if (cur) { if (same) code.scrollTop = scroll; const t = cur.offsetTop - code.offsetTop, h = code.clientHeight; if (t < code.scrollTop + 30 || t > code.scrollTop + h - 50) code.scrollTop = Math.max(0, t - h * .4); }
  runDeck(); runCrumbs();
}

/* ---- The timeline: the whole run from left to right. Zoom in and each step opens into the steps inside it. ---- */
/* The step that fills the whole view: what is above it is the path, what is inside it are the rows. */
function runBase() { let c = {depth: -1, kids: R.tops, m0: 0, m1: R.moments.length - 1, top: true}; for (;;) { const k = c.kids.find(k => k.m0 <= rview.a + .5 && k.m1 + 1 >= rview.b - .5); if (!k || !k.kids.length) return c; c = k; } }
function runCrumbs() {
  const box = $('rpath'), at = runAt().c, chain = []; for (let c = at; c; c = c.up) chain.unshift(c); box.textContent = '';
  const skip = chain.length > 6 ? chain.length - 5 : 0; if (skip) box.append(el('span', {textContent: '… '}));
  chain.slice(skip).forEach((c, i, all) => { if (i) box.append(el('i', {textContent: '›'})); box.append(el('button', {textContent: rname(c), className: i === all.length - 1 ? 'at' : '', title: 'Zoom the timeline to ' + rname(c), onclick: () => { runPause(); runZoomTo(c); runTo(Math.max(c.m0, Math.min(act.m, c.m1))); }})); });
  if (chain.length < 5) box.append(el('span', {className: 'r', textContent: words(R.calls.length, 'call') + ' in ' + words(R.touched.size ? [...R.touched].filter(n => group(n) === 'function').length : 0, 'function') + (R.seconds >= .05 ? ', ' + (R.seconds < 10 ? R.seconds.toFixed(1) : Math.round(R.seconds)) + ' s' : '')}));
}
function runDock() { const b = FOOTH + $('dock').offsetHeight + 'px'; $('rcard').style.bottom = b; document.body.style.setProperty('--dock', b); }
/* The row of buttons never becomes two rows. First the names of A and B go, then what is needed least goes behind the dots. */
function runFit() { const say = $('dock').querySelector('.say'), run = !$('rbody').hidden; for (const c of ['short', 'less', 'least']) say.classList.remove(c); if (run) for (const c of ['short', 'less', 'least']) { if (say.scrollWidth <= say.clientWidth) break; say.classList.add(c); } if (!say.classList.contains('less')) runLess(false); }
function runLess(on) { const say = $('dock').querySelector('.say'), was = say.classList.contains('open'); say.classList.toggle('open', on); $('rdots').setAttribute('aria-expanded', on); return was && !on; }
/* The timeline is a slim strip, so that the map has the room. The whole of it is one click away, and that choice is kept. */
let rtall = false; try { rtall = !!localStorage.getItem('codemap-tall'); } catch {}
function runTall() { const b = $('rtall'), t = rtall ? 'Make the timeline small again' : 'Show the timeline in full, with more levels' ; $('dock').classList.toggle('tall', rtall); b.title = t; b.setAttribute('aria-label', t); b.setAttribute('aria-expanded', rtall); b.replaceChildren(ricon(rtall ? ICON.down : ICON.up)); }
function runSize() { runFit(); const c = $('rtl'), d = Math.min(devicePixelRatio || 1, 2.5); c.width = c.clientWidth * d; c.height = c.clientHeight * d; if (act && act.real) runDock(); if (R && R.moments && act && act.real) runDraw(); }
function runView(a, b, quick) {
  const total = R.moments.length, span = clamp(b - a, Math.min(total, 6), total); a = clamp(a, 0, total - span); const to = {a, b: a + span};
  if (quick || calm.matches) { rview = to; return runDraw(); }
  const from = {...rview}, t0 = performance.now(), go2 = () => { const t = clamp((performance.now() - t0) / 260, 0, 1), e = t * t * (3 - 2 * t); rview = {a: lerp(from.a, to.a, e), b: lerp(from.b, to.b, e)}; runDraw(); if (t < 1 && R) requestAnimationFrame(go2); }; go2();
}
function runZoomTo(c) { const pad = Math.max(1, (c.m1 - c.m0 + 1) * .04); runView(c.m0 - pad, c.m1 + 1 + pad); }
const rowsNow = () => rtall ? 3 : 2, rowH = () => rtall ? 20 : 17, ROWGAP = 3;
/* The blocks in sight, for drawing and for pointing. */
function runBlocks(keep) {
  const w = $('rtl').clientWidth, px = w / (rview.b - rview.a), base = runBase(), out = [], X = m => (m - rview.a) * px;
  /* The rows go down with the step you are on, so that it and what is inside it are always in sight. */
  let from = base; const at = runAt().c, chain = []; for (let c = at; c; c = c.up) chain.unshift(c); const i0 = chain.indexOf(base) + 1, skip = Math.max(0, chain.length - i0 - (rowsNow() - 1)); if (skip) from = chain[i0 + skip - 1];
  (function walk(list, row) { if (row >= rowsNow()) return; let i = 0, lo = 0, hi = list.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].m1 + 1 < rview.a) lo = mid + 1; else hi = mid; } i = lo; let lump = null;
    for (; i < list.length && list[i].m0 < rview.b; i++) { const c = list[i]; if (keep && !keep(c)) continue; const x0 = X(c.m0), x1 = X(c.m1 + 1); if (x1 - x0 < 3) { if (lump && x0 - lump.x1 < 2) { lump.x1 = x1; lump.count++; } else out.push(lump = {x0, x1, row, count: 1, first: c}); continue; } lump = null; out.push({c, x0, x1, row}); walk(c.kids, row + 1); } })(from.kids, 0);
  return {out, px, base: from, w};
}
function runDraw() {
  const cvs = $('rtl'); if (!cvs || !R || !act || !act.real) return; if (R.pair) return pairDraw(); const t = cvs.getContext('2d'), d = cvs.width / (cvs.clientWidth || 1), {out, px, base, w} = runBlocks(), h = cvs.clientHeight, at = runAt().c, onPath = new Set(), H1 = rowH(); for (let c = at; c; c = c.up) onPath.add(c);
  t.setTransform(d, 0, 0, d, 0, 0); t.clearRect(0, 0, w, h); t.textBaseline = 'middle'; t.font = (rtall ? 12 : 11) + 'px ' + MONO; const y0 = 3;
  for (const b of out) {
    const y = y0 + b.row * (H1 + ROWGAP), x = Math.max(b.x0, -2), x1 = Math.min(b.x1, w + 2), bw = Math.max(1, x1 - x - 1.5);
    if (!b.c) { t.fillStyle = P.line; t.fillRect(x, y + 6, bw, H1 - 12); continue; }
    const c = b.c, on = onPath.has(c), past = c.m1 < act.m, hov = rhover === c;
    t.fillStyle = c === at ? P.hue : on ? P.played : hov ? P.line : P.card; t.fillRect(x, y, bw, H1);
    t.strokeStyle = c.how === 'x' ? P.red : on || hov ? P.hue : past ? P.faint : P.line; t.lineWidth = 1; t.strokeRect(x + .5, y + .5, bw - 1, H1 - 1);
    if (c.mock) { ownHatch(t, x, y, bw, H1, c === at ? P.on : P.ink); t.strokeStyle = c.how === 'x' ? P.red : P.ink; t.setLineDash([4, 3]); t.strokeRect(x + .5, y + .5, bw - 1, H1 - 1); t.setLineDash([]); } if (c.said && c.said.ok !== undefined) { t.fillStyle = c.said.ok ? P.back : P.red; t.fillRect(x, y + H1 - 2.5, bw, 2.5); }
    if (bw > 26) { t.save(); t.beginPath(); t.rect(x, y, bw - 4, H1); t.clip(); t.fillStyle = c === at ? P.on : on || hov ? P.ink : past ? P.dim : P.soft; t.fillText((c.mock ? bw > 130 ? 'mocked: ' : '' : c.stepNo !== undefined ? (c.stepNo + 1) + '. ' : '') + rname(c), Math.max(x, 0) + 7, y + H1 / 2 + .5); t.restore(); }
  }
  /* Zoomed far in, every line that ran has its own mark. */
  if (px >= 5 && rtall) { const y = y0 + rowsNow() * (H1 + ROWGAP) + 2; t.font = '10px ' + MONO; t.textAlign = 'center'; for (let m = Math.max(0, Math.floor(rview.a)); m < Math.min(R.moments.length, rview.b); m++) { const q = R.moments[m], x = (m - rview.a) * px; t.fillStyle = m === act.m ? P.hue : onPath.has(q.c) && q.c === at ? P.soft : P.faint; t.fillRect(x + 1, y, Math.max(1, px - 2), 3); if (px >= 26) t.fillText(String(lineName(q.c.path, q.line)).replace(/ .*/, ''), x + px / 2, y + 10); } t.textAlign = 'left'; }
  const x = (runNow() + .5 - rview.a) * px; t.fillStyle = P.ink; t.fillRect(x - 1, 0, 2, h); t.beginPath(); t.moveTo(x - 6, 0); t.lineTo(x + 6, 0); t.lineTo(x, 7); t.fill();
}
function runTimeline() {
  const cvs = $('rtl'), tip = $('rtip'); let drag = null, H1 = 0;
  const hit = e => { H1 = rowH(); const r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (R.pair) { const {out, px} = pairBlocks(); return {x, px, m: clamp(Math.floor(rview.a + x / px), 0, R.moments.length - 1), spot: pairHit(x, y, px), b: out.find(b => x >= b.x0 && x < b.x1 && y >= b.y && y <= b.y + b.h)}; } const {out, px} = runBlocks(), row = Math.floor((y - 3) / (H1 + ROWGAP)); return {x, px, m: clamp(Math.floor(rview.a + x / px), 0, R.moments.length - 1), b: out.find(b => b.row === row && x >= b.x0 && x < b.x1 && y - 3 - row * (H1 + ROWGAP) <= H1)}; };
  cvs.addEventListener('wheel', e => { if (!R) return; e.preventDefault(); const {x, px} = hit(e), span = rview.b - rview.a;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey) return runView(rview.a + e.deltaX / px, rview.b + e.deltaX / px, true);
    const f = Math.exp(clamp(e.deltaY, -60, 60) * (e.ctrlKey ? .02 : .006)), at = rview.a + x / px, ns = clamp(span * f, Math.min(R.moments.length, 6), R.moments.length); runView(at - (at - rview.a) * ns / span, at - (at - rview.a) * ns / span + ns, true); }, {passive: false});
  cvs.addEventListener('pointerdown', e => { if (!R) return; cvs.setPointerCapture(e.pointerId); drag = {x: e.clientX, a: rview.a, b: rview.b, moved: false}; });
  cvs.addEventListener('pointermove', e => { if (!R || !act || !act.real) return; if (drag) { const dx = e.clientX - drag.x; if (Math.abs(dx) > 4) drag.moved = true; if (drag.moved) { const px = cvs.clientWidth / (drag.b - drag.a); runView(drag.a - dx / px, drag.b - dx / px, true); } return; }
    const at = hit(e), {b} = at, c = b && b.c; if (rhover !== c) { rhover = c || null; runDraw(); }
    if (!b && !at.spot) return tip.hidden = true; tip.hidden = false; tip.textContent = '';
    if (R.pair && (at.spot || c)) pairTip(tip, at); else if (c) tip.append(rname(c) + (c.mod ? '' : '(' + c.read.sends.join(', ') + ')'), el('small', {textContent: (c.mock ? 'Mocked, its code was skipped. ' : '') + (c.how === 'x' ? c.read.back.replace(/^./, x => x.toUpperCase()) : c.read.back ? 'Gave back ' + c.read.back : c.mod ? 'Loading ' + c.path : 'Gave back nothing') + ' · ' + (c.mock ? 'click to go' : words(c.m1 - c.m0 + 1, 'line') + ' ran inside · click to go, double click to zoom in')}));
    else tip.append(words(b.count, 'short step'), el('small', {textContent: 'Zoom in here to tell them apart'}));
    const r = tip.getBoundingClientRect(); tip.style.left = clamp(e.clientX + 12, 8, innerWidth - r.width - 8) + 'px'; tip.style.top = (cvs.getBoundingClientRect().top - r.height - 8) + 'px'; });
  cvs.addEventListener('pointerleave', () => { tip.hidden = true; if (rhover) { rhover = null; runDraw(); } });
  cvs.addEventListener('pointerup', e => { const d = drag; drag = null; if (!d || d.moved || !R) return; runPause(); const {b, m, px, spot} = hit(e); if (spot) return pairGo(spot.s, spot.m); if (b && b.c && px < 5) runTo(b.c.m0); else if (b && !b.c) runView(rview.a + b.x0 / px - 2, rview.a + b.x1 / px + 2); else runTo(m); });
  cvs.addEventListener('dblclick', e => { const {b} = hit(e); if (b && b.c) runZoomTo(b.c); });
}

/* ---- One function, run with your own values ---- */
const isJs = n => /^(javascript|typescript|tsx|jsx)$/.test(n.language || '');
const runnable = n => !!n && group(n) === 'function' && !!n.range && (n.language === 'python' ? /^(async\s+)?def\s/.test(n.signature || '') : isJava(n) ? n.kind === 'method' && !!n.parent && n.parent.kind === 'class' && !/\b(private|abstract)\b/.test(n.signature || '') && !/\b(interface|abstract)\b/.test(n.parent.signature || '') : isRust(n) ? rustBody(n) && (n.parent.kind !== 'module' || /^pub\b/.test(n.signature)) : isJs(n) && n.parent && (n.parent.kind === 'file' || n.kind === 'method' && n.parent.kind === 'class' && n.parent.parent && n.parent.parent.kind === 'file') && !/^(get|set)\s/.test(n.signature || ''));
/* The inputs of a function as its signature lists them: name, type and default. */
function pyParams(n) {
  const s = n.signature || '', i = s.indexOf('('); if (i < 0) return []; let depth = 0, cur = '', out = [], j = i + 1, quote = '';
  for (; j < s.length; j++) { const ch = s[j]; if (quote) { cur += ch; if (ch === quote && s[j - 1] !== '\\') quote = ''; continue; } if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; } if ('([{'.includes(ch)) depth++; if (')]}'.includes(ch)) { if (!depth) break; depth--; } if (ch === ',' && !depth) { out.push(cur); cur = ''; } else cur += ch; }
  out.push(cur); let keyOnly = false;
  return out.map(p => p.trim()).filter(Boolean).map(p => { if (p === '*' || p === '/') return null; const m = /^(\*{0,2})([A-Za-z_]\w*)\s*(?::\s*([^=]+?))?\s*(?:=\s*(.+))?$/.exec(p); return m ? {name: m[2], star: m[1], type: (m[3] || '').trim(), def: m[4] === undefined ? null : m[4].trim()} : null; }).filter(Boolean);
}
const pyBase = t => (t || '').replace(/^Optional\[(.*)\]$/, '$1').replace(/\s*\|\s*None$/, '').replace(/^['"]|['"]$/g, '').trim();
const pyClass = name => nodes.find(n => n.language === 'python' && n.kind === 'class' && n.name === name);
/* Something to start from for a type: an empty text, a zero, or a class of the project with each of its fields. */
/* A type that only promises its methods has no objects of its own: a stand-in takes the place, and its methods can be mocked. */
function standInFor(t, mine, write) { const up = /^[A-Za-z_$][\w$.]*$/.test(t) && nodes.find(n => mine(n) && n.name === t.split('.').pop() && /class|interface/.test(n.kind)); return ownPromise(up) ? write(t) : ''; }
function pyTemplate(type, depth = 0) {
  const t = pyBase(type), low = t.toLowerCase(); if (low === 'str') return "''"; if (low === 'int') return '0'; if (low === 'float') return '0.0'; if (low === 'bool') return 'False'; if (/^(list|sequence|iterable)\b/.test(low)) return '[]'; if (/^(dict|mapping)\b/.test(low)) return '{}'; if (/^(set)\b/.test(low)) return 'set()'; if (/^tuple\b/.test(low)) return '()'; const stand = standInFor(t, n => n.language === 'python', t => 'mock(' + t + ')'); if (stand) return stand;
  const c = /^[A-Za-z_]\w*$/.test(t) && pyClass(t); if (!c) return ''; if (depth > 2) return t + '()';
  const simple = d => /^(True|False|None|-?[\d.]+|'[^']*'|"[^"]*"|\[\]|\{\}|\(\))$/.test(d), made = d => /default_factory\s*=\s*list/.test(d) ? '[]' : /default_factory\s*=\s*dict/.test(d) ? '{}' : /default_factory\s*=\s*set/.test(d) ? 'set()' : null;
  const init = c.kids.find(k => k.name === '__init__'), ps = init ? pyParams(init).filter(p => p.name !== 'self' && !p.star) : c.kids.filter(k => k.kind === 'variable' && !k.definedIn && /^\w+\s*:/.test(k.signature || '') && !/ClassVar/.test(k.signature)).map(k => { const m = /^(\w+)\s*:\s*([^=]+?)\s*(?:=\s*(.+))?$/.exec(k.signature); return m && {name: m[1], type: m[2], def: m[3] === undefined ? null : m[3]}; }).filter(Boolean);
  /* Every field you could want to change is written out, with the value it has when you say nothing. */
  return t + '(' + ps.map(p => { const v = p.def === null ? pyTemplate(p.type, depth + 1) || 'None' : simple(p.def) ? p.def : made(p.def); return v === null ? null : p.name + '=' + v; }).filter(Boolean).join(', ') + ')';
}
/* A recorded value written back as Python, when all of it was recorded. */
function toPy(v) {
  v = rval(v); if (v === null) return 'None'; if (v === true) return 'True'; if (v === false) return 'False'; if (typeof v === 'number') return String(v);
  const str = s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'"; if (typeof v === 'string') return str(v); if (typeof v !== 'object') return null;
  const T = v['~'], all = list => { const out = list.map(toPy); return out.includes(null) ? null : out; };
  if (T === 'str') return v.n > v['='].length ? null : str(v['=']); if (T === 'class') return v['=']; if (T === 'float') return "float('" + v['='] + "')";
  if (v.i) { if (v.n > v.i.length) return null; const p = all(v.i); if (!p) return null; const inner = p.join(', '); return T === 'list' ? '[' + inner + ']' : T === 'tuple' ? '(' + inner + (p.length === 1 ? ',' : '') + ')' : T === 'set' ? (p.length ? '{' + inner + '}' : 'set()') : T === 'frozenset' ? 'frozenset([' + inner + '])' : T + '([' + inner + '])'; }
  if (v.k) { if (v.n > v.k.length) return null; const ks = all(v.k.map(p => p[0])), vs = all(v.k.map(p => p[1])); if (!ks || !vs) return null; const inner = '{' + ks.map((a, i) => a + ': ' + vs[i]).join(', ') + '}'; return T === 'dict' ? inner : T + '(' + inner + ')'; }
  if (v.f) { if ((v.n || 0) > v.f.length || !pyClass(T)) return null; const vs = all(v.f.map(p => p[1])); return vs ? T + '(' + v.f.map((p, i) => p[0] + '=' + vs[i]).join(', ') + ')' : null; }
  if ('=' in v && typeof v['='] === 'string' && pyClass(T) && /^\w+$/.test(v['='])) return T + '.' + v['='];
  return null;
}
/* The same for JavaScript and TypeScript. */
function jsParams(n) {
  let s = n.signature || '', i = s.indexOf('('); if (i < 0) { const m = /=\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*$/.exec(s); return m ? [{name: m[1], star: '', type: '', def: null}] : []; }
  /* a type list before the inputs, as in of<U>(v: U) */
  let depth = 0, cur = '', out = [], j = i + 1, quote = '';
  for (; j < s.length; j++) { const ch = s[j]; if (quote) { cur += ch; if (ch === quote && s[j - 1] !== '\\') quote = ''; continue; } if (ch === '"' || ch === "'" || ch === '`') { quote = ch; cur += ch; continue; } if ('([{<'.includes(ch) && !(ch === '<' && /[=\s]$/.test(cur))) depth++; if (')]}>'.includes(ch) && !(ch === '>' && s[j - 1] === '=')) { if (!depth) break; depth--; } if (ch === ',' && !depth) { out.push(cur); cur = ''; } else cur += ch; }
  out.push(cur);
  return out.map(p => p.trim()).filter(Boolean).map((p, k) => { p = p.replace(/^((public|private|protected|readonly|override)\s+)+/, ''); const m = /^(\.\.\.)?([A-Za-z_$][\w$]*)(\?)?\s*(?::\s*([^=]+?))?\s*(?:=\s*(.+))?$/.exec(p); if (m) { const def = m[5] !== undefined ? m[5].trim() : m[3] ? 'undefined' : null; let type = (m[4] || '').trim(), guess = false; /* Without a type, the default or the name says what is meant. */ if (!type && def !== null) type = /^(['"`])[^]*\1$/.test(def) ? 'string' : /^-?[\d.]+$/.test(def) ? 'number' : /^(true|false)$/.test(def) ? 'boolean' : ''; if (!type && def === null && !m[1]) { const c = nodes.find(x => isJs(x) && x.kind === 'class' && x.name.toLowerCase() === m[2].toLowerCase()); if (c) { type = c.name; guess = true; } } return {name: m[2], star: m[1] || '', type, def, guess}; } const d = /^([\[{][^]*[\]}])\s*(?::\s*([^=]+?))?\s*(?:=\s*(.+))?$/.exec(p); return d ? {name: 'input ' + (k + 1), star: '', type: (d[2] || '').trim(), def: d[3] !== undefined ? d[3].trim() : null, shape: d[1]} : null; }).filter(Boolean);
}
const jsBase = t => (t || '').replace(/\s*\|\s*(undefined|null)\b/g, '').replace(/^Readonly<(.*)>$/, '$1').trim();
const jsClass = name => nodes.find(n => isJs(n) && n.kind === 'class' && n.name === name);
function jsTemplate(type, depth = 0) {
  const t = jsBase(type), low = t.toLowerCase(); if (low === 'string') return "''"; if (low === 'number') return '0'; if (low === 'boolean') return 'false'; if (/\[\]$|^(readonly\s+)?array\b|^iterable\b/.test(low)) return '[]'; if (/^(record|object)\b|^\{/.test(low)) return '{}'; if (/^map\b/.test(low)) return 'new Map()'; if (/^set\b/.test(low)) return 'new Set()'; const stand = standInFor(t, isJs, t => "mock('" + t + "')"); if (stand) return stand;
  const c = /^[A-Za-z_$][\w$]*$/.test(t) && jsClass(t); if (!c) return ''; if (depth > 2) return 'new ' + t + '()';
  const init = c.kids.find(k => k.name === 'constructor'), ps = init ? jsParams(init) : [];
  /* A new one, with what its setup asks for; inputs that have a default are left to it. */
  let list = ps.map(p => p.def === null ? jsTemplate(p.type, depth + 1) || (p.type ? 'undefined' : "''") : null); while (list.length && list[list.length - 1] === null) list.pop();
  return 'new ' + t + '(' + list.map((v, i) => v === null ? ps[i].def : v).join(', ') + ')';
}
/* A recorded value written back as JavaScript, when all of it was recorded. */
function toJs(v) {
  v = rval(v); if (v === null) return 'null'; if (typeof v === 'boolean' || typeof v === 'number') return String(v); if (typeof v === 'string') return JSON.stringify(v); if (typeof v !== 'object') return null;
  const T = v['~'], all = list => { const out = list.map(toJs); return out.includes(null) ? null : out; }; if (T === 'undefined') return 'undefined'; if (v.more) return null;
  if (v.i && (T === 'Array' || T === 'Set')) { if (v.n > v.i.length) return null; const p = all(v.i); return p ? (T === 'Set' ? 'new Set([' + p.join(', ') + '])' : '[' + p.join(', ') + ']') : null; }
  if (v.k && (T === 'Object' || T === 'Map')) { if (v.n > v.k.length) return null; const vs = all(v.k.map(p => p[1])); if (!vs) return null; if (T === 'Map') { const ks = all(v.k.map(p => p[0])); return ks ? 'new Map([' + ks.map((a, i) => '[' + a + ', ' + vs[i] + ']').join(', ') + '])' : null; } return '{' + v.k.map((p, i) => (/^[A-Za-z_$][\w$]*$/.test(p[0]) ? p[0] : JSON.stringify(p[0])) + ': ' + vs[i]).join(', ') + '}'; }
  /* An object of a class of the project: made again with its fields set, without running its setup. */
  if (v.f && jsClass(T)) { const vs = all(v.f.map(p => p[1]));
    /* When the class is set up from inputs with the names of its fields, the usual way to write it is shorter. */
    const init = vs && jsClass(T).kids.find(k => k.kind === 'method' && k.name === 'constructor'), ps = init ? jsParams(init) : null, at = ps && ps.map(p => p.star ? -1 : v.f.findIndex(f => f[0] === p.name));
    if (ps && ps.length === v.f.length && !at.includes(-1)) return 'new ' + T + '(' + at.map(i => vs[i]).join(', ') + ')';
    return vs ? 'Object.assign(Object.create(' + T + '.prototype), {' + v.f.map((p, i) => (/^[A-Za-z_$][\w$]*$/.test(p[0]) ? p[0] : JSON.stringify(p[0])) + ': ' + vs[i]).join(', ') + '})' : null; }
  return null;
}
/* The same for Java. */
const isJava = n => n.language === 'java';
function javaParams(n) {
  const s = n.signature || '', i = s.indexOf('('); if (i < 0) return []; let depth = 0, cur = '', out = [];
  for (let j = i + 1; j < s.length; j++) { const ch = s[j]; if ('(<[{'.includes(ch)) depth++; if (')>]}'.includes(ch)) { if (!depth) break; depth--; } if (ch === ',' && !depth) { out.push(cur); cur = ''; } else cur += ch; }
  out.push(cur);
  return out.map(p => p.replace(/@\w+(\([^)]*\))?\s*/g, '').replace(/\bfinal\s+/g, '').trim()).filter(Boolean).map((p, k) => { const m = /^(.+?)\s*(\.\.\.)?\s*([A-Za-z_$][\w$]*)((?:\[\])*)$/.exec(p); return m ? {name: m[3], star: '', type: m[1].trim() + (m[2] ? '[]' : '') + m[4], def: null} : {name: 'input ' + (k + 1), star: '', type: '', def: null}; });
}
const javaBase = t => (t || '').replace(/\bjava\.(lang|util)\./g, '').trim();
const javaClass = name => nodes.find(n => isJava(n) && n.kind === 'class' && n.name === String(name).split('.').pop());
/* What a class is made from: the parts of a record, or the inputs of its first constructor. */
function javaMakes(c) { if (/\brecord\s/.test(c.signature || '')) return javaParams(c); const init = c.kids.find(k => k.kind === 'method' && k.name === c.name); return init ? javaParams(init) : []; }
function javaTemplate(type, depth = 0) {
  const t = javaBase(type), low = t.toLowerCase(); if (low === 'string' || low === 'charsequence') return '""'; if (low === 'boolean') return 'false'; if (/^(int|long|short|byte|integer)$/.test(low)) return '0'; if (/^(double|float)$/.test(low)) return '0.0'; if (/^char(acter)?$/.test(low)) return "'a'";
  if (/\[\]$/.test(t)) return 'new ' + t.replace(/<.*>/, '') + '{}'; if (/^(list|collection|iterable|arraylist)\b/.test(low)) return 'new java.util.ArrayList<>()'; if (/^(set|hashset)\b/.test(low)) return 'new java.util.HashSet<>()'; if (/^(map|hashmap|linkedhashmap)\b/.test(low)) return 'new java.util.HashMap<>()'; if (/^optional\b/.test(low)) return 'java.util.Optional.empty()'; if (/^(Connection|Statement|PreparedStatement|ResultSet)$/.test(t)) return 'mock(java.sql.' + t + '.class)'; if (t === 'DataSource') return 'mock(javax.sql.DataSource.class)';
  const stand = standInFor(t, isJava, t => 'mock(' + t + '.class)'); if (stand) return stand;
  const c = /^[A-Za-z_$][\w$.]*$/.test(t) && javaClass(t); if (!c) return ''; if (depth > 2) return 'null'; if (/\b(enum|interface)\s/.test(c.signature || '')) return '';
  return 'new ' + t + '(' + javaMakes(c).map(p => javaTemplate(p.type, depth + 1) || 'null').join(', ') + ')';
}
/* A recorded value, written as the Java that makes it again. */
function toJava(v) {
  v = rval(v); if (v === null) return 'null'; if (typeof v === 'boolean' || typeof v === 'number') return String(v); if (typeof v === 'string') return JSON.stringify(v); if (typeof v !== 'object') return null;
  const T = v['~'], all = list => { const out = list.map(toJava); return out.includes(null) ? null : out; }; if (v.more) return null; if (v.e) return T + '.' + v['='];
  if (v.i) { if (v.n > v.i.length) return null; const p = all(v.i); if (!p) return null; if (/\[\]$/.test(T)) return 'new ' + T + '{' + p.join(', ') + '}'; if (T === 'Optional') return p.length ? 'java.util.Optional.of(' + p[0] + ')' : 'java.util.Optional.empty()'; return /Set/.test(T) ? 'new java.util.LinkedHashSet<>(java.util.Arrays.asList(' + p.join(', ') + '))' : 'new java.util.ArrayList<>(java.util.Arrays.asList(' + p.join(', ') + '))'; }
  if (v.k) { if (v.n > v.k.length) return null; const ks = all(v.k.map(p => p[0])), vs = all(v.k.map(p => p[1])); return ks && vs ? 'map(' + ks.map((k, i) => k + ', ' + vs[i]).join(', ') + ')' : null; }
  if (v.f && javaClass(T)) { const vs = all(v.f.map(p => p[1])); if (!vs) return null;
    const ps = javaMakes(javaClass(T)), at = ps.map(p => v.f.findIndex(f => f[0] === p.name)); if (ps.length === v.f.length && !at.includes(-1)) return 'new ' + T + '(' + at.map(i => vs[i]).join(', ') + ')';
    /* Otherwise the object is made with its fields set, without running its setup. */
    return 'make(' + T + '.class' + v.f.map((p, i) => ', ' + JSON.stringify(p[0]) + ', ' + vs[i]).join('') + ')'; }
  return null;
}
/* The same for Rust. */
const isRust = n => n.language === 'rust';
/* A function with a body, in a file or in an impl, that is not hidden inside another function. */
const rustBody = n => /\bfn\s/.test(n.signature || '') && !/;\s*$/.test(n.signature) && !!n.parent && /^(file|class|module)$/.test(n.parent.kind);
/* Is it marked as a test? That stands on the lines above it. */
function rustTest(n) {
  if (!n || !isRust(n) || !n.range || group(n) !== 'function') return false; if (n.isTest !== undefined) return n.isTest; const ls = (M.sources[n.path] || '').split('\n'), re = /^\s*#\[\s*(\w+::)*(test|rstest|test_case)\b/;
  let hit = false; for (let i = n.range.startLine - 1; i < n.range.endLine && !hit && !/\bfn\s/.test(ls[i]); i++) hit = re.test(ls[i]); for (let i = n.range.startLine - 2; i >= 0 && !hit && /^\s*(#\[|\/\/|\)\]|$)/.test(ls[i]) && ls[i].trim(); i--) hit = re.test(ls[i]); return n.isTest = hit;
}
/* Cuts "a, b<c, d>" at its outer commas. */
function rustSplit(s) { let d = 0, cur = '', out = []; for (let j = 0; j < s.length; j++) { const c = s[j]; if ('(<[{'.includes(c)) d++; else if (')]}'.includes(c) || c === '>' && s[j - 1] !== '-') d--; if (c === ',' && !d) { out.push(cur); cur = ''; } else cur += c; } return [...out, cur].map(x => x.trim()).filter(Boolean); }
/* Where the inputs of a function start and end. */
function rustInputs(s) { let d = 0, i = s.search(/\bfn\s/); for (; i >= 0 && i < s.length; i++) { if (s[i] === '<') d++; else if (s[i] === '>' && s[i - 1] !== '-') d--; else if (s[i] === '(' && !d) break; } let j = i; for (; i >= 0 && j < s.length; j++) { if (s[j] === '(') d++; else if (s[j] === ')' && !--d) break; } return [i, j]; }
/* The class or type a method belongs to. In Rust it stands in an impl, which the map calls "impl Cart". */
const classOf = n => !n.parent || n.parent.kind === 'file' ? '' : isRust(n) ? n.id.split('#')[1].replace(/<[^]*?>(?=\.|$)/g, '').split('.').slice(0, -1).pop() || '' : n.parent.name;
const rustSelf = (t, n) => { const T = n.parent && n.parent.kind === 'class' ? classOf(n) : ''; return T ? t.replace(/\bSelf\b(?!::)/g, T) : t; }, rustMe = /^(&\s*('\w+\s+)?)?(mut\s+)?self\b/;
const rustOnSelf = n => { const s = n.signature || '', [i, j] = rustInputs(s); return i >= 0 && rustMe.test(s.slice(i + 1, j).trim()); };
function rustParams(n) {
  const s = n.signature || '', [i, j] = rustInputs(s); if (i < 0) return [];
  return rustSplit(s.slice(i + 1, j)).filter(p => !rustMe.test(p)).map((p, k) => { const c = p.indexOf(':'), name = p.slice(0, c).replace(/^mut\s+/, '').trim(); return {name: /^\w+$/.test(name) ? name : 'input ' + (k + 1), star: '', type: rustSelf(p.slice(c + 1).trim(), n), def: null}; });
}
function rustBack(n) { const s = n.signature || '', [, j] = rustInputs(s), m = /^\)\s*->\s*([^]+?)\s*(\bwhere\b[^]*)?\{?$/.exec(s.slice(j)); return m ? rustSelf(m[1], n) : ''; }
const rustBase = t => (t || '').replace(/^(&\s*('\w+\s+)?(mut\s+)?)+/, '').replace(/^(std|core|alloc)::(\w+::)*/, '').trim(), rustIn = t => { const m = /<([^]*)>$/.exec(t); return m ? rustSplit(m[1]).filter(x => !x.startsWith("'")) : []; };
const rustClass = name => { const bare = String(name).replace(/<[^]*$/, '').split('::').pop(); return nodes.find(n => isRust(n) && /^(class|enum)$/.test(n.kind) && n.name === bare && !/^(unsafe\s+)?impl\b/.test(n.signature || '')); };
const rustFields = c => { const s = c.signature || '', t = /\bstruct\s+\w+(?:<[^(]*>)?\s*\(([^]*)\)/.exec(s); return t ? rustSplit(t[1]).map(x => ({type: x.replace(/^pub(\([^)]*\))?\s+/, '')})) : c.kids.filter(k => k.kind === 'variable' && !k.definedIn && /^[^=]*:/.test(k.signature || '')).map(k => { const m = /^(?:pub(?:\([^)]*\))?\s+)?(\w+)\s*:\s*([^]+?),?$/.exec(k.signature); return m && {name: m[1], type: m[2]}; }).filter(Boolean); };
/* The usual way to make one: a function called new that gives it back. */
const rustNew = c => { const hit = c.kids.flatMap(k => k.kind === 'class' ? k.kids : []).find(k => k.name === 'new' && !rustOnSelf(k)); return hit && rustBase(rustBack(hit)).replace(/<[^]*$/, '') === c.name ? hit : null; };
const RINT = /^([iu](8|16|32|64|128|size))$/;
/* `deep` is 0 for an input itself: the runner puts the & in front there. */
function rustTemplate(type, deep = 0) {
  const t = rustBase(type), at = deep && /^&/.test(type.trim()) ? (/^&\s*('\w+\s+)?mut\b/.test(type.trim()) ? '&mut ' : '&') : '', of = rustIn(t), kid = x => rustTemplate(x, deep + 1), all = xs => { const out = xs.map(kid); return out.includes('') ? '' : out; }; if (deep > 4) return '';
  if (t === 'str') return '""'; if (t === 'String') return at + '"".to_string()'; if (t === 'bool') return at + 'false'; if (RINT.test(t)) return at + '0'; if (/^f(32|64)$/.test(t)) return at + '0.0'; if (t === 'char') return at + "'a'"; if (t === '()') return '()';
  if (/^Option</.test(t)) return at + 'None'; if (/^Vec</.test(t)) return at + 'vec![]'; if (/^\[[^;]*\]$/.test(t)) return at + '[]'; if (/^(HashMap|BTreeMap|HashSet|BTreeSet|VecDeque|BinaryHeap)</.test(t)) return at + 'std::collections::' + t.replace(/<[^]*$/, '') + '::new()';
  if (/^(Box|Rc|Arc|Mutex|RwLock|RefCell|Cell)</.test(t)) { const v = kid(of[0]), w = t.replace(/<[^]*$/, ''); return v && at + ({Rc: 'std::rc::', Arc: 'std::sync::', Mutex: 'std::sync::', RwLock: 'std::sync::', RefCell: 'std::cell::', Cell: 'std::cell::'}[w] || '') + w + '::new(' + v + ')'; }
  if (/^\([^]*,[^]*\)$/.test(t)) { const v = all(rustSplit(t.slice(1, -1))); return v && at + '(' + v.join(', ') + ')'; }
  const c = /^[\w:]+(<[^]*>)?$/.test(t) && rustClass(t); if (!c || c.kind === 'enum') return ''; const mk = rustNew(c); if (mk) { const v = all(rustParams(mk).map(p => p.type)); return v && at + c.name + '::new(' + v.join(', ') + ')'; }
  const fs = rustFields(c), v = all(fs.map(f => f.type)); return v && at + c.name + (!fs.length ? '' : fs[0].name ? ' { ' + fs.map((f, i) => f.name + ': ' + v[i]).join(', ') + ' }' : '(' + v.join(', ') + ')');
}
/* A recorded value, written as the Rust that makes it again. The type says what a text or a number has to be. */
function toRust(v, type = '', deep = 0) {
  v = rval(v); const t = rustBase(type), T0 = (type || '').trim(), at = deep && /^&/.test(T0) ? '&' : '', of = rustIn(t); if (v === null) return '()'; if (typeof v === 'boolean') return at + v; const str = s => JSON.stringify(s).replace(/\\u([0-9a-f]{4})/g, '\\u{$1}').replace(/\\([bf])/g, (m, c) => c === 'b' ? '\\u{8}' : '\\u{c}');
  if (typeof v === 'number') return at + (Number.isInteger(v) && /^f(32|64)$/.test(t) ? v.toFixed(1) : String(v)); if (typeof v === 'string') return t === 'str' ? str(v) : t === 'String' ? at + str(v) + '.to_string()' : deep ? str(v) + '.into()' : str(v); if (typeof v !== 'object' || v.more) return null;
  const box = /^(Box|Rc|Arc)</.exec(t); if (box) { const x = toRust(v, of[0], deep + 1); return x === null ? null : at + ({Rc: 'std::rc::', Arc: 'std::sync::'}[box[1]] || '') + box[1] + '::new(' + x + ')'; }
  const T = v['~'], all = (list, ty) => { const out = list.map((x, i) => toRust(x, typeof ty === 'function' ? ty(i) : ty, deep + 1)); return out.includes(null) ? null : out; };
  if (T === 'None') return at + 'None'; if (T === 'char') return at + (v['='] === "'" || v['='] === '\\' ? "'\\" + v['='] + "'" : "'" + str(v['=']).slice(1, -1).replace(/\\"/g, '"') + "'"); if (T === 'number') return at + v['=']; if (T === 'float') return at + ({inf: 'f64::INFINITY', '-inf': 'f64::NEG_INFINITY', NaN: 'f64::NAN', nan: 'f64::NAN'}[v['=']] || v['=']); if (v.e) return rustClass(T) ? at + T + '::' + v['='] : null;
  if (v.i) { if (v.n > v.i.length) return null;
    if (v.u) { if (/^(Mutex|RwLock|RefCell|Cell)$/.test(T)) { const p = all(v.i, of[0]); return p && at + (/^M|^Rw/.test(T) ? 'std::sync::' : 'std::cell::') + T + '::new(' + p.join('') + ')'; } if (!/^(Some|Ok|Err)$/.test(T) && !rustClass(T.split('::')[0])) return null; const c = !/::/.test(T) && rustClass(T), fs = c ? rustFields(c) : []; const p = all(v.i, i => T === 'Err' ? of[1] || '' : /^(Some|Ok)$/.test(T) ? of[0] || '' : (fs[i] || {}).type || ''); return p && at + T + '(' + p.join(', ') + ')'; }
    if (T === 'tuple') { const ts = rustSplit(t.slice(1, -1)), p = all(v.i, i => ts[i] || ''); return p && at + '(' + p.join(', ') + (p.length === 1 ? ',' : '') + ')'; } const el1 = /^\[/.test(t) ? t.replace(/^\[|(;[^;]*)?\]$/g, '').trim() : of[0] || '', p = all(v.i, el1); if (!p) return null;
    return T === 'Vec' ? at + 'vec![' + p.join(', ') + ']' : T === 'slice' || T === 'array' ? at + '[' + p.join(', ') + ']' : /^(HashSet|BTreeSet|VecDeque|BinaryHeap)$/.test(T) ? at + 'std::collections::' + T + '::from([' + p.join(', ') + '])' : null; }
  if (v.k) { if (v.n > v.k.length || !/^(HashMap|BTreeMap)$/.test(T)) return null; const ks = all(v.k.map(p => p[0]), of[0] || ''), vs = all(v.k.map(p => p[1]), of[1] || ''); return ks && vs && at + 'std::collections::' + T + '::from([' + ks.map((k, i) => '(' + k + ', ' + vs[i] + ')').join(', ') + '])'; }
  if (v.f) { const c = rustClass(T.split('::')[0]); if (!c || (v.n || 0) > v.f.length) return null; const fs = /::/.test(T) ? [] : rustFields(c), vs = all(v.f.map(p => p[1]), i => (fs.find(f => f.name === v.f[i][0]) || {}).type || ''); if (!vs) return null; if (!vs.length) return at + T;
    /* When new takes just these fields, that is the shorter way to write it, and it works for hidden fields too. */
    const mk = /::/.test(T) ? null : rustNew(c), ps = mk ? rustParams(mk) : [], own = mk && ps.length === v.f.length && ps.map(p => v.f.findIndex(f => f[0] === p.name)); if (own && !own.includes(-1)) { const as = all(own.map(i => v.f[i][1]), i => ps[i].type); if (as) return at + T + '::new(' + as.join(', ') + ')'; }
    return at + T + ' { ' + v.f.map((p, i) => p[0] + ': ' + vs[i]).join(', ') + ' }'; }
  const unit = Object.keys(v).length === 1 && rustClass(T); if (unit && unit.kind === 'class' && !rustFields(unit).length) return at + T;
  return null;
}
/* Classes and functions of the project that values name are found by their name, when only one has it. */
const namedKind = x => /class|function|interface/.test(x.kind) || isRust(x) && /^(enum|variable)$/.test(x.kind);
const SPEAK = {
  python: {id: 'python', word: 'Python', params: n => pyParams(n), base: t => pyBase(t).toLowerCase(), named: t => pyBase(t), cls: pyClass, template: pyTemplate, back: toPy, yes: 'True', no: 'False', text: 'str', bool: 'bool', whole: b => b === 'int', num: b => /^(int|float)$/.test(b), any: 'a Python value, such as 5, "text", [1, 2] or None', mine: n => n.language === 'python', me: 'self'},
  javascript: {id: 'javascript', word: 'JavaScript', params: n => jsParams(n), base: t => jsBase(t).toLowerCase(), named: t => jsBase(t), cls: jsClass, template: jsTemplate, back: toJs, yes: 'true', no: 'false', text: 'string', bool: 'boolean', whole: () => false, num: b => b === 'number', any: 'a JavaScript value, such as 5, "text", [1, 2] or null', mine: isJs, me: 'this'},
  java: {id: 'java', word: 'Java', params: n => javaParams(n), base: t => javaBase(t).toLowerCase(), named: t => javaBase(t), cls: javaClass, template: javaTemplate, back: toJava, yes: 'true', no: 'false', text: 'string', bool: 'boolean', whole: b => /^(int|long|short|byte|integer)$/.test(b), num: b => /^(int|long|short|byte|integer|double|float)$/.test(b), any: 'a Java value, such as 5, "text", java.util.List.of(1, 2) or null', mine: isJava, me: 'this'},
  rust: {id: 'rust', word: 'Rust', params: n => rustParams(n), base: t => { const b = rustBase(t); return b === 'String' ? 'str' : b.toLowerCase(); }, named: t => rustBase(t), cls: rustClass, template: t => rustTemplate(t), back: (v, t) => toRust(v, t), yes: 'true', no: 'false', text: 'str', bool: 'bool', whole: b => RINT.test(b), num: b => RINT.test(b) || /^f(32|64)$/.test(b), any: 'a Rust value, such as 5, "text", vec![1, 2] or Some(3)', mine: isRust, me: 'self'}};
/* The form: one line for each input. `from` is a recorded call whose real values fill it in. */
/* `against` is the run to compare with: when there is none, the run the values came from. */
function runForm(n, from, against) {
  runBuild(); if (!runLive()) return; const both = !!(against && against.both), {L, ps, make, method} = callShape(n), box = $('rform'); box.classList.remove('own'); own = null;
  $('dock').hidden = false; document.body.classList.add('running'); box.hidden = false; box.textContent = ''; runSay(''); $('rsug').hidden = true;
  const inFrom = f => from && from.run ? withRun(from.run, f) : f(), wants = !!against; if (!against && from && from.run && !from.run.read) against = {run: from.run, call: from};
  const fields = [], known = name => from && name in from.args ? inFrom(() => L.back(from.args[name], name === L.me ? classOf(n) : (ps.find(p => p.name === name) || {}).type)) : null;
  const add = (p, label, isSelf) => {
    const base = L.base(p.type), real = known(isSelf ? L.me : p.name), kind = !isSelf && base === L.text ? 'text' : !isSelf && base === L.bool ? 'bool' : 'expr', row = el('div', {className: 'rrow'}), id = 'rf' + fields.length, hint = el('div', {className: 'hint'});
    const lab = el('label', {htmlFor: id, textContent: label}); if (p.type) lab.append(el('small', {textContent: p.guess ? p.type + '?' : p.type, title: p.guess ? 'A guess from the name: the code does not say what this is' : ''}));
    let get, input, set, extra = null;
    if (kind === 'bool') { let v = real === L.yes ? true : real === L.no ? false : p.def === L.yes ? true : p.def === L.no ? false : null; const yes = el('button', {textContent: 'Yes', type: 'button'}), no = el('button', {textContent: 'No', type: 'button'}), draw = () => { yes.setAttribute('aria-pressed', v === true); no.setAttribute('aria-pressed', v === false); }; yes.onclick = () => { v = true; draw(); }; no.onclick = () => { v = false; draw(); }; draw(); input = el('div', {className: 'pick', id}, yes, no); get = () => v === null ? null : {kind: 'expr', value: v ? L.yes : L.no}; }
    else {
      const text = kind === 'text' ? (real !== null ? inFrom(() => { const v = rval(from.args[p.name]); return typeof v === 'string' ? v : ''; }) : '') : real !== null ? real : '';
      input = el(kind === 'expr' && (text.length > 70 || (!text && L.template(p.type).length > 70)) ? 'textarea' : 'input', {id, value: text, spellcheck: false, autocomplete: 'off'}); if (input.tagName === 'INPUT') input.type = 'text'; else input.rows = Math.min(6, Math.ceil(Math.max(text.length, 1) / 70) + 1); input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (input.tagName === 'INPUT' || e.metaKey || e.ctrlKey)) { e.preventDefault(); go(); } if (e.key === 'Escape') input.blur(); });
      set = v => { input.value = v; input.focus(); };
      get = () => { const v = input.value; if (kind === 'text') return v === '' && p.def !== null ? null : {kind: 'text', value: v}; return v.trim() ? {kind: 'expr', value: v.trim()} : null; };
      if (kind === 'text') { input.placeholder = p.def !== null ? 'left empty: ' + p.def : 'text, without quotes'; }
      else { const t = L.template(p.type), simple = L.num(base); input.placeholder = p.def !== null ? 'left empty: ' + p.def : simple ? (L.whole(base) ? 'a whole number' : 'a number') : p.shape ? 'a value shaped like ' + p.shape : t || L.any;
        if (!simple) hint.append(isSelf ? 'The object it is called on, written as ' + L.word + '.' : 'Written as ' + L.word + (L.id === 'javascript' && !p.type || L.id === 'java' || L.id === 'rust' ? ', so text goes in quotes' : '') + '. Any class of this project can be used by its name.');
        if (t && !text && !simple) { input.value = t; hint.append(' Filled in with an empty ' + L.named(p.type) + (p.guess ? ', guessed from the name' : '') + ': change what matters.'); }
        /* The classes of the project, one click away. */
        if (!simple) { const cs = nodes.filter(x => L.mine(x) && x.kind === 'class' && x.parent && x.parent.kind === 'file' && !/(^|\/)tests?\/|(^|\/)test_|\.(test|spec)\./.test(x.path)).sort((a, b) => b.usedBy.size - a.usedBy.size).slice(0, 6); if (cs.length) { const ins = el('div', {className: 'ins'}, 'Insert'); for (const c of cs) ins.append(el('button', {type: 'button', textContent: c.name, title: 'Put a new ' + c.name + ' where the cursor is', onmousedown: e => e.preventDefault(), onclick: () => { const t = L.template(c.name), a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a; input.setRangeText(t, a, b, 'end'); input.focus(); }})); extra = ins; } }
        if (from && real === null && (isSelf ? L.me : p.name) in from.args) hint.append(' The recorded value was too large to copy here: ' + inFrom(() => rtext(from.args[isSelf ? L.me : p.name], 90))); }
    }
    row.append(lab, el('div', {}, input, hint, ...(extra ? [extra] : []))); box.append(row); fields.push({p, get, row, hint, isSelf, input});
  };
  box.append(el('h3', {}, wants && !both ? 'Compare ' : 'Run ', el('code', {textContent: title(n)}), both ? ' before and after your edit' : wants ? ' with other values' : ' with your values'), el('p', {textContent: both ? 'Only this function runs, for real, with what you put here: once as it was, and once with your edit.' : wants ? 'These are the values it had. Change what you want to know about: it runs again for real, and you see where the two paths split.' : (from ? 'Filled in with the values of the step you were on. ' : '') + 'Only this function runs, for real, with what you put here. Then it replays on the map.'}));
  if (method) add({name: L.me, type: classOf(n), def: null}, 'on', true);
  for (const p of ps) add(p, p.star + p.name, false);
  if (!fields.length) box.append(el('p', {textContent: 'It takes no inputs.'}));
  const say = el('span', {}), run = el('button', {className: wants ? '' : 'go', textContent: 'Run it', title: 'Run it and show only this run', hidden: both, onclick: () => go(false)}), two = el('button', {className: wants ? 'go' : '', textContent: both ? 'Run both' : 'Run it and compare', title: both ? 'Run it with the code as it was, and with your edit' : 'Run it, and put it next to the run these values came from', hidden: !against, onclick: () => go(true)});
  box.append(el('div', {className: 'does'}, ...(wants ? [two, run] : [run, two]), el('button', {textContent: 'Open it in the builder', title: 'Fill in the values in a form, and add more steps, checks and mocks', hidden: wants, onclick: () => { const s = ownStep(n); for (const f of fields) { const v = f.get(); if (f.isSelf) s.self = v; else s.vals[f.p.name] = v; } ownOpen(ownNew({steps: [s]}), {open: 0}); }}), el('button', {textContent: both ? 'Back' : 'Cancel', onclick: () => { if (both) return bothPick(); box.hidden = true; if (!(act && act.real)) runStop(); else { runSize(); runTo(act.m, {fresh: true}); } }}), say));
  async function go(compare = wants) {
    if (rbusy) return; let ok = true; const args = [], ask = {file: n.path, qualname: n.id.split('#')[1], signature: n.signature, names: {}, language: L.id};
    for (const f of fields) { const v = f.get(), need = f.p.def === null && !f.p.star; f.row.classList.toggle('bad', !v && need); if (!v) { if (need) ok = false; if (L.id === 'javascript' && !f.isSelf) args.push({name: f.p.star + f.p.name, kind: 'none'}); continue; } if (f.isSelf) ask.self = v; else args.push({name: f.p.star + f.p.name, ...v}); }
    if (!ok) return say.textContent = 'The inputs marked in red need a value.';
    /* Classes and functions of the project that the values name are found for you. */
    const text = [ask.self, ...args].filter(v => v && v.kind === 'expr').map(v => v.value).join(' '); for (const m of text.matchAll(/[A-Za-z_]\w*/g)) { if (ask.names[m[0]]) continue; const hit = nodes.filter(x => L.mine(x) && x.name === m[0] && x.parent && x.parent.kind === 'file' && namedKind(x) && !/^impl\b/.test(x.signature || '')); if (hit.length === 1) ask.names[m[0]] = hit[0].path; }
    if (L.id === 'javascript') while (args.length && args[args.length - 1].kind === 'none') args.pop();
    ask.args = args; if (L.id === 'java') { ask.make = make; ask.nothing = /\bvoid\s+[\w$]+\s*\(/.test(n.signature || ''); }
    ask.label = title(n) + '(' + args.map(a => L.id !== 'python' ? (a.kind === 'none' ? 'undefined' : a.kind === 'text' ? JSON.stringify(a.value) : a.value) : a.name + '=' + (a.kind === 'text' ? JSON.stringify(a.value) : a.value)).join(', ') + ')'; if (ask.label.length > 300) ask.label = ask.label.slice(0, 300) + '…)';
    if (both) return bothRun({call: ask}, two, say);
    const used = compare ? two : run, word = used.textContent; run.disabled = two.disabled = true; used.textContent = 'Running…'; say.textContent = '';
    const r = await runAsk({call: ask}); run.disabled = two.disabled = false; used.textContent = word;
    if (!r.events || !r.events.length) { say.textContent = ''; say.append(el('b', {textContent: 'It did not run. ', style: 'color:var(--red);font-weight:500'}), (r.error || '') + (r.output ? ' ' + r.output.slice(-600) : '')); say.style.whiteSpace = 'pre-wrap'; return; }
    r.node = n.id; (M.runs = M.runs || []).push(r); if (compare && against) { readKeep(r); if (pairShow(against.run, against.call, r, r.first)) return; } runShow(r);
  }
  if (!(act && act.real)) { $('rbody').hidden = $('rnav').hidden = true; $('rcard').hidden = true; $('rout').hidden = $('rfail').hidden = $('rcmp').hidden = $('rpair').hidden = true; $('dock').classList.remove('two'); } runSize(); if (act && act.real) runTo(act.m, {fresh: true}); dirty();
  const firstEmpty = fields.find(f => f.input && 'value' in f.input && !f.input.value); if (firstEmpty) firstEmpty.input.focus(); else if (fields[0] && fields[0].input.focus) fields[0].input.focus();
}
/* "Run it" on a run that was one function opens its form again, with the same values. */
function runAgain() {
  { const r = act && act.real; if (r && r.flow && $('rcmd').value === r.command) return ownOpen(ownFrom(r)); }
  if (R && R.read && act && act.real === R && $('rcmd').value === R.command) return runLive() && runnable(R.start) ? runForm(R.start) : null;
  const r = (act && act.real) || R, v = $('rcmd').value; if (r && r.call && v === r.command) { const n = N.get(r.call.file + '#' + r.call.qualname), c = n && r.calls && r.calls.find(c => c.n === n && !c.mod); if (n) return runForm(n, c); }
  runCommand(v);
}

/* ---- The same timeline, card and buttons for steps read from the code: nothing runs, so there are no values,
   only what the code says: which calls, in which order, under which condition. ---- */
const BOTH = 'Play a scenario';                               /* the one name for both ways, on the button at the top */
function readSteps(start) {
  const top = unfoldTo(newStep(start, null, {sure: true}), 40), calls = [], moments = [], shownAt = new Map();
  (function walk(s, up) {
    const n = s.n, c = {id: calls.length, step: s, path: n.path, line0: n.range ? n.range.startLine : 1, name: n.name, mod: false, args: {}, again: false, n, lost: false, up, depth: up ? up.depth + 1 : 0, kids: [], own: [], m0: moments.length, m1: moments.length, sure: s.sure, how: null, call: s.call || null, made: s.made, ctx: s.ctx || []};
    c.read = s.call ? reading(s.call.e, s.call.site) || {sends: [], back: ''} : {sends: [], back: ''}; c.read.back = '';
    calls.push(c); if (up) up.kids.push(c); moments.push({c, line: c.line0, k: 'c', first: true}); c.own.push(moments.length - 1);
    if (s.open) { shownAt.set(n, c); for (const k of stepsIn(s)) { moments.push({c, line: k.call.site.line, k: 'l'}); c.own.push(moments.length - 1); walk(k, c); } }
    else { stepsIn(s); c.shut = s.again ? 'again' : s.kids.length ? 'more' : ''; }
    c.m1 = moments.length - 1;
  })(top, null);
  for (const c of calls) if (c.shut) { const at = shownAt.get(c.n); if (at) c.seen = at; }
  const touched = new Set(); for (const c of calls) for (let n = c.n; n && !touched.has(n); n = n.parent) touched.add(n);
  return {read: true, command: title(start), start, calls, moments, tops: [calls[0]], touched, names: [], first: calls[0], failed: null, events: []};
}
function runRead(n) { runBuild(); runShow(readSteps(n)); }
