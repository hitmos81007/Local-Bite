'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../../auth/AdminAuthContext';
import AdminNav from '../../../components/AdminNav';
import {
  SupportTicketDto,
  SupportTicketStatus,
  SupportTicketPriority,
  SupportCategory,
} from '@localbite/shared-types';

export default function SupportOperationsPage() {
  const router = useRouter();
  const { authState, idToken } = useAdminAuth();

  const [tickets, setTickets] = useState<SupportTicketDto[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketDto | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Response inputs
  const [replyMessage, setReplyMessage] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);

  // Resolution modal inputs
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [isResolving, setIsResolving] = useState(false);

  const fetchTickets = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const queryParam = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
      const res = await fetch(`${apiBase}/v1/ops/support/tickets${queryParam}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.tickets || [];
        setTickets(list);
        if (selectedTicket) {
          const updated = list.find((t: SupportTicketDto) => t.id === selectedTicket.id);
          if (updated) setSelectedTicket(updated);
        }
      } else {
        const err = await res.json().catch(() => ({}));
        setActionError(err.message || 'Failed to fetch support tickets');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error fetching tickets');
    } finally {
      setLoading(false);
    }
  }, [idToken, statusFilter, selectedTicket]);

  useEffect(() => {
    if (authState === 'UNAUTHENTICATED') {
      router.push('/login');
    } else if (authState === 'AUTHENTICATED') {
      fetchTickets();
    }
  }, [authState, router, fetchTickets]);

  const handleSelectTicket = async (ticket: SupportTicketDto) => {
    setSelectedTicket(ticket);
    setReplyMessage('');
    setIsInternal(false);
  };

  const handleAssignToMe = async (ticketId: string) => {
    if (!idToken) return;
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/ops/support/tickets/${ticketId}/assign`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
      });
      if (res.ok) {
        setActionSuccess('Ticket assigned to you.');
        fetchTickets();
      } else {
        const err = await res.json();
        setActionError(err.message || 'Failed to assign ticket');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error assigning ticket');
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idToken || !selectedTicket || !replyMessage.trim()) return;
    setIsSubmittingReply(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/ops/support/tickets/${selectedTicket.id}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          body: replyMessage.trim(),
          isInternal,
        }),
      });
      if (res.ok) {
        setReplyMessage('');
        setIsInternal(false);
        setActionSuccess(
          isInternal ? 'Internal staff note recorded.' : 'Response sent to reporter.',
        );
        fetchTickets();
      } else {
        const err = await res.json();
        setActionError(err.message || 'Failed to send message');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error');
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleResolveTicket = async () => {
    if (!idToken || !selectedTicket || !resolutionNotes.trim()) return;
    setIsResolving(true);
    setActionError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/ops/support/tickets/${selectedTicket.id}/resolve`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          resolutionNotes: resolutionNotes.trim(),
        }),
      });
      if (res.ok) {
        setShowResolveModal(false);
        setResolutionNotes('');
        setActionSuccess(`Ticket ${selectedTicket.id} marked as RESOLVED.`);
        fetchTickets();
      } else {
        const err = await res.json();
        setActionError(err.message || 'Failed to resolve ticket');
      }
    } catch (err: any) {
      setActionError(err.message || 'Network error');
    } finally {
      setIsResolving(false);
    }
  };

  return (
    <div style={styles.container}>
      <AdminNav />

      <main style={styles.main}>
        <div style={styles.headerRow}>
          <div>
            <h2 style={styles.pageTitle}>Unified Customer, Vendor & Rider Support Desk</h2>
            <p style={styles.pageSub}>
              Triage complaints, record internal investigation notes, escalate order anomalies and
              resolve partner inquiries.
            </p>
          </div>
          <button onClick={fetchTickets} style={styles.refreshBtn}>
            ↻ Refresh Desk
          </button>
        </div>

        {actionError && <div style={styles.errorBanner}>{actionError}</div>}
        {actionSuccess && <div style={styles.successBanner}>{actionSuccess}</div>}

        {/* Filter Bar */}
        <div style={styles.filterBar}>
          {['ALL', 'OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED', 'CLOSED'].map(
            (status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                style={{
                  ...styles.filterBtn,
                  backgroundColor: statusFilter === status ? '#E23744' : '#1E293B',
                  color: statusFilter === status ? '#FFFFFF' : '#94A3B8',
                  fontWeight: statusFilter === status ? 700 : 500,
                }}
              >
                {status.replace(/_/g, ' ')}
              </button>
            ),
          )}
        </div>

        {/* Split View: List on left, Conversation/Action on right */}
        <div style={styles.splitGrid}>
          {/* Ticket List */}
          <div style={styles.ticketListCol}>
            {loading ? (
              <div style={styles.subtleText}>Loading support tickets...</div>
            ) : tickets.length === 0 ? (
              <div style={styles.emptyBox}>No support tickets found matching current filters.</div>
            ) : (
              tickets.map((t) => {
                const isSelected = selectedTicket?.id === t.id;
                const isCritical =
                  t.priority === SupportTicketPriority.CRITICAL ||
                  t.priority === SupportTicketPriority.HIGH;
                return (
                  <div
                    key={t.id}
                    onClick={() => handleSelectTicket(t)}
                    style={{
                      ...styles.ticketCard,
                      borderLeft: isCritical ? '4px solid #EF4444' : '4px solid #3B82F6',
                      backgroundColor: isSelected ? '#1E293B' : '#0F172A',
                    }}
                  >
                    <div style={styles.ticketCardHeader}>
                      <span style={styles.ticketCategoryBadge}>
                        {t.category.replace(/_/g, ' ')}
                      </span>
                      <span
                        style={{
                          ...styles.priorityBadge,
                          color: isCritical ? '#EF4444' : '#38BDF8',
                          borderColor: isCritical ? '#EF4444' : '#38BDF8',
                        }}
                      >
                        {t.priority}
                      </span>
                    </div>
                    <div style={styles.ticketDescPreview}>
                      {t.messages && t.messages[0]?.body
                        ? t.messages[0].body
                        : 'Customer/Partner Inquiry'}
                    </div>
                    <div style={styles.ticketMetaRow}>
                      <span>
                        Status: <strong>{t.status}</strong>
                      </span>
                      {t.orderId && (
                        <span>
                          Order: <code>{t.orderId.slice(0, 8)}</code>
                        </span>
                      )}
                      <span>{new Date(t.createdAt).toLocaleTimeString()}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Ticket Detail & Action Column */}
          <div style={styles.ticketDetailCol}>
            {selectedTicket ? (
              <div style={styles.detailWrapper}>
                <div style={styles.detailHeader}>
                  <div>
                    <h3 style={styles.detailTitle}>
                      Ticket #{selectedTicket.id.slice(0, 8)} •{' '}
                      {selectedTicket.category.replace(/_/g, ' ')}
                    </h3>
                    <div style={styles.detailSub}>
                      Priority:{' '}
                      <strong style={{ color: '#EF4444' }}>{selectedTicket.priority}</strong> |
                      Status: <strong>{selectedTicket.status}</strong> | Created:{' '}
                      {new Date(selectedTicket.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => handleAssignToMe(selectedTicket.id)}
                      style={styles.assignBtn}
                    >
                      Assign to Me
                    </button>
                    {selectedTicket.status !== SupportTicketStatus.RESOLVED &&
                      selectedTicket.status !== SupportTicketStatus.CLOSED && (
                        <button onClick={() => setShowResolveModal(true)} style={styles.resolveBtn}>
                          ✓ Resolve Ticket
                        </button>
                      )}
                  </div>
                </div>

                {/* Complaint Summary */}
                <div style={styles.complaintBox}>
                  <strong>Reporter Description:</strong>
                  <p style={{ margin: '8px 0 0 0', color: '#E2E8F0' }}>
                    {selectedTicket.messages && selectedTicket.messages[0]?.body
                      ? selectedTicket.messages[0].body
                      : 'No description provided'}
                  </p>
                  {selectedTicket.resolutionNotes && (
                    <div style={styles.resolvedNotice}>
                      <strong>Resolution Notes:</strong> {selectedTicket.resolutionNotes}
                    </div>
                  )}
                </div>

                {/* Conversation History */}
                <div style={styles.threadContainer}>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#94A3B8' }}>
                    Activity & Communication Thread ({selectedTicket.messages?.length || 0})
                  </h4>
                  {!selectedTicket.messages || selectedTicket.messages.length === 0 ? (
                    <div style={styles.emptyThread}>No messages or notes recorded yet.</div>
                  ) : (
                    selectedTicket.messages.map((m) => (
                      <div
                        key={m.id}
                        style={{
                          ...styles.messageBubble,
                          backgroundColor: m.isInternal ? '#312E81' : '#1E293B',
                          border: m.isInternal ? '1px dashed #6366F1' : '1px solid #334155',
                        }}
                      >
                        <div style={styles.messageHeader}>
                          <span
                            style={{ fontWeight: 600, color: m.isInternal ? '#A5B4FC' : '#F8FAFC' }}
                          >
                            {m.senderName || 'Staff Member'}{' '}
                            {m.isInternal && '🔒 [INTERNAL NOTE - STAFF ONLY]'}
                          </span>
                          <span style={{ fontSize: '11px', color: '#94A3B8' }}>
                            {new Date(m.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <div style={{ marginTop: '6px', color: '#CBD5E1', fontSize: '13px' }}>
                          {m.body}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Reply / Add Note Form */}
                <form onSubmit={handleSendReply} style={styles.replyForm}>
                  <div style={styles.noteToggleRow}>
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isInternal}
                        onChange={(e) => setIsInternal(e.target.checked)}
                      />
                      <span
                        style={{
                          color: isInternal ? '#A5B4FC' : '#94A3B8',
                          fontSize: '13px',
                          fontWeight: 600,
                        }}
                      >
                        🔒 Internal Staff Note (Invisible to Customer / Partner)
                      </span>
                    </label>
                  </div>
                  <textarea
                    rows={3}
                    placeholder={
                      isInternal
                        ? 'Enter private investigation notes, escalation context, or ledger cross-check details...'
                        : 'Enter public response sent directly to the reporter...'
                    }
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    style={styles.replyTextarea}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                    <button
                      type="submit"
                      disabled={isSubmittingReply || !replyMessage.trim()}
                      style={styles.submitReplyBtn}
                    >
                      {isSubmittingReply
                        ? 'Recording...'
                        : isInternal
                          ? 'Save Internal Note'
                          : 'Send Public Reply'}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div style={styles.noSelectedBox}>
                Select a ticket from the left queue to view details, inspect context and record
                responses.
              </div>
            )}
          </div>
        </div>

        {/* Resolution Modal */}
        {showResolveModal && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalBox}>
              <h3 style={{ margin: '0 0 12px 0', color: '#F8FAFC' }}>Resolve Support Ticket</h3>
              <p style={{ fontSize: '13px', color: '#94A3B8', margin: '0 0 16px 0' }}>
                Document the final resolution reason and any action taken (e.g., refund proposed,
                partner contacted, order re-verified).
              </p>
              <textarea
                rows={4}
                placeholder="Enter mandatory resolution notes and reason..."
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                style={styles.modalTextarea}
              />
              <div style={styles.modalBtnRow}>
                <button
                  type="button"
                  onClick={() => setShowResolveModal(false)}
                  style={styles.cancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isResolving || !resolutionNotes.trim()}
                  onClick={handleResolveTicket}
                  style={styles.confirmResolveBtn}
                >
                  {isResolving ? 'Resolving...' : 'Confirm Resolution'}
                </button>
              </div>
            </div>
          </div>
        )}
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
    maxWidth: '1440px',
    margin: '0 auto',
  },
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  },
  pageTitle: {
    fontSize: '22px',
    fontWeight: 700,
    margin: 0,
    color: '#F8FAFC',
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
    marginBottom: '16px',
    fontSize: '13px',
  },
  successBanner: {
    backgroundColor: '#064E3B',
    color: '#6EE7B7',
    border: '1px solid #047857',
    padding: '12px 16px',
    borderRadius: '6px',
    marginBottom: '16px',
    fontSize: '13px',
  },
  filterBar: {
    display: 'flex',
    gap: '8px',
    marginBottom: '20px',
    overflowX: 'auto',
  },
  filterBtn: {
    border: 'none',
    padding: '8px 14px',
    borderRadius: '6px',
    fontSize: '12px',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  splitGrid: {
    display: 'grid',
    gridTemplateColumns: '420px 1fr',
    gap: '24px',
    alignItems: 'start',
  },
  ticketListCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    maxHeight: 'calc(100vh - 240px)',
    overflowY: 'auto',
  },
  ticketCard: {
    padding: '16px',
    borderRadius: '8px',
    border: '1px solid #1E293B',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  ticketCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  ticketCategoryBadge: {
    fontSize: '12px',
    fontWeight: 700,
    color: '#F8FAFC',
  },
  priorityBadge: {
    fontSize: '10px',
    fontWeight: 700,
    padding: '2px 6px',
    borderRadius: '4px',
    border: '1px solid',
  },
  ticketDescPreview: {
    fontSize: '13px',
    color: '#CBD5E1',
    lineHeight: '1.4',
    marginBottom: '8px',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  ticketMetaRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '11px',
    color: '#64748B',
  },
  ticketDetailCol: {
    backgroundColor: '#0F172A',
    border: '1px solid #1E293B',
    borderRadius: '8px',
    padding: '24px',
    minHeight: '600px',
  },
  detailWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  detailHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottom: '1px solid #1E293B',
    paddingBottom: '16px',
  },
  detailTitle: {
    margin: 0,
    fontSize: '18px',
    color: '#F8FAFC',
  },
  detailSub: {
    fontSize: '12px',
    color: '#94A3B8',
    marginTop: '4px',
  },
  assignBtn: {
    backgroundColor: '#334155',
    color: '#F8FAFC',
    border: 'none',
    padding: '8px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  resolveBtn: {
    backgroundColor: '#059669',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 14px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  complaintBox: {
    backgroundColor: '#1E293B',
    padding: '16px',
    borderRadius: '6px',
    border: '1px solid #334155',
  },
  resolvedNotice: {
    marginTop: '12px',
    paddingTop: '8px',
    borderTop: '1px solid #334155',
    fontSize: '12px',
    color: '#34D399',
  },
  threadContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    maxHeight: '320px',
    overflowY: 'auto',
    paddingRight: '8px',
  },
  messageBubble: {
    padding: '12px',
    borderRadius: '6px',
  },
  messageHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '12px',
  },
  replyForm: {
    borderTop: '1px solid #1E293B',
    paddingTop: '16px',
  },
  noteToggleRow: {
    marginBottom: '8px',
  },
  replyTextarea: {
    width: '100%',
    backgroundColor: '#020617',
    border: '1px solid #334155',
    borderRadius: '6px',
    color: '#F8FAFC',
    padding: '10px',
    fontSize: '13px',
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  },
  submitReplyBtn: {
    backgroundColor: '#E23744',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  noSelectedBox: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '400px',
    color: '#64748B',
    fontSize: '14px',
  },
  subtleText: {
    color: '#94A3B8',
    padding: '24px',
    textAlign: 'center',
  },
  emptyBox: {
    backgroundColor: '#0F172A',
    padding: '24px',
    borderRadius: '8px',
    color: '#94A3B8',
    textAlign: 'center',
    fontSize: '13px',
  },
  emptyThread: {
    color: '#64748B',
    fontSize: '13px',
    fontStyle: 'italic',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modalBox: {
    backgroundColor: '#0F172A',
    border: '1px solid #334155',
    borderRadius: '8px',
    padding: '24px',
    width: '480px',
    maxWidth: '90vw',
  },
  modalTextarea: {
    width: '100%',
    backgroundColor: '#020617',
    border: '1px solid #334155',
    borderRadius: '6px',
    color: '#F8FAFC',
    padding: '10px',
    fontSize: '13px',
    boxSizing: 'border-box',
    marginBottom: '16px',
  },
  modalBtnRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
  },
  cancelBtn: {
    backgroundColor: '#334155',
    color: '#F8FAFC',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
  },
  confirmResolveBtn: {
    backgroundColor: '#059669',
    color: '#FFFFFF',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 700,
  },
};
