'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useVendorAuth } from '../../../auth/VendorAuthContext';
import VendorNav from '../../../components/VendorNav';
import { VendorSettlementStatementDto, formatPaiseToInr } from '@localbite/shared-types';

export default function VendorSettlementsPage() {
  const router = useRouter();
  const { authState, token, activeVendor } = useVendorAuth();

  const [statement, setStatement] = useState<VendorSettlementStatementDto | null>(null);
  const [periodPreset, setPeriodPreset] = useState<'TODAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS'>(
    'LAST_7_DAYS',
  );
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const fetchStatement = useCallback(async () => {
    if (!token || !activeVendor?.vendorId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const now = new Date();
      const start = new Date();
      if (periodPreset === 'TODAY') start.setHours(0, 0, 0, 0);
      else if (periodPreset === 'LAST_7_DAYS') start.setDate(now.getDate() - 7);
      else start.setDate(now.getDate() - 30);

      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const url = `${apiBase}/v1/vendor/settlement-statements?periodStart=${start.toISOString()}&periodEnd=${now.toISOString()}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setStatement(data.statement || data);
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.message || 'Failed to load merchant settlement statement');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error fetching settlement statement');
    } finally {
      setLoading(false);
    }
  }, [token, activeVendor?.vendorId, periodPreset]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'NO_MEMBERSHIP') {
      router.push('/onboarding');
    } else if (authState === 'SUSPENDED') {
      router.push('/suspended');
    } else if (token) {
      fetchStatement();
    }
  }, [authState, token, router, fetchStatement]);

  const handleDownloadCsv = async () => {
    if (!token) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const now = new Date();
      const start = new Date();
      if (periodPreset === 'TODAY') start.setHours(0, 0, 0, 0);
      else if (periodPreset === 'LAST_7_DAYS') start.setDate(now.getDate() - 7);
      else start.setDate(now.getDate() - 30);

      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const url = `${apiBase}/v1/vendor/settlement-statements/export/csv?periodStart=${start.toISOString()}&periodEnd=${now.toISOString()}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const blob = await res.blob();
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `localbite_statement_${periodPreset.toLowerCase()}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setSuccessMsg('CSV statement downloaded successfully.');
      } else {
        setErrorMsg('Failed to download statement');
      }
    } catch {
      setErrorMsg('Error generating download');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <VendorNav>
      <div style={styles.container}>
        <div style={styles.headerRow}>
          <div>
            <h1 style={styles.pageTitle}>Settlements & Financial Statements</h1>
            <p style={styles.pageSub}>
              Transparent order-level breakdown of sales, packaging pass-through, agreed commission
              deductions, GST on service, and 1% TCS withholding.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              onClick={handleDownloadCsv}
              disabled={isExporting || !statement}
              style={styles.downloadBtn}
            >
              {isExporting ? 'Generating...' : '📥 Download CSV Statement'}
            </button>
            <button onClick={fetchStatement} style={styles.refreshBtn}>
              ↻ Refresh
            </button>
          </div>
        </div>

        {errorMsg && <div style={styles.errorBox}>{errorMsg}</div>}
        {successMsg && <div style={styles.successBox}>{successMsg}</div>}

        {/* Period Selector */}
        <div style={styles.periodBar}>
          <span style={styles.periodLabel}>Statement Period:</span>
          {(['TODAY', 'LAST_7_DAYS', 'LAST_30_DAYS'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriodPreset(p)}
              style={{
                ...styles.presetBtn,
                backgroundColor: periodPreset === p ? '#E94B2B' : '#F1F5F9',
                color: periodPreset === p ? '#FFFFFF' : '#475569',
                fontWeight: periodPreset === p ? 700 : 500,
              }}
            >
              {p.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={styles.subtleText}>Calculating statement from completed order ledgers...</div>
        ) : !statement ? (
          <div style={styles.emptyBox}>No settlement records found for this period.</div>
        ) : (
          <div style={styles.contentWrap}>
            {/* KPI Cards */}
            <div style={styles.kpiGrid}>
              <div style={styles.kpiCard}>
                <span style={styles.kpiLabel}>Settled Orders</span>
                <div style={styles.kpiVal}>{statement.orderCount}</div>
                <span style={styles.kpiSub}>Delivered to customer</span>
              </div>

              <div style={styles.kpiCard}>
                <span style={styles.kpiLabel}>Food Subtotal</span>
                <div style={styles.kpiVal}>{statement.formattedGrossFood}</div>
                <span style={styles.kpiSub}>Gross customer food spend</span>
              </div>

              <div style={styles.kpiCard}>
                <span style={styles.kpiLabel}>Packaging Revenue</span>
                <div style={styles.kpiVal}>{formatPaiseToInr(statement.totalPackagingPaise)}</div>
                <span style={styles.kpiSub}>100% merchant pass-through</span>
              </div>

              <div style={styles.kpiCard}>
                <span style={styles.kpiLabel}>Platform Commission</span>
                <div style={{ ...styles.kpiVal, color: '#DC2626' }}>
                  -{statement.formattedCommission}
                </div>
                <span style={styles.kpiSub}>Introductory rate agreement</span>
              </div>

              <div style={styles.kpiCard}>
                <span style={styles.kpiLabel}>GST on Commission (18%)</span>
                <div style={{ ...styles.kpiVal, color: '#DC2626' }}>
                  -{formatPaiseToInr(statement.totalGstOnCommissionPaise)}
                </div>
                <span style={styles.kpiSub}>Tax on platform service</span>
              </div>

              <div style={styles.kpiCard}>
                <span style={styles.kpiLabel}>TCS (1% CGST Sec 52)</span>
                <div style={{ ...styles.kpiVal, color: '#DC2626' }}>
                  -{formatPaiseToInr(statement.totalTcsPaise)}
                </div>
                <span style={styles.kpiSub}>E-commerce tax withholding</span>
              </div>

              <div style={{ ...styles.kpiCard, backgroundColor: '#064E3B', color: '#FFFFFF' }}>
                <span style={{ ...styles.kpiLabel, color: '#A7F3D0' }}>Net Payable Amount</span>
                <div style={{ ...styles.kpiVal, color: '#FFFFFF', fontSize: '26px' }}>
                  {statement.formattedNetPayable}
                </div>
                <span style={{ ...styles.kpiSub, color: '#D1FAE5' }}>
                  Ready for disbursement batch
                </span>
              </div>
            </div>

            {/* Line Items Breakdown */}
            <div style={styles.tableCard}>
              <div style={styles.tableHeader}>
                <h3 style={{ margin: 0, fontSize: '15px', color: '#1B2420' }}>
                  Delivered Order Details ({statement.lineItems.length} orders)
                </h3>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.theadRow}>
                      <th style={styles.th}>Order Number</th>
                      <th style={styles.th}>Delivered Date</th>
                      <th style={{ ...styles.th, textAlign: 'right' }}>Food Amount</th>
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
                          <strong>{item.publicOrderNo}</strong>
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
                        <td style={{ ...styles.td, textAlign: 'right', color: '#DC2626' }}>
                          -{formatPaiseToInr(item.commissionPaise)}
                        </td>
                        <td style={{ ...styles.td, textAlign: 'right', color: '#DC2626' }}>
                          -{formatPaiseToInr(item.gstOnCommissionPaise)}
                        </td>
                        <td style={{ ...styles.td, textAlign: 'right', color: '#DC2626' }}>
                          -{formatPaiseToInr(item.tcsPaise)}
                        </td>
                        <td
                          style={{
                            ...styles.td,
                            textAlign: 'right',
                            fontWeight: 700,
                            color: '#059669',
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

            {/* Explanation Note */}
            <div style={styles.helpBox}>
              <h4 style={{ margin: '0 0 6px 0', fontSize: '13px', color: '#1B2420' }}>
                💡 How Your Payout Is Calculated
              </h4>
              <p style={{ margin: 0, fontSize: '12px', color: '#64748B', lineHeight: '1.5' }}>
                Net Payable = Food Subtotal + Packaging Charges - Commission (
                {(
                  (statement.totalCommissionPaise / (statement.totalGrossFoodPaise || 1)) *
                  100
                ).toFixed(1)}
                %) - GST on Commission (18%) - TCS (1%). Commission is calculated solely on eligible
                food revenue according to your signed introductory agreement. Packaging charges are
                credited to you in full without platform deductions.
              </p>
            </div>
          </div>
        )}
      </div>
    </VendorNav>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '24px',
    maxWidth: '1200px',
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
    fontWeight: 800,
    color: '#1B2420',
    margin: 0,
  },
  pageSub: {
    fontSize: '13px',
    color: '#64748B',
    margin: '4px 0 0 0',
  },
  downloadBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  refreshBtn: {
    backgroundColor: '#FFFFFF',
    color: '#1B2420',
    border: '1px solid #CBD5E1',
    padding: '8px 16px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    color: '#B91C1C',
    border: '1px solid #FCA5A5',
    padding: '12px 16px',
    borderRadius: '6px',
    marginBottom: '16px',
    fontSize: '13px',
  },
  successBox: {
    backgroundColor: '#F0FDF4',
    color: '#15803D',
    border: '1px solid #86EFAC',
    padding: '12px 16px',
    borderRadius: '6px',
    marginBottom: '16px',
    fontSize: '13px',
  },
  periodBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '20px',
  },
  periodLabel: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#475569',
    marginRight: '8px',
  },
  presetBtn: {
    border: 'none',
    padding: '6px 14px',
    borderRadius: '6px',
    fontSize: '12px',
    cursor: 'pointer',
  },
  contentWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
    gap: '16px',
  },
  kpiCard: {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: '8px',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
  },
  kpiLabel: {
    fontSize: '11px',
    fontWeight: 700,
    color: '#64748B',
    textTransform: 'uppercase',
  },
  kpiVal: {
    fontSize: '20px',
    fontWeight: 800,
    color: '#1B2420',
  },
  kpiSub: {
    fontSize: '11px',
    color: '#94A3B8',
  },
  tableCard: {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: '8px',
    overflow: 'hidden',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
  },
  tableHeader: {
    padding: '16px 20px',
    borderBottom: '1px solid #E2E8F0',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
  },
  theadRow: {
    backgroundColor: '#F8FAFC',
    borderBottom: '1px solid #E2E8F0',
  },
  th: {
    padding: '12px 16px',
    color: '#475569',
    fontWeight: 600,
    fontSize: '12px',
    textAlign: 'left',
  },
  tr: {
    borderBottom: '1px solid #F1F5F9',
  },
  td: {
    padding: '12px 16px',
    color: '#1B2420',
  },
  helpBox: {
    backgroundColor: '#F8FAFC',
    border: '1px solid #E2E8F0',
    padding: '16px 20px',
    borderRadius: '8px',
  },
  subtleText: {
    color: '#64748B',
    padding: '40px',
    textAlign: 'center',
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    padding: '40px',
    borderRadius: '8px',
    border: '1px solid #E2E8F0',
    color: '#64748B',
    textAlign: 'center',
  },
};
