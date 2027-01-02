import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { requiredChecks, verifyCleanupResults } from './cleanup-audit.mjs';
import { macTransports, releaseConfig, updateManifest } from './release-config.mjs';
import { requiredProcessChecks } from './activity-audit.mjs';
import { verifySafetyResults } from './safety-audit.mjs';
import Ajv from 'ajv';

const json = (path) => JSON.parse(readFileSync('apps/desktop/' + path, 'utf8'));
const schema = json('node_modules/@tauri-apps/cli/config.schema.json');
const validate = new Ajv({ strict: false, unicodeRegExp: false, validateFormats: false }).compile(
  schema,
);
const windows = {
  WINDOWS_CERTIFICATE_THUMBPRINT: 'a'.repeat(40),
  WINDOWS_TIMESTAMP_URL: 'https://timestamp.invalid',
};
const mac = {
  APPLE_SIGNING_IDENTITY: 'Developer ID Application: Test',
  APPLE_API_KEY: 'test',
  APPLE_API_KEY_PATH: 'test',
  APPLE_API_ISSUER: 'test',
};
const updates = {
  TAURI_SIGNING_PRIVATE_KEY: 'fixture-private-key',
  TAURI_SIGNING_PRIVATE_KEY_PASSWORD: 'fixture-password',
  EXPLORER_UPDATE_PUBLIC_KEY: Buffer.from(
    'untrusted comment: fixture\n' + Buffer.alloc(42).toString('base64'),
  ).toString('base64'),
  EXPLORER_UPDATE_URL: 'https://updates.invalid/latest.json',
};

test('release overlays match the pinned Tauri schema', () => {
  for (const config of [
    json('src-tauri/tauri.windows.conf.json'),
    json('src-tauri/tauri.conf.json'),
    releaseConfig(true, false, false, {}),
    releaseConfig(true, true, true, { ...mac, ...updates }),
    releaseConfig(false, true, true, { ...windows, ...updates }),
  ]) {
    assert.ok(
      validate({ ...json('src-tauri/tauri.conf.json'), ...config }),
      JSON.stringify(validate.errors),
    );
    assert.ok(!JSON.stringify(config).includes(updates.TAURI_SIGNING_PRIVATE_KEY));
    assert.ok(!JSON.stringify(config).includes(updates.TAURI_SIGNING_PRIVATE_KEY_PASSWORD));
  }
});
test('no unsigned update mode or credential fallback', () => {
  for (const isMac of [true, false]) {
    assert.equal(releaseConfig(isMac, false, false, {}).bundle.createUpdaterArtifacts, false);
    assert.throws(() => releaseConfig(isMac, false, true, {}));
    assert.throws(() => releaseConfig(isMac, true, false, {}));
    assert.throws(() => releaseConfig(isMac, true, true, isMac ? mac : windows));
  }
  assert.throws(() =>
    releaseConfig(true, true, true, { ...mac, ...updates, TAURI_SIGNING_PRIVATE_KEY_PASSWORD: '' }),
  );
  assert.throws(() => releaseConfig(true, true, false, { ...mac, APPLE_SIGNING_IDENTITY: '-' }));
  assert.throws(() =>
    releaseConfig(false, true, false, { ...windows, WINDOWS_CERTIFICATE_THUMBPRINT: 'invalid' }),
  );
});
test('reject plaintext feeds, URL credentials and invalid public key material', () => {
  assert.throws(() =>
    releaseConfig(true, true, true, {
      ...mac,
      ...updates,
      EXPLORER_UPDATE_PUBLIC_KEY: updates.EXPLORER_UPDATE_PUBLIC_KEY + '!',
    }),
  );
  for (const url of [
    'http://updates.invalid',
    'https://user:pass@updates.invalid',
    'https://updates.invalid/?token=x',
  ]) {
    assert.throws(() =>
      releaseConfig(true, true, true, { ...mac, ...updates, EXPLORER_UPDATE_URL: url }),
    );
  }
  assert.throws(() =>
    releaseConfig(false, true, true, {
      ...windows,
      ...updates,
      EXPLORER_UPDATE_PUBLIC_KEY: 'test',
    }),
  );
});
test('bind update feed to the platform, artifact, version and HTTPS origin', () => {
  const signature = Buffer.from(
    'untrusted comment: fixture\nfixture\ntrusted comment: timestamp:1\tfile:f\tversion:0.3.0\nfixture',
  ).toString('base64');
  const build = (url, version = '0.3.0') =>
    updateManifest('aarch64-apple-darwin', version, 'test.app.tar.gz', signature, url);
  const feed = 'https://updates.invalid/releases/darwin-aarch64.json';
  assert.equal(
    build(feed).platforms['darwin-aarch64'].url,
    'https://updates.invalid/releases/test.app.tar.gz',
  );
  assert.throws(() => build(feed, '1.0.0'));
  assert.throws(() => build(feed.replace('aarch64', 'x86_64')));
  assert.throws(() => build(feed.replace('https', 'http')));
  assert.throws(() =>
    updateManifest(
      'x86_64-pc-windows-msvc',
      '0.3.0',
      'test.app.tar.gz',
      signature,
      'https://updates.invalid/windows-x86_64.json',
    ),
  );
});

test('packaging needs a passing result for every mandatory cleanup check', () => {
  const lines = requiredChecks.map((name) => 'test ' + name + ' ... ok');
  const first = lines[0];
  assert.ok(first);
  assert.doesNotThrow(() => verifyCleanupResults(lines.join('\r\n')));
  assert.throws(() => verifyCleanupResults('running 0 tests'), /Missing/);
  assert.throws(() => verifyCleanupResults(lines.slice(1).join('\n')), /Missing/);
  for (const status of ['ignored', 'FAILED', 'ignored, requires local fixture']) {
    const reported = [first.replace(/ok$/, status), ...lines.slice(1)];
    assert.throws(() => verifyCleanupResults(reported.join('\n')), /Unexpected/);
  }
  assert.throws(() => verifyCleanupResults([...lines, first].join('\n')), /Unexpected/);
});

test('Mac release checks require a matched pair and both unique checksums', () => {
  const stem = 'File-Explorer-0.3.0-aarch64-apple-darwin-test';
  const image = stem + '.dmg';
  const zip = stem + '.zip';
  const files = [image, zip, 'File Explorer.app'];
  const line = (name) => 'a'.repeat(64) + '  ' + name + '\n';
  const sums = line(image) + line(zip);
  assert.deepEqual(macTransports(files, sums), {
    image,
    archive: zip,
    version: '0.3.0',
    architecture: 'arm64',
  });
  assert.throws(() => macTransports([image], sums), /matching/);
  assert.throws(() => macTransports([image, zip.replace('aarch64', 'x86_64')], sums), /matching/);
  assert.throws(() => macTransports(files, line(image)), /Missing/);
  assert.throws(() => macTransports(files, sums + line(zip)), /Invalid/);
  assert.throws(() => macTransports(files, sums + line('../elsewhere')), /Invalid/);
});

test('process safety requires every named policy check and the IPC denial test', () => {
  const results = requiredProcessChecks.map((name) => 'test ' + name + ' ... ok');
  const verify = (lines) => verifySafetyResults(lines.join('\n'), requiredProcessChecks, 'Process');
  assert.doesNotThrow(() => verify(results));
  assert.throws(() => verify(results.slice(0, -1)), /Missing Process/);
  assert.throws(() => verify(results.slice(1)), /Missing Process/);
  assert.throws(
    () => verify(results.map((line) => line.replace(/ok$/, 'ignored'))),
    /Unexpected Process/,
  );
});
