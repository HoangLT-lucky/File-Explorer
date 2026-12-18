// Run from an interactive desktop. No clipboard writes on Windows.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { root, run } from './tooling.mjs';

const windows = process.platform === 'win32';
const cpu = { arm64: 'aarch64', x64: 'x86_64' }[process.arch];
if ((!windows && process.platform !== 'darwin') || !cpu)
  throw Error('Use a native macOS or Windows 11 desktop with ARM64 or x64 Node.');
const target = cpu + (windows ? '-pc-windows-msvc' : '-apple-darwin');
const host = windows
  ? JSON.parse(
      execFileSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          'Get-CimInstance Win32_OperatingSystem | Select-Object ProductType, BuildNumber, OSArchitecture | ConvertTo-Json -Compress',
        ],
        { encoding: 'utf8' },
      ),
    )
  : { version: execFileSync('sw_vers', ['-productVersion'], { encoding: 'utf8' }).trim() };
if (windows && (host.ProductType !== 1 || !(Number(host.BuildNumber) >= 22000)))
  throw Error('Windows 11 client required. A Windows Server run cannot qualify this desktop.');

const directory = join(root, 'artifacts');
mkdirSync(directory, { recursive: true });
const report = { host, target, started: new Date().toISOString(), steps: [], passed: false };
const save = () =>
  writeFileSync(join(directory, 'native-validation.json'), JSON.stringify(report, null, 2));
function step(label, command, ...args) {
  const current = { label, passed: false };
  report.steps.push(current);
  save();
  run(command, args);
  current.passed = true;
  save();
}

console.log('Native validation', target, host);
step(
  'Platform integration tests',
  'cargo',
  'test',
  '--locked',
  '-p',
  'explorer-platform',
  '--test',
  'providers',
  '--test',
  'storage_recovery',
);
step('Recoverable removal', 'pnpm', 'platform:probe', '--', '--trash-fixture');
step('Default application and reveal', 'pnpm', 'platform:probe', '--', '--shell-fixture');
step('Desktop release build', 'pnpm', 'desktop:build', ...(windows ? [target] : []));
const binary = windows
  ? `target/${target}/release/explorer-desktop.exe`
  : 'target/release/explorer-desktop';
step('Renderer and native services', 'pnpm', 'desktop:smoke', binary);
report.smoke = JSON.parse(readFileSync(join(directory, 'native-smoke.json'), 'utf8'));
report.passed = true;
save();
