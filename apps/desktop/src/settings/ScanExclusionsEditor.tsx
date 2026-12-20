import { useId } from 'react';
import { parseScanExclusions, cleanupExclusionsInvalid } from './scan-preferences';

export function ScanExclusionsEditor({
  value,
  change,
  label = 'Additional names to skip',
}: {
  value: string;
  change: (value: string) => void;
  label?: string;
}) {
  const id = useId();
  const { exclusions, invalid } = parseScanExclusions(value);
  const cleanupInvalid = cleanupExclusionsInvalid(exclusions);
  return (
    <div className="exclusions-editor">
      <div className="exclusions-editor-header">
        <label htmlFor={id}>{label}</label>
        <span>{exclusions.length} / 64 names</span>
      </div>
      <textarea
        id={id}
        value={value}
        rows={5}
        maxLength={16400}
        placeholder={'node_modules\n.cache'}
        onChange={(event) => change(event.target.value)}
        aria-invalid={invalid}
        aria-describedby={id + '-help'}
      />
      <p id={id + '-help'}>
        One exact file or folder name per line, at any depth. No paths or traversal names. Disk
        analysis accepts up to 255 UTF-8 bytes per name; cleanup accepts up to 128.
      </p>
      {invalid ? (
        <p role="alert">
          Invalid exclusion names. Correct them before starting disk analysis or cleanup.
        </p>
      ) : cleanupInvalid ? (
        <p role="alert">
          One or more names exceed the cleanup limit. Disk analysis remains available; shorten those
          names to enable cleanup scans.
        </p>
      ) : (
        <small role="status">
          {exclusions.length
            ? 'Applies to future scans.'
            : 'No custom exclusions. Built-in protections still apply.'}
        </small>
      )}
    </div>
  );
}
