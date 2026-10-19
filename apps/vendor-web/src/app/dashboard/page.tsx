'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useVendorAuth } from '../../auth/VendorAuthContext';
import VendorNav from '../../components/VendorNav';
import { formatPaiseToInr, VendorOrderSummaryDto } from '@localbite/shared-types';
import { fetchOutletOrderSummary } from '../../lib/vendor-orders-api';

export default function DashboardOverviewPage() {
  const router = useRouter();
  const { authState, token, activeVendor } = useVendorAuth();

  const [vendorData, setVendorData] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [orderSummary, setOrderSummary] = useState<VendorOrderSummaryDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'NO_MEMBERSHIP') {
      router.push('/onboarding');
    } else if (authState === 'SUSPENDED') {
      router.push('/suspended');
    }
  }, [authState, router]);

  useEffect(() => {
    if (token) {
      loadDashboard();
    }
  }, [token, activeVendor]);

  const loadDashboard = async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const vendorRes = await fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (vendorRes.ok) {
        const v = await vendorRes.json();
        setVendorData(v);

        // If unapproved, nudge to status
        if (v.onboardingStatus !== 'APPROVED') {
          router.push('/onboarding/status');
          return;
        }

        // Load categories and menu count for primary outlet
        if (v.outlets && v.outlets.length > 0) {
          const primaryOutlet = v.outlets[0];
          const [catRes, summaryData] = await Promise.all([
            fetch(`${apiBase}/v1/vendor/catalog/categories?outlet_id=${primaryOutlet.id}`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
            fetchOutletOrderSummary(token, primaryOutlet.id).catch(() => null),
          ]);
          if (catRes.ok) {
            const cats = await catRes.json();
            setCategories(cats);
          }
          if (summaryData) {
            setOrderSummary(summaryData);
          }
        }
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading || !vendorData) {
    return (
      <VendorNav>
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#59635E' }}>
          Loading real-time stall operations...
        </div>
      </VendorNav>
    );
  }

  const primaryOutlet = vendorData.outlets?.[0] || null;
  const allItems = categories.flatMap((c) => c.items || []);
  const availableItems = allItems.filter((i) => i.available && !i.isArchived);
  const soldOutItems = allItems.filter((i) => !i.available && !i.isArchived);

  return (
    <VendorNav
      activeOutletStatus={
        primaryOutlet
          ? {
              name: primaryOutlet.name,
              isPaused: primaryOutlet.isPaused,
              isActive: primaryOutlet.isActive,
            }
          : null
      }
    >
      <div style={styles.headerRow}>
        <div>
          <h1 style={styles.pageTitle}>{vendorData.displayName}</h1>
          <div style={styles.subtitle}>
            {vendorData.operatingCity} •{' '}
            {vendorData.primaryCuisine || vendorData.entityType?.toUpperCase()} •{' '}
            {vendorData.legalName}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <Link href="/dashboard/orders" style={styles.primaryBtn}>
            🛎️ Open Kitchen Display (KDS)
          </Link>
          <Link href="/dashboard/menu/items/new" style={styles.secondaryBtn}>
            + Add Menu Item
          </Link>
        </div>
      </div>

      {/* Real Kitchen Order Fulfilment Metrics (Phase 07) */}
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#1B2420', margin: '0 0 12px 0' }}>
          Live Kitchen Fulfilment (Today)
        </h2>
        <div style={styles.statsGrid}>
          <Link href="/dashboard/orders?tab=NEW" style={{ textDecoration: 'none' }}>
            <div
              style={{
                ...styles.statCard,
                borderColor: (orderSummary?.newOrdersCount || 0) > 0 ? '#E94B2B' : '#E2E8E5',
                backgroundColor: (orderSummary?.newOrdersCount || 0) > 0 ? '#FEF3F2' : '#FFFFFF',
              }}
            >
              <div style={styles.statLabel}>New Orders Awaiting Decision</div>
              <div
                style={{
                  ...styles.statValue,
                  color: (orderSummary?.newOrdersCount || 0) > 0 ? '#E94B2B' : '#1B2420',
                }}
              >
                {orderSummary?.newOrdersCount || 0}
              </div>
              <div style={styles.statSub}>
                {(orderSummary?.newOrdersCount || 0) > 0 ? '⚠️ Action Required' : 'All clear'}
              </div>
            </div>
          </Link>

          <Link href="/dashboard/orders?tab=ACCEPTED" style={{ textDecoration: 'none' }}>
            <div style={styles.statCard}>
              <div style={styles.statLabel}>Accepted (Queue)</div>
              <div style={styles.statValue}>{orderSummary?.acceptedCount || 0}</div>
              <div style={styles.statSub}>Waiting to start cooking</div>
            </div>
          </Link>

          <Link href="/dashboard/orders?tab=PREPARING" style={{ textDecoration: 'none' }}>
            <div style={styles.statCard}>
              <div style={styles.statLabel}>Actively Cooking</div>
              <div style={{ ...styles.statValue, color: '#B54708' }}>
                {orderSummary?.preparingCount || 0}
              </div>
              <div style={styles.statSub}>On tawa / in kitchen</div>
            </div>
          </Link>

          <Link href="/dashboard/orders?tab=READY" style={{ textDecoration: 'none' }}>
            <div style={styles.statCard}>
              <div style={styles.statLabel}>Packed (Ready for Pickup)</div>
              <div style={{ ...styles.statValue, color: '#027A48' }}>
                {orderSummary?.readyCount || 0}
              </div>
              <div style={styles.statSub}>Awaiting delivery partner</div>
            </div>
          </Link>
        </div>
      </div>

      {/* Real Statistics Cards */}
      <div style={styles.statsGrid}>
        <div style={styles.statCard}>
          <div style={styles.statLabel}>Active Outlets</div>
          <div style={styles.statValue}>{vendorData.outlets?.length || 0}</div>
          <div style={styles.statSub}>
            {primaryOutlet?.isPaused ? '🔴 Taking orders paused' : '🟢 Accepting orders'}
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statLabel}>Menu Categories</div>
          <div style={styles.statValue}>{categories.length}</div>
          <div style={styles.statSub}>Configured sections</div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statLabel}>Active Menu Items</div>
          <div style={styles.statValue}>{allItems.length}</div>
          <div style={styles.statSub}>
            <span style={{ color: '#13795B', fontWeight: 600 }}>
              {availableItems.length} available
            </span>
            {soldOutItems.length > 0 && (
              <span style={{ color: '#B42318', fontWeight: 600, marginLeft: '6px' }}>
                • {soldOutItems.length} sold-out
              </span>
            )}
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statLabel}>Commission Plan</div>
          <div style={styles.statValue}>
            {vendorData.commissionPlan?.commissionBps
              ? `${vendorData.commissionPlan.commissionBps / 100}%`
              : '12%'}
          </div>
          <div style={styles.statSub}>Authorized standard tier</div>
        </div>
      </div>

      {/* Operational Notices */}
      <div style={{ marginTop: '28px' }}>
        <h2 style={styles.sectionTitle}>Operational Notices</h2>

        {primaryOutlet?.isPaused ? (
          <div style={styles.warningAlert}>
            <span style={{ fontSize: '20px' }}>⏸️</span>
            <div>
              <strong>Orders are currently paused for {primaryOutlet.name}</strong>
              <div style={{ fontSize: '13px', marginTop: '4px' }}>
                Your outlet is marked as paused. Customers browsing the app will see your menu but
                cannot place orders until you unpause.
              </div>
              <Link href="/dashboard/availability" style={styles.inlineLink}>
                Resume Taking Orders →
              </Link>
            </div>
          </div>
        ) : (
          <div style={styles.successAlert}>
            <span style={{ fontSize: '20px' }}>🟢</span>
            <div>
              <strong>{primaryOutlet?.name || 'Stall'} is Live & Open</strong>
              <div style={{ fontSize: '13px', marginTop: '4px' }}>
                Your outlet is open and discoverable to customers within{' '}
                {primaryOutlet?.serviceRadiusKmCap || 5} km.
              </div>
            </div>
          </div>
        )}

        {soldOutItems.length > 0 && (
          <div style={{ ...styles.warningAlert, marginTop: '12px' }}>
            <span style={{ fontSize: '20px' }}>⚠️</span>
            <div>
              <strong>{soldOutItems.length} dish(es) currently marked sold out:</strong>
              <div style={{ fontSize: '13px', marginTop: '4px' }}>
                {soldOutItems.map((i) => i.name).join(', ')}
              </div>
              <Link href="/dashboard/availability" style={styles.inlineLink}>
                Restock Dishes →
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Quick Menu Summary */}
      <div style={{ marginTop: '36px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
          }}
        >
          <h2 style={styles.sectionTitle}>Featured Dishes</h2>
          <Link
            href="/dashboard/menu"
            style={{ color: '#E94B2B', fontSize: '14px', fontWeight: 600, textDecoration: 'none' }}
          >
            View Full Menu ({allItems.length}) →
          </Link>
        </div>

        {allItems.length === 0 ? (
          <div style={styles.emptyCard}>
            <p style={{ color: '#59635E', margin: '0 0 16px 0' }}>
              You haven&apos;t added any menu dishes yet.
            </p>
            <Link href="/dashboard/menu/items/new" style={styles.primaryBtn}>
              + Add Your First Dish
            </Link>
          </div>
        ) : (
          <div style={styles.dishGrid}>
            {allItems.slice(0, 6).map((item) => (
              <div key={item.id} style={styles.dishCard}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                  }}
                >
                  <div>
                    <span style={item.vegKind === 'veg' ? styles.vegBadge : styles.nonVegBadge}>
                      {item.vegKind === 'veg' ? '🟢 VEG' : '🔴 NON-VEG'}
                    </span>
                    <h3 style={styles.dishName}>{item.name}</h3>
                  </div>
                  <span style={styles.dishPrice}>{formatPaiseToInr(item.basePricePaise)}</span>
                </div>

                {item.description && <p style={styles.dishDesc}>{item.description}</p>}

                <div style={styles.dishFooter}>
                  <span style={item.available ? styles.availableTag : styles.soldOutTag}>
                    {item.available ? 'In Stock' : 'Sold Out'}
                  </span>
                  <Link href={`/dashboard/menu/items/${item.id}/edit`} style={styles.editLink}>
                    Edit →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </VendorNav>
  );
}

const styles: Record<string, any> = {
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '28px',
  },
  pageTitle: {
    fontSize: '28px',
    fontWeight: 800,
    color: '#1B2420',
    margin: '0 0 6px 0',
  },
  subtitle: {
    fontSize: '14px',
    color: '#59635E',
  },
  primaryBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '14px',
    textDecoration: 'none',
    display: 'inline-block',
  },
  secondaryBtn: {
    backgroundColor: '#FFFFFF',
    color: '#1B2420',
    border: '1px solid #D2CDC6',
    padding: '10px 18px',
    borderRadius: '8px',
    fontWeight: 600,
    fontSize: '14px',
    textDecoration: 'none',
    display: 'inline-block',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '16px',
  },
  statCard: {
    backgroundColor: '#FFFFFF',
    padding: '20px',
    borderRadius: '12px',
    border: '1px solid #E8E5DF',
  },
  statLabel: {
    fontSize: '12px',
    fontWeight: 700,
    color: '#6F7873',
    textTransform: 'uppercase',
  },
  statValue: {
    fontSize: '28px',
    fontWeight: 800,
    color: '#1B2420',
    margin: '8px 0',
  },
  statSub: {
    fontSize: '12px',
    color: '#59635E',
  },
  sectionTitle: {
    fontSize: '18px',
    fontWeight: 700,
    color: '#1B2420',
    margin: 0,
  },
  warningAlert: {
    backgroundColor: '#FFFAEB',
    border: '1px solid #FEDF89',
    borderRadius: '10px',
    padding: '16px',
    display: 'flex',
    gap: '14px',
    alignItems: 'flex-start',
    color: '#B54708',
  },
  successAlert: {
    backgroundColor: '#ECFDF3',
    border: '1px solid #A6F4C5',
    borderRadius: '10px',
    padding: '16px',
    display: 'flex',
    gap: '14px',
    alignItems: 'flex-start',
    color: '#027A48',
  },
  inlineLink: {
    display: 'inline-block',
    marginTop: '6px',
    color: '#B54708',
    fontWeight: 700,
    fontSize: '13px',
    textDecoration: 'underline',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    padding: '40px',
    borderRadius: '12px',
    border: '1px dashed #D2CDC6',
    textAlign: 'center',
  },
  dishGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: '16px',
  },
  dishCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    border: '1px solid #E8E5DF',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  vegBadge: {
    fontSize: '10px',
    fontWeight: 700,
    color: '#13795B',
    display: 'inline-block',
    marginBottom: '4px',
  },
  nonVegBadge: {
    fontSize: '10px',
    fontWeight: 700,
    color: '#B42318',
    display: 'inline-block',
    marginBottom: '4px',
  },
  dishName: {
    fontSize: '15px',
    fontWeight: 700,
    color: '#1B2420',
    margin: 0,
  },
  dishPrice: {
    fontSize: '15px',
    fontWeight: 800,
    color: '#1B2420',
  },
  dishDesc: {
    fontSize: '12px',
    color: '#59635E',
    margin: '8px 0 16px 0',
    lineHeight: 1.4,
  },
  dishFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '12px',
    borderTop: '1px solid #F3EFEA',
  },
  availableTag: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#027A48',
    backgroundColor: '#ECFDF3',
    padding: '2px 8px',
    borderRadius: '4px',
  },
  soldOutTag: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#B42318',
    backgroundColor: '#FEF3F2',
    padding: '2px 8px',
    borderRadius: '4px',
  },
  editLink: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#E94B2B',
    textDecoration: 'none',
  },
};
