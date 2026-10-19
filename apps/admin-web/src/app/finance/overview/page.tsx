'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAdminAuth } from '../../../auth/AdminAuthContext';
import AdminNav from '../../../components/AdminNav';
import { AdminDashboardMetricsDto, formatPaiseToInr } from '@localbite/shared-types';

export default function FinanceOverviewPage() {
  const router = useRouter();
  const { authState, idToken } = useAdminAuth();

  const [metrics, setMetrics] = useState<AdminDashboardMetricsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchMetrics = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/ops/dashboard-metrics`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMetrics(data);
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.message || 'Failed to fetch financial metrics');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error fetching financial metrics');
    } finally {
      setLoading(false);
    }
  }, [idToken]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'AUTHENTICATED') {
      fetchMetrics();
    }
  }, [authState, router, fetchMetrics]);

  return (
    <div style={styles.container}>
      <AdminNav />

      <main style={styles.main}>
        <div style={styles.headerRow}>
          <div>
            <h2 style={styles.pageTitle}>Platform Financial Operations & Double-Entry Control</h2>
            <p style={styles.pageSub}>
              Aggregated system of record from PostgreSQL immutable ledger journals, Razorpay
              settlements, and partner payable balances.
            </p>
          </div>
          <button onClick={fetchMetrics} style={styles.refreshBtn}>
            ↻ Refresh Ledger Aggregates
          </button>
        </div>

        {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}

        {/* Financial KPI Grid */}
        <section style={styles.kpiGrid}>
          <div style={styles.kpiCard}>
            <span style={styles.kpiLabel}>Gross Order Value</span>
            <div style={styles.kpiValue}>
              {metrics ? formatPaiseToInr(metrics.grossOrderValuePaise) : '...'}
            </div>
            <span style={styles.kpiSub}>Gross order receipts via Razorpay gateway</span>
          </div>

          <div style={styles.kpiCard}>
            <span style={styles.kpiLabel}>Platform Commission Earned</span>
            <div style={{ ...styles.kpiValue, color: '#10B981' }}>
              {metrics ? formatPaiseToInr(metrics.platformCommissionEarnedPaise) : '...'}
            </div>
            <span style={styles.kpiSub}>10–15% introductory food revenue basis</span>
          </div>

          <div style={styles.kpiCard}>
            <span style={styles.kpiLabel}>Platform Fees Earned</span>
            <div style={{ ...styles.kpiValue, color: '#38BDF8' }}>
              {metrics ? formatPaiseToInr(metrics.platformFeesEarnedPaise) : '...'}
            </div>
            <span style={styles.kpiSub}>Fixed platform convenience charges</span>
          </div>

          <div style={styles.kpiCard}>
            <span style={styles.kpiLabel}>Vendor Payables Outstanding</span>
            <div style={{ ...styles.kpiValue, color: '#F59E0B' }}>
              {metrics ? formatPaiseToInr(metrics.vendorPayableOutstandingPaise) : '...'}
            </div>
            <span style={styles.kpiSub}>Accrued food & packaging net of commission & taxes</span>
          </div>

          <div style={styles.kpiCard}>
            <span style={styles.kpiLabel}>Rider Payables Outstanding</span>
            <div style={{ ...styles.kpiValue, color: '#F59E0B' }}>
              {metrics ? formatPaiseToInr(metrics.riderPayableOutstandingPaise) : '...'}
            </div>
            <span style={styles.kpiSub}>Finalized delivery earnings awaiting payout batch</span>
          </div>

          <div style={styles.kpiCard}>
            <span style={styles.kpiLabel}>Completed Refunds</span>
            <div style={styles.kpiValue}>
              {metrics ? formatPaiseToInr(metrics.refundsCompletedPaise) : '...'}
            </div>
            <span style={styles.kpiSub}>Disbursed refunds verified through provider</span>
          </div>

          <div style={styles.kpiCard}>
            <span style={styles.kpiLabel}>Refunds Under Review / Pending</span>
            <div style={{ ...styles.kpiValue, color: '#EF4444' }}>
              {metrics?.refundsPendingCount ?? '...'}
            </div>
            <span style={styles.kpiSub}>Awaiting supervisor approval / gateway completion</span>
          </div>

          <div style={styles.kpiCard}>
            <span style={styles.kpiLabel}>Payout Batches Pending Dual Approval</span>
            <div style={{ ...styles.kpiValue, color: '#A855F7' }}>
              {metrics?.payoutsPendingApprovalCount ?? '...'}
            </div>
            <span style={styles.kpiSub}>Maker-checker dual control requirement</span>
          </div>

          <div style={styles.kpiCard}>
            <span style={styles.kpiLabel}>Reconciliation Discrepancies</span>
            <div
              style={{
                ...styles.kpiValue,
                color: metrics?.reconciliationExceptionsCount ? '#EF4444' : '#10B981',
              }}
            >
              {metrics?.reconciliationExceptionsCount ?? '...'}
            </div>
            <span style={styles.kpiSub}>Unresolved gateway or payment anomalies</span>
          </div>
        </section>

        {/* Quick Operations Hub */}
        <section style={styles.hubSection}>
          <h3 style={styles.sectionTitle}>Financial Modules & Accounting Workflows</h3>
          <div style={styles.moduleGrid}>
            <Link href="/finance/ledger" style={styles.moduleCard}>
              <div style={styles.moduleIcon}>📖</div>
              <div style={styles.moduleTitle}>Double-Entry General Ledger</div>
              <div style={styles.moduleDesc}>
                Inspect balanced journal postings (sum of debits equals sum of credits), account
                classification trails, and immutable ledger triggers.
              </div>
            </Link>

            <Link href="/finance/vendor-settlements" style={styles.moduleCard}>
              <div style={styles.moduleIcon}>🧾</div>
              <div style={styles.moduleTitle}>Vendor Settlements & Commission</div>
              <div style={styles.moduleDesc}>
                Review merchant food subtotal breakdowns, introductory 10–15% agreements, GST on
                commission, 1% TCS and formula-safe CSV statements.
              </div>
            </Link>

            <Link href="/finance/rider-payouts" style={styles.moduleCard}>
              <div style={styles.moduleIcon}>🛵</div>
              <div style={styles.moduleTitle}>Rider & Partner Payout Batches</div>
              <div style={styles.moduleDesc}>
                Prepare frozen payable batches and enforce dual-control maker-checker approval gates
                before test mode gateway execution.
              </div>
            </Link>

            <Link href="/finance/reconciliation" style={styles.moduleCard}>
              <div style={styles.moduleIcon}>⚖️</div>
              <div style={styles.moduleTitle}>Daily Financial Reconciliation</div>
              <div style={styles.moduleDesc}>
                Execute daily automated reconciliation runs comparing captured customer payments,
                confirmed orders, refunds, and bank settlements.
              </div>
            </Link>
          </div>
        </section>

        {/* Financial Rules Callout */}
        <div style={styles.calloutCard}>
          <h4 style={{ margin: '0 0 8px 0', color: '#38BDF8', fontSize: '14px' }}>
            🔒 LocalBite Financial Governance Standards
          </h4>
          <ul
            style={{
              margin: 0,
              paddingLeft: '20px',
              color: '#94A3B8',
              fontSize: '13px',
              lineHeight: '1.6',
            }}
          >
            <li>
              <strong>Integer Paise Precision:</strong> Every monetary value across orders, taxes,
              vendor commissions, rider earnings, and payouts is stored and computed strictly as
              integer paise (1 INR = 100 paise).
            </li>
            <li>
              <strong>Double-Entry Balancing:</strong> Every ledger journal transaction must balance
              debit and credit totals before PostgreSQL posting. Mutation or deletion of posted
              entries is blocked by database triggers.
            </li>
            <li>
              <strong>Dual Control Segregation:</strong> Payout batches must have distinct makers
              and checkers (creator != approver). Live real-money payouts are disabled until
              production launch readiness.
            </li>
          </ul>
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
    marginBottom: '24px',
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
    marginBottom: '20px',
    fontSize: '13px',
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: '16px',
    marginBottom: '32px',
  },
  kpiCard: {
    backgroundColor: '#0F172A',
    border: '1px solid #1E293B',
    borderRadius: '8px',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  kpiLabel: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  kpiValue: {
    fontSize: '24px',
    fontWeight: 800,
    color: '#F8FAFC',
  },
  kpiSub: {
    fontSize: '11px',
    color: '#64748B',
  },
  hubSection: {
    marginBottom: '32px',
  },
  sectionTitle: {
    fontSize: '16px',
    fontWeight: 700,
    color: '#E2E8F0',
    marginBottom: '16px',
  },
  moduleGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
    gap: '20px',
  },
  moduleCard: {
    backgroundColor: '#0F172A',
    border: '1px solid #1E293B',
    borderRadius: '8px',
    padding: '24px',
    textDecoration: 'none',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    transition: 'all 0.15s ease',
  },
  moduleIcon: {
    fontSize: '28px',
    marginBottom: '4px',
  },
  moduleTitle: {
    fontSize: '15px',
    fontWeight: 700,
    color: '#F8FAFC',
  },
  moduleDesc: {
    fontSize: '13px',
    color: '#94A3B8',
    lineHeight: '1.5',
  },
  calloutCard: {
    backgroundColor: 'rgba(56, 189, 248, 0.05)',
    border: '1px solid rgba(56, 189, 248, 0.2)',
    borderRadius: '8px',
    padding: '20px',
  },
};
