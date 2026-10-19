'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useVendorAuth } from '../../../auth/VendorAuthContext';

export default function OnboardingReviewPage() {
  const router = useRouter();
  const { token, refreshAuth } = useVendorAuth();

  const [vendor, setVendor] = useState<any>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      loadVendor();
    }
  }, [token]);

  const loadVendor = async () => {
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setVendor(data);
      }
    } catch {
      // ignore
    }
  };

  const handleSubmitApplication = async () => {
    setError(null);

    if (!vendor) {
      setError('Vendor information not found');
      return;
    }

    if (!acceptedTerms) {
      setError('Please accept the Commercial Terms & Merchant Agreement to proceed');
      return;
    }

    if (!vendor.outlets || vendor.outlets.length === 0) {
      setError('At least one outlet must be configured before submitting');
      return;
    }

    setIsSubmitting(true);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

      // 1. Accept commercial terms
      if (vendor.commissionPlanId) {
        await fetch(`${apiBase}/v1/vendor-onboarding/${vendor.id}/terms`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ plan_id: vendor.commissionPlanId }),
        });
      }

      // 2. Submit onboarding application
      const submitRes = await fetch(`${apiBase}/v1/vendor-onboarding/${vendor.id}/submit`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!submitRes.ok) {
        const err = await submitRes.json();
        throw new Error(err.message || 'Failed to submit application');
      }

      await refreshAuth();
      router.push('/onboarding/status');
    } catch (err: unknown) {
      setError((err as Error).message);
      setIsSubmitting(false);
    }
  };

  if (!vendor) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <p style={{ color: '#59635E' }}>Loading application details...</p>
        </div>
      </div>
    );
  }

  const commissionPercent = vendor.commissionPlan?.commissionBps
    ? vendor.commissionPlan.commissionBps / 100
    : 12;

  return (
    <div style={styles.container}>
      <div style={styles.stepper}>
        <div style={styles.stepDone}>✓ 1. Business Info</div>
        <div style={styles.stepDone}>✓ 2. Outlets & Location</div>
        <div style={styles.stepDone}>✓ 3. Verification</div>
        <div style={styles.stepActive}>4. Terms & Review</div>
      </div>

      <div style={styles.card}>
        <h2 style={styles.title}>Step 5 & 6: Commercial Agreement & Application Review</h2>
        <p style={styles.subtitle}>
          Review your complete onboarding information and accept transparent merchant commission
          terms before submitting.
        </p>

        {error && <div style={styles.errorBox}>{error}</div>}

        {/* Commercial Terms Agreement Box */}
        <div style={styles.termsBox}>
          <div style={styles.termsHeader}>
            <div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: '#1B2420' }}>
                LocalBite Merchant Partner Commercial Agreement (v1.0-IN)
              </div>
              <div style={{ fontSize: '12px', color: '#6F7873', marginTop: '2px' }}>
                Effective Date: {new Date().toLocaleDateString('en-IN')} • Policy Reference: TRD-07
              </div>
            </div>
            <div style={styles.rateBadge}>{commissionPercent}% Base Commission</div>
          </div>

          <div style={styles.termsBody}>
            <p>
              <strong>1. Introductory Commission Rate:</strong> The introductory commission rate for
              eligible street-food vendors and food stalls is{' '}
              <strong>{commissionPercent}% (plus applicable GST)</strong> of food item gross orders.
              This rate is established by platform commercial policy and cannot be altered by
              merchant self-assignment.
            </p>
            <p>
              <strong>2. Packaging Fee Cap:</strong> To protect hyper-local consumer affordability,
              customer packaging fees must not exceed ₹20 per order.
            </p>
            <p>
              <strong>3. Food Safety Obligation:</strong> Merchant warrants compliance with FSSAI
              regulations and local municipal street vending guidelines.
            </p>
            <p>
              <strong>4. Order Settlements:</strong> Net vendor payouts are calculated in
              server-authoritative integer paise and settled into verified vendor bank accounts.
            </p>
          </div>

          <label style={styles.acceptRow}>
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              style={{ width: '18px', height: '18px', cursor: 'pointer' }}
            />
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#1B2420' }}>
              I confirm that I am an authorized representative of{' '}
              {vendor.displayName || 'this business'} and accept these commercial partner terms.
            </span>
          </label>
        </div>

        {/* Summary Sections */}
        <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '28px 0 12px 0' }}>
          Application Summary
        </h3>

        <div style={styles.summaryGrid}>
          <div style={styles.summaryItem}>
            <span style={styles.summaryLabel}>Display Name</span>
            <span style={styles.summaryValue}>{vendor.displayName}</span>
          </div>

          <div style={styles.summaryItem}>
            <span style={styles.summaryLabel}>Legal Entity</span>
            <span style={styles.summaryValue}>{vendor.legalName}</span>
          </div>

          <div style={styles.summaryItem}>
            <span style={styles.summaryLabel}>Business Type</span>
            <span style={styles.summaryValue}>{vendor.entityType?.toUpperCase()}</span>
          </div>

          <div style={styles.summaryItem}>
            <span style={styles.summaryLabel}>Operating City</span>
            <span style={styles.summaryValue}>{vendor.operatingCity}</span>
          </div>

          <div style={styles.summaryItem}>
            <span style={styles.summaryLabel}>Primary Cuisine</span>
            <span style={styles.summaryValue}>{vendor.primaryCuisine || 'Not specified'}</span>
          </div>

          <div style={styles.summaryItem}>
            <span style={styles.summaryLabel}>FSSAI License No.</span>
            <span style={styles.summaryValue}>
              {vendor.fssaiLicenseNumber || 'Pending submission'}
            </span>
          </div>
        </div>

        {/* Outlets Summary */}
        <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '20px 0 8px 0' }}>
          Configured Outlets ({vendor.outlets?.length || 0})
        </h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {vendor.outlets?.map((o: any) => (
            <div key={o.id} style={styles.outletRow}>
              <div>
                <strong>{o.name}</strong> ({o.outletType}) • {o.pickupAddress}
              </div>
              <span style={{ fontSize: '12px', color: '#59635E' }}>
                GPS: {o.latitude.toFixed(4)}, {o.longitude.toFixed(4)}
              </span>
            </div>
          ))}
        </div>

        <div style={styles.buttonRow}>
          <Link href="/onboarding/verification" style={styles.backBtn}>
            ← Back to Verification
          </Link>

          <button
            onClick={handleSubmitApplication}
            disabled={isSubmitting || !acceptedTerms}
            style={styles.submitBtn(acceptedTerms && !isSubmitting)}
          >
            {isSubmitting ? 'Submitting to Queue...' : 'Submit Application for Review ✓'}
          </button>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, any> = {
  container: {
    maxWidth: '860px',
    margin: '32px auto',
    padding: '0 20px',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  stepper: {
    display: 'flex',
    gap: '12px',
    marginBottom: '24px',
    overflowX: 'auto',
  },
  stepDone: {
    backgroundColor: '#ECFDF3',
    color: '#027A48',
    fontWeight: 700,
    fontSize: '13px',
    padding: '8px 16px',
    borderRadius: '999px',
    border: '1px solid #A6F4C5',
  },
  stepActive: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    fontWeight: 700,
    fontSize: '13px',
    padding: '8px 16px',
    borderRadius: '999px',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '36px',
    border: '1px solid #E8E5DF',
  },
  title: {
    fontSize: '22px',
    fontWeight: 800,
    color: '#1B2420',
    margin: '0 0 8px 0',
  },
  subtitle: {
    fontSize: '14px',
    color: '#59635E',
    marginBottom: '24px',
  },
  errorBox: {
    backgroundColor: '#FEF3F2',
    color: '#B42318',
    padding: '12px 16px',
    borderRadius: '8px',
    marginBottom: '20px',
    fontSize: '14px',
    border: '1px solid #FECDCA',
  },
  termsBox: {
    backgroundColor: '#FAF8F5',
    border: '1px solid #EDE8E2',
    borderRadius: '12px',
    padding: '24px',
    marginBottom: '24px',
  },
  termsHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid #E8E5DF',
    paddingBottom: '16px',
    marginBottom: '16px',
  },
  rateBadge: {
    backgroundColor: '#FFF4EE',
    color: '#E94B2B',
    border: '1px solid #FECDCA',
    borderRadius: '8px',
    padding: '6px 14px',
    fontWeight: 800,
    fontSize: '14px',
  },
  termsBody: {
    fontSize: '13px',
    color: '#414844',
    lineHeight: 1.6,
  },
  acceptRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginTop: '20px',
    paddingTop: '16px',
    borderTop: '1px solid #E8E5DF',
    cursor: 'pointer',
  },
  summaryGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '12px',
    backgroundColor: '#FAF8F5',
    padding: '16px',
    borderRadius: '10px',
    border: '1px solid #EDE8E2',
  },
  summaryItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  summaryLabel: {
    fontSize: '11px',
    color: '#6F7873',
    fontWeight: 600,
    textTransform: 'uppercase',
  },
  summaryValue: {
    fontSize: '14px',
    fontWeight: 700,
    color: '#1B2420',
  },
  outletRow: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '10px 14px',
    backgroundColor: '#FFFFFF',
    border: '1px solid #EDE8E2',
    borderRadius: '8px',
    fontSize: '13px',
  },
  buttonRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '32px',
    paddingTop: '20px',
    borderTop: '1px solid #F3EFEA',
  },
  backBtn: {
    color: '#59635E',
    textDecoration: 'none',
    fontSize: '14px',
    fontWeight: 600,
  },
  submitBtn: (active: boolean) => ({
    backgroundColor: active ? '#13795B' : '#9EA8A3',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '8px',
    padding: '14px 32px',
    fontSize: '15px',
    fontWeight: 700,
    cursor: active ? 'pointer' : 'not-allowed',
    transition: 'background-color 0.15s ease',
  }),
};
