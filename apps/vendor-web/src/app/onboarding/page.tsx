'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useVendorAuth } from '../../auth/VendorAuthContext';

export default function OnboardingLandingPage() {
  const router = useRouter();
  const { authState, token } = useVendorAuth();
  const [draft, setDraft] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
      return;
    }

    if (token) {
      fetchDraft();
    }
  }, [authState, token]);

  const fetchDraft = async () => {
    setIsLoading(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setDraft(data);
      }
    } catch {
      // No existing draft
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <p style={{ color: '#59635E' }}>Loading vendor onboarding status...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Welcome to LocalBite Merchant Partner Onboarding</h1>
        <p style={styles.subtitle}>
          Join India&apos;s hyper-local food delivery platform built for street-food stalls, food
          trucks, and independent kitchens.
        </p>
      </div>

      <div style={styles.card}>
        {draft ? (
          <div>
            <div style={styles.statusBanner(draft.onboardingStatus)}>
              <span style={{ fontWeight: 700 }}>Current Status: {draft.onboardingStatus}</span>
              <span>•</span>
              <span>{draft.displayName}</span>
            </div>

            <p style={{ color: '#414844', fontSize: '15px', lineHeight: 1.6 }}>
              You have an active vendor onboarding application in progress. You can review your
              details, add outlets, or check your verification status.
            </p>

            <div style={styles.actionRow}>
              {draft.onboardingStatus === 'DRAFT' || draft.onboardingStatus === 'INFO_REQUIRED' ? (
                <Link href="/onboarding/business" style={styles.primaryBtn}>
                  Continue Application →
                </Link>
              ) : (
                <Link href="/onboarding/status" style={styles.primaryBtn}>
                  View Application Status →
                </Link>
              )}

              {draft.onboardingStatus === 'APPROVED' && (
                <Link href="/dashboard" style={styles.secondaryBtn}>
                  Open Vendor Dashboard
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div>
            <div style={styles.stepGrid}>
              <div style={styles.stepBox}>
                <div style={styles.stepNumber}>1</div>
                <div style={styles.stepTitle}>Business Identity</div>
                <div style={styles.stepDesc}>Tell us about your food stall, truck, or kitchen.</div>
              </div>

              <div style={styles.stepBox}>
                <div style={styles.stepNumber}>2</div>
                <div style={styles.stepTitle}>Outlet & Location</div>
                <div style={styles.stepDesc}>Pin your exact serving location on the map.</div>
              </div>

              <div style={styles.stepBox}>
                <div style={styles.stepNumber}>3</div>
                <div style={styles.stepTitle}>Food Safety & Verification</div>
                <div style={styles.stepDesc}>Submit your FSSAI registration or vendor license.</div>
              </div>

              <div style={styles.stepBox}>
                <div style={styles.stepNumber}>4</div>
                <div style={styles.stepTitle}>Commercial Agreement</div>
                <div style={styles.stepDesc}>Accept transparent 10-15% commission terms.</div>
              </div>
            </div>

            <div style={{ textAlign: 'center', marginTop: '36px' }}>
              <Link href="/onboarding/business" style={styles.startBtn}>
                Start New Vendor Application →
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, any> = {
  container: {
    maxWidth: '860px',
    margin: '40px auto',
    padding: '0 20px',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  header: {
    textAlign: 'center',
    marginBottom: '32px',
  },
  title: {
    fontSize: '28px',
    fontWeight: 800,
    color: '#1B2420',
    margin: '0 0 12px 0',
  },
  subtitle: {
    fontSize: '16px',
    color: '#59635E',
    maxWidth: '640px',
    margin: '0 auto',
    lineHeight: 1.5,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '36px',
    border: '1px solid #E8E5DF',
    boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
  },
  statusBanner: (status: string) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 16px',
    borderRadius: '8px',
    backgroundColor:
      status === 'APPROVED' ? '#ECFDF3' : status === 'REJECTED' ? '#FEF3F2' : '#FFF4EE',
    color: status === 'APPROVED' ? '#027A48' : status === 'REJECTED' ? '#B42318' : '#B92D14',
    marginBottom: '20px',
    fontSize: '14px',
  }),
  actionRow: {
    display: 'flex',
    gap: '16px',
    marginTop: '28px',
  },
  stepGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '16px',
    marginTop: '12px',
  },
  stepBox: {
    backgroundColor: '#FAF8F5',
    padding: '20px',
    borderRadius: '12px',
    border: '1px solid #EDE8E2',
    textAlign: 'center',
  },
  stepNumber: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 12px',
  },
  stepTitle: {
    fontSize: '14px',
    fontWeight: 700,
    color: '#1B2420',
    marginBottom: '6px',
  },
  stepDesc: {
    fontSize: '12px',
    color: '#6F7873',
    lineHeight: 1.4,
  },
  primaryBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    padding: '12px 24px',
    borderRadius: '8px',
    fontWeight: 700,
    textDecoration: 'none',
    fontSize: '15px',
    display: 'inline-block',
  },
  secondaryBtn: {
    backgroundColor: '#FFFFFF',
    color: '#1B2420',
    border: '1px solid #D2CDC6',
    padding: '12px 24px',
    borderRadius: '8px',
    fontWeight: 600,
    textDecoration: 'none',
    fontSize: '15px',
    display: 'inline-block',
  },
  startBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    padding: '14px 32px',
    borderRadius: '8px',
    fontWeight: 700,
    textDecoration: 'none',
    fontSize: '16px',
    display: 'inline-block',
  },
};
