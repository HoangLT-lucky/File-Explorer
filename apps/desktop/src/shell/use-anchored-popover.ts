import { useEffect, useRef } from 'react';
import { positionPopover } from './popover-position';

export function useAnchoredPopover() {
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const position = () => {
    const panel = popup.current;
    const button = trigger.current;
    if (panel?.matches(':popover-open') && button)
      positionPopover(panel, button.getBoundingClientRect());
  };
  useEffect(() => {
    const reposition = () => {
      const panel = popup.current;
      const button = trigger.current;
      if (!panel?.matches(':popover-open') || !button) return;
      const rect = button.getBoundingClientRect();
      if (
        rect.bottom <= 0 ||
        rect.top >= innerHeight ||
        rect.right <= 0 ||
        rect.left >= innerWidth
      ) {
        panel.hidePopover();
        return;
      }
      positionPopover(panel, rect);
    };
    window.addEventListener('resize', reposition);
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && popup.current?.contains(event.target)) return;
      reposition();
    };
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, []);
  return { trigger, popup, position };
}
