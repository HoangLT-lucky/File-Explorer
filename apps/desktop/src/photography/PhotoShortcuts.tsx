const groups = [
  {
    title: 'Browse & review',
    rows: [
      ['Browse photos', ['↑', '↓', '←', '→']],
      ['Extend selection', ['Shift', '↑↓←→']],
      ['First / last photo', ['Home', 'End']],
      ['Select all', ['⌘ / Ctrl', 'A']],
      ['Review', ['Space', 'Enter']],
      ['Compare', ['C']],
      ['Full screen', ['F']],
    ],
  },
  {
    title: 'Ratings & flags',
    rows: [
      ['Rating (0 clears)', ['0–5']],
      ['Pick', ['P']],
      ['Reject', ['X']],
      ['Clear flag', ['U']],
      ['Color label', ['6–9', 'V']],
      ['Clear color', ['B']],
    ],
  },
] as const;

export function PhotoShortcuts() {
  return (
    <details className="photo-shortcuts">
      <summary>Keyboard shortcuts</summary>
      {groups.map((group) => (
        <section key={group.title} aria-label={group.title} className="photo-shortcut-group">
          <h4>{group.title}</h4>
          <dl>
            {group.rows.map(([label, keys]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {keys.map((key) => (
                    <kbd key={key}>{key}</kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </details>
  );
}
