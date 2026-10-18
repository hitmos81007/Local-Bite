'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useVendorAuth } from '../../../auth/VendorAuthContext';
import VendorNav from '../../../components/VendorNav';

export default function VendorOutletsPage() {
  const { token, activeVendor } = useVendorAuth();

  const [outlets, setOutlets] = useState<any[]>([]);
  const [vendorId, setVendorId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOutlets = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const vendorRes = await fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!vendorRes.ok) throw new Error('Failed to load merchant profile');
      const v = await vendorRes.json();
      setVendorId(v.id);
      setOutlets(v.outlets || []);
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadOutlets();
  }, [loadOutlets]);

  return (
    <VendorNav>
      <div style={styles.headerRow}>
        <div>
          <h1 style={styles.title}>Outlets & Stalls</h1>
          <p style={styles.subtitle}>
            Manage physical food stalls, food truck locations, delivery radii, and operating permits.
          </p>
        </div>

        <Link href="/onboarding/outlets" style={styles.primaryBtn}>
          + Register New Stall
        </Link>
      </div>

      {error && <div style={styles.alertError}>{error}</div>}

      {isLoading ? (
        <div style={styles.loadingBox}>Loading outlets...</div>
      ) : outlets.length === 0 ? (
        <div style={styles.emptyCard}>
          <div style={{ fontSize: '36px', marginBottom: '12px' }}>🏪</div>
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#1B2420' }}>
            No Outlets Configured
          </h3>
          <p style={{ color: '#59635E', fontSize: '14px', margin: '8px 0 20px' }}>
            Configure your street stall location and operating hours to begin taking orders.
          </p>
          <Link href="/onboarding/outlets" style={styles.primaryBtn}>
            Configure First Outlet
          </Link>
        </div>
      ) : (
        <div style={styles.grid}>
          {outlets.map((outlet) => {
            const isPaused = Boolean(outlet.isPaused);
            const isVerified = outlet.verificationState === 'VERIFIED';

            return (
              <div key={outlet.id} style={styles.outletCard}>
                <div style={styles.cardTop}>
                  <div>
                    <span style={styles.typeBadge}>
                      {outlet.outletType === 'FOOD_TRUCK' ? '🚚 Food Truck' : '🏪 Fixed Stall'}
                    </span>
                    <h3 style={styles.outletName}>{outlet.name}</h3>
                  </div>

                  <div style={{ display: 'flex', gap: '6px' }}>
                    <span
                      style={{
                        ...styles.statusTag,
                        backgroundColor: isVerified ? '#DCFCE7' : '#FEF3C7',
                        color: isVerified ? '#166534' : '#92400E',
                      }}
                    >
                      {outlet.verificationState || 'PENDING'}
                    </span>
                    <span
                      style={{
                        ...styles.statusTag,
                        backgroundColor: isPaused ? '#FEE2E2' : '#DCFCE7',
                        color: isPaused ? '#991B1B' : '#166534',
                      }}
                    >
                      {isPaused ? 'PAUSED' : 'LIVE'}
                    </span>
                  </div>
                </div>

                <div style={styles.infoSection}>
                  <div style={styles.infoRow}>
                    <span style={styles.infoLabel}>📍 Location</span>
                    <span style={styles.infoValue}>
                      {outlet.addressLine1 || 'Koramangala 4th Block'}
                    </span>
                  </div>

                  <div style={styles.infoRow}>
                    <span style={styles.infoLabel}>🌐 Coordinates</span>
                    <span style={styles.infoValue}>
                      {outlet.latitude?.toFixed(4)}, {outlet.longitude?.toFixed(4)}
                    </span>
                  </div>

                  <div style={styles.infoRow}>
                    <span style={styles.infoLabel}>🛵 Delivery Radius</span>
                    <span style={styles.infoValue}>
                      {((outlet.deliveryRadiusMeters || 3000) / 1000).toFixed(1)} km Hyperlocal
                    </span>
                  </div>

                  <div style={styles.infoRow}>
                    <span style={styles.infoLabel}>⏱️ Hourly Capacity</span>
                    <span style={styles.infoValue}>
                      {outlet.capacityOrdersPerHour || 20} orders/hr peak
                    </span>
                  </div>
                </div>

                <div style={styles.cardActions}>
                  <Link
                    href={`/dashboard/outlets/${outlet.id}`}
                    style={styles.editBtn}
                  >
                    Edit Stall Parameters
                  </Link>
                  <Link
                    href="/dashboard/availability"
                    style={styles.availabilityLink}
                  >
                    Live Controls ⚡
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </VendorNav>
  );
}

const styles: Record<string, any> = {
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '24px',
    flexWrap: 'wrap',
    gap: '12px',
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
  primaryBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    textDecoration: 'none',
    borderRadius: '10px',
    padding: '12px 20px',
    fontSize: '14px',
    fontWeight: 700,
    boxShadow: '0 4px 12px rgba(233, 75, 43, 0.25)',
  },
  alertError: {
    backgroundColor: '#FEE2E2',
    color: '#991B1B',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
  },
  loadingBox: {
    textAlign: 'center',
    padding: '60px 0',
    color: '#59635E',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '60px 24px',
    textAlign: 'center',
    border: '1px dashed #D2D9D5',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))',
    gap: '20px',
  },
  outletCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '24px',
    border: '1px solid #E2E8E5',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  cardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '16px',
  },
  typeBadge: {
    fontSize: '11px',
    fontWeight: 700,
    color: '#59635E',
    backgroundColor: '#F0F4F2',
    padding: '3px 8px',
    borderRadius: '6px',
    display: 'inline-block',
    marginBottom: '6px',
  },
  outletName: {
    fontSize: '18px',
    fontWeight: 700,
    color: '#1B2420',
    margin: 0,
  },
  statusTag: {
    fontSize: '11px',
    fontWeight: 700,
    padding: '3px 8px',
    borderRadius: '20px',
  },
  infoSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    marginBottom: '20px',
    backgroundColor: '#F9FBFA',
    padding: '14px',
    borderRadius: '10px',
  },
  infoRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
  },
  infoLabel: {
    color: '#59635E',
  },
  infoValue: {
    fontWeight: 600,
    color: '#1B2420',
  },
  cardActions: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTop: '1px solid #F0F4F2',
    paddingTop: '14px',
  },
  editBtn: {
    backgroundColor: '#F0F4F2',
    color: '#1B2420',
    textDecoration: 'none',
    padding: '8px 14px',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: 600,
  },
  availabilityLink: {
    color: '#E94B2B',
    textDecoration: 'none',
    fontSize: '13px',
    fontWeight: 700,
  },
};
