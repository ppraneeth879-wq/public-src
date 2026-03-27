import { useState } from 'react';
import { Icon } from '../icons';

export default function IDESearchPanel({ searchFiles, onFileOpen }) {
  const [query, setQuery] = useState('');
  const results = query.trim() ? (searchFiles?.(query) ?? []) : [];

  return (
    <div className="ide-explorer">
      <div className="ide-explorer-header"><span>SEARCH</span></div>
      <div className="ide-search-input-wrap">
        <Icon name="search" size={13} />
        <input
          className="ide-search-input"
          placeholder="Search in files…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        {query && (
          <button
            className="ide-search-clear"
            onClick={() => setQuery('')}
            title="Clear"
          >×</button>
        )}
      </div>

      {results.length > 0 && (
        <div className="ide-search-results">
          {results.map((r, i) => (
            <div
              key={i}
              className="ide-search-result"
              onClick={() => onFileOpen?.(r.file)}
            >
              <div className="ide-search-result-file">{r.file}</div>
              <div className="ide-search-result-line">
                <span className="ide-search-result-lineno">{r.line}</span>
                <span>{r.text}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {query.trim() && results.length === 0 && (
        <div className="ide-search-empty">No results for "{query}"</div>
      )}

      {!query && (
        <div className="ide-search-empty" style={{ marginTop: 16 }}>
          Type to search across all open files.
        </div>
      )}
    </div>
  );
}
