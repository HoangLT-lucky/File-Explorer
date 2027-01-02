import { act, render, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { applicationIcon } from '../gateway';
import { ApplicationIcon } from './ApplicationIcon';
import { ApplicationIcons } from './application-icons';

vi.mock('../gateway', () => ({ applicationIcon: vi.fn() }));

it('shares a read and never shows a late icon for a different or unmatched process', async () => {
  const calls = vi.mocked(applicationIcon).mockReset();
  let finish!: (src: string) => void;
  calls
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValueOnce('data:image/png;base64,second');
  const view = render(
    <>
      <ApplicationIcon appKey="first" />
      <ApplicationIcon appKey="first" large />
    </>,
  );
  expect(calls).toHaveBeenCalledTimes(1);
  view.rerender(<ApplicationIcon appKey="second" process />);
  await waitFor(() =>
    expect(view.container.querySelector('img')).toHaveAttribute(
      'src',
      'data:image/png;base64,second',
    ),
  );
  await act(async () => finish('data:image/png;base64,first'));
  expect(view.container.querySelector('img')).toHaveAttribute(
    'src',
    'data:image/png;base64,second',
  );
  view.rerender(<ApplicationIcon appKey={null} process />);
  expect(view.container.querySelector('img')).toBeNull();
  expect(view.container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  expect(calls).toHaveBeenCalledTimes(2);
});

it('limits reads to two and drops queued work after departure', async () => {
  const cache = new ApplicationIcons();
  const calls = vi.mocked(applicationIcon).mockReset();
  let finish!: (src: string) => void;
  calls
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValue('icon');
  const done = vi.fn();
  cache.subscribe('a', done);
  cache.subscribe('b', done);
  cache.subscribe('c', done)?.();
  cache.subscribe('d', done);
  expect(calls).toHaveBeenCalledTimes(2);
  finish('icon');
  await waitFor(() => expect(done).toHaveBeenCalledTimes(3));
  expect(calls.mock.calls.flat()).toEqual(['a', 'b', 'd']);
});

it('allows retries after failure and evicts the least recently used artwork by count and size', async () => {
  const cache = new ApplicationIcons();
  const calls = vi
    .mocked(applicationIcon)
    .mockReset()
    .mockRejectedValueOnce(new Error('Busy'))
    .mockResolvedValue('icon');
  const load = (id: number) =>
    new Promise<string>((resolve) => cache.subscribe(String(id), resolve));
  cache.subscribe('0', vi.fn());
  await Promise.resolve();
  for (let i = 0; i < 64; i++) await load(i);
  await load(0);
  expect(calls).toHaveBeenCalledTimes(65);
  await load(64);
  await load(1);
  expect(calls).toHaveBeenCalledTimes(67);
  calls.mockResolvedValue('x'.repeat(512 * 1024));
  for (let i = 65; i < 74; i++) await load(i);
  await load(65);
  expect(calls).toHaveBeenCalledTimes(77);
});
