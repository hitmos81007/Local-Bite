'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useVendorAuth } from '../../auth/VendorAuthContext';

export default function VendorLoginPage() {
  const router = useRouter();
  const { login, authState, isLoading, error } = useVendorAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (authState === 'AUTHENTICATED') {
      router.push('/');
    } else if (authState === 'NO_MEMBERSHIP') {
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

  const handleQuickFill = (vendorEmail: string) => {
    setEmail(vendorEmail);
    setPassword('VendorPass123!');
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.badge}>Merchant Portal</div>
          <h1 style={styles.title}>LocalBite Vendor</h1>
          <p style={styles.subtitle}>
            Sign in to manage your street-food stall orders, kitchen display, and staff access.
          </p>
        </div>

        {error && <div style={styles.errorBox}>{error}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Vendor Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@annapurnatiffin.com"
              style={styles.input}
            />
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              style={styles.input}
            />
          </div>

          <button type="submit" disabled={isLoading} style={styles.button}>
            {isLoading ? 'Verifying Credentials...' : 'Sign In to Stall Portal'}
          </button>
        </form>

        <div style={styles.quickFillSection}>
          <p style={styles.quickFillTitle}>Quick Demo Test Accounts:</p>
          <div style={styles.quickFillButtons}>
            <button
              type="button"
              onClick={() => handleQuickFill('owner@annapurnatiffin.com')}
              style={styles.quickBtn}
            >
              Annapurna Tiffin (Owner)
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill('manager@annapurnatiffin.com')}
              style={styles.quickBtn}
            >
              Kitchen Manager
            </button>
          </div>
        </div>

        <div style={styles.inviteNotice}>
          Received a staff invitation link?{' '}
          <a href="/accept-invite" style={styles.link}>
            Accept Invite Token
          </a>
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
    backgroundColor: '#F8F9FA',
  },
  card: {
    backgroundColor: '#FFFFFF',
    maxWidth: '460px',
    width: '100%',
    padding: '36px',
    borderRadius: '16px',
    border: '1px solid #E9ECEF',
    boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
  },
  header: {
    marginBottom: '24px',
    textAlign: 'center',
  },
  badge: {
    display: 'inline-block',
    backgroundColor: '#E8F5E9',
    color: '#2E7D32',
    fontSize: '12px',
    fontWeight: '700',
    padding: '4px 10px',
    borderRadius: '12px',
    marginBottom: '8px',
  },
  title: {
    fontSize: '26px',
    fontWeight: '800',
    color: '#1B2420',
    margin: '0 0 8px 0',
  },
  subtitle: {
    fontSize: '14px',
    color: '#6C757D',
    margin: 0,
    lineHeight: '20px',
  },
  errorBox: {
    backgroundColor: '#FFEBEE',
    color: '#D32F2F',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
    borderLeft: '4px solid #D32F2F',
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
    color: '#495057',
  },
  input: {
    padding: '12px 14px',
    fontSize: '15px',
    borderRadius: '8px',
    border: '1px solid #CED4DA',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%',
  },
  button: {
    backgroundColor: '#2E7D32',
    color: '#FFFFFF',
    border: 'none',
    padding: '14px',
    fontSize: '15px',
    fontWeight: '700',
    borderRadius: '8px',
    cursor: 'pointer',
    marginTop: '8px',
  },
  quickFillSection: {
    marginTop: '24px',
    paddingTop: '16px',
    borderTop: '1px solid #E9ECEF',
  },
  quickFillTitle: {
    fontSize: '12px',
    fontWeight: '700',
    color: '#6C757D',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    margin: '0 0 10px 0',
  },
  quickFillButtons: {
    display: 'flex',
    gap: '8px',
  },
  quickBtn: {
    flex: 1,
    padding: '8px',
    fontSize: '12px',
    fontWeight: '600',
    backgroundColor: '#F1F8E9',
    color: '#2E7D32',
    border: '1px solid #C8E6C9',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  inviteNotice: {
    marginTop: '20px',
    textAlign: 'center',
    fontSize: '13px',
    color: '#6C757D',
  },
  link: {
    color: '#2E7D32',
    fontWeight: '600',
    textDecoration: 'none',
  },
};
