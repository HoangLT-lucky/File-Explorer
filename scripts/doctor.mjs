import { spawnSync } from 'node:child_process';
import { environment } from './tooling.mjs';
const errors = [];
for (const [command, args, expected] of [
  ['node', ['--version'], /^v24\./],
  ['pnpm', ['--version'], /^11\./],
  ['rustc', ['--version'], /^rustc 1\.100\.1/],
  ['cargo', ['--version'], /^cargo 1\.100\.1/],
]) {
  const result = spawnSync(command, args, {
    env: environment(),
    encoding: 'utf8',
    shell: process.platform === 'win32' && command === 'pnpm',
  });
  const output = result.stdout?.trim() ?? '';
  console.log(`${command}: ${output || 'unavailable'}`);
  if (result.status !== 0 || !expected.test(output))
    errors.push(`${command} is missing or incompatible with the pinned toolchain`);
}
if (process.platform === 'darwin') {
  const result = spawnSync('xcrun', ['--find', 'clang'], { encoding: 'utf8' });
  if (result.status !== 0) errors.push('Xcode command-line tools are required');
} else if (process.platform !== 'win32')
  errors.push('Native application builds are qualified only on macOS and Windows');
console.log(`Host: ${process.platform}/${process.arch}`);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else
  console.log(
    'Environment checks passed. Native SDK/linker and WebView2 are additionally verified by build/launch.',
  );
