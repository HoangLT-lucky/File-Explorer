// macOS 14 also runs these scripts. Discover the current command before touching a device.
import { spawnSync, execFileSync } from 'node:child_process';
const diskutil = '/usr/sbin/diskutil';
const legacy = '/usr/bin/hdiutil';
const help = spawnSync(diskutil, ['image', 'attach', '--help'], { encoding: 'utf8' });
const modern = help.status === 0 && help.stdout.includes('--mountPoint');
const exec = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', timeout: 90000 });
export function attachImage(image, mount) {
  const out = modern
    ? exec(diskutil, [
        'image',
        'attach',
        '--nobrowse',
        ...(mount ? ['--readOnly', '--mountPoint', mount] : []),
        image,
      ])
    : exec(legacy, [
        'attach',
        '-noautoopen',
        '-nobrowse',
        ...(mount ? ['-readonly', '-mountpoint', mount] : []),
        image,
      ]);
  const device = out.match(/^\/dev\/disk\d+\b/m)?.[0];
  if (!device) throw Error('Disk image attachment did not return a device');
  return { device, output: out };
}
export function detachImage(device) {
  if (!/^\/dev\/disk\d+$/.test(device)) throw Error('Expected the device returned by attachment');
  if (modern) exec(diskutil, ['eject', device]);
  else exec(legacy, ['detach', device]);
}
export function blankImage(name, image) {
  if (modern)
    exec(diskutil, [
      'image',
      'create',
      'blank',
      '--size',
      '32m',
      '--fs',
      'ExFAT',
      '--volumeName',
      name,
      image,
    ]);
  else exec(legacy, ['create', '-size', '32m', '-fs', 'HFS+', '-volname', name, image]);
}
