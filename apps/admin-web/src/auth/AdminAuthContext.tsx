'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AuthenticatedUser, RoleType, hasRole, UserStatus } from '@localbite/shared-types';

export type AdminAuthState = 'INITIALIZING' | 'UNAUTHENTICATED' | 'AUTHENTICATED' | 'UNAUTHORIZED';

export interface AdminAuthContextType {
  authState: AdminAuthState;
  user: AuthenticatedUser | null;
  idToken: string | null;
  isLoading: boolean;
  error: string | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isOpsAdmin: boolean;
  isFinanceAdmin: boolean;
  login: (email: string, password?: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  resetError: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

export const AdminAuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [authState, setAuthState] = useState<AdminAuthState>('INITIALIZING');
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved =
      typeof window !== 'undefined' ? localStorage.getItem('localbite_admin_token') : null;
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

      if (authenticatedUser.status !== UserStatus.ACTIVE) {
        setAuthState('UNAUTHORIZED');
        setIsLoading(false);
        return;
      }

      const hasAdminPermission = hasRole(authenticatedUser, [
        RoleType.ADMIN_OPS,
        RoleType.SUPER_ADMIN,
        RoleType.FINANCE_ADMIN,
      ]);

      if (hasAdminPermission) {
        setAuthState('AUTHENTICATED');
      } else {
        setAuthState('UNAUTHORIZED');
      }
      setIsLoading(false);
    } catch {
      setAuthState('UNAUTHENTICATED');
      setIsLoading(false);
    }
  };

  const login = async (email: string, _password?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      if (!email || !email.includes('@')) {
        throw new Error('Please enter a valid administrator email address');
      }

      const cleanEmail = email.trim().toLowerCase();
      // Format mock token for local/dev authentication
      const token = `test-token:admin-${cleanEmail.replace(/[^a-z0-9]/g, '')}:+919999000001:${cleanEmail}:Platform Operator`;

      if (typeof window !== 'undefined') {
        localStorage.setItem('localbite_admin_token', token);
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
      localStorage.removeItem('localbite_admin_token');
    }
    setUser(null);
    setIdToken(null);
    setAuthState('UNAUTHENTICATED');
  };

  const resetError = () => setError(null);

  const isSuperAdmin = user ? hasRole(user, RoleType.SUPER_ADMIN) : false;
  const isOpsAdmin = user ? hasRole(user, RoleType.ADMIN_OPS) : false;
  const isFinanceAdmin = user ? hasRole(user, RoleType.FINANCE_ADMIN) : false;
  const isAdmin = isSuperAdmin || isOpsAdmin || isFinanceAdmin;

  return (
    <AdminAuthContext.Provider
      value={{
        authState,
        user,
        idToken,
        isLoading,
        error,
        isAdmin,
        isSuperAdmin,
        isOpsAdmin,
        isFinanceAdmin,
        login,
        logout,
        resetError,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = (): AdminAuthContextType => {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
};
