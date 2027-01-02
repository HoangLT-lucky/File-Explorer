import { useState } from 'react';
import { Button, Icon } from '@explorer/ui';

export function CopyPreview({
  report,
  label,
  copyLabel = label,
}: {
  report: string;
  label: string;
  copyLabel?: string;
}) {
  const [state, setState] = useState<'idle' | 'pending' | 'copied' | 'failed'>('idle');
  async function copy() {
    setState('pending');
    try {
      await navigator.clipboard.writeText(report);
      setState('copied');
    } catch {
      setState('failed');
    }
  }
  return (
    <>
      <textarea
        readOnly
        aria-label={label + ' preview'}
        rows={10}
        value={report}
        onFocus={(e) => e.currentTarget.select()}
      />
      <Button disabled={state === 'pending'} onClick={() => void copy()}>
        <Icon name="copy" /> Copy {copyLabel}
      </Button>
      {state === 'copied' && <p role="status">{label} copied.</p>}
      {state === 'failed' && (
        <p role="alert">Clipboard unavailable. Select and copy the preview manually.</p>
      )}
    </>
  );
}
