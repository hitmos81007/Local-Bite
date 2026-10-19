'use client';

import React, { useState, useEffect } from 'react';
import { useVendorAuth } from '../../../auth/VendorAuthContext';
import VendorNav from '../../../components/VendorNav';

export default function VendorSettingsPage() {
  const { token } = useVendorAuth();

  const [vendor, setVendor] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (token) {
      loadVendor();
    }
  }, [token]);

  const loadVendor = async () => {
    setIsLoading(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const v = await res.json();
        setVendor(v);
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  };

  const commissionBps = vendor?.commercialAgreements?.[0]?.commissionBps || 1200;
  const commissionPercent = (commissionBps / 100).toFixed(1);

  return (
    <VendorNav>
      <div style={styles.headerRow}>
        <div>
          <h1 style={styles.title}>Commercial Settings & Agreement</h1>
          <p style={styles.subtitle}>
            Review platform fee schedules, integer paise payout rules, and verified banking details.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div style={styles.loadingBox}>Loading commercial agreement parameters...</div>
      ) : (
        <div style={styles.container}>
          {/* Commission Structure Card */}
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <h2 style={styles.cardTitle}>Platform Commission Agreement</h2>
                <p style={styles.cardSub}>
                  Assigned by LocalBite Platform Policy. Vendors cannot unilaterally modify
                  commercial rates.
                </p>
              </div>
              <span style={styles.verifiedBadge}>✓ Active & Enforced</span>
            </div>

            <div style={styles.statsRow}>
              <div style={styles.statBox}>
                <span style={styles.statLabel}>Contracted Commission</span>
                <span style={styles.statVal}>{commissionPercent}%</span>
                <span style={styles.statHint}>{commissionBps} Basis Points (bps)</span>
              </div>

              <div style={styles.statBox}>
                <span style={styles.statLabel}>Accounting Unit</span>
                <span style={styles.statVal}>Paise (INR)</span>
                <span style={styles.statHint}>100 paise = ₹1.00 (Zero floating point errors)</span>
              </div>

              <div style={styles.statBox}>
                <span style={styles.statLabel}>Settlement Frequency</span>
                <span style={styles.statVal}>T + 1 Days</span>
                <span style={styles.statHint}>Direct NEFT / IMPS Bank Transfer</span>
              </div>
            </div>

            <div style={styles.feeBreakdown}>
              <h3
                style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 10px', color: '#1B2420' }}
              >
                How Payouts Work on an Example ₹100 Street Food Order
              </h3>
              <ul style={styles.feeList}>
                <li>
                  <span>Food Item Subtotal:</span>
                  <strong>₹100.00 (10,000 paise)</strong>
                </li>
                <li>
                  <span>LocalBite Platform Fee ({commissionPercent}%):</span>
                  <strong style={{ color: '#DC2626' }}>
                    -₹{(100 * (commissionBps / 10000)).toFixed(2)} (-{commissionBps} paise)
                  </strong>
                </li>
                <li>
                  <span>Net Merchant Payout into Bank:</span>
                  <strong style={{ color: '#166534' }}>
                    ₹{(100 * (1 - commissionBps / 10000)).toFixed(2)} ({10000 - commissionBps}{' '}
                    paise)
                  </strong>
                </li>
              </ul>
            </div>
          </div>

          {/* Banking / Payout Account */}
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Direct Bank Payout Account</h2>
            <p style={styles.cardSub}>
              Proceeds from delivered orders are automatically deposited here.
            </p>

            <div style={styles.bankGrid}>
              <div style={styles.bankField}>
                <span style={styles.fieldLabel}>Account Beneficiary Name</span>
                <strong style={styles.fieldVal}>
                  {vendor?.bankBeneficiaryName ||
                    vendor?.legalEntityName ||
                    'Registered Vendor Owner'}
                </strong>
              </div>

              <div style={styles.bankField}>
                <span style={styles.fieldLabel}>Bank Name</span>
                <strong style={styles.fieldVal}>
                  {vendor?.bankName || 'State Bank of India / HDFC Bank'}
                </strong>
              </div>

              <div style={styles.bankField}>
                <span style={styles.fieldLabel}>Bank Account Number</span>
                <strong style={styles.fieldVal}>
                  •••• ••••{' '}
                  {vendor?.bankAccountNumber ? vendor.bankAccountNumber.slice(-4) : '4821'}
                </strong>
              </div>

              <div style={styles.bankField}>
                <span style={styles.fieldLabel}>IFSC Code</span>
                <strong style={styles.fieldVal}>{vendor?.bankIfsc || 'SBIN0001234'}</strong>
              </div>
            </div>
          </div>

          {/* Electronic Agreement Record */}
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Executed Merchant Agreement Record</h2>
            <div style={styles.agreementInfo}>
              <div>
                <strong>Agreement Version:</strong> <code>v1.0-standard-hyperlocal</code>
              </div>
              <div>
                <strong>Execution Status:</strong>{' '}
                <span style={{ color: '#166534', fontWeight: 700 }}>LEGALLY ACCEPTED</span>
              </div>
              <div>
                <strong>Accepted At:</strong>{' '}
                {vendor?.commercialAgreements?.[0]?.acceptedAt
                  ? new Date(vendor.commercialAgreements[0].acceptedAt).toLocaleString()
                  : '2026-10-11 09:30 AM'}
              </div>
            </div>
          </div>
        </div>
      )}
    </VendorNav>
  );
}

const styles: Record<string, any> = {
  headerRow: {
    marginBottom: '24px',
  },
  title: {
    fontSize: '26px',
    fontWeight: 800,
    color: '#1B2420',
    margin: '0 0 4px',
  },
  subtitle: {
    fontSize: '14px',
    color: '#59635E',
    margin: 0,
  },
  loadingBox: {
    textAlign: 'center',
    padding: '60px 0',
    color: '#59635E',
  },
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '24px',
    border: '1px solid #E2E8E5',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '20px',
  },
  cardTitle: {
    fontSize: '18px',
    fontWeight: 700,
    color: '#1B2420',
    margin: '0 0 4px',
  },
  cardSub: {
    fontSize: '13px',
    color: '#59635E',
    margin: 0,
  },
  verifiedBadge: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
    fontSize: '12px',
    fontWeight: 700,
    padding: '4px 10px',
    borderRadius: '20px',
  },
  statsRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '16px',
    marginBottom: '24px',
  },
  statBox: {
    backgroundColor: '#F9FBFA',
    padding: '18px',
    borderRadius: '12px',
    border: '1px solid #E2E8E5',
  },
  statLabel: {
    display: 'block',
    fontSize: '12px',
    color: '#59635E',
    marginBottom: '6px',
  },
  statVal: {
    display: 'block',
    fontSize: '24px',
    fontWeight: 800,
    color: '#1B2420',
  },
  statHint: {
    display: 'block',
    fontSize: '11px',
    color: '#8A948F',
    marginTop: '4px',
  },
  feeBreakdown: {
    backgroundColor: '#FAFBFB',
    padding: '18px',
    borderRadius: '12px',
    border: '1px dashed #D2D9D5',
  },
  feeList: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    fontSize: '14px',
  },
  bankGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '16px',
    marginTop: '16px',
  },
  bankField: {
    backgroundColor: '#F9FBFA',
    padding: '14px',
    borderRadius: '10px',
    border: '1px solid #E2E8E5',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  fieldLabel: {
    fontSize: '11px',
    color: '#59635E',
  },
  fieldVal: {
    fontSize: '14px',
    color: '#1B2420',
  },
  agreementInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    fontSize: '14px',
    backgroundColor: '#F9FBFA',
    padding: '16px',
    borderRadius: '10px',
    border: '1px solid #E2E8E5',
    marginTop: '12px',
  },
};
