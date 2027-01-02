import { ActivitySettings } from './ActivitySettings';
import { ScanExclusionsEditor } from './ScanExclusionsEditor';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AppearanceControls,
  Button,
  Checkbox,
  Dialog,
  Icon,
  SearchField,
  Select,
  Slider,
  type IconName,
} from '@explorer/ui';
import { resetAppearance } from '@explorer/ui/appearance-store';
import { ProfileSettings, type Profile } from '../shell/LocalProfile';
import {
  palettes,
  materialOptions,
  isWindowMaterial,
  type useWindowMaterial,
} from '../shell/material';
import {
  defaults,
  folderDefaultsKey,
  validFolderPreferences,
  type FolderPreferences,
} from '../features/explorer-model';
import { useStoredState } from '../hooks/useStoredState';
import { usePhotoPreferences } from './photo-preferences';
import { useScanPreferences } from './scan-preferences';
import type { WorkspaceLayout } from '../shell/layouts';
import type { Command } from '../shell/commands';

type SectionId =
  | 'all'
  | 'profile'
  | 'appearance'
  | 'explorer'
  | 'photography'
  | 'workspace'
  | 'storage'
  | 'activity'
  | 'shortcuts'
  | 'privacy'
  | 'developer';
type Category = { id: SectionId; label: string; icon: IconName; keywords: string };
const macLabels: Record<SectionId, string> = {
  all: 'All',
  profile: 'Profile',
  appearance: 'Appearance',
  explorer: 'Explorer',
  photography: 'Photos',
  workspace: 'Layouts',
  storage: 'Storage',
  activity: 'Activity',
  shortcuts: 'Shortcuts',
  privacy: 'Privacy',
  developer: 'Developer',
};
const categories: Category[] = [
  { id: 'all', label: 'All settings', icon: 'sliders', keywords: '' },
  {
    id: 'profile',
    label: 'Local profile',
    icon: 'home',
    keywords: 'general avatar display name account credits',
  },
  {
    id: 'appearance',
    label: 'Appearance',
    icon: 'desktop',
    keywords:
      'theme light dark system compact comfortable density window style glass frosted solid palette color tint ocean sage violet graphite rose transparency motion animations transitions contrast color reduce',
  },
  {
    id: 'explorer',
    label: 'Explorer & Gallery',
    icon: 'folder',
    keywords:
      'new pane defaults view details list grid gallery column sort name size date created modified hidden files extensions folders first descending',
  },
  {
    id: 'photography',
    label: 'Photography',
    icon: 'image',
    keywords: 'raw jpeg pair thumbnail size photograph',
  },
  {
    id: 'workspace',
    label: 'Workspace & layouts',
    icon: 'split',
    keywords:
      'sidebar inspector preview panel width reset default split tabs workspace navigation sidebar collapsed rail',
  },
  {
    id: 'storage',
    label: 'Storage & cleanup',
    icon: 'storage',
    keywords:
      'disk analysis conservative scan exclusions skip system folders caches generated dependencies protection cleanup',
  },
  {
    id: 'activity',
    label: 'System Activity',
    icon: 'gauge',
    keywords:
      'refresh sampling interval background monitor history retention notifications tasks processes protection safety confirmation force quit',
  },
  {
    id: 'shortcuts',
    label: 'Keyboard shortcuts',
    icon: 'menu',
    keywords:
      'keyboard command control key shortcuts tab search focus address back forward quit refresh activity',
  },
  {
    id: 'privacy',
    label: 'Privacy & safety',
    icon: 'inspect',
    keywords:
      'local files privacy system protected trash deletion permission security activity background tasks',
  },
  {
    id: 'developer',
    label: 'Developer tools',
    icon: 'activity',
    keywords: 'diagnostic specimens synthetic rendering',
  },
];
type ResetId = 'appearance' | 'explorer' | 'photography' | 'workspace' | 'storage';
const resetMessages: Record<ResetId, string> = {
  appearance:
    'Restore System appearance, Compact density, Liquid Glass-inspired window style and default colors and visual effects.',
  explorer:
    'Restore defaults for new panes. Existing tab sessions and saved folder preferences will remain unchanged.',
  photography:
    'Restore RAW + JPEG pairing and the default thumbnail size. Albums, ratings and file metadata will remain unchanged.',
  workspace:
    'Restore default sidebar and inspector dimensions, expanded sidebar and single-pane mode. Tabs and folder histories remain.',
  storage:
    'Restore the default disk-analysis mode and remove custom exclusion names. Built-in cleanup safeguards remain enabled.',
};

function Section({
  heading: Heading = 'h2',
  title,
  id,
  description,
  children,
  reset,
}: {
  title: string;
  id: SectionId;
  heading?: 'h1' | 'h2';
  description?: string | undefined;
  children: ReactNode;
  reset?: () => void;
}) {
  return (
    <section className="desktop-settings-section" aria-labelledby={'settings-heading-' + id}>
      <div className="settings-section-head">
        <div>
          <Heading id={'settings-heading-' + id}>{title}</Heading>
          {description && <p>{description}</p>}
        </div>
        {reset && (
          <Button onClick={reset} aria-label={'Reset ' + title}>
            Reset defaults
          </Button>
        )}
      </div>
      {children}
    </section>
  );
}

export function DesktopSettings({
  profile,
  changeProfile,
  material,
  layout,
  updatePanels,
  restoreLayout,
  commands,
  platform,
  openActivity,
  developerTools,
}: {
  profile: Profile;
  changeProfile: (value: Profile) => void;
  material: ReturnType<typeof useWindowMaterial>;
  layout: WorkspaceLayout;
  updatePanels: (
    patch: Partial<
      Pick<WorkspaceLayout, 'sidebarOpen' | 'previewOpen' | 'sidebarWidth' | 'previewWidth'>
    >,
  ) => void;
  restoreLayout: () => void;
  commands: Command[];
  platform: string;
  openActivity: () => void;
  developerTools?: ReactNode;
}) {
  const [category, setCategory] = useState<SectionId>('all');
  const [query, setQuery] = useState('');
  const [reset, setReset] = useState<ResetId>();
  const [notice, setNotice] = useState('');
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (content.current) content.current.scrollTop = 0;
  }, [category, query]);
  const [folder, setFolder] = useStoredState(folderDefaultsKey, defaults, validFolderPreferences);
  const photo = usePhotoPreferences();
  const scan = useScanPreferences();
  const visible = categories.filter((c) => c.id !== 'developer' || developerTools);
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matching = visible.filter(
    (c) =>
      c.id !== 'all' &&
      (terms.length
        ? terms.every((term) => (c.label + ' ' + c.keywords).toLowerCase().includes(term))
        : category === 'all' || c.id === category),
  );
  const singlePage = material.mac && category !== 'all' && !terms.length;
  const heading = singlePage ? 'h1' : 'h2';
  const selected = (id: SectionId) => matching.some((c) => c.id === id);
  const changeFolder = (patch: Partial<FolderPreferences>) =>
    setFolder((old) => ({ ...old, ...patch }));
  const confirmReset = () => {
    if (!reset) return;
    if (reset === 'appearance') {
      resetAppearance();
      material.setPreference('glass');
      material.setReduce(false);
      if (material.mac) {
        material.setReduceMotion(false);
        material.setPalette('System');
        material.setTint(true);
      }
    }
    if (reset === 'explorer') setFolder(defaults);
    if (reset === 'photography') {
      photo.pair(true);
      photo.resize(190);
    }
    if (reset === 'workspace') {
      restoreLayout();
    }
    if (reset === 'storage') {
      scan.setConservative(false);
      scan.setExcluded('');
    }
    setNotice('Defaults restored for ' + visible.find((c) => c.id === reset)!.label + '.');
    setReset(undefined);
  };
  const resetButton = (
    <Button variant="primary" onClick={confirmReset}>
      Restore defaults
    </Button>
  );
  return (
    <div className="desktop-settings">
      <aside className="settings-navigation" aria-label="Settings categories">
        <SearchField
          id="search"
          label="Search settings"
          placeholder="Search settings"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setNotice('');
          }}
          maxLength={120}
        />
        <nav aria-label="Settings sections">
          {visible.map((c) => (
            <button
              key={c.id}
              aria-label={c.label}
              aria-current={!terms.length && category === c.id ? 'page' : undefined}
              onClick={() => {
                setCategory(c.id);
                setQuery('');
                setNotice('');
              }}
            >
              <Icon name={c.icon} />
              <span>{material.mac ? macLabels[c.id] : c.label}</span>
            </button>
          ))}
        </nav>
      </aside>
      <div ref={content} className="settings-content" tabIndex={-1}>
        {!singlePage && (
          <header className="settings-page-heading">
            <h1>
              {terms.length ? 'Search results' : visible.find((c) => c.id === category)?.label}
            </h1>
            <p>
              {terms.length
                ? matching.length + ' matching ' + (matching.length === 1 ? 'section' : 'sections')
                : 'Preferences are saved on this device.'}
            </p>
          </header>
        )}
        {notice && (
          <p role="status" className="settings-notice">
            {notice}
          </p>
        )}
        {!matching.length && (
          <div className="empty-state">
            <Icon name="search" />
            <h2>No matching settings</h2>
            <Button
              onClick={() => {
                setQuery('');
                setCategory('all');
              }}
            >
              Show all settings
            </Button>
          </div>
        )}
        {selected('profile') && (
          <div className="desktop-settings-section">
            <ProfileSettings heading={heading} profile={profile} change={changeProfile} />
          </div>
        )}
        {selected('appearance') && (
          <Section
            heading={heading}
            id="appearance"
            description={singlePage ? 'Preferences are saved on this device.' : undefined}
            title="Appearance"
            reset={() => setReset('appearance')}
          >
            <div className="settings-material-controls">
              <AppearanceControls />
              {material.mac && (
                <>
                  <strong>Color theme</strong>
                  <div
                    className="material-samples palette-samples"
                    role="group"
                    aria-label="Color theme"
                  >
                    {palettes.map((name) => (
                      <button
                        key={name}
                        type="button"
                        data-sample="palette"
                        data-palette={name}
                        aria-pressed={material.palette === name}
                        onClick={() => material.setPalette(name)}
                      >
                        <span className="mini-window" aria-hidden="true">
                          <span />
                        </span>
                        {name}
                      </button>
                    ))}
                  </div>
                  <Checkbox
                    label="Window tint"
                    checked={material.tint}
                    onChange={(event) => material.setTint(event.target.checked)}
                  />
                  <strong>Window material</strong>
                </>
              )}
              {material.mac && (
                <div className="material-samples" role="group" aria-label="Surface previews">
                  {materialOptions
                    .filter((style) => style.value !== 'system')
                    .map((style) => (
                      <button
                        type="button"
                        key={style.value}
                        data-sample={style.value}
                        aria-pressed={material.preference === style.value}
                        onClick={() => material.setPreference(style.value)}
                      >
                        <span className="mini-window" aria-hidden="true">
                          <span />
                        </span>
                        {style.value === 'glass'
                          ? 'Liquid Glass'
                          : style.value === 'frosted'
                            ? 'Frosted'
                            : style.label}
                      </button>
                    ))}
                </div>
              )}
              <Select
                label="Window style"
                value={material.preference}
                onChange={(e) => {
                  if (isWindowMaterial(e.target.value)) material.setPreference(e.target.value);
                }}
              >
                {materialOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
              <Checkbox
                label="Reduce transparency"
                checked={material.reduce}
                onChange={(e) => material.setReduce(e.target.checked)}
              />
              {material.mac && (
                <Checkbox
                  label="Reduce motion"
                  checked={material.reduceMotion}
                  onChange={(e) => material.setReduceMotion(e.target.checked)}
                />
              )}
            </div>
            {material.preference !== 'solid' &&
              (material.reduce || material.systemReduce || !material.supported) && (
                <p role="status">
                  Solid surfaces are active{' '}
                  {material.reduce
                    ? 'because Reduce transparency is enabled.'
                    : material.systemReduce
                      ? 'because of system accessibility settings.'
                      : 'because this renderer does not support the required effects.'}
                </p>
              )}
          </Section>
        )}
        {selected('explorer') && (
          <Section
            heading={heading}
            id="explorer"
            title="Explorer & Gallery"
            description="Defaults for new panes without saved folder preferences. Existing sessions and folder overrides take precedence."
            reset={() => setReset('explorer')}
          >
            <div className="settings-material-controls">
              <Select
                label="Default view"
                value={folder.view}
                onChange={(e) =>
                  changeFolder({ view: e.target.value as FolderPreferences['view'] })
                }
              >
                {['details', 'list', 'grid', 'compact', 'columns', 'gallery'].map((value) => (
                  <option key={value} value={value}>
                    {value[0]!.toUpperCase() + value.slice(1)}
                  </option>
                ))}
              </Select>
              <Select
                label="Default sort"
                value={folder.sort}
                onChange={(e) => changeFolder({ sort: e.target.value })}
              >
                {Object.entries({
                  name: 'Name',
                  kind: 'Type',
                  size: 'Size',
                  created: 'Date created',
                  modified: 'Date modified',
                  extension: 'Extension',
                  permissions: 'Permissions',
                }).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </Select>
              <Checkbox
                label="Descending sort"
                checked={folder.descending}
                onChange={(e) => changeFolder({ descending: e.target.checked })}
              />
              <Checkbox
                label="Show hidden files"
                checked={folder.hidden}
                onChange={(e) => changeFolder({ hidden: e.target.checked })}
              />
              <Checkbox
                label="Show file extensions"
                checked={folder.extensions}
                onChange={(e) => changeFolder({ extensions: e.target.checked })}
              />
              <Checkbox
                label="Folders first"
                checked={folder.foldersFirst}
                onChange={(e) => changeFolder({ foldersFirst: e.target.checked })}
              />
            </div>
          </Section>
        )}
        {selected('photography') && (
          <Section
            heading={heading}
            id="photography"
            title="Photography"
            description="Applies when opening the Photography workspace."
            reset={() => setReset('photography')}
          >
            <div className="settings-material-controls">
              <Checkbox
                label="Pair RAW and JPEG files"
                checked={photo.paired}
                onChange={(e) => photo.pair(e.target.checked)}
              />
              <Slider
                label="Photo thumbnail size"
                min={130}
                max={320}
                step={10}
                value={photo.size}
                onChange={(e) => photo.resize(Number(e.target.value))}
              />
              <output>{photo.size} px</output>
            </div>
          </Section>
        )}
        {selected('workspace') && (
          <Section
            heading={heading}
            id="workspace"
            title="Workspace & layouts"
            description="Navigation stays on the left. Collapsing the sidebar keeps an icon rail accessible. Panel preferences apply to Explorer and Gallery."
            reset={() => setReset('workspace')}
          >
            <div className="settings-material-controls">
              <Checkbox
                label="Show sidebar in file workspaces"
                checked={layout.sidebarOpen}
                onChange={(e) => updatePanels({ sidebarOpen: e.target.checked })}
              />
              <Checkbox
                label="Show inspector in file workspaces"
                checked={layout.previewOpen}
                onChange={(e) => updatePanels({ previewOpen: e.target.checked })}
              />
              <Slider
                label="Sidebar width"
                min={140}
                max={360}
                step={10}
                value={layout.sidebarWidth}
                onChange={(e) => updatePanels({ sidebarWidth: Number(e.target.value) })}
              />
              <output>{layout.sidebarWidth} px</output>
              <Slider
                label="Inspector width"
                min={180}
                max={400}
                step={10}
                value={layout.previewWidth}
                onChange={(e) => updatePanels({ previewWidth: Number(e.target.value) })}
              />
              <output>{layout.previewWidth} px</output>
            </div>
          </Section>
        )}
        {selected('storage') && (
          <Section
            heading={heading}
            id="storage"
            title="Storage & cleanup"
            description="These settings apply to future disk-analysis scans, not a running scan."
            reset={() => setReset('storage')}
          >
            <Checkbox
              label="Conservative disk analysis"
              checked={scan.conservative}
              onChange={(e) => scan.setConservative(e.target.checked)}
            />
            <p>
              Skip system folders, caches, app bundles and generated dependencies during disk
              analysis.
            </p>
            <ScanExclusionsEditor value={scan.excluded} change={scan.setExcluded} />
            <p>Cleanup protection stays enabled regardless of these choices.</p>
          </Section>
        )}
        {selected('activity') && (
          <Section heading={heading} id="activity" title="System Activity">
            <ActivitySettings />
          </Section>
        )}
        {selected('shortcuts') && (
          <Section
            heading={heading}
            id="shortcuts"
            title="Keyboard shortcuts"
            description="Application commands use the native platform modifier."
          >
            <p>
              In System Activity, use Left and Right to switch tabs. Search focuses the current
              filter and Refresh runs the available refresh or sample action. Enter opens details
              and Escape closes them.
            </p>
            <dl className="settings-shortcuts">
              {commands
                .filter((c) => c.shortcut)
                .map((c) => (
                  <div key={c.id}>
                    <dt>{c.label}</dt>
                    <dd>
                      <kbd>
                        {c
                          .shortcut!.replace('Mod+', platform === 'windows' ? 'Ctrl+' : '⌘')
                          .replace('Alt+', platform === 'windows' ? 'Alt+' : '⌥')
                          .replace('Shift+', platform === 'windows' ? 'Shift+' : '⇧')}
                      </kbd>
                    </dd>
                  </div>
                ))}
            </dl>
          </Section>
        )}
        {selected('privacy') && (
          <Section heading={heading} id="privacy" title="Privacy & safety">
            <p>
              File browsing and analysis run locally. Files are not uploaded by this application.
              Native permissions and protected system locations are enforced by Rust.
            </p>
            <p>
              Cleanup never runs automatically. Review and confirm file operations; protected
              objects cannot be force-deleted.
            </p>
            <Button onClick={openActivity}>Open background activity</Button>
          </Section>
        )}
        {selected('developer') && (
          <Section heading={heading} id="developer" title="Developer tools">
            {developerTools}
          </Section>
        )}
      </div>
      <Dialog
        actions={material.mac && resetButton}
        open={!!reset}
        title="Restore defaults?"
        onClose={() => setReset(undefined)}
      >
        <p>{reset && resetMessages[reset]}</p>
        {!material.mac && resetButton}
      </Dialog>
    </div>
  );
}
