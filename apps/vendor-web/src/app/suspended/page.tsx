'use client';

import React from 'react';
import { useVendorAuth } from '../../auth/VendorAuthContext';

export default function VendorSuspendedPage() {
  const { user, logout } = useVendorAuth();

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.iconCircle}>⚠️</div>
        <h1 style={styles.title}>Account Suspended</h1>
        <p style={styles.desc}>
          The merchant account associated with <strong>{user?.email || 'this user'}</strong> has
          been temporarily suspended or deactivated by platform operations.
        </p>

        <div style={styles.infoBox}>
          <strong>What does this mean?</strong>
          <p style={{ margin: '6px 0 0 0', fontSize: '13px', color: '#856404' }}>
            Kitchen orders, live stall status, and catalog edits have been paused for this account.
            Please reach out to LocalBite Merchant Partner Support or Platform Operations to review
            your compliance documents and account status.
          </p>
        </div>

        <div style={styles.actions}>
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
    color: '#D32F2F',
    margin: '0 0 10px 0',
  },
  desc: {
    fontSize: '14px',
    color: '#495057',
    lineHeight: '22px',
    margin: '0 0 20px 0',
  },
  infoBox: {
    backgroundColor: '#FFF3CD',
    border: '1px solid #FFEEBA',
    padding: '16px',
    borderRadius: '8px',
    textAlign: 'left',
    fontSize: '14px',
    color: '#856404',
    marginBottom: '24px',
  },
  actions: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  logoutBtn: {
    backgroundColor: '#2E7D32',
    color: '#FFFFFF',
    border: 'none',
    padding: '12px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: '700',
    fontSize: '14px',
  },
};
