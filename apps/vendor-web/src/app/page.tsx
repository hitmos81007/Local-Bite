'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useVendorAuth } from '../auth/VendorAuthContext';
import { VendorMemberRole } from '@localbite/shared-types';

export default function VendorDashboardPage() {
  const router = useRouter();
  const { authState, user, activeVendor, vendorList, selectVendor, logout } = useVendorAuth();

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'staff' | 'manager'>('staff');
  const [isInviting, setIsInviting] = useState(false);
  const [inviteResult, setInviteResult] = useState<{ token: string; expiresAt: string } | null>(
    null,
  );
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'NO_MEMBERSHIP') {
      router.push('/unauthorized');
    } else if (authState === 'SUSPENDED') {
      router.push('/suspended');
    }
  }, [authState, router]);

  if (authState === 'INITIALIZING' || authState === 'UNAUTHENTICATED' || !activeVendor) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.spinner}></div>
        <p style={{ marginTop: '16px', color: '#6C757D', fontWeight: '500' }}>
          Verifying vendor credentials and active stall access...
        </p>
      </div>
    );
  }

  const handleGenerateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setInviteResult(null);

    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      setInviteError('Please provide a valid staff email address.');
      return;
    }

    setIsInviting(true);

    try {
      const token =
        typeof window !== 'undefined' ? localStorage.getItem('localbite_vendor_token') : null;
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/auth/vendor/invite`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          vendor_id: activeVendor.vendorId,
          email: inviteEmail.trim().toLowerCase(),
          role: inviteRole,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error?.message || 'Failed to generate invitation');
      }

      setInviteResult({
        token: data.invite.raw_token,
        expiresAt: data.invite.expires_at,
      });
      setInviteEmail('');
    } catch (err: unknown) {
      setInviteError((err as Error).message || 'Invitation failed');
    } finally {
      setIsInviting(false);
    }
  };

  const handleCopyToken = () => {
    if (inviteResult?.token) {
      navigator.clipboard.writeText(inviteResult.token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const isOwnerOrManager =
    activeVendor.role === VendorMemberRole.OWNER || activeVendor.role === VendorMemberRole.MANAGER;

  return (
    <div style={styles.container}>
      {/* Top Navbar */}
      <header style={styles.navbar}>
        <div style={styles.brandGroup}>
          <div style={styles.logoBadge}>LB</div>
          <div>
            <h1 style={styles.brandTitle}>LocalBite Vendor</h1>
            <span style={styles.brandSub}>Merchant & Kitchen Operations</span>
          </div>
        </div>

        <div style={styles.navRight}>
          {/* Vendor Switcher */}
          {vendorList.length > 1 ? (
            <div style={styles.switcherBox}>
              <label style={styles.switcherLabel}>Active Stall:</label>
              <select
                value={activeVendor.vendorId}
                onChange={(e) => selectVendor(e.target.value)}
                style={styles.select}
              >
                {vendorList.map((m) => (
                  <option key={m.vendorId} value={m.vendorId}>
                    {m.vendorName || m.vendorId} ({m.role.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div style={styles.stallBadge}>
              🏪 {activeVendor.vendorName || 'Street-Food Stall'} ({activeVendor.role.toUpperCase()}
              )
            </div>
          )}

          <div style={styles.userProfile}>
            <span style={styles.userEmail}>{user?.email || user?.phoneE164}</span>
            <button onClick={logout} style={styles.logoutBtn}>
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main style={styles.main}>
        {/* Stall Status Card */}
        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <span style={styles.statusPill}>● Offline / Closed Shift</span>
              <h2 style={styles.cardTitle}>{activeVendor.vendorName || 'Annapurna Tiffin'}</h2>
              <p style={styles.cardSub}>
                Vendor ID: <code>{activeVendor.vendorId}</code> • Your Role:{' '}
                <strong>{activeVendor.role.toUpperCase()}</strong>
              </p>
            </div>
            <div style={styles.actionPill}>Phase 03 Verified</div>
          </div>
          <p style={styles.stallDesc}>
            Identity authentication, multi-vendor switching, and RBAC permissions verified. Shift
            management, live kitchen order display, and menu controls will become active in
            subsequent phases.
          </p>
        </section>

        {/* Staff Management & Delegation Card */}
        <section style={styles.card}>
          <h3 style={styles.sectionTitle}>Stall Team & Staff Delegation</h3>
          <p style={styles.sectionDesc}>
            Invite kitchen assistants, cashiers, or managers to access this stall&apos;s order
            terminal without sharing passwords.
          </p>

          {isOwnerOrManager ? (
            <form onSubmit={handleGenerateInvite} style={styles.inviteForm}>
              <div style={styles.formRow}>
                <div style={styles.field}>
                  <label style={styles.fieldLabel}>Staff Email Address</label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="assistant@stall.com"
                    style={styles.input}
                  />
                </div>
                <div style={styles.fieldSmall}>
                  <label style={styles.fieldLabel}>Assigned Role</label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as 'staff' | 'manager')}
                    style={styles.selectField}
                  >
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>
              </div>

              {inviteError && <div style={styles.errorBox}>{inviteError}</div>}

              <button
                type="submit"
                disabled={isInviting}
                style={{
                  ...styles.inviteBtn,
                  opacity: isInviting ? 0.7 : 1,
                }}
              >
                {isInviting ? 'Generating Token...' : 'Generate 7-Day Invitation Token'}
              </button>
            </form>
          ) : (
            <div style={styles.noticeBox}>
              Only stall <strong>OWNER</strong> or <strong>MANAGER</strong> can invite new team
              members.
            </div>
          )}

          {inviteResult && (
            <div style={styles.tokenResultBox}>
              <div style={styles.tokenHeader}>
                <strong>✓ Invitation Token Generated</strong>
                <span style={styles.tokenExpiry}>
                  Expires: {new Date(inviteResult.expiresAt).toLocaleDateString()}
                </span>
              </div>
              <p style={{ margin: '6px 0', fontSize: '13px', color: '#495057' }}>
                Share this secure token with your staff member. They can join via{' '}
                <code>/accept-invite</code>:
              </p>
              <div style={styles.tokenDisplay}>
                <code style={{ wordBreak: 'break-all' }}>{inviteResult.token}</code>
                <button type="button" onClick={handleCopyToken} style={styles.copyBtn}>
                  {copied ? '✓ Copied' : 'Copy Token'}
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#F8F9FA',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  loadingContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
  },
  spinner: {
    width: '40px',
    height: '40px',
    border: '3px solid #E9ECEF',
    borderTop: '3px solid #2E7D32',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  navbar: {
    backgroundColor: '#FFFFFF',
    borderBottom: '1px solid #E9ECEF',
    padding: '16px 24px',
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
    width: '36px',
    height: '36px',
    borderRadius: '8px',
    backgroundColor: '#2E7D32',
    color: '#FFFFFF',
    fontWeight: '800',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '16px',
  },
  brandTitle: {
    fontSize: '18px',
    fontWeight: '800',
    color: '#1B2420',
    margin: 0,
  },
  brandSub: {
    fontSize: '12px',
    color: '#6C757D',
  },
  navRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  switcherBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  switcherLabel: {
    fontSize: '13px',
    color: '#6C757D',
    fontWeight: '600',
  },
  select: {
    padding: '6px 12px',
    borderRadius: '6px',
    border: '1px solid #CED4DA',
    fontSize: '13px',
    fontWeight: '600',
  },
  stallBadge: {
    backgroundColor: '#F1F8E9',
    color: '#2E7D32',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: '600',
    border: '1px solid #C8E6C9',
  },
  userProfile: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    borderLeft: '1px solid #E9ECEF',
    paddingLeft: '16px',
  },
  userEmail: {
    fontSize: '13px',
    color: '#495057',
    fontWeight: '500',
  },
  logoutBtn: {
    backgroundColor: 'transparent',
    border: '1px solid #CED4DA',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer',
    color: '#D32F2F',
  },
  main: {
    maxWidth: '900px',
    margin: '32px auto',
    padding: '0 24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    border: '1px solid #E9ECEF',
    padding: '24px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '12px',
  },
  statusPill: {
    display: 'inline-block',
    fontSize: '12px',
    fontWeight: '700',
    color: '#D32F2F',
    backgroundColor: '#FFEBEE',
    padding: '2px 8px',
    borderRadius: '4px',
    marginBottom: '6px',
  },
  cardTitle: {
    fontSize: '22px',
    fontWeight: '800',
    color: '#1B2420',
    margin: '0 0 4px 0',
  },
  cardSub: {
    fontSize: '13px',
    color: '#6C757D',
    margin: 0,
  },
  actionPill: {
    backgroundColor: '#E8F5E9',
    color: '#2E7D32',
    fontSize: '12px',
    fontWeight: '700',
    padding: '4px 8px',
    borderRadius: '6px',
  },
  stallDesc: {
    fontSize: '14px',
    color: '#495057',
    lineHeight: '22px',
    margin: '12px 0 0 0',
  },
  sectionTitle: {
    fontSize: '18px',
    fontWeight: '700',
    color: '#1B2420',
    margin: '0 0 6px 0',
  },
  sectionDesc: {
    fontSize: '13px',
    color: '#6C757D',
    margin: '0 0 20px 0',
  },
  inviteForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  formRow: {
    display: 'flex',
    gap: '16px',
    flexWrap: 'wrap',
  },
  field: {
    flex: 2,
    minWidth: '200px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  fieldSmall: {
    flex: 1,
    minWidth: '120px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  fieldLabel: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#495057',
  },
  input: {
    padding: '10px 12px',
    borderRadius: '6px',
    border: '1px solid #CED4DA',
    fontSize: '14px',
    outline: 'none',
  },
  selectField: {
    padding: '10px 12px',
    borderRadius: '6px',
    border: '1px solid #CED4DA',
    fontSize: '14px',
    outline: 'none',
    backgroundColor: '#FFFFFF',
  },
  inviteBtn: {
    backgroundColor: '#2E7D32',
    color: '#FFFFFF',
    border: 'none',
    padding: '12px 20px',
    borderRadius: '6px',
    fontWeight: '700',
    fontSize: '14px',
    cursor: 'pointer',
    alignSelf: 'flex-start',
  },
  noticeBox: {
    backgroundColor: '#FFF8E1',
    border: '1px solid #FFE082',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    color: '#F57F17',
  },
  errorBox: {
    backgroundColor: '#FFEBEE',
    color: '#D32F2F',
    padding: '10px 14px',
    borderRadius: '6px',
    fontSize: '13px',
  },
  tokenResultBox: {
    marginTop: '20px',
    padding: '16px',
    backgroundColor: '#F1F8E9',
    border: '1px solid #C8E6C9',
    borderRadius: '8px',
  },
  tokenHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '14px',
    color: '#2E7D32',
  },
  tokenExpiry: {
    fontSize: '12px',
    color: '#6C757D',
  },
  tokenDisplay: {
    marginTop: '10px',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    backgroundColor: '#FFFFFF',
    padding: '8px 12px',
    borderRadius: '6px',
    border: '1px solid #CED4DA',
  },
  copyBtn: {
    backgroundColor: '#2E7D32',
    color: '#FFFFFF',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '4px',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
};
