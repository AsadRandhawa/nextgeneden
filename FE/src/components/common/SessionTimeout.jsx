import React, { useState, useEffect } from 'react';

const SessionTimeout = ({ isVisible, timeLeft, onExtend, onLogout, hasExtendedSession }) => {
  const [countdown, setCountdown] = useState(timeLeft);

  useEffect(() => {
    if (isVisible && countdown > 0) {
      const timer = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            onLogout();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [isVisible, countdown, onLogout]);

  // Update countdown when timeLeft changes
  useEffect(() => {
    setCountdown(timeLeft);
  }, [timeLeft]);

  if (!isVisible) return null;

  // Format time display
  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4 shadow-xl">
        <div className="text-center">
          <div className="text-red-500 text-4xl mb-4">⚠️</div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            Session Expiring Soon
          </h3>
          <p className="text-gray-600 dark:text-gray-300 mb-4">
            {/* NEW: Inactivity-based messaging */}
            Your session will expire in {formatTime(countdown)} due to inactivity. Click "Extend Session" to continue your session.
            
            {/* OLD: Commented out fixed time-based messaging */}
            {/* {hasExtendedSession 
              ? `Your session will expire in ${formatTime(countdown)}. Click "Extend Session" to add 5 more minutes.`
              : `Your session will expire in ${formatTime(countdown)}. Click "Extend Session" to add 5 more minutes.`
            } */}
          </p>
          
          <div className="flex flex-col space-y-3">
            <button
              onClick={onExtend}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold text-lg shadow-lg"
            >
              {/* NEW: Updated button text for inactivity-based timeout */}
              ✨ Extend Session (Continue Working)
              
              {/* OLD: Commented out fixed time-based button text */}
              {/* ✨ Extend Session (+5 minutes) */}
            </button>
            <button
              onClick={onLogout}
              className="px-6 py-3 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors font-semibold"
            >
              Logout Now
            </button>
          </div>
          
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-3">
            {/* NEW: Updated help text for inactivity-based timeout */}
            Your session will remain active as long as you're using the application. You can extend your session anytime to continue working.
            
            {/* OLD: Commented out fixed time-based help text */}
            {/* You can extend your session multiple times to continue working. */}
          </p>
        </div>
      </div>
    </div>
  );
};

export default SessionTimeout; 