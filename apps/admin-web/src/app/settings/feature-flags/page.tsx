'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../../auth/AdminAuthContext';
import AdminNav from '../../../components/AdminNav';
import { FeatureFlagDto } from '@localbite/shared-types';

export default function FeatureFlagsPage() {
  const router = useRouter();
  const { authState, idToken } = useAdminAuth();

  const [flags, setFlags] = useState<FeatureFlagDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);

  const fetchFlags = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/admin/feature-flags`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setFlags(data);
      } else {
        const err = await res.json().catch(() => ({}));
        setActionError(err.message || 'Failed to fetch operational feature flags');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error fetching flags');
    } finally {
      setLoading(false);
    }
  }, [idToken]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'AUTHENTICATED') {
      fetchFlags();
    }
  }, [authState, router, fetchFlags]);

  const handleToggleFlag = async (flag: FeatureFlagDto) => {
    if (!idToken) return;
    setUpdatingKey(flag.key);
    setActionError(null);
    setActionSuccess(null);
    const newEnabled = !flag.enabled;
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/admin/feature-flags/${flag.key}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          key: flag.key,
          enabled: newEnabled,
          configuration: flag.configurationJson || {},
        }),
      });

      if (res.ok) {
        setActionSuccess(
          `Feature switch '${flag.key}' is now ${newEnabled ? 'ACTIVE / ON' : 'DISABLED / OFF'}.`,
        );
        fetchFlags();
      } else {
        const err = await res.json();
        setActionError(err.message || 'Failed to update feature switch');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error updating feature switch');
    } finally {
      setUpdatingKey(null);
    }
  };

  return (
    <div style={styles.container}>
      <AdminNav />

      <main style={styles.main}>
        <div style={styles.headerRow}>
          <div>
            <h2 style={styles.pageTitle}>Operational Feature Flags & Emergency Kill Switches</h2>
            <p style={styles.pageSub}>
              Server-authoritative circuit breakers. Toggling safety switches immediately halts
              critical operations without deleting database records or disrupting active orders.
            </p>
          </div>
          <button onClick={fetchFlags} style={styles.refreshBtn}>
            ↻ Refresh Switches
          </button>
        </div>

        {actionError && <div style={styles.errorBanner}>{actionError}</div>}
        {actionSuccess && <div style={styles.successBanner}>{actionSuccess}</div>}

        {loading ? (
          <div style={styles.subtleText}>Loading platform safety flags...</div>
        ) : (
          <div style={styles.flagList}>
            {flags.map((flag) => {
              const isUpdating = updatingKey === flag.key;
              const isDangerous =
                flag.key === 'disable_new_checkouts' || flag.key === 'disable_payout_execution';

              return (
                <div
                  key={flag.key}
                  style={{
                    ...styles.flagCard,
                    borderColor: flag.enabled ? (isDangerous ? '#EF4444' : '#10B981') : '#1E293B',
                  }}
                >
                  <div style={styles.flagInfo}>
                    <div style={styles.flagTitleRow}>
                      <code style={styles.flagKey}>{flag.key}</code>
                      <span
                        style={{
                          ...styles.statusBadge,
                          backgroundColor: flag.enabled ? '#065F46' : '#334155',
                          color: flag.enabled ? '#6EE7B7' : '#94A3B8',
                        }}
                      >
                        {flag.enabled ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </div>
                    <p style={styles.flagDesc}>
                      {((flag.configurationJson as any)?.description as string) ||
                        'System operational parameter switch.'}
                    </p>
                    <div style={styles.flagMeta}>
                      Last Updated: {new Date(flag.updatedAt).toLocaleString()}
                    </div>
                  </div>

                  <div style={styles.flagAction}>
                    <button
                      onClick={() => handleToggleFlag(flag)}
                      disabled={isUpdating}
                      style={{
                        ...styles.toggleBtn,
                        backgroundColor: flag.enabled ? '#DC2626' : '#059669',
                      }}
                    >
                      {isUpdating
                        ? 'Updating...'
                        : flag.enabled
                          ? 'Turn Switch OFF'
                          : 'Turn Switch ON'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div style={styles.policyNotice}>
          <strong>Administrative Safety Protocol:</strong> All feature flag modifications are logged
          to the immutable PostgreSQL audit log with the acting administrator&apos;s ID and
          timestamp. Emergency switches must only be engaged during verified operational incidents
          or scheduled maintenance windows.
        </div>
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#020617',
    color: '#F8FAFC',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  main: {
    padding: '24px',
    maxWidth: '1200px',
    margin: '0 auto',
  },
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '24px',
  },
  pageTitle: {
    fontSize: '22px',
    fontWeight: 700,
    margin: 0,
  },
  pageSub: {
    fontSize: '13px',
    color: '#94A3B8',
    margin: '4px 0 0 0',
  },
  refreshBtn: {
    backgroundColor: '#1E293B',
    color: '#F8FAFC',
    border: '1px solid #334155',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 600,
  },
  errorBanner: {
    backgroundColor: '#450A0A',
    color: '#FCA5A5',
    border: '1px solid #991B1B',
    padding: '12px 16px',
    borderRadius: '6px',
    marginBottom: '20px',
    fontSize: '13px',
  },
  successBanner: {
    backgroundColor: '#064E3B',
    color: '#6EE7B7',
    border: '1px solid #047857',
    padding: '12px 16px',
    borderRadius: '6px',
    marginBottom: '20px',
    fontSize: '13px',
  },
  flagList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    marginBottom: '32px',
  },
  flagCard: {
    backgroundColor: '#0F172A',
    border: '1px solid #1E293B',
    borderRadius: '8px',
    padding: '20px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '24px',
  },
  flagInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  flagTitleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  flagKey: {
    fontSize: '15px',
    fontWeight: 700,
    color: '#38BDF8',
  },
  statusBadge: {
    fontSize: '10px',
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: '4px',
  },
  flagDesc: {
    fontSize: '13px',
    color: '#CBD5E1',
    margin: 0,
    lineHeight: '1.4',
  },
  flagMeta: {
    fontSize: '11px',
    color: '#64748B',
  },
  flagAction: {
    flexShrink: 0,
  },
  toggleBtn: {
    color: '#FFFFFF',
    border: 'none',
    padding: '10px 18px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
    minWidth: '140px',
  },
  policyNotice: {
    backgroundColor: 'rgba(56, 189, 248, 0.05)',
    border: '1px solid rgba(56, 189, 248, 0.2)',
    padding: '16px 20px',
    borderRadius: '8px',
    fontSize: '12px',
    color: '#38BDF8',
    lineHeight: '1.5',
  },
  subtleText: {
    color: '#94A3B8',
    padding: '40px',
    textAlign: 'center',
  },
};
