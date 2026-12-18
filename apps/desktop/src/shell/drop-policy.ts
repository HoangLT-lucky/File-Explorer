// Only this window's UI reorder gestures should reach drop handlers. In
// particular, do not let WebView2 or WKWebView navigate to a dropped file.
export function installDropPolicy(target: Window) {
  let reordering = false;
  target.addEventListener('dragstart', (event) => {
    reordering = !!event.dataTransfer?.types.some((type) =>
      [
        'application/x-explorer-tab',
        'application/x-explorer-column',
        'application/x-explorer-favorite',
      ].includes(type),
    );
  });
  target.addEventListener('dragend', () => {
    reordering = false;
  });
  function guard(event: DragEvent) {
    const allowed = reordering && !event.dataTransfer?.types.includes('Files');
    if (event.type === 'drop') reordering = false;
    if (allowed) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
  }
  target.addEventListener('dragover', guard, true);
  target.addEventListener('drop', guard, true);
}
