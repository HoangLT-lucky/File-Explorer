import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { delimiter, join } from 'node:path';
import { spawnSync } from 'node:child_process';
export const root = fileURLToPath(new URL('../', import.meta.url));
export function environment() {
  const env = { ...process.env };
  const local = join(root, '.tooling');
  const paths = [];
  if (existsSync(join(local, 'cargo', 'bin'))) {
    env.CARGO_HOME = join(local, 'cargo');
    env.RUSTUP_HOME = join(local, 'rustup');
    paths.push(join(local, 'cargo', 'bin'));
  }
  if (existsSync(local)) {
    const node = readdirSync(local).find(
      (name) => name.startsWith('node-v24.') && existsSync(join(local, name, 'bin', 'node')),
    );
    if (node) paths.push(join(local, node, 'bin'));
  }
  env.PATH = [...paths, env.PATH ?? ''].join(delimiter);
  return env;
}
export function run(command, args = [], options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: environment(),
    stdio: 'inherit',
    shell: process.platform === 'win32' && ['pnpm', 'npm'].includes(command),
    ...options,
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`${command} exited with ${result.status ?? result.signal}`);
  return result;
}
