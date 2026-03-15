import { createContext, useContext, useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { getCurrentUser, logoutUser } from '../api/auth';
import { getSubscription } from '../api/payments';
import { clearAuthCache } from '../components/ProtectedRoute';
import logger from '../utils/logger';

/** Public routes that don't need an auth check */
const PUBLIC_ROUTES = [
  '/', 
  '/login', 
  '/signup', 
  '/verify-email',
  '/privacy',
  '/terms',
  '/contact',
  '/faq'
];

const AuthContext = createContext(null);

/** Auth query key constants to ensure consistency */
export const AUTH_KEYS = {
  user: ['auth', 'user'],
  subscription: ['auth', 'subscription'],
};

/**
 * AuthProvider wraps the app and provides centralized auth state.
 * Components use `useAuth()` to access user data, subscription, credits, etc.
 */
export const AuthProvider = ({ children }) => {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();

  // Only fetch auth on non-public routes (avoids unnecessary 401 on landing page)
  const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

  // Fetch and cache current user (deduplicated across all components)
  const {
    data: user,
    isLoading: isLoadingUser,
    error: userError,
    refetch: refetchUser,
  } = useQuery({
    queryKey: AUTH_KEYS.user,
    queryFn: () => getCurrentUser({ silent: true }),
    staleTime: 30_000, // 30s — matches old auth cache TTL
    gcTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !isPublicRoute, // skip on public pages like /, /login, /signup
  });

  // Fetch and cache subscription data
  const {
    data: subscriptionRaw,
    isLoading: isLoadingSubscription,
    refetch: refetchSubscription,
  } = useQuery({
    queryKey: AUTH_KEYS.subscription,
    queryFn: () => getSubscription(),
    staleTime: 60_000, // 1 min
    gcTime: 5 * 60_000,
    retry: false,
    enabled: !!user, // only fetch once user is authenticated
    refetchOnWindowFocus: false,
  });

  // Normalize subscription data (backend may wrap in .data)
  const subscription = useMemo(() => {
    return subscriptionRaw?.data || subscriptionRaw || null;
  }, [subscriptionRaw]);

  // Derived state
  const isAuthenticated = !!user && !userError;
  const isAdmin = user?.role === 'admin';
  const userPlan = subscription?.plan || user?.subscription_plan || 'starter';

  const userCredits = useMemo(() => {
    if (subscription?.remaining_credits !== undefined) {
      return subscription.remaining_credits;
    }
    if (user?.remaining !== undefined) {
      return user.remaining === 'unlimited' ? 'unlimited' : parseInt(user.remaining, 10);
    }
    return null;
  }, [user, subscription]);

  // Update credits optimistically (e.g., after tool use)
  const updateCredits = useCallback((remaining) => {
    if (remaining === undefined) return;

    // Optimistically update user query cache
    queryClient.setQueryData(AUTH_KEYS.user, (old) => {
      if (!old) return old;
      return { ...old, remaining };
    });

    // Also update subscription cache
    queryClient.setQueryData(AUTH_KEYS.subscription, (old) => {
      if (!old) return old;
      const data = old?.data || old;
      return old?.data
        ? { ...old, data: { ...data, remaining_credits: remaining } }
        : { ...data, remaining_credits: remaining };
    });
  }, [queryClient]);

  // Centralized logout
  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch (error) {
      logger.error('Logout error:', error);
    } finally {
      clearAuthCache();
      queryClient.removeQueries({ queryKey: ['auth'] });
      queryClient.clear();
    }
  }, [queryClient]);

  // Refresh all auth data
  const refreshAuth = useCallback(async () => {
    await Promise.all([refetchUser(), refetchSubscription()]);
  }, [refetchUser, refetchSubscription]);

  const value = useMemo(() => ({
    // User data
    user: user?.data || user,
    isLoadingUser,
    isAuthenticated,
    isAdmin,
    userError,

    // Subscription & credits
    subscription,
    isLoadingSubscription,
    userPlan,
    userCredits,

    // Actions
    updateCredits,
    logout,
    refreshAuth,
    refetchUser,
    refetchSubscription,
  }), [
    user, isLoadingUser, isAuthenticated, isAdmin, userError,
    subscription, isLoadingSubscription, userPlan, userCredits,
    updateCredits, logout, refreshAuth, refetchUser, refetchSubscription,
  ]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

/**
 * Hook to access auth context. Throws if used outside AuthProvider.
 */
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
