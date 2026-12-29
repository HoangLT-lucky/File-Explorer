import { environment, run } from './tooling.mjs';

// Cargo succeeds when a filter matches nothing. Require an explicit pass for each case.
export const requiredChecks = [
  'cleanup_rules::tests::packaged_rules_are_complete_and_bound_to_this_build',
  'cleanup_rules::tests::invalid_config_never_returns_a_partial_catalog',
  'cleanup_safety::tests::temporary_suffixes_never_turn_protected_components_into_targets',
  'cleanup_safety::tests::permanent_delete_capability_never_substitutes_for_recycling',
  'filesystem::tests::cloud_review_requires_current_single_link_resident_files',
  'duplicates::cleanup::tests::an_open_file_blocks_review_then_becomes_eligible_after_close',
  'duplicates::cleanup::tests::permission_change_after_review_invalidates_the_live_selection',
  'duplicates::cleanup::tests::keeper_and_links_are_never_targets_and_changed_files_stop_trash',
  'duplicates::cleanup::tests::cancelled_or_superseded_proposals_cannot_be_replayed',
  'duplicates::cleanup::tests::unconfirmed_expired_replayed_or_mutated_plans_fail_closed',
  'duplicates::cleanup::tests::activity_after_content_verification_stops_a_journaled_move',
  'duplicates::tests::protected_exact_copies_cannot_bypass_cleanup_through_comparison_or_executor',
  'cleanup_rejects_redirected_ancestors_and_replaced_roots',
  'disconnect_replace_and_reconnect_invalidates_stale_handles',
  'native_trash_rejects_a_substituted_entry_or_parent',
  'removal_revalidates_after_journal_wait',
  'cleanup_only_accepts_trash_and_keeps_every_verified_receipt',
  'unavailable_trash_at_each_handoff_preserves_the_remaining_batch',
  'failed_migration_never_dispatches_trash',
  'journal_failure_before_removal_keeps_both_verified_copies',
  'cleanup_interruption_is_reported_without_replay',
  'journal::cleanup_batch_tests::reopened_batches_preserve_partial_results_and_recovery_without_replay',
];

export function verifyCleanupResults(output) {
  const results = output.split(/\r?\n/).filter((line) => /^test \S+ \.\.\. /.test(line));
  const expected = new Set(requiredChecks.map((name) => 'test ' + name + ' ... ok'));
  for (const line of results) {
    if (!expected.delete(line)) throw Error('Unexpected cleanup test result: ' + line);
  }
  if (expected.size || !results.length)
    throw Error('Missing cleanup safety checks: ' + [...expected].join(', '));
}

export function auditCleanup() {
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
  verifyCleanupResults(result.stdout);
  console.log('Cleanup safety checks passed (' + requiredChecks.length + ').');
}

if (import.meta.main) auditCleanup();
