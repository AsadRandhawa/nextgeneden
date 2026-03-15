/**
 * useAutoResize - Shared hook for auto-resizing textareas
 * 
 * Replaces the duplicated autoResize function across all tool components.
 */
import { useCallback } from 'react';

/**
 * Returns an event handler that auto-resizes a textarea to fit its content.
 * Usage: <textarea onChange={autoResize} onInput={autoResize} />
 */
export const useAutoResize = () => {
  const autoResize = useCallback((e) => {
    const el = e.target || e.currentTarget;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, []);

  return autoResize;
};

export default useAutoResize;
