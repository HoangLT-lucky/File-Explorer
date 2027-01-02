import { activityIssue } from '../shell/activity-issue';
import { useState, useEffect, useRef } from 'react';
import type { SystemInventoryView } from '@explorer/contracts';
import { Button, Icon } from '@explorer/ui';
import { systemInventory } from '../gateway';
import { formatBytes } from '../features/file-format';

type Result = Extract<SystemInventoryView, { kind: 'processFiles' }>['data'];
const explanations = {
  denied: 'The operating system denied access to these file details.',
  stale:
    'This process could not be revalidated. Wait for a fresh sample or select the process again.',
  unsupported: 'Open file inspection is unavailable on this platform.',
  unavailable: 'The system could not return open file details. Try again.',
};
export function ProcessFiles({ fileKey }: { fileKey: string }) {
  const [snapshot, setSnapshot] = useState<{ data: Result; at: Date; issue?: string }>();
  const [loading, setLoading] = useState(false);
  const pending = useRef<symbol | undefined>(undefined);
  useEffect(() => {
    function hide() {
      if (!document.hidden) return;
      pending.current = undefined;
      setSnapshot(undefined);
      setLoading(false);
    }
    document.addEventListener('visibilitychange', hide);
    return () => {
      pending.current = undefined;
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);
  const inspect = async () => {
    if (loading || document.hidden) return;
    const id = Symbol();
    pending.current = id;
    setSnapshot(undefined);
    setLoading(true);
    let issue = '';
    let data: Result = { status: 'unavailable' };
    try {
      const response = await systemInventory('processFiles', fileKey);
      if (response.kind === 'processFiles') data = response.data;
    } catch (error) {
      issue = activityIssue(error);
    }
    if (id === pending.current && !document.hidden) {
      setSnapshot({ data, at: new Date(), issue });
      setLoading(false);
    }
  };
  const result = snapshot?.data;
  return (
    <>
      <p className="system-footnote">
        Check up to 64 open regular files. Only names, descriptor numbers and logical sizes are
        shown. Files may close or change after the check.
      </p>
      <Button disabled={loading} onClick={() => void inspect()}>
        <Icon name="inspect" />
        {loading ? 'Checking files…' : snapshot ? 'Refresh files' : 'Check open files'}
      </Button>
      {loading && (
        <p role="status" className="system-footnote">
          Verifying the process and checking file descriptors…
        </p>
      )}
      {result && result.status !== 'ready' && (
        <p role="status" className="system-notice">
          {snapshot?.issue || explanations[result.status]}
        </p>
      )}
      {snapshot && result?.status === 'ready' && (
        <>
          <p className="system-footnote" role="status">
            {result.files.length
              ? `${result.files.length} file ${result.files.length === 1 ? 'descriptor' : 'descriptors'}`
              : 'No regular files reported'}
            {!result.complete && ' · Partial list'} · {snapshot.at.toLocaleTimeString()}
          </p>
          {result.files.length > 0 && (
            <ul aria-label="Open regular files" className="process-files">
              {result.files.map((file) => (
                <li key={file.descriptor}>
                  <bdi>{file.name}</bdi>
                  <small>
                    FD {file.descriptor} · {formatBytes(file.logicalBytes)}
                  </small>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
