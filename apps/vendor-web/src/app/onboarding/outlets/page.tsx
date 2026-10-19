'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useVendorAuth } from '../../../auth/VendorAuthContext';

const PRESET_LOCATIONS = [
  { name: 'Koramangala 5th Block', lat: 12.9352, lng: 77.6245, pincode: '560095' },
  { name: 'Indiranagar 100ft Road', lat: 12.9719, lng: 77.6412, pincode: '560038' },
  { name: 'Jayanagar 4th Block', lat: 12.9308, lng: 77.5838, pincode: '560011' },
];

export default function OnboardingOutletsPage() {
  const router = useRouter();
  const { token } = useVendorAuth();

  const [vendor, setVendor] = useState<any>(null);
  const [outlets, setOutlets] = useState<any[]>([]);

  // Form fields
  const [name, setName] = useState('');
  const [outletType, setOutletType] = useState<'fixed' | 'food_truck'>('fixed');
  const [pickupAddress, setPickupAddress] = useState('');
  const [currentServingLocation, setCurrentServingLocation] = useState('');
  const [pincode, setPincode] = useState('560095');
  const [contactPhone, setContactPhone] = useState('+919876543210');
  const [latitude, setLatitude] = useState(12.9352);
  const [longitude, setLongitude] = useState(77.6245);
  const [capacity, setCapacity] = useState(5);
  const [prepMinutes, setPrepMinutes] = useState(15);
  const [serviceRadiusKm, setServiceRadiusKm] = useState(5.0);

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      loadData();
    }
  }, [token]);

  const loadData = async () => {
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const v = await res.json();
        setVendor(v);
        if (v.outlets && v.outlets.length > 0) {
          setOutlets(v.outlets);
        }
      }
    } catch {
      // ignore
    }
  };

  const handleApplyPreset = (preset: (typeof PRESET_LOCATIONS)[0]) => {
    setLatitude(preset.lat);
    setLongitude(preset.lng);
    setPincode(preset.pincode);
    if (!pickupAddress) {
      setPickupAddress(`${preset.name}, Bengaluru, Karnataka`);
    }
  };

  const handleAddOutlet = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!vendor) {
      setError('Please complete Step 1 & 2 before creating an outlet');
      return;
    }

    if (!name.trim()) {
      setError('Outlet name is required');
      return;
    }

    if (!pickupAddress.trim() || pickupAddress.length < 5) {
      setError('Pickup address must be at least 5 characters');
      return;
    }

    setIsSaving(true);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const payload = {
        vendor_id: vendor.id,
        name: name.trim(),
        outlet_type: outletType,
        pickup_address: pickupAddress.trim(),
        current_serving_location:
          outletType === 'food_truck'
            ? currentServingLocation.trim() || pickupAddress.trim()
            : undefined,
        pincode: pincode.trim(),
        contact_phone: contactPhone.trim(),
        latitude,
        longitude,
        capacity,
        prep_minutes: prepMinutes,
        service_radius_km_cap: serviceRadiusKm,
        schedule_json: {
          monday: { open: '11:00', close: '23:00' },
          tuesday: { open: '11:00', close: '23:00' },
          wednesday: { open: '11:00', close: '23:00' },
          thursday: { open: '11:00', close: '23:00' },
          friday: { open: '11:00', close: '23:30' },
          saturday: { open: '11:00', close: '23:30' },
          sunday: { open: '11:00', close: '23:30' },
        },
      };

      const res = await fetch(`${apiBase}/v1/vendor/outlets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to create outlet');
      }

      const created = await res.json();
      setOutlets([...outlets, created]);
      // Reset form fields
      setName('');
      setPickupAddress('');
      setCurrentServingLocation('');
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.stepper}>
        <div style={styles.stepDone}>✓ 1. Business Info</div>
        <div style={styles.stepActive}>2. Outlets & Location</div>
        <div style={styles.stepInactive}>3. Verification</div>
        <div style={styles.stepInactive}>4. Terms & Review</div>
      </div>

      <div style={styles.card}>
        <h2 style={styles.title}>Step 3: Outlet Setup & PostGIS Coordinates</h2>
        <p style={styles.subtitle}>
          Configure your primary stall or food truck. Outlets will be activated after administrative
          food-safety review.
        </p>

        {error && <div style={styles.errorBox}>{error}</div>}

        {/* List of already created outlets */}
        {outlets.length > 0 && (
          <div style={{ marginBottom: '28px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 12px 0' }}>
              Configured Outlets ({outlets.length})
            </h3>
            <div style={styles.outletList}>
              {outlets.map((o) => (
                <div key={o.id} style={styles.outletItem}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: '#1B2420' }}>
                      {o.name}{' '}
                      {o.outletType === 'food_truck' ? '🚚 (Food Truck)' : '🏪 (Fixed Stall)'}
                    </div>
                    <div style={{ fontSize: '12px', color: '#59635E', marginTop: '2px' }}>
                      {o.pickupAddress} • Pincode: {o.pincode}
                    </div>
                    <div style={{ fontSize: '11px', color: '#88908B', marginTop: '2px' }}>
                      GPS: {o.latitude.toFixed(4)}, {o.longitude.toFixed(4)} • Service Radius:{' '}
                      {o.serviceRadiusKmCap} km
                    </div>
                  </div>
                  <span style={styles.unverifiedBadge}>Pending Approval</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleAddOutlet}>
          <div style={styles.grid2}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>Outlet / Stall Name *</label>
              <input
                type="text"
                placeholder="e.g. Koramangala 5th Block Branch"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={styles.input}
                required
              />
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>Outlet Type *</label>
              <select
                value={outletType}
                onChange={(e) => setOutletType(e.target.value as any)}
                style={styles.input}
              >
                <option value="fixed">Fixed Stall / Permanent Counter</option>
                <option value="food_truck">Mobile Food Truck / Mobile Cart</option>
              </select>
            </div>
          </div>

          <div style={styles.fieldGroup}>
            <label style={styles.label}>Pickup Address *</label>
            <input
              type="text"
              placeholder="Full physical address where delivery riders pick up food"
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              style={styles.input}
              required
            />
          </div>

          {outletType === 'food_truck' && (
            <div style={styles.fieldGroup}>
              <label style={styles.label}>Current Serving Location (Food Truck)</label>
              <input
                type="text"
                placeholder="e.g. Opposite Sony World Signal, Koramangala"
                value={currentServingLocation}
                onChange={(e) => setCurrentServingLocation(e.target.value)}
                style={styles.input}
              />
              <span style={styles.hint}>
                For mobile trucks, current serving location is maintained separately from registered
                business address.
              </span>
            </div>
          )}

          <div style={styles.grid2}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>Pincode (6 digits) *</label>
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                style={styles.input}
                required
              />
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>Contact Phone at Outlet</label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                style={styles.input}
              />
            </div>
          </div>

          {/* Quick Location Presets */}
          <div style={styles.fieldGroup}>
            <label style={styles.label}>Geospatial Coordinates (Latitude & Longitude) *</label>
            <div style={styles.presetRow}>
              <span style={{ fontSize: '12px', color: '#59635E', fontWeight: 600 }}>
                Quick Pin:
              </span>
              {PRESET_LOCATIONS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  style={styles.presetBtn}
                >
                  📍 {preset.name}
                </button>
              ))}
            </div>

            <div style={{ ...styles.grid2, marginTop: '8px' }}>
              <div>
                <input
                  type="number"
                  step="0.000001"
                  value={latitude}
                  onChange={(e) => setLatitude(parseFloat(e.target.value))}
                  style={styles.input}
                  placeholder="Latitude (e.g. 12.9352)"
                  required
                />
              </div>
              <div>
                <input
                  type="number"
                  step="0.000001"
                  value={longitude}
                  onChange={(e) => setLongitude(parseFloat(e.target.value))}
                  style={styles.input}
                  placeholder="Longitude (e.g. 77.6245)"
                  required
                />
              </div>
            </div>
          </div>

          <div style={styles.grid3}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>Max Order Capacity</label>
              <input
                type="number"
                min={1}
                max={50}
                value={capacity}
                onChange={(e) => setCapacity(parseInt(e.target.value, 10))}
                style={styles.input}
              />
              <span style={styles.hint}>Concurrent prep slots</span>
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>Est. Prep Time (mins)</label>
              <input
                type="number"
                min={1}
                max={60}
                value={prepMinutes}
                onChange={(e) => setPrepMinutes(parseInt(e.target.value, 10))}
                style={styles.input}
              />
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>Max Delivery Radius (km)</label>
              <input
                type="number"
                step="0.5"
                min={1}
                max={15}
                value={serviceRadiusKm}
                onChange={(e) => setServiceRadiusKm(parseFloat(e.target.value))}
                style={styles.input}
              />
            </div>
          </div>

          <button type="submit" disabled={isSaving} style={styles.addOutletBtn}>
            {isSaving ? 'Saving Outlet...' : '+ Add Outlet'}
          </button>
        </form>

        <div style={styles.buttonRow}>
          <Link href="/onboarding/business" style={styles.backBtn}>
            ← Back to Business Info
          </Link>

          <button
            onClick={() => {
              if (outlets.length === 0) {
                setError('Please configure at least one outlet before proceeding');
                return;
              }
              router.push('/onboarding/verification');
            }}
            style={styles.submitBtn}
          >
            Next: Verification Details →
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
  stepInactive: {
    backgroundColor: '#EDE8E2',
    color: '#6F7873',
    fontWeight: 500,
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
  outletList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  outletItem: {
    padding: '12px 16px',
    borderRadius: '8px',
    border: '1px solid #EDE8E2',
    backgroundColor: '#FAF8F5',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  unverifiedBadge: {
    fontSize: '11px',
    fontWeight: 700,
    color: '#B54708',
    backgroundColor: '#FFFAEB',
    padding: '4px 8px',
    borderRadius: '4px',
    border: '1px solid #FEDF89',
  },
  grid2: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '16px',
  },
  grid3: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr',
    gap: '16px',
  },
  fieldGroup: {
    marginBottom: '16px',
  },
  label: {
    display: 'block',
    fontSize: '13px',
    fontWeight: 700,
    color: '#1B2420',
    marginBottom: '6px',
  },
  hint: {
    display: 'block',
    fontSize: '11px',
    color: '#6F7873',
    marginTop: '4px',
  },
  input: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid #D2CDC6',
    fontSize: '14px',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
  },
  presetRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flexWrap: 'wrap',
    marginBottom: '4px',
  },
  presetBtn: {
    backgroundColor: '#F3EFEA',
    border: '1px solid #D2CDC6',
    borderRadius: '6px',
    padding: '4px 10px',
    fontSize: '12px',
    fontWeight: 600,
    color: '#1B2420',
    cursor: 'pointer',
  },
  addOutletBtn: {
    backgroundColor: '#1B2420',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 20px',
    fontSize: '14px',
    fontWeight: 700,
    cursor: 'pointer',
    marginTop: '8px',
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
  submitBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '8px',
    padding: '12px 28px',
    fontSize: '15px',
    fontWeight: 700,
    cursor: 'pointer',
  },
};
