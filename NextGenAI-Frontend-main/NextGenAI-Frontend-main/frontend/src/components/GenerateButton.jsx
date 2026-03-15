/**
 * GenerateButton - Reusable submit button for all AI tools
 * 
 * Shows loading spinner and dynamic text during generation.
 */
import { memo } from 'react';
import { Loader2 } from 'lucide-react';

const GenerateButton = memo(({
  onClick,
  loading = false,
  icon: Icon,
  label = 'Generate',
  loadingLabel = 'Generating...',
  disabled = false,
}) => {
  return (
    <button
      onClick={onClick}
      disabled={loading || disabled}
      type="button"
      className="inline-flex w-full h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
      aria-busy={loading}
    >
      {loading ? (
        <Loader2 className="animate-spin w-4 h-4" aria-hidden="true" />
      ) : Icon ? (
        <Icon className="w-4 h-4" aria-hidden="true" />
      ) : null}
      {loading ? loadingLabel : label}
    </button>
  );
});

GenerateButton.displayName = 'GenerateButton';

export default GenerateButton;
