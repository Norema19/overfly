
/* ---- Several services on one map. Each is a part of its own; what goes from one to another goes over the network or through a
   queue, never by a plain call, so those wires have the colour of what they cross. So has what Spring runs before a request is handled. ---- */
const OVER = {asks: 'sOut', sends: 'sQueue', readies: 'sIn'}, CROSSES = new Set(Object.keys(OVER)), served = new Map();
const crossing = (e, site) => e.kind === 'readies' ? 'Spring runs it first' + (site.label ? ', ' + site.label : '') : (e.kind === 'sends' ? 'message on ' : '') + (site.label || (e.kind === 'sends' ? 'a queue' : 'a request'));
/* The folder that each service stands in. Folders that hold nothing but one other folder are joined later, so this is known first. */
function servedBy(data) { served.clear(); for (const s of data.services || []) { const n = nodes.find(n => n.kind === 'folder' && n.path === s.dir); if (n) served.set(n.id, s); } }
function nameServices() {
  for (const n of nodes) { const s = served.get(n.id); if (!s) continue; n.svc = s; n.name = s.name; n.says = [['Built with', s.tech], ['Its job', s.job], ['Port', s.port], ['Answers at', s.base], ['Passes on', s.routes ? words(s.routes, 'route') + ' to other services' : '']].filter(x => x[1]); }
}
/* A request that ends in this same open place is a wire there, so it needs no tile at the edge. */
const staysIn = (t, n) => (t.to || []).some(id => { const b = N.get(id); return b && inside(b, n); });
