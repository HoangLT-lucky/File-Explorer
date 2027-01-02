import { auditSafety } from './safety-audit.mjs';

export const requiredProcessChecks = [
  ...(process.platform === 'darwin'
    ? [
        'system_inventory::process_inventory::graceful::tests::native_dispatch_rechecks_deadline_and_cancellation',
      ]
    : []),
  'process_safety::force::tests::competing_reviews_have_one_winner_and_never_survive_recovery',
  'process_safety::force::tests::late_activity_or_missing_evidence_consumes_review_without_dispatch',
  'system_inventory::tests::process_reviews_reject_bulk_targets_and_mixed_lookup_fields',
  'system_inventory::tests::dropped_review_cancels_worker_and_recovers_only_after_return',
  'system_inventory::tests::timed_out_worker_keeps_its_slot_until_return',
  'system_inventory::tests::activity_settings_never_accept_safety_overrides_or_targets',
  'activity_history::tests::audit_keeps_outcomes_without_authority_or_native_text',
  'system_inventory::tests::restart_requires_one_review_key_and_rejects_launch_parameters',
  'process_safety::tests::restart_cases::restart_requires_separate_consent_and_unchanged_installation',
  'process_safety::tests::restart_cases::restart_never_reopens_after_refusal_uncertain_exit_or_replacement',
  'process_safety::tests::restart_cases::restart_verifies_one_new_owned_instance_of_the_same_image',
  'creative_helpers_never_receive_control_keys_even_when_writes_are_unknown_or_zero',
  'monitor_strips_conflicting_process_keys',
  'process_safety::tests::protected_signals_override_verified_gui_identity',
  'process_safety::force::tests::only_failed_quit_with_unchanged_complete_counters_offers_review',
  'process_safety::force::tests::review_slot_binds_window_and_instance_and_consumes_once',
  'process_safety::force::tests::force_dispatch_requires_new_consent_and_fresh_idle_identity',
  'system_inventory::tests::force_review_rejects_direct_dispatch_and_forged_evidence',
  'process_safety::tests::graceful_requires_native_consent_and_a_fresh_same_instance',
  'process_safety::tests::graceful_verifies_exit_without_retry_or_escalation',
  'system_inventory::tests::graceful_review_rejects_forged_approval_and_mixed_targets',
  'process_safety::tests::protected_and_unclassified_targets_are_monitor_only',
  'process_safety::tests::foreign_privileged_or_unverified_identity_blocks_both_actions',
  'process_safety::tests::force_requires_same_instance_graceful_attempt_and_separate_confirmation',
  'process_safety::tests::disappearance_pid_reuse_and_credential_or_image_changes_invalidate_review',
  'process_safety::tests::unknown_and_active_writes_block_force_even_after_confirmation',
  'process_safety::tests::unsaved_work_requires_matching_disclosure_and_fresh_evidence',
  'process_safety::tests::expired_reviews_and_authorizations_cannot_be_used',
  'system_inventory::tests::reveal_requires_only_a_current_inventory_bundle_key',
  'system_inventory::tests::file_inspection_only_accepts_an_isolated_opaque_key',
  'system_inventory::tests::activity_reads_reject_targets_and_process_controls',
];

export function auditActivity() {
  auditSafety(requiredProcessChecks, 'Process');
}

if (import.meta.main) auditActivity();
