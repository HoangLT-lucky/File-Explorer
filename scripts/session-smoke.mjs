import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { environment, root } from './tooling.mjs';
const binary = resolve(
  process.argv[2] ??
    join(
      root,
      'target/debug',
      process.platform === 'win32' ? 'explorer-desktop.exe' : 'explorer-desktop',
    ),
);
const directory = mkdtempSync(join(tmpdir(), 'explorer-session-test-'));
async function launch(kill) {
  return new Promise((resolveRun, reject) => {
    const env = { ...environment(), EXPLORER_SMOKE_DIRECTORY: directory };
    if (kill) env.EXPLORER_SMOKE_HOLD = '1';
    else delete env.EXPLORER_SMOKE_HOLD;
    const child = spawn(binary, ['--smoke-test'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    let killed = false;
    const receive = (chunk) => {
      output += String(chunk);
      if (
        kill &&
        !killed &&
        output.includes('"event":"shell.probe"') &&
        output.includes('"passed":true')
      ) {
        killed = true;
        child.kill('SIGKILL');
      }
    };
    child.stdout.on('data', receive);
    child.stderr.on('data', receive);
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(Error('Session smoke timed out\n' + output));
    }, 30000);
    child.on('error', reject);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      const events = output.split('\n').flatMap((line) => {
        try {
          return [JSON.parse(line).fields];
        } catch {
          return [];
        }
      });
      const probe = events.find((e) => e?.event === 'shell.probe');
      const restored = events.filter((e) => e?.event === 'session.restored');
      if (!probe?.passed || (!kill && code !== 0) || (kill && !killed))
        return reject(Error('Session smoke failed\n' + output));
      const recovery = events.find((e) => e?.event === 'recovery.start');
      const clean = events.some((e) => e?.event === 'recovery.shutdown');
      if (!recovery || clean === kill) return reject(Error('Missing recovery evidence\n' + output));
      resolveRun({ code, signal, probe, restored, recovery, output });
    });
  });
}
mkdirSync(join(root, 'artifacts'), { recursive: true });
const abrupt = await launch(true);
const restart = await launch(false);
const cleanRestart = await launch(false);
if (
  abrupt.recovery.unclean ||
  !restart.recovery.unclean ||
  cleanRestart.recovery.unclean ||
  !restart.restored.some((s) => s.tabs >= 8 && s.windows >= 2) ||
  !cleanRestart.restored.some((s) => s.tabs >= 15 && s.windows >= 3)
)
  throw Error('Session checkpoint was not recovered');
// Exercise recovery through the actual desktop bootstrap in this disposable profile.
const primary = join(directory, 'data', 'state.sqlite3');
writeFileSync(primary, 'damaged fixture');
writeFileSync(join(directory, 'cache', 'thumbnails.sqlite3'), 'damaged cache');
const recovered = await launch(false);
if (
  !recovered.recovery.restored ||
  recovered.recovery.repaired !== 1 ||
  !recovered.restored.some((s) => s.tabs >= 22 && s.windows >= 4) ||
  readFileSync(primary, 'utf8') !== 'damaged fixture'
)
  throw Error('Backup recovery failed or original was replaced');
for (const [name, run] of Object.entries({ abrupt, restart, cleanRestart, recovered })) {
  writeFileSync(join(root, `artifacts/phase09-${name}.log`), run.output);
  delete run.output;
}
const report = {
  platform: process.platform,
  architecture: process.arch,
  abrupt,
  restart,
  cleanRestart,
  recovered,
  isolatedDirectory: directory,
};
writeFileSync(join(root, 'artifacts/phase09-native.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
