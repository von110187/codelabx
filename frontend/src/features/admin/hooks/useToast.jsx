import { useState, useCallback, useEffect, useRef } from 'react';

/**
 * useToast — lightweight toast for the admin dashboard.
 *
 * Unlike the global Toast component (which dedupes per session),
 * this fires every time and supports both success and error variants.
 *
 * Usage:
 *   const { toast, showToast } = useToast();
 *   showToast('User deleted', 'success');
 *   showToast('Something went wrong', 'error');
 *   // In JSX: <ToastRenderer toast={toast} />
 */
export function useToast(duration = 3000) {
  const [toast, setToast] = useState(null);   // { message, type, id }
  const timerRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    // Clear any existing timer so rapid calls don't stack
    clearTimeout(timerRef.current);
    setToast({ message, type, id: Date.now() });
    timerRef.current = setTimeout(() => setToast(null), duration);
  }, [duration]);

  // Clean up on unmount
  useEffect(() => () => clearTimeout(timerRef.current), []);

  return { toast, showToast };
}

/**
 * ToastRenderer — drop-in render component for useToast.
 * Renders outside normal flow via fixed positioning.
 */
export function ToastRenderer({ toast }) {
  const [visible, setVisible] = useState(false);
  const prevId = useRef(null);

  useEffect(() => {
    if (!toast) { setVisible(false); return; }
    if (toast.id === prevId.current) return;
    prevId.current = toast.id;
    // Trigger CSS transition on next frame
    setVisible(false);
    requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
  }, [toast]);

  if (!toast) return null;

  return (
    <div
      className={`toast toast-${toast.type}${visible ? ' toast-visible' : ''}`}
      role="status"
      aria-live="polite"
    >
      {toast.type === 'success' ? '✓ ' : '⚠ '}
      {toast.message}
    </div>
  );
}
