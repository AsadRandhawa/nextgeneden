/**
 * ToolOutput - Reusable output display with copy functionality
 * 
 * Replaces duplicated output textarea + copy icon pattern across all tools.
 */
import { memo, useRef, useEffect } from 'react';
import { Copy, Check } from 'lucide-react';
import { useState } from 'react';

const ToolOutput = memo(({ content, placeholder = 'Output will appear here...' }) => {
  const textareaRef = useRef(null);
  const [copied, setCopied] = useState(false);

  // Auto-resize textarea to fit content
  useEffect(() => {
    if (textareaRef.current && content) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [content]);

  const handleCopy = async () => {
    if (!content) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(content);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = content;
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Silent fail - user can manually copy
    }
  };

  if (!content) return null;

  return (
    <div className="relative mt-2">
      <textarea
        ref={textareaRef}
        value={content}
        readOnly
        aria-label="Generated output"
        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 pr-10 text-sm text-slate-900 resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500"
        rows={1}
      />
      <button
        onClick={handleCopy}
        className="absolute top-3 right-3 p-1 rounded hover:bg-slate-200 transition-colors"
        title={copied ? 'Copied!' : 'Copy to clipboard'}
        aria-label={copied ? 'Copied to clipboard' : 'Copy output to clipboard'}
        type="button"
      >
        {copied ? (
          <Check className="h-4 w-4 text-green-600" />
        ) : (
          <Copy className="h-4 w-4 text-slate-500 hover:text-indigo-600" />
        )}
      </button>
    </div>
  );
});

ToolOutput.displayName = 'ToolOutput';

export default ToolOutput;
