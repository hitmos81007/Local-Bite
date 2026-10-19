'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../../auth/AdminAuthContext';
import AdminNav from '../../../components/AdminNav';
import {
  ReconciliationRunDto,
  ReconciliationCaseDto,
  formatPaiseToInr,
} from '@localbite/shared-types';

export default function FinancialReconciliationPage() {
  const router = useRouter();
  const { authState, idToken } = useAdminAuth();

  const [runs, setRuns] = useState<ReconciliationRunDto[]>([]);
  const [cases, setCases] = useState<ReconciliationCaseDto[]>([]);
  const [selectedCase, setSelectedCase] = useState<ReconciliationCaseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Run trigger
  const [isTriggeringRun, setIsTriggeringRun] = useState(false);

  // Resolve case modal
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolveNotes, setResolveNotes] = useState('');
  const [actionTaken, setActionTaken] = useState('ADJUSTMENT_POSTED');
  const [isResolving, setIsResolving] = useState(false);

  const fetchReconciliationData = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const [runsRes, casesRes] = await Promise.all([
        fetch(`${apiBase}/v1/finance/reconciliation/runs`, {
          headers: { Authorization: `Bearer ${idToken}` },
        }),
        fetch(`${apiBase}/v1/finance/reconciliation/cases`, {
          headers: { Authorization: `Bearer ${idToken}` },
        }),
      ]);

      if (runsRes.ok && casesRes.ok) {
        const [runsData, casesData] = await Promise.all([runsRes.json(), casesRes.json()]);
        setRuns(runsData);
        setCases(casesData);
        if (casesData.length > 0 && !selectedCase) {
          setSelectedCase(casesData[0]);
        }
      } else {
        setActionError('Failed to fetch reconciliation records');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error fetching reconciliation records');
    } finally {
      setLoading(false);
    }
  }, [idToken, selectedCase]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'AUTHENTICATED') {
      fetchReconciliationData();
    }
  }, [authState, router, fetchReconciliationData]);

  const handleTriggerReconRun = async () => {
    if (!idToken) return;
    setIsTriggeringRun(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/finance/reconciliation/runs`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          provider: 'razorpay',
          runDate: new Date().toISOString(),
        }),
      });

      if (res.ok) {
        setActionSuccess(
          'Reconciliation run executed. Matched transactions and flagged discrepancies.',
        );
        fetchReconciliationData();
      } else {
        const err = await res.json();
        setActionError(err.message || 'Failed to execute reconciliation run');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error executing run');
    } finally {
      setIsTriggeringRun(false);
    }
  };

  const handleResolveCase = async () => {
    if (!idToken || !selectedCase || !resolveNotes.trim()) return;
    setIsResolving(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(
        `${apiBase}/v1/finance/reconciliation/cases/${selectedCase.id}/resolve`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${idToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            resolutionNotes: resolveNotes.trim(),
            actionTaken,
          }),
        },
      );

      if (res.ok) {
        setShowResolveModal(false);
        setResolveNotes('');
        setActionSuccess(`Reconciliation discrepancy case ${selectedCase.id} resolved.`);
        fetchReconciliationData();
      } else {
        const err = await res.json();
        setActionError(err.message || 'Failed to resolve case');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error');
    } finally {
      setIsResolving(false);
    }
  };

  return (
    <div style={styles.container}>
      <AdminNav />

      <main style={styles.main}>
        <div style={styles.headerRow}>
          <div>
            <h2 style={styles.pageTitle}>Daily Financial Reconciliation & Discrepancy Cases</h2>
            <p style={styles.pageSub}>
              Compares captured customer payments against internal orders, gateway fees, settlement
              batches, and ledger journals.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              onClick={handleTriggerReconRun}
              disabled={isTriggeringRun}
              style={styles.triggerBtn}
            >
              {isTriggeringRun ? 'Reconciling...' : '⚡ Run Daily Reconciliation'}
            </button>
            <button onClick={fetchReconciliationData} style={styles.refreshBtn}>
              ↻ Refresh Cases
            </button>
          </div>
        </div>

        {actionError && <div style={styles.errorBanner}>{actionError}</div>}
        {actionSuccess && <div style={styles.successBanner}>{actionSuccess}</div>}

        {/* Recent Runs Bar */}
        <section style={styles.runsSection}>
          <h3 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#CBD5E1' }}>
            Recent Reconciliation Runs
          </h3>
          <div style={styles.runsGrid}>
            {runs.length === 0 ? (
              <div style={styles.subtleText}>No reconciliation runs recorded yet.</div>
            ) : (
              runs.slice(0, 4).map((run) => (
                <div key={run.id} style={styles.runCard}>
                  <div style={styles.runTop}>
                    <span style={styles.providerBadge}>{run.provider.toUpperCase()}</span>
                    <span
                      style={{
                        ...styles.runStatus,
                        color: run.status === 'completed' ? '#10B981' : '#F59E0B',
                      }}
                    >
                      {run.status.toUpperCase()}
                    </span>
                  </div>
                  <div style={styles.runDate}>
                    Run Date: {new Date(run.runDate).toLocaleDateString()}
                  </div>
                  <div style={styles.discrepancyCount}>
                    Discrepancies Flagged: <strong>{run.discrepancyCount}</strong>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Discrepancy Cases Section */}
        <div style={styles.splitGrid}>
          {/* Case List */}
          <div style={styles.listCol}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#CBD5E1' }}>
              Discrepancy Investigation Queue ({cases.length})
            </h3>
            {loading ? (
              <div style={styles.subtleText}>Loading discrepancy cases...</div>
            ) : cases.length === 0 ? (
              <div style={styles.emptyBox}>
                ✓ Zero open discrepancy cases. All payments, orders, and settlements match.
              </div>
            ) : (
              cases.map((c) => {
                const isSelected = selectedCase?.id === c.id;
                const isResolved = c.status === 'resolved';

                return (
                  <div
                    key={c.id}
                    onClick={() => setSelectedCase(c)}
                    style={{
                      ...styles.caseCard,
                      backgroundColor: isSelected ? '#1E293B' : '#0F172A',
                      borderColor: isSelected ? '#E23744' : '#1E293B',
                      borderLeft: isResolved ? '4px solid #10B981' : '4px solid #EF4444',
                    }}
                  >
                    <div style={styles.caseTop}>
                      <span style={styles.caseTypeBadge}>
                        {c.discrepancyType.replace(/_/g, ' ')}
                      </span>
                      <span
                        style={{
                          ...styles.caseStatusBadge,
                          backgroundColor: isResolved ? '#065F46' : '#7F1D1D',
                        }}
                      >
                        {c.status.toUpperCase()}
                      </span>
                    </div>
                    <div style={styles.refText}>
                      Reference: <code>{c.referenceId}</code>
                    </div>
                    <div style={styles.amountCompareRow}>
                      <span>
                        Expected: <strong>{formatPaiseToInr(c.expectedPaise)}</strong>
                      </span>
                      <span>
                        Observed: <strong>{formatPaiseToInr(c.observedPaise)}</strong>
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Case Investigation & Resolution Panel */}
          <div style={styles.detailCol}>
            {selectedCase ? (
              <div style={styles.detailWrapper}>
                <div style={styles.detailHeader}>
                  <div>
                    <h3 style={styles.detailTitle}>
                      Case #{selectedCase.id.slice(0, 8)} •{' '}
                      {selectedCase.discrepancyType.replace(/_/g, ' ')}
                    </h3>
                    <div style={styles.detailSub}>
                      Reference: <code>{selectedCase.referenceId}</code> | Status:{' '}
                      <strong>{selectedCase.status.toUpperCase()}</strong>
                    </div>
                  </div>

                  {selectedCase.status !== 'resolved' && (
                    <button
                      onClick={() => setShowResolveModal(true)}
                      style={styles.resolveActionBtn}
                    >
                      ✓ Investigate & Resolve
                    </button>
                  )}
                </div>

                <div style={styles.infoCard}>
                  <div style={styles.infoRow}>
                    <span>Discrepancy Category:</span>
                    <strong>{selectedCase.discrepancyType}</strong>
                  </div>
                  <div style={styles.infoRow}>
                    <span>Expected Amount:</span>
                    <strong>{formatPaiseToInr(selectedCase.expectedPaise)}</strong>
                  </div>
                  <div style={styles.infoRow}>
                    <span>Observed / Gateway Amount:</span>
                    <strong>{formatPaiseToInr(selectedCase.observedPaise)}</strong>
                  </div>
                  <div style={styles.infoRow}>
                    <span>Discrepancy Difference:</span>
                    <strong style={{ color: '#F87171' }}>
                      {formatPaiseToInr(
                        Math.abs(selectedCase.expectedPaise - selectedCase.observedPaise),
                      )}
                    </strong>
                  </div>
                  {selectedCase.resolutionNotes && (
                    <div style={{ ...styles.infoRow, flexDirection: 'column', gap: '4px' }}>
                      <span>Resolution Audit Notes:</span>
                      <p style={{ margin: 0, color: '#34D399', fontSize: '13px' }}>
                        {selectedCase.resolutionNotes}
                      </p>
                    </div>
                  )}
                </div>

                <div style={styles.noticeBox}>
                  <strong>Reconciliation Policy:</strong> Never balance differences by directly
                  altering historical order records. All discrepancies must be investigated in the
                  payment provider portal and reconciled using adjusting double-entry ledger
                  journals.
                </div>
              </div>
            ) : (
              <div style={styles.noSelectedBox}>
                Select a discrepancy case from the queue to inspect expected vs observed amounts and
                record resolution.
              </div>
            )}
          </div>
        </div>

        {/* Resolution Modal */}
        {showResolveModal && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalBox}>
              <h3 style={{ margin: '0 0 12px 0', color: '#F8FAFC' }}>
                Resolve Reconciliation Discrepancy
              </h3>
              <p style={{ fontSize: '13px', color: '#94A3B8', margin: '0 0 16px 0' }}>
                Document the investigation result and authorized corrective action taken.
              </p>
              <div style={{ marginBottom: '12px' }}>
                <label style={styles.modalLabel}>Action Taken:</label>
                <select
                  value={actionTaken}
                  onChange={(e) => setActionTaken(e.target.value)}
                  style={styles.modalInput}
                >
                  <option value="ADJUSTMENT_POSTED">Compensating Ledger Adjustment Posted</option>
                  <option value="GATEWAY_FEE_VERIFIED">Gateway Service Fee Reconciled</option>
                  <option value="FALSE_POSITIVE_CLEARED">
                    Verified External Evidence (False Positive)
                  </option>
                  <option value="DISPUTE_RAISED">Gateway Dispute / Chargeback Ticket Raised</option>
                </select>
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label style={styles.modalLabel}>Investigation & Audit Notes:</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Enter mandatory resolution notes, gateway trace IDs, or journal references..."
                  value={resolveNotes}
                  onChange={(e) => setResolveNotes(e.target.value)}
                  style={styles.modalTextarea}
                />
              </div>
              <div style={styles.modalBtnRow}>
                <button
                  type="button"
                  onClick={() => setShowResolveModal(false)}
                  style={styles.cancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isResolving || !resolveNotes.trim()}
                  onClick={handleResolveCase}
                  style={styles.confirmResolveBtn}
                >
                  {isResolving ? 'Resolving...' : 'Confirm Resolution'}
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
  triggerBtn: {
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
  runsSection: {
    marginBottom: '24px',
  },
  runsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
    gap: '16px',
  },
  runCard: {
    backgroundColor: '#0F172A',
    border: '1px solid #1E293B',
    borderRadius: '8px',
    padding: '16px',
  },
  runTop: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '8px',
  },
  providerBadge: {
    fontSize: '11px',
    fontWeight: 700,
    color: '#38BDF8',
  },
  runStatus: {
    fontSize: '11px',
    fontWeight: 700,
  },
  runDate: {
    fontSize: '12px',
    color: '#94A3B8',
    marginBottom: '4px',
  },
  discrepancyCount: {
    fontSize: '13px',
    color: '#F8FAFC',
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
    maxHeight: 'calc(100vh - 300px)',
    overflowY: 'auto',
  },
  caseCard: {
    padding: '16px',
    borderRadius: '8px',
    border: '1px solid #1E293B',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  caseTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  caseTypeBadge: {
    fontSize: '12px',
    fontWeight: 700,
    color: '#F8FAFC',
  },
  caseStatusBadge: {
    fontSize: '10px',
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: '4px',
    color: '#FFFFFF',
  },
  refText: {
    fontSize: '12px',
    color: '#94A3B8',
    marginBottom: '8px',
  },
  amountCompareRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '12px',
    color: '#CBD5E1',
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
  resolveActionBtn: {
    backgroundColor: '#059669',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 14px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  infoCard: {
    backgroundColor: '#1E293B',
    padding: '16px',
    borderRadius: '6px',
    border: '1px solid #334155',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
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
    width: '480px',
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
  confirmResolveBtn: {
    backgroundColor: '#059669',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 700,
  },
};
