import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import { apiService } from '../services/api';
import { purchasesService } from '../services/purchases';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  userUsage: {
    messagesUsed: number;
    messagesLimit: number;
    periodEnd: string;
    isLimitReached: boolean;
    timeUntilReset: number; // milliseconds
  } | null;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  register: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  loginWithApple: () => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  isPremiumUser: () => boolean;
  fetchUserUsage: () => Promise<void>;
  shouldShowPromotionalMessage: () => boolean;
  updatePremiumStatus: (isPremium: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [userUsage, setUserUsage] = useState<{
    messagesUsed: number;
    messagesLimit: number;
    periodEnd: string;
    isLimitReached: boolean;
    timeUntilReset: number; // milliseconds
  } | null>(null);

  useEffect(() => {
    checkAuthStatus();
    // Initialize RevenueCat
    purchasesService.initialize();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      if (token) {
        const currentUser = await apiService.getCurrentUser();
        setUser(currentUser);
        
        // Initialize RevenueCat with user ID
        await purchasesService.initialize(currentUser._id);
        
        // Fetch usage data for non-premium and non-admin users
        const adminEmails = ['adamoreilly@gmail.com', 'admin@askchat.app', 'test@askchat.app'];
        const isAdmin = currentUser?.email && adminEmails.includes(currentUser.email);
        const isPremium = currentUser?.subscriptionTier === 'premium' && currentUser?.subscriptionStatus === 'active';
        if (!isPremium && !isAdmin) {
          await fetchUserUsage();
        }
      }
    } catch (error) {
      console.error('Error checking auth status:', error);
      await AsyncStorage.removeItem('authToken');
    } finally {
      setIsLoading(false);
    }
  };

  // Add throttling to prevent excessive usage requests
  const lastUsageFetch = useRef<number>(0);
  const USAGE_FETCH_THROTTLE = 1000; // 1 second minimum between requests

  const fetchUserUsage = async () => {
    if (!user) return;
    
    // Check if user is premium or admin
    const adminEmails = ['adamoreilly@gmail.com', 'admin@askchat.app', 'test@askchat.app'];
    const isAdmin = user?.email && adminEmails.includes(user.email);
    const isPremium = user?.subscriptionTier === 'premium' && user?.subscriptionStatus === 'active';
    if (isPremium || isAdmin) return;
    
    // Throttle requests to prevent spam
    const now = Date.now();
    if (now - lastUsageFetch.current < USAGE_FETCH_THROTTLE) {
      console.log('Usage fetch throttled - too recent');
      return;
    }
    lastUsageFetch.current = now;
    
    try {
      const usageData = await apiService.getUserUsage();
      setUserUsage({
        messagesUsed: Math.max(0, usageData.messagesUsed || 0),
        messagesLimit: Math.max(10, usageData.messagesLimit || 10),
        periodEnd: usageData.periodEnd ? new Date(usageData.periodEnd).toISOString() : new Date().toISOString(),
        isLimitReached: usageData.isLimitReached || false,
        timeUntilReset: usageData.timeUntilReset || 0,
      });
    } catch (error) {
      console.error('Error fetching user usage:', error);
      // Set default values if API fails
      setUserUsage({
        messagesUsed: 0,
        messagesLimit: 10,
        periodEnd: new Date().toISOString(),
        isLimitReached: false,
        timeUntilReset: 12 * 60 * 60 * 1000, // 12 hours in milliseconds
      });
    }
  };

  // NOTE: hasRunOutOfMessages defined later with admin/premium override

  const login = async (email: string, password: string): Promise<{ success: boolean; message?: string }> => {
    try {
      const { user: userData, token } = await apiService.login(email, password);
      await AsyncStorage.setItem('authToken', token);
      setUser(userData);
      
      // Initialize RevenueCat with user ID
      await purchasesService.initialize(userData._id);
      
      // Fetch usage data for non-premium and non-admin users
      const adminEmails = ['adamoreilly@gmail.com', 'admin@askchat.app', 'test@askchat.app'];
      const isAdmin = userData?.email && adminEmails.includes(userData.email);
      const isPremium = userData?.subscriptionTier === 'premium' && userData?.subscriptionStatus === 'active';
      if (!isPremium && !isAdmin) {
        await fetchUserUsage();
      }
      
      return { success: true };
    } catch (error: any) {
      return { success: false, message: error.message || 'Login failed' };
    }
  };

  const register = async (email: string, password: string): Promise<{ success: boolean; message?: string }> => {
    try {
      const { user: userData, token } = await apiService.register(email, password);
      await AsyncStorage.setItem('authToken', token);
      setUser(userData);
      
      // Initialize RevenueCat with user ID
      await purchasesService.initialize(userData._id);
      
      // Fetch usage data for non-premium and non-admin users
      const adminEmails = ['adamoreilly@gmail.com', 'admin@askchat.app', 'test@askchat.app'];
      const isAdmin = userData?.email && adminEmails.includes(userData.email);
      const isPremium = userData?.subscriptionTier === 'premium' && userData?.subscriptionStatus === 'active';
      if (!isPremium && !isAdmin) {
        await fetchUserUsage();
      }
      
      return { success: true };
    } catch (error: any) {
      return { success: false, message: error.message || 'Registration failed' };
    }
  };

  const loginWithApple = async (): Promise<{ success: boolean; message?: string }> => {
    try {
      // Import here to avoid requiring on Android dev where not available
      const AppleAuth = await import('expo-apple-authentication');
      const credential = await AppleAuth.signInAsync({
        requestedScopes: [
          AppleAuth.AppleAuthenticationScope.FULL_NAME,
          AppleAuth.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) {
        return { success: false, message: 'No identity token returned from Apple' };
      }
      const { user: userData, token } = await apiService.loginWithApple(credential.identityToken);
      await AsyncStorage.setItem('authToken', token);
      setUser(userData);
      
      // Initialize RevenueCat with user ID
      await purchasesService.initialize(userData._id);
      
      return { success: true };
    } catch (error: any) {
      if (error.code === 'ERR_CANCELED') return { success: false, message: 'Sign in cancelled' };
      return { success: false, message: error.message || 'Apple Sign-In failed. Ensure Apple Sign-In is enabled for this app in App Store Connect.' };
    }
  };

  const logout = async () => {
    try {
      await apiService.logout();
    } catch (error) {
      console.error('Error during logout:', error);
    } finally {
      await AsyncStorage.removeItem('authToken');
      setUser(null);
      setUserUsage(null);
    }
  };

  const isPremiumUser = () => {
    // Admin bypass for testing - enable all features for admin users
    const adminEmails = ['adamoreilly@gmail.com', 'admin@askchat.app', 'test@askchat.app'];
    const isAdmin = user?.email && adminEmails.includes(user.email);
    
    // Development bypass - uncomment the line below to enable all features for everyone
    // const isDevelopment = true;
    
    return isAdmin || (user?.subscriptionTier === 'premium' && user?.subscriptionStatus === 'active');
  };

  // Check if promotional message should be shown (every 3rd message for non-premium users)
  const shouldShowPromotionalMessage = () => {
    if (isPremiumUser()) return false;
    if (!userUsage) return false;
    return userUsage.messagesUsed > 0 && (userUsage.messagesUsed % 3 === 0);
  };

  const updatePremiumStatus = async (isPremium: boolean): Promise<void> => {
    if (!user) return;
    
    try {
      // Update local user state immediately for UI responsiveness
      setUser({
        ...user,
        subscriptionTier: isPremium ? 'premium' : undefined,
        subscriptionStatus: isPremium ? 'active' : undefined,
      });

      // In development mode, simulate unlimited usage
      if (isPremium && __DEV__) {
        setUserUsage({
          messagesUsed: 0,
          messagesLimit: 999999, // Unlimited for premium
          periodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          isLimitReached: false,
          timeUntilReset: 0,
        });
      } else if (isPremium) {
        // Ensure paywall logic never triggers for premium users
        setUserUsage(prev => ({
          messagesUsed: prev?.messagesUsed ?? 0,
          messagesLimit: prev?.messagesLimit ?? 999999,
          periodEnd: prev?.periodEnd ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          isLimitReached: false,
          timeUntilReset: 0,
        }));
      } else if (!isPremium) {
        // Refresh usage data for non-premium users
        await fetchUserUsage();
      }
      
      console.log('Premium status updated locally:', isPremium);
    } catch (error) {
      console.error('Error updating premium status:', error);
    }
  };

  const value: AuthContextType = {
    user,
    isLoading,
    userUsage,
    login,
    register,
    loginWithApple,
    logout,
    isPremiumUser,
    fetchUserUsage,
    shouldShowPromotionalMessage,
    updatePremiumStatus,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}; 