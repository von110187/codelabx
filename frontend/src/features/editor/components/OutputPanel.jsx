import { useRef } from 'react';

const _looksHtml = (s) =>
  /^\s*<(!DOCTYPE|html|body|head|div|p|span|table)/i.test(s) || /<\/\w+>/.test(s);

export default function OutputPanel({ output, outputType, onClear, language }) {
  const frameRef = useRef(null);

  // PHP (and similar server languages) echo HTML — render it in the iframe
  const effectiveType =
    outputType === 'text' && _looksHtml(output) ? 'preview' : outputType;

  return (
    <div className="output-panel" id="outputPanel">
      <div className="output-header">
        <span className="output-label">
          Output
          {language && language !== 'auto' && (
            <span className="output-note">({language})</span>
          )}
        </span>
        <button className="output-clear" onClick={onClear}>clear</button>
      </div>

      {effectiveType === 'preview' ? (
        <iframe
          ref={frameRef}
          className="output-preview"
          sandbox="allow-scripts allow-modals allow-forms allow-popups"
          srcDoc={output}
        />
      ) : (
        <pre className="output-content">
          {output ? (
            effectiveType === 'error' ? (
              <span className="output-error">{output}</span>
            ) : effectiveType === 'running' ? (
              <span className="output-running">{output}</span>
            ) : (
              output
            )
          ) : (
            <span className="output-placeholder">Run your code to see output…</span>
          )}
        </pre>
      )}
    </div>
  );
}