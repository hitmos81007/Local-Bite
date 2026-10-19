'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useVendorAuth } from '../../../auth/VendorAuthContext';
import VendorNav from '../../../components/VendorNav';

export default function VendorBusinessProfilePage() {
  const { token } = useVendorAuth();

  const [vendor, setVendor] = useState<any>(null);
  const [displayName, setDisplayName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [description, setDescription] = useState('');
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [supportPhone, setSupportPhone] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [logoUrl, setLogoUrl] = useState('');

  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const availableCuisines = [
    'North Indian',
    'South Indian',
    'Street Food & Chaat',
    'Mughlai & Biryani',
    'Tibetan & Momos',
    'Chinese & Rolls',
    'Beverages & Chai',
    'Sweets & Mithai',
  ];

  const loadProfile = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error('Failed to load merchant profile');
      const v = await res.json();
      setVendor(v);
      setDisplayName(v.displayName || v.brandName || '');
      setLegalName(v.legalEntityName || '');
      setDescription(v.description || '');
      setCuisines(v.cuisineTypes || []);
      setSupportPhone(v.contactPhone || '');
      setSupportEmail(v.contactEmail || '');
      setLogoUrl(v.brandLogoKey || '');
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleToggleCuisine = (c: string) => {
    if (cuisines.includes(c)) {
      setCuisines(cuisines.filter((x) => x !== c));
    } else {
      setCuisines([...cuisines, c]);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingLogo(true);
    setError(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', 'brand_logo');

      const res = await fetch(`${apiBase}/v1/media/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) throw new Error('Failed to upload logo image');
      const data = await res.json();
      setLogoUrl(data.url);
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const payload = {
        brand_name: displayName.trim(),
        description: description.trim() || undefined,
        cuisine_types: cuisines,
        contact_phone: supportPhone.trim() || undefined,
        contact_email: supportEmail.trim() || undefined,
        brand_logo_key: logoUrl || undefined,
      };

      const res = await fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to update business profile');
      }

      setSuccessMsg('Business presentation profile updated successfully!');
      loadProfile();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <VendorNav>
      <div style={styles.headerRow}>
        <div>
          <h1 style={styles.title}>Business Profile</h1>
          <p style={styles.subtitle}>
            Manage how your brand is presented to street food lovers across LocalBite.
          </p>
        </div>
      </div>

      {error && <div style={styles.alertError}>{error}</div>}
      {successMsg && <div style={styles.alertSuccess}>{successMsg}</div>}

      {isLoading ? (
        <div style={styles.loadingBox}>Loading business profile...</div>
      ) : (
        <form onSubmit={handleSubmit} style={styles.form}>
          {/* Brand Presentation Card */}
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Brand & Cuisine Identity</h2>

            <div style={styles.logoRow}>
              <div style={styles.logoBox}>
                {logoUrl ? (
                  <img
                    src={
                      logoUrl.startsWith('http')
                        ? logoUrl
                        : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}${logoUrl}`
                    }
                    alt="Brand Logo"
                    style={styles.logoImg}
                  />
                ) : (
                  <div style={styles.logoPlaceholder}>🏪</div>
                )}
              </div>

              <div>
                <label style={styles.label}>Stall Brand Logo</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleLogoUpload}
                  disabled={isUploadingLogo}
                  style={styles.fileInput}
                />
                <span style={styles.hint}>
                  Square ratio recommended (PNG, JPEG or WebP, up to 5MB).
                </span>
              </div>
            </div>

            <div style={styles.grid2}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Display / Brand Name *</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Legal Registered Entity Name</label>
                <input
                  type="text"
                  disabled
                  value={legalName || displayName}
                  style={{ ...styles.input, backgroundColor: '#F0F4F2', cursor: 'not-allowed' }}
                />
              </div>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Stall Bio & Description</label>
              <textarea
                rows={3}
                placeholder="Tell customers about your culinary heritage, specialty street dishes, and secret masala recipes..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={styles.textarea}
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Cuisine Categories</label>
              <div style={styles.cuisinesGrid}>
                {availableCuisines.map((c) => {
                  const selected = cuisines.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleToggleCuisine(c)}
                      style={{
                        ...styles.cuisinePill,
                        backgroundColor: selected ? '#1B2420' : '#F0F4F2',
                        color: selected ? '#FFFFFF' : '#1B2420',
                      }}
                    >
                      {selected ? '✓ ' : '+ '}
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Contact Details Card */}
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Merchant Contact Details</h2>

            <div style={styles.grid2}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Merchant Contact Phone</label>
                <input
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Business Email Address</label>
                <input
                  type="email"
                  placeholder="vendor@localbite.in"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  style={styles.input}
                />
              </div>
            </div>
          </div>

          {/* Compliance & Regulatory Badges */}
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Regulatory & Compliance Registry</h2>

            <div style={styles.complianceGrid}>
              <div style={styles.complianceItem}>
                <span style={styles.compLabel}>FSSAI Food License (14 Digits)</span>
                <span style={styles.compVal}>
                  {vendor?.fssaiNumber || 'Verified during onboarding'}
                </span>
                <span style={styles.compBadge}>✓ Verified by LocalBite Ops</span>
              </div>

              <div style={styles.complianceItem}>
                <span style={styles.compLabel}>GSTIN / Tax Filing</span>
                <span style={styles.compVal}>
                  {vendor?.gstin || 'Composite / Composition Scheme'}
                </span>
                <span style={styles.compBadge}>✓ Active</span>
              </div>

              <div style={styles.complianceItem}>
                <span style={styles.compLabel}>Commission Agreement</span>
                <span style={styles.compVal}>Standard Hyperlocal (12% Base)</span>
                <span style={styles.compBadge}>✓ Executed Agreement</span>
              </div>
            </div>
          </div>

          <div style={styles.formActions}>
            <button type="submit" disabled={isSubmitting} style={styles.submitBtn(isSubmitting)}>
              {isSubmitting ? 'Saving Profile...' : 'Update Business Profile'}
            </button>
          </div>
        </form>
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
  logoRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
    marginBottom: '20px',
  },
  logoBox: {
    width: '80px',
    height: '80px',
    borderRadius: '12px',
    border: '1px solid #E2E8E5',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9FBFA',
  },
  logoImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  logoPlaceholder: {
    fontSize: '32px',
  },
  fileInput: {
    fontSize: '13px',
    display: 'block',
    marginTop: '6px',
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
  textarea: {
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid #D2D9D5',
    fontSize: '14px',
    outline: 'none',
    fontFamily: 'inherit',
  },
  hint: {
    fontSize: '11px',
    color: '#8A948F',
    marginTop: '4px',
  },
  cuisinesGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    marginTop: '6px',
  },
  cuisinePill: {
    border: 'none',
    borderRadius: '20px',
    padding: '8px 14px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  complianceGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '16px',
  },
  complianceItem: {
    backgroundColor: '#F9FBFA',
    padding: '16px',
    borderRadius: '12px',
    border: '1px solid #E2E8E5',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  compLabel: {
    fontSize: '12px',
    color: '#59635E',
  },
  compVal: {
    fontSize: '14px',
    fontWeight: 700,
    color: '#1B2420',
  },
  compBadge: {
    fontSize: '11px',
    fontWeight: 700,
    color: '#166534',
    marginTop: '4px',
  },
  formActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: '8px',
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
