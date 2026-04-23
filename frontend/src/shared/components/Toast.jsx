import { useEffect, useState } from 'react';

export default function Toast({ message }) {
  const [visible, setVisible] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!message || shown) return;
    const key = `toast_shown_${message.replace(/\s/g, '_').slice(0, 40)}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    setShown(true);
    requestAnimationFrame(() => setVisible(true));
    const t = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(t);
  }, [message]);

  if (!message || !shown) return null;

  return (
    <div className={`toast toast-success${visible ? ' toast-visible' : ''}`}>
      {message}
    </div>
  );
}
