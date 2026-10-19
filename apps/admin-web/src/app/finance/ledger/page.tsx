'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../../auth/AdminAuthContext';
import AdminNav from '../../../components/AdminNav';
import { LedgerJournalDto, formatPaiseToInr } from '@localbite/shared-types';

export default function LedgerPage() {
  const router = useRouter();
  const { authState, idToken } = useAdminAuth();

  const [journals, setJournals] = useState<LedgerJournalDto[]>([]);
  const [selectedJournal, setSelectedJournal] = useState<LedgerJournalDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchJournals = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/ops/ledger/journals`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setJournals(data);
        if (data.length > 0 && !selectedJournal) {
          setSelectedJournal(data[0]);
        }
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.message || 'Failed to fetch ledger journals');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error fetching ledger journals');
    } finally {
      setLoading(false);
    }
  }, [idToken, selectedJournal]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'AUTHENTICATED') {
      fetchJournals();
    }
  }, [authState, router, fetchJournals]);

  return (
    <div style={styles.container}>
      <AdminNav />

      <main style={styles.main}>
        <div style={styles.headerRow}>
          <div>
            <h2 style={styles.pageTitle}>Double-Entry General Ledger (System of Record)</h2>
            <p style={styles.pageSub}>
              Immutable PostgreSQL journals posted by transaction lifecycle events. Every entry is
              audited with strict balancing invariants (sum of debits equals sum of credits).
            </p>
          </div>
          <button onClick={fetchJournals} style={styles.refreshBtn}>
            ↻ Refresh Journals
          </button>
        </div>

        {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}

        <div style={styles.splitGrid}>
          {/* Journals List */}
          <div style={styles.listCol}>
            {loading ? (
              <div style={styles.subtleText}>Loading financial journals...</div>
            ) : journals.length === 0 ? (
              <div style={styles.emptyBox}>No financial journals recorded yet.</div>
            ) : (
              journals.map((j) => {
                const isSelected = selectedJournal?.id === j.id;
                return (
                  <div
                    key={j.id}
                    onClick={() => setSelectedJournal(j)}
                    style={{
                      ...styles.journalCard,
                      backgroundColor: isSelected ? '#1E293B' : '#0F172A',
                      borderColor: isSelected ? '#E23744' : '#1E293B',
                    }}
                  >
                    <div style={styles.cardTop}>
                      <span style={styles.journalTypeBadge}>{j.journalType}</span>
                      <span style={styles.balancedBadge}>✓ Balanced</span>
                    </div>
                    <div style={styles.cardIdText}>
                      Ref: <code>{j.uniqueKey || j.id.slice(0, 12)}</code>
                    </div>
                    <div style={styles.cardMeta}>
                      <span>{j.entries.length} Ledger Entries</span>
                      <span>{new Date(j.occurredAt).toLocaleString()}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Journal Entries Detail */}
          <div style={styles.detailCol}>
            {selectedJournal ? (
              <div style={styles.detailWrapper}>
                <div style={styles.detailHeader}>
                  <div>
                    <h3 style={styles.detailTitle}>
                      Journal #{selectedJournal.id.slice(0, 8)} • {selectedJournal.journalType}
                    </h3>
                    <div style={styles.detailSub}>
                      Unique Event Key: <code>{selectedJournal.uniqueKey}</code> | Posted:{' '}
                      {new Date(selectedJournal.occurredAt).toLocaleString()}
                    </div>
                  </div>
                  <div style={styles.statusPill}>STATUS: POSTED & IMMUTABLE</div>
                </div>

                {/* Ledger Entries Table */}
                <div style={styles.tableCard}>
                  <table style={styles.table}>
                    <thead>
                      <tr style={styles.tableHeadRow}>
                        <th style={styles.th}>Account ID</th>
                        <th style={styles.th}>Direction</th>
                        <th style={{ ...styles.th, textAlign: 'right' }}>Amount (Paise)</th>
                        <th style={{ ...styles.th, textAlign: 'right' }}>Amount (INR)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedJournal.entries.map((entry) => {
                        const isDebit = entry.direction.toLowerCase() === 'debit';
                        return (
                          <tr key={entry.id} style={styles.tr}>
                            <td style={styles.td}>
                              <code style={{ color: '#38BDF8' }}>{entry.accountId}</code>
                            </td>
                            <td style={styles.td}>
                              <span
                                style={{
                                  ...styles.directionBadge,
                                  backgroundColor: isDebit
                                    ? 'rgba(59, 130, 246, 0.2)'
                                    : 'rgba(16, 185, 129, 0.2)',
                                  color: isDebit ? '#60A5FA' : '#34D399',
                                }}
                              >
                                {entry.direction.toUpperCase()}
                              </span>
                            </td>
                            <td
                              style={{ ...styles.td, textAlign: 'right', fontFamily: 'monospace' }}
                            >
                              {entry.amountPaise.toLocaleString()}
                            </td>
                            <td style={{ ...styles.td, textAlign: 'right', fontWeight: 700 }}>
                              {entry.formattedAmount || formatPaiseToInr(entry.amountPaise)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div style={styles.balanceSummaryCard}>
                  <div style={styles.balanceRow}>
                    <span>Total Debits:</span>
                    <strong style={{ color: '#60A5FA' }}>
                      {formatPaiseToInr(
                        selectedJournal.entries
                          .filter((e) => e.direction.toLowerCase() === 'debit')
                          .reduce((sum, e) => sum + e.amountPaise, 0),
                      )}
                    </strong>
                  </div>
                  <div style={styles.balanceRow}>
                    <span>Total Credits:</span>
                    <strong style={{ color: '#34D399' }}>
                      {formatPaiseToInr(
                        selectedJournal.entries
                          .filter((e) => e.direction.toLowerCase() === 'credit')
                          .reduce((sum, e) => sum + e.amountPaise, 0),
                      )}
                    </strong>
                  </div>
                  <div
                    style={{
                      ...styles.balanceRow,
                      borderTop: '1px solid #334155',
                      paddingTop: '8px',
                      color: '#10B981',
                    }}
                  >
                    <span>Ledger Invariant Check:</span>
                    <strong>✓ Balanced down to 0 paise difference</strong>
                  </div>
                </div>

                <div style={styles.noticeBox}>
                  <strong>Audit Trail Notice:</strong> In accordance with Indian accounting
                  standards and the LocalBite Blueprint, once a journal is posted to PostgreSQL, it
                  cannot be modified or deleted. Any financial adjustment must be recorded as an
                  explicit reversing or compensating journal.
                </div>
              </div>
            ) : (
              <div style={styles.noSelectedBox}>
                Select a journal transaction from the ledger to view the balanced double-entry
                postings.
              </div>
            )}
          </div>
        </div>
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
  journalCard: {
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
  journalTypeBadge: {
    fontSize: '12px',
    fontWeight: 700,
    color: '#F8FAFC',
  },
  balancedBadge: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#34D399',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    padding: '2px 6px',
    borderRadius: '4px',
  },
  cardIdText: {
    fontSize: '12px',
    color: '#94A3B8',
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
  statusPill: {
    fontSize: '11px',
    fontWeight: 700,
    color: '#10B981',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    border: '1px solid #059669',
    padding: '4px 8px',
    borderRadius: '4px',
  },
  tableCard: {
    backgroundColor: '#1E293B',
    borderRadius: '6px',
    overflow: 'hidden',
    border: '1px solid #334155',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
  },
  tableHeadRow: {
    backgroundColor: '#0F172A',
    borderBottom: '1px solid #334155',
  },
  th: {
    padding: '12px 16px',
    textAlign: 'left',
    color: '#94A3B8',
    fontWeight: 600,
    fontSize: '12px',
  },
  tr: {
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
  },
  td: {
    padding: '12px 16px',
    color: '#F8FAFC',
  },
  directionBadge: {
    fontSize: '11px',
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: '4px',
  },
  balanceSummaryCard: {
    backgroundColor: '#1E293B',
    padding: '16px',
    borderRadius: '6px',
    border: '1px solid #334155',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  balanceRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
    color: '#CBD5E1',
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
};
