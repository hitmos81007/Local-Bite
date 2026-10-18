'use client';

import React from 'react';
import { useVendorAuth } from '../../auth/VendorAuthContext';

export default function VendorUnauthorizedPage() {
  const { user, logout } = useVendorAuth();

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.iconCircle}>🔒</div>
        <h1 style={styles.title}>No Vendor Membership Found</h1>
        <p style={styles.desc}>
          Signed in as <strong>{user?.email || 'User'}</strong>, but this identity does not hold an
          active membership in any registered street-food stall.
        </p>
        <div style={styles.infoBox}>
          <strong>Why am I seeing this?</strong>
          <p style={{ margin: '6px 0 0 0', fontSize: '13px', color: '#6C757D' }}>
            Merchant portal access requires backend-verified membership (`VendorMember`). Merely
            registering an account does not permit access to merchant operations or kitchen
            displays.
          </p>
        </div>

        <div style={styles.actions}>
          <a href="/accept-invite" style={styles.primaryLink}>
            Accept Staff Invite Token
          </a>
          <button onClick={logout} style={styles.logoutBtn}>
            Sign Out
          </button>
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
    maxWidth: '500px',
    width: '100%',
    padding: '36px',
    borderRadius: '16px',
    border: '1px solid #E9ECEF',
    textAlign: 'center',
    boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
  },
  iconCircle: {
    fontSize: '40px',
    marginBottom: '16px',
  },
  title: {
    fontSize: '22px',
    fontWeight: '800',
    color: '#1B2420',
    margin: '0 0 10px 0',
  },
  desc: {
    fontSize: '14px',
    color: '#495057',
    lineHeight: '22px',
    margin: '0 0 20px 0',
  },
  infoBox: {
    backgroundColor: '#FFF8E1',
    border: '1px solid #FFE082',
    padding: '16px',
    borderRadius: '8px',
    textAlign: 'left',
    fontSize: '14px',
    color: '#F57F17',
    marginBottom: '24px',
  },
  actions: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  primaryLink: {
    backgroundColor: '#2E7D32',
    color: '#FFFFFF',
    padding: '12px',
    borderRadius: '8px',
    textDecoration: 'none',
    fontWeight: '700',
    fontSize: '14px',
  },
  logoutBtn: {
    backgroundColor: 'transparent',
    border: 'none',
    color: '#D32F2F',
    cursor: 'pointer',
    fontWeight: '600',
    padding: '8px',
  },
};
