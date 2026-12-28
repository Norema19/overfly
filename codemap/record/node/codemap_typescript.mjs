/* Lets Node load the TypeScript files of a project that has no tsx: they are translated in memory by what the project does have, esbuild,
   Vite or TypeScript itself. CODEMAP_TS says which one and where: [name, file]. Loaded with --import, this file registers itself as a hook. */
import {register} from 'module';
import {isMainThread} from 'worker_threads';
import {fileURLToPath, pathToFileURL} from 'url';
import fs from 'fs';
if (isMainThread) register(import.meta.url);

const TS = /\.[cm]?tsx?$/, ASSET = /\.(css|scss|sass|less|styl|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|mp3|mp4)$/, bare = url => url.replace(/[?#].*$/, '');
let tool = null;
const inline = (code, map) => map ? code + '\n//# sourceMappingURL=data:application/json;base64,' + Buffer.from(typeof map === 'string' ? map : JSON.stringify(map)).toString('base64') : code;
async function translate(text, file) {
  if (!tool) { const [name, at] = JSON.parse(process.env.CODEMAP_TS), m = await import(pathToFileURL(at).href); tool = {name, m: m.default && !m.transform && !m.transpileModule && !m.version ? m.default : m}; }
  const {name, m} = tool, options = {experimentalDecorators: true};
  if (name === 'esbuild') return (await (m.transform || m.default.transform)(text, {loader: /x$/.test(file) ? 'tsx' : 'ts', format: 'esm', target: 'node18', jsx: 'automatic', sourcemap: 'inline', sourcefile: file, tsconfigRaw: {compilerOptions: options}})).code;
  if (name === 'vite') { const r = m.transformWithOxc ? await m.transformWithOxc(text, file, {sourcemap: true}) : await m.transformWithEsbuild(text, file, {format: 'esm', target: 'node18', jsx: 'automatic', sourcemap: true}); return inline(r.code, r.map); }
  const ts = m.transpileModule ? m : m.default; return ts.transpileModule(text, {fileName: file, compilerOptions: {...options, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, inlineSourceMap: true, inlineSources: true}}).outputText;
}
/* TypeScript names other files without their ending, or with the ending they will have. */
export async function resolve(name, context, next) {
  try { return await next(name, context); } catch (e) {
    if (!/^(\.|\/|file:)/.test(name) || !context.parentURL || !/^(ERR_MODULE_NOT_FOUND|ERR_UNSUPPORTED_DIR_IMPORT)$/.test(e.code)) throw e;
    const url = new URL(name, context.parentURL), path = fileURLToPath(bare(url.href)), stem = path.replace(/\.([cm]?)jsx?$/, '');
    for (const p of [...(stem !== path ? ['.ts', '.tsx', '.mts', '.cts'].map(x => stem + x) : []), ...['.ts', '.tsx', '.mts', '.js', '.jsx', '.mjs', '/index.ts', '/index.tsx', '/index.js'].map(x => path + x)]) if (fs.existsSync(p)) return next(pathToFileURL(p).href, context);
    throw e;
  }
}
export async function load(url, context, next) {
  const at = bare(url); if (!at.startsWith('file:')) return next(url, context);
  if (ASSET.test(at)) return {format: 'module', shortCircuit: true, source: 'export default "";'};
  if (!TS.test(at) && !/\.jsx$/.test(at) || /\/node_modules\//.test(at)) return next(url, context);
  const got = await next(url, {...context, format: 'module'}), text = typeof got.source === 'string' ? got.source : Buffer.from(got.source).toString('utf8');
  return {format: 'module', shortCircuit: true, source: await translate(text, fileURLToPath(at))};
}
