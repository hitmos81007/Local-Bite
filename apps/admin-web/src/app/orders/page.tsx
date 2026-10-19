'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../auth/AdminAuthContext';
import { formatPaiseToInr } from '@localbite/shared-types';

interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  unitPricePaise: number;
}

interface OrderSummary {
  id: string;
  publicOrderNo: string;
  status: string;
  paymentStatus: string;
  totalPaise: number;
  foodSubtotalPaise: number;
  placedAt: string;
  acceptedAt?: string;
  readyAt?: string;
  cancelledAt?: string;
  rejectionReason?: string;
  estimatedPrepMinutes?: number;
  outletId: string;
  outletName?: string;
  customerName?: string;
  customerPhoneMasked?: string;
  itemsCount: number;
  items?: OrderItem[];
  refundStatus?: string;
}

interface ExceptionsData {
  unacceptedOverdue: any[];
  longPreparing: any[];
  rejectedPrepaid: any[];
  counts: {
    unacceptedOverdueCount: number;
    longPreparingCount: number;
    rejectedPrepaidCount: number;
  };
}

export default function AdminOrdersOperationsPage() {
  const router = useRouter();
  const { authState, idToken, user, logout } = useAdminAuth();

  const [activeTab, setActiveTab] = useState<'EXCEPTIONS' | 'ALL_ORDERS'>('EXCEPTIONS');
  const [exceptions, setExceptions] = useState<ExceptionsData | null>(null);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderSummary | null>(null);

  const fetchExceptions = useCallback(async () => {
    if (!idToken) return;
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/admin/orders/exceptions`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setExceptions(data);
      }
    } catch {
      // fallback
    }
  }, [idToken]);

  const fetchAllOrders = useCallback(async () => {
    if (!idToken) return;
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const statusParam = selectedStatusFilter !== 'all' ? `?status=${selectedStatusFilter}` : '';
      const res = await fetch(`${apiBase}/v1/admin/orders${statusParam}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } catch {
      // fallback
    }
  }, [idToken, selectedStatusFilter]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      await Promise.all([fetchExceptions(), fetchAllOrders()]);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load order operations data');
    } finally {
      setIsLoading(false);
    }
  }, [fetchExceptions, fetchAllOrders]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'UNAUTHORIZED') {
      router.push('/unauthorized');
    } else if (authState === 'AUTHENTICATED') {
      loadData();
    }
  }, [authState, router, loadData]);

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  const getMinutesAgo = (dateStr?: string) => {
    if (!dateStr) return 0;
    try {
      const diffMs = Date.now() - new Date(dateStr).getTime();
      return Math.max(0, Math.floor(diffMs / (60 * 1000)));
    } catch {
      return 0;
    }
  };

  const roleLabels = user?.roles.map((r) => r.role).join(', ') || 'operator';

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

  return (
    <div style={styles.container}>
      {/* Top Navbar */}
      <header style={styles.navbar}>
        <div style={styles.brandGroup}>
          <div style={styles.logoBadge}>LB</div>
          <div>
            <h1 style={styles.brandTitle}>LocalBite Operations Console</h1>
            <span style={styles.brandSub}>Live Fulfilment & Exception Management</span>
          </div>
        </div>

        <div style={styles.navRight}>
          <Link href="/" style={styles.navLink}>
            ⚡ Overview
          </Link>
          <Link href="/dispatch" style={{ ...styles.navLink, color: '#10B981', fontWeight: 700 }}>
            🛵 Live Dispatch
          </Link>
          <Link href="/orders" style={{ ...styles.navLink, color: '#F59E0B', fontWeight: 700 }}>
            📦 Orders & Exceptions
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

      {/* Main Container */}
      <main style={styles.main}>
        {/* Page Header */}
        <div style={styles.pageHeader}>
          <div>
            <h2 style={styles.pageHeading}>Vendor Order Fulfilment & Operations Monitoring</h2>
            <p style={styles.pageSub}>
              Authoritative view of active kitchen queues, SLA threshold escalations, and financial
              exceptions across all vendor stalls.
            </p>
          </div>
          <button style={styles.refreshBtn} onClick={loadData}>
            ⟳ Refresh Queues
          </button>
        </div>

        {errorMsg && <div style={styles.errorAlert}>⚠️ {errorMsg}</div>}

        {/* Operational Metrics Cards */}
        <div style={styles.metricsGrid}>
          <div style={styles.metricCard}>
            <div style={styles.metricLabel}>Total Orders Feed</div>
            <div style={styles.metricValue}>{orders.length}</div>
            <div style={styles.metricSub}>Recorded in platform</div>
          </div>

          <div
            style={{
              ...styles.metricCard,
              borderColor:
                (exceptions?.counts?.unacceptedOverdueCount || 0) > 0 ? '#EF4444' : '#334155',
            }}
          >
            <div style={styles.metricLabel}>Unaccepted Overdue (&gt;5m)</div>
            <div
              style={{
                ...styles.metricValue,
                color:
                  (exceptions?.counts?.unacceptedOverdueCount || 0) > 0 ? '#EF4444' : '#F1F5F9',
              }}
            >
              {exceptions?.counts?.unacceptedOverdueCount || 0}
            </div>
            <div style={styles.metricSub}>Vendor acceptance SLA breached</div>
          </div>

          <div
            style={{
              ...styles.metricCard,
              borderColor:
                (exceptions?.counts?.longPreparingCount || 0) > 0 ? '#F59E0B' : '#334155',
            }}
          >
            <div style={styles.metricLabel}>Long Preparation (&gt;45m)</div>
            <div
              style={{
                ...styles.metricValue,
                color: (exceptions?.counts?.longPreparingCount || 0) > 0 ? '#F59E0B' : '#F1F5F9',
              }}
            >
              {exceptions?.counts?.longPreparingCount || 0}
            </div>
            <div style={styles.metricSub}>Kitchen delays / overload</div>
          </div>

          <div
            style={{
              ...styles.metricCard,
              borderColor:
                (exceptions?.counts?.rejectedPrepaidCount || 0) > 0 ? '#F43F5E' : '#334155',
            }}
          >
            <div style={styles.metricLabel}>Prepaid Rejections</div>
            <div
              style={{
                ...styles.metricValue,
                color: (exceptions?.counts?.rejectedPrepaidCount || 0) > 0 ? '#F43F5E' : '#F1F5F9',
              }}
            >
              {exceptions?.counts?.rejectedPrepaidCount || 0}
            </div>
            <div style={styles.metricSub}>Refund liability booked in ledger</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div style={styles.tabBar}>
          <button
            style={{
              ...styles.tabBtn,
              ...(activeTab === 'EXCEPTIONS' ? styles.tabBtnActive : {}),
            }}
            onClick={() => setActiveTab('EXCEPTIONS')}
          >
            ⚠️ Operational Exceptions (
            {(exceptions?.counts?.unacceptedOverdueCount || 0) +
              (exceptions?.counts?.longPreparingCount || 0) +
              (exceptions?.counts?.rejectedPrepaidCount || 0)}
            )
          </button>
          <button
            style={{
              ...styles.tabBtn,
              ...(activeTab === 'ALL_ORDERS' ? styles.tabBtnActive : {}),
            }}
            onClick={() => setActiveTab('ALL_ORDERS')}
          >
            📋 All Platform Orders ({orders.length})
          </button>
        </div>

        {isLoading ? (
          <div style={styles.loadingBox}>
            <div style={styles.spinner}></div>
            <p style={{ marginTop: '12px', color: '#94A3B8' }}>Loading order streams...</p>
          </div>
        ) : activeTab === 'EXCEPTIONS' ? (
          <div style={styles.exceptionsContainer}>
            {/* 1. Unaccepted Overdue Orders */}
            <div style={styles.sectionCard}>
              <div style={styles.sectionHeaderRow}>
                <h3 style={styles.sectionTitle}>
                  🚨 Overdue Orders Awaiting Vendor Decision (&gt;5m)
                </h3>
                <span style={styles.countBadge}>
                  {exceptions?.unacceptedOverdue?.length || 0} orders
                </span>
              </div>
              <p style={styles.sectionDesc}>
                These orders have been paid and confirmed by the customer, but the vendor outlet has
                not responded within the 5-minute SLA threshold.
              </p>

              {exceptions?.unacceptedOverdue && exceptions.unacceptedOverdue.length > 0 ? (
                <div style={styles.tableWrap}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Order Ref</th>
                        <th style={styles.th}>Outlet Name</th>
                        <th style={styles.th}>Placed At</th>
                        <th style={styles.th}>Elapsed</th>
                        <th style={styles.th}>Items</th>
                        <th style={styles.th}>Total</th>
                        <th style={styles.th}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {exceptions.unacceptedOverdue.map((ord: any) => (
                        <tr key={ord.id} style={styles.tr}>
                          <td style={styles.tdBold}>
                            {ord.publicOrderNo || ord.id.substring(0, 8).toUpperCase()}
                          </td>
                          <td style={styles.td}>{ord.outlet?.displayName || ord.outletId}</td>
                          <td style={styles.td}>{formatDate(ord.placedAt)}</td>
                          <td style={{ ...styles.td, color: '#EF4444', fontWeight: 700 }}>
                            {getMinutesAgo(ord.placedAt)} mins ago
                          </td>
                          <td style={styles.td}>{ord.items?.length || 0} items</td>
                          <td style={styles.td}>{formatPaiseToInr(ord.totalPaise)}</td>
                          <td style={styles.td}>
                            <span style={styles.statusPlaced}>Awaiting Decision</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={styles.emptyNotice}>
                  ✓ No unaccepted orders exceeding SLA threshold. All vendors are responding
                  promptly.
                </div>
              )}
            </div>

            {/* 2. Long Preparation Delay Orders */}
            <div style={styles.sectionCard}>
              <div style={styles.sectionHeaderRow}>
                <h3 style={styles.sectionTitle}>⏱️ Long Kitchen Preparation Orders (&gt;45m)</h3>
                <span style={styles.countBadge}>
                  {exceptions?.longPreparing?.length || 0} orders
                </span>
              </div>
              <p style={styles.sectionDesc}>
                These orders have been in PREPARING status for more than 45 minutes, indicating
                potential kitchen backlog or failure to mark food ready.
              </p>

              {exceptions?.longPreparing && exceptions.longPreparing.length > 0 ? (
                <div style={styles.tableWrap}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Order Ref</th>
                        <th style={styles.th}>Outlet Name</th>
                        <th style={styles.th}>Prep Started</th>
                        <th style={styles.th}>Cooking Duration</th>
                        <th style={styles.th}>Items</th>
                        <th style={styles.th}>Total</th>
                        <th style={styles.th}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {exceptions.longPreparing.map((ord: any) => (
                        <tr key={ord.id} style={styles.tr}>
                          <td style={styles.tdBold}>
                            {ord.publicOrderNo || ord.id.substring(0, 8).toUpperCase()}
                          </td>
                          <td style={styles.td}>{ord.outlet?.displayName || ord.outletId}</td>
                          <td style={styles.td}>{formatDate(ord.acceptedAt || ord.placedAt)}</td>
                          <td style={{ ...styles.td, color: '#F59E0B', fontWeight: 700 }}>
                            {getMinutesAgo(ord.acceptedAt || ord.placedAt)} mins cooking
                          </td>
                          <td style={styles.td}>{ord.items?.length || 0} items</td>
                          <td style={styles.td}>{formatPaiseToInr(ord.totalPaise)}</td>
                          <td style={styles.td}>
                            <span style={styles.statusPreparing}>Cooking Active</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={styles.emptyNotice}>
                  ✓ No orders experiencing excessive cooking delay (&gt;45m).
                </div>
              )}
            </div>

            {/* 3. Rejected Prepaid Orders */}
            <div style={styles.sectionCard}>
              <div style={styles.sectionHeaderRow}>
                <h3 style={styles.sectionTitle}>
                  💰 Rejected Prepaid Orders Requiring Financial Settlement
                </h3>
                <span style={styles.countBadge}>
                  {exceptions?.rejectedPrepaid?.length || 0} orders
                </span>
              </div>
              <p style={styles.sectionDesc}>
                These orders were paid by customers but rejected by vendors. Double-entry accounting
                reversals have booked a liability against platform reserves.
              </p>

              {exceptions?.rejectedPrepaid && exceptions.rejectedPrepaid.length > 0 ? (
                <div style={styles.tableWrap}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Order Ref</th>
                        <th style={styles.th}>Outlet Name</th>
                        <th style={styles.th}>Cancelled At</th>
                        <th style={styles.th}>Vendor Reason</th>
                        <th style={styles.th}>Refund Amount</th>
                        <th style={styles.th}>Refund Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {exceptions.rejectedPrepaid.map((ord: any) => (
                        <tr key={ord.id} style={styles.tr}>
                          <td style={styles.tdBold}>
                            {ord.publicOrderNo || ord.id.substring(0, 8).toUpperCase()}
                          </td>
                          <td style={styles.td}>{ord.outlet?.displayName || ord.outletId}</td>
                          <td style={styles.td}>{formatDate(ord.cancelledAt || ord.placedAt)}</td>
                          <td style={{ ...styles.td, color: '#EF4444' }}>
                            {ord.rejectionReason || 'No reason specified'}
                          </td>
                          <td style={{ ...styles.td, fontWeight: 700, color: '#38BDF8' }}>
                            {formatPaiseToInr(ord.totalPaise)}
                          </td>
                          <td style={styles.td}>
                            <span style={styles.statusRefunded}>
                              {ord.refunds && ord.refunds.length > 0
                                ? ord.refunds[0].status.toUpperCase()
                                : 'LIABILITY BOOKED'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={styles.emptyNotice}>✓ No pending prepaid rejection liabilities.</div>
              )}
            </div>
          </div>
        ) : (
          /* All Orders Feed Tab */
          <div style={styles.allOrdersContainer}>
            <div style={styles.filterRow}>
              <div style={styles.filterGroup}>
                <label style={styles.filterLabel}>Status Filter:</label>
                <select
                  style={styles.selectInput}
                  value={selectedStatusFilter}
                  onChange={(e) => setSelectedStatusFilter(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="PLACED">Placed</option>
                  <option value="ACCEPTED">Accepted</option>
                  <option value="PREPARING">Preparing</option>
                  <option value="READY_FOR_PICKUP">Ready For Pickup</option>
                  <option value="CANCELLED">Cancelled / Rejected</option>
                </select>
              </div>
            </div>

            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Order Ref</th>
                    <th style={styles.th}>Outlet</th>
                    <th style={styles.th}>Placed At</th>
                    <th style={styles.th}>Items</th>
                    <th style={styles.th}>Total (INR)</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Payment</th>
                    <th style={styles.th}>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        style={{ ...styles.td, textAlign: 'center', padding: '32px' }}
                      >
                        No orders found matching criteria.
                      </td>
                    </tr>
                  ) : (
                    orders.map((ord) => (
                      <tr key={ord.id} style={styles.tr}>
                        <td style={styles.tdBold}>{ord.publicOrderNo}</td>
                        <td style={styles.td}>{ord.outletName || ord.outletId}</td>
                        <td style={styles.td}>{formatDate(ord.placedAt)}</td>
                        <td style={styles.td}>{ord.itemsCount}</td>
                        <td style={styles.td}>{formatPaiseToInr(ord.totalPaise)}</td>
                        <td style={styles.td}>
                          <span
                            style={{
                              ...styles.badge,
                              ...(ord.status === 'PLACED'
                                ? styles.statusPlaced
                                : ord.status === 'ACCEPTED'
                                  ? styles.statusAccepted
                                  : ord.status === 'PREPARING'
                                    ? styles.statusPreparing
                                    : ord.status === 'READY_FOR_PICKUP'
                                      ? styles.statusReady
                                      : styles.statusCancelled),
                            }}
                          >
                            {ord.status}
                          </span>
                        </td>
                        <td style={styles.td}>
                          <span style={styles.paymentBadge}>{ord.paymentStatus}</span>
                        </td>
                        <td style={styles.td}>
                          <button style={styles.viewBtn} onClick={() => setSelectedOrder(ord)}>
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Modal: Order Inspection */}
        {selectedOrder && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalCard}>
              <div style={styles.modalHeader}>
                <h3 style={styles.modalTitle}>Order #{selectedOrder.publicOrderNo}</h3>
                <button style={styles.closeBtn} onClick={() => setSelectedOrder(null)}>
                  ✕
                </button>
              </div>

              <div style={styles.modalBody}>
                <div style={styles.infoGrid}>
                  <div>
                    <span style={styles.infoLabel}>Current Status</span>
                    <span style={styles.infoVal}>{selectedOrder.status}</span>
                  </div>
                  <div>
                    <span style={styles.infoLabel}>Payment Status</span>
                    <span style={styles.infoVal}>{selectedOrder.paymentStatus}</span>
                  </div>
                  <div>
                    <span style={styles.infoLabel}>Stall / Outlet</span>
                    <span style={styles.infoVal}>
                      {selectedOrder.outletName || selectedOrder.outletId}
                    </span>
                  </div>
                  <div>
                    <span style={styles.infoLabel}>Total Bill</span>
                    <span style={styles.infoVal}>{formatPaiseToInr(selectedOrder.totalPaise)}</span>
                  </div>
                  <div>
                    <span style={styles.infoLabel}>Placed At</span>
                    <span style={styles.infoVal}>{formatDate(selectedOrder.placedAt)}</span>
                  </div>
                  {selectedOrder.estimatedPrepMinutes && (
                    <div>
                      <span style={styles.infoLabel}>Prep Estimate</span>
                      <span style={styles.infoVal}>~{selectedOrder.estimatedPrepMinutes} mins</span>
                    </div>
                  )}
                  {selectedOrder.rejectionReason && (
                    <div style={{ gridColumn: 'span 2' }}>
                      <span style={styles.infoLabel}>Rejection Reason</span>
                      <span style={{ ...styles.infoVal, color: '#EF4444' }}>
                        {selectedOrder.rejectionReason}
                      </span>
                    </div>
                  )}
                </div>

                <div style={styles.dispatchNotice}>
                  <strong>Phase 07 Scope Note:</strong> This order is managed by the vendor up to
                  READY_FOR_PICKUP. Rider dispatch algorithms and delivery partner tracking will
                  activate in Phase 08.
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

const styles: Record<string, any> = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#090D16',
    color: '#F1F5F9',
    fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
  },
  navbar: {
    backgroundColor: '#0F172A',
    borderBottom: '1px solid #1E293B',
    padding: '12px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    backgroundColor: '#F59E0B',
    color: '#000000',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 900,
    fontSize: '16px',
  },
  brandTitle: {
    fontSize: '15px',
    fontWeight: 700,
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
    gap: '18px',
  },
  navLink: {
    color: '#CBD5E1',
    textDecoration: 'none',
    fontSize: '13px',
    fontWeight: 500,
  },
  userProfile: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    paddingLeft: '12px',
    borderLeft: '1px solid #334155',
  },
  userText: {
    display: 'flex',
    flexDirection: 'column',
    textAlign: 'right',
  },
  userName: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#F1F5F9',
  },
  userRole: {
    fontSize: '10px',
    color: '#94A3B8',
  },
  logoutBtn: {
    backgroundColor: '#334155',
    color: '#F1F5F9',
    border: 'none',
    padding: '6px 10px',
    borderRadius: '4px',
    fontSize: '11px',
    cursor: 'pointer',
    fontWeight: 600,
  },
  main: {
    padding: '24px',
    maxWidth: '1440px',
    margin: '0 auto',
  },
  pageHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '20px',
  },
  pageHeading: {
    fontSize: '20px',
    fontWeight: 800,
    color: '#F8FAFC',
    margin: '0 0 6px 0',
  },
  pageSub: {
    fontSize: '13px',
    color: '#94A3B8',
    margin: 0,
    maxWidth: '800px',
  },
  refreshBtn: {
    backgroundColor: '#1E293B',
    color: '#38BDF8',
    border: '1px solid #334155',
    padding: '8px 14px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  errorAlert: {
    backgroundColor: '#450A0A',
    border: '1px solid #991B1B',
    color: '#FCA5A5',
    padding: '12px 16px',
    borderRadius: '6px',
    marginBottom: '16px',
    fontSize: '13px',
  },
  metricsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '16px',
    marginBottom: '24px',
  },
  metricCard: {
    backgroundColor: '#0F172A',
    border: '1px solid #1E293B',
    borderRadius: '8px',
    padding: '16px',
  },
  metricLabel: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#94A3B8',
    marginBottom: '6px',
  },
  metricValue: {
    fontSize: '26px',
    fontWeight: 800,
    color: '#F8FAFC',
    marginBottom: '4px',
  },
  metricSub: {
    fontSize: '11px',
    color: '#64748B',
  },
  tabBar: {
    display: 'flex',
    gap: '10px',
    borderBottom: '1px solid #1E293B',
    marginBottom: '20px',
  },
  tabBtn: {
    padding: '10px 16px',
    backgroundColor: 'transparent',
    border: 'none',
    borderBottom: '2px solid transparent',
    color: '#94A3B8',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  tabBtnActive: {
    color: '#F59E0B',
    borderBottomColor: '#F59E0B',
  },
  sectionCard: {
    backgroundColor: '#0F172A',
    border: '1px solid #1E293B',
    borderRadius: '8px',
    padding: '18px',
    marginBottom: '20px',
  },
  sectionHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '4px',
  },
  sectionTitle: {
    fontSize: '15px',
    fontWeight: 700,
    color: '#F8FAFC',
    margin: 0,
  },
  countBadge: {
    backgroundColor: '#1E293B',
    padding: '2px 8px',
    borderRadius: '12px',
    fontSize: '11px',
    color: '#94A3B8',
    fontWeight: 600,
  },
  sectionDesc: {
    fontSize: '12px',
    color: '#64748B',
    margin: '0 0 16px 0',
  },
  emptyNotice: {
    padding: '20px',
    textAlign: 'center',
    color: '#10B981',
    backgroundColor: '#064E3B15',
    border: '1px dashed #064E3B40',
    borderRadius: '6px',
    fontSize: '13px',
  },
  tableWrap: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '12px',
  },
  th: {
    textAlign: 'left',
    padding: '10px 12px',
    borderBottom: '1px solid #1E293B',
    color: '#64748B',
    fontWeight: 600,
    textTransform: 'uppercase',
    fontSize: '10px',
  },
  tr: {
    borderBottom: '1px solid #1E293B40',
  },
  td: {
    padding: '10px 12px',
    color: '#CBD5E1',
  },
  tdBold: {
    padding: '10px 12px',
    fontWeight: 700,
    color: '#F8FAFC',
  },
  badge: {
    padding: '2px 8px',
    borderRadius: '4px',
    fontSize: '10px',
    fontWeight: 700,
  },
  statusPlaced: {
    backgroundColor: '#0284C720',
    color: '#38BDF8',
    border: '1px solid #0284C740',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '11px',
  },
  statusAccepted: {
    backgroundColor: '#05966920',
    color: '#34D399',
    border: '1px solid #05966940',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '11px',
  },
  statusPreparing: {
    backgroundColor: '#D9770620',
    color: '#FBBF24',
    border: '1px solid #D9770640',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '11px',
  },
  statusReady: {
    backgroundColor: '#04785720',
    color: '#10B981',
    border: '1px solid #04785740',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '11px',
  },
  statusCancelled: {
    backgroundColor: '#DC262620',
    color: '#F87171',
    border: '1px solid #DC262640',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '11px',
  },
  statusRefunded: {
    backgroundColor: '#4C1D9520',
    color: '#A78BFA',
    border: '1px solid #4C1D9540',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: 700,
  },
  paymentBadge: {
    backgroundColor: '#1E293B',
    color: '#94A3B8',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '10px',
    fontWeight: 600,
  },
  viewBtn: {
    backgroundColor: '#1E293B',
    color: '#F8FAFC',
    border: '1px solid #334155',
    padding: '4px 8px',
    borderRadius: '4px',
    fontSize: '11px',
    cursor: 'pointer',
  },
  filterRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '14px',
  },
  filterGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  filterLabel: {
    fontSize: '12px',
    color: '#94A3B8',
    fontWeight: 500,
  },
  selectInput: {
    backgroundColor: '#0F172A',
    border: '1px solid #334155',
    color: '#F1F5F9',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
  },
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    backgroundColor: '#090D16',
  },
  loadingBox: {
    padding: '48px',
    textAlign: 'center',
  },
  spinner: {
    width: '28px',
    height: '28px',
    border: '3px solid #1E293B',
    borderTopColor: '#F59E0B',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
    margin: '0 auto',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modalCard: {
    backgroundColor: '#0F172A',
    border: '1px solid #334155',
    borderRadius: '8px',
    width: '90%',
    maxWidth: '560px',
    padding: '24px',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
  },
  modalTitle: {
    margin: 0,
    fontSize: '16px',
    fontWeight: 700,
    color: '#F8FAFC',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: '#94A3B8',
    fontSize: '16px',
    cursor: 'pointer',
  },
  modalBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  infoGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '12px',
    fontSize: '12px',
  },
  infoLabel: {
    display: 'block',
    color: '#64748B',
    fontWeight: 500,
    marginBottom: '2px',
  },
  infoVal: {
    color: '#F1F5F9',
    fontWeight: 600,
  },
  dispatchNotice: {
    backgroundColor: '#1E293B',
    padding: '12px',
    borderRadius: '6px',
    fontSize: '12px',
    color: '#94A3B8',
    lineHeight: 1.5,
  },
};
