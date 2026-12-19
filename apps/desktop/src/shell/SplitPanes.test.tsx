import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { SplitPanes } from './SplitPanes';

function Fixture({ split }: { split: 'horizontal' | 'vertical' | 'none' }) {
  const [ratio, setRatio] = useState(50);
  return (
    <SplitPanes
      split={split}
      ratio={ratio}
      resize={setRatio}
      first={<div>First</div>}
      second={<div>Second</div>}
    />
  );
}
describe('split pane layout', () => {
  it('supports bounded keyboard resizing and reset', () => {
    render(<Fixture split="vertical" />);
    const handle = screen.getByRole('separator', { name: 'Resize split panes' });
    expect(handle).toHaveAttribute('aria-orientation', 'vertical');
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(handle).toHaveAttribute('aria-valuenow', '55');
    fireEvent.keyDown(handle, { key: 'End' });
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(handle).toHaveAttribute('aria-valuenow', '75');
    fireEvent.keyDown(handle, { key: 'Home' });
    expect(handle).toHaveAttribute('aria-valuenow', '25');
    fireEvent.doubleClick(handle);
    expect(handle).toHaveAttribute('aria-valuenow', '50');
  });
  it('uses vertical keyboard movement for stacked panes and hides the separator in single pane mode', () => {
    const { rerender } = render(<Fixture split="horizontal" />);
    const handle = screen.getByRole('separator', { name: 'Resize split panes' });
    expect(handle).toHaveAttribute('aria-orientation', 'horizontal');
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    expect(handle).toHaveAttribute('aria-valuenow', '55');
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(handle).toHaveAttribute('aria-valuenow', '55');
    rerender(<Fixture split="none" />);
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
    expect(screen.queryByText('Second')).not.toBeInTheDocument();
  });
});
