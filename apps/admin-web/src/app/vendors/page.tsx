'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../auth/AdminAuthContext';

interface VendorApplication {
  id: string;
  displayName: string;
  legalName: string;
  entityType: string;
  onboardingStatus: string;
  status: string;
  operatingCity: string;
  contactPhone?: string | null;
  fssaiLicenseNumber?: string | null;
  gstin?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  reviewNotes?: string | null;
  rejectionReason?: string | null;
  outlets?: any[];
  complianceDocs?: any[];
  commissionPlan?: any;
}

export default function AdminVendorsPage() {
  const router = useRouter();
  const { authState, idToken, user, logout } = useAdminAuth();

  const [applications, setApplications] = useState<VendorApplication[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Review Drawer / Modal
  const [activeVendor, setActiveVendor] = useState<VendorApplication | null>(null);
  const [reviewAction, setReviewAction] = useState<
    'approve' | 'reject' | 'request_info' | 'suspend'
  >('approve');
  const [reviewNotes, setReviewNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [commissionBps, setCommissionBps] = useState<number>(1200);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const fetchApplications = useCallback(async () => {
    if (!idToken) return;
    setIsLoading(true);
    setError(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const statusQuery = selectedStatus !== 'all' ? `?status=${selectedStatus}` : '';
      const res = await fetch(`${apiBase}/v1/ops/vendors${statusQuery}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to fetch vendor applications');
      }

      const data = await res.json();
      setApplications(data || []);
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, [idToken, selectedStatus]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'UNAUTHORIZED') {
      router.push('/unauthorized');
    } else if (authState === 'AUTHENTICATED') {
      fetchApplications();
    }
  }, [authState, router, fetchApplications]);

  const handleOpenReview = (vendor: VendorApplication) => {
    setActiveVendor(vendor);
    setReviewAction('approve');
    setReviewNotes('');
    setRejectionReason('');
    setCommissionBps(vendor.commissionPlan?.commissionBps || 1200);
  };

  const handleCloseReview = () => {
    setActiveVendor(null);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVendor || !idToken) return;

    if ((reviewAction === 'reject' || reviewAction === 'suspend') && !rejectionReason.trim()) {
      setError('A clear reason is mandatory when rejecting or suspending a vendor.');
      return;
    }

    setIsSubmittingReview(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const payload: any = {
        action: reviewAction,
        notes: reviewNotes.trim() || undefined,
        reason: rejectionReason.trim() || undefined,
      };

      if (reviewAction === 'approve') {
        payload.commission_bps = Number(commissionBps) || 1200;
      }

      const res = await fetch(`${apiBase}/v1/ops/vendors/${activeVendor.id}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to process vendor review');
      }

      setSuccessMsg(
        `Vendor "${activeVendor.displayName}" successfully marked as ${reviewAction.toUpperCase()}!`,
      );
      handleCloseReview();
      fetchApplications();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const roleLabels = user?.roles.map((r) => r.role).join(', ') || 'operator';

  return (
    <div style={styles.container}>
      {/* Top Navbar */}
      <header style={styles.navbar}>
        <div style={styles.brandGroup}>
          <div style={styles.logoBadge}>LB</div>
          <div>
            <h1 style={styles.brandTitle}>LocalBite Operations Console</h1>
            <span style={styles.brandSub}>Platform Administration & Vendor Review</span>
          </div>
        </div>

        <div style={styles.navRight}>
          <Link href="/" style={styles.navLink}>
            ⚡ Operations Overview
          </Link>
          <Link href="/orders" style={{ ...styles.navLink, color: '#F59E0B' }}>
            📦 Orders & Exceptions
          </Link>
          <Link href="/audit-logs" style={styles.navLink}>
            📋 Audit Trail
          </Link>

          <div style={styles.userProfile}>
            <div style={styles.userText}>
              <span style={styles.userName}>{user?.displayName || user?.email}</span>
              <span style={styles.userRole}>Grants: {roleLabels}</span>
            </div>
            <button onClick={logout} style={styles.logoutBtn}>
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main style={styles.main}>
        {error && <div style={styles.errorBox}>{error}</div>}
        {successMsg && <div style={styles.successBox}>{successMsg}</div>}

        <div style={styles.pageHeader}>
          <div>
            <h2 style={styles.pageTitle}>Vendor Onboarding Review Console</h2>
            <p style={styles.pageSub}>
              Review street food stall applications, inspect FSSAI 14-digit licenses, verify GPS
              locations, and set commercial commission rates.
            </p>
          </div>

          <button onClick={fetchApplications} style={styles.refreshBtn}>
            🔄 Refresh List
          </button>
        </div>

        {/* Status Filter Tabs */}
        <div style={styles.tabsRow}>
          {[
            { label: 'All Vendors', value: 'all' },
            { label: 'Submitted (Pending Review)', value: 'SUBMITTED' },
            { label: 'Under Review', value: 'UNDER_REVIEW' },
            { label: 'Info Required', value: 'INFO_REQUIRED' },
            { label: 'Approved (Live)', value: 'APPROVED' },
            { label: 'Rejected', value: 'REJECTED' },
            { label: 'Suspended', value: 'SUSPENDED' },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => setSelectedStatus(tab.value)}
              style={styles.tabBtn(selectedStatus === tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Vendors Table / List */}
        {isLoading ? (
          <div style={styles.loadingBox}>Loading vendor applications...</div>
        ) : applications.length === 0 ? (
          <div style={styles.emptyCard}>
            ✓ No vendor applications in the <strong>{selectedStatus.toUpperCase()}</strong> queue.
          </div>
        ) : (
          <div style={styles.tableCard}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.thRow}>
                  <th style={styles.th}>Stall / Brand</th>
                  <th style={styles.th}>Legal Entity</th>
                  <th style={styles.th}>City / Outlets</th>
                  <th style={styles.th}>FSSAI License</th>
                  <th style={styles.th}>Commission</th>
                  <th style={styles.th}>Onboarding Status</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((v) => {
                  const status = v.onboardingStatus || 'DRAFT';
                  return (
                    <tr key={v.id} style={styles.tr}>
                      <td style={styles.td}>
                        <strong style={{ fontSize: '15px', color: '#1B2420' }}>
                          {v.displayName}
                        </strong>
                        <div style={styles.smallMeta}>
                          Applied: {new Date(v.createdAt).toLocaleDateString()} • Phone:{' '}
                          {v.contactPhone || 'N/A'}
                        </div>
                      </td>

                      <td style={styles.td}>
                        <div>{v.legalName}</div>
                        <span style={styles.entityTag}>{v.entityType || 'STALL'}</span>
                      </td>

                      <td style={styles.td}>
                        <div>{v.operatingCity || 'Bengaluru'}</div>
                        <span style={styles.outletCountTag}>
                          🏪 {v.outlets?.length || 0}{' '}
                          {v.outlets?.length === 1 ? 'outlet' : 'outlets'}
                        </span>
                      </td>

                      <td style={styles.td}>
                        {v.fssaiLicenseNumber ? (
                          <code>{v.fssaiLicenseNumber}</code>
                        ) : (
                          <span style={{ color: '#9CA3AF', fontSize: '12px' }}>Not Provided</span>
                        )}
                      </td>

                      <td style={styles.td}>
                        <strong>
                          {((v.commissionPlan?.commissionBps || 1200) / 100).toFixed(1)}%
                        </strong>
                        <span style={{ display: 'block', fontSize: '11px', color: '#8A948F' }}>
                          {v.commissionPlan?.commissionBps || 1200} bps
                        </span>
                      </td>

                      <td style={styles.td}>
                        <span style={styles.statusBadge(status)}>{status}</span>
                      </td>

                      <td style={styles.td}>
                        <button onClick={() => handleOpenReview(v)} style={styles.reviewBtn}>
                          Inspect & Decide ⚙️
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Review Drawer / Modal */}
      {activeVendor && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <div>
                <span style={styles.modalSubTitle}>Vendor Application Dossier</span>
                <h3 style={styles.modalTitle}>{activeVendor.displayName}</h3>
              </div>
              <button onClick={handleCloseReview} style={styles.closeBtn}>
                ✕
              </button>
            </div>

            <div style={styles.modalScrollBody}>
              {/* Dossier Information Grid */}
              <div style={styles.dossierGrid}>
                <div style={styles.dossierItem}>
                  <span style={styles.dossierLabel}>Legal Name:</span>
                  <strong>{activeVendor.legalName}</strong>
                </div>
                <div style={styles.dossierItem}>
                  <span style={styles.dossierLabel}>Entity Classification:</span>
                  <strong>{activeVendor.entityType}</strong>
                </div>
                <div style={styles.dossierItem}>
                  <span style={styles.dossierLabel}>Operating City:</span>
                  <strong>{activeVendor.operatingCity}</strong>
                </div>
                <div style={styles.dossierItem}>
                  <span style={styles.dossierLabel}>Contact Phone:</span>
                  <strong>{activeVendor.contactPhone || 'N/A'}</strong>
                </div>
                <div style={styles.dossierItem}>
                  <span style={styles.dossierLabel}>14-Digit FSSAI License:</span>
                  <strong>{activeVendor.fssaiLicenseNumber || 'Missing'}</strong>
                </div>
                <div style={styles.dossierItem}>
                  <span style={styles.dossierLabel}>GSTIN:</span>
                  <strong>{activeVendor.gstin || 'Composite / None'}</strong>
                </div>
              </div>

              {/* Outlets Location Details */}
              <div style={styles.sectionBlock}>
                <h4 style={styles.sectionBlockTitle}>Registered Outlets & GPS Locations</h4>
                {activeVendor.outlets?.length === 0 ? (
                  <p style={{ color: '#8A948F', fontSize: '13px' }}>No outlets registered yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {activeVendor.outlets?.map((outlet) => (
                      <div key={outlet.id} style={styles.outletDetailBox}>
                        <div>
                          <strong>{outlet.name}</strong> ({outlet.outletType || 'FIXED_STALL'})
                          <div style={{ fontSize: '12px', color: '#59635E', marginTop: '2px' }}>
                            📍 {outlet.addressLine1}, {outlet.city}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '12px', fontWeight: 600 }}>
                            GPS: {outlet.latitude?.toFixed(4)}, {outlet.longitude?.toFixed(4)}
                          </div>
                          <span style={styles.radiusBadge}>
                            {((outlet.deliveryRadiusMeters || 3000) / 1000).toFixed(1)} km radius
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Compliance Docs */}
              <div style={styles.sectionBlock}>
                <h4 style={styles.sectionBlockTitle}>Submitted Compliance Documents</h4>
                {activeVendor.complianceDocs?.length === 0 ? (
                  <p style={{ color: '#8A948F', fontSize: '13px' }}>No documents uploaded.</p>
                ) : (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {activeVendor.complianceDocs?.map((doc) => (
                      <div key={doc.id} style={styles.docChip}>
                        <span>📄 {doc.docType}: </span>
                        <strong>{doc.docNumber || 'Uploaded'}</strong>
                        <span style={{ fontSize: '11px', color: '#166534', marginLeft: '6px' }}>
                          ({doc.verificationStatus})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Decision Action Form */}
              <form onSubmit={handleSubmitReview} style={styles.reviewForm}>
                <h4 style={styles.sectionBlockTitle}>Operator Decision & Commission Rate</h4>

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Select Decision Action</label>
                  <div style={styles.actionRadioGrid}>
                    {[
                      {
                        val: 'approve',
                        label: '✓ Approve Application',
                        color: '#166534',
                        bg: '#DCFCE7',
                      },
                      {
                        val: 'request_info',
                        label: '⚠️ Request More Info',
                        color: '#92400E',
                        bg: '#FEF3C7',
                      },
                      {
                        val: 'reject',
                        label: '✕ Reject Application',
                        color: '#991B1B',
                        bg: '#FEE2E2',
                      },
                      {
                        val: 'suspend',
                        label: '⏸ Suspend Vendor',
                        color: '#6B7280',
                        bg: '#F3F4F6',
                      },
                    ].map((act) => (
                      <button
                        key={act.val}
                        type="button"
                        onClick={() => setReviewAction(act.val as any)}
                        style={{
                          ...styles.actionRadioBtn,
                          backgroundColor: reviewAction === act.val ? act.bg : '#FFFFFF',
                          borderColor: reviewAction === act.val ? act.color : '#D2D9D5',
                          color: act.color,
                          fontWeight: reviewAction === act.val ? 800 : 600,
                        }}
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                </div>

                {reviewAction === 'approve' && (
                  <div style={styles.formGroup}>
                    <label style={styles.formLabel}>
                      Contracted Commission Rate (Basis Points)
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <input
                        type="number"
                        min="500"
                        max="3000"
                        step="50"
                        value={commissionBps}
                        onChange={(e) => setCommissionBps(Number(e.target.value))}
                        style={styles.input}
                      />
                      <span style={{ fontSize: '14px', fontWeight: 700, color: '#1B2420' }}>
                        = {(commissionBps / 100).toFixed(1)}% Platform Fee
                      </span>
                    </div>
                    <span style={styles.hint}>
                      Default standard rate for Indian street food partners is 1,200 bps (12.0%).
                    </span>
                  </div>
                )}

                {(reviewAction === 'reject' || reviewAction === 'suspend') && (
                  <div style={styles.formGroup}>
                    <label style={styles.formLabel}>
                      Rejection / Suspension Reason <span style={{ color: '#DC2626' }}>*</span>
                    </label>
                    <textarea
                      rows={3}
                      required
                      placeholder="e.g. FSSAI registration certificate expired or unverified GPS coordinates"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      style={styles.textarea}
                    />
                  </div>
                )}

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Operator Review Notes (Internal Audit Log)</label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Verified license on FOSCOS portal, matched proprietor PAN details"
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    style={styles.textarea}
                  />
                </div>

                <div style={styles.modalFooter}>
                  <button type="button" onClick={handleCloseReview} style={styles.cancelBtn}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingReview}
                    style={styles.submitDecisionBtn(reviewAction, isSubmittingReview)}
                  >
                    {isSubmittingReview
                      ? 'Executing Decision...'
                      : `Confirm ${reviewAction.toUpperCase()}`}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles: Record<string, any> = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#F8FAFC',
    color: '#0F172A',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  navbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '16px 32px',
    backgroundColor: '#0F172A',
    color: '#FFFFFF',
    borderBottom: '1px solid #1E293B',
  },
  brandGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  logoBadge: {
    width: '36px',
    height: '36px',
    borderRadius: '8px',
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    fontWeight: 800,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '16px',
  },
  brandTitle: {
    fontSize: '16px',
    fontWeight: 700,
    margin: 0,
    color: '#FFFFFF',
  },
  brandSub: {
    fontSize: '11px',
    color: '#94A3B8',
  },
  navRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
  },
  navLink: {
    color: '#94A3B8',
    textDecoration: 'none',
    fontSize: '13px',
    fontWeight: 600,
  },
  userProfile: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    paddingLeft: '16px',
    borderLeft: '1px solid #334155',
  },
  userText: {
    display: 'flex',
    flexDirection: 'column',
    textAlign: 'right',
  },
  userName: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#FFFFFF',
  },
  userRole: {
    fontSize: '11px',
    color: '#38BDF8',
  },
  logoutBtn: {
    backgroundColor: 'transparent',
    color: '#EF4444',
    border: '1px solid #EF4444',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    cursor: 'pointer',
    fontWeight: 600,
  },
  main: {
    maxWidth: '1300px',
    margin: '0 auto',
    padding: '32px 24px',
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    color: '#991B1B',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
    border: '1px solid #F87171',
  },
  successBox: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
    border: '1px solid #86EFAC',
  },
  pageHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '20px',
    flexWrap: 'wrap',
    gap: '12px',
  },
  pageTitle: {
    fontSize: '24px',
    fontWeight: 800,
    color: '#0F172A',
    margin: '0 0 4px',
  },
  pageSub: {
    fontSize: '14px',
    color: '#64748B',
    margin: 0,
    maxWidth: '700px',
  },
  refreshBtn: {
    backgroundColor: '#FFFFFF',
    border: '1px solid #CBD5E1',
    borderRadius: '8px',
    padding: '8px 16px',
    fontSize: '13px',
    fontWeight: 600,
    color: '#0F172A',
    cursor: 'pointer',
  },
  tabsRow: {
    display: 'flex',
    gap: '8px',
    overflowX: 'auto',
    paddingBottom: '12px',
    marginBottom: '20px',
  },
  tabBtn: (active: boolean) => ({
    padding: '8px 16px',
    borderRadius: '20px',
    border: '1px solid',
    borderColor: active ? '#0F172A' : '#E2E8F0',
    backgroundColor: active ? '#0F172A' : '#FFFFFF',
    color: active ? '#FFFFFF' : '#64748B',
    fontSize: '13px',
    fontWeight: active ? 700 : 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  }),
  loadingBox: {
    textAlign: 'center',
    padding: '60px 0',
    color: '#64748B',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '40px',
    textAlign: 'center',
    border: '1px dashed #CBD5E1',
    color: '#64748B',
  },
  tableCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    border: '1px solid #E2E8F0',
    overflow: 'hidden',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.03)',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  thRow: {
    backgroundColor: '#F8FAFC',
    borderBottom: '2px solid #E2E8F0',
  },
  th: {
    padding: '14px 18px',
    fontSize: '12px',
    fontWeight: 700,
    color: '#475569',
    textTransform: 'uppercase',
  },
  tr: {
    borderBottom: '1px solid #E2E8F0',
  },
  td: {
    padding: '16px 18px',
    fontSize: '14px',
    verticalAlign: 'middle',
  },
  smallMeta: {
    fontSize: '12px',
    color: '#64748B',
    marginTop: '3px',
  },
  entityTag: {
    display: 'inline-block',
    fontSize: '11px',
    color: '#475569',
    backgroundColor: '#F1F5F9',
    padding: '2px 6px',
    borderRadius: '4px',
    marginTop: '3px',
  },
  outletCountTag: {
    display: 'inline-block',
    fontSize: '11px',
    color: '#0F172A',
    fontWeight: 600,
    marginTop: '3px',
  },
  statusBadge: (status: string) => {
    let bg = '#F1F5F9';
    let text = '#475569';
    if (status === 'APPROVED') {
      bg = '#DCFCE7';
      text = '#166534';
    } else if (status === 'SUBMITTED' || status === 'UNDER_REVIEW') {
      bg = '#FEF3C7';
      text = '#92400E';
    } else if (status === 'REJECTED' || status === 'SUSPENDED') {
      bg = '#FEE2E2';
      text = '#991B1B';
    } else if (status === 'INFO_REQUIRED') {
      bg = '#E0E7FF';
      text = '#3730A3';
    }
    return {
      backgroundColor: bg,
      color: text,
      padding: '4px 10px',
      borderRadius: '20px',
      fontSize: '11px',
      fontWeight: 800,
      display: 'inline-block',
    };
  },
  reviewBtn: {
    backgroundColor: '#0F172A',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '6px',
    padding: '8px 14px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: '24px',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '20px',
    width: '100%',
    maxWidth: '720px',
    maxHeight: '90vh',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
    overflow: 'hidden',
  },
  modalHeader: {
    padding: '20px 28px',
    borderBottom: '1px solid #E2E8F0',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  modalSubTitle: {
    fontSize: '11px',
    fontWeight: 700,
    color: '#64748B',
    textTransform: 'uppercase',
  },
  modalTitle: {
    fontSize: '20px',
    fontWeight: 800,
    color: '#0F172A',
    margin: '2px 0 0',
  },
  closeBtn: {
    backgroundColor: 'transparent',
    border: 'none',
    fontSize: '20px',
    color: '#94A3B8',
    cursor: 'pointer',
  },
  modalScrollBody: {
    padding: '28px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  dossierGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '12px',
    backgroundColor: '#F8FAFC',
    padding: '16px',
    borderRadius: '12px',
    border: '1px solid #E2E8F0',
  },
  dossierItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    fontSize: '13px',
  },
  dossierLabel: {
    fontSize: '11px',
    color: '#64748B',
  },
  sectionBlock: {
    borderTop: '1px solid #E2E8F0',
    paddingTop: '16px',
  },
  sectionBlockTitle: {
    fontSize: '15px',
    fontWeight: 700,
    color: '#0F172A',
    margin: '0 0 12px',
  },
  outletDetailBox: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: '12px 16px',
    borderRadius: '10px',
    border: '1px solid #E2E8F0',
  },
  radiusBadge: {
    fontSize: '11px',
    color: '#0369A1',
    backgroundColor: '#E0F2FE',
    padding: '2px 6px',
    borderRadius: '4px',
    display: 'inline-block',
    marginTop: '2px',
  },
  docChip: {
    backgroundColor: '#F1F5F9',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    border: '1px solid #E2E8F0',
  },
  reviewForm: {
    borderTop: '2px solid #E2E8F0',
    paddingTop: '20px',
  },
  formGroup: {
    marginBottom: '16px',
  },
  formLabel: {
    display: 'block',
    fontSize: '13px',
    fontWeight: 700,
    color: '#0F172A',
    marginBottom: '8px',
  },
  actionRadioGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
    gap: '10px',
  },
  actionRadioBtn: {
    padding: '10px',
    borderRadius: '8px',
    border: '2px solid',
    fontSize: '12px',
    cursor: 'pointer',
    textAlign: 'center',
  },
  input: {
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid #CBD5E1',
    fontSize: '14px',
    outline: 'none',
    width: '120px',
  },
  textarea: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid #CBD5E1',
    fontSize: '13px',
    outline: 'none',
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  },
  hint: {
    display: 'block',
    fontSize: '12px',
    color: '#64748B',
    marginTop: '4px',
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '24px',
  },
  cancelBtn: {
    backgroundColor: '#F1F5F9',
    color: '#475569',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 20px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  submitDecisionBtn: (action: string, isSubmitting: boolean) => {
    let bg = '#0F172A';
    if (action === 'approve') bg = '#16A34A';
    if (action === 'reject') bg = '#DC2626';
    if (action === 'request_info') bg = '#D97706';
    if (action === 'suspend') bg = '#475569';

    return {
      backgroundColor: isSubmitting ? '#94A3B8' : bg,
      color: '#FFFFFF',
      border: 'none',
      borderRadius: '8px',
      padding: '10px 24px',
      fontSize: '13px',
      fontWeight: 700,
      cursor: isSubmitting ? 'not-allowed' : 'pointer',
    };
  },
};
