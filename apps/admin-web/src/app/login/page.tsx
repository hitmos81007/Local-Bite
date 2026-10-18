'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../auth/AdminAuthContext';

export default function AdminLoginPage() {
  const router = useRouter();
  const { login, authState, isLoading, error } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (authState === 'AUTHENTICATED') {
      router.push('/');
    } else if (authState === 'UNAUTHORIZED') {
      router.push('/unauthorized');
    }
  }, [authState, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await login(email, password);
    if (result.success) {
      router.push('/');
    }
  };

  const handleQuickFill = (adminEmail: string) => {
    setEmail(adminEmail);
    setPassword('InternalOpsSecret123!');
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.badge}>Security Perimeter</div>
          <h1 style={styles.title}>LocalBite Operations</h1>
          <p style={styles.subtitle}>
            Authorized platform personnel only. Access to rider onboarding, dispatch monitoring, and
            audit logs.
          </p>
        </div>

        {error && <div style={styles.errorBox}>{error}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Operator Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@localbite.internal"
              style={styles.input}
            />
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Password / Token</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••••••"
              style={styles.input}
            />
          </div>

          <button type="submit" disabled={isLoading} style={styles.button}>
            {isLoading ? 'Verifying Security Clearance...' : 'Authenticate Operator'}
          </button>
        </form>

        <div style={styles.quickFillSection}>
          <p style={styles.quickFillTitle}>Quick Demo Test Credentials:</p>
          <div style={styles.quickFillButtons}>
            <button
              type="button"
              onClick={() => handleQuickFill('ops.lead@localbite.internal')}
              style={styles.quickBtn}
            >
              Operations Lead
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill('super.admin@localbite.internal')}
              style={styles.quickBtn}
            >
              Super Admin
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill('unauthorized.guest@gmail.com')}
              style={{ ...styles.quickBtn, color: '#C62828', borderColor: '#FFCDD2' }}
              title="Demonstrates 403 / unauthorized gating for non-admin accounts"
            >
              Non-Admin (Test 403)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '24px',
    backgroundColor: '#0F172A',
  },
  card: {
    backgroundColor: '#1E293B',
    maxWidth: '460px',
    width: '100%',
    padding: '36px',
    borderRadius: '16px',
    border: '1px solid #334155',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)',
  },
  header: {
    marginBottom: '24px',
    textAlign: 'center',
  },
  badge: {
    display: 'inline-block',
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    color: '#F87171',
    fontSize: '11px',
    fontWeight: '700',
    letterSpacing: '1px',
    textTransform: 'uppercase',
    padding: '4px 10px',
    borderRadius: '12px',
    marginBottom: '8px',
  },
  title: {
    fontSize: '24px',
    fontWeight: '800',
    color: '#F8FAFC',
    margin: '0 0 8px 0',
  },
  subtitle: {
    fontSize: '13px',
    color: '#94A3B8',
    margin: 0,
    lineHeight: '19px',
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    color: '#FCA5A5',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
    borderLeft: '4px solid #EF4444',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  label: {
    fontSize: '13px',
    fontWeight: '600',
    color: '#CBD5E1',
  },
  input: {
    padding: '12px 14px',
    fontSize: '14px',
    borderRadius: '8px',
    border: '1px solid #475569',
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%',
  },
  button: {
    backgroundColor: '#2563EB',
    color: '#FFFFFF',
    border: 'none',
    padding: '14px',
    fontSize: '14px',
    fontWeight: '700',
    borderRadius: '8px',
    cursor: 'pointer',
    marginTop: '8px',
  },
  quickFillSection: {
    marginTop: '24px',
    paddingTop: '16px',
    borderTop: '1px solid #334155',
  },
  quickFillTitle: {
    fontSize: '11px',
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    margin: '0 0 10px 0',
  },
  quickFillButtons: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  quickBtn: {
    padding: '8px 12px',
    fontSize: '12px',
    fontWeight: '600',
    backgroundColor: '#334155',
    color: '#E2E8F0',
    border: '1px solid #475569',
    borderRadius: '6px',
    cursor: 'pointer',
    textAlign: 'left',
  },
};
