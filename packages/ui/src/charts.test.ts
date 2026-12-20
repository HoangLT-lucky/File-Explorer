import { createElement } from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { MetricBars, TrendChart } from './charts';
import { chartRuns } from './chart-model';

it('separates missing and interrupted readings rather than inventing history', () => {
  expect(
    chartRuns(
      [
        { at: 0, value: 0 },
        { at: 1, value: 4 },
        { at: 2, value: null },
        { at: 3, value: 5 },
        { at: 20, value: 7 },
      ],
      10,
    ),
  ).toEqual([
    [
      { at: 0, value: 0 },
      { at: 1, value: 4 },
    ],
    [{ at: 3, value: 5 }],
    [{ at: 20, value: 7 }],
  ]);
  expect(
    chartRuns(
      Array.from({ length: 100 }, (_, i) => ({ at: i, value: i })),
      10,
    )[0],
  ).toHaveLength(60);
});
it('renders accessible summaries and unavailable bar values without converting them into zero', () => {
  render(
    createElement(TrendChart, {
      label: 'CPU trend',
      series: [
        {
          label: 'CPU',
          tone: 'cpu',
          points: [
            { at: 1, value: 0 },
            { at: 2, value: 4 },
          ],
        },
      ],
      format: String,
      maximum: 100,
    }),
  );
  expect(screen.getByRole('img', { name: /CPU trend.*latest 4/ })).toBeVisible();
  render(
    createElement(MetricBars, {
      label: 'Rates',
      rows: [{ id: 'a', label: 'Unknown', value: null, tone: 'disk' }],
      format: String,
    }),
  );
  expect(screen.getByText('Unavailable')).toBeVisible();
});
