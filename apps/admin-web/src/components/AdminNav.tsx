'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAdminAuth } from '../auth/AdminAuthContext';

export default function AdminNav() {
  const pathname = usePathname();
  const { user, logout } = useAdminAuth();

  const navLinks = [
    { label: '📊 Overview', href: '/' },
    { label: '🛵 Live Dispatch', href: '/dispatch', color: '#10B981' },
    { label: '📦 Orders', href: '/orders', color: '#F59E0B' },
    { label: '🏪 Vendors', href: '/vendors', color: '#38BDF8' },
    { label: '🎧 Support', href: '/ops/support' },
    { label: '🚫 Cancellations', href: '/ops/cancellations' },
    { label: '💳 Refunds', href: '/ops/refunds' },
    { label: '📈 Finance', href: '/finance/overview' },
    { label: '📖 Ledger', href: '/finance/ledger' },
    { label: '🧾 Settlements', href: '/finance/vendor-settlements' },
    { label: '🛵 Rider Payouts', href: '/finance/rider-payouts' },
    { label: '⚖️ Reconciliation', href: '/finance/reconciliation' },
    { label: '🚩 Flags', href: '/settings/feature-flags' },
    { label: '📋 Audit', href: '/audit-logs' },
  ];

  const roleLabels = user?.roles.map((r) => r.role).join(', ') || 'operator';

  return (
    <header style={styles.navbar}>
      <div style={styles.topRow}>
        <div style={styles.brandGroup}>
          <Link
            href="/"
            style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '12px' }}
          >
            <div style={styles.logoBadge}>LB</div>
            <div>
              <h1 style={styles.brandTitle}>LocalBite Operations & Finance Console</h1>
              <span style={styles.brandSub}>
                Platform Administration, Double-Entry Ledger & Support
              </span>
            </div>
          </Link>
        </div>

        <div style={styles.userProfile}>
          <div style={styles.userText}>
            <span style={styles.userName}>
              {user?.displayName || user?.email || 'Admin Operator'}
            </span>
            <span style={styles.userRole}>Grants: {roleLabels}</span>
          </div>
          <button onClick={logout} style={styles.logoutBtn}>
            Sign Out
          </button>
        </div>
      </div>

      <nav style={styles.navRow}>
        {navLinks.map((item) => {
          const isActive =
            pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                ...styles.navLink,
                color: item.color || (isActive ? '#FFFFFF' : '#94A3B8'),
                backgroundColor: isActive ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
                fontWeight: isActive ? 700 : 500,
                borderBottom: isActive ? '2px solid #E23744' : '2px solid transparent',
              }}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

const styles: Record<string, React.CSSProperties> = {
  navbar: {
    backgroundColor: '#0F172A',
    borderBottom: '1px solid #1E293B',
    padding: '12px 24px 0 24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  topRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  logoBadge: {
    backgroundColor: '#E23744',
    color: '#FFFFFF',
    fontWeight: 800,
    fontSize: '18px',
    width: '38px',
    height: '38px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: '16px',
    fontWeight: 700,
    color: '#F8FAFC',
    margin: 0,
  },
  brandSub: {
    fontSize: '12px',
    color: '#64748B',
  },
  userProfile: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  userText: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
  },
  userName: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#E2E8F0',
  },
  userRole: {
    fontSize: '11px',
    color: '#94A3B8',
  },
  logoutBtn: {
    backgroundColor: '#334155',
    color: '#F8FAFC',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  navRow: {
    display: 'flex',
    gap: '8px',
    overflowX: 'auto',
    paddingBottom: '2px',
  },
  navLink: {
    padding: '8px 12px',
    borderRadius: '6px 6px 0 0',
    fontSize: '13px',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    transition: 'all 0.15s ease',
  },
};
