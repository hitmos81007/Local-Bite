'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useVendorAuth } from '../../../auth/VendorAuthContext';

const DOC_TYPES = [
  { id: 'fssai_cert', label: 'FSSAI Registration / License Certificate' },
  { id: 'street_vendor_id', label: 'Street Vendor Certificate / Town Vending Card' },
  { id: 'trade_license', label: 'Municipal Health / Trade License' },
  { id: 'pan_card', label: 'Business / Proprietor PAN Card' },
];

export default function OnboardingVerificationPage() {
  const router = useRouter();
  const { token } = useVendorAuth();

  const [vendor, setVendor] = useState<any>(null);
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [gstin, setGstin] = useState('');
  const [docs, setDocs] = useState<any[]>([]);

  // Doc upload state
  const [selectedDocType, setSelectedDocType] = useState('fssai_cert');
  const [issuingAuthority, setIssuingAuthority] = useState('FSSAI Karnataka');
  const [registrationNo, setRegistrationNo] = useState('');
  const [isUploading, setIsUploading] = useState(false);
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
        if (v.fssaiLicenseNumber) setFssaiNumber(v.fssaiLicenseNumber);
        if (v.gstin) setGstin(v.gstin);
        if (v.complianceDocs) setDocs(v.complianceDocs);
      }
    } catch {
      // ignore
    }
  };

  const handleDocFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !vendor) return;

    setIsUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      // 1. Upload file binary
      const uploadRes = await fetch(`${apiBase}/v1/media/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!uploadRes.ok) {
        throw new Error('Document upload failed. Formats: PDF, JPG, PNG, WebP < 5MB');
      }

      const uploadData = await uploadRes.json();

      // 2. Attach compliance doc record
      const docPayload = {
        documentType: selectedDocType,
        encryptedObjectKey: uploadData.objectKey,
        issuingAuthority: issuingAuthority.trim(),
        registrationNoEncrypted: registrationNo.trim() || fssaiNumber.trim() || undefined,
      };

      const docRes = await fetch(`${apiBase}/v1/vendor-onboarding/${vendor.id}/compliance-docs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(docPayload),
      });

      if (!docRes.ok) {
        throw new Error('Failed to attach compliance document');
      }

      const createdDoc = await docRes.json();
      setDocs([...docs, createdDoc]);
      setRegistrationNo('');
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveAndContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fssaiNumber && !/^\d{14}$/.test(fssaiNumber.trim())) {
      setError('FSSAI license number must be exactly 14 digits');
      return;
    }

    setIsSaving(true);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      if (vendor) {
        await fetch(`${apiBase}/v1/vendor-onboarding/${vendor.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            fssai_license_number: fssaiNumber.trim() || null,
            gstin: gstin.trim() || null,
          }),
        });
      }

      router.push('/onboarding/review');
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
        <div style={styles.stepDone}>✓ 2. Outlets & Location</div>
        <div style={styles.stepActive}>3. Verification</div>
        <div style={styles.stepInactive}>4. Terms & Review</div>
      </div>

      <div style={styles.card}>
        <h2 style={styles.title}>Step 4: Food Safety & Regulatory Verification</h2>
        <p style={styles.subtitle}>
          Provide food-safety registration and business identification documents according to Indian
          municipal guidelines.
        </p>

        <div style={styles.complianceNotice}>
          <span style={{ fontSize: '18px' }}>⚖️</span>
          <div>
            <div style={{ fontWeight: 700, fontSize: '13px' }}>
              Regulatory Verification Safeguard
            </div>
            <div style={{ fontSize: '12px', marginTop: '2px', lineHeight: 1.4 }}>
              LocalBite complies with the Food Safety and Standards Authority of India (FSSAI). All
              uploaded documents are manually reviewed by platform officers before merchant
              activation. Uploaded documents are not auto-approved.
            </div>
          </div>
        </div>

        {error && <div style={styles.errorBox}>{error}</div>}

        <form onSubmit={handleSaveAndContinue}>
          <div style={styles.grid2}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>FSSAI License / Registration No. (14 Digits)</label>
              <input
                type="text"
                placeholder="e.g. 11223344556677"
                maxLength={14}
                value={fssaiNumber}
                onChange={(e) => setFssaiNumber(e.target.value.replace(/\D/g, ''))}
                style={styles.input}
              />
              <span style={styles.hint}>Mandatory for commercial food operations in India.</span>
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>GSTIN (Optional for micro-stalls)</label>
              <input
                type="text"
                placeholder="e.g. 29ABCDE1234F1Z5"
                maxLength={15}
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                style={styles.input}
              />
              <span style={styles.hint}>Optional if exempt under GST threshold rules.</span>
            </div>
          </div>

          {/* Uploaded Documents List */}
          {docs.length > 0 && (
            <div style={{ marginBottom: '24px' }}>
              <h3 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 10px 0' }}>
                Uploaded Evidence Documents ({docs.length})
              </h3>
              <div style={styles.docList}>
                {docs.map((d) => (
                  <div key={d.id} style={styles.docItem}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '13px', color: '#1B2420' }}>
                        📄 {d.documentType.toUpperCase()}
                      </div>
                      <div style={{ fontSize: '11px', color: '#6F7873', marginTop: '2px' }}>
                        Authority: {d.issuingAuthority || 'N/A'} • Reg No:{' '}
                        {d.registrationNoEncrypted || 'N/A'}
                      </div>
                    </div>
                    <span style={styles.pendingBadge}>Pending Officer Verification</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Add Document Section */}
          <div style={styles.uploadSection}>
            <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 12px 0' }}>
              Attach New Compliance Document
            </h4>
            <div style={styles.grid2}>
              <div style={styles.fieldGroup}>
                <label style={styles.label}>Document Type</label>
                <select
                  value={selectedDocType}
                  onChange={(e) => setSelectedDocType(e.target.value)}
                  style={styles.input}
                >
                  {DOC_TYPES.map((dt) => (
                    <option key={dt.id} value={dt.id}>
                      {dt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Issuing Authority</label>
                <input
                  type="text"
                  value={issuingAuthority}
                  onChange={(e) => setIssuingAuthority(e.target.value)}
                  style={styles.input}
                />
              </div>
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>Upload File (PDF, JPG, PNG)</label>
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={handleDocFileUpload}
                disabled={isUploading}
                style={{ fontSize: '13px' }}
              />
              {isUploading && (
                <span style={{ fontSize: '12px', color: '#E94B2B', marginLeft: '12px' }}>
                  Uploading...
                </span>
              )}
            </div>
          </div>

          <div style={styles.buttonRow}>
            <Link href="/onboarding/outlets" style={styles.backBtn}>
              ← Back to Outlets
            </Link>

            <button type="submit" disabled={isSaving} style={styles.submitBtn}>
              {isSaving ? 'Saving...' : 'Next: Commercial Agreement →'}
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
    marginBottom: '20px',
  },
  complianceNotice: {
    backgroundColor: '#EFF8FF',
    border: '1px solid #B2DDFF',
    borderRadius: '10px',
    padding: '16px',
    display: 'flex',
    gap: '14px',
    alignItems: 'flex-start',
    marginBottom: '24px',
    color: '#175CD3',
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
  grid2: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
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
  docList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  docItem: {
    padding: '12px 16px',
    backgroundColor: '#FAF8F5',
    borderRadius: '8px',
    border: '1px solid #EDE8E2',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pendingBadge: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#B54708',
    backgroundColor: '#FFFAEB',
    padding: '4px 8px',
    borderRadius: '4px',
  },
  uploadSection: {
    backgroundColor: '#FAF8F5',
    border: '1px solid #EDE8E2',
    borderRadius: '12px',
    padding: '20px',
    marginTop: '16px',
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
