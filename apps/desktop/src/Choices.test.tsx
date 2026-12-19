import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FilterChip, SegmentedControl, StatusBadge } from '@explorer/ui';

describe('desktop choice primitives', () => {
  it('exposes a single selected option and preserves disabled choices', () => {
    function Fixture() {
      const [value, setValue] = useState<'list' | 'grid' | 'gallery'>('list');
      return (
        <SegmentedControl
          label="View mode"
          options={[
            { value: 'list', label: 'List' },
            { value: 'grid', label: 'Grid' },
            { value: 'gallery', label: 'Gallery', disabled: true },
          ]}
          value={value}
          onChange={setValue}
        />
      );
    }
    render(<Fixture />);
    expect(screen.getByRole('group', { name: 'View mode' })).toBeVisible();
    expect(screen.getByRole('radio', { name: 'List' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Grid' }));
    expect(screen.getByRole('radio', { name: 'Grid' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'List' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Gallery' })).toBeDisabled();
  });

  it('removes a filter through a labeled action and keeps badges passive', () => {
    const remove = vi.fn();
    render(
      <>
        <FilterChip label="Images" onRemove={remove} />
        <FilterChip label="Hidden" onRemove={remove} disabled />
        <StatusBadge tone="warning">Review required</StatusBadge>
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter: Images' }));
    expect(remove).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Remove filter: Hidden' })).toBeDisabled();
    expect(screen.getByText('Review required')).toHaveAttribute('data-tone', 'warning');
  });
});
