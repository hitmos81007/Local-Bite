'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../../auth/AdminAuthContext';
import AdminNav from '../../../components/AdminNav';
import { PayoutBatchDto, PayoutStatus, formatPaiseToInr } from '@localbite/shared-types';

export default function RiderAndVendorPayoutsPage() {
  const router = useRouter();
  const { authState, idToken, user } = useAdminAuth();

  const [batches, setBatches] = useState<PayoutBatchDto[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<PayoutBatchDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Prepare batch modal
  const [showPrepareModal, setShowPrepareModal] = useState(false);
  const [batchType, setBatchType] = useState<'VENDOR' | 'RIDER'>('VENDOR');
  const [entityId, setEntityId] = useState('');
  const [periodDays, setPeriodDays] = useState(7);
  const [isPreparing, setIsPreparing] = useState(false);

  // Approval / Rejection
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [isApproving, setIsApproving] = useState(false);

  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  const fetchBatches = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/finance/payout-batches`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.batches || [];
        setBatches(list);
        if (list.length > 0 && !selectedBatch) {
          setSelectedBatch(list[0]);
        }
      } else {
        const err = await res.json().catch(() => ({}));
        setActionError(err.message || 'Failed to fetch payout batches');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error fetching batches');
    } finally {
      setLoading(false);
    }
  }, [idToken, selectedBatch]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'AUTHENTICATED') {
      fetchBatches();
    }
  }, [authState, router, fetchBatches]);

  const handlePrepareBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idToken || !entityId.trim()) return;
    setIsPreparing(true);
    setActionError(null);
    try {
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - periodDays);

      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const payload: any = {
        periodStart: start.toISOString(),
        periodEnd: end.toISOString(),
      };
      if (batchType === 'VENDOR') payload.vendorId = entityId.trim();
      else payload.riderId = entityId.trim();

      const res = await fetch(`${apiBase}/v1/finance/payout-batches`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setShowPrepareModal(false);
        setEntityId('');
        setActionSuccess('New payout batch prepared and placed into PENDING_APPROVAL state.');
        fetchBatches();
      } else {
        const err = await res.json();
        setActionError(err.message || 'Failed to prepare payout batch');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error preparing batch');
    } finally {
      setIsPreparing(false);
    }
  };

  const handleApproveBatch = async () => {
    if (!idToken || !selectedBatch) return;
    setIsApproving(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/finance/payout-batches/${selectedBatch.id}/approve`, {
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
          `Batch ${selectedBatch.batchReference} successfully approved. Dual-control checks verified and settlement posted.`,
        );
        fetchBatches();
      } else {
        const err = await res.json();
        setActionError(err.message || 'Approval failed (Verify Maker-Checker policy)');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error during approval');
    } finally {
      setIsApproving(false);
    }
  };

  const handleRejectBatch = async () => {
    if (!idToken || !selectedBatch || !rejectionReason.trim()) return;
    setIsRejecting(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/finance/payout-batches/${selectedBatch.id}/reject`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          rejectionReason: rejectionReason.trim(),
        }),
      });

      if (res.ok) {
        setShowRejectModal(false);
        setRejectionReason('');
        setActionSuccess(`Batch ${selectedBatch.batchReference} rejected and claims released.`);
        fetchBatches();
      } else {
        const err = await res.json();
        setActionError(err.message || 'Rejection failed');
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
            <h2 style={styles.pageTitle}>Partner Payout Batches (Maker-Checker Dual Control)</h2>
            <p style={styles.pageSub}>
              Prepare frozen payable batches for vendors and riders. Enforces strict Maker-Checker
              dual control: the user who prepared a batch cannot approve it.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button onClick={() => setShowPrepareModal(true)} style={styles.prepareBtn}>
              + Prepare New Payout Batch
            </button>
            <button onClick={fetchBatches} style={styles.refreshBtn}>
              ↻ Refresh Batches
            </button>
          </div>
        </div>

        {actionError && <div style={styles.errorBanner}>{actionError}</div>}
        {actionSuccess && <div style={styles.successBanner}>{actionSuccess}</div>}

        <div style={styles.splitGrid}>
          {/* Batches List */}
          <div style={styles.listCol}>
            {loading ? (
              <div style={styles.subtleText}>Loading payout batches...</div>
            ) : batches.length === 0 ? (
              <div style={styles.emptyBox}>
                No payout batches generated yet. Click above to prepare a batch.
              </div>
            ) : (
              batches.map((b) => {
                const isSelected = selectedBatch?.id === b.id;
                const isPending = b.status === PayoutStatus.PENDING_APPROVAL;
                const isApproved =
                  b.status === PayoutStatus.APPROVED || b.status === PayoutStatus.SETTLED;

                return (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBatch(b)}
                    style={{
                      ...styles.batchCard,
                      backgroundColor: isSelected ? '#1E293B' : '#0F172A',
                      borderColor: isSelected ? '#E23744' : '#1E293B',
                      borderLeft: isPending
                        ? '4px solid #F59E0B'
                        : isApproved
                          ? '4px solid #10B981'
                          : '4px solid #64748B',
                    }}
                  >
                    <div style={styles.cardTop}>
                      <span style={styles.batchRefBadge}>{b.batchReference}</span>
                      <span
                        style={{
                          ...styles.statusBadge,
                          backgroundColor: isApproved
                            ? '#065F46'
                            : isPending
                              ? '#92400E'
                              : '#334155',
                        }}
                      >
                        {b.status.toUpperCase()}
                      </span>
                    </div>
                    <div style={styles.amountText}>
                      Total:{' '}
                      <strong>
                        {b.formattedTotalAmount || formatPaiseToInr(b.totalAmountPaise)}
                      </strong>
                    </div>
                    <div style={styles.cardMeta}>
                      <span>Maker: {b.createdByName || 'Finance Analyst'}</span>
                      <span>{new Date(b.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Batch Details & Maker-Checker Action Gate */}
          <div style={styles.detailCol}>
            {selectedBatch ? (
              <div style={styles.detailWrapper}>
                <div style={styles.detailHeader}>
                  <div>
                    <h3 style={styles.detailTitle}>
                      {selectedBatch.batchReference} •{' '}
                      {selectedBatch.formattedTotalAmount ||
                        formatPaiseToInr(selectedBatch.totalAmountPaise)}
                    </h3>
                    <div style={styles.detailSub}>
                      Status: <strong>{selectedBatch.status.toUpperCase()}</strong> | Created:{' '}
                      {new Date(selectedBatch.createdAt).toLocaleString()}
                    </div>
                  </div>

                  {selectedBatch.status === PayoutStatus.PENDING_APPROVAL && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button onClick={() => setShowRejectModal(true)} style={styles.rejectBtn}>
                        ✕ Reject Batch
                      </button>
                      <button onClick={() => setShowApprovalModal(true)} style={styles.approveBtn}>
                        ✓ Dual-Control Approve
                      </button>
                    </div>
                  )}
                </div>

                {/* Maker-Checker Verification Banner */}
                <div style={styles.dualControlCard}>
                  <h4 style={{ margin: '0 0 10px 0', fontSize: '13px', color: '#F8FAFC' }}>
                    Dual-Control Authorization Status
                  </h4>
                  <div style={styles.dcRow}>
                    <span>Maker (Creator):</span>
                    <strong>{selectedBatch.createdByName || selectedBatch.createdBy}</strong>
                  </div>
                  <div style={styles.dcRow}>
                    <span>Checker (Approver):</span>
                    <strong>
                      {selectedBatch.approvedByName || selectedBatch.approvedBy || (
                        <span style={{ color: '#F59E0B' }}>
                          Pending Independent Approver Review
                        </span>
                      )}
                    </strong>
                  </div>
                  {selectedBatch.createdBy === user?.id && (
                    <div style={styles.selfApprovalWarning}>
                      ⚠️ <strong>Maker-Checker Constraint Active:</strong> You prepared this payout
                      batch. In compliance with the LocalBite Financial Governance Architecture, you
                      cannot approve your own batch. Another authorized finance approver must review
                      and approve it.
                    </div>
                  )}
                </div>

                {/* Batch Information */}
                <div style={styles.infoCard}>
                  <div style={styles.infoRow}>
                    <span>Total Amount (Paise):</span>
                    <strong>
                      {selectedBatch.totalAmountPaise.toLocaleString()} paise (
                      {formatPaiseToInr(selectedBatch.totalAmountPaise)})
                    </strong>
                  </div>
                  <div style={styles.infoRow}>
                    <span>Period Start:</span>
                    <span>{new Date(selectedBatch.periodStart).toLocaleDateString()}</span>
                  </div>
                  <div style={styles.infoRow}>
                    <span>Period End:</span>
                    <span>{new Date(selectedBatch.periodEnd).toLocaleDateString()}</span>
                  </div>
                  {selectedBatch.approvedAt && (
                    <div style={styles.infoRow}>
                      <span>Approved At:</span>
                      <span>{new Date(selectedBatch.approvedAt).toLocaleString()}</span>
                    </div>
                  )}
                  {selectedBatch.rejectionReason && (
                    <div style={{ ...styles.infoRow, color: '#F87171' }}>
                      <span>Rejection Reason:</span>
                      <span>{selectedBatch.rejectionReason}</span>
                    </div>
                  )}
                </div>

                <div style={styles.noticeBox}>
                  <strong>Sandbox / Test Mode Security:</strong> Live bank payouts remain strictly
                  disabled in this MVP build. Upon Checker approval, the system simulates payment
                  execution through the provider adapter and posts balancing credit to{' '}
                  <code>cash_settlement</code> and debit to <code>vendor_payable</code>/
                  <code>rider_payable</code> in the ledger.
                </div>
              </div>
            ) : (
              <div style={styles.noSelectedBox}>
                Select a payout batch from the list to inspect authorization and process dual
                approvals.
              </div>
            )}
          </div>
        </div>

        {/* Prepare Batch Modal */}
        {showPrepareModal && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalBox}>
              <h3 style={{ margin: '0 0 12px 0', color: '#F8FAFC' }}>Prepare New Payout Batch</h3>
              <p style={{ fontSize: '13px', color: '#94A3B8', margin: '0 0 16px 0' }}>
                Create a frozen snapshot of accrued payables for a partner. This will place the
                batch in PENDING_APPROVAL.
              </p>
              <form onSubmit={handlePrepareBatch}>
                <div style={{ marginBottom: '12px' }}>
                  <label style={styles.modalLabel}>Beneficiary Type:</label>
                  <select
                    value={batchType}
                    onChange={(e: any) => setBatchType(e.target.value)}
                    style={styles.modalInput}
                  >
                    <option value="VENDOR">Vendor (Merchant Food & Packaging)</option>
                    <option value="RIDER">Rider (Delivery Partner Earnings)</option>
                  </select>
                </div>
                <div style={{ marginBottom: '12px' }}>
                  <label style={styles.modalLabel}>
                    {batchType === 'VENDOR' ? 'Vendor ID:' : 'Rider ID:'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={batchType === 'VENDOR' ? 'e.g. vendor-uuid' : 'e.g. rider-uuid'}
                    value={entityId}
                    onChange={(e) => setEntityId(e.target.value)}
                    style={styles.modalInput}
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={styles.modalLabel}>Period Lookback:</label>
                  <select
                    value={periodDays}
                    onChange={(e) => setPeriodDays(Number(e.target.value))}
                    style={styles.modalInput}
                  >
                    <option value={1}>Last 24 Hours</option>
                    <option value={7}>Last 7 Days (Standard Cycle)</option>
                    <option value={14}>Last 14 Days</option>
                    <option value={30}>Last 30 Days</option>
                  </select>
                </div>
                <div style={styles.modalBtnRow}>
                  <button
                    type="button"
                    onClick={() => setShowPrepareModal(false)}
                    style={styles.cancelBtn}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isPreparing || !entityId.trim()}
                    style={styles.confirmApproveBtn}
                  >
                    {isPreparing ? 'Preparing...' : 'Create Payout Batch'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Checker Approval Modal */}
        {showApprovalModal && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalBox}>
              <h3 style={{ margin: '0 0 12px 0', color: '#F8FAFC' }}>Checker Payout Approval</h3>
              <p style={{ fontSize: '13px', color: '#94A3B8', margin: '0 0 16px 0' }}>
                You are approving payout batch <strong>{selectedBatch?.batchReference}</strong> for{' '}
                <strong>{selectedBatch && formatPaiseToInr(selectedBatch.totalAmountPaise)}</strong>
                .
              </p>
              <textarea
                rows={3}
                placeholder="Optional checker verification notes..."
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
                  onClick={handleApproveBatch}
                  style={styles.confirmApproveBtn}
                >
                  {isApproving ? 'Verifying & Approving...' : 'Confirm Checker Approval'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Rejection Modal */}
        {showRejectModal && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalBox}>
              <h3 style={{ margin: '0 0 12px 0', color: '#F8FAFC' }}>Reject Payout Batch</h3>
              <p style={{ fontSize: '13px', color: '#94A3B8', margin: '0 0 16px 0' }}>
                Specify the reason for rejecting this payout batch. The claim on underlying ledger
                entries will be released.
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
                  onClick={handleRejectBatch}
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
  prepareBtn: {
    backgroundColor: '#E23744',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 600,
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
  batchCard: {
    padding: '16px',
    borderRadius: '8px',
    border: '1px solid #1E293B',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  cardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  batchRefBadge: {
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
  amountText: {
    fontSize: '15px',
    color: '#F8FAFC',
    marginBottom: '8px',
  },
  cardMeta: {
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
  dualControlCard: {
    backgroundColor: '#1E293B',
    padding: '16px',
    borderRadius: '6px',
    border: '1px solid #334155',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  dcRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
    color: '#CBD5E1',
  },
  selfApprovalWarning: {
    marginTop: '8px',
    paddingTop: '8px',
    borderTop: '1px solid #334155',
    fontSize: '12px',
    color: '#F59E0B',
    lineHeight: '1.4',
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
  noticeBox: {
    backgroundColor: 'rgba(56, 189, 248, 0.05)',
    border: '1px solid rgba(56, 189, 248, 0.2)',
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
  modalLabel: {
    display: 'block',
    fontSize: '12px',
    fontWeight: 600,
    color: '#94A3B8',
    marginBottom: '4px',
  },
  modalInput: {
    width: '100%',
    backgroundColor: '#020617',
    border: '1px solid #334155',
    borderRadius: '6px',
    color: '#F8FAFC',
    padding: '8px 12px',
    fontSize: '13px',
    boxSizing: 'border-box',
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
    marginTop: '16px',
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
