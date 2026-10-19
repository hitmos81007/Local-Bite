'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../../auth/AdminAuthContext';
import AdminNav from '../../../components/AdminNav';
import { RefundDto, RefundStatus, formatPaiseToInr } from '@localbite/shared-types';

export default function RefundsOperationsPage() {
  const router = useRouter();
  const { authState, idToken, user } = useAdminAuth();

  const [refunds, setRefunds] = useState<RefundDto[]>([]);
  const [selectedRefund, setSelectedRefund] = useState<RefundDto | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Approval modal
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [isApproving, setIsApproving] = useState(false);

  // Rejection modal
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  const fetchRefunds = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const queryParam = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
      const res = await fetch(`${apiBase}/v1/ops/refunds${queryParam}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.refunds || [];
        setRefunds(list);
        if (selectedRefund) {
          const updated = list.find((r: RefundDto) => r.id === selectedRefund.id);
          if (updated) setSelectedRefund(updated);
        }
      } else {
        const err = await res.json().catch(() => ({}));
        setActionError(err.message || 'Failed to fetch refunds');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error fetching refunds');
    } finally {
      setLoading(false);
    }
  }, [idToken, statusFilter, selectedRefund]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'AUTHENTICATED') {
      fetchRefunds();
    }
  }, [authState, router, fetchRefunds]);

  const handleApprove = async () => {
    if (!idToken || !selectedRefund) return;
    setIsApproving(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/ops/refunds/${selectedRefund.id}/approve`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          notes: approvalNotes.trim() || undefined,
        }),
      });

      if (res.ok) {
        setShowApprovalModal(false);
        setApprovalNotes('');
        setActionSuccess(
          `Refund ${selectedRefund.id} approved. Test provider adapter executed and ledger journal posted.`,
        );
        fetchRefunds();
      } else {
        const err = await res.json();
        setActionError(err.message || 'Failed to approve refund');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error');
    } finally {
      setIsApproving(false);
    }
  };

  const handleReject = async () => {
    if (!idToken || !selectedRefund || !rejectionReason.trim()) return;
    setIsRejecting(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/ops/refunds/${selectedRefund.id}/reject`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reason: rejectionReason.trim(),
        }),
      });

      if (res.ok) {
        setShowRejectModal(false);
        setRejectionReason('');
        setActionSuccess(`Refund ${selectedRefund.id} marked as REJECTED.`);
        fetchRefunds();
      } else {
        const err = await res.json();
        setActionError(err.message || 'Failed to reject refund');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error');
    } finally {
      setIsRejecting(false);
    }
  };

  return (
    <div style={styles.container}>
      <AdminNav />

      <main style={styles.main}>
        <div style={styles.headerRow}>
          <div>
            <h2 style={styles.pageTitle}>Customer Refunds & Provider Settlement Control</h2>
            <p style={styles.pageSub}>
              Dual-control review, capacity validation, test gateway execution, and double-entry
              ledger postings.
            </p>
          </div>
          <button onClick={fetchRefunds} style={styles.refreshBtn}>
            ↻ Refresh Queue
          </button>
        </div>

        {actionError && <div style={styles.errorBanner}>{actionError}</div>}
        {actionSuccess && <div style={styles.successBanner}>{actionSuccess}</div>}

        {/* Filter bar */}
        <div style={styles.filterBar}>
          {['ALL', 'REQUESTED', 'UNDER_REVIEW', 'APPROVED', 'COMPLETED', 'REJECTED', 'FAILED'].map(
            (status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                style={{
                  ...styles.filterBtn,
                  backgroundColor: statusFilter === status ? '#E23744' : '#1E293B',
                  color: statusFilter === status ? '#FFFFFF' : '#94A3B8',
                  fontWeight: statusFilter === status ? 700 : 500,
                }}
              >
                {status.replace(/_/g, ' ')}
              </button>
            ),
          )}
        </div>

        <div style={styles.splitGrid}>
          {/* Refund List */}
          <div style={styles.listCol}>
            {loading ? (
              <div style={styles.subtleText}>Loading refund queue...</div>
            ) : refunds.length === 0 ? (
              <div style={styles.emptyBox}>No refunds found in current view.</div>
            ) : (
              refunds.map((r) => {
                const isSelected = selectedRefund?.id === r.id;
                const isPending =
                  r.status === RefundStatus.REQUESTED || r.status === RefundStatus.UNDER_REVIEW;

                return (
                  <div
                    key={r.id}
                    onClick={() => setSelectedRefund(r)}
                    style={{
                      ...styles.refundCard,
                      backgroundColor: isSelected ? '#1E293B' : '#0F172A',
                      borderColor: isSelected ? '#E23744' : '#1E293B',
                      borderLeft: isPending ? '4px solid #F59E0B' : '4px solid #10B981',
                    }}
                  >
                    <div style={styles.refundCardHeader}>
                      <span style={styles.orderNoBadge}>
                        Order: {r.publicOrderNo || r.orderId.slice(0, 8)}
                      </span>
                      <span
                        style={{
                          ...styles.statusBadge,
                          backgroundColor:
                            r.status === RefundStatus.COMPLETED
                              ? '#065F46'
                              : r.status === RefundStatus.REJECTED
                                ? '#991B1B'
                                : '#92400E',
                        }}
                      >
                        {r.status}
                      </span>
                    </div>
                    <div style={styles.refundAmountText}>
                      Amount:{' '}
                      <strong>{r.formattedAmount || formatPaiseToInr(r.amountPaise)}</strong>
                    </div>
                    <div style={styles.reasonText}>Reason Code: {r.reasonCode}</div>
                    <div style={styles.cardMetaRow}>
                      <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                      {r.paymentAttemptId && (
                        <span>
                          Payment: <code>{r.paymentAttemptId.slice(0, 10)}</code>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Refund Detail & Actions */}
          <div style={styles.detailCol}>
            {selectedRefund ? (
              <div style={styles.detailWrapper}>
                <div style={styles.detailHeader}>
                  <div>
                    <h3 style={styles.detailTitle}>
                      Refund #{selectedRefund.id.slice(0, 8)} •{' '}
                      {selectedRefund.formattedAmount ||
                        formatPaiseToInr(selectedRefund.amountPaise)}
                    </h3>
                    <div style={styles.detailSub}>
                      Order:{' '}
                      <strong>{selectedRefund.publicOrderNo || selectedRefund.orderId}</strong> |
                      Status: <strong>{selectedRefund.status}</strong>
                    </div>
                  </div>
                  {(selectedRefund.status === RefundStatus.REQUESTED ||
                    selectedRefund.status === RefundStatus.UNDER_REVIEW) && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button onClick={() => setShowRejectModal(true)} style={styles.rejectBtn}>
                        ✕ Reject
                      </button>
                      <button onClick={() => setShowApprovalModal(true)} style={styles.approveBtn}>
                        ✓ Approve & Execute Test Refund
                      </button>
                    </div>
                  )}
                </div>

                <div style={styles.infoCard}>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#CBD5E1' }}>
                    Audit & Provider Trail
                  </h4>
                  <div style={styles.infoRow}>
                    <span>Refund ID:</span>
                    <code>{selectedRefund.id}</code>
                  </div>
                  <div style={styles.infoRow}>
                    <span>Order ID:</span>
                    <code>{selectedRefund.orderId}</code>
                  </div>
                  <div style={styles.infoRow}>
                    <span>Captured Payment Reference:</span>
                    <code>{selectedRefund.paymentAttemptId || 'Unlinked Payment Attempt'}</code>
                  </div>
                  <div style={styles.infoRow}>
                    <span>Provider Refund ID:</span>
                    <code>{selectedRefund.providerRefundId || 'Pending Gateway Execution'}</code>
                  </div>
                  <div style={styles.infoRow}>
                    <span>Amount (Integer Paise):</span>
                    <strong>
                      {selectedRefund.amountPaise} paise (
                      {formatPaiseToInr(selectedRefund.amountPaise)})
                    </strong>
                  </div>
                  <div style={styles.infoRow}>
                    <span>Idempotency Key:</span>
                    <code>{selectedRefund.idempotencyKey || 'N/A'}</code>
                  </div>
                  <div style={styles.infoRow}>
                    <span>Requested At:</span>
                    <span>{new Date(selectedRefund.createdAt).toLocaleString()}</span>
                  </div>
                  {selectedRefund.processedAt && (
                    <div style={styles.infoRow}>
                      <span>Processed At:</span>
                      <span>{new Date(selectedRefund.processedAt).toLocaleString()}</span>
                    </div>
                  )}
                  {selectedRefund.failureReason && (
                    <div style={{ ...styles.infoRow, color: '#F87171' }}>
                      <span>Failure Reason:</span>
                      <span>{selectedRefund.failureReason}</span>
                    </div>
                  )}
                </div>

                <div style={styles.ledgerNotice}>
                  <strong>Financial Invariant:</strong> When approved, the system issues an
                  idempotent refund through Razorpay Test Mode and simultaneously posts a balanced
                  double-entry ledger journal debiting <code>vendor_payable</code> and crediting{' '}
                  <code>gateway_clearing</code>.
                </div>
              </div>
            ) : (
              <div style={styles.noSelectedBox}>
                Select a refund record from the queue to inspect details and process approvals.
              </div>
            )}
          </div>
        </div>

        {/* Approval Modal */}
        {showApprovalModal && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalBox}>
              <h3 style={{ margin: '0 0 12px 0', color: '#F8FAFC' }}>Confirm Refund Approval</h3>
              <p style={{ fontSize: '13px', color: '#94A3B8', margin: '0 0 16px 0' }}>
                You are approving a refund of{' '}
                <strong>{selectedRefund && formatPaiseToInr(selectedRefund.amountPaise)}</strong>.
                This will execute the provider test adapter and post immutable entries to the
                PostgreSQL general ledger.
              </p>
              <textarea
                rows={3}
                placeholder="Optional supervisor approval notes..."
                value={approvalNotes}
                onChange={(e) => setApprovalNotes(e.target.value)}
                style={styles.modalTextarea}
              />
              <div style={styles.modalBtnRow}>
                <button
                  type="button"
                  onClick={() => setShowApprovalModal(false)}
                  style={styles.cancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isApproving}
                  onClick={handleApprove}
                  style={styles.confirmApproveBtn}
                >
                  {isApproving ? 'Approving & Executing...' : 'Authorize Refund'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Rejection Modal */}
        {showRejectModal && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalBox}>
              <h3 style={{ margin: '0 0 12px 0', color: '#F8FAFC' }}>Reject Refund Request</h3>
              <p style={{ fontSize: '13px', color: '#94A3B8', margin: '0 0 16px 0' }}>
                Provide the policy reason for rejecting this refund request. This will be preserved
                in the audit log.
              </p>
              <textarea
                rows={3}
                placeholder="Enter mandatory rejection reason..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                style={styles.modalTextarea}
              />
              <div style={styles.modalBtnRow}>
                <button
                  type="button"
                  onClick={() => setShowRejectModal(false)}
                  style={styles.cancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isRejecting || !rejectionReason.trim()}
                  onClick={handleReject}
                  style={styles.confirmRejectBtn}
                >
                  {isRejecting ? 'Rejecting...' : 'Confirm Rejection'}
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
  filterBar: {
    display: 'flex',
    gap: '8px',
    marginBottom: '20px',
    overflowX: 'auto',
  },
  filterBtn: {
    border: 'none',
    padding: '8px 14px',
    borderRadius: '6px',
    fontSize: '12px',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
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
  refundCard: {
    padding: '16px',
    borderRadius: '8px',
    border: '1px solid #1E293B',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  refundCardHeader: {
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
  refundAmountText: {
    fontSize: '15px',
    color: '#F8FAFC',
    marginBottom: '4px',
  },
  reasonText: {
    fontSize: '13px',
    color: '#94A3B8',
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
    minHeight: '550px',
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
  approveBtn: {
    backgroundColor: '#059669',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 14px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  rejectBtn: {
    backgroundColor: '#334155',
    color: '#FCA5A5',
    border: '1px solid #7F1D1D',
    padding: '8px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  infoCard: {
    backgroundColor: '#1E293B',
    padding: '16px',
    borderRadius: '6px',
    border: '1px solid #334155',
  },
  infoRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
    padding: '6px 0',
    color: '#CBD5E1',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
  },
  ledgerNotice: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    border: '1px solid #059669',
    padding: '12px 16px',
    borderRadius: '6px',
    fontSize: '12px',
    color: '#34D399',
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
    width: '480px',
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
  confirmApproveBtn: {
    backgroundColor: '#059669',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 700,
  },
  confirmRejectBtn: {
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
