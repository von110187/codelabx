import { useState, useEffect } from 'react';

export function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    let active = true;
    const handler = setTimeout(() => {
      if (active) setDebouncedValue(value);
    }, delay);
    return () => {
      active = false;
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}
