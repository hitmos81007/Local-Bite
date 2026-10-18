import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  AuthenticatedUser,
  RiderOnboardingStatus,
  normalizeIndianPhone,
  isValidIndianPhone,
} from '@localbite/shared-types';
import { getApiBaseUrl } from './firebaseClient';

export type RiderAuthState =
  | 'INITIALIZING'
  | 'UNAUTHENTICATED'
  | 'PENDING_PROFILE'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'SUSPENDED'
  | 'REJECTED'
  | 'ERROR';

export interface RiderAuthContextType {
  authState: RiderAuthState;
  user: AuthenticatedUser | null;
  riderStatus: RiderOnboardingStatus | null;
  error: string | null;
  isLoading: boolean;
  phoneE164: string | null;
  idToken: string | null;
  resendCooldown: number;
  startPhoneAuth: (rawPhone: string) => Promise<{ success: boolean; error?: string }>;
  verifyOtp: (otp: string) => Promise<{ success: boolean; error?: string }>;
  resendOtp: () => Promise<{ success: boolean; error?: string }>;
  completeRiderProfile: (
    name: string,
    vehicleType: string,
  ) => Promise<{ success: boolean; error?: string }>;
  checkStatus: () => Promise<void>;
  logout: () => Promise<void>;
  resetError: () => void;
}

const RiderAuthContext = createContext<RiderAuthContextType | undefined>(undefined);

export const RiderAuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [authState, setAuthState] = useState<RiderAuthState>('INITIALIZING');
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [riderStatus, setRiderStatus] = useState<RiderOnboardingStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [phoneE164, setPhoneE164] = useState<string | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState<number>(0);

  useEffect(() => {
    // Initial launch: unauthenticated rider welcome
    setAuthState('UNAUTHENTICATED');
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => setResendCooldown((p) => Math.max(0, p - 1)), 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const startPhoneAuth = async (rawPhone: string) => {
    setIsLoading(true);
    setError(null);
    try {
      if (!isValidIndianPhone(rawPhone)) {
        throw new Error('Please enter a valid 10-digit Indian phone number');
      }
      const normalized = normalizeIndianPhone(rawPhone);
      setPhoneE164(normalized);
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

  const resendOtp = async () => {
    if (resendCooldown > 0 || !phoneE164) {
      return { success: false, error: 'Cannot resend yet' };
    }
    return startPhoneAuth(phoneE164);
  };

  const verifyOtp = async (otp: string) => {
    setIsLoading(true);
    setError(null);
    try {
      if (!otp || otp.trim().length !== 6) {
        throw new Error('Please enter the complete 6-digit OTP');
      }

      const token = `test-token:rider-${phoneE164?.replace(/\D/g, '')}:${phoneE164}:rider@localbite.in:Delivery Partner`;
      setIdToken(token);

      const apiBase = getApiBaseUrl();
      const response = await fetch(`${apiBase}/v1/auth/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          phone_e164: phoneE164,
          role_hint: 'rider', // Explicit rider role assignment request
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || 'Rider authentication failed');
      }

      const data = await response.json();
      const authenticatedUser: AuthenticatedUser = data.user;
      setUser(authenticatedUser);

      const status = authenticatedUser.riderProfile?.onboardingStatus || 'pending';
      setRiderStatus(status);

      if (!authenticatedUser.displayName || authenticatedUser.displayName === 'LocalBite User') {
        setAuthState('PENDING_PROFILE');
      } else if (status === 'approved') {
        setAuthState('APPROVED');
      } else if (status === 'suspended') {
        setAuthState('SUSPENDED');
      } else if (status === 'rejected') {
        setAuthState('REJECTED');
      } else {
        setAuthState('PENDING_APPROVAL');
      }

      setIsLoading(false);
      return { success: true };
    } catch (err: unknown) {
      const msg = (err as Error).message || 'Failed to verify OTP';
      setError(msg);
      setIsLoading(false);
      return { success: false, error: msg };
    }
  };

  const completeRiderProfile = async (displayName: string, vehicleType: string) => {
    setIsLoading(true);
    setError(null);
    try {
      if (!displayName || displayName.trim().length < 2) {
        throw new Error('Name must be at least 2 characters');
      }

      const apiBase = getApiBaseUrl();
      const response = await fetch(`${apiBase}/v1/users/me`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          display_name: displayName.trim(),
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update rider profile');
      }

      const data = await response.json();
      setUser(data.user);

      // Transition to onboarding review gate
      const status = data.user.riderProfile?.onboardingStatus || 'pending';
      setRiderStatus(status);
      if (status === 'approved') {
        setAuthState('APPROVED');
      } else {
        setAuthState('PENDING_APPROVAL');
      }

      setIsLoading(false);
      return { success: true };
    } catch (err: unknown) {
      const msg = (err as Error).message || 'Profile setup failed';
      setError(msg);
      setIsLoading(false);
      return { success: false, error: msg };
    }
  };

  const checkStatus = async () => {
    if (!idToken) return;
    try {
      const apiBase = getApiBaseUrl();
      const res = await fetch(`${apiBase}/v1/rider/me`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        const status = data.rider.onboarding_status;
        setRiderStatus(status);
        if (status === 'approved') setAuthState('APPROVED');
        else if (status === 'suspended') setAuthState('SUSPENDED');
        else if (status === 'rejected') setAuthState('REJECTED');
        else setAuthState('PENDING_APPROVAL');
      }
    } catch {
      // ignore
    }
  };

  const logout = async () => {
    setUser(null);
    setIdToken(null);
    setPhoneE164(null);
    setRiderStatus(null);
    setError(null);
    setAuthState('UNAUTHENTICATED');
  };

  const resetError = () => setError(null);

  return (
    <RiderAuthContext.Provider
      value={{
        authState,
        user,
        riderStatus,
        error,
        isLoading,
        phoneE164,
        idToken,
        resendCooldown,
        startPhoneAuth,
        verifyOtp,
        resendOtp,
        completeRiderProfile,
        checkStatus,
        logout,
        resetError,
      }}
    >
      {children}
    </RiderAuthContext.Provider>
  );
};

export const useRiderAuth = (): RiderAuthContextType => {
  const context = useContext(RiderAuthContext);
  if (!context) {
    throw new Error('useRiderAuth must be used within RiderAuthProvider');
  }
  return context;
};
