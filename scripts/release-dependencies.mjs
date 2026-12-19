// Audit the resolved graphs separately from the lockfile, which contains optional dependencies.
import { run } from './tooling.mjs';

for (const triple of [
  'aarch64-apple-darwin',
  'x86_64-apple-darwin',
  'x86_64-pc-windows-msvc',
  'aarch64-pc-windows-msvc',
]) {
  for (const signed of [false, true]) {
    const tree = run(
      'cargo',
      [
        'tree',
        '--locked',
        '--target',
        triple,
        '-p',
        'explorer-desktop',
        '--edges',
        'normal,build',
        '--prefix',
        'none',
        '--format',
        '{p}',
        ...(signed ? ['--features', 'signed-updates'] : []),
      ],
      { stdio: 'pipe', encoding: 'utf8' },
    ).stdout;
    const lines = [
      ...new Set(
        tree
          .split('\n')
          .map((row) => row.replace(/ \(\*\)$/, ''))
          .filter(Boolean),
      ),
    ];
    if (!lines.some((row) => row.startsWith('explorer-desktop ')))
      throw Error('No application root');
    if (lines.some((row) => row.startsWith('tauri-plugin-updater ')) !== signed)
      throw Error('Unexpected update configuration');
    if (lines.some((row) => /^(chrono|pin-utils) /.test(row)))
      throw Error('Reassess unmaintained dependency in ' + triple);
    const cache = lines.filter((row) => /^lru /.test(row));
    if (cache.some((row) => !/^lru v0\.18\.5$/.test(row)))
      throw Error('Reassess LRU advisories for ' + cache.join(', '));
    console.log(
      triple,
      signed ? 'updates' : 'default',
      lines.length,
      'normal/build packages',
      cache.join(', '),
      'no chrono or pin-utils',
    );
  }
}
