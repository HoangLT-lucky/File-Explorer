import assert from 'node:assert/strict';
import { run } from './tooling.mjs';
const result = run('cargo', ['metadata', '--locked', '--no-deps', '--format-version', '1'], {
  encoding: 'utf8',
  stdio: 'pipe',
});
const metadata = JSON.parse(result.stdout);
const allowed = {
  'explorer-domain': [],
  'explorer-platform': [
    'tempfile',
    'explorer-application',
    'unicode-normalization',
    'notify',
    'zip',
    'tar',
    'sevenz-rust2',
    'flate2',
    'quick-xml',
    'crc32fast',
    'png',
    'serde_json',
    'criterion',
    'objc2',
    'objc2-foundation',
    'objc2-app-kit',
    'libc',
    'windows',
    'windows-core',
  ],
  'explorer-application': ['explorer-domain', 'criterion', 'blake3', 'unicode-normalization'],
  'explorer-contracts': ['serde', 'serde_json', 'schemars'],
  'explorer-infrastructure': [
    'explorer-application',
    'explorer-domain',
    'serde',
    'serde_json',
    'toml',
    'tracing',
    'tracing-subscriber',
    'rusqlite',
    'tantivy',
    'fs4',
    'sha2',
    'tempfile',
  ],
  'explorer-desktop': [
    'base64',
    'minisign-verify',
    'tauri-plugin-updater',
    'reqwest',
    'tokio',
    'tempfile',
    'serde',
    'serde_json',
    'explorer-application',
    'explorer-contracts',
    'explorer-infrastructure',
    'explorer-platform',
    'tauri',
    'tauri-build',
    'tracing',
  ],
};
for (const pkg of metadata.packages) {
  assert.ok(allowed[pkg.name], `New crate requires a documented boundary: ${pkg.name}`);
  if (pkg.name === 'explorer-desktop') {
    for (const name of ['base64', 'minisign-verify', 'tauri-plugin-updater', 'reqwest']) {
      assert.ok(
        pkg.dependencies.find((dep) => dep.name === name)?.optional &&
          pkg.features['signed-updates'].includes('dep:' + name),
        'Update-only dependencies must remain optional',
      );
    }
    assert.ok(!pkg.features.default.includes('signed-updates'));
  }
  for (const dependency of pkg.dependencies)
    assert.ok(
      allowed[pkg.name].includes(dependency.name),
      `${pkg.name} cannot import ${dependency.name}`,
    );
}
console.log('Cargo dependency boundaries passed.');
