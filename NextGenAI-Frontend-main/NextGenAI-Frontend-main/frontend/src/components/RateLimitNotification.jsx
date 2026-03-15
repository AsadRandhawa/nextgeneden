import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, X } from "lucide-react";

const RateLimitNotification = ({ show, onDismiss, message, countdown }) => {
  const [timeLeft, setTimeLeft] = useState(countdown || 30);

  useEffect(() => {
    if (show && countdown) {
      setTimeLeft(countdown);
      const timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            onDismiss?.();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [show, countdown, onDismiss]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: -20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ duration: 0.3 }}
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4"
        >
          <div className="bg-amber-50 dark:bg-amber-950/90 border-2 border-amber-400 dark:border-amber-600 rounded-xl shadow-xl p-4">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-10 h-10 bg-amber-100 dark:bg-amber-900 rounded-lg flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-100 mb-1">
                  Rate Limit Reached
                </h3>
                <p className="text-sm text-amber-800 dark:text-amber-200">
                  {message || "Too many requests. Please wait a moment before trying again."}
                </p>
                {countdown > 0 && (
                  <div className="mt-3 flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-amber-200 dark:bg-amber-800 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: "100%" }}
                        animate={{ width: "0%" }}
                        transition={{ duration: countdown, ease: "linear" }}
                        className="h-full bg-amber-500 dark:bg-amber-400"
                      />
                    </div>
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-300 tabular-nums">
                      {timeLeft}s
                    </span>
                  </div>
                )}
              </div>
              <button
                onClick={onDismiss}
                className="flex-shrink-0 p-1 hover:bg-amber-100 dark:hover:bg-amber-900 rounded-lg transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default RateLimitNotification;
