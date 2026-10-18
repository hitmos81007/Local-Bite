'use client';

import React from 'react';
import { useAdminAuth } from '../../auth/AdminAuthContext';

export default function AdminUnauthorizedPage() {
  const { user, logout } = useAdminAuth();

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.iconCircle}>🚫</div>
        <h1 style={styles.title}>403 — Operator Clearance Required</h1>
        <p style={styles.desc}>
          Authenticated as <strong>{user?.email || user?.phoneE164 || 'Current Identity'}</strong>.
          However, your account does not possess the requisite platform administrative grants (
          <code>admin_ops</code>, <code>finance_admin</code>, or <code>super_admin</code>).
        </p>

        <div style={styles.infoBox}>
          <strong>Access Restricted by Policy:</strong>
          <p style={{ margin: '6px 0 0 0', fontSize: '13px', color: '#94A3B8' }}>
            The LocalBite Operations Console is strictly restricted to verified staff and platform
            administrators. If you believe your operational duties require administrative access,
            contact the Platform Super Admin to request an explicit Role Grant in PostgreSQL.
          </p>
        </div>

        <div style={styles.actions}>
          <button onClick={logout} style={styles.logoutBtn}>
            Sign Out of Console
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
    backgroundColor: '#0F172A',
  },
  card: {
    backgroundColor: '#1E293B',
    maxWidth: '520px',
    width: '100%',
    padding: '36px',
    borderRadius: '16px',
    border: '1px solid #334155',
    textAlign: 'center',
    boxShadow: '0 20px 25px -5px rgba(0,0,0,0.5)',
  },
  iconCircle: {
    fontSize: '44px',
    marginBottom: '16px',
  },
  title: {
    fontSize: '22px',
    fontWeight: '800',
    color: '#F87171',
    margin: '0 0 12px 0',
  },
  desc: {
    fontSize: '14px',
    color: '#CBD5E1',
    lineHeight: '22px',
    margin: '0 0 20px 0',
  },
  infoBox: {
    backgroundColor: '#0F172A',
    border: '1px solid #334155',
    padding: '16px',
    borderRadius: '8px',
    textAlign: 'left',
    fontSize: '13px',
    color: '#E2E8F0',
    marginBottom: '24px',
  },
  actions: {
    display: 'flex',
    justifyContent: 'center',
  },
  logoutBtn: {
    backgroundColor: '#DC2626',
    color: '#FFFFFF',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '8px',
    fontWeight: '700',
    fontSize: '14px',
    cursor: 'pointer',
  },
};
