'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../auth/AdminAuthContext';
import { AdminDispatchOverviewDto } from '@localbite/shared-types';

export default function AdminDispatchConsolePage() {
  const router = useRouter();
  const { authState, user, idToken, logout } = useAdminAuth();

  const [overview, setOverview] = useState<AdminDispatchOverviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'UNASSIGNED' | 'ACTIVE' | 'RIDERS'>('UNASSIGNED');

  // Reassignment Modal State
  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [selectedNewRiderId, setSelectedNewRiderId] = useState('');
  const [reassignReason, setReassignReason] = useState('');
  const [reassignLoading, setReassignLoading] = useState(false);

  const fetchOverview = useCallback(async () => {
    if (!idToken) return;
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/admin/dispatch/overview`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setOverview(data.overview || data);
      }
    } catch {
      // Background poll
    } finally {
      setLoading(false);
    }
  }, [idToken]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'UNAUTHORIZED') {
      router.push('/unauthorized');
    } else if (authState === 'AUTHENTICATED') {
      fetchOverview();
      const interval = setInterval(fetchOverview, 8000); // 8s polling for operations board
      return () => clearInterval(interval);
    }
  }, [authState, router, fetchOverview]);

  const handleTriggerDispatch = async (orderId: string) => {
    if (!idToken) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/admin/orders/${orderId}/dispatch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Dispatch attempt failed');
      }
      setActionSuccess(`Dispatch evaluation triggered for order.`);
      fetchOverview();
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleOpenReassignModal = (task: any) => {
    setSelectedTask(task);
    setSelectedNewRiderId('');
    setReassignReason('Operational reassignment via Admin Console');
    setReassignModalOpen(true);
  };

  const handleSubmitReassignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idToken || !selectedTask || !selectedNewRiderId) return;

    setReassignLoading(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/admin/deliveries/${selectedTask.id}/reassign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          newRiderId: selectedNewRiderId,
          reason: reassignReason,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Reassignment failed');
      }

      setActionSuccess(`Delivery successfully reassigned to new partner.`);
      setReassignModalOpen(false);
      fetchOverview();
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setReassignLoading(false);
    }
  };

  const roleLabels = user?.roles.map((r) => r.role).join(', ') || 'operator';

  return (
    <div style={styles.container}>
      {/* Top Navbar */}
      <header style={styles.navbar}>
        <div style={styles.brandGroup}>
          <div style={styles.logoBadge}>LB</div>
          <div>
            <h1 style={styles.brandTitle}>Dispatch & Delivery Operations</h1>
            <span style={styles.brandSub}>Hyperlocal Microzone Matching & Realtime Tracking</span>
          </div>
        </div>

        <div style={styles.navRight}>
          <Link href="/" style={styles.navLink}>
            🏠 Overview
          </Link>
          <Link href="/orders" style={{ ...styles.navLink, color: '#F59E0B' }}>
            📦 Orders
          </Link>
          <Link href="/vendors" style={styles.navLink}>
            🏪 Vendors
          </Link>
          <Link href="/audit-logs" style={styles.navLink}>
            📋 Audit Trail
          </Link>

          <div style={styles.userProfile}>
            <div style={styles.userText}>
              <span style={styles.userName}>{user?.displayName || user?.email}</span>
              <span style={styles.userRole}>Grants: {roleLabels}</span>
            </div>
            <button onClick={logout} style={styles.logoutBtn}>
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Board */}
      <main style={styles.main}>
        {actionError && <div style={styles.errorBanner}>{actionError}</div>}
        {actionSuccess && <div style={styles.successBanner}>{actionSuccess}</div>}

        {/* Realtime Operations KPI Grid */}
        <div style={styles.kpiGrid}>
          <div
            style={{
              ...styles.kpiCard,
              borderColor: activeTab === 'UNASSIGNED' ? '#F59E0B' : '#E2E8F0',
            }}
            onClick={() => setActiveTab('UNASSIGNED')}
          >
            <div style={styles.kpiLabel}>Pending Dispatch</div>
            <div style={{ ...styles.kpiValue, color: '#D97706' }}>
              {overview?.pendingDispatchCount ?? overview?.unassignedOrders.length ?? 0}
            </div>
            <div style={styles.kpiSub}>Orders waiting for partner match</div>
          </div>

          <div
            style={{
              ...styles.kpiCard,
              borderColor: activeTab === 'ACTIVE' ? '#10B981' : '#E2E8F0',
            }}
            onClick={() => setActiveTab('ACTIVE')}
          >
            <div style={styles.kpiLabel}>Active In-Transit</div>
            <div style={{ ...styles.kpiValue, color: '#059669' }}>
              {overview?.activeDeliveriesCount ?? overview?.activeDeliveries.length ?? 0}
            </div>
            <div style={styles.kpiSub}>Deliveries en-route / in pickup</div>
          </div>

          <div
            style={{
              ...styles.kpiCard,
              borderColor: activeTab === 'RIDERS' ? '#3B82F6' : '#E2E8F0',
            }}
            onClick={() => setActiveTab('RIDERS')}
          >
            <div style={styles.kpiLabel}>Online Partners</div>
            <div style={{ ...styles.kpiValue, color: '#2563EB' }}>
              {overview?.onlineRidersCount ?? overview?.onlineRiders.length ?? 0}
            </div>
            <div style={styles.kpiSub}>Active telemetry in Koramangala</div>
          </div>

          <div style={styles.kpiCard}>
            <div style={styles.kpiLabel}>Delivery Issues</div>
            <div style={{ ...styles.kpiValue, color: '#DC2626' }}>
              {overview?.recentExceptionsCount ?? 0}
            </div>
            <div style={styles.kpiSub}>Open delivery exceptions reported</div>
          </div>
        </div>

        {/* Tab Controls */}
        <div style={styles.tabBar}>
          <button
            style={activeTab === 'UNASSIGNED' ? styles.tabBtnActive : styles.tabBtn}
            onClick={() => setActiveTab('UNASSIGNED')}
          >
            ⏳ Unassigned Orders Queue ({overview?.unassignedOrders.length ?? 0})
          </button>
          <button
            style={activeTab === 'ACTIVE' ? styles.tabBtnActive : styles.tabBtn}
            onClick={() => setActiveTab('ACTIVE')}
          >
            🛵 Active Deliveries ({overview?.activeDeliveries.length ?? 0})
          </button>
          <button
            style={activeTab === 'RIDERS' ? styles.tabBtnActive : styles.tabBtn}
            onClick={() => setActiveTab('RIDERS')}
          >
            👥 Online Partner Roster ({overview?.onlineRiders.length ?? 0})
          </button>
        </div>

        {/* TAB CONTENT: UNASSIGNED ORDERS */}
        {activeTab === 'UNASSIGNED' && (
          <div style={styles.contentCard}>
            <div style={styles.sectionHeader}>
              <div>
                <h2 style={styles.sectionTitle}>Unassigned Orders Queue</h2>
                <p style={styles.sectionDesc}>
                  Orders that have been placed and marked ready or approaching readiness, but do not
                  yet have an active delivery assignment.
                </p>
              </div>
              <button onClick={fetchOverview} style={styles.refreshBtn}>
                ⟳ Refresh Queue
              </button>
            </div>

            {loading ? (
              <div style={styles.loadingState}>Loading dispatch queue...</div>
            ) : (overview?.unassignedOrders.length ?? 0) === 0 ? (
              <div style={styles.emptyState}>
                ✓ Zero unassigned orders waiting for dispatch in Koramangala zone.
              </div>
            ) : (
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Order #</th>
                    <th style={styles.th}>Stall / Outlet</th>
                    <th style={styles.th}>Kitchen Status</th>
                    <th style={styles.th}>Time Waiting</th>
                    <th style={styles.th}>Dispatch Attempts</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {overview?.unassignedOrders.map((ord) => (
                    <tr key={ord.id} style={styles.tr}>
                      <td style={styles.tdBold}>#{ord.publicOrderNo}</td>
                      <td style={styles.td}>{ord.outletName}</td>
                      <td style={styles.td}>
                        <span style={styles.statusBadge}>{ord.status.toUpperCase()}</span>
                      </td>
                      <td style={styles.td}>
                        <span style={ord.waitingMinutes > 5 ? styles.waitLong : styles.waitNormal}>
                          {ord.waitingMinutes} mins
                        </span>
                      </td>
                      <td style={styles.td}>{ord.dispatchAttempts}</td>
                      <td style={styles.td}>
                        <button
                          onClick={() => handleTriggerDispatch(ord.id)}
                          style={styles.actionBtn}
                        >
                          ⚡ Dispatch Now
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB CONTENT: ACTIVE DELIVERIES */}
        {activeTab === 'ACTIVE' && (
          <div style={styles.contentCard}>
            <div style={styles.sectionHeader}>
              <div>
                <h2 style={styles.sectionTitle}>Active In-Transit Deliveries</h2>
                <p style={styles.sectionDesc}>
                  Live assigned delivery tasks with telemetry freshness indicators and operational
                  reassignment controls.
                </p>
              </div>
              <button onClick={fetchOverview} style={styles.refreshBtn}>
                ⟳ Refresh
              </button>
            </div>

            {loading ? (
              <div style={styles.loadingState}>Loading active deliveries...</div>
            ) : (overview?.activeDeliveries.length ?? 0) === 0 ? (
              <div style={styles.emptyState}>No deliveries currently active in this microzone.</div>
            ) : (
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Order #</th>
                    <th style={styles.th}>Pickup Stall</th>
                    <th style={styles.th}>Assigned Partner</th>
                    <th style={styles.th}>Partner Phone</th>
                    <th style={styles.th}>Delivery Status</th>
                    <th style={styles.th}>GPS Telemetry</th>
                    <th style={styles.th}>Operations</th>
                  </tr>
                </thead>
                <tbody>
                  {overview?.activeDeliveries.map((del) => (
                    <tr key={del.id} style={styles.tr}>
                      <td style={styles.tdBold}>#{del.publicOrderNo}</td>
                      <td style={styles.td}>{del.outletName}</td>
                      <td style={styles.tdBold}>{del.riderName}</td>
                      <td style={styles.td}>{del.riderPhone}</td>
                      <td style={styles.td}>
                        <span style={styles.activeStatusBadge}>
                          {del.status.replace(/_/g, ' ').toUpperCase()}
                        </span>
                      </td>
                      <td style={styles.td}>
                        {del.isStale ? (
                          <span style={styles.telemetryStale}>⚠️ Delayed (&gt;2m)</span>
                        ) : (
                          <span style={styles.telemetryLive}>🟢 Live GPS</span>
                        )}
                      </td>
                      <td style={styles.td}>
                        <button
                          onClick={() => handleOpenReassignModal(del)}
                          style={styles.reassignBtn}
                        >
                          🔄 Reassign
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB CONTENT: ONLINE PARTNERS */}
        {activeTab === 'RIDERS' && (
          <div style={styles.contentCard}>
            <div style={styles.sectionHeader}>
              <div>
                <h2 style={styles.sectionTitle}>Online Partner Roster</h2>
                <p style={styles.sectionDesc}>
                  Approved delivery partners currently on duty with live heartbeat telemetry.
                </p>
              </div>
              <button onClick={fetchOverview} style={styles.refreshBtn}>
                ⟳ Refresh
              </button>
            </div>

            {loading ? (
              <div style={styles.loadingState}>Loading delivery partners...</div>
            ) : (overview?.onlineRiders.length ?? 0) === 0 ? (
              <div style={styles.emptyState}>
                No delivery partners are currently online in this zone.
              </div>
            ) : (
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Partner Name</th>
                    <th style={styles.th}>Phone</th>
                    <th style={styles.th}>Availability</th>
                    <th style={styles.th}>Current Task</th>
                    <th style={styles.th}>Last Heartbeat</th>
                  </tr>
                </thead>
                <tbody>
                  {overview?.onlineRiders.map((rdr) => (
                    <tr key={rdr.id} style={styles.tr}>
                      <td style={styles.tdBold}>{rdr.name}</td>
                      <td style={styles.td}>{rdr.phone}</td>
                      <td style={styles.td}>
                        {rdr.isAvailable ? (
                          <span style={styles.availTag}>AVAILABLE FOR OFFERS</span>
                        ) : (
                          <span style={styles.busyTag}>BUSY / IN TRANSIT</span>
                        )}
                      </td>
                      <td style={styles.td}>{rdr.hasActiveTask ? 'Active Task' : 'None (Idle)'}</td>
                      <td style={styles.td}>
                        {rdr.lastLocationAt
                          ? new Date(rdr.lastLocationAt).toLocaleTimeString()
                          : 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </main>

      {/* Manual Reassignment Modal */}
      {reassignModalOpen && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <h3 style={styles.modalTitle}>Reassign Delivery Partner</h3>
            <p style={styles.modalSub}>
              Order #{selectedTask?.publicOrderNo} • Current Partner: {selectedTask?.riderName}
            </p>

            <form onSubmit={handleSubmitReassignment}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Select New Available Partner</label>
                <select
                  style={styles.select}
                  value={selectedNewRiderId}
                  onChange={(e) => setSelectedNewRiderId(e.target.value)}
                  required
                >
                  <option value="">-- Choose Approved Online Partner --</option>
                  {overview?.onlineRiders
                    .filter((r) => r.id !== selectedTask?.riderId)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.phone}) {r.isAvailable ? '• [Available]' : '• [Busy]'}
                      </option>
                    ))}
                </select>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Operational Reason (Required for Audit Trail)</label>
                <input
                  type="text"
                  style={styles.input}
                  value={reassignReason}
                  onChange={(e) => setReassignReason(e.target.value)}
                  placeholder="e.g. Vehicle puncture replacement / Rider unresponsive"
                  required
                />
              </div>

              <div style={styles.modalActions}>
                <button
                  type="button"
                  style={styles.modalCancelBtn}
                  onClick={() => setReassignModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reassignLoading || !selectedNewRiderId}
                  style={styles.modalConfirmBtn}
                >
                  {reassignLoading ? 'Reassigning...' : 'Confirm Reassignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#F8FAFC',
    color: '#0F172A',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  navbar: {
    backgroundColor: '#0F172A',
    color: '#FFFFFF',
    padding: '16px 28px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid #334155',
  },
  brandGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
  },
  logoBadge: {
    backgroundColor: '#EA580C',
    color: '#FFFFFF',
    fontWeight: 900,
    fontSize: '18px',
    padding: '8px 12px',
    borderRadius: '10px',
  },
  brandTitle: {
    margin: 0,
    fontSize: '18px',
    fontWeight: 800,
    letterSpacing: '-0.3px',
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
    color: '#CBD5E1',
    textDecoration: 'none',
    fontSize: '13px',
    fontWeight: 600,
  },
  userProfile: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    borderLeft: '1px solid #334155',
    paddingLeft: '16px',
  },
  userText: {
    display: 'flex',
    flexDirection: 'column',
  },
  userName: {
    fontSize: '13px',
    fontWeight: 700,
    color: '#F8FAFC',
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
    cursor: 'pointer',
    fontWeight: 600,
  },
  main: {
    maxWidth: '1320px',
    margin: '28px auto',
    padding: '0 24px',
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    color: '#991B1B',
    padding: '12px 18px',
    borderRadius: '8px',
    marginBottom: '20px',
    fontSize: '14px',
    fontWeight: 600,
  },
  successBanner: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
    padding: '12px 18px',
    borderRadius: '8px',
    marginBottom: '20px',
    fontSize: '14px',
    fontWeight: 600,
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '16px',
    marginBottom: '24px',
  },
  kpiCard: {
    backgroundColor: '#FFFFFF',
    border: '2px solid #E2E8F0',
    borderRadius: '14px',
    padding: '20px',
    cursor: 'pointer',
    transition: 'border-color 0.2s',
  },
  kpiLabel: {
    fontSize: '12px',
    fontWeight: 700,
    textTransform: 'uppercase',
    color: '#64748B',
    letterSpacing: '0.5px',
  },
  kpiValue: {
    fontSize: '32px',
    fontWeight: 900,
    margin: '6px 0',
  },
  kpiSub: {
    fontSize: '12px',
    color: '#94A3B8',
  },
  tabBar: {
    display: 'flex',
    gap: '8px',
    marginBottom: '20px',
    borderBottom: '1px solid #E2E8F0',
    paddingBottom: '8px',
  },
  tabBtn: {
    backgroundColor: 'transparent',
    border: 'none',
    padding: '10px 18px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 600,
    color: '#64748B',
    cursor: 'pointer',
  },
  tabBtnActive: {
    backgroundColor: '#0F172A',
    border: 'none',
    padding: '10px 18px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 700,
    color: '#FFFFFF',
    cursor: 'pointer',
  },
  contentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    border: '1px solid #E2E8F0',
    padding: '24px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
  },
  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  },
  sectionTitle: {
    fontSize: '18px',
    fontWeight: 800,
    margin: '0 0 4px 0',
  },
  sectionDesc: {
    fontSize: '13px',
    color: '#64748B',
    margin: 0,
  },
  refreshBtn: {
    backgroundColor: '#F1F5F9',
    border: '1px solid #CBD5E1',
    color: '#334155',
    padding: '8px 14px',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  loadingState: {
    padding: '32px',
    textAlign: 'center',
    color: '#64748B',
  },
  emptyState: {
    padding: '40px',
    textAlign: 'center',
    color: '#059669',
    backgroundColor: '#F0FDF4',
    borderRadius: '12px',
    fontWeight: 600,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  th: {
    padding: '12px 14px',
    borderBottom: '2px solid #E2E8F0',
    fontSize: '11px',
    fontWeight: 700,
    textTransform: 'uppercase',
    color: '#64748B',
    letterSpacing: '0.5px',
  },
  tr: {
    borderBottom: '1px solid #F1F5F9',
  },
  td: {
    padding: '12px 14px',
    fontSize: '13px',
    color: '#334155',
  },
  tdBold: {
    padding: '12px 14px',
    fontSize: '13px',
    fontWeight: 700,
    color: '#0F172A',
  },
  statusBadge: {
    backgroundColor: '#FEF3C7',
    color: '#D97706',
    padding: '4px 8px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 800,
  },
  activeStatusBadge: {
    backgroundColor: '#E0F2FE',
    color: '#0284C7',
    padding: '4px 8px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 800,
  },
  waitNormal: {
    color: '#059669',
    fontWeight: 600,
  },
  waitLong: {
    color: '#DC2626',
    fontWeight: 800,
  },
  telemetryLive: {
    color: '#16A34A',
    fontWeight: 700,
    fontSize: '12px',
  },
  telemetryStale: {
    color: '#D97706',
    fontWeight: 700,
    fontSize: '12px',
  },
  availTag: {
    backgroundColor: '#DCFCE7',
    color: '#15803D',
    padding: '3px 8px',
    borderRadius: '6px',
    fontSize: '10px',
    fontWeight: 800,
  },
  busyTag: {
    backgroundColor: '#F1F5F9',
    color: '#64748B',
    padding: '3px 8px',
    borderRadius: '6px',
    fontSize: '10px',
    fontWeight: 700,
  },
  actionBtn: {
    backgroundColor: '#EA580C',
    color: '#FFFFFF',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  reassignBtn: {
    backgroundColor: '#F1F5F9',
    border: '1px solid #CBD5E1',
    color: '#1E293B',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '28px',
    width: '480px',
    maxWidth: '90%',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
  },
  modalTitle: {
    fontSize: '20px',
    fontWeight: 800,
    margin: '0 0 6px 0',
  },
  modalSub: {
    fontSize: '13px',
    color: '#64748B',
    margin: '0 0 20px 0',
  },
  formGroup: {
    marginBottom: '16px',
  },
  label: {
    display: 'block',
    fontSize: '12px',
    fontWeight: 700,
    color: '#334155',
    marginBottom: '6px',
    textTransform: 'uppercase',
  },
  select: {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid #CBD5E1',
    fontSize: '14px',
    outline: 'none',
  },
  input: {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid #CBD5E1',
    fontSize: '14px',
    outline: 'none',
    boxSizing: 'border-box',
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '24px',
  },
  modalCancelBtn: {
    backgroundColor: '#F1F5F9',
    border: 'none',
    padding: '10px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 600,
    color: '#64748B',
    cursor: 'pointer',
  },
  modalConfirmBtn: {
    backgroundColor: '#EA580C',
    border: 'none',
    padding: '10px 18px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 700,
    color: '#FFFFFF',
    cursor: 'pointer',
  },
};
