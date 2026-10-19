'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useVendorAuth } from '../../../auth/VendorAuthContext';

export default function OnboardingStatusPage() {
  const router = useRouter();
  const { token, refreshAuth } = useVendorAuth();

  const [vendor, setVendor] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (token) {
      loadStatus();
    }
  }, [token]);

  const loadStatus = async () => {
    setIsLoading(true);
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
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <p style={{ color: '#59635E' }}>Loading verification status...</p>
        </div>
      </div>
    );
  }

  if (!vendor) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <h2 style={styles.title}>No Active Application</h2>
          <p style={styles.desc}>
            You do not currently have a vendor onboarding application in progress.
          </p>
          <Link href="/onboarding" style={styles.primaryBtn}>
            Start Vendor Application
          </Link>
        </div>
      </div>
    );
  }

  const status = vendor.onboardingStatus;

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.iconCircle(status)}>
          {status === 'APPROVED'
            ? '✓'
            : status === 'REJECTED'
              ? '✕'
              : status === 'SUSPENDED'
                ? '⏸'
                : '⏳'}
        </div>

        <h1 style={styles.title}>Application Status: {status}</h1>

        <div style={{ fontSize: '15px', color: '#59635E', marginBottom: '24px' }}>
          Business: <strong>{vendor.displayName}</strong> ({vendor.legalName})
        </div>

        {/* Dynamic status guidance */}
        {status === 'SUBMITTED' && (
          <div style={styles.infoAlert}>
            <p>
              Your onboarding application has been submitted to the LocalBite Operations Review
              queue.
            </p>
            <p style={{ fontSize: '13px', color: '#59635E', marginTop: '6px' }}>
              Our compliance team reviews FSSAI credentials, outlet pickup location accuracy, and
              municipal trade authorizations within 24–48 business hours.
            </p>
          </div>
        )}

        {status === 'UNDER_REVIEW' && (
          <div style={styles.infoAlert}>
            <p>An operations officer is actively reviewing your food business application.</p>
            <p style={{ fontSize: '13px', color: '#59635E', marginTop: '6px' }}>
              We will notify you if any additional food safety documentation or location
              clarifications are required.
            </p>
          </div>
        )}

        {status === 'INFO_REQUIRED' && (
          <div style={styles.warningAlert}>
            <p style={{ fontWeight: 700 }}>
              Additional Information Requested by Reviewing Officer:
            </p>
            <div
              style={{
                fontStyle: 'italic',
                margin: '8px 0',
                padding: '8px 12px',
                backgroundColor: '#FFFDF5',
                borderRadius: '6px',
              }}
            >
              &ldquo;
              {vendor.reviewNotes ||
                'Please update your food license details or provide higher-resolution documentation.'}
              &rdquo;
            </div>
            <Link href="/onboarding/business" style={styles.editBtn}>
              Update Application Details →
            </Link>
          </div>
        )}

        {status === 'APPROVED' && (
          <div style={styles.successAlert}>
            <p style={{ fontWeight: 700, fontSize: '16px', color: '#027A48' }}>
              Congratulations! Your vendor partnership is approved.
            </p>
            <p style={{ fontSize: '13px', marginTop: '6px' }}>
              Your outlets are verified and your menu management console is ready. You can now build
              your dishes, configure opening hours, and manage stall staff.
            </p>
            <div style={{ marginTop: '20px' }}>
              <button
                onClick={async () => {
                  await refreshAuth();
                  router.push('/dashboard');
                }}
                style={styles.primaryBtn}
              >
                Go to Vendor Dashboard →
              </button>
            </div>
          </div>
        )}

        {status === 'REJECTED' && (
          <div style={styles.dangerAlert}>
            <p style={{ fontWeight: 700 }}>Application Not Approved</p>
            <p style={{ fontSize: '13px', marginTop: '6px' }}>
              Reason recorded by reviewing officer:
            </p>
            <div
              style={{
                fontStyle: 'italic',
                margin: '8px 0',
                padding: '8px 12px',
                backgroundColor: '#FFF5F5',
                borderRadius: '6px',
              }}
            >
              &ldquo;
              {vendor.rejectionReason ||
                'Food safety documentation did not meet regulatory standards.'}
              &rdquo;
            </div>
            <p style={{ fontSize: '12px', color: '#6F7873' }}>
              If you have updated valid credentials, you may revise your application or contact
              merchant partner support.
            </p>
          </div>
        )}

        {status === 'SUSPENDED' && (
          <div style={styles.dangerAlert}>
            <p style={{ fontWeight: 700 }}>Vendor Account Administratively Suspended</p>
            <p style={{ fontSize: '13px', marginTop: '6px' }}>
              Your stall and catalog are currently hidden from public discovery.
            </p>
            {vendor.rejectionReason && (
              <div style={{ fontStyle: 'italic', margin: '8px 0' }}>
                Note: {vendor.rejectionReason}
              </div>
            )}
          </div>
        )}

        {status === 'DRAFT' && (
          <div style={styles.infoAlert}>
            <p>Your application is currently in draft state and has not been submitted yet.</p>
            <div style={{ marginTop: '16px' }}>
              <Link href="/onboarding/business" style={styles.primaryBtn}>
                Resume Application →
              </Link>
            </div>
          </div>
        )}

        <div style={{ marginTop: '32px', textAlign: 'center' }}>
          <button onClick={loadStatus} style={styles.refreshBtn}>
            🔄 Refresh Application Status
          </button>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, any> = {
  container: {
    maxWidth: '720px',
    margin: '40px auto',
    padding: '0 20px',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '40px',
    border: '1px solid #E8E5DF',
    textAlign: 'center',
    boxShadow: '0 4px 12px rgba(0,0,0,0.02)',
  },
  iconCircle: (status: string) => ({
    width: '64px',
    height: '64px',
    borderRadius: '50%',
    backgroundColor:
      status === 'APPROVED'
        ? '#ECFDF3'
        : status === 'REJECTED' || status === 'SUSPENDED'
          ? '#FEF3F2'
          : '#FFF4EE',
    color:
      status === 'APPROVED'
        ? '#027A48'
        : status === 'REJECTED' || status === 'SUSPENDED'
          ? '#B42318'
          : '#E94B2B',
    fontSize: '28px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 20px',
    border: `2px solid ${status === 'APPROVED' ? '#A6F4C5' : status === 'REJECTED' ? '#FECDCA' : '#FEDF89'}`,
  }),
  title: {
    fontSize: '24px',
    fontWeight: 800,
    color: '#1B2420',
    margin: '0 0 8px 0',
  },
  desc: {
    fontSize: '14px',
    color: '#59635E',
    marginBottom: '20px',
  },
  infoAlert: {
    backgroundColor: '#FAF8F5',
    border: '1px solid #EDE8E2',
    borderRadius: '10px',
    padding: '20px',
    textAlign: 'left',
    color: '#1B2420',
    fontSize: '14px',
  },
  warningAlert: {
    backgroundColor: '#FFFAEB',
    border: '1px solid #FEDF89',
    borderRadius: '10px',
    padding: '20px',
    textAlign: 'left',
    color: '#B54708',
    fontSize: '14px',
  },
  successAlert: {
    backgroundColor: '#ECFDF3',
    border: '1px solid #A6F4C5',
    borderRadius: '10px',
    padding: '24px',
    textAlign: 'center',
    color: '#027A48',
  },
  dangerAlert: {
    backgroundColor: '#FEF3F2',
    border: '1px solid #FECDCA',
    borderRadius: '10px',
    padding: '20px',
    textAlign: 'left',
    color: '#B42318',
    fontSize: '14px',
  },
  editBtn: {
    display: 'inline-block',
    marginTop: '12px',
    backgroundColor: '#B54708',
    color: '#FFFFFF',
    padding: '10px 18px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: 700,
    textDecoration: 'none',
  },
  primaryBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    padding: '12px 28px',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '14px',
    textDecoration: 'none',
    border: 'none',
    cursor: 'pointer',
    display: 'inline-block',
  },
  refreshBtn: {
    backgroundColor: 'transparent',
    border: '1px solid #D2CDC6',
    borderRadius: '6px',
    padding: '8px 16px',
    fontSize: '13px',
    fontWeight: 600,
    color: '#59635E',
    cursor: 'pointer',
  },
};
