import { useCallback } from 'react';

/**
 * Task 8: Isolate all navigation logic here.
 * EditorPage (and any other component) should import this hook
 * instead of calling window.history directly.
 */
export function useNavigation() {
  const navigateTo = useCallback((path, state = {}, title = '') => {
    window.history.pushState(state, title, path);
  }, []);

  const replaceWith = useCallback((path, state = {}, title = '') => {
    window.history.replaceState(state, title, path);
  }, []);

  const goBack = useCallback(() => {
    window.history.back();
  }, []);

  return { navigateTo, replaceWith, goBack };
}
