import { useId } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './Icon';

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  disabled?: boolean;
};

/** Native radio semantics provide mutually exclusive selection and arrow navigation. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset aria-label={label} className="ui-segmented" disabled={disabled}>
      {options.map((option) => (
        <label key={option.value} className="ui-segment">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            disabled={option.disabled}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Filters are actions, not tabs or status labels. */
export function FilterChip({
  label,
  onRemove,
  disabled = false,
}: {
  label: string;
  onRemove: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="ui-filter-chip"
      aria-label={`Remove filter: ${label}`}
      onClick={onRemove}
      disabled={disabled}
    >
      {label}
      <Icon name="close" />
    </button>
  );
}

/** Status is always represented in text; color is supplementary. */
export function StatusBadge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  children: ReactNode;
}) {
  return (
    <span className="ui-status-badge" data-tone={tone}>
      {children}
    </span>
  );
}
