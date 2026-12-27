import { developerFolders } from './developer';
import { mediaFolders } from './media';

export const gameInstaller = 'Game launcher installers';
export const gamingFolders = new Set([
  'Steam shader caches',
  'Meeting recordings',
  'Messaging thumbnails',
]);

export const reviewGroups = {
  gaming: {
    title: 'Gaming and communication',
    icon: 'gamepad',
    categories: new Set([...gamingFolders, gameInstaller]),
    heading: 'Game files and local conversations',
    description:
      'Steam cache matches require an app ID and a matching manifest in the same library. Installer names do not verify publishers.',
    guidance:
      'Keep saves, mods, messages and local recordings. Check for offline copies in the original app. These results are protected and add no estimated savings.',
  },
  media: {
    title: 'Photography and video',
    icon: 'camera',
    categories: mediaFolders,
    heading: 'Previews and caches',
    description:
      'Folder names suggest which editor to check. Contents and sizes stay unmeasured. Previews may be your only working copies when originals are offline.',
    guidance:
      'Keep originals, catalogs, sidecars, presets and projects. Review generated media in the editor. These folders cannot be selected and contribute no estimated savings.',
  },
  developer: {
    title: 'Developer cleanup',
    icon: 'code2',
    categories: developerFolders,
    heading: 'Build activity and rebuild costs',
    description:
      'Folder names are clues. Contents and sizes stay unchecked. Changes within 24 hours are flagged, but older folders can still be in use.',
    guidance:
      'Check running jobs in each tool. Keep source, lockfiles, credentials and volumes. These folders cannot be selected and contribute no estimated savings.',
  },
} as const;

export function folderTitle(categories: string[]) {
  for (const name of categories) {
    if (gamingFolders.has(name)) return 'Gaming and communication folder';
    if (mediaFolders.has(name)) return 'Photography and video folder';
    if (developerFolders.has(name)) return 'Developer folder';
  }
  return undefined;
}
