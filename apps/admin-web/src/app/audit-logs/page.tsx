'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../auth/AdminAuthContext';

interface AuditLogItem {
  id: string;
  actor_user_id: string | null;
  actor_name: string;
  actor_role: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  diff: Record<string, unknown> | null;
  request_id: string | null;
  occurred_at: string;
}

export default function AuditLogsPage() {
  const router = useRouter();
  const { authState, idToken } = useAdminAuth();

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>('');
  const [limit, setLimit] = useState<number>(50);

  const fetchLogs = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const url = new URL(`${apiBase}/v1/ops/audit-logs`);
      url.searchParams.set('limit', limit.toString());
      if (filterType) {
        url.searchParams.set('resourceType', filterType);
      }

      const res = await fetch(url.toString(), {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });

      if (!res.ok) {
        throw new Error(`Failed to fetch audit logs: ${res.statusText}`);
      }

      const data = await res.json();
      setLogs(data.logs || []);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [idToken, limit, filterType]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'UNAUTHORIZED') {
      router.push('/unauthorized');
    } else if (authState === 'AUTHENTICATED') {
      fetchLogs();
    }
  }, [authState, router, fetchLogs]);

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <a href="/" style={styles.backLink}>
            ← Back to Operations Console
          </a>
          <h1 style={styles.title}>Platform Security & Audit Trail</h1>
          <p style={styles.subtitle}>
            Immutable transactional record of all administrative actions, permission grants, and
            compliance events.
          </p>
        </div>

        <div style={styles.controls}>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            style={styles.select}
          >
            <option value="">All Resource Types</option>
            <option value="user">User</option>
            <option value="rider">Rider</option>
            <option value="vendor">Vendor</option>
            <option value="vendor_invitation">Vendor Invitation</option>
          </select>

          <select
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            style={styles.select}
          >
            <option value={20}>20 entries</option>
            <option value={50}>50 entries</option>
            <option value={100}>100 entries</option>
          </select>

          <button onClick={fetchLogs} style={styles.refreshBtn}>
            Refresh
          </button>
        </div>
      </header>

      {error && <div style={styles.errorBox}>{error}</div>}

      <main style={styles.main}>
        {loading ? (
          <div style={styles.loadingBox}>Loading audit records...</div>
        ) : logs.length === 0 ? (
          <div style={styles.emptyBox}>No audit logs found for the selected filter.</div>
        ) : (
          <div style={styles.tableCard}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.trHead}>
                  <th style={styles.th}>Timestamp</th>
                  <th style={styles.th}>Action</th>
                  <th style={styles.th}>Actor</th>
                  <th style={styles.th}>Resource</th>
                  <th style={styles.th}>Redacted Diff</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} style={styles.tr}>
                    <td style={styles.tdTime}>
                      {new Date(log.occurred_at).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td style={styles.tdAction}>
                      <span style={styles.actionBadge}>{log.action}</span>
                    </td>
                    <td style={styles.tdActor}>
                      <div>
                        <strong>{log.actor_name}</strong>
                      </div>
                      <div style={styles.subtext}>Role: {log.actor_role}</div>
                    </td>
                    <td style={styles.tdResource}>
                      <div>
                        <strong>{log.resource_type}</strong>
                      </div>
                      <code style={styles.subCode}>{log.resource_id || 'platform'}</code>
                    </td>
                    <td style={styles.tdDiff}>
                      <pre style={styles.diffPre}>
                        {log.diff ? JSON.stringify(log.diff, null, 2) : '—'}
                      </pre>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    padding: '24px 32px',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottom: '1px solid #1E293B',
    paddingBottom: '20px',
    marginBottom: '24px',
    flexWrap: 'wrap',
    gap: '16px',
  },
  headerLeft: {
    maxWidth: '650px',
  },
  backLink: {
    color: '#60A5FA',
    textDecoration: 'none',
    fontSize: '13px',
    fontWeight: '600',
    display: 'inline-block',
    marginBottom: '8px',
  },
  title: {
    fontSize: '22px',
    fontWeight: '800',
    margin: '0 0 6px 0',
  },
  subtitle: {
    fontSize: '13px',
    color: '#94A3B8',
    margin: 0,
    lineHeight: '18px',
  },
  controls: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
  },
  select: {
    backgroundColor: '#1E293B',
    border: '1px solid #334155',
    color: '#F8FAFC',
    padding: '8px 12px',
    borderRadius: '6px',
    fontSize: '13px',
    outline: 'none',
  },
  refreshBtn: {
    backgroundColor: '#2563EB',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    fontWeight: '600',
    fontSize: '13px',
    cursor: 'pointer',
  },
  main: {
    marginTop: '12px',
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    color: '#FCA5A5',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
    border: '1px solid #EF4444',
  },
  loadingBox: {
    textAlign: 'center',
    padding: '60px',
    color: '#94A3B8',
  },
  emptyBox: {
    textAlign: 'center',
    padding: '60px',
    backgroundColor: '#1E293B',
    borderRadius: '12px',
    color: '#94A3B8',
  },
  tableCard: {
    backgroundColor: '#1E293B',
    borderRadius: '12px',
    border: '1px solid #334155',
    overflow: 'hidden',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
    fontSize: '13px',
  },
  trHead: {
    borderBottom: '1px solid #334155',
    backgroundColor: '#0F172A',
  },
  th: {
    padding: '12px 16px',
    color: '#94A3B8',
    fontWeight: '600',
    fontSize: '12px',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  tr: {
    borderBottom: '1px solid #334155',
  },
  tdTime: {
    padding: '14px 16px',
    whiteSpace: 'nowrap',
    color: '#CBD5E1',
    fontSize: '12px',
  },
  tdAction: {
    padding: '14px 16px',
  },
  actionBadge: {
    backgroundColor: '#334155',
    color: '#60A5FA',
    padding: '3px 8px',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  tdActor: {
    padding: '14px 16px',
  },
  subtext: {
    fontSize: '11px',
    color: '#94A3B8',
    marginTop: '2px',
  },
  tdResource: {
    padding: '14px 16px',
  },
  subCode: {
    fontSize: '11px',
    color: '#64748B',
    backgroundColor: '#0F172A',
    padding: '2px 4px',
    borderRadius: '3px',
  },
  tdDiff: {
    padding: '14px 16px',
    maxWidth: '300px',
  },
  diffPre: {
    margin: 0,
    fontSize: '11px',
    color: '#A5B4FC',
    backgroundColor: '#0F172A',
    padding: '6px 8px',
    borderRadius: '4px',
    overflowX: 'auto',
    maxHeight: '80px',
  },
};
