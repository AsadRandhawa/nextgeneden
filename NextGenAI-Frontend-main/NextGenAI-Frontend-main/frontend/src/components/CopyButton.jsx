import { useState } from 'react';
import { Copy } from 'lucide-react';

const CopyButton = ({ text, label = "Copy" }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs sm:text-sm font-medium transition-colors"
    >
      <Copy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      {copied ? 'Copied!' : label}
    </button>
  );
};

export default CopyButton;
