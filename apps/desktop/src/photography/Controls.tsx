import { useRef, useState } from 'react';
import { colors, labels, type Field, type Rules, type Mark, type Capture } from './model';
import { exportPhotoXmp } from '../gateway';
import { materialPlatform } from '../shell/material';
import { readXmp } from './xmp';

export function Marks({
  mark,
  apply,
  disabled = false,
}: {
  mark: Mark;
  apply: (patch: Partial<Mark>) => void;
  disabled?: boolean;
}) {
  const mac = materialPlatform(navigator.platform) === 'mac';
  return (
    <fieldset className="ph-marks" aria-label="Culling marks" disabled={disabled}>
      <div className="ph-stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            title={n + ' stars'}
            aria-label={n + ' stars'}
            aria-pressed={mark.rating >= n}
            onClick={() => apply({ rating: n })}
          >
            {mac && mark.rating < n ? '☆' : '★'}
          </button>
        ))}
        <button
          title="Clear rating (0)"
          aria-label="Clear rating"
          onClick={() => apply({ rating: 0 })}
        >
          ×
        </button>
      </div>
      <div>
        {(['Pick', 'Reject', ''] as const).map((flag, i) => (
          <button
            key={flag}
            aria-pressed={mark.flag === flag}
            title={['Pick (P)', 'Reject (X)', 'Clear flag (U)'][i]}
            onClick={() => apply({ flag })}
          >
            {flag || 'Unflag'}
          </button>
        ))}
      </div>
      <div>
        {colors.map((color, i) => (
          <button
            key={color}
            title={color + ' (' + (i === 4 ? 'V' : i + 6) + ')'}
            aria-label={color + ' label'}
            aria-pressed={color === mark.color}
            onClick={() => apply({ color })}
          >
            <span className={'ph-dot ' + color} />
          </button>
        ))}
        <button
          aria-label="Clear color label"
          title="Clear color label (B)"
          onClick={() => apply({ color: '' })}
        >
          ×
        </button>
      </div>
    </fieldset>
  );
}

const collator = new Intl.Collator(undefined, { numeric: true });
function FilterField({
  label,
  value,
  options,
  select,
}: {
  label: string;
  value: string;
  options: string[];
  select: (value: string) => void;
}) {
  const [query, setQuery] = useState('');
  const choices =
    options.length > 128
      ? options.filter((v) => v.toLowerCase().includes(query.toLowerCase())).slice(0, 128)
      : options;
  if (value && !choices.includes(value)) choices.unshift(value);
  return (
    <div>
      {options.length > 128 && (
        <input
          aria-label={'Find ' + label}
          placeholder={'Find ' + label}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      <label>
        {label}
        <select value={value} onChange={(e) => select(e.target.value)}>
          <option value="">Any</option>
          {choices.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function Filters({
  rules,
  change,
  formats,
  metadata,
}: {
  rules: Rules;
  change: (next: Rules) => void;
  formats: string[];
  metadata: Map<number, Capture | null>;
}) {
  const options = (key: Field) => {
    switch (key) {
      case 'format':
        return [...new Set(['RAW', ...formats])];
      case 'rating':
        return ['0', '1', '2', '3', '4', '5', '1+', '2+', '3+', '4+'];
      case 'color':
        return [...colors, 'None'];
      case 'flag':
        return ['Pick', 'Reject', 'None'];
      case 'orientation':
        return ['Landscape', 'Portrait', 'Square'];
      default:
        return [...new Set([...metadata.values()].map((v) => v?.[key] || '').filter(Boolean))].sort(
          collator.compare,
        );
    }
  };
  return (
    <div className="ph-filters">
      {(Object.keys(labels) as Field[]).map((key) => (
        <FilterField
          key={key}
          label={labels[key]}
          value={rules[key] || ''}
          options={options(key)}
          select={(value) => change({ ...rules, [key]: value })}
        />
      ))}
      <button onClick={() => change({})}>Clear filters</button>
    </div>
  );
}

export function Sidecar({
  snapshot,
  index,
  saving,
  mark,
  apply,
  report,
}: {
  snapshot: string;
  index: number;
  saving: boolean;
  mark: Mark;
  apply: (patch: Partial<Mark>) => void;
  report: (message: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="ph-actions">
      <input
        hidden
        ref={ref}
        type="file"
        accept=".xmp"
        aria-label="Choose XMP sidecar"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          try {
            if (file.size > 262144 || !file.name.toLowerCase().endsWith('.xmp')) throw new Error();
            apply(readXmp(await file.text()));
            report('');
          } catch {
            report('No readable marks. Choose a valid XMP file up to 256 KiB.');
          }
        }}
      />
      <button onClick={() => ref.current?.click()}>Import XMP</button>
      <button
        title="Create a new .xmp beside this photo. Existing files are never replaced."
        disabled={saving}
        onClick={() => {
          void exportPhotoXmp(snapshot, index, mark)
            .then(() => report('XMP created beside the photo.'))
            .catch(() =>
              report(
                'Could not create XMP. Check for an existing sidecar, a changed source, or a read-only folder.',
              ),
            );
        }}
      >
        Export XMP
      </button>
    </div>
  );
}
