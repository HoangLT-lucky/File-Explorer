import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { root, run } from './tooling.mjs';

const read = (name) => readFileSync(name, 'utf8');
function json(command, args) {
  return JSON.parse(
    run(command, args, { stdio: 'pipe', encoding: 'utf8', maxBuffer: 64 << 20 }).stdout,
  );
}

// Include the whole Cargo lock graph conservatively, including optional and build dependencies.
export function notices() {
  const assets = join(root, 'apps/desktop/src/ui-assets');
  const sections = [
    'File Explorer • Third-party notices',
    ...['README.txt', 'fluent-emoji.txt', 'fluent-system.txt', 'phosphor.txt'].map((name) =>
      read(join(assets, name)),
    ),
    ...['ARCHIVE_NOTICES.txt', 'PREVIEW_NOTICES.txt', 'THIRD_PARTY_LICENSES.tsv'].map((name) =>
      read(join(root, 'docs', name)),
    ),
    'Included source package notices (includes build-only and cross-platform packages)',
  ];
  const packages = new Map();
  for (const p of json('cargo', ['metadata', '--locked', '--all-features', '--format-version', '1'])
    .packages) {
    if (p.source) packages.set('cargo ' + p.name + '@' + p.version, dirname(p.manifest_path));
  }
  function collect(tree) {
    for (const [name, p] of Object.entries(tree.dependencies ?? {})) {
      if (!p.version.startsWith('link:')) packages.set('npm ' + name + '@' + p.version, p.path);
      collect(p);
    }
  }
  collect(
    json('pnpm', [
      '--filter',
      '@explorer/desktop',
      'list',
      '--prod',
      '--depth',
      'Infinity',
      '--json',
    ])[0],
  );
  const supplemental = join(root, 'docs/licenses');
  const sources = JSON.parse(read(join(supplemental, 'sources.json')));
  const texts = new Map();
  const missing = [];
  for (const [name, folder] of [...packages].sort()) {
    const files = readdirSync(folder)
      .sort()
      .filter(
        (f) =>
          /^(licen[cs]e|notice|copying|copyright|unlicense)/i.test(f) &&
          statSync(join(folder, f)).isFile(),
      );
    if (name.startsWith('cargo r-efi@')) files.push('AUTHORS');
    if (!files.length) {
      const entry = sources[name.replace(/^cargo /, '')];
      if (!entry) missing.push(name);
      else {
        const text = read(join(supplemental, entry.file)).trim();
        if (!text || !entry.source) throw Error('Empty license for ' + name);
        if (!texts.has(text)) texts.set(text, []);
        texts.get(text).push(name + ' / ' + entry.source);
      }
    }
    for (const f of files) {
      const text = read(join(folder, f)).trim();
      if (!texts.has(text)) texts.set(text, []);
      texts.get(text).push(name + ' / ' + f);
    }
  }
  for (const [text, names] of texts) sections.push(names.join('\n') + '\n\n' + text);
  if (missing.length)
    sections.push(
      'Packages without standalone top-level notices. See the declared licenses above. Review required before distribution.\n' +
        missing.join('\n'),
    );
  console.log(
    packages.size,
    'packages,',
    texts.size,
    'distinct notice texts,',
    missing.length,
    'require manual review',
  );
  if (missing.length) throw Error('Missing license coverage for ' + missing.join(', '));
  return sections.join('\n\n') + '\n';
}
