import { environment, run } from './tooling.mjs';

export function verifySafetyResults(output, requiredChecks, label) {
  const results = output.split(/\r?\n/).filter((line) => /^test \S+ \.\.\. /.test(line));
  const expected = new Set(requiredChecks.map((name) => 'test ' + name + ' ... ok'));
  for (const line of results) {
    if (!expected.delete(line)) throw Error('Unexpected ' + label + ' test result: ' + line);
  }
  if (expected.size || !results.length)
    throw Error('Missing ' + label + ' safety checks: ' + [...expected].join(', '));
}

export function auditSafety(requiredChecks, label) {
  const env = environment();
  // Keep release signing and notarization credentials out of the test binaries.
  for (const key of Object.keys(env)) {
    if (/^(APPLE_|TAURI_SIGNING_|WINDOWS_CERTIFICATE_|EXPLORER_HELPER_IDENTITY)/i.test(key))
      delete env[key];
  }
  const result = run(
    'cargo',
    [
      'test',
      '--workspace',
      '--locked',
      '--tests',
      '--',
      '--format=pretty',
      '--color=never',
      '--test-threads=1',
      '--exact',
      ...requiredChecks,
    ],
    { env, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' },
  );
  verifySafetyResults(result.stdout, requiredChecks, label);
  console.log(label + ' safety checks passed (' + requiredChecks.length + ').');
}
