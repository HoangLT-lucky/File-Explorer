import { useState } from 'react';
import {
  AppearanceControls,
  Checkbox,
  Radio,
  Slider,
  Switch,
  Select,
  Button,
  Icon,
} from '@explorer/ui';
export function SettingsWorkspace({ openComponents }: { openComponents: () => void }) {
  const [hidden, setHidden] = useState(false);
  const [extensions, setExtensions] = useState(true);
  const [preview, setPreview] = useState(true);
  const [size, setSize] = useState(160);
  const [startup, setStartup] = useState('restore');
  const [sort, setSort] = useState('name');
  return (
    <div className="settings-workspace">
      <div className="workspace-heading">
        <div>
          <div className="eyebrow">Preferences</div>
          <h1>Make space your own.</h1>
          <p>A focused workspace, tuned to the way you work.</p>
        </div>
      </div>
      <section>
        <h2>Appearance</h2>
        <p>Theme and density apply immediately and are saved on this device.</p>
        <div className="settings-appearance">
          <AppearanceControls />
        </div>
      </section>
      <section>
        <h2>Browsing</h2>
        <div className="preference-row">
          <div>
            <strong>Show file extensions</strong>
            <p>Keep file formats visible in every view.</p>
          </div>
          <Switch
            label="Show file extensions"
            checked={extensions}
            onChange={(e) => setExtensions(e.target.checked)}
          />
        </div>
        <div className="preference-row">
          <div>
            <strong>Hidden files</strong>
            <p>Include dotfiles and hidden system items.</p>
          </div>
          <Switch
            label="Show hidden files"
            checked={hidden}
            onChange={(e) => setHidden(e.target.checked)}
          />
        </div>
        <div className="preference-row">
          <div>
            <strong>Thumbnail size</strong>
            <p>Default size for the preview workspace.</p>
          </div>
          <Slider
            label="Size"
            min={120}
            max={240}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
          />
        </div>
        <div className="preference-row">
          <strong>Default sorting</strong>
          <Select label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="name">Name</option>
            <option value="date">Date modified</option>
          </Select>
        </div>
      </section>
      <section>
        <h2>Startup & preview</h2>
        <div className="settings-options">
          <Radio
            label="Restore previous workspace"
            name="startup"
            checked={startup === 'restore'}
            onChange={() => setStartup('restore')}
          />
          <Radio
            label="Open Home"
            name="startup"
            checked={startup === 'home'}
            onChange={() => setStartup('home')}
          />
          <Checkbox
            label="Show the inspector when selecting a file"
            checked={preview}
            onChange={(e) => setPreview(e.target.checked)}
          />
        </div>
        <p className="workspace-footnote">
          Browsing and startup controls are session-only design examples. Native behavior is
          unchanged.
        </p>
      </section>
      <Button onClick={openComponents}>
        <Icon name="grid" />
        Interaction specimens
      </Button>
    </div>
  );
}
