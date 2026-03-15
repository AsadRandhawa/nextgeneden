/**
 * FormAlert - Reusable error/success alert component
 * 
 * Replaces the duplicated error display pattern across all tool components.
 */
import { memo } from 'react';
import { AlertCircle, CheckCircle } from 'lucide-react';

const VARIANTS = {
  error: {
    container: 'bg-rose-50 dark:bg-rose-950 border-rose-200 dark:border-rose-900',
    icon: 'text-rose-600 dark:text-rose-400',
    text: 'text-rose-700 dark:text-rose-300',
    Icon: AlertCircle,
  },
  success: {
    container: 'bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-900',
    icon: 'text-green-600 dark:text-green-400',
    text: 'text-green-700 dark:text-green-300',
    Icon: CheckCircle,
  },
  warning: {
    container: 'bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-900',
    icon: 'text-amber-600 dark:text-amber-400',
    text: 'text-amber-700 dark:text-amber-300',
    Icon: AlertCircle,
  },
};

const FormAlert = memo(({ message, variant = 'error' }) => {
  if (!message) return null;

  const styles = VARIANTS[variant] || VARIANTS.error;
  const { Icon } = styles;

  return (
    <div
      className={`p-3 rounded-lg border flex items-start gap-2 ${styles.container}`}
      role="alert"
      aria-live="polite"
    >
      <Icon className={`w-4 h-4 flex-shrink-0 mt-0.5 ${styles.icon}`} aria-hidden="true" />
      <p className={`text-sm ${styles.text}`}>{message}</p>
    </div>
  );
});

FormAlert.displayName = 'FormAlert';

export default FormAlert;
