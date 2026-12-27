import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PreviewView } from '@explorer/contracts';
import { Icon, IconButton } from '@explorer/ui';

// A bounded lexical pass. Tokens are React text nodes, including markup and string literals.
const keywords = new Set(
  'fn let mut pub enum impl struct trait mod use match const function return async await class interface type export import from var new if else for while in of try catch throw def with as self true false null none and or not select update delete insert into create table where group order by join on values set limit'.split(
    ' ',
  ),
);
function highlight(value: string, language: string) {
  const pieces: ReactNode[] = [];
  const tokens =
    /(?:\/\/|#|--)[^\n]*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|<\/?[\w:-]+|\b[\w-]{1,128}(?=\s*[:=])|\b\d+(?:\.\d+)?\b|\b[a-zA-Z_]\w*\b/g;
  let at = 0;
  for (const match of value.matchAll(tokens)) {
    if (pieces.length >= 600) break;
    const token = match[0],
      lower = token.toLowerCase();
    const comment =
      token.startsWith('//') ||
      (token.startsWith('#') && language !== 'css') ||
      (language === 'sql' && token.startsWith('--'));
    const type = comment
      ? 'comment'
      : /^['"]/.test(token)
        ? 'string'
        : /^\d/.test(token)
          ? 'number'
          : token.startsWith('<') ||
              keywords.has(lower) ||
              /^[\s]*[:=]/.test(
                value.slice(match.index + token.length, match.index + token.length + 32),
              )
            ? 'keyword'
            : '';
    if (!type) continue;
    pieces.push(
      value.slice(at, match.index),
      <span className={'syntax-' + type} key={match.index}>
        {token}
      </span>,
    );
    at = match.index + token.length;
  }
  pieces.push(value.slice(at));
  return pieces;
}

const CHARS = 8192,
  ROWS = 10;
export function DocumentView({
  view,
  zoom,
  tools,
}: {
  view: PreviewView;
  zoom: number;
  tools?: ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [match, setMatch] = useState(0);
  const [page, setPage] = useState(0);
  const body = useRef<HTMLDivElement>(null);
  const text = view.text ?? '',
    rows = view.rows;
  const hits = useMemo(() => {
    const result: { row: number; column: number; at: number }[] = [];
    if (!query) return result;
    const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu');
    function scan(value: string, row: number, column: number) {
      for (const m of value.matchAll(pattern)) {
        result.push({ row, column, at: m.index });
        if (result.length === 1000) break;
      }
    }
    if (rows) {
      for (let r = 0; r < rows.length && result.length < 1000; r++) {
        const cells = rows[r]!;
        for (let c = 0; c < cells.length && result.length < 1000; c++) scan(cells[c]!, r, c);
      }
    } else scan(text, 0, 0);
    return result;
  }, [query, rows, text]);
  const current = hits[match];
  const activePage = current
    ? Math.floor((rows ? current.row : current.at) / (rows ? ROWS : CHARS))
    : page;
  const pages = Math.ceil(rows ? rows.length / ROWS : text.length / CHARS);
  useEffect(() => {
    const container = body.current;
    if (!container) return;
    container.scrollTop = 0;
    container.scrollLeft = 0;
    container.querySelector('mark')?.scrollIntoView?.({ block: 'center', inline: 'nearest' });
  }, [current, activePage]);
  const step = (delta: number) => {
    if (hits.length) setMatch((match + delta + hits.length) % hits.length);
  };
  const selectPage = (delta: number) => {
    setQuery('');
    setMatch(0);
    setPage(activePage + delta);
  };
  const render = (value: string, at?: number) => {
    const format = (part: string) =>
      view.kind === 'code' ? highlight(part, view.extension) : part;
    if (at === undefined) return format(value);
    return (
      <>
        {format(value.slice(0, at))}
        <mark aria-current="true">{value.slice(at, at + query.length)}</mark>
        {format(value.slice(at + query.length))}
      </>
    );
  };
  const start = activePage * CHARS;
  const rowStart = activePage * ROWS;
  const find = view.searchable && (
    <div className="preview-tools preview-find">
      {tools && <Icon name="search" />}
      <input
        type="search"
        placeholder="Find in preview"
        aria-label="Find in preview"
        maxLength={128}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setMatch(0);
          setPage(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            step(e.shiftKey ? -1 : 1);
          }
        }}
      />
      {query && (
        <>
          <span role="status">
            {hits.length
              ? `${match + 1} / ${hits.length}${hits.length === 1000 ? '+' : ''}`
              : 'No matches'}
          </span>
          <IconButton label="Previous match" disabled={!hits.length} onClick={() => step(-1)}>
            <Icon name="up" />
          </IconButton>
          <IconButton label="Next match" disabled={!hits.length} onClick={() => step(1)}>
            <Icon name="down" />
          </IconButton>
        </>
      )}
    </div>
  );
  return (
    <>
      {tools ? (
        <div className="preview-command-row">
          {tools}
          {find}
        </div>
      ) : (
        find
      )}
      <div
        ref={body}
        className="preview-viewport preview-paper"
        tabIndex={0}
        style={{ fontSize: (13 * zoom) / 100 }}
      >
        {rows?.length ? (
          <table aria-label="Spreadsheet preview">
            <tbody>
              {rows.slice(rowStart, rowStart + ROWS).map((row, i) => (
                <tr key={i}>
                  <th scope="row">{rowStart + i + 1}</th>
                  {row.map((cell, j) => (
                    <td key={j}>
                      {render(
                        cell,
                        current?.row === rowStart + i && current.column === j
                          ? current.at
                          : undefined,
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : text ? (
          <pre className={view.kind === 'code' ? 'preview-source' : ''}>
            {render(
              text.slice(start, Math.max(start + CHARS, (current?.at ?? 0) + query.length)),
              current ? current.at - start : undefined,
            )}
          </pre>
        ) : (
          <p>No readable text.</p>
        )}
      </div>
      {pages > 1 && (
        <div className="preview-tools">
          <IconButton
            label="Previous section"
            disabled={!activePage}
            onClick={() => selectPage(-1)}
          >
            <Icon name="back" />
          </IconButton>
          <span>
            Section {activePage + 1} / {pages}
          </span>
          <IconButton
            label="Next section"
            disabled={activePage + 1 === pages}
            onClick={() => selectPage(1)}
          >
            <Icon name="forward" />
          </IconButton>
        </div>
      )}
    </>
  );
}
