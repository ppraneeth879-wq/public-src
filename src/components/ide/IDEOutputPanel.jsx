import { useEffect, useRef } from 'react';
import { Icon } from '../icons';

export default function IDEOutputPanel({ output, onClear, running }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [output]);

  return (
    <div className="ide-output-panel">
      <div className="ide-output-toolbar">
        <span className="ide-output-label">
          {running && <span className="ide-run-spinner" style={{ marginRight: 6 }} />}
          {running ? 'Running…' : output.length > 0 ? 'Output' : 'No output yet'}
        </span>
        {output.length > 0 && (
          <button className="ide-output-clear" onClick={onClear} title="Clear output">
            <Icon name="trash" size={13} />
            Clear
          </button>
        )}
      </div>
      <div className="ide-output-body">
        {output.length === 0 && !running ? (
          <div className="ide-output-empty">
            <span>Press ▶ Run or Ctrl+Enter to execute the active file.</span>
          </div>
        ) : (
          output.map((line, i) => (
            <div key={i} className={`ide-output-line${getLineClass(line)}`}>
              {line}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}

function getLineClass(line) {
  if (line.startsWith('❌') || line.includes('[stderr]')) return ' error';
  if (line.startsWith('✅')) return ' success';
  if (line.startsWith('▶') || line.startsWith('⚛') || line.startsWith('⏳')) return ' info';
  if (line.startsWith('  |') && line.includes('█')) return ' bar';
  return '';
}
