'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { useVendorAuth } from '../../../../auth/VendorAuthContext';
import VendorNav from '../../../../components/VendorNav';
import {
  VendorOrderDto,
  RejectReasonCode,
  formatPaiseToInr,
} from '@localbite/shared-types';
import {
  fetchOrderDetails,
  acceptOrder,
  rejectOrder,
  startPreparing,
  markReadyForPickup,
} from '../../../../lib/vendor-orders-api';

export default function VendorOrderDetailPage() {
  const router = useRouter();
  const params = useParams();
  const orderId = params?.orderId as string;
  const { authState, token } = useVendorAuth();

  const [order, setOrder] = useState<VendorOrderDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modals
  const [acceptModalOpen, setAcceptModalOpen] = useState(false);
  const [prepTimeChoice, setPrepTimeChoice] = useState(15);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReasonCode, setRejectReasonCode] = useState<RejectReasonCode>(
    RejectReasonCode.ITEM_UNAVAILABLE,
  );
  const [rejectNotes, setRejectNotes] = useState('');

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    }
  }, [authState, router]);

  const loadDetails = async () => {
    if (!token || !orderId) return;
    try {
      setErrorMsg(null);
      const data = await fetchOrderDetails(token, orderId);
      setOrder(data);
      if (data.estimatedPrepMinutes) {
        setPrepTimeChoice(data.estimatedPrepMinutes);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load order details');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setIsLoading(true);
    loadDetails();
  }, [token, orderId]);

  const handleAccept = async () => {
    if (!token || !order) return;
    setActionLoading(true);
    try {
      await acceptOrder(token, order.id, prepTimeChoice);
      setAcceptModalOpen(false);
      await loadDetails();
    } catch (err: any) {
      alert(`Accept failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!token || !order) return;
    setActionLoading(true);
    try {
      await rejectOrder(
        token,
        order.id,
        rejectReasonCode,
        rejectNotes.trim() || undefined,
      );
      setRejectModalOpen(false);
      await loadDetails();
    } catch (err: any) {
      alert(`Reject failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartPrep = async () => {
    if (!token || !order) return;
    setActionLoading(true);
    try {
      await startPreparing(token, order.id);
      await loadDetails();
    } catch (err: any) {
      alert(`Start preparation failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkReady = async () => {
    if (!token || !order) return;
    setActionLoading(true);
    try {
      await markReadyForPickup(token, order.id);
      await loadDetails();
    } catch (err: any) {
      alert(`Mark ready failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const formatDate = (isoStr?: string | null) => {
    if (!isoStr) return '—';
    try {
      return new Date(isoStr).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <VendorNav>
      <div style={styles.container}>
        {/* Breadcrumb Header */}
        <div style={styles.breadcrumbBar}>
          <Link href="/dashboard/orders" style={styles.backLink}>
            ← Back to Live Orders
          </Link>
        </div>

        {errorMsg && <div style={styles.errorBox}>{errorMsg}</div>}

        {isLoading ? (
          <div style={styles.loadingBox}>
            <p>Loading authoritative order snapshot...</p>
          </div>
        ) : !order ? (
          <div style={styles.errorBox}>Order record not found.</div>
        ) : (
          <div style={styles.grid}>
            {/* Left Column: Order Information & Food Items */}
            <div style={styles.leftCol}>
              {/* Order Header Card */}
              <div style={styles.card}>
                <div style={styles.headerRow}>
                  <div>
                    <h1 style={styles.orderNo}>Order #{order.publicOrderNo}</h1>
                    <div style={styles.metaRow}>
                      <span>Placed on {formatDate(order.placedAt)}</span>
                      <span>•</span>
                      <span>Outlet: {order.outletName}</span>
                    </div>
                  </div>

                  <div style={styles.statusBadge(order.status)}>
                    {order.status.replace('_', ' ')}
                  </div>
                </div>

                {order.specialInstructions && (
                  <div style={styles.instructionsAlert}>
                    <strong>Customer Special Instructions:</strong>
                    <div style={{ marginTop: '4px' }}>
                      &ldquo;{order.specialInstructions}&rdquo;
                    </div>
                  </div>
                )}
              </div>

              {/* Items Ordered Card */}
              <div style={styles.card}>
                <h2 style={styles.cardTitle}>Items Ordered</h2>
                <div style={styles.itemsTable}>
                  {order.items.map((item) => (
                    <div key={item.id} style={styles.itemRow}>
                      <div style={{ flex: 1 }}>
                        <div style={styles.itemName}>
                          <span style={styles.qtyBadge}>{item.quantity}×</span>
                          {item.name}
                        </div>
                        {item.options && item.options.length > 0 && (
                          <div style={styles.optionsWrap}>
                            {item.options.map((opt, i) => (
                              <span key={i} style={styles.optionTag}>
                                + {opt.optionName} (
                                {formatPaiseToInr(opt.deltaPricePaise)})
                              </span>
                            ))}
                          </div>
                        )}
                        {item.note && (
                          <div style={styles.itemNote}>&ldquo;{item.note}&rdquo;</div>
                        )}
                      </div>
                      <div style={styles.itemTotal}>
                        {item.formattedLineTotal}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Vendor Financial Breakdown Card */}
              <div style={styles.card}>
                <h2 style={styles.cardTitle}>Financial Summary</h2>
                <div style={styles.financialRow}>
                  <span>Food Subtotal:</span>
                  <span>{formatPaiseToInr(order.foodSubtotalPaise)}</span>
                </div>
                {order.packagingPaise > 0 && (
                  <div style={styles.financialRow}>
                    <span>Packaging Charge:</span>
                    <span>{formatPaiseToInr(order.packagingPaise)}</span>
                  </div>
                )}
                <div
                  style={{
                    ...styles.financialRow,
                    borderTop: '2px solid #E2E8E5',
                    paddingTop: '10px',
                    fontWeight: 800,
                    fontSize: '16px',
                  }}
                >
                  <span>Total Paid (Customer):</span>
                  <span>{order.formattedTotal}</span>
                </div>
                <div style={styles.financialNotice}>
                  ℹ️ Payment captured via Razorpay. Payout settlements are disbursed per your agreed commercial schedule.
                </div>
              </div>
            </div>

            {/* Right Column: Operations, Timeline & Actions */}
            <div style={styles.rightCol}>
              {/* Operations Action Box */}
              <div style={styles.card}>
                <h2 style={styles.cardTitle}>Kitchen Operations</h2>

                <div style={styles.opMeta}>
                  <div style={styles.opRow}>
                    <span style={styles.opLabel}>Estimated Prep Time:</span>
                    <span style={styles.opValue}>
                      {order.estimatedPrepMinutes
                        ? `${order.estimatedPrepMinutes} minutes`
                        : 'Not confirmed'}
                    </span>
                  </div>
                  <div style={styles.opRow}>
                    <span style={styles.opLabel}>Accepted At:</span>
                    <span style={styles.opValue}>
                      {formatDate(order.acceptedAt)}
                    </span>
                  </div>
                  <div style={styles.opRow}>
                    <span style={styles.opLabel}>Ready for Pickup:</span>
                    <span style={styles.opValue}>
                      {formatDate(order.readyAt)}
                    </span>
                  </div>
                  {order.cancelledAt && (
                    <div style={styles.opRow}>
                      <span style={styles.opLabel}>Cancelled At:</span>
                      <span style={{ ...styles.opValue, color: '#B42318' }}>
                        {formatDate(order.cancelledAt)} (
                        {order.rejectionReason || 'Vendor Rejected'})
                      </span>
                    </div>
                  )}
                </div>

                {/* State Transition CTAs */}
                <div style={styles.ctaBox}>
                  {order.status === 'placed' && (
                    <>
                      <button
                        style={styles.primaryAcceptBtn}
                        disabled={actionLoading}
                        onClick={() => setAcceptModalOpen(true)}
                      >
                        ✓ Accept Order
                      </button>
                      <button
                        style={styles.secondaryRejectBtn}
                        disabled={actionLoading}
                        onClick={() => setRejectModalOpen(true)}
                      >
                        ✕ Reject Order
                      </button>
                    </>
                  )}

                  {order.status === 'accepted' && (
                    <button
                      style={styles.primaryPrepBtn}
                      disabled={actionLoading}
                      onClick={handleStartPrep}
                    >
                      🔥 Start Cooking / Preparation
                    </button>
                  )}

                  {order.status === 'preparing' && (
                    <button
                      style={styles.primaryReadyBtn}
                      disabled={actionLoading}
                      onClick={handleMarkReady}
                    >
                      📦 Mark Food Ready for Pickup
                    </button>
                  )}

                  {order.status === 'ready_for_pickup' && (
                    <div style={styles.readyBanner}>
                      ✓ Food Packed & Ready
                      <div
                        style={{
                          fontSize: '12px',
                          color: '#027A48',
                          marginTop: '4px',
                        }}
                      >
                        Awaiting delivery partner dispatch in Phase 08
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Fulfilment & Delivery Partner Section */}
              <div style={styles.card}>
                <h2 style={styles.cardTitle}>Fulfilment & Dispatch</h2>
                <div style={styles.dispatchBox}>
                  <div style={{ fontWeight: 700, color: '#1B2420' }}>
                    Delivery Partner:
                  </div>
                  <div style={{ fontSize: '13px', color: '#59635E', marginTop: '4px' }}>
                    {order.status === 'ready_for_pickup'
                      ? 'Waiting for nearby delivery partner assignment (Phase 08 Dispatch).'
                      : 'Delivery dispatch initiates once food is ready.'}
                  </div>
                </div>
              </div>

              {/* Status Timeline */}
              <div style={styles.card}>
                <h2 style={styles.cardTitle}>Status Audit Trail</h2>
                <div style={styles.timelineList}>
                  {order.timeline.map((ev, i) => (
                    <div key={i} style={styles.timelineItem}>
                      <div style={styles.timelineDot} />
                      <div style={{ flex: 1 }}>
                        <div style={styles.timelineStatus}>
                          {ev.status.toUpperCase()}
                        </div>
                        {ev.reasonCode && (
                          <div style={styles.timelineReason}>
                            Reason: {ev.reasonCode}
                          </div>
                        )}
                        <div style={styles.timelineTime}>
                          {formatDate(ev.occurredAt)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Accept */}
        {acceptModalOpen && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalCard}>
              <h3 style={{ margin: '0 0 10px 0', color: '#1B2420' }}>
                Confirm Preparation Estimate
              </h3>
              <p style={{ color: '#59635E', fontSize: '14px', margin: '0 0 16px 0' }}>
                How many minutes will your kitchen need to prepare this order?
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
                  onClick={() => setAcceptModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  style={styles.confirmAcceptBtn}
                  disabled={actionLoading}
                  onClick={handleAccept}
                >
                  {actionLoading
                    ? 'Accepting...'
                    : `Accept Order (${prepTimeChoice}m)`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Reject */}
        {rejectModalOpen && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalCard}>
              <h3 style={{ margin: '0 0 8px 0', color: '#B42318' }}>
                Reject Order #{order?.publicOrderNo}
              </h3>
              <p style={{ color: '#59635E', fontSize: '14px', margin: '0 0 16px 0' }}>
                Please select the reason for rejecting this order. A refund liability will be created for the customer.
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
                Additional Explanation
              </label>
              <textarea
                style={styles.textareaInput}
                rows={3}
                placeholder="Optional explanation..."
                value={rejectNotes}
                onChange={(e) => setRejectNotes(e.target.value)}
              />

              <div style={styles.modalActions}>
                <button
                  style={styles.cancelModalBtn}
                  onClick={() => setRejectModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  style={styles.confirmRejectBtn}
                  disabled={actionLoading}
                  onClick={handleReject}
                >
                  {actionLoading ? 'Rejecting...' : 'Confirm Rejection'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </VendorNav>
  );
}

const styles: Record<string, any> = {
  container: {
    padding: '24px',
    maxWidth: '1200px',
    margin: '0 auto',
  },
  breadcrumbBar: {
    marginBottom: '16px',
  },
  backLink: {
    color: '#E94B2B',
    fontWeight: 700,
    textDecoration: 'none',
    fontSize: '14px',
  },
  errorBox: {
    backgroundColor: '#FEF3F2',
    color: '#B42318',
    padding: '16px',
    borderRadius: '8px',
    marginBottom: '20px',
  },
  loadingBox: {
    textAlign: 'center',
    padding: '80px 20px',
    color: '#59635E',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: '1.6fr 1fr',
    gap: '24px',
  },
  leftCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  rightCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    border: '1px solid #E2E8E5',
    padding: '20px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
  },
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '14px',
  },
  orderNo: {
    fontSize: '24px',
    fontWeight: 800,
    color: '#1B2420',
    margin: '0 0 4px 0',
  },
  metaRow: {
    display: 'flex',
    gap: '8px',
    color: '#59635E',
    fontSize: '13px',
  },
  statusBadge: (status: string) => ({
    padding: '6px 14px',
    borderRadius: '16px',
    fontSize: '12px',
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
  instructionsAlert: {
    backgroundColor: '#FFF8E6',
    border: '1px solid #FEE4A2',
    color: '#7A4100',
    padding: '12px',
    borderRadius: '8px',
    fontSize: '14px',
  },
  cardTitle: {
    fontSize: '16px',
    fontWeight: 800,
    color: '#1B2420',
    margin: '0 0 16px 0',
    borderBottom: '1px solid #F2F4F7',
    paddingBottom: '8px',
  },
  itemsTable: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  itemRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: '12px',
    borderBottom: '1px dashed #F2F4F7',
  },
  itemName: {
    fontSize: '16px',
    fontWeight: 700,
    color: '#1B2420',
  },
  qtyBadge: {
    backgroundColor: '#1B2420',
    color: '#FFFFFF',
    fontWeight: 800,
    fontSize: '12px',
    padding: '2px 8px',
    borderRadius: '4px',
    marginRight: '8px',
  },
  itemTotal: {
    fontSize: '15px',
    fontWeight: 700,
    color: '#1B2420',
  },
  optionsWrap: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
    marginTop: '6px',
  },
  optionTag: {
    backgroundColor: '#F2F4F7',
    color: '#344054',
    fontSize: '12px',
    padding: '2px 8px',
    borderRadius: '4px',
  },
  itemNote: {
    fontSize: '13px',
    color: '#59635E',
    fontStyle: 'italic',
    marginTop: '4px',
  },
  financialRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '14px',
    color: '#344054',
    marginBottom: '8px',
  },
  financialNotice: {
    marginTop: '12px',
    fontSize: '12px',
    color: '#59635E',
    lineHeight: '1.4',
  },
  opMeta: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    marginBottom: '20px',
  },
  opRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
  },
  opLabel: {
    color: '#59635E',
    fontWeight: 600,
  },
  opValue: {
    fontWeight: 700,
    color: '#1B2420',
  },
  ctaBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  primaryAcceptBtn: {
    backgroundColor: '#027A48',
    color: '#FFFFFF',
    border: 'none',
    padding: '12px',
    borderRadius: '8px',
    fontWeight: 800,
    fontSize: '15px',
    cursor: 'pointer',
  },
  secondaryRejectBtn: {
    backgroundColor: '#FEF3F2',
    color: '#B42318',
    border: '1px solid #FECDCA',
    padding: '10px',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '13px',
    cursor: 'pointer',
  },
  primaryPrepBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    border: 'none',
    padding: '12px',
    borderRadius: '8px',
    fontWeight: 800,
    fontSize: '15px',
    cursor: 'pointer',
  },
  primaryReadyBtn: {
    backgroundColor: '#12B76A',
    color: '#FFFFFF',
    border: 'none',
    padding: '12px',
    borderRadius: '8px',
    fontWeight: 800,
    fontSize: '15px',
    cursor: 'pointer',
  },
  readyBanner: {
    textAlign: 'center',
    padding: '12px',
    backgroundColor: '#ECFDF3',
    color: '#027A48',
    fontWeight: 800,
    fontSize: '15px',
    borderRadius: '8px',
  },
  dispatchBox: {
    backgroundColor: '#F8F9FA',
    padding: '12px',
    borderRadius: '8px',
  },
  timelineList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  timelineItem: {
    display: 'flex',
    gap: '12px',
    alignItems: 'flex-start',
  },
  timelineDot: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    backgroundColor: '#1B2420',
    marginTop: '4px',
  },
  timelineStatus: {
    fontWeight: 800,
    fontSize: '13px',
    color: '#1B2420',
  },
  timelineReason: {
    fontSize: '12px',
    color: '#59635E',
  },
  timelineTime: {
    fontSize: '11px',
    color: '#8C9792',
    marginTop: '2px',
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
