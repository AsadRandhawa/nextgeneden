import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getCurrentUser } from '../api/auth';
import LoadingSpinner from './LoadingSpinner';

// Module-level auth cache to avoid re-fetching on every route change
let authCache = {
  data: null,
  timestamp: 0,
};
const AUTH_CACHE_TTL = 30_000; // 30 seconds

const isCacheValid = () => {
  return authCache.data && (Date.now() - authCache.timestamp) < AUTH_CACHE_TTL;
};

/** Clear auth cache (call on logout) */
export const clearAuthCache = () => {
  authCache = { data: null, timestamp: 0 };
};

/**
 * ProtectedRoute Component
 * Protects routes that require authentication
 * Redirects to login if user is not authenticated
 */
const ProtectedRoute = ({ children }) => {
  const location = useLocation();
  const [isChecking, setIsChecking] = useState(!isCacheValid());
  const [isAuthenticated, setIsAuthenticated] = useState(isCacheValid());
  const [authUser, setAuthUser] = useState(isCacheValid() ? authCache.data : null);

  useEffect(() => {
    // If cache is still valid, skip API call
    if (isCacheValid()) {
      setIsAuthenticated(true);
      setAuthUser(authCache.data);
      setIsChecking(false);
      return;
    }

    let isActive = true;

    const checkSession = async () => {
      try {
        const userData = await getCurrentUser({ silent: true });
        if (!isActive) return;

        // Cache the result
        authCache = { data: userData, timestamp: Date.now() };
        setIsAuthenticated(true);
        setAuthUser(userData);
      } catch (error) {
        if (!isActive) return;
        authCache = { data: null, timestamp: 0 };
        setIsAuthenticated(false);
        setAuthUser(null);
      } finally {
        if (isActive) {
          setIsChecking(false);
        }
      }
    };

    checkSession();

    return () => {
      isActive = false;
    };
  }, [location.pathname]);

  if (isChecking) {
    return <LoadingSpinner message="Verifying session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const requiresOnboarding = authUser?.requires_onboarding === true;
  const isOnboardingRoute = location.pathname === '/onboarding-survey';

  // First-time users must complete onboarding before accessing other pages
  if (requiresOnboarding && !isOnboardingRoute) {
    return <Navigate to="/onboarding-survey" replace />;
  }

  // Already completed onboarding: don't show survey again (e.g. bookmark, back button)
  if (!requiresOnboarding && isOnboardingRoute) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

/**
 * AdminProtectedRoute Component
 * Protects admin routes that require both authentication and admin role
 */
export const AdminProtectedRoute = ({ children }) => {
  const location = useLocation();
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let isActive = true;

    const checkSession = async () => {
      try {
        // Admin check always hits the API (no cache) for security
        const userData = await getCurrentUser({ silent: true });
        if (!isActive) return;

        // Update auth cache
        authCache = { data: userData, timestamp: Date.now() };
        setIsAuthenticated(true);
        setIsAdmin(userData?.role === 'admin');
      } catch (error) {
        if (!isActive) return;
        setIsAuthenticated(false);
        setIsAdmin(false);
      } finally {
        if (isActive) {
          setIsChecking(false);
        }
      }
    };

    checkSession();

    return () => {
      isActive = false;
    };
  }, [location.pathname]);

  if (isChecking) {
    return <LoadingSpinner message="Verifying access..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default ProtectedRoute;
