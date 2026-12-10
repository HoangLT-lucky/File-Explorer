import { run } from './tooling.mjs';
const [mode = 'dev', target] = process.argv.slice(2);
const supported = [
  'aarch64-apple-darwin',
  'x86_64-apple-darwin',
  'x86_64-pc-windows-msvc',
  'aarch64-pc-windows-msvc',
];
if (!['dev', 'build'].includes(mode) || (target && !supported.includes(target)))
  throw new Error('Usage: desktop.mjs dev|build [supported Rust target]');
if (
  target &&
  ((target.includes('apple') && process.platform !== 'darwin') ||
    (target.includes('windows') && process.platform !== 'win32'))
)
  throw new Error('Build each OS on its native host with the matching SDK.');
const args = ['--filter', '@explorer/desktop', 'exec', 'tauri', mode];
if (mode === 'dev') args.push('--config', 'src-tauri/tauri.dev.conf.json');
else args.push('--no-bundle');
if (target) args.push('--target', target);
run('pnpm', args);
