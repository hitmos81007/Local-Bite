'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../../auth/AdminAuthContext';
import AdminNav from '../../../components/AdminNav';
import { formatPaiseToInr } from '@localbite/shared-types';

interface CancellationItem {
  id: string;
  publicOrderNo: string;
  customerId: string;
  status: string;
  cancellationReason?: string;
  cancellationStatus?: string;
  totalPaise: number;
  foodSubtotalPaise: number;
  deliveryFeePaise: number;
  platformFeePaise: number;
  placedAt: string;
  outletName?: string;
}

export default function CancellationsOperationsPage() {
  const router = useRouter();
  const { authState, idToken } = useAdminAuth();

  const [orders, setOrders] = useState<CancellationItem[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<CancellationItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Intervention modal
  const [showInterveneModal, setShowInterveneModal] = useState(false);
  const [interveneReason, setInterveneReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const fetchCancellations = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/ops/cancellations?limit=50`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.orders || data.cancellations || [];
        setOrders(list);
      } else {
        const err = await res.json().catch(() => ({}));
        setActionError(err.message || 'Failed to fetch cancellations');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error fetching cancellations');
    } finally {
      setLoading(false);
    }
  }, [idToken]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'AUTHENTICATED') {
      fetchCancellations();
    }
  }, [authState, router, fetchCancellations]);

  const handleAssessEligibility = async (order: CancellationItem) => {
    setSelectedOrder(order);
    setActionError(null);
  };

  const handleAdminCancelOrder = async () => {
    if (!idToken || !selectedOrder || !interveneReason.trim()) return;
    setIsProcessing(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/ops/orders/${selectedOrder.id}/cancel`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reason: interveneReason.trim(),
        }),
      });

      if (res.ok) {
        setShowInterveneModal(false);
        setInterveneReason('');
        setActionSuccess(
          `Order ${selectedOrder.publicOrderNo} cancelled by administrative action. Refund record initialized.`,
        );
        fetchCancellations();
      } else {
        const err = await res.json();
        setActionError(err.message || 'Failed to cancel order');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div style={styles.container}>
      <AdminNav />

      <main style={styles.main}>
        <div style={styles.headerRow}>
          <div>
            <h2 style={styles.pageTitle}>Order Cancellations & Exception Review</h2>
            <p style={styles.pageSub}>
              Evaluate customer-initiated and vendor rejection cancellation requests against policy
              guidelines and reserve refund capacity.
            </p>
          </div>
          <button onClick={fetchCancellations} style={styles.refreshBtn}>
            ↻ Refresh Queue
          </button>
        </div>

        {actionError && <div style={styles.errorBanner}>{actionError}</div>}
        {actionSuccess && <div style={styles.successBanner}>{actionSuccess}</div>}

        <div style={styles.splitGrid}>
          {/* Queue List */}
          <div style={styles.listCol}>
            {loading ? (
              <div style={styles.subtleText}>Loading cancellation requests...</div>
            ) : orders.length === 0 ? (
              <div style={styles.emptyBox}>
                No active cancellation requests or exceptions currently pending review.
              </div>
            ) : (
              orders.map((o) => {
                const isSelected = selectedOrder?.id === o.id;
                return (
                  <div
                    key={o.id}
                    onClick={() => handleAssessEligibility(o)}
                    style={{
                      ...styles.orderCard,
                      backgroundColor: isSelected ? '#1E293B' : '#0F172A',
                      borderColor: isSelected ? '#E23744' : '#1E293B',
                    }}
                  >
                    <div style={styles.orderCardHeader}>
                      <span style={styles.orderNoBadge}>{o.publicOrderNo}</span>
                      <span
                        style={{
                          ...styles.statusBadge,
                          backgroundColor: o.status === 'CANCELLED' ? '#7F1D1D' : '#92400E',
                        }}
                      >
                        {o.status}
                      </span>
                    </div>
                    <div style={styles.reasonText}>
                      <strong>Reason:</strong>{' '}
                      {o.cancellationReason || 'Vendor rejected / Customer requested'}
                    </div>
                    <div style={styles.cardMetaRow}>
                      <span>
                        Total: <strong>{formatPaiseToInr(o.totalPaise)}</strong>
                      </span>
                      <span>{new Date(o.placedAt).toLocaleTimeString()}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Assessment & Action Panel */}
          <div style={styles.detailCol}>
            {selectedOrder ? (
              <div style={styles.detailWrapper}>
                <div style={styles.detailHeader}>
                  <div>
                    <h3 style={styles.detailTitle}>Order {selectedOrder.publicOrderNo}</h3>
                    <div style={styles.detailSub}>
                      Status: <strong>{selectedOrder.status}</strong> | Placed:{' '}
                      {new Date(selectedOrder.placedAt).toLocaleString()}
                    </div>
                  </div>
                  {selectedOrder.status !== 'CANCELLED' && (
                    <button
                      onClick={() => setShowInterveneModal(true)}
                      style={styles.cancelActionBtn}
                    >
                      Process Administrative Cancellation
                    </button>
                  )}
                </div>

                <div style={styles.breakdownCard}>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#CBD5E1' }}>
                    Financial & Refund Breakdown (Integer Paise Engine)
                  </h4>
                  <div style={styles.breakdownRow}>
                    <span>Eligible Food Subtotal:</span>
                    <strong>{formatPaiseToInr(selectedOrder.foodSubtotalPaise)}</strong>
                  </div>
                  <div style={styles.breakdownRow}>
                    <span>Packaging Charges:</span>
                    <span>
                      {formatPaiseToInr(
                        selectedOrder.totalPaise -
                          selectedOrder.foodSubtotalPaise -
                          selectedOrder.deliveryFeePaise -
                          selectedOrder.platformFeePaise,
                      )}
                    </span>
                  </div>
                  <div style={styles.breakdownRow}>
                    <span>Delivery Fee:</span>
                    <span>{formatPaiseToInr(selectedOrder.deliveryFeePaise)}</span>
                  </div>
                  <div style={styles.breakdownRow}>
                    <span>Platform Fee:</span>
                    <span>{formatPaiseToInr(selectedOrder.platformFeePaise)}</span>
                  </div>
                  <div
                    style={{
                      ...styles.breakdownRow,
                      borderTop: '1px solid #334155',
                      paddingTop: '8px',
                      marginTop: '8px',
                    }}
                  >
                    <span style={{ fontWeight: 700 }}>Total Order Value:</span>
                    <strong style={{ color: '#F8FAFC', fontSize: '15px' }}>
                      {formatPaiseToInr(selectedOrder.totalPaise)}
                    </strong>
                  </div>
                </div>

                <div style={styles.policyNotice}>
                  <strong>Policy Guideline:</strong> If cancelled prior to kitchen acceptance, 100%
                  of captured payment is refundable. If preparation has commenced, merchant
                  compensation rules apply and food subtotal liability is assessed under the vendor
                  agreement.
                </div>
              </div>
            ) : (
              <div style={styles.noSelectedBox}>
                Select an order from the cancellation queue to view eligibility and process
                interventions.
              </div>
            )}
          </div>
        </div>

        {/* Cancellation Reason Modal */}
        {showInterveneModal && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalBox}>
              <h3 style={{ margin: '0 0 12px 0', color: '#F8FAFC' }}>Authorize Cancellation</h3>
              <p style={{ fontSize: '13px', color: '#94A3B8', margin: '0 0 16px 0' }}>
                Please specify the verified operational reason for overriding and cancelling this
                order. An append-only audit event and refund record will be generated.
              </p>
              <textarea
                rows={3}
                placeholder="Enter mandatory cancellation reason..."
                value={interveneReason}
                onChange={(e) => setInterveneReason(e.target.value)}
                style={styles.modalTextarea}
              />
              <div style={styles.modalBtnRow}>
                <button
                  type="button"
                  onClick={() => setShowInterveneModal(false)}
                  style={styles.cancelBtn}
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={isProcessing || !interveneReason.trim()}
                  onClick={handleAdminCancelOrder}
                  style={styles.confirmCancelBtn}
                >
                  {isProcessing ? 'Processing...' : 'Confirm Cancellation'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#020617',
    color: '#F8FAFC',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  main: {
    padding: '24px',
    maxWidth: '1440px',
    margin: '0 auto',
  },
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  },
  pageTitle: {
    fontSize: '22px',
    fontWeight: 700,
    margin: 0,
  },
  pageSub: {
    fontSize: '13px',
    color: '#94A3B8',
    margin: '4px 0 0 0',
  },
  refreshBtn: {
    backgroundColor: '#1E293B',
    color: '#F8FAFC',
    border: '1px solid #334155',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 600,
  },
  errorBanner: {
    backgroundColor: '#450A0A',
    color: '#FCA5A5',
    border: '1px solid #991B1B',
    padding: '12px 16px',
    borderRadius: '6px',
    marginBottom: '16px',
    fontSize: '13px',
  },
  successBanner: {
    backgroundColor: '#064E3B',
    color: '#6EE7B7',
    border: '1px solid #047857',
    padding: '12px 16px',
    borderRadius: '6px',
    marginBottom: '16px',
    fontSize: '13px',
  },
  splitGrid: {
    display: 'grid',
    gridTemplateColumns: '420px 1fr',
    gap: '24px',
    alignItems: 'start',
  },
  listCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    maxHeight: 'calc(100vh - 240px)',
    overflowY: 'auto',
  },
  orderCard: {
    padding: '16px',
    borderRadius: '8px',
    border: '1px solid #1E293B',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  orderCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  orderNoBadge: {
    fontSize: '13px',
    fontWeight: 700,
    color: '#F8FAFC',
  },
  statusBadge: {
    fontSize: '10px',
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: '4px',
    color: '#FFFFFF',
  },
  reasonText: {
    fontSize: '13px',
    color: '#CBD5E1',
    marginBottom: '8px',
  },
  cardMetaRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '11px',
    color: '#64748B',
  },
  detailCol: {
    backgroundColor: '#0F172A',
    border: '1px solid #1E293B',
    borderRadius: '8px',
    padding: '24px',
    minHeight: '500px',
  },
  detailWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  detailHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottom: '1px solid #1E293B',
    paddingBottom: '16px',
  },
  detailTitle: {
    margin: 0,
    fontSize: '18px',
  },
  detailSub: {
    fontSize: '12px',
    color: '#94A3B8',
    marginTop: '4px',
  },
  cancelActionBtn: {
    backgroundColor: '#DC2626',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 14px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  breakdownCard: {
    backgroundColor: '#1E293B',
    padding: '16px',
    borderRadius: '6px',
    border: '1px solid #334155',
  },
  breakdownRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
    padding: '4px 0',
    color: '#CBD5E1',
  },
  policyNotice: {
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    border: '1px solid #0284C7',
    padding: '12px 16px',
    borderRadius: '6px',
    fontSize: '12px',
    color: '#38BDF8',
    lineHeight: '1.4',
  },
  noSelectedBox: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '400px',
    color: '#64748B',
    fontSize: '14px',
  },
  subtleText: {
    color: '#94A3B8',
    padding: '24px',
    textAlign: 'center',
  },
  emptyBox: {
    backgroundColor: '#0F172A',
    padding: '24px',
    borderRadius: '8px',
    color: '#94A3B8',
    textAlign: 'center',
    fontSize: '13px',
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
  modalBox: {
    backgroundColor: '#0F172A',
    border: '1px solid #334155',
    borderRadius: '8px',
    padding: '24px',
    width: '460px',
    maxWidth: '90vw',
  },
  modalTextarea: {
    width: '100%',
    backgroundColor: '#020617',
    border: '1px solid #334155',
    borderRadius: '6px',
    color: '#F8FAFC',
    padding: '10px',
    fontSize: '13px',
    boxSizing: 'border-box',
    marginBottom: '16px',
  },
  modalBtnRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
  },
  cancelBtn: {
    backgroundColor: '#334155',
    color: '#F8FAFC',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
  },
  confirmCancelBtn: {
    backgroundColor: '#DC2626',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 700,
  },
};
