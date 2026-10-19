'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useVendorAuth } from '../../../../auth/VendorAuthContext';
import VendorNav from '../../../../components/VendorNav';

export default function EditOutletPage() {
  const params = useParams();
  const router = useRouter();
  const outletId = params?.outletId as string;
  const { token } = useVendorAuth();

  const [outlet, setOutlet] = useState<any>(null);
  const [name, setName] = useState('');
  const [outletType, setOutletType] = useState('FIXED_STALL');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [latitude, setLatitude] = useState<number | ''>('');
  const [longitude, setLongitude] = useState<number | ''>('');
  const [deliveryRadiusMeters, setDeliveryRadiusMeters] = useState<number>(3000);
  const [capacityOrdersPerHour, setCapacityOrdersPerHour] = useState<number>(20);
  const [contactPhone, setContactPhone] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadOutlet = useCallback(async () => {
    if (!token || !outletId) return;
    setIsLoading(true);
    setError(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor/outlets/${outletId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error('Failed to load outlet details');
      const data = await res.json();
      setOutlet(data);
      setName(data.name || '');
      setOutletType(data.outletType || 'FIXED_STALL');
      setAddressLine1(data.addressLine1 || '');
      setAddressLine2(data.addressLine2 || '');
      setLandmark(data.landmark || '');
      setCity(data.city || 'Bengaluru');
      setPostalCode(data.postalCode || '');
      setLatitude(data.latitude ?? '');
      setLongitude(data.longitude ?? '');
      setDeliveryRadiusMeters(data.deliveryRadiusMeters || 3000);
      setCapacityOrdersPerHour(data.capacityOrdersPerHour || 20);
      setContactPhone(data.contactPhone || '');
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, [token, outletId]);

  useEffect(() => {
    loadOutlet();
  }, [loadOutlet]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const payload = {
        name: name.trim(),
        address_line1: addressLine1.trim(),
        address_line2: addressLine2.trim() || undefined,
        landmark: landmark.trim() || undefined,
        city: city.trim(),
        postal_code: postalCode.trim(),
        latitude: latitude !== '' ? Number(latitude) : undefined,
        longitude: longitude !== '' ? Number(longitude) : undefined,
        delivery_radius_meters: Number(deliveryRadiusMeters) || 3000,
        capacity_orders_per_hour: Number(capacityOrdersPerHour) || 20,
        contact_phone: contactPhone.trim() || undefined,
      };

      const res = await fetch(`${apiBase}/v1/vendor/outlets/${outletId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to update outlet');
      }

      setSuccessMsg('Outlet specifications updated successfully!');
      loadOutlet();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <VendorNav>
      <div style={styles.breadcrumb}>
        <Link href="/dashboard/outlets" style={styles.breadcrumbLink}>
          Outlets & Stalls
        </Link>{' '}
        / <span>{outlet?.name || 'Edit Outlet'}</span>
      </div>

      <div style={styles.headerRow}>
        <div>
          <h1 style={styles.title}>Edit Stall Configuration</h1>
          <p style={styles.subtitle}>
            Adjust physical stall coordinates, hyperlocal delivery radius, and order volume
            throughput.
          </p>
        </div>

        <Link href="/dashboard/outlets" style={styles.backBtn}>
          ← Back to Outlets
        </Link>
      </div>

      {error && <div style={styles.alertError}>{error}</div>}
      {successMsg && <div style={styles.alertSuccess}>{successMsg}</div>}

      {isLoading ? (
        <div style={styles.loadingBox}>Loading outlet specifications...</div>
      ) : (
        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Stall Identity & Location</h2>

            <div style={styles.grid2}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Stall Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Stall Format</label>
                <input
                  type="text"
                  disabled
                  value={
                    outletType === 'FOOD_TRUCK'
                      ? 'Food Truck / Mobile Cart'
                      : 'Fixed Street Food Stall'
                  }
                  style={{ ...styles.input, backgroundColor: '#F0F4F2', cursor: 'not-allowed' }}
                />
              </div>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Address Line 1 *</label>
              <input
                type="text"
                required
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                style={styles.input}
              />
            </div>

            <div style={styles.grid2}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Address Line 2 (Optional)</label>
                <input
                  type="text"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Landmark</label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  style={styles.input}
                />
              </div>
            </div>

            <div style={styles.grid2}>
              <div style={styles.formGroup}>
                <label style={styles.label}>City *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>PIN Code *</label>
                <input
                  type="text"
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  style={styles.input}
                />
              </div>
            </div>

            <div style={styles.grid2}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Latitude (GPS)</label>
                <input
                  type="number"
                  step="0.000001"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value === '' ? '' : Number(e.target.value))}
                  style={styles.input}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Longitude (GPS)</label>
                <input
                  type="number"
                  step="0.000001"
                  value={longitude}
                  onChange={(e) =>
                    setLongitude(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  style={styles.input}
                />
              </div>
            </div>
          </div>

          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Operational Parameters</h2>

            <div style={styles.grid2}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Delivery Radius (Meters)</label>
                <input
                  type="number"
                  min="500"
                  max="10000"
                  step="500"
                  value={deliveryRadiusMeters}
                  onChange={(e) => setDeliveryRadiusMeters(Number(e.target.value))}
                  style={styles.input}
                />
                <span style={styles.hint}>
                  {((deliveryRadiusMeters || 3000) / 1000).toFixed(1)} km hyperlocal zone
                </span>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Hourly Order Capacity</label>
                <input
                  type="number"
                  min="5"
                  max="100"
                  value={capacityOrdersPerHour}
                  onChange={(e) => setCapacityOrdersPerHour(Number(e.target.value))}
                  style={styles.input}
                />
                <span style={styles.hint}>Maximum concurrent orders handled per hour</span>
              </div>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Stall Contact Phone</label>
              <input
                type="tel"
                placeholder="+91 98765 43210"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.formActions}>
            <Link href="/dashboard/outlets" style={styles.cancelLink}>
              Cancel
            </Link>
            <button type="submit" disabled={isSubmitting} style={styles.submitBtn(isSubmitting)}>
              {isSubmitting ? 'Saving Changes...' : 'Save Outlet Parameters'}
            </button>
          </div>
        </form>
      )}
    </VendorNav>
  );
}

const styles: Record<string, any> = {
  breadcrumb: {
    fontSize: '13px',
    color: '#8A948F',
    marginBottom: '8px',
  },
  breadcrumbLink: {
    color: '#E94B2B',
    textDecoration: 'none',
    fontWeight: 600,
  },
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
  backBtn: {
    backgroundColor: '#F0F4F2',
    color: '#1B2420',
    textDecoration: 'none',
    padding: '8px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 600,
  },
  alertError: {
    backgroundColor: '#FEE2E2',
    color: '#991B1B',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
  },
  alertSuccess: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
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
  form: {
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
  cardTitle: {
    fontSize: '18px',
    fontWeight: 700,
    color: '#1B2420',
    margin: '0 0 16px',
  },
  grid2: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '16px',
    marginBottom: '16px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    marginBottom: '16px',
  },
  label: {
    fontSize: '13px',
    fontWeight: 700,
    color: '#1B2420',
    marginBottom: '6px',
  },
  input: {
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid #D2D9D5',
    fontSize: '14px',
    outline: 'none',
  },
  hint: {
    fontSize: '12px',
    color: '#8A948F',
    marginTop: '4px',
  },
  formActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: '16px',
    marginTop: '8px',
  },
  cancelLink: {
    color: '#59635E',
    textDecoration: 'none',
    fontSize: '14px',
    fontWeight: 600,
  },
  submitBtn: (isSubmitting: boolean) => ({
    backgroundColor: isSubmitting ? '#9CA3AF' : '#E94B2B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '10px',
    padding: '12px 28px',
    fontSize: '14px',
    fontWeight: 700,
    cursor: isSubmitting ? 'not-allowed' : 'pointer',
    boxShadow: '0 4px 12px rgba(233, 75, 43, 0.25)',
  }),
};
