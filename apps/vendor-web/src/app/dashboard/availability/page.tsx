'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useVendorAuth } from '../../../auth/VendorAuthContext';
import VendorNav from '../../../components/VendorNav';

export default function VendorAvailabilityPage() {
  const { token } = useVendorAuth();

  const [vendor, setVendor] = useState<any>(null);
  const [outlet, setOutlet] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Pause modal / states
  const [isPauseModalOpen, setIsPauseModalOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState<string>('RUSH');
  const [pauseDurationMinutes, setPauseDurationMinutes] = useState<number>(30);
  const [isUpdatingPause, setIsUpdatingPause] = useState(false);

  // Filter for items
  const [searchTerm, setSearchTerm] = useState('');

  const loadData = useCallback(async () => {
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
      setVendor(v);

      if (v.outlets && v.outlets.length > 0) {
        const primaryOutlet = v.outlets[0];
        setOutlet(primaryOutlet);

        const catRes = await fetch(
          `${apiBase}/v1/vendor/catalog/categories?outlet_id=${primaryOutlet.id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );

        if (catRes.ok) {
          const cats = await catRes.json();
          setCategories(cats);
        }
      }
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle stall pause / unpause
  const handleToggleStallPause = async (shouldPause: boolean) => {
    if (!outlet) return;

    if (shouldPause) {
      setIsPauseModalOpen(true);
      return;
    }

    // Direct unpause (Resume operations)
    setIsUpdatingPause(true);
    setError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor/outlets/${outlet.id}/pause`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          is_paused: false,
          pause_reason: null,
          resumes_at: null,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to resume stall');
      }

      setOutlet({ ...outlet, isPaused: false, pauseReason: null, resumesAt: null });
      setSuccessMsg('Stall is LIVE and now accepting incoming customer orders!');
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsUpdatingPause(false);
    }
  };

  const handleConfirmPause = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outlet) return;

    setIsUpdatingPause(true);
    setError(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const resumesAt =
        pauseDurationMinutes > 0
          ? new Date(Date.now() + pauseDurationMinutes * 60000).toISOString()
          : undefined;

      const res = await fetch(`${apiBase}/v1/vendor/outlets/${outlet.id}/pause`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          is_paused: true,
          pause_reason: pauseReason,
          resumes_at: resumesAt,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to pause stall');
      }

      setOutlet({
        ...outlet,
        isPaused: true,
        pauseReason,
        resumesAt,
      });

      setIsPauseModalOpen(false);
      setSuccessMsg(
        `Stall paused (${pauseReason}). New orders temporarily halted until ${
          resumesAt ? new Date(resumesAt).toLocaleTimeString() : 'manually resumed'
        }.`,
      );
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsUpdatingPause(false);
    }
  };

  // Fast Sold-Out switch for an item
  const handleToggleItemAvailability = async (itemId: string, currentAvailable: boolean) => {
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor/catalog/items/${itemId}/availability`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ available: !currentAvailable }),
      });

      if (res.ok) {
        setCategories((prev) =>
          prev.map((cat) => ({
            ...cat,
            items: cat.items?.map((item: any) =>
              item.id === itemId ? { ...item, available: !currentAvailable } : item,
            ),
          })),
        );
      }
    } catch {
      // ignore
    }
  };

  const allItems = categories.flatMap((c) => c.items || []);
  const filteredCategories = categories.map((cat) => ({
    ...cat,
    items: cat.items?.filter((item: any) =>
      searchTerm.trim()
        ? item.name.toLowerCase().includes(searchTerm.trim().toLowerCase())
        : true,
    ),
  }));

  const activeOutletStatus = outlet
    ? {
        name: outlet.name || 'Primary Outlet',
        isPaused: Boolean(outlet.isPaused),
        isActive: Boolean(outlet.isActive),
      }
    : null;

  return (
    <VendorNav activeOutletStatus={activeOutletStatus}>
      <div style={styles.headerRow}>
        <div>
          <h1 style={styles.title}>Live Stall & Inventory Availability</h1>
          <p style={styles.subtitle}>
            One-touch operational controls. Pause order intake during rush hours or mark items sold out instantly.
          </p>
        </div>
      </div>

      {error && <div style={styles.alertError}>{error}</div>}
      {successMsg && <div style={styles.alertSuccess}>{successMsg}</div>}

      {isLoading ? (
        <div style={styles.loadingBox}>Loading availability control panel...</div>
      ) : !outlet ? (
        <div style={styles.emptyCard}>
          <h3>No Outlet Found</h3>
          <p>Please configure your stall outlet in Onboarding or Outlets.</p>
        </div>
      ) : (
        <div style={styles.container}>
          {/* Top Panel: Stall Pause Control */}
          <section
            style={{
              ...styles.stallStatusCard,
              borderColor: outlet.isPaused ? '#FCA5A5' : '#86EFAC',
              backgroundColor: outlet.isPaused ? '#FFF5F5' : '#F4FBF7',
            }}
          >
            <div style={styles.statusLeft}>
              <div style={styles.statusIndicator(outlet.isPaused)}>
                <span style={styles.pulsingDot(outlet.isPaused)}></span>
                <span style={styles.statusText(outlet.isPaused)}>
                  {outlet.isPaused ? 'STALL PAUSED' : 'STALL OPEN & TAKING ORDERS'}
                </span>
              </div>

              <h2 style={styles.stallName}>
                {outlet.name} ({outlet.outletType || 'FIXED_STALL'})
              </h2>

              <p style={styles.stallMeta}>
                {outlet.isPaused ? (
                  <>
                    Paused for: <strong>{outlet.pauseReason || 'Operational break'}</strong>
                    {outlet.resumesAt && (
                      <>
                        {' '}
                        • Scheduled resume at:{' '}
                        <strong>{new Date(outlet.resumesAt).toLocaleTimeString()}</strong>
                      </>
                    )}
                  </>
                ) : (
                  'Accepting delivery orders. Riders will be dispatched automatically upon order placement.'
                )}
              </p>
            </div>

            <div style={styles.statusRight}>
              {outlet.isPaused ? (
                <button
                  onClick={() => handleToggleStallPause(false)}
                  disabled={isUpdatingPause}
                  style={styles.resumeBtn}
                >
                  ▶ Resume Taking Orders
                </button>
              ) : (
                <button
                  onClick={() => handleToggleStallPause(true)}
                  disabled={isUpdatingPause}
                  style={styles.pauseBtn}
                >
                  ⏸ Pause Orders Temporarily
                </button>
              )}
            </div>
          </section>

          {/* Quick Item Sold-Out Switchboard */}
          <section style={styles.card}>
            <div style={styles.switchboardHeader}>
              <div>
                <h2 style={styles.sectionTitle}>Dish Sold-Out Switchboard</h2>
                <p style={styles.sectionSub}>
                  Toggle dish availability in real-time. Changes reflect immediately on customer apps.
                </p>
              </div>

              <input
                type="text"
                placeholder="🔍 Search dish..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={styles.searchInput}
              />
            </div>

            {allItems.length === 0 ? (
              <div style={styles.emptyItemsBox}>
                No menu items found. <Link href="/dashboard/menu/items/new" style={{ color: '#E94B2B' }}>Add dishes</Link> to manage live availability.
              </div>
            ) : (
              <div style={styles.categoriesStack}>
                {filteredCategories.map((cat) => {
                  if (!cat.items || cat.items.length === 0) return null;
                  return (
                    <div key={cat.id} style={styles.categoryBlock}>
                      <h3 style={styles.categoryHeading}>
                        {cat.name} ({cat.items.length})
                      </h3>

                      <div style={styles.itemGrid}>
                        {cat.items.map((item: any) => {
                          const isAvailable = Boolean(item.available);
                          return (
                            <div
                              key={item.id}
                              style={{
                                ...styles.itemToggleCard,
                                borderColor: isAvailable ? '#E2E8E5' : '#FCA5A5',
                                backgroundColor: isAvailable ? '#FFFFFF' : '#FFF5F5',
                              }}
                            >
                              <div style={{ flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontSize: '11px' }}>
                                    {item.vegKind === 'VEG'
                                      ? '🟢'
                                      : item.vegKind === 'NON_VEG'
                                      ? '🔴'
                                      : '🌱'}
                                  </span>
                                  <strong style={styles.itemTitle}>{item.name}</strong>
                                </div>
                                <span style={styles.itemPrice}>
                                  ₹{(Number(item.basePricePaise) / 100).toFixed(0)}
                                </span>
                              </div>

                              <button
                                onClick={() =>
                                  handleToggleItemAvailability(item.id, isAvailable)
                                }
                                style={{
                                  ...styles.toggleBtn,
                                  backgroundColor: isAvailable ? '#DCFCE7' : '#FEE2E2',
                                  color: isAvailable ? '#166534' : '#991B1B',
                                  borderColor: isAvailable ? '#86EFAC' : '#FCA5A5',
                                }}
                              >
                                {isAvailable ? '✓ In Stock' : '✕ Sold Out'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Stall Pause Modal */}
      {isPauseModalOpen && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>Pause Order Intake</h2>
              <button onClick={() => setIsPauseModalOpen(false)} style={styles.closeBtn}>
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmPause} style={styles.modalBody}>
              <p style={{ fontSize: '13px', color: '#59635E', margin: '0 0 16px' }}>
                Temporarily hide your stall from customer checkout to manage kitchen load or take a quick break.
              </p>

              <div style={styles.formGroup}>
                <label style={styles.label}>Select Reason</label>
                <select
                  value={pauseReason}
                  onChange={(e) => setPauseReason(e.target.value)}
                  style={styles.select}
                >
                  <option value="RUSH">🔥 Heavy Kitchen Rush / Long Wait Time</option>
                  <option value="RAIN">🌧️ Sudden Monsoon Rain / Water-Logging</option>
                  <option value="INVENTORY_OUT">📦 Raw Materials / Gas Depleted</option>
                  <option value="CLOSING_EARLY">🚪 Stall Closing Early Today</option>
                  <option value="STAFF_BREAK">☕ Short Staff / Meal Break</option>
                </select>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Auto-Resume Duration</label>
                <div style={styles.presetButtons}>
                  {[
                    { label: '15 Mins', val: 15 },
                    { label: '30 Mins', val: 30 },
                    { label: '45 Mins', val: 45 },
                    { label: '60 Mins', val: 60 },
                    { label: 'Manual Resume', val: 0 },
                  ].map((preset) => (
                    <button
                      key={preset.val}
                      type="button"
                      onClick={() => setPauseDurationMinutes(preset.val)}
                      style={{
                        ...styles.presetBtn,
                        backgroundColor:
                          pauseDurationMinutes === preset.val ? '#1B2420' : '#F0F4F2',
                        color: pauseDurationMinutes === preset.val ? '#FFFFFF' : '#1B2420',
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={() => setIsPauseModalOpen(false)}
                  style={styles.cancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingPause}
                  style={styles.confirmPauseBtn}
                >
                  {isUpdatingPause ? 'Pausing...' : 'Confirm Pause'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </VendorNav>
  );
}

const styles: Record<string, any> = {
  headerRow: {
    marginBottom: '20px',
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
    marginBottom: '16px',
  },
  alertSuccess: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '16px',
  },
  loadingBox: {
    textAlign: 'center',
    padding: '60px 0',
    color: '#59635E',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '40px',
    textAlign: 'center',
  },
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  stallStatusCard: {
    borderRadius: '16px',
    padding: '24px',
    border: '2px solid',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '16px',
  },
  statusLeft: {
    flex: 1,
    minWidth: '280px',
  },
  statusIndicator: (isPaused: boolean) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: isPaused ? '#FEE2E2' : '#DCFCE7',
    padding: '4px 10px',
    borderRadius: '20px',
    marginBottom: '10px',
  }),
  pulsingDot: (isPaused: boolean) => ({
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: isPaused ? '#DC2626' : '#16A34A',
  }),
  statusText: (isPaused: boolean) => ({
    fontSize: '11px',
    fontWeight: 800,
    color: isPaused ? '#991B1B' : '#166534',
    letterSpacing: '0.5px',
  }),
  stallName: {
    fontSize: '20px',
    fontWeight: 800,
    color: '#1B2420',
    margin: '0 0 6px',
  },
  stallMeta: {
    fontSize: '13px',
    color: '#59635E',
    margin: 0,
  },
  statusRight: {
    display: 'flex',
    alignItems: 'center',
  },
  resumeBtn: {
    backgroundColor: '#16A34A',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '10px',
    padding: '12px 24px',
    fontSize: '14px',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(22, 163, 74, 0.3)',
  },
  pauseBtn: {
    backgroundColor: '#DC2626',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '10px',
    padding: '12px 24px',
    fontSize: '14px',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(220, 38, 38, 0.3)',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '24px',
    border: '1px solid #E2E8E5',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
  },
  switchboardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
    flexWrap: 'wrap',
    gap: '12px',
  },
  sectionTitle: {
    fontSize: '18px',
    fontWeight: 700,
    color: '#1B2420',
    margin: '0 0 4px',
  },
  sectionSub: {
    fontSize: '13px',
    color: '#59635E',
    margin: 0,
  },
  searchInput: {
    padding: '8px 14px',
    borderRadius: '8px',
    border: '1px solid #D2D9D5',
    fontSize: '13px',
    outline: 'none',
    width: '220px',
  },
  emptyItemsBox: {
    textAlign: 'center',
    padding: '40px',
    color: '#8A948F',
    fontSize: '14px',
  },
  categoriesStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  categoryBlock: {},
  categoryHeading: {
    fontSize: '15px',
    fontWeight: 700,
    color: '#1B2420',
    margin: '0 0 12px',
    borderBottom: '1px solid #F0F4F2',
    paddingBottom: '8px',
  },
  itemGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: '12px',
  },
  itemToggleCard: {
    borderRadius: '10px',
    padding: '12px 14px',
    border: '1px solid',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '10px',
  },
  itemTitle: {
    fontSize: '13px',
    fontWeight: 700,
    color: '#1B2420',
  },
  itemPrice: {
    fontSize: '12px',
    color: '#59635E',
    fontWeight: 600,
    display: 'block',
    marginTop: '2px',
  },
  toggleBtn: {
    padding: '6px 12px',
    borderRadius: '20px',
    border: '1px solid',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
    minWidth: '85px',
    textAlign: 'center',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: '20px',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    width: '100%',
    maxWidth: '460px',
    overflow: 'hidden',
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
  },
  modalHeader: {
    padding: '18px 24px',
    borderBottom: '1px solid #E2E8E5',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: '18px',
    fontWeight: 700,
    color: '#1B2420',
    margin: 0,
  },
  closeBtn: {
    backgroundColor: 'transparent',
    border: 'none',
    fontSize: '18px',
    color: '#8A948F',
    cursor: 'pointer',
  },
  modalBody: {
    padding: '24px',
  },
  formGroup: {
    marginBottom: '18px',
  },
  label: {
    display: 'block',
    fontSize: '13px',
    fontWeight: 700,
    color: '#1B2420',
    marginBottom: '8px',
  },
  select: {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid #D2D9D5',
    fontSize: '14px',
    outline: 'none',
    backgroundColor: '#FFFFFF',
  },
  presetButtons: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
  },
  presetBtn: {
    padding: '8px 12px',
    borderRadius: '8px',
    border: 'none',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '24px',
  },
  cancelBtn: {
    backgroundColor: '#F0F4F2',
    color: '#59635E',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 16px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  confirmPauseBtn: {
    backgroundColor: '#DC2626',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 20px',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
  },
};
