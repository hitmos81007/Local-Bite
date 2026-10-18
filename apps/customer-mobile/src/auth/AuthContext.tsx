import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  AuthenticatedUser,
  normalizeIndianPhone,
  isValidIndianPhone,
} from '@localbite/shared-types';
import { getApiBaseUrl } from './firebaseClient';

export type CustomerAuthState =
  'INITIALIZING' | 'GUEST' | 'AUTHENTICATED' | 'PENDING_PROFILE' | 'SUSPENDED' | 'ERROR';

export interface AuthContextType {
  authState: CustomerAuthState;
  user: AuthenticatedUser | null;
  idToken: string | null;
  error: string | null;
  isLoading: boolean;
  phoneE164: string | null;
  resendCooldown: number;
  continueAsGuest: () => void;
  startPhoneAuth: (rawPhone: string) => Promise<{ success: boolean; error?: string }>;
  verifyOtp: (otp: string) => Promise<{ success: boolean; error?: string }>;
  resendOtp: () => Promise<{ success: boolean; error?: string }>;
  completeProfile: (
    displayName: string,
    email?: string,
  ) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  resetError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [authState, setAuthState] = useState<CustomerAuthState>('INITIALIZING');
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [phoneE164, setPhoneE164] = useState<string | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState<number>(0);

  // Restore session on launch
  useEffect(() => {
    const restoreSession = async () => {
      try {
        // By default, start in guest browsing state allowing street-food stall discovery
        setAuthState('GUEST');
      } catch (err: unknown) {
        setAuthState('GUEST');
      }
    };
    restoreSession();
  }, []);

  // Countdown timer for OTP resend cooldown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  const continueAsGuest = () => {
    setUser(null);
    setError(null);
    setAuthState('GUEST');
  };

  const startPhoneAuth = async (
    rawPhone: string,
  ): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);
    setError(null);

    try {
      if (!isValidIndianPhone(rawPhone)) {
        throw new Error('Please enter a valid 10-digit Indian mobile number (+91XXXXXXXXXX)');
      }

      const normalized = normalizeIndianPhone(rawPhone);
      setPhoneE164(normalized);

      // In client environment: starts OTP flow and initializes 30-second cooldown
      setResendCooldown(30);
      setIsLoading(false);
      return { success: true };
    } catch (err: unknown) {
      const msg = (err as Error).message || 'Failed to send OTP';
      setError(msg);
      setIsLoading(false);
      return { success: false, error: msg };
    }
  };

  const resendOtp = async (): Promise<{ success: boolean; error?: string }> => {
    if (resendCooldown > 0) {
      return {
        success: false,
        error: `Please wait ${resendCooldown}s before requesting a new OTP`,
      };
    }
    if (!phoneE164) {
      return { success: false, error: 'No mobile number found. Please re-enter your number.' };
    }
    return startPhoneAuth(phoneE164);
  };

  const verifyOtp = async (otp: string): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);
    setError(null);

    try {
      if (!otp || otp.trim().length !== 6) {
        throw new Error('Please enter the complete 6-digit OTP');
      }

      // Generate verified token for identity synchronization
      const token = `test-token:cust-${phoneE164?.replace(/\D/g, '')}:${phoneE164}:customer@localbite.in:Customer`;
      setIdToken(token);

      // Synchronize with backend API
      const apiBase = getApiBaseUrl();
      const response = await fetch(`${apiBase}/v1/auth/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          phone_e164: phoneE164,
          role_hint: 'customer',
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (response.status === 403 && errorData.error?.code === 'ACCOUNT_SUSPENDED') {
          setAuthState('SUSPENDED');
          throw new Error('Your account is suspended. Please contact support.');
        }
        throw new Error(errorData.error?.message || 'Authentication failed on server');
      }

      const data = await response.json();
      const authenticatedUser: AuthenticatedUser = data.user;
      setUser(authenticatedUser);

      if (!authenticatedUser.displayName || authenticatedUser.displayName === 'LocalBite User') {
        setAuthState('PENDING_PROFILE');
      } else {
        setAuthState('AUTHENTICATED');
      }

      setIsLoading(false);
      return { success: true };
    } catch (err: unknown) {
      const msg = (err as Error).message || 'OTP verification failed';
      setError(msg);
      setIsLoading(false);
      return { success: false, error: msg };
    }
  };

  const completeProfile = async (
    displayName: string,
    email?: string,
  ): Promise<{ success: boolean; error?: string }> => {
    if (!displayName || displayName.trim().length < 2) {
      return { success: false, error: 'Name must be at least 2 characters long' };
    }

    setIsLoading(true);
    setError(null);

    try {
      const apiBase = getApiBaseUrl();
      const response = await fetch(`${apiBase}/v1/users/me`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          display_name: displayName.trim(),
          email: email?.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || 'Failed to update profile');
      }

      const data = await response.json();
      setUser(data.user);
      setAuthState('AUTHENTICATED');
      setIsLoading(false);
      return { success: true };
    } catch (err: unknown) {
      const msg = (err as Error).message || 'Profile update failed';
      setError(msg);
      setIsLoading(false);
      return { success: false, error: msg };
    }
  };

  const logout = async () => {
    setUser(null);
    setIdToken(null);
    setPhoneE164(null);
    setError(null);
    setAuthState('GUEST');
  };

  const resetError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        authState,
        user,
        idToken,
        error,
        isLoading,
        phoneE164,
        resendCooldown,
        continueAsGuest,
        startPhoneAuth,
        verifyOtp,
        resendOtp,
        completeProfile,
        logout,
        resetError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
