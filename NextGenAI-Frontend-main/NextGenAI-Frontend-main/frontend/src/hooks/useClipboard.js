/**
 * useClipboard - Safe clipboard utility with fallback
 * 
 * Replaces raw navigator.clipboard.writeText calls that can fail
 * without user feedback.
 */
import { useCallback } from 'react';
import { toast } from 'react-toastify';

export const useClipboard = () => {
  const copy = useCallback(async (text) => {
    if (!text) return false;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        // Fallback for non-secure contexts (HTTP)
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      toast.success('Copied to clipboard!', { autoClose: 1500, toastId: 'clipboard' });
      return true;
    } catch (err) {
      toast.error('Failed to copy to clipboard', { autoClose: 2000, toastId: 'clipboard-error' });
      return false;
    }
  }, []);

  return { copy };
};

export default useClipboard;
