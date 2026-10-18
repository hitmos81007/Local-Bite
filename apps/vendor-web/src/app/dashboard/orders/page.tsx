'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useVendorAuth } from '../../../auth/VendorAuthContext';
import VendorNav from '../../../components/VendorNav';
import {
  VendorOrderDto,
  VendorOrderSummaryDto,
  RejectReasonCode,
  formatPaiseToInr,
} from '@localbite/shared-types';
import {
  fetchOutletOrders,
  fetchOutletOrderSummary,
  acceptOrder,
  rejectOrder,
  startPreparing,
  markReadyForPickup,
  toggleAcceptingOrders,
} from '../../../lib/vendor-orders-api';

type OrderTab = 'NEW' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'HISTORY';

function VendorOrdersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { authState, token, activeVendor } = useVendorAuth();

  const [activeTab, setActiveTab] = useState<OrderTab>('NEW');
  const [orders, setOrders] = useState<VendorOrderDto[]>([]);
  const [summary, setSummary] = useState<VendorOrderSummaryDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Audio alerts
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [newOrderAlert, setNewOrderAlert] = useState<string | null>(null);

  // Modals state
  const [acceptModalOrder, setAcceptModalOrder] = useState<VendorOrderDto | null>(null);
  const [prepTimeChoice, setPrepTimeChoice] = useState<number>(15);
  const [rejectModalOrder, setRejectModalOrder] = useState<VendorOrderDto | null>(null);
  const [rejectReasonCode, setRejectReasonCode] = useState<RejectReasonCode>(
    RejectReasonCode.ITEM_UNAVAILABLE,
  );
  const [rejectNotes, setRejectNotes] = useState('');

  // Pause Modal
  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState('Kitchen rush / High order volume');

  // History search
  const [historySearch, setHistorySearch] = useState('');

  // Outlets
  const [outlets, setOutlets] = useState<any[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState<string>('');

  const eventSourceRef = useRef<EventSource | null>(null);

  // Read initial tab from URL query param if present
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) {
      const upper = tabParam.toUpperCase();
      if (['NEW', 'ACCEPTED', 'PREPARING', 'READY', 'HISTORY'].includes(upper)) {
        setActiveTab(upper as OrderTab);
      }
    }
  }, [searchParams]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'NO_MEMBERSHIP') {
      router.push('/onboarding');
    } else if (authState === 'SUSPENDED') {
      router.push('/suspended');
    }
  }, [authState, router]);

  // Load Vendor Outlets
  useEffect(() => {
    if (!token) return;
    const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.outlets && data.outlets.length > 0) {
          setOutlets(data.outlets);
          setSelectedOutletId(data.outlets[0].id);
        }
      })
      .catch(() => {});
  }, [token, activeVendor]);

  // Sound chime player using Web Audio API synthesis (clean, zero external asset dependencies)
  const playChime = useCallback(() => {
    if (!audioEnabled) return;
    try {
      const AudioContextClass =
        window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();

      // First beep (800Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(800, ctx.currentTime);
      gain1.gain.setValueAtTime(0.3, ctx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(ctx.currentTime);
      osc1.stop(ctx.currentTime + 0.2);

      // Second beep (1200Hz - high alert)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1200, ctx.currentTime + 0.15);
      gain2.gain.setValueAtTime(0.4, ctx.currentTime + 0.15);
      gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.45);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(ctx.currentTime + 0.15);
      osc2.stop(ctx.currentTime + 0.45);
    } catch {
      // Audio autoplay policy might restrict if not yet interacted
    }
  }, [audioEnabled]);

  // Load orders and summary for current tab
  const loadOrdersData = useCallback(async () => {
    if (!token || !selectedOutletId) return;
    try {
      setErrorMsg(null);
      const [ordersRes, summaryRes] = await Promise.all([
        fetchOutletOrders(token, selectedOutletId, {
          status: activeTab,
          search: activeTab === 'HISTORY' ? historySearch : undefined,
        }),
        fetchOutletOrderSummary(token, selectedOutletId),
      ]);
      setOrders(ordersRes.orders);
      setSummary(summaryRes);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to refresh orders');
    } finally {
      setIsLoading(false);
    }
  }, [token, selectedOutletId, activeTab, historySearch]);

  useEffect(() => {
    setIsLoading(true);
    loadOrdersData();
  }, [loadOrdersData]);

  // Live real-time notification stream (SSE) + bounded polling fallback
  useEffect(() => {
    if (!token || !selectedOutletId) return;

    const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const sseUrl = `${apiBase}/v1/vendor/outlets/${selectedOutletId}/events?token=${encodeURIComponent(
      token,
    )}`;

    try {
      const es = new EventSource(sseUrl);
      eventSourceRef.current = es;

      es.addEventListener('order.placed.v1', (event: any) => {
        try {
          const payload = JSON.parse(event.data);
          playChime();
          setNewOrderAlert(
            `🛎️ New Order #${payload.publicOrderNo || payload.data?.orderId?.slice(0, 8)} received!`,
          );
          loadOrdersData();
        } catch {
          loadOrdersData();
        }
      });

      es.addEventListener('order.accepted.v1', () => loadOrdersData());
      es.addEventListener('order.preparing.v1', () => loadOrdersData());
      es.addEventListener('order.ready.v1', () => loadOrdersData());
      es.addEventListener('order.cancelled.v1', () => loadOrdersData());

      es.onerror = () => {
        // SSE disconnected, will automatically attempt reconnect
      };
    } catch {
      // Fallback to polling
    }

    // Bounded REST catch-up polling every 20 seconds to guarantee fresh data
    const intervalId = setInterval(() => {
      loadOrdersData();
    }, 20000);

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      clearInterval(intervalId);
    };
  }, [token, selectedOutletId, playChime, loadOrdersData]);

  // Handlers
  const handleConfirmAccept = async () => {
    if (!token || !acceptModalOrder) return;
    setActionLoading(acceptModalOrder.id);
    try {
      await acceptOrder(token, acceptModalOrder.id, prepTimeChoice);
      setAcceptModalOrder(null);
      await loadOrdersData();
    } catch (err: any) {
      alert(`Accept failed: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!token || !rejectModalOrder) return;
    setActionLoading(rejectModalOrder.id);
    try {
      await rejectOrder(
        token,
        rejectModalOrder.id,
        rejectReasonCode,
        rejectNotes.trim() || undefined,
      );
      setRejectModalOrder(null);
      setRejectNotes('');
      await loadOrdersData();
    } catch (err: any) {
      alert(`Rejection failed: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  const handleStartPreparing = async (orderId: string) => {
    if (!token) return;
    setActionLoading(orderId);
    try {
      await startPreparing(token, orderId);
      await loadOrdersData();
    } catch (err: any) {
      alert(`Start preparation failed: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  const handleMarkReady = async (orderId: string) => {
    if (!token) return;
    setActionLoading(orderId);
    try {
      await markReadyForPickup(token, orderId);
      await loadOrdersData();
    } catch (err: any) {
      alert(`Mark ready failed: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  const handleTogglePause = async () => {
    if (!token || !selectedOutletId || !summary) return;
    try {
      const nextPause = !summary.isPaused;
      await toggleAcceptingOrders(
        token,
        selectedOutletId,
        nextPause,
        nextPause ? pauseReason : undefined,
      );
      setPauseModalOpen(false);
      await loadOrdersData();
    } catch (err: any) {
      alert(`Capacity toggle failed: ${err.message}`);
    }
  };

  const formatPlacementTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return isoString;
    }
  };

  const calculateElapsedMinutes = (isoString: string) => {
    try {
      const elapsedMs = Date.now() - new Date(isoString).getTime();
      return Math.max(0, Math.floor(elapsedMs / 60000));
    } catch {
      return 0;
    }
  };

  const currentOutlet = outlets.find((o) => o.id === selectedOutletId);

  return (
    <VendorNav
      activeOutletStatus={
        currentOutlet
          ? {
              name: currentOutlet.name,
              isPaused: summary?.isPaused ?? currentOutlet.isPaused,
              isActive: currentOutlet.isActive,
            }
          : null
      }
    >
      <div style={styles.container}>
        {/* New Order Alert Banner */}
        {newOrderAlert && (
          <div style={styles.alertBanner}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={styles.pulseDot} />
              <strong>{newOrderAlert}</strong>
            </div>
            <button
              onClick={() => setNewOrderAlert(null)}
              style={styles.dismissAlertBtn}
            >
              ✕ Dismiss
            </button>
          </div>
        )}

        {/* Top Header & Operational Capacity Bar */}
        <div style={styles.topBar}>
          <div style={styles.titleSection}>
            <h1 style={styles.pageTitle}>Kitchen Order Display (KDS)</h1>
            <div style={styles.subtitle}>
              Authoritative Street Food Fulfilment • Live Real-time Sync
            </div>
          </div>

          <div style={styles.topActions}>
            {/* Outlet Selector */}
            {outlets.length > 1 && (
              <select
                style={styles.outletSelect}
                value={selectedOutletId}
                onChange={(e) => setSelectedOutletId(e.target.value)}
              >
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            )}

            {/* Sound Toggle */}
            <button
              style={audioEnabled ? styles.soundBtnOn : styles.soundBtnOff}
              onClick={() => {
                setAudioEnabled(!audioEnabled);
                if (!audioEnabled) playChime();
              }}
              title="Toggle kitchen audio chime for incoming orders"
            >
              {audioEnabled ? '🔔 Chime: ON' : '🔕 Chime: MUTED'}
            </button>

            {/* Capacity / Pause Toggle */}
            <button
              style={
                summary?.isPaused ? styles.pausedBtn : styles.openAcceptingBtn
              }
              onClick={() => {
                if (!summary?.isPaused) {
                  setPauseModalOpen(true);
                } else {
                  handleTogglePause();
                }
              }}
            >
              {summary?.isPaused ? '🔴 Stalled (Paused)' : '🟢 Open: Taking Orders'}
            </button>
          </div>
        </div>

        {/* Operational Queues Navigation Tabs */}
        <div style={styles.tabBar}>
          <button
            style={activeTab === 'NEW' ? styles.tabActive : styles.tabInactive}
            onClick={() => setActiveTab('NEW')}
          >
            🛎️ NEW ORDERS
            {summary && summary.newOrdersCount > 0 && (
              <span style={styles.badgeNew}>{summary.newOrdersCount}</span>
            )}
          </button>

          <button
            style={activeTab === 'ACCEPTED' ? styles.tabActive : styles.tabInactive}
            onClick={() => setActiveTab('ACCEPTED')}
          >
            📋 ACCEPTED
            {summary && summary.acceptedCount > 0 && (
              <span style={styles.badgeCount}>{summary.acceptedCount}</span>
            )}
          </button>

          <button
            style={activeTab === 'PREPARING' ? styles.tabActive : styles.tabInactive}
            onClick={() => setActiveTab('PREPARING')}
          >
            🔥 PREPARING
            {summary && summary.preparingCount > 0 && (
              <span style={styles.badgeCount}>{summary.preparingCount}</span>
            )}
          </button>

          <button
            style={activeTab === 'READY' ? styles.tabActive : styles.tabInactive}
            onClick={() => setActiveTab('READY')}
          >
            📦 READY FOR PICKUP
            {summary && summary.readyCount > 0 && (
              <span style={styles.badgeCount}>{summary.readyCount}</span>
            )}
          </button>

          <button
            style={activeTab === 'HISTORY' ? styles.tabActive : styles.tabInactive}
            onClick={() => setActiveTab('HISTORY')}
          >
            📜 ORDER HISTORY
          </button>
        </div>

        {/* Search Bar for History Tab */}
        {activeTab === 'HISTORY' && (
          <div style={styles.searchBar}>
            <input
              type="text"
              placeholder="Search by Order # (e.g. LB-1001)..."
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              style={styles.searchInput}
            />
            <button onClick={loadOrdersData} style={styles.searchBtn}>
              Search
            </button>
          </div>
        )}

        {/* Error message */}
        {errorMsg && <div style={styles.errorBox}>{errorMsg}</div>}

        {/* Main Orders Display */}
        {isLoading ? (
          <div style={styles.loadingBox}>
            <div style={styles.spinner}></div>
            <p>Loading live kitchen orders from backend...</p>
          </div>
        ) : orders.length === 0 ? (
          <div style={styles.emptyBox}>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>
              {activeTab === 'NEW'
                ? '☕'
                : activeTab === 'PREPARING'
                ? '🍳'
                : activeTab === 'READY'
                ? '📦'
                : '📋'}
            </div>
            <h3 style={{ margin: '0 0 6px 0', color: '#1B2420' }}>
              No orders in {activeTab} queue
            </h3>
            <p style={{ margin: 0, color: '#59635E', fontSize: '14px' }}>
              {activeTab === 'NEW'
                ? 'New paid customer orders will appear here automatically in real time.'
                : 'Orders will show here as they progress through kitchen preparation.'}
            </p>
          </div>
        ) : (
          <div style={styles.orderGrid}>
            {orders.map((order) => {
              const elapsedMins = calculateElapsedMinutes(order.placedAt);
              const isUrgent = activeTab === 'NEW' && elapsedMins >= 4;

              return (
                <div
                  key={order.id}
                  style={{
                    ...styles.orderCard,
                    borderColor: isUrgent ? '#E94B2B' : '#E2E8E5',
                  }}
                >
                  {/* Card Header */}
                  <div style={styles.cardHeader}>
                    <div>
                      <div style={styles.orderNumber}>
                        #{order.publicOrderNo}
                      </div>
                      <div style={styles.orderTime}>
                        Placed at {formatPlacementTime(order.placedAt)} •{' '}
                        <span
                          style={{
                            fontWeight: 700,
                            color: isUrgent ? '#E94B2B' : '#59635E',
                          }}
                        >
                          {elapsedMins} mins ago
                        </span>
                      </div>
                    </div>

                    <div style={styles.statusBadge(order.status)}>
                      {order.status.replace('_', ' ')}
                    </div>
                  </div>

                  {/* Customer Information (Minimised) */}
                  <div style={styles.customerMeta}>
                    <span>👤 {order.customer?.displayName || 'Customer'}</span>
                    {order.customer?.phoneMasked && (
                      <span style={{ color: '#59635E' }}>
                        📞 {order.customer.phoneMasked}
                      </span>
                    )}
                  </div>

                  {/* Special Cooking Instructions */}
                  {order.specialInstructions && (
                    <div style={styles.specialInstructionsBox}>
                      <strong>Note:</strong> &ldquo;{order.specialInstructions}&rdquo;
                    </div>
                  )}

                  {/* Ordered Dishes & Customizations */}
                  <div style={styles.itemsList}>
                    {order.items.map((item) => (
                      <div key={item.id} style={styles.itemRow}>
                        <div style={styles.itemTitle}>
                          <span style={styles.qtyBadge}>
                            {item.quantity}×
                          </span>
                          <span style={styles.itemNameText}>{item.name}</span>
                        </div>
                        <div style={styles.itemPrice}>
                          {item.formattedLineTotal}
                        </div>

                        {/* Options / Add-ons */}
                        {item.options && item.options.length > 0 && (
                          <div style={styles.optionsList}>
                            {item.options.map((opt, i) => (
                              <span key={i} style={styles.optionTag}>
                                + {opt.optionName}
                              </span>
                            ))}
                          </div>
                        )}

                        {item.note && (
                          <div style={styles.itemCustomNote}>
                            &ldquo;{item.note}&rdquo;
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Pricing & Payment Summary */}
                  <div style={styles.cardFooter}>
                    <div>
                      <div style={styles.orderTotalLabel}>Total Paid:</div>
                      <div style={styles.orderTotalValue}>
                        {order.formattedTotal}
                      </div>
                    </div>

                    {order.estimatedPrepMinutes && (
                      <div style={styles.prepEstimateTag}>
                        ⏱️ Est. Prep: {order.estimatedPrepMinutes}m
                      </div>
                    )}
                  </div>

                  {/* Action Buttons for current state */}
                  <div style={styles.actionsBar}>
                    {order.status === 'placed' && (
                      <>
                        <button
                          style={styles.acceptBtn}
                          disabled={actionLoading === order.id}
                          onClick={() => {
                            setPrepTimeChoice(
                              order.estimatedPrepMinutes ||
                                currentOutlet?.prepMinutes ||
                                15,
                            );
                            setAcceptModalOrder(order);
                          }}
                        >
                          ✓ Accept Order
                        </button>
                        <button
                          style={styles.rejectBtn}
                          disabled={actionLoading === order.id}
                          onClick={() => setRejectModalOrder(order)}
                        >
                          ✕ Reject
                        </button>
                      </>
                    )}

                    {order.status === 'accepted' && (
                      <button
                        style={styles.startPrepBtn}
                        disabled={actionLoading === order.id}
                        onClick={() => handleStartPreparing(order.id)}
                      >
                        🔥 Start Preparing
                      </button>
                    )}

                    {order.status === 'preparing' && (
                      <button
                        style={styles.readyBtn}
                        disabled={actionLoading === order.id}
                        onClick={() => handleMarkReady(order.id)}
                      >
                        📦 Mark Ready for Pickup
                      </button>
                    )}

                    {order.status === 'ready_for_pickup' && (
                      <div style={styles.awaitingPickupNotice}>
                        ⏳ Food Packed • Awaiting Delivery Partner
                      </div>
                    )}

                    {order.status === 'cancelled' && (
                      <div style={styles.cancelledNotice}>
                        ✕ Cancelled: {order.rejectionReason || 'No reason provided'}
                      </div>
                    )}

                    <Link
                      href={`/dashboard/orders/${order.id}`}
                      style={styles.detailsLink}
                    >
                      View Details →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Modal: Accept Order with Prep Time */}
        {acceptModalOrder && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalCard}>
              <h3 style={{ margin: '0 0 10px 0', color: '#1B2420' }}>
                Accept Order #{acceptModalOrder.publicOrderNo}
              </h3>
              <p style={{ color: '#59635E', fontSize: '14px', margin: '0 0 16px 0' }}>
                Confirm estimated food cooking and packing time for the customer:
              </p>

              <div style={styles.prepPickerRow}>
                {[10, 15, 20, 25, 30, 45].map((mins) => (
                  <button
                    key={mins}
                    style={
                      prepTimeChoice === mins
                        ? styles.prepChoiceActive
                        : styles.prepChoiceInactive
                    }
                    onClick={() => setPrepTimeChoice(mins)}
                  >
                    {mins} mins
                  </button>
                ))}
              </div>

              <div style={styles.modalActions}>
                <button
                  style={styles.cancelModalBtn}
                  onClick={() => setAcceptModalOrder(null)}
                >
                  Back
                </button>
                <button
                  style={styles.confirmAcceptBtn}
                  disabled={actionLoading === acceptModalOrder.id}
                  onClick={handleConfirmAccept}
                >
                  {actionLoading === acceptModalOrder.id
                    ? 'Accepting...'
                    : `Confirm & Accept (${prepTimeChoice}m)`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Reject Order with Mandatory Reason */}
        {rejectModalOrder && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalCard}>
              <h3 style={{ margin: '0 0 8px 0', color: '#B42318' }}>
                Reject Order #{rejectModalOrder.publicOrderNo}
              </h3>
              <p style={{ color: '#59635E', fontSize: '14px', margin: '0 0 16px 0' }}>
                Select a valid operational rejection reason. As this order was paid, a refund liability will be created automatically.
              </p>

              <label style={styles.inputLabel}>Reason Code *</label>
              <select
                style={styles.selectInput}
                value={rejectReasonCode}
                onChange={(e) =>
                  setRejectReasonCode(e.target.value as RejectReasonCode)
                }
              >
                <option value={RejectReasonCode.ITEM_UNAVAILABLE}>
                  Dish or ingredients unavailable
                </option>
                <option value={RejectReasonCode.KITCHEN_OVERLOADED}>
                  Kitchen overloaded / heavy backlog
                </option>
                <option value={RejectReasonCode.OUTLET_CLOSED}>
                  Outlet unexpectedly closed
                </option>
                <option value={RejectReasonCode.CANNOT_PREPARE}>
                  Unable to prepare custom instructions
                </option>
                <option value={RejectReasonCode.SAFETY_ISSUE}>
                  Operational or safety issue
                </option>
                <option value={RejectReasonCode.OTHER}>Other reason</option>
              </select>

              <label style={{ ...styles.inputLabel, marginTop: '12px' }}>
                Additional Notes (Optional)
              </label>
              <textarea
                style={styles.textareaInput}
                rows={3}
                placeholder="Brief explanation for customer..."
                value={rejectNotes}
                onChange={(e) => setRejectNotes(e.target.value)}
              />

              <div style={styles.modalActions}>
                <button
                  style={styles.cancelModalBtn}
                  onClick={() => setRejectModalOrder(null)}
                >
                  Cancel
                </button>
                <button
                  style={styles.confirmRejectBtn}
                  disabled={actionLoading === rejectModalOrder.id}
                  onClick={handleConfirmReject}
                >
                  {actionLoading === rejectModalOrder.id
                    ? 'Rejecting...'
                    : 'Confirm Rejection'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Pause Taking Orders */}
        {pauseModalOpen && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalCard}>
              <h3 style={{ margin: '0 0 8px 0', color: '#B42318' }}>
                Pause Incoming Orders
              </h3>
              <p style={{ color: '#59635E', fontSize: '14px', margin: '0 0 16px 0' }}>
                Temporarily pause receiving new customer orders while your kitchen catches up. Existing paid orders remain active.
              </p>

              <label style={styles.inputLabel}>Reason for Pause</label>
              <input
                type="text"
                style={styles.selectInput}
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
              />

              <div style={styles.modalActions}>
                <button
                  style={styles.cancelModalBtn}
                  onClick={() => setPauseModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  style={styles.confirmRejectBtn}
                  onClick={handleTogglePause}
                >
                  Pause Stall Orders
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </VendorNav>
  );
}

export default function VendorOrdersPage() {
  return (
    <React.Suspense
      fallback={
        <VendorNav>
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#59635E' }}>
            Loading kitchen orders display...
          </div>
        </VendorNav>
      }
    >
      <VendorOrdersContent />
    </React.Suspense>
  );
}

const styles: Record<string, any> = {
  container: {
    padding: '24px',
    maxWidth: '1400px',
    margin: '0 auto',
  },
  alertBanner: {
    backgroundColor: '#FEF3F2',
    border: '1px solid #FECDCA',
    borderRadius: '8px',
    padding: '12px 16px',
    marginBottom: '20px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    color: '#B42318',
  },
  pulseDot: {
    width: '10px',
    height: '10px',
    backgroundColor: '#E94B2B',
    borderRadius: '50%',
    display: 'inline-block',
  },
  dismissAlertBtn: {
    background: 'none',
    border: 'none',
    color: '#B42318',
    cursor: 'pointer',
    fontWeight: 700,
  },
  topBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '16px',
    marginBottom: '20px',
  },
  titleSection: {
    flex: 1,
  },
  pageTitle: {
    margin: '0 0 4px 0',
    fontSize: '24px',
    fontWeight: 800,
    color: '#1B2420',
  },
  subtitle: {
    fontSize: '13px',
    color: '#59635E',
  },
  topActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flexWrap: 'wrap',
  },
  outletSelect: {
    padding: '8px 12px',
    borderRadius: '6px',
    border: '1px solid #CAD5D0',
    backgroundColor: '#FFFFFF',
    fontWeight: 600,
    color: '#1B2420',
  },
  soundBtnOn: {
    padding: '8px 14px',
    borderRadius: '6px',
    border: '1px solid #A6F4C5',
    backgroundColor: '#ECFDF3',
    color: '#027A48',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '13px',
  },
  soundBtnOff: {
    padding: '8px 14px',
    borderRadius: '6px',
    border: '1px solid #EAECF0',
    backgroundColor: '#F8F9FA',
    color: '#667085',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '13px',
  },
  openAcceptingBtn: {
    padding: '8px 16px',
    borderRadius: '6px',
    border: '1px solid #027A48',
    backgroundColor: '#027A48',
    color: '#FFFFFF',
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: '13px',
  },
  pausedBtn: {
    padding: '8px 16px',
    borderRadius: '6px',
    border: '1px solid #B42318',
    backgroundColor: '#B42318',
    color: '#FFFFFF',
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: '13px',
  },
  tabBar: {
    display: 'flex',
    gap: '8px',
    borderBottom: '2px solid #E2E8E5',
    paddingBottom: '2px',
    marginBottom: '20px',
    overflowX: 'auto',
  },
  tabActive: {
    padding: '12px 18px',
    border: 'none',
    borderBottom: '3px solid #E94B2B',
    backgroundColor: 'transparent',
    color: '#E94B2B',
    fontWeight: 800,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    whiteSpace: 'nowrap',
  },
  tabInactive: {
    padding: '12px 18px',
    border: 'none',
    borderBottom: '3px solid transparent',
    backgroundColor: 'transparent',
    color: '#59635E',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    whiteSpace: 'nowrap',
  },
  badgeNew: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    borderRadius: '12px',
    padding: '2px 8px',
    fontSize: '12px',
    fontWeight: 800,
  },
  badgeCount: {
    backgroundColor: '#EAECF0',
    color: '#344054',
    borderRadius: '12px',
    padding: '2px 8px',
    fontSize: '12px',
    fontWeight: 700,
  },
  searchBar: {
    display: 'flex',
    gap: '8px',
    marginBottom: '20px',
  },
  searchInput: {
    flex: 1,
    padding: '10px 14px',
    borderRadius: '6px',
    border: '1px solid #CAD5D0',
    fontSize: '14px',
  },
  searchBtn: {
    padding: '10px 20px',
    borderRadius: '6px',
    backgroundColor: '#1B2420',
    color: '#FFFFFF',
    border: 'none',
    fontWeight: 700,
    cursor: 'pointer',
  },
  errorBox: {
    backgroundColor: '#FEF3F2',
    color: '#B42318',
    padding: '12px',
    borderRadius: '6px',
    marginBottom: '20px',
  },
  loadingBox: {
    textAlign: 'center',
    padding: '80px 20px',
    color: '#59635E',
  },
  emptyBox: {
    textAlign: 'center',
    padding: '80px 20px',
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    border: '1px solid #E2E8E5',
  },
  orderGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))',
    gap: '20px',
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    border: '2px solid #E2E8E5',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '10px',
  },
  orderNumber: {
    fontSize: '18px',
    fontWeight: 800,
    color: '#1B2420',
  },
  orderTime: {
    fontSize: '12px',
    color: '#59635E',
    marginTop: '2px',
  },
  statusBadge: (status: string) => ({
    padding: '4px 10px',
    borderRadius: '12px',
    fontSize: '11px',
    fontWeight: 800,
    textTransform: 'uppercase',
    backgroundColor:
      status === 'placed'
        ? '#FEF3F2'
        : status === 'accepted'
        ? '#EFF8FF'
        : status === 'preparing'
        ? '#FEF0C7'
        : status === 'ready_for_pickup'
        ? '#ECFDF3'
        : '#F2F4F7',
    color:
      status === 'placed'
        ? '#B42318'
        : status === 'accepted'
        ? '#175CD3'
        : status === 'preparing'
        ? '#B54708'
        : status === 'ready_for_pickup'
        ? '#027A48'
        : '#344054',
  }),
  customerMeta: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#344054',
    display: 'flex',
    gap: '12px',
    marginBottom: '12px',
    paddingBottom: '8px',
    borderBottom: '1px solid #F2F4F7',
  },
  specialInstructionsBox: {
    backgroundColor: '#FFF8E6',
    border: '1px solid #FEE4A2',
    color: '#7A4100',
    fontSize: '13px',
    padding: '8px 10px',
    borderRadius: '6px',
    marginBottom: '12px',
  },
  itemsList: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    marginBottom: '14px',
  },
  itemRow: {
    padding: '6px 0',
    borderBottom: '1px dashed #F2F4F7',
  },
  itemTitle: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  qtyBadge: {
    backgroundColor: '#1B2420',
    color: '#FFFFFF',
    fontWeight: 800,
    fontSize: '12px',
    padding: '1px 6px',
    borderRadius: '4px',
    marginRight: '8px',
  },
  itemNameText: {
    fontWeight: 700,
    fontSize: '15px',
    color: '#1B2420',
  },
  itemPrice: {
    fontSize: '13px',
    color: '#59635E',
    marginTop: '2px',
  },
  optionsList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px',
    marginTop: '4px',
  },
  optionTag: {
    fontSize: '11px',
    backgroundColor: '#F2F4F7',
    color: '#344054',
    padding: '1px 6px',
    borderRadius: '4px',
  },
  itemCustomNote: {
    fontSize: '12px',
    color: '#59635E',
    fontStyle: 'italic',
    marginTop: '2px',
  },
  cardFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '10px',
    borderTop: '1px solid #E2E8E5',
    marginBottom: '14px',
  },
  orderTotalLabel: {
    fontSize: '11px',
    color: '#59635E',
    textTransform: 'uppercase',
  },
  orderTotalValue: {
    fontSize: '16px',
    fontWeight: 800,
    color: '#1B2420',
  },
  prepEstimateTag: {
    fontSize: '12px',
    fontWeight: 700,
    color: '#175CD3',
    backgroundColor: '#EFF8FF',
    padding: '4px 8px',
    borderRadius: '6px',
  },
  actionsBar: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  acceptBtn: {
    backgroundColor: '#027A48',
    color: '#FFFFFF',
    border: 'none',
    padding: '12px',
    borderRadius: '8px',
    fontWeight: 800,
    fontSize: '15px',
    cursor: 'pointer',
  },
  rejectBtn: {
    backgroundColor: '#FEF3F2',
    color: '#B42318',
    border: '1px solid #FECDCA',
    padding: '8px',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '13px',
    cursor: 'pointer',
  },
  startPrepBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    border: 'none',
    padding: '12px',
    borderRadius: '8px',
    fontWeight: 800,
    fontSize: '15px',
    cursor: 'pointer',
  },
  readyBtn: {
    backgroundColor: '#12B76A',
    color: '#FFFFFF',
    border: 'none',
    padding: '12px',
    borderRadius: '8px',
    fontWeight: 800,
    fontSize: '15px',
    cursor: 'pointer',
  },
  awaitingPickupNotice: {
    textAlign: 'center',
    padding: '10px',
    backgroundColor: '#ECFDF3',
    color: '#027A48',
    fontWeight: 700,
    fontSize: '13px',
    borderRadius: '8px',
  },
  cancelledNotice: {
    textAlign: 'center',
    padding: '10px',
    backgroundColor: '#FEF3F2',
    color: '#B42318',
    fontWeight: 700,
    fontSize: '12px',
    borderRadius: '8px',
  },
  detailsLink: {
    textAlign: 'center',
    fontSize: '12px',
    color: '#59635E',
    textDecoration: 'none',
    fontWeight: 600,
    marginTop: '4px',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    padding: '24px',
    width: '90%',
    maxWidth: '450px',
    boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
  },
  prepPickerRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '8px',
    marginBottom: '20px',
  },
  prepChoiceActive: {
    padding: '10px',
    borderRadius: '6px',
    border: '2px solid #027A48',
    backgroundColor: '#ECFDF3',
    color: '#027A48',
    fontWeight: 800,
    cursor: 'pointer',
  },
  prepChoiceInactive: {
    padding: '10px',
    borderRadius: '6px',
    border: '1px solid #CAD5D0',
    backgroundColor: '#FFFFFF',
    color: '#344054',
    fontWeight: 600,
    cursor: 'pointer',
  },
  inputLabel: {
    display: 'block',
    fontSize: '13px',
    fontWeight: 700,
    color: '#344054',
    marginBottom: '4px',
  },
  selectInput: {
    width: '100%',
    padding: '10px',
    borderRadius: '6px',
    border: '1px solid #CAD5D0',
    fontSize: '14px',
    marginBottom: '10px',
  },
  textareaInput: {
    width: '100%',
    padding: '10px',
    borderRadius: '6px',
    border: '1px solid #CAD5D0',
    fontSize: '14px',
    marginBottom: '16px',
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
  },
  cancelModalBtn: {
    padding: '10px 16px',
    borderRadius: '6px',
    border: '1px solid #CAD5D0',
    backgroundColor: '#FFFFFF',
    color: '#344054',
    fontWeight: 700,
    cursor: 'pointer',
  },
  confirmAcceptBtn: {
    padding: '10px 20px',
    borderRadius: '6px',
    border: 'none',
    backgroundColor: '#027A48',
    color: '#FFFFFF',
    fontWeight: 800,
    cursor: 'pointer',
  },
  confirmRejectBtn: {
    padding: '10px 20px',
    borderRadius: '6px',
    border: 'none',
    backgroundColor: '#B42318',
    color: '#FFFFFF',
    fontWeight: 800,
    cursor: 'pointer',
  },
};
