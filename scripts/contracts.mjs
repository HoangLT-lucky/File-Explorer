import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compile } from 'json-schema-to-typescript';
import Ajv from 'ajv';
import standaloneCode from 'ajv/dist/standalone/index.js';
import { format } from 'prettier';
import { root, run } from './tooling.mjs';
const check = process.argv.includes('--check');
const temporary = mkdtempSync(join(tmpdir(), 'explorer-contracts-'));
const destination = join(root, 'packages/contracts/src/generated');
try {
  run('cargo', [
    'run',
    '--locked',
    '--quiet',
    '-p',
    'explorer-contracts',
    '--bin',
    'export-schema',
    '--',
    temporary,
  ]);
  const ajv = new Ajv({ code: { source: true, esm: true }, strict: false, validateFormats: false });
  const outputs = {};
  for (const name of [
    'SystemInventoryRequest',
    'SystemInventoryView',
    'ArchiveRequest',
    'ArchivePage',
    'DuplicateRequest',
    'DuplicatePage',
    'CleanupRequest',
    'CleanupPage',
    'SearchRequest',
    'SearchPage',
    'PreviewRequest',
    'PreviewView',
    'UsageFilesRequest',
    'UsageFilesPage',
    'UsageHistory',
    'UsageRequest',
    'UsageRevealRequest',
    'UsageView',
    'DownloadRequest',
    'BrowseRequest',
    'BrowsePage',
    'ShellProbeRequest',
    'ShellVolumes',
    'ShellState',
    'SaveShellRequest',
    'FoundationStatus',
    'FoundationRequest',
    'ApiError',
    'TaskManagerRequest',
    'TaskManagerStatus',
    'TaskControlRequest',
  ]) {
    const schema = JSON.parse(readFileSync(join(temporary, `${name}.schema.json`), 'utf8'));
    ajv.addSchema(schema, name);
    outputs[`${name}.schema.json`] = await format(JSON.stringify(schema), { parser: 'json' });
    outputs[`${name}.ts`] = await compile(schema, name, {
      bannerComment: '/* Generated from Rust. Run pnpm contracts:generate. */',
      additionalProperties: false,
    });
  }
  outputs['validators.js'] = await format(
    standaloneCode(ajv, {
      validateSystemInventory: 'SystemInventoryView',
      validateArchive: 'ArchivePage',
      validateSearch: 'SearchPage',
      validateUsage: 'UsageView',
      validateUsageFiles: 'UsageFilesPage',
      validateUsageHistory: 'UsageHistory',
      validateBrowse: 'BrowsePage',
      validateVolumes: 'ShellVolumes',
      validateShell: 'ShellState',
      validateStatus: 'FoundationStatus',
      validateError: 'ApiError',
      validateTaskManager: 'TaskManagerStatus',
      validatePreview: 'PreviewView',
      validateDuplicates: 'DuplicatePage',
      validateCleanup: 'CleanupPage',
    }),
    { parser: 'babel', singleQuote: true },
  );
  outputs['validators.d.ts'] =
    'export function validateSystemInventory(value: unknown): boolean;\nexport function validateArchive(value: unknown): boolean;\nexport function validateCleanup(value: unknown): boolean;\nexport function validateDuplicates(value: unknown): boolean;\nexport function validateSearch(value: unknown): boolean;\nexport function validateUsageFiles(value: unknown): boolean;\nexport function validateUsageHistory(value: unknown): boolean;\nexport function validateUsage(value: unknown): boolean;\nexport function validateBrowse(value: unknown): boolean;\nexport function validateVolumes(value: unknown): boolean;\nexport function validateShell(value: unknown): boolean;\nexport function validateStatus(value: unknown): boolean;\nexport function validateError(value: unknown): boolean;\nexport function validateTaskManager(value: unknown): boolean;\nexport function validatePreview(value: unknown): boolean;\n';
  mkdirSync(destination, { recursive: true });
  for (const [name, content] of Object.entries(outputs)) {
    if (check) {
      if (readFileSync(join(destination, name), 'utf8') !== content)
        throw new Error(`Generated contract drift: ${name}`);
    } else writeFileSync(join(destination, name), content);
  }
  console.log(
    check ? 'Generated contracts match Rust.' : 'Generated types and CSP-safe validators.',
  );
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
