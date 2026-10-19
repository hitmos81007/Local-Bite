'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useVendorAuth } from '../../../auth/VendorAuthContext';

const BUSINESS_TYPES = [
  {
    id: 'stall',
    label: 'Street-Food Stall',
    desc: 'Roadside stall, corner counter, or market booth',
  },
  { id: 'truck', label: 'Food Truck', desc: 'Mobile food vehicle or mobile serving counter' },
  {
    id: 'restaurant',
    label: 'Restaurant',
    desc: 'Dine-in or takeaway independent food establishment',
  },
  { id: 'cafe', label: 'Cafe / Tea Counter', desc: 'Beverage counter, bakery, or cafe' },
  { id: 'cloud_kitchen', label: 'Cloud Kitchen', desc: 'Delivery-only commercial prep kitchen' },
  {
    id: 'other',
    label: 'Other Food Maker',
    desc: 'Independent food artisan or cottage food producer',
  },
];

export default function OnboardingBusinessPage() {
  const router = useRouter();
  const { token, refreshAuth } = useVendorAuth();

  const [vendorId, setVendorId] = useState<string | null>(null);
  const [entityType, setEntityType] = useState('stall');
  const [displayName, setDisplayName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [description, setDescription] = useState('');
  const [operatingCity, setOperatingCity] = useState('Bengaluru');
  const [primaryCuisine, setPrimaryCuisine] = useState('');
  const [contactPhone, setContactPhone] = useState('+919876543210');
  const [socialInstagram, setSocialInstagram] = useState('');
  const [logoObjectKey, setLogoObjectKey] = useState<string | null>(null);

  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      loadExisting();
    }
  }, [token]);

  const loadExisting = async () => {
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const v = await res.json();
        setVendorId(v.id);
        setEntityType(v.entityType || 'stall');
        setDisplayName(v.displayName || '');
        setLegalName(v.legalName || '');
        setDescription(v.description || '');
        setOperatingCity(v.operatingCity || 'Bengaluru');
        setPrimaryCuisine(v.primaryCuisine || '');
        if (v.contactPhone) setContactPhone(v.contactPhone);
        if (v.logoObjectKey) setLogoObjectKey(v.logoObjectKey);
        if (v.socialLinks?.instagram) setSocialInstagram(v.socialLinks.instagram);
      }
    } catch {
      // fresh draft
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingLogo(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/media/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Image upload failed. Allowed: JPG, PNG, WebP < 5MB');
      }

      const uploaded = await res.json();
      setLogoObjectKey(uploaded.objectKey);
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleSaveAndContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!displayName.trim() || displayName.length < 2) {
      setError('Display name must be at least 2 characters');
      return;
    }

    if (!legalName.trim() || legalName.length < 2) {
      setError('Legal business name must be at least 2 characters');
      return;
    }

    setIsSaving(true);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const payload: any = {
        display_name: displayName.trim(),
        legal_name: legalName.trim(),
        entity_type: entityType,
        description: description.trim() || undefined,
        operating_city: operatingCity.trim() || 'Bengaluru',
        primary_cuisine: primaryCuisine.trim() || undefined,
        contact_phone: contactPhone.trim() || undefined,
        logo_object_key: logoObjectKey || undefined,
        social_links: socialInstagram.trim() ? { instagram: socialInstagram.trim() } : {},
      };

      let res;
      if (vendorId) {
        // Update existing draft
        res = await fetch(`${apiBase}/v1/vendor-onboarding/${vendorId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
      } else {
        // Create new draft
        res = await fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
      }

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to save business details');
      }

      await refreshAuth();
      router.push('/onboarding/outlets');
    } catch (err: unknown) {
      setError((err as Error).message);
      setIsSaving(false);
    }
  };

  return (
    <div style={styles.container}>
      {/* Progress header */}
      <div style={styles.stepper}>
        <div style={styles.stepActive}>1. Business Info</div>
        <div style={styles.stepInactive}>2. Outlets & Location</div>
        <div style={styles.stepInactive}>3. Verification</div>
        <div style={styles.stepInactive}>4. Terms & Review</div>
      </div>

      <div style={styles.card}>
        <h2 style={styles.title}>Step 1 & 2: Business Type & Identity</h2>
        <p style={styles.subtitle}>
          Enter your food business profile. You can update permitted details anytime later.
        </p>

        {error && <div style={styles.errorBox}>{error}</div>}

        <form onSubmit={handleSaveAndContinue}>
          {/* Business Type Selector */}
          <div style={styles.fieldGroup}>
            <label style={styles.label}>Select Business Model *</label>
            <div style={styles.typeGrid}>
              {BUSINESS_TYPES.map((t) => (
                <div
                  key={t.id}
                  style={styles.typeCard(entityType === t.id)}
                  onClick={() => setEntityType(t.id)}
                >
                  <div style={styles.typeRadio(entityType === t.id)}></div>
                  <div>
                    <div style={styles.typeLabel}>{t.label}</div>
                    <div style={styles.typeDesc}>{t.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Business Details */}
          <div style={styles.grid2}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>Business Display Name *</label>
              <input
                type="text"
                placeholder="e.g. Ramesh Chaat Bhandar"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                style={styles.input}
                required
              />
              <span style={styles.hint}>Shown to customers on the food app.</span>
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>Legal Entity / Owner Name *</label>
              <input
                type="text"
                placeholder="e.g. Ramesh Food Enterprises LLP"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                style={styles.input}
                required
              />
              <span style={styles.hint}>For tax, compliance and contracts.</span>
            </div>
          </div>

          <div style={styles.grid2}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>Operating City *</label>
              <input
                type="text"
                value={operatingCity}
                onChange={(e) => setOperatingCity(e.target.value)}
                style={styles.input}
                required
              />
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>Primary Cuisine / Specialties</label>
              <input
                type="text"
                placeholder="e.g. North Indian Chaat, Samosas, Pani Puri"
                value={primaryCuisine}
                onChange={(e) => setPrimaryCuisine(e.target.value)}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.grid2}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>Contact Mobile Number (+91)</label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                style={styles.input}
              />
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>Instagram / Social Food Page</label>
              <input
                type="text"
                placeholder="e.g. @ramesh_chaat_blr"
                value={socialInstagram}
                onChange={(e) => setSocialInstagram(e.target.value)}
                style={styles.input}
              />
              <span style={styles.hint}>
                Online following does not substitute for regulatory verification.
              </span>
            </div>
          </div>

          <div style={styles.fieldGroup}>
            <label style={styles.label}>Business Description</label>
            <textarea
              rows={3}
              placeholder="Tell customers what makes your street food famous..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={styles.textarea}
            />
          </div>

          {/* Logo Upload */}
          <div style={styles.fieldGroup}>
            <label style={styles.label}>Business Logo / Stall Banner</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              {logoObjectKey ? (
                <div style={styles.logoPreview}>
                  <img
                    src={`http://localhost:4000/v1/media/${logoObjectKey}`}
                    alt="Logo preview"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      borderRadius: '8px',
                    }}
                  />
                </div>
              ) : (
                <div style={styles.logoPlaceholder}>No Logo</div>
              )}

              <div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleLogoUpload}
                  disabled={isUploadingLogo}
                  style={{ fontSize: '13px' }}
                />
                <div style={styles.hint}>JPG, PNG, or WebP up to 5MB.</div>
              </div>
            </div>
          </div>

          <div style={styles.buttonRow}>
            <Link href="/onboarding" style={styles.backBtn}>
              Back
            </Link>
            <button type="submit" disabled={isSaving} style={styles.submitBtn}>
              {isSaving ? 'Saving Draft...' : 'Next: Outlets & Locations →'}
            </button>
          </div>
        </form>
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
  fieldGroup: {
    marginBottom: '20px',
  },
  label: {
    display: 'block',
    fontSize: '13px',
    fontWeight: 700,
    color: '#1B2420',
    marginBottom: '8px',
  },
  hint: {
    display: 'block',
    fontSize: '12px',
    color: '#6F7873',
    marginTop: '4px',
  },
  grid2: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '16px',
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
  textarea: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid #D2CDC6',
    fontSize: '14px',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
  },
  typeGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '12px',
  },
  typeCard: (selected: boolean) => ({
    padding: '14px 16px',
    borderRadius: '10px',
    border: `2px solid ${selected ? '#E94B2B' : '#E8E5DF'}`,
    backgroundColor: selected ? '#FFF4EE' : '#FAF8F5',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    transition: 'all 0.15s ease',
  }),
  typeRadio: (selected: boolean) => ({
    width: '16px',
    height: '16px',
    borderRadius: '50%',
    border: `2px solid ${selected ? '#E94B2B' : '#9EA8A3'}`,
    backgroundColor: selected ? '#E94B2B' : 'transparent',
    marginTop: '2px',
    flexShrink: 0,
  }),
  typeLabel: {
    fontSize: '14px',
    fontWeight: 700,
    color: '#1B2420',
  },
  typeDesc: {
    fontSize: '12px',
    color: '#6F7873',
    marginTop: '2px',
  },
  logoPreview: {
    width: '64px',
    height: '64px',
    borderRadius: '8px',
    border: '1px solid #E8E5DF',
  },
  logoPlaceholder: {
    width: '64px',
    height: '64px',
    borderRadius: '8px',
    backgroundColor: '#F3EFEA',
    color: '#9EA8A3',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '11px',
    fontWeight: 600,
    border: '1px dashed #D2CDC6',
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
