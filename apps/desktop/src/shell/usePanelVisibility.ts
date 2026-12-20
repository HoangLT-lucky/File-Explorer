import { useEffect, useState } from 'react';

// Keep transient drawers separate from saved panel dimensions and layout preferences.
export function usePanelVisibility(
  sidebarWidth: number,
  previewWidth: number,
  sidebarOpen: boolean,
  previewOpen: boolean,
  maximized: boolean,
) {
  const [width, setWidth] = useState(window.innerWidth);
  const [drawer, setDrawer] = useState<'sidebar' | 'preview'>();
  const small = width < 900;
  const floatingPreview = small || width - previewWidth - (sidebarOpen ? sidebarWidth : 50) < 490;
  useEffect(() => {
    const resize = () => {
      setWidth(window.innerWidth);
      setDrawer(undefined);
    };
    const dismiss = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !document.querySelector('dialog[open]')
      )
        setDrawer(undefined);
    };
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', dismiss);
    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', dismiss);
    };
  }, []);
  return {
    small,
    floatingPreview,
    sidebar: !maximized && (small ? drawer === 'sidebar' : sidebarOpen),
    preview: !maximized && (floatingPreview ? drawer === 'preview' : previewOpen),
    close: () => setDrawer(undefined),
    toggle: (side: 'sidebar' | 'preview') => setDrawer((old) => (old === side ? undefined : side)),
  };
}
