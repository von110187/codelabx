import { useState, useEffect, useRef } from 'react';
import { fetchTutorials } from '../api/tutorialsApi';

export function useTutorials() {
  const [tutorials, setTutorials] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState(null);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchTutorials()
      .then(data => {
        if (cancelled || !isMounted.current) return;
        setTutorials(data || []);
      })
      .catch(err => {
        if (cancelled || !isMounted.current) return;
        setError(err.message);
      })
      .finally(() => {
        if (!cancelled && isMounted.current) setLoading(false);
      });

    return () => { cancelled = true; };
  }, []);

  /** Group tutorials by category, preserving order_index sort from server. */
  const grouped = tutorials.reduce((acc, t) => {
    if (!acc[t.language]) acc[t.language] = [];
    acc[t.language].push(t);
    return acc;
  }, {});

  return { tutorials, grouped, loading, error };
}