import { describe, expect, it } from 'vitest';
import { popupPosition } from './popover-position';

describe('desktop popup placement', () => {
  it('anchors a popup below the toolbar without leaving the viewport', () => {
    expect(
      popupPosition({ left: 970, right: 1010, top: 50, bottom: 80 }, 320, 400, 1024, 768),
    ).toEqual({ left: 690, top: 86, maxHeight: 674 });
  });

  it('opens above a low trigger and caps a tall popup', () => {
    expect(
      popupPosition({ left: 4, right: 44, top: 310, bottom: 340 }, 280, 600, 320, 400),
    ).toEqual({ left: 8, top: 8, maxHeight: 296 });
  });

  it('clamps a right-click near the bottom-right corner', () => {
    const result = popupPosition(
      { left: 300, right: 520, top: 380, bottom: 380 },
      220,
      160,
      320,
      400,
    );
    expect(result.left).toBe(92);
    expect(result.top).toBe(214);
  });
});
