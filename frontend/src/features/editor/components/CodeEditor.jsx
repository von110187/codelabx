import { useRef } from 'react';
import { useCodeMirror } from '../hooks/useCodeMirror';

// Controlled component: value/onChange instead of imperative getValue/setValue
export default function CodeEditor({ value = '', onChange, readOnly = false, language }) {
  const containerRef = useRef(null);

  useCodeMirror({
    containerRef,
    value,
    onChange,
    readOnly,
    language,
  });

  return (
    <div
      ref={containerRef}
      className={`code-editor-cm${readOnly ? ' cm-readonly' : ''}`}
      style={{ width: '100%', height: '100%' }}
    />
  );
}
