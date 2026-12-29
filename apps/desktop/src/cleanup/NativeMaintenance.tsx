import { useState } from 'react';
import { Button, Icon, type IconName } from '@explorer/ui';
import { systemInventory } from '../gateway';
import { materialPlatform } from '../shell/material';
import './native-maintenance.css';

type Action = 'openStorageSettings' | 'openSnapshotTools' | 'openBackupSettings';
type Tool = {
  action: Action;
  icon: IconName;
  title: string;
  instructions: string;
  button: string;
  destination: string;
};
const tools: Record<'mac' | 'windows', Tool[]> = {
  mac: [
    {
      action: 'openStorageSettings',
      icon: 'storage',
      title: 'Updates and storage',
      instructions:
        'Choose General → Storage to review space, or General → Software Update to finish pending updates. macOS manages update files automatically.',
      button: 'Open System Settings',
      destination: 'System Settings',
    },
    {
      action: 'openSnapshotTools',
      icon: 'layers',
      title: 'APFS snapshots',
      instructions:
        'In Disk Utility, choose View → Show APFS Snapshots and select an APFS volume. Removing a snapshot can eliminate a restore point.',
      button: 'Open Disk Utility',
      destination: 'Disk Utility',
    },
    {
      action: 'openBackupSettings',
      icon: 'restore',
      title: 'Time Machine backups',
      instructions:
        'Choose General → Time Machine to check your backup disk and last backup. Local snapshots can expire as space is needed. Keep a separate backup.',
      button: 'Open System Settings',
      destination: 'System Settings',
    },
  ],
  windows: [
    {
      action: 'openStorageSettings',
      icon: 'storage',
      title: 'Windows Update cleanup',
      instructions:
        'In Storage, review Temporary files for Windows Update Cleanup. Removing a previous Windows installation can prevent rolling back. Check each selection before confirming.',
      button: 'Open Storage',
      destination: 'Windows Storage settings',
    },
    {
      action: 'openSnapshotTools',
      icon: 'layers',
      title: 'Restore points',
      instructions:
        'Look for System protection in About, or search Start for Create a restore point. Check the selected drive before reviewing its disk usage. Keep recovery options available.',
      button: 'Open About',
      destination: 'System About settings',
    },
    {
      action: 'openBackupSettings',
      icon: 'restore',
      title: 'Windows Backup',
      instructions:
        'Check Windows backup under Accounts. Confirm which folders are backed up and keep a separate copy of local files. Check File History separately in Control Panel.',
      button: 'Open backup settings',
      destination: 'Windows account settings',
    },
  ],
};

export function NativeMaintenance() {
  const platform = materialPlatform(navigator.platform);
  const [dispatch, setDispatch] = useState<{ action: Action; state: 'busy' | 'sent' | 'failed' }>();
  async function open(action: Action) {
    if (dispatch?.state === 'busy') return;
    setDispatch({ action, state: 'busy' });
    try {
      const response = await systemInventory(action);
      setDispatch({
        action,
        state: response.kind === action && response.data === true ? 'sent' : 'failed',
      });
    } catch {
      setDispatch({ action, state: 'failed' });
    }
  }
  if (platform === 'other')
    return <p role="status">Native maintenance tools are available on macOS and Windows.</p>;
  const mac = platform === 'mac';
  return (
    <section className="maintenance" aria-label="Native maintenance tools">
      <p className="maintenance-intro">
        Review system storage in {mac ? 'macOS' : 'Windows'}. File Explorer only opens the tools.
        Any changes happen there.
      </p>
      <div className="maintenance-tools">
        {tools[platform].map((tool) => (
          <section key={tool.action} aria-labelledby={tool.action}>
            <Icon name={tool.icon} />
            <div>
              <h2 id={tool.action}>{tool.title}</h2>
              <p>{tool.instructions}</p>
              {dispatch?.action === tool.action &&
                (dispatch.state === 'failed' ? (
                  <p role="alert">
                    Could not open {tool.destination}. Open it manually or try again.
                  </p>
                ) : (
                  <p role="status">
                    {dispatch.state === 'busy'
                      ? 'Opening…'
                      : 'Request sent to ' +
                        tool.destination +
                        '. No files were changed by File Explorer.'}
                  </p>
                ))}
            </div>
            <Button disabled={dispatch?.state === 'busy'} onClick={() => void open(tool.action)}>
              {tool.button}
              <Icon name="go" />
            </Button>
          </section>
        ))}
      </div>
      <section className="maintenance-guidance" aria-label="Guidance only">
        <h2>
          <Icon name="lock" />
          Protected system data
        </h2>
        <p>
          <strong>Recovery</strong> ·{' '}
          {mac
            ? 'Keep macOS Recovery available for repairs and reinstallation.'
            : 'Keep the recovery partition and Windows recovery environment intact.'}{' '}
          Verify a recent backup before changing recovery settings.
        </p>
        <p>
          <strong>Hibernation and memory</strong> ·{' '}
          {mac
            ? 'Let macOS manage sleep images and swap files.'
            : 'Let Windows manage hiberfil.sys and pagefile.sys.'}{' '}
          Leave these files in place to protect sleep and resume.
        </p>
      </section>
    </section>
  );
}
