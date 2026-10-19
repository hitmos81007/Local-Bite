'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useVendorAuth } from '../auth/VendorAuthContext';

interface VendorNavProps {
  children: React.ReactNode;
  activeOutletStatus?: { name: string; isPaused: boolean; isActive: boolean } | null;
}

export default function VendorNav({ children, activeOutletStatus }: VendorNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, activeVendor, vendorList, selectVendor, logout } = useVendorAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'Overview', href: '/dashboard', icon: '📊' },
    { label: 'Live Orders', href: '/dashboard/orders', icon: '🛎️' },
    { label: 'Outlets', href: '/dashboard/outlets', icon: '🏪' },
    { label: 'Menu & Catalog', href: '/dashboard/menu', icon: '🍲' },
    { label: 'Live Availability', href: '/dashboard/availability', icon: '⚡' },
    { label: 'Business Profile', href: '/dashboard/business-profile', icon: '🏢' },
    { label: 'Settlements & Payouts', href: '/dashboard/settlements', icon: '💰' },
    { label: 'Staff & Team', href: '/dashboard/staff', icon: '👥' },
    { label: 'Commercial Settings', href: '/dashboard/settings', icon: '📜' },
  ];

  return (
    <div style={styles.shell}>
      {/* Top Header */}
      <header style={styles.topHeader}>
        <div style={styles.headerLeft}>
          <button
            style={styles.mobileMenuBtn}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Navigation Menu"
          >
            ☰
          </button>
          <Link href="/dashboard" style={styles.brandLogo}>
            <span style={{ color: '#E94B2B', fontWeight: 800 }}>Local</span>
            <span style={{ color: '#1B2420', fontWeight: 800 }}>Bite</span>
            <span style={styles.brandBadge}>VENDOR</span>
          </Link>

          {/* Vendor Switcher */}
          {vendorList.length > 1 && (
            <select
              style={styles.vendorSelect}
              value={activeVendor?.vendorId || ''}
              onChange={(e) => selectVendor(e.target.value)}
            >
              {vendorList.map((m) => (
                <option key={m.vendorId} value={m.vendorId}>
                  {m.vendorName || `Vendor ${m.vendorId.slice(0, 6)}`} ({m.role})
                </option>
              ))}
            </select>
          )}

          {activeVendor && vendorList.length === 1 && (
            <span style={styles.vendorNameTag}>
              {activeVendor.vendorName || 'My Food Business'} ({activeVendor.role})
            </span>
          )}
        </div>

        <div style={styles.headerRight}>
          {activeOutletStatus && (
            <div style={styles.outletStatusBadge(activeOutletStatus.isPaused)}>
              <span style={styles.statusDot(activeOutletStatus.isPaused)}></span>
              <span>
                {activeOutletStatus.name}:{' '}
                {activeOutletStatus.isPaused ? 'Paused (Not Taking Orders)' : 'Live & Open'}
              </span>
            </div>
          )}

          <div style={styles.userProfile}>
            <span style={styles.userName}>
              {user?.displayName || user?.phoneE164 || 'Merchant'}
            </span>
            <button
              onClick={() => {
                logout();
                router.push('/login');
              }}
              style={styles.logoutBtn}
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area with Sidebar */}
      <div style={styles.bodyLayout}>
        {/* Sidebar */}
        <aside
          style={{
            ...styles.sidebar,
            ...(mobileMenuOpen ? styles.sidebarMobileOpen : {}),
          }}
        >
          <nav style={styles.navGroup}>
            <div style={styles.navSectionHeader}>OPERATIONS</div>
            {navItems.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== '/dashboard' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={styles.navLink(isActive)}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <span style={styles.navIcon}>{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <div style={{ ...styles.navSectionHeader, marginTop: '24px' }}>REGULATORY</div>
            <Link
              href="/onboarding/status"
              style={styles.navLink(pathname === '/onboarding/status')}
              onClick={() => setMobileMenuOpen(false)}
            >
              <span style={styles.navIcon}>🛡️</span>
              <span>Verification Status</span>
            </Link>
          </nav>

          <div style={styles.sidebarFooter}>
            <div style={{ fontSize: '11px', color: '#88908B' }}>LocalBite Merchant OS v0.4.0</div>
            <div style={{ fontSize: '11px', color: '#13795B', fontWeight: 600, marginTop: '2px' }}>
              Paise-Accurate Currency
            </div>
          </div>
        </aside>

        {/* Content Viewport */}
        <main style={styles.mainViewport}>{children}</main>
      </div>
    </div>
  );
}

const styles: Record<string, any> = {
  shell: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#FFFCF7',
    fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
  },
  topHeader: {
    height: '64px',
    backgroundColor: '#FFFFFF',
    borderBottom: '1px solid #E8E5DF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 24px',
    position: 'sticky',
    top: 0,
    zIndex: 100,
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  mobileMenuBtn: {
    display: 'none',
    background: 'none',
    border: 'none',
    fontSize: '22px',
    cursor: 'pointer',
    color: '#1B2420',
  },
  brandLogo: {
    textDecoration: 'none',
    fontSize: '20px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  brandBadge: {
    fontSize: '10px',
    fontWeight: 700,
    backgroundColor: '#FFF4EE',
    color: '#E94B2B',
    padding: '2px 6px',
    borderRadius: '4px',
    letterSpacing: '0.5px',
  },
  vendorSelect: {
    padding: '6px 12px',
    fontSize: '13px',
    borderRadius: '6px',
    border: '1px solid #D2CDC6',
    backgroundColor: '#F8F6F2',
    color: '#1B2420',
    fontWeight: 500,
  },
  vendorNameTag: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#59635E',
    backgroundColor: '#F3EFEA',
    padding: '4px 10px',
    borderRadius: '6px',
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  outletStatusBadge: (isPaused: boolean) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '12px',
    fontWeight: 600,
    padding: '6px 12px',
    borderRadius: '999px',
    backgroundColor: isPaused ? '#FEF3F2' : '#ECFDF3',
    color: isPaused ? '#B42318' : '#027A48',
    border: `1px solid ${isPaused ? '#FECDCA' : '#A6F4C5'}`,
  }),
  statusDot: (isPaused: boolean) => ({
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: isPaused ? '#D92D20' : '#12B76A',
  }),
  userProfile: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  userName: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#1B2420',
  },
  logoutBtn: {
    backgroundColor: 'transparent',
    border: '1px solid #D2CDC6',
    borderRadius: '6px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: 600,
    color: '#59635E',
    cursor: 'pointer',
  },
  bodyLayout: {
    display: 'flex',
    flex: 1,
  },
  sidebar: {
    width: '240px',
    backgroundColor: '#FFFFFF',
    borderRight: '1px solid #E8E5DF',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '20px 12px',
  },
  sidebarMobileOpen: {
    display: 'flex',
    position: 'fixed',
    left: 0,
    top: '64px',
    bottom: 0,
    zIndex: 99,
  },
  navGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  navSectionHeader: {
    fontSize: '10px',
    fontWeight: 700,
    color: '#88908B',
    padding: '0 12px 6px',
    letterSpacing: '0.8px',
  },
  navLink: (isActive: boolean) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px 12px',
    borderRadius: '8px',
    textDecoration: 'none',
    fontSize: '14px',
    fontWeight: isActive ? 700 : 500,
    color: isActive ? '#E94B2B' : '#414844',
    backgroundColor: isActive ? '#FFF4EE' : 'transparent',
    transition: 'background-color 0.15s ease',
  }),
  navIcon: {
    fontSize: '16px',
  },
  sidebarFooter: {
    padding: '12px',
    borderTop: '1px solid #F3EFEA',
  },
  mainViewport: {
    flex: 1,
    padding: '32px 40px',
    maxWidth: '1280px',
    width: '100%',
    boxSizing: 'border-box',
  },
};
