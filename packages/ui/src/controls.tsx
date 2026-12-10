import type { InputHTMLAttributes, SelectHTMLAttributes, ReactNode } from 'react';
import { Icon } from './Icon';
export function Checkbox({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="ui-check">
      <input {...props} type="checkbox" />
      <span>{label}</span>
    </label>
  );
}
export function Radio({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="ui-check">
      <input {...props} type="radio" />
      <span>{label}</span>
    </label>
  );
}
export function Switch({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="ui-switch">
      <input {...props} type="checkbox" role="switch" aria-label={label} />
      <span>{label}</span>
    </label>
  );
}
export function Slider({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="ui-slider">
      <span>{label}</span>
      <input {...props} type="range" aria-label={label} />
    </label>
  );
}
export function Select({
  label,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) {
  return (
    <label className="ui-select">
      <span>{label}</span>
      <span className="ui-select-control">
        <select {...props} aria-label={label}>
          {children}
        </select>
        <Icon name="down" />
      </span>
    </label>
  );
}
