'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AuthenticatedUser, VendorMembership } from '@localbite/shared-types';

export type VendorAuthState =
  'INITIALIZING' | 'UNAUTHENTICATED' | 'AUTHENTICATED' | 'NO_MEMBERSHIP' | 'SUSPENDED';

export interface VendorAuthContextType {
  authState: VendorAuthState;
  user: AuthenticatedUser | null;
  activeVendor: VendorMembership | null;
  vendorList: VendorMembership[];
  token: string | null;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password?: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  selectVendor: (vendorId: string) => void;
  acceptInvite: (token: string) => Promise<{ success: boolean; error?: string }>;
  resetError: () => void;
  refreshAuth: () => Promise<void>;
}


const VendorAuthContext = createContext<VendorAuthContextType | undefined>(undefined);

export const VendorAuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [authState, setAuthState] = useState<VendorAuthState>('INITIALIZING');
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [activeVendor, setActiveVendor] = useState<VendorMembership | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);

  useEffect(() => {
    // Initial load: check for stored mock session
    const saved =
      typeof window !== 'undefined' ? localStorage.getItem('localbite_vendor_token') : null;
    if (saved) {
      syncWithBackend(saved);
    } else {
      setAuthState('UNAUTHENTICATED');
    }
  }, []);

  const syncWithBackend = async (token: string) => {
    setIsLoading(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/auth/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        throw new Error('Authentication failed');
      }

      const data = await res.json();
      const authenticatedUser: AuthenticatedUser = data.user;
      setUser(authenticatedUser);
      setIdToken(token);

      if (authenticatedUser.status !== 'active') {
        setAuthState('SUSPENDED');
        setIsLoading(false);
        return;
      }

      const memberships = authenticatedUser.vendorMemberships.filter((m) => m.active);
      if (memberships.length === 0) {
        // Authenticated identity has no authorized vendor membership
        setAuthState('NO_MEMBERSHIP');
      } else {
        setAuthState('AUTHENTICATED');
        setActiveVendor(memberships[0] || null);
      }
      setIsLoading(false);
    } catch (err: unknown) {
      setAuthState('UNAUTHENTICATED');
      setIsLoading(false);
    }
  };

  const login = async (email: string, _password?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      if (!email || !email.includes('@')) {
        throw new Error('Please enter a valid email address');
      }

      // Format token for development/mock environment
      const cleanEmail = email.trim().toLowerCase();
      const token = `test-token:vendor-${cleanEmail.replace(/[^a-z0-9]/g, '')}:+919876543210:${cleanEmail}:Vendor Staff`;

      if (typeof window !== 'undefined') {
        localStorage.setItem('localbite_vendor_token', token);
      }

      await syncWithBackend(token);
      return { success: true };
    } catch (err: unknown) {
      const msg = (err as Error).message || 'Login failed';
      setError(msg);
      setIsLoading(false);
      return { success: false, error: msg };
    }
  };

  const logout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('localbite_vendor_token');
    }
    setUser(null);
    setActiveVendor(null);
    setIdToken(null);
    setAuthState('UNAUTHENTICATED');
  };

  const selectVendor = (vendorId: string) => {
    if (!user) return;
    const found = user.vendorMemberships.find((m) => m.vendorId === vendorId && m.active);
    if (found) {
      setActiveVendor(found);
    }
  };

  const acceptInvite = async (token: string) => {
    if (!token || !idToken) {
      return { success: false, error: 'Authentication and token required' };
    }
    setIsLoading(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/auth/vendor/accept-invite`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ token }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error?.message || 'Failed to accept invitation');
      }

      await syncWithBackend(idToken);
      return { success: true };
    } catch (err: unknown) {
      const msg = (err as Error).message || 'Failed to accept invite';
      setIsLoading(false);
      return { success: false, error: msg };
    }
  };

  const resetError = () => setError(null);

  const vendorList = user?.vendorMemberships.filter((m) => m.active) || [];

  return (
    <VendorAuthContext.Provider
      value={{
        authState,
        user,
        activeVendor,
        vendorList,
        token: idToken,
        isLoading,
        error,
        login,
        logout,
        selectVendor,
        acceptInvite,
        resetError,
        refreshAuth: async () => {
          if (idToken) await syncWithBackend(idToken);
        },
      }}
    >
      {children}
    </VendorAuthContext.Provider>
  );
};

export const useVendorAuth = (): VendorAuthContextType => {
  const ctx = useContext(VendorAuthContext);
  if (!ctx) {
    throw new Error('useVendorAuth must be used within VendorAuthProvider');
  }
  return ctx;
};
