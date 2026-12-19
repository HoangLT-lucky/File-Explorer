// Write only package coordinates and declared licenses, never paths or authors.
// Ask the registry only for public platform packages absent from this install.
import { readFileSync, writeFileSync } from 'node:fs';
import { run } from './tooling.mjs';
const json = (command, args) =>
  JSON.parse(run(command, args, { stdio: 'pipe', encoding: 'utf8', maxBuffer: 64 << 20 }).stdout);
const rust = json('cargo', [
  'metadata',
  '--format-version',
  '1',
  '--locked',
  '--all-features',
]).packages.filter((p) => p.source);
const js = new Map();
for (const entries of Object.values(json('pnpm', ['licenses', 'list', '--json']))) {
  for (const p of entries)
    for (const v of p.versions) {
      const id = p.name + '@' + v;
      if (!js.has(id)) js.set(id, new Set());
      js.get(id).add(p.license);
    }
}
const lock = readFileSync('pnpm-lock.yaml', 'utf8')
  .split('\npackages:\n')[1]
  .split('\nsnapshots:\n')[0];
const packages = [
  ...lock.matchAll(/^ {2}'?([^ '\n]+@[^ '\n]+)'?:\n {4}resolution: \{integrity: ([^}]+)\}/gm),
];
if (!packages.length || packages.length !== lock.match(/^ {2}\S/gm).length)
  throw Error('Review lockfile format');
for (const [, id, integrity] of packages) {
  if (js.has(id)) continue;
  const name = id.slice(0, id.lastIndexOf('@'));
  const version = id.slice(name.length + 1);
  if (
    !/^(@rolldown\/binding-|@tauri-apps\/cli-|lightningcss-|napi-windows-process-start-time$)/.test(
      name,
    )
  )
    throw Error('Review missing package ' + name);
  const res = await fetch(
    'https://registry.npmjs.org/' + encodeURIComponent(name) + '/' + encodeURIComponent(version),
    { signal: AbortSignal.timeout(15000) },
  );
  if (!res.ok) throw Error(id + ' lookup failed: ' + res.status);
  const p = await res.json();
  if (p.dist.integrity !== integrity || p.name !== name || p.version !== version)
    throw Error('Unexpected registry metadata ' + id);
  js.set(id, new Set([p.license]));
}
const rows = ['ecosystem\tpackage@version\tdeclared license'];
for (const p of rust) rows.push('cargo\t' + p.name + '@' + p.version + '\t' + p.license);
for (const [, id] of packages) rows.push('npm\t' + id + '\t' + [...js.get(id)].sort().join(' OR '));
if (
  rows.some(
    (row) => row.split('\t').length !== 3 || /\t(null|undefined|unknown|unlicensed)?$/i.test(row),
  )
)
  throw Error('Missing license');
const [header, ...entries] = rows;
writeFileSync('docs/THIRD_PARTY_LICENSES.tsv', [header, ...entries.sort(), ''].join('\n'));
console.log(rust.length, 'Rust dependencies and', packages.length, 'npm packages');
