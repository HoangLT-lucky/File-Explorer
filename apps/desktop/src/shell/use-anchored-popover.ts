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
      if (panel?.matches(':popover-open') && button)
        positionPopover(panel, button.getBoundingClientRect());
    };
    window.addEventListener('resize', reposition);
    return () => window.removeEventListener('resize', reposition);
  }, []);
  return { trigger, popup, position };
}
