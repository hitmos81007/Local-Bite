'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useVendorAuth } from '../../auth/VendorAuthContext';

function AcceptInviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { authState, acceptInvite, isLoading } = useVendorAuth();

  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const urlToken = searchParams.get('token');
    if (urlToken) {
      setToken(urlToken);
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token.trim()) {
      setError('Please provide a valid invitation token');
      return;
    }

    if (authState === 'UNAUTHENTICATED') {
      setError('Please log in with your email first before accepting an invitation.');
      return;
    }

    const res = await acceptInvite(token.trim());
    if (res.success) {
      setSuccess(true);
      setTimeout(() => {
        router.push('/');
      }, 1500);
    } else {
      setError(res.error || 'Failed to accept invitation');
    }
  };

  return (
    <div style={styles.card}>
      <div style={styles.header}>
        <div style={styles.badge}>Staff Invitation</div>
        <h1 style={styles.title}>Join Vendor Team</h1>
        <p style={styles.subtitle}>
          Enter the 64-character invitation token issued by your stall owner or manager to join
          their kitchen operations.
        </p>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}
      {success && (
        <div style={styles.successBox}>
          ✓ Invitation accepted successfully! Redirecting to stall dashboard...
        </div>
      )}

      {authState === 'UNAUTHENTICATED' && (
        <div style={styles.noticeBox}>
          <strong>Note:</strong> You must be signed in to link your identity with this stall.{' '}
          <a href="/login" style={styles.link}>
            Sign in first
          </a>
        </div>
      )}

      <form onSubmit={handleSubmit} style={styles.form}>
        <div style={styles.formGroup}>
          <label style={styles.label}>Invitation Token</label>
          <input
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="e.g. 8f4a3c1b..."
            style={styles.input}
            disabled={isLoading || success}
          />
        </div>

        <button
          type="submit"
          disabled={isLoading || success}
          style={{
            ...styles.button,
            opacity: isLoading || success ? 0.7 : 1,
          }}
        >
          {isLoading ? 'Accepting Invitation...' : 'Accept & Join Stall Team'}
        </button>
      </form>

      <div style={styles.footer}>
        <a href="/login" style={styles.backLink}>
          ← Back to Sign In
        </a>
      </div>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <div style={styles.container}>
      <Suspense fallback={<div style={{ color: '#6C757D' }}>Loading invitation...</div>}>
        <AcceptInviteContent />
      </Suspense>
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
    maxWidth: '480px',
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
    fontSize: '24px',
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
  successBox: {
    backgroundColor: '#E8F5E9',
    color: '#2E7D32',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
    borderLeft: '4px solid #2E7D32',
    fontWeight: '600',
  },
  noticeBox: {
    backgroundColor: '#FFF8E1',
    border: '1px solid #FFE082',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    color: '#F57F17',
    marginBottom: '20px',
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
    fontSize: '14px',
    fontFamily: 'monospace',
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
  footer: {
    marginTop: '24px',
    textAlign: 'center',
  },
  backLink: {
    color: '#6C757D',
    fontSize: '13px',
    textDecoration: 'none',
    fontWeight: '600',
  },
  link: {
    color: '#2E7D32',
    fontWeight: '700',
    textDecoration: 'underline',
  },
};
