import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  symlinkSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { root, run } from './tooling.mjs';
import { releaseConfig, updateManifest } from './release-config.mjs';
import { auditActivity } from './activity-audit.mjs';
import { auditCleanup } from './cleanup-audit.mjs';
import { notices } from './release-notices.mjs';

const [target, ...flags] = process.argv.slice(2);
const mac = process.platform === 'darwin';
if (
  !['win32', 'darwin'].includes(process.platform) ||
  !['aarch64', 'x86_64']
    .map((cpu) => cpu + (mac ? '-apple-darwin' : '-pc-windows-msvc'))
    .includes(target) ||
  flags.some((f) => !['--signed', '--updates'].includes(f))
)
  throw Error('Specify a native OS target triple, optionally --signed and --updates');
const signed = flags.includes('--signed');
const updates = flags.includes('--updates');
const config = releaseConfig(mac, signed, updates, process.env);
if (!signed) {
  for (const key of Object.keys(process.env))
    if (/^(APPLE_|TAURI_SIGNING_|EXPLORER_HELPER_IDENTITY)/.test(key)) delete process.env[key];
}
if (mac && signed) process.env.EXPLORER_HELPER_IDENTITY = config.bundle.macOS.signingIdentity;
const desktop = join(root, 'apps/desktop');
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const { version, productName } = read(join(desktop, 'src-tauri/tauri.conf.json'));
const metadata = JSON.parse(
  run('cargo', ['metadata', '--locked', '--no-deps', '--format-version', '1'], {
    stdio: 'pipe',
    encoding: 'utf8',
  }).stdout,
);
if (
  ![read('package.json'), read(join(desktop, 'package.json')), ...metadata.packages].every(
    (p) => p.version === version,
  )
)
  throw Error('Version mismatch');
auditCleanup();
auditActivity();
const base = join(root, 'artifacts', 'phase25', 'packages');
mkdirSync(base, { recursive: true });
const stage = mkdtempSync(join(base, target + '-'));
const notice = join(stage, 'ThirdPartyNotices.txt');
writeFileSync(notice, notices());
config.bundle.resources = { [notice]: 'ThirdPartyNotices.txt' };
const overlay = join(stage, 'bundle.json');
writeFileSync(overlay, JSON.stringify(config, null, 2));
const host = mac && target.startsWith(process.arch === 'arm64' ? 'aarch64' : 'x86_64');
const args = host ? [] : ['--target', target];
const release = join(root, 'target', host ? '' : target, 'release');
const bundles = join(release, 'bundle');
const cli = join(desktop, 'node_modules/@tauri-apps/cli/tauri.js');
const tauri = (...options) => run(process.execPath, [cli, ...options], { cwd: desktop });
// Include the public feed and verification key in the compiled configuration for update builds.
tauri(
  'build',
  '--ci',
  '--no-bundle',
  ...args,
  ...(updates ? ['--config', overlay, '--features', 'signed-updates'] : []),
  '--',
  '--locked',
);
tauri('bundle', '--ci', ...args, '--config', overlay, '--bundles', mac ? 'app' : 'nsis');
const stem = 'File-Explorer-' + version + '-' + target + (signed ? '' : '-test');
const files = [];
if (mac) {
  const app = join(stage, productName + '.app');
  run('ditto', [join(bundles, 'macos', productName + '.app'), app]);
  if (!existsSync(join(app, 'Contents/Resources/ThirdPartyNotices.txt')))
    throw Error('Missing notices');
  run('codesign', ['--verify', '--deep', '--strict', '--verbose=2', app]);
  run('lipo', [
    '-verify_arch',
    target.startsWith('aarch64') ? 'arm64' : 'x86_64',
    join(app, 'Contents/MacOS/explorer-desktop'),
  ]);
  if (signed) {
    run('xcrun', ['stapler', 'validate', app]);
    run('spctl', ['--assess', '--type', 'execute', app]);
  }
  const payload = join(stage, 'image');
  mkdirSync(payload);
  run('ditto', [app, join(payload, productName + '.app')]);
  symlinkSync('/Applications', join(payload, 'Applications'));
  const dmg = join(stage, stem + '.dmg');
  run('hdiutil', [
    'create',
    '-quiet',
    '-fs',
    'HFS+',
    '-format',
    'UDZO',
    '-volname',
    productName,
    '-srcfolder',
    payload,
    dmg,
  ]);
  // Remove only this private staging tree. The Applications link must not be shipped loose.
  rmSync(payload, { recursive: true, force: true });
  if (signed) {
    run('codesign', ['--sign', config.bundle.macOS.signingIdentity, '--timestamp', dmg]);
    run('xcrun', [
      'notarytool',
      'submit',
      dmg,
      '--key',
      process.env.APPLE_API_KEY_PATH,
      '--key-id',
      process.env.APPLE_API_KEY,
      '--issuer',
      process.env.APPLE_API_ISSUER,
      '--wait',
    ]);
    run('xcrun', ['stapler', 'staple', dmg]);
    run('xcrun', ['stapler', 'validate', dmg]);
  }
  run('hdiutil', ['verify', dmg]);
  run('ditto', ['-c', '-k', '--keepParent', app, join(stage, stem + '.zip')]);
  files.push(stem + '.dmg', stem + '.zip');
} else {
  const dir = join(bundles, 'nsis');
  const installers = readdirSync(dir).filter(
    (f) => f.endsWith('-setup.exe') && f.includes('_' + version + '_'),
  );
  if (installers.length !== 1) throw Error('Expected one versioned installer');
  copyFileSync(join(dir, installers[0]), join(stage, installers[0]));
  files.push(installers[0]);
  if (signed)
    for (const file of [join(release, 'explorer-desktop.exe'), join(stage, installers[0])])
      run('signtool.exe', ['verify', '/pa', '/all', '/v', file]);
}
if (updates) {
  const dir = join(bundles, mac ? 'macos' : 'nsis');
  const source = mac ? productName + '.app.tar.gz' : files[0];
  const file = mac ? stem + '.app.tar.gz' : files[0];
  if (mac) {
    copyFileSync(join(dir, source), join(stage, file));
    files.push(file);
  }
  const signature = readFileSync(join(dir, source + '.sig'), 'utf8').trim();
  const endpoint = config.plugins.updater.endpoints[0];
  const manifest = updateManifest(target, version, file, signature, endpoint);
  const name = Object.keys(manifest.platforms)[0] + '.json';
  writeFileSync(join(stage, file + '.sig'), signature + '\n');
  writeFileSync(join(stage, name), JSON.stringify(manifest, null, 2) + '\n');
  tauri('signer', 'sign', '--app-version', version, join(stage, name));
  files.push(file + '.sig', name, name + '.sig');
}
writeFileSync(
  join(stage, 'SHA256SUMS'),
  files
    .map(
      (f) =>
        createHash('sha256')
          .update(readFileSync(join(stage, f)))
          .digest('hex') +
        '  ' +
        f +
        '\n',
    )
    .join(''),
);
console.log('Package directory', stage);
