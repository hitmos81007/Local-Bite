'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../../auth/AdminAuthContext';
import AdminNav from '../../../components/AdminNav';
import { VendorSettlementStatementDto, formatPaiseToInr } from '@localbite/shared-types';

export default function VendorSettlementsPage() {
  const router = useRouter();
  const { authState, idToken } = useAdminAuth();

  const [statement, setStatement] = useState<VendorSettlementStatementDto | null>(null);
  const [vendors, setVendors] = useState<any[]>([]);
  const [selectedVendorId, setSelectedVendorId] = useState<string>('');
  const [periodPreset, setPeriodPreset] = useState<'TODAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS'>(
    'LAST_7_DAYS',
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Fetch vendors list for dropdown
  const fetchVendors = useCallback(async () => {
    if (!idToken) return;
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/ops/vendors?limit=100`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        const list = data.vendors || [];
        setVendors(list);
        if (list.length > 0 && !selectedVendorId) {
          setSelectedVendorId(list[0].id);
        }
      }
    } catch {
      // fallback
    }
  }, [idToken, selectedVendorId]);

  const fetchStatement = useCallback(async () => {
    if (!idToken || !selectedVendorId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const now = new Date();
      let start = new Date();
      if (periodPreset === 'TODAY') {
        start.setHours(0, 0, 0, 0);
      } else if (periodPreset === 'LAST_7_DAYS') {
        start.setDate(now.getDate() - 7);
      } else if (periodPreset === 'LAST_30_DAYS') {
        start.setDate(now.getDate() - 30);
      }

      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const url = `${apiBase}/v1/vendor/settlement-statements?vendorId=${selectedVendorId}&periodStart=${start.toISOString()}&periodEnd=${now.toISOString()}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${idToken}` },
      });

      if (res.ok) {
        const data = await res.json();
        setStatement(data.statement || data);
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.message || 'Failed to fetch settlement statement');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error fetching statement');
    } finally {
      setLoading(false);
    }
  }, [idToken, selectedVendorId, periodPreset]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'AUTHENTICATED') {
      fetchVendors();
    }
  }, [authState, router, fetchVendors]);

  useEffect(() => {
    if (selectedVendorId) {
      fetchStatement();
    }
  }, [selectedVendorId, fetchStatement]);

  const handleExportCsv = async () => {
    if (!idToken || !selectedVendorId) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const now = new Date();
      const start = new Date();
      if (periodPreset === 'TODAY') start.setHours(0, 0, 0, 0);
      else if (periodPreset === 'LAST_7_DAYS') start.setDate(now.getDate() - 7);
      else start.setDate(now.getDate() - 30);

      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const url = `${apiBase}/v1/vendor/settlement-statements/export/csv?vendorId=${selectedVendorId}&periodStart=${start.toISOString()}&periodEnd=${now.toISOString()}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${idToken}` },
      });

      if (res.ok) {
        const blob = await res.blob();
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `vendor_settlement_${selectedVendorId.slice(0, 8)}_${periodPreset}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setSuccessMsg(
          'Sanitized CSV statement downloaded successfully (Formula injection protected).',
        );
      } else {
        setErrorMsg('Failed to export statement');
      }
    } catch {
      setErrorMsg('Error generating CSV download');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div style={styles.container}>
      <AdminNav />

      <main style={styles.main}>
        <div style={styles.headerRow}>
          <div>
            <h2 style={styles.pageTitle}>Vendor Commission & Settlement Statements</h2>
            <p style={styles.pageSub}>
              Order-level reconciliation, introductory 10–15% commission deductions, 18% GST on
              platform service, 1% TCS withholding, and net merchant payable balances.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              onClick={handleExportCsv}
              disabled={isExporting || !statement}
              style={styles.exportBtn}
            >
              {isExporting ? 'Exporting...' : '📥 Export Formula-Safe CSV'}
            </button>
            <button onClick={fetchStatement} style={styles.refreshBtn}>
              ↻ Refresh Statement
            </button>
          </div>
        </div>

        {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}
        {successMsg && <div style={styles.successBanner}>{successMsg}</div>}

        {/* Filter Controls */}
        <div style={styles.controlBar}>
          <div style={styles.selectGroup}>
            <label style={styles.label}>Select Merchant Partner:</label>
            <select
              value={selectedVendorId}
              onChange={(e) => setSelectedVendorId(e.target.value)}
              style={styles.select}
            >
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name || v.id} ({v.phone || 'Active Stall'})
                </option>
              ))}
            </select>
          </div>

          <div style={styles.selectGroup}>
            <label style={styles.label}>Statement Period:</label>
            <div style={styles.presetGroup}>
              {(['TODAY', 'LAST_7_DAYS', 'LAST_30_DAYS'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriodPreset(p)}
                  style={{
                    ...styles.presetBtn,
                    backgroundColor: periodPreset === p ? '#E23744' : '#1E293B',
                    color: periodPreset === p ? '#FFFFFF' : '#94A3B8',
                    fontWeight: periodPreset === p ? 700 : 500,
                  }}
                >
                  {p.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div style={styles.subtleText}>Calculating settlement statement for merchant...</div>
        ) : !statement ? (
          <div style={styles.emptyBox}>No settlement statement available for selected vendor.</div>
        ) : (
          <div style={styles.contentWrap}>
            {/* Statement Summary Cards */}
            <div style={styles.summaryGrid}>
              <div style={styles.summaryCard}>
                <span style={styles.cardLabel}>Orders Settled</span>
                <div style={styles.cardVal}>{statement.orderCount}</div>
                <span style={styles.cardSub}>Delivered & finalized orders</span>
              </div>
              <div style={styles.summaryCard}>
                <span style={styles.cardLabel}>Eligible Food Sales</span>
                <div style={styles.cardVal}>{statement.formattedGrossFood}</div>
                <span style={styles.cardSub}>{statement.totalGrossFoodPaise} paise</span>
              </div>
              <div style={styles.summaryCard}>
                <span style={styles.cardLabel}>Packaging Revenue</span>
                <div style={styles.cardVal}>{formatPaiseToInr(statement.totalPackagingPaise)}</div>
                <span style={styles.cardSub}>100% merchant pass-through</span>
              </div>
              <div style={styles.summaryCard}>
                <span style={styles.cardLabel}>Platform Commission</span>
                <div style={{ ...styles.cardVal, color: '#EF4444' }}>
                  -{statement.formattedCommission}
                </div>
                <span style={styles.cardSub}>Introductory rate agreement</span>
              </div>
              <div style={styles.summaryCard}>
                <span style={styles.cardLabel}>GST on Commission (18%)</span>
                <div style={{ ...styles.cardVal, color: '#EF4444' }}>
                  -{formatPaiseToInr(statement.totalGstOnCommissionPaise)}
                </div>
                <span style={styles.cardSub}>Statutory tax on platform service</span>
              </div>
              <div style={styles.summaryCard}>
                <span style={styles.cardLabel}>TCS (1% CGST Sec 52)</span>
                <div style={{ ...styles.cardVal, color: '#EF4444' }}>
                  -{formatPaiseToInr(statement.totalTcsPaise)}
                </div>
                <span style={styles.cardSub}>E-commerce tax collection</span>
              </div>
              <div
                style={{
                  ...styles.summaryCard,
                  borderColor: '#10B981',
                  backgroundColor: '#064E3B',
                }}
              >
                <span style={{ ...styles.cardLabel, color: '#A7F3D0' }}>Net Payable to Vendor</span>
                <div style={{ ...styles.cardVal, color: '#FFFFFF', fontSize: '26px' }}>
                  {statement.formattedNetPayable}
                </div>
                <span style={{ ...styles.cardSub, color: '#D1FAE5' }}>
                  {statement.totalNetPayablePaise} paise eligible for payout
                </span>
              </div>
            </div>

            {/* Line Items Table */}
            <div style={styles.tableCard}>
              <div style={styles.tableHeaderRow}>
                <h3 style={{ margin: 0, fontSize: '15px', color: '#F8FAFC' }}>
                  Order-Level Settlement Breakdown ({statement.lineItems.length} orders)
                </h3>
              </div>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.theadRow}>
                    <th style={styles.th}>Order Number</th>
                    <th style={styles.th}>Delivered At</th>
                    <th style={{ ...styles.th, textAlign: 'right' }}>Food Subtotal</th>
                    <th style={{ ...styles.th, textAlign: 'right' }}>Packaging</th>
                    <th style={{ ...styles.th, textAlign: 'center' }}>Rate</th>
                    <th style={{ ...styles.th, textAlign: 'right' }}>Commission</th>
                    <th style={{ ...styles.th, textAlign: 'right' }}>GST (18%)</th>
                    <th style={{ ...styles.th, textAlign: 'right' }}>TCS (1%)</th>
                    <th style={{ ...styles.th, textAlign: 'right' }}>Net Payable</th>
                  </tr>
                </thead>
                <tbody>
                  {statement.lineItems.map((item) => (
                    <tr key={item.orderId} style={styles.tr}>
                      <td style={styles.td}>
                        <code>{item.publicOrderNo}</code>
                      </td>
                      <td style={styles.td}>{new Date(item.deliveredAt).toLocaleDateString()}</td>
                      <td style={{ ...styles.td, textAlign: 'right' }}>
                        {formatPaiseToInr(item.foodSubtotalPaise)}
                      </td>
                      <td style={{ ...styles.td, textAlign: 'right' }}>
                        {formatPaiseToInr(item.packagingPaise)}
                      </td>
                      <td style={{ ...styles.td, textAlign: 'center' }}>
                        {(item.commissionBps / 100).toFixed(1)}%
                      </td>
                      <td style={{ ...styles.td, textAlign: 'right', color: '#F87171' }}>
                        -{formatPaiseToInr(item.commissionPaise)}
                      </td>
                      <td style={{ ...styles.td, textAlign: 'right', color: '#F87171' }}>
                        -{formatPaiseToInr(item.gstOnCommissionPaise)}
                      </td>
                      <td style={{ ...styles.td, textAlign: 'right', color: '#F87171' }}>
                        -{formatPaiseToInr(item.tcsPaise)}
                      </td>
                      <td
                        style={{
                          ...styles.td,
                          textAlign: 'right',
                          fontWeight: 700,
                          color: '#34D399',
                        }}
                      >
                        {formatPaiseToInr(item.netPayablePaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
  exportBtn: {
    backgroundColor: '#059669',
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
  controlBar: {
    backgroundColor: '#0F172A',
    border: '1px solid #1E293B',
    borderRadius: '8px',
    padding: '16px',
    display: 'flex',
    gap: '24px',
    alignItems: 'center',
    marginBottom: '24px',
    flexWrap: 'wrap',
  },
  selectGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  label: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#94A3B8',
  },
  select: {
    backgroundColor: '#020617',
    color: '#F8FAFC',
    border: '1px solid #334155',
    padding: '8px 12px',
    borderRadius: '6px',
    fontSize: '13px',
    minWidth: '240px',
  },
  presetGroup: {
    display: 'flex',
    gap: '6px',
  },
  presetBtn: {
    border: 'none',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    cursor: 'pointer',
  },
  contentWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  summaryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
    gap: '16px',
  },
  summaryCard: {
    backgroundColor: '#0F172A',
    border: '1px solid #1E293B',
    borderRadius: '8px',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  cardLabel: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#94A3B8',
    textTransform: 'uppercase',
  },
  cardVal: {
    fontSize: '20px',
    fontWeight: 800,
    color: '#F8FAFC',
  },
  cardSub: {
    fontSize: '11px',
    color: '#64748B',
  },
  tableCard: {
    backgroundColor: '#0F172A',
    border: '1px solid #1E293B',
    borderRadius: '8px',
    overflow: 'hidden',
  },
  tableHeaderRow: {
    padding: '16px 20px',
    borderBottom: '1px solid #1E293B',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
  },
  theadRow: {
    backgroundColor: '#020617',
    borderBottom: '1px solid #1E293B',
  },
  th: {
    padding: '12px 16px',
    color: '#94A3B8',
    fontWeight: 600,
    fontSize: '12px',
    textAlign: 'left',
  },
  tr: {
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
  },
  td: {
    padding: '12px 16px',
    color: '#F8FAFC',
  },
  subtleText: {
    color: '#94A3B8',
    padding: '40px',
    textAlign: 'center',
  },
  emptyBox: {
    backgroundColor: '#0F172A',
    padding: '40px',
    borderRadius: '8px',
    color: '#94A3B8',
    textAlign: 'center',
    fontSize: '14px',
  },
};
