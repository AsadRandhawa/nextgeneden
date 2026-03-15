import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { checkAuthStatus, logout as logoutApi, extendSession as extendSessionApi } from '../services/api';
import { apiBaseUrl } from '../constant';
import SessionTimeout from '../components/common/SessionTimeout';
import { toast } from 'react-toastify';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);
  const sessionTimeoutRef = useRef(null);
  const warningTimeoutRef = useRef(null);
  const [showTimeoutWarning, setShowTimeoutWarning] = useState(false);
  const [timeoutCountdown, setTimeoutCountdown] = useState(0);
  const [hasExtendedSession, setHasExtendedSession] = useState(false);
  const [loginTime, setLoginTime] = useState(null);
  const [extensionCount, setExtensionCount] = useState(0);
  
  // NEW: Inactivity timeout variables
  const inactivityTimeoutRef = useRef(null);
  const lastActivityRef = useRef(null);
  const INACTIVITY_DURATION = 30 * 60 * 1000; // 30 minutes in milliseconds
  const WARNING_BEFORE_EXPIRY = 5 * 60 * 1000; // 5 minutes warning

  useEffect(() => {
    const validateToken = async () => {
      const storedToken = localStorage.getItem('token');
      const storedUser = localStorage.getItem('user');
      const storedLoginTime = localStorage.getItem('loginTime');
      const storedHasExtended = localStorage.getItem('hasExtendedSession');
      const storedLastActivity = localStorage.getItem('lastActivity');
      
      if (storedToken && storedUser) {
        try {
          // Validate token with backend
          const response = await checkAuthStatus();
          if (response.success) {
            const userData = JSON.parse(storedUser);
            setToken(storedToken);
            setUser(userData);
            
            // Restore session state
            if (storedLoginTime) {
              const loginTimeStamp = parseInt(storedLoginTime);
              const storedExtensionCount = parseInt(localStorage.getItem('extensionCount') || '0');
              setLoginTime(loginTimeStamp);
              setHasExtendedSession(storedHasExtended === 'true');
              setExtensionCount(storedExtensionCount);
              
              // NEW: Start inactivity-based session timeout for regular users
              if (storedLastActivity) {
                const lastActivity = parseInt(storedLastActivity);
                lastActivityRef.current = lastActivity;
                startInactivityTimeout(userData.isAdmin, lastActivity);
              } else {
                // If no last activity stored, use current time
                const now = Date.now();
                lastActivityRef.current = now;
                localStorage.setItem('lastActivity', now.toString());
                startInactivityTimeout(userData.isAdmin, now);
              }
              
              // OLD: Commented out fixed time-based timeout
              // startSessionTimeout(userData.isAdmin, loginTimeStamp, storedExtensionCount);
            } else {
              // If no login time stored, set current time and start timeout
              const now = Date.now();
              setLoginTime(now);
              localStorage.setItem('loginTime', now.toString());
              lastActivityRef.current = now;
              localStorage.setItem('lastActivity', now.toString());
              startInactivityTimeout(userData.isAdmin, now);
              
              // OLD: Commented out fixed time-based timeout
              // startSessionTimeout(userData.isAdmin, now, 0);
            }
          } else {
            // Token is invalid, clear storage
            clearStorage();
          }
        } catch (error) {
          // Token validation failed, clear storage
          clearStorage();
        }
      }
      setLoading(false);
    };

    validateToken();
  }, []);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      clearSessionTimeout();
      clearInactivityTimeout();
    };
  }, []);

  // NEW: Activity tracking effect
  useEffect(() => {
    if (!user || user.isAdmin) return;

    let activityThrottleTimer = null;
    const THROTTLE_DELAY = 1000; // Throttle activity updates to once per second

    const updateActivity = () => {
      // Throttle activity updates to prevent excessive function calls
      if (activityThrottleTimer) return;
      
      activityThrottleTimer = setTimeout(() => {
        const now = Date.now();
        const lastActivity = lastActivityRef.current;
        
        // Always update activity time when user interacts (with throttling)
        // This ensures session only expires when user is truly inactive for 30 minutes
        // Remove the 5-second condition to ensure timer always resets on any activity
        lastActivityRef.current = now;
        localStorage.setItem('lastActivity', now.toString());
        
        // Log when inactivity timer is reset due to user activity
        if (lastActivity) {
          const timeSinceLastActivity = now - lastActivity;
          if (timeSinceLastActivity > 10000) { // Log if more than 10 seconds have passed
          }
        }
        
        // Reset inactivity timeout
        clearInactivityTimeout();
        startInactivityTimeout(user.isAdmin, now);
        
        // Hide warning if it was showing
        if (showTimeoutWarning) {
          setShowTimeoutWarning(false);
          setTimeoutCountdown(0);
        }
        
        activityThrottleTimer = null;
      }, THROTTLE_DELAY);
    };

    // Track various user activities - reduced to essential events only
    const events = ['mousedown', 'keypress', 'click', 'scroll'];
    
    events.forEach(event => {
      document.addEventListener(event, updateActivity, true);
    });

    return () => {
      events.forEach(event => {
        document.removeEventListener(event, updateActivity, true);
      });
      if (activityThrottleTimer) {
        clearTimeout(activityThrottleTimer);
      }
    };
  }, [user, showTimeoutWarning]);

  // Function to clear all storage
  const clearStorage = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('loginTime');
    localStorage.removeItem('hasExtendedSession');
    localStorage.removeItem('extensionCount');
    localStorage.removeItem('lastActivity'); // NEW: Clear last activity
    // Clear any pending video generation queue to avoid auto-runs after logout
    try { localStorage.removeItem('videoGenerationQueue'); } catch (_) {}
    setToken(null);
    setUser(null);
    setLoginTime(null);
    setHasExtendedSession(false);
    setExtensionCount(0);
    lastActivityRef.current = null; // NEW: Clear last activity ref
  };

  // Periodic session status check (every 30 seconds) - RE-ENABLED
  // Backend JWT tokens now expire in 24 hours, so this won't interfere with 30-minute inactivity timeout
  useEffect(() => {
    if (!user || user.isAdmin) return;

    const checkSessionStatus = async () => {
      try {
        const response = await checkAuthStatus();
        if (!response.success) {
          logout();
        }
      } catch (error) {
        logout();
      }
    };

    const interval = setInterval(checkSessionStatus, 30000); // Check every 30 seconds

    return () => clearInterval(interval);
  }, [user]);

  // NEW: Function to start inactivity-based session timeout
  const startInactivityTimeout = (isAdmin = false, lastActivityTime = null) => {
    // Clear existing timeouts
    clearInactivityTimeout();

    // Only set timeout for regular users (not admins)
    if (!isAdmin) {
      const lastActivity = lastActivityTime || Date.now();
      const warningTime = lastActivity + INACTIVITY_DURATION - WARNING_BEFORE_EXPIRY;
      const expiryTime = lastActivity + INACTIVITY_DURATION;
      const now = Date.now();
    
      if (now >= warningTime && now < expiryTime) {
        setShowTimeoutWarning(true);
        const remainingTime = Math.max(0, expiryTime - now);
        setTimeoutCountdown(Math.floor(remainingTime / 1000));
      } else if (now >= expiryTime) {
        logout();
        return;
      } else {
        // Set warning timeout (5 minutes before expiration)
        const warningDelay = warningTime - now;        
        warningTimeoutRef.current = setTimeout(() => {
          setShowTimeoutWarning(true);
          setTimeoutCountdown(300); // 5 minutes countdown
        }, warningDelay);

        // Set session expiration timeout
        const sessionDelay = expiryTime - now;
        
        sessionTimeoutRef.current = setTimeout(() => {
          logout();
        }, sessionDelay);
      }
    }
  };

  // NEW: Function to clear inactivity timeout
  const clearInactivityTimeout = () => {
    if (sessionTimeoutRef.current) {
      clearTimeout(sessionTimeoutRef.current);
      sessionTimeoutRef.current = null;
    }
    
    if (warningTimeoutRef.current) {
      clearTimeout(warningTimeoutRef.current);
      warningTimeoutRef.current = null;
    }
  };


  const clearSessionTimeout = () => {
    clearInactivityTimeout();
  };

  const login = (userData, userToken) => {    
    const now = Date.now();
    
    setUser(userData);
    setToken(userToken);
    setHasExtendedSession(false);
    setLoginTime(now);
    setShowTimeoutWarning(false);
    setTimeoutCountdown(0);
    setExtensionCount(0);
    lastActivityRef.current = now; 
    
    localStorage.setItem('token', userToken);
    localStorage.setItem('user', JSON.stringify(userData));
    localStorage.setItem('loginTime', now.toString());
    localStorage.setItem('hasExtendedSession', 'false');
    localStorage.setItem('extensionCount', '0');
    localStorage.setItem('lastActivity', now.toString()); 
    
    // NEW: Start inactivity-based session timeout for regular users
    if (!userData.isAdmin) {
      startInactivityTimeout(userData.isAdmin, now);
    } else {
    }
    
  };

  const refreshUserData = async () => {
    try {
      const response = await checkAuthStatus();
      if (response.success) {
        const userData = response.user;
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));
        return userData;
      }
    } catch (error) {
      console.error('Error refreshing user data:', error);
    }
    return null;
  };

  const logout = async () => {
    try {
      // Call server logout endpoint
      if (token) {
        await logoutApi();
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      clearSessionTimeout();
      clearStorage();
      setShowTimeoutWarning(false);
      setTimeoutCountdown(0);
    }
  };

  const extendSession = async () => {    
    try {
      const response = await extendSessionApi();
      if (response.success) {        
        setToken(response.token);
        localStorage.setItem('token', response.token);

        const now = Date.now();
        lastActivityRef.current = now;
        localStorage.setItem('lastActivity', now.toString());
        setShowTimeoutWarning(false);
        setTimeoutCountdown(0);
        if (user && !user.isAdmin) {
          startInactivityTimeout(user.isAdmin, now);
        }
        toast.success('Session extended - activity detected');
      } else {
        console.error('Failed to extend session - API returned success: false');
        toast.error('Failed to extend session. Please login again.');
        logout();
      }
    } catch (error) {
      console.error('Error extending session:', error);
      toast.error('Failed to extend session. Please login again.');
      logout();
    }
  };

  // Function to handle timeout logout
  const handleTimeoutLogout = () => {
    setShowTimeoutWarning(false);
    setTimeoutCountdown(0);
    toast.info('Session expired due to inactivity. Please login again.');
    logout();
  };

  const value = {
    user,
    token,
    login,
    logout,
    // Immediately log out and block future logins until manual reset
    blockAndLogout: (reason = 'Generation limit exceeded. Please wait for reset or upgrade.') => {
      try {
        localStorage.setItem('loginBlocked', '1');
        localStorage.setItem('loginBlockedReason', reason);
        if (user && user.id) {
          localStorage.setItem('loginBlockedUserId', String(user.id));
        }
      } catch (_) {}
      logout();
    },
    refreshUserData,
    loading,
    isAuthenticated: !!token,
    extendSession,
    // Temporary debug function
    debugSession: () => {      
      if (lastActivityRef.current) {
        const now = Date.now();
        const timeSinceLastActivity = now - lastActivityRef.current;
        const timeUntilWarning = INACTIVITY_DURATION - WARNING_BEFORE_EXPIRY - timeSinceLastActivity;
        const timeUntilExpiry = INACTIVITY_DURATION - timeSinceLastActivity;        
        // Additional info about inactivity reset behavior
        if (timeSinceLastActivity > 60000) { // More than 1 minute

        } else {
        }
      }
    }
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      <SessionTimeout
        isVisible={showTimeoutWarning}
        timeLeft={timeoutCountdown}
        onExtend={extendSession}
        onLogout={handleTimeoutLogout}
        hasExtendedSession={hasExtendedSession}
      />
    </AuthContext.Provider>
  );
};
