'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../auth/AdminAuthContext';
import AdminNav from '../components/AdminNav';
import { formatPaiseToInr, AdminDashboardMetricsDto } from '@localbite/shared-types';

interface PendingRider {
  id: string;
  user_id: string;
  name: string | null;
  phone: string | null;
  vehicle_type: string | null;
  applied_at: string;
  status: string;
}

export default function AdminHomePage() {
  const router = useRouter();
  const { authState, user, idToken, logout } = useAdminAuth();

  const [pendingRiders, setPendingRiders] = useState<PendingRider[]>([]);
  const [loadingRiders, setLoadingRiders] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // User moderation form
  const [targetUserId, setTargetUserId] = useState('');
  const [targetStatus, setTargetStatus] = useState<'active' | 'suspended' | 'closed'>('suspended');
  const [statusReason, setStatusReason] = useState('');
  const [isUpdatingUser, setIsUpdatingUser] = useState(false);

  const [metrics, setMetrics] = useState<AdminDashboardMetricsDto | null>(null);

  const fetchPendingRiders = useCallback(async () => {
    if (!idToken) return;
    setLoadingRiders(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const [ridersRes, metricsRes] = await Promise.all([
        fetch(`${apiBase}/v1/ops/riders/pending`, {
          headers: { Authorization: `Bearer ${idToken}` },
        }),
        fetch(`${apiBase}/v1/ops/dashboard-metrics`, {
          headers: { Authorization: `Bearer ${idToken}` },
        }),
      ]);
      if (ridersRes.ok) {
        const data = await ridersRes.json();
        setPendingRiders(data.riders || []);
      }
      if (metricsRes.ok) {
        const mData = await metricsRes.json();
        setMetrics(mData);
      }
    } catch {
      // fallback
    } finally {
      setLoadingRiders(false);
    }
  }, [idToken]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'UNAUTHORIZED') {
      router.push('/unauthorized');
    } else if (authState === 'AUTHENTICATED') {
      fetchPendingRiders();
    }
  }, [authState, router, fetchPendingRiders]);

  const handleReviewRider = async (riderId: string, status: 'approved' | 'rejected') => {
    if (!idToken) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const reason =
        status === 'approved'
          ? 'Identity and driving documents verified by platform operator'
          : 'Failed compliance check / unverified vehicle';

      const res = await fetch(`${apiBase}/v1/ops/riders/${riderId}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ status, reason }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to submit rider review');
      }

      setActionSuccess(`Rider successfully marked as ${status.toUpperCase()}`);
      fetchPendingRiders();
    } catch (err: unknown) {
      setActionError((err as Error).message || 'Review action failed');
    }
  };

  const handleUpdateUserStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idToken) return;
    setActionError(null);
    setActionSuccess(null);
    setIsUpdatingUser(true);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/ops/users/${targetUserId.trim()}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          status: targetStatus,
          reason: statusReason.trim(),
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to update user status');
      }

      setActionSuccess(`User ${targetUserId} status updated to ${targetStatus.toUpperCase()}`);
      setTargetUserId('');
      setStatusReason('');
    } catch (err: unknown) {
      setActionError((err as Error).message || 'Update status failed');
    } finally {
      setIsUpdatingUser(false);
    }
  };

  if (authState === 'INITIALIZING' || authState === 'UNAUTHENTICATED') {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.spinner}></div>
        <p style={{ marginTop: '16px', color: '#94A3B8' }}>
          Verifying operator credentials and RBAC clearances...
        </p>
      </div>
    );
  }

  const roleLabels = user?.roles.map((r) => r.role).join(', ') || 'operator';

  return (
    <div style={styles.container}>
      <AdminNav />

      {/* Main Operations Dashboard */}
      <main style={styles.main}>
        {/* Status Alerts */}
        {actionError && <div style={styles.errorBox}>{actionError}</div>}
        {actionSuccess && <div style={styles.successBox}>{actionSuccess}</div>}

        {/* Phase 09 Real Operations & Finance Overview KPI Grid */}
        <section style={styles.statsGrid}>
          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Orders Placed & Delivered</h3>
            <p style={styles.statValue}>
              {metrics
                ? `${metrics.ordersDeliveredCount} / ${metrics.ordersConfirmedCount}`
                : '...'}
            </p>
            <span style={styles.statSub}>Delivered / Total Confirmed</span>
          </div>

          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Gross Order Value</h3>
            <p style={{ ...styles.statValue, color: '#10B981' }}>
              {metrics ? formatPaiseToInr(metrics.grossOrderValuePaise) : '...'}
            </p>
            <span style={styles.statSub}>Gross merchandise value (Paise)</span>
          </div>

          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Platform Commission Earned</h3>
            <p style={{ ...styles.statValue, color: '#38BDF8' }}>
              {metrics ? formatPaiseToInr(metrics.platformCommissionEarnedPaise) : '...'}
            </p>
            <span style={styles.statSub}>10–15% agreement basis</span>
          </div>

          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Vendor Payable Outstanding</h3>
            <p style={{ ...styles.statValue, color: '#F59E0B' }}>
              {metrics ? formatPaiseToInr(metrics.vendorPayableOutstandingPaise) : '...'}
            </p>
            <span style={styles.statSub}>Accrued merchant liability</span>
          </div>

          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Open Support Tickets</h3>
            <p
              style={{
                ...styles.statValue,
                color: metrics?.openSupportTicketsCount ? '#EF4444' : '#10B981',
              }}
            >
              {metrics?.openSupportTicketsCount ?? '...'}
            </p>
            <a
              href="/ops/support"
              style={{
                color: '#38BDF8',
                fontSize: '12px',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Open Support Desk →
            </a>
          </div>

          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Pending Rider Reviews</h3>
            <p style={styles.statValue}>{pendingRiders.length}</p>
            <span style={styles.statSub}>Applicant onboarding queue</span>
          </div>
        </section>

        {/* Pending Rider Applications Queue */}
        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.cardTitle}>Rider Onboarding Review Queue</h2>
              <p style={styles.cardSub}>
                Verify delivery partner identities and vehicle permits before granting dispatch
                access.
              </p>
            </div>
            <button onClick={fetchPendingRiders} style={styles.secBtn}>
              Refresh Queue
            </button>
          </div>

          {loadingRiders ? (
            <div style={styles.subtleText}>Loading applicant queue...</div>
          ) : pendingRiders.length === 0 ? (
            <div style={styles.emptyCard}>
              ✓ All rider applications processed. Zero pending reviews in current queue.
            </div>
          ) : (
            <div style={styles.riderList}>
              {pendingRiders.map((rider) => (
                <div key={rider.id} style={styles.riderRow}>
                  <div>
                    <div style={styles.riderName}>{rider.name || 'Unnamed Applicant'}</div>
                    <div style={styles.riderMeta}>
                      Phone: <code>{rider.phone || 'N/A'}</code> • Vehicle:{' '}
                      <strong>{rider.vehicle_type || 'Bicycle/Motorcycle'}</strong> • Applied:{' '}
                      {new Date(rider.applied_at).toLocaleDateString()}
                    </div>
                  </div>
                  <div style={styles.actionBtns}>
                    <button
                      onClick={() => handleReviewRider(rider.id, 'approved')}
                      style={styles.approveBtn}
                    >
                      ✓ Approve Rider
                    </button>
                    <button
                      onClick={() => handleReviewRider(rider.id, 'rejected')}
                      style={styles.rejectBtn}
                    >
                      ✕ Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* User Account Status Moderation */}
        <section style={styles.card}>
          <h2 style={styles.cardTitle}>User Account Status Moderation</h2>
          <p style={styles.cardSub}>
            Suspend, reactivate, or close accounts across customers, riders, and vendors with an
            auditable justification.
          </p>

          <form onSubmit={handleUpdateUserStatus} style={styles.modForm}>
            <div style={styles.formRow}>
              <div style={styles.field}>
                <label style={styles.label}>Target User UUID</label>
                <input
                  type="text"
                  required
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldSmall}>
                <label style={styles.label}>New Status</label>
                <select
                  value={targetStatus}
                  onChange={(e) =>
                    setTargetStatus(e.target.value as 'active' | 'suspended' | 'closed')
                  }
                  style={styles.select}
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Operator Audit Justification (Minimum 3 characters)
              </label>
              <input
                type="text"
                required
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Reason for moderation action (persisted to immutable audit log)..."
                style={styles.input}
              />
            </div>

            <button
              type="submit"
              disabled={isUpdatingUser}
              style={{
                ...styles.submitBtn,
                opacity: isUpdatingUser ? 0.7 : 1,
              }}
            >
              {isUpdatingUser ? 'Applying Policy...' : 'Submit Moderation Decision'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  loadingContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0F172A',
  },
  spinner: {
    width: '40px',
    height: '40px',
    border: '3px solid #334155',
    borderTop: '3px solid #2563EB',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  navbar: {
    backgroundColor: '#1E293B',
    borderBottom: '1px solid #334155',
    padding: '16px 32px',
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
    backgroundColor: '#2563EB',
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
    color: '#F8FAFC',
    margin: 0,
  },
  brandSub: {
    fontSize: '12px',
    color: '#94A3B8',
  },
  navRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
  },
  navLink: {
    color: '#60A5FA',
    textDecoration: 'none',
    fontSize: '13px',
    fontWeight: '600',
  },
  userProfile: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    borderLeft: '1px solid #334155',
    paddingLeft: '16px',
  },
  userText: {
    display: 'flex',
    flexDirection: 'column',
    textAlign: 'right',
  },
  userName: {
    fontSize: '13px',
    fontWeight: '600',
    color: '#F8FAFC',
  },
  userRole: {
    fontSize: '11px',
    color: '#94A3B8',
  },
  logoutBtn: {
    backgroundColor: '#334155',
    border: '1px solid #475569',
    color: '#FCA5A5',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  main: {
    maxWidth: '1100px',
    margin: '32px auto',
    padding: '0 24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    color: '#FCA5A5',
    padding: '12px 16px',
    borderRadius: '8px',
    border: '1px solid #EF4444',
    fontSize: '14px',
  },
  successBox: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    color: '#86EFAC',
    padding: '12px 16px',
    borderRadius: '8px',
    border: '1px solid #22C55E',
    fontSize: '14px',
    fontWeight: '600',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '16px',
  },
  statCard: {
    backgroundColor: '#1E293B',
    padding: '20px',
    borderRadius: '12px',
    border: '1px solid #334155',
  },
  statLabel: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    margin: '0 0 6px 0',
  },
  statValue: {
    fontSize: '22px',
    fontWeight: '800',
    color: '#F8FAFC',
    margin: '0 0 4px 0',
  },
  statSub: {
    fontSize: '12px',
    color: '#64748B',
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: '12px',
    border: '1px solid #334155',
    padding: '24px',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '16px',
  },
  cardTitle: {
    fontSize: '18px',
    fontWeight: '700',
    color: '#F8FAFC',
    margin: '0 0 4px 0',
  },
  cardSub: {
    fontSize: '13px',
    color: '#94A3B8',
    margin: 0,
  },
  secBtn: {
    backgroundColor: '#334155',
    color: '#CBD5E1',
    border: '1px solid #475569',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    cursor: 'pointer',
  },
  subtleText: {
    color: '#94A3B8',
    fontSize: '13px',
    padding: '16px 0',
  },
  emptyCard: {
    padding: '24px',
    backgroundColor: '#0F172A',
    borderRadius: '8px',
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: '13px',
  },
  riderList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  riderRow: {
    backgroundColor: '#0F172A',
    border: '1px solid #334155',
    borderRadius: '8px',
    padding: '16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  riderName: {
    fontSize: '15px',
    fontWeight: '700',
    color: '#F8FAFC',
  },
  riderMeta: {
    fontSize: '12px',
    color: '#94A3B8',
    marginTop: '4px',
  },
  actionBtns: {
    display: 'flex',
    gap: '8px',
  },
  approveBtn: {
    backgroundColor: '#16A34A',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 14px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  rejectBtn: {
    backgroundColor: '#DC2626',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 14px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  modForm: {
    marginTop: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  formRow: {
    display: 'flex',
    gap: '16px',
    flexWrap: 'wrap',
  },
  field: {
    flex: 2,
    minWidth: '220px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  fieldSmall: {
    flex: 1,
    minWidth: '140px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  label: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#CBD5E1',
  },
  input: {
    backgroundColor: '#0F172A',
    border: '1px solid #334155',
    color: '#F8FAFC',
    padding: '10px 12px',
    borderRadius: '6px',
    fontSize: '13px',
    outline: 'none',
  },
  select: {
    backgroundColor: '#0F172A',
    border: '1px solid #334155',
    color: '#F8FAFC',
    padding: '10px 12px',
    borderRadius: '6px',
    fontSize: '13px',
    outline: 'none',
  },
  submitBtn: {
    backgroundColor: '#2563EB',
    color: '#FFFFFF',
    border: 'none',
    padding: '12px 20px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: '700',
    cursor: 'pointer',
    alignSelf: 'flex-start',
  },
};
