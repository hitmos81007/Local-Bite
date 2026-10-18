'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useVendorAuth } from '../../../auth/VendorAuthContext';
import VendorNav from '../../../components/VendorNav';
import { formatPaiseToInr } from '@localbite/shared-types';

export default function VendorMenuPage() {
  const { token } = useVendorAuth();

  const [vendor, setVendor] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      loadData();
    }
  }, [token]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const vendorRes = await fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (vendorRes.ok) {
        const v = await vendorRes.json();
        setVendor(v);

        if (v.outlets && v.outlets.length > 0) {
          const outlet = v.outlets[0];
          const catRes = await fetch(
            `${apiBase}/v1/vendor/catalog/categories?outlet_id=${outlet.id}`,
            {
              headers: { Authorization: `Bearer ${token}` },
            },
          );
          if (catRes.ok) {
            const cats = await catRes.json();
            setCategories(cats);
          }
        }
      }
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleAvailability = async (itemId: string, currentAvailable: boolean) => {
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
        // Update local state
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

  const handleArchive = async (itemId: string, itemName: string) => {
    if (!window.confirm(`Are you sure you want to deactivate "${itemName}"? Historical order records will be preserved.`)) {
      return;
    }

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor/catalog/items/${itemId}/archive`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.ok) {
        // Remove from local list
        setCategories((prev) =>
          prev.map((cat) => ({
            ...cat,
            items: cat.items?.filter((item: any) => item.id !== itemId),
          })),
        );
      }
    } catch {
      // ignore
    }
  };

  const allItems = categories.flatMap((c) => c.items || []);
  const filteredItems = allItems.filter((item) => {
    if (selectedCatId !== 'all' && item.categoryId !== selectedCatId) {
      return false;
    }
    if (search.trim() && !item.name.toLowerCase().includes(search.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <VendorNav>
      <div style={styles.headerRow}>
        <div>
          <h1 style={styles.title}>Menu & Catalog Management</h1>
          <p style={styles.subtitle}>
            Manage your food catalog, dishes, pricing in integer paise, variants, and add-ons.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <Link href="/dashboard/menu/categories" style={styles.secondaryBtn}>
            📁 Manage Categories
          </Link>
          <Link href="/dashboard/menu/items/new" style={styles.primaryBtn}>
            + Add New Dish
          </Link>
        </div>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {/* Filter and Search Bar */}
      <div style={styles.filterBar}>
        <div style={styles.categoryTabs}>
          <button
            onClick={() => setSelectedCatId('all')}
            style={styles.tabBtn(selectedCatId === 'all')}
          >
            All Items ({allItems.length})
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedCatId(c.id)}
              style={styles.tabBtn(selectedCatId === c.id)}
            >
              {c.name} ({c.items?.length || 0})
            </button>
          ))}
        </div>

        <input
          type="text"
          placeholder="🔍 Search dishes by name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={styles.searchInput}
        />
      </div>

      {/* Items Table / Cards */}
      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#59635E' }}>
          Loading menu catalog...
        </div>
      ) : filteredItems.length === 0 ? (
        <div style={styles.emptyState}>
          <p style={{ color: '#59635E', fontSize: '15px' }}>No dishes found matching your selection.</p>
          <Link href="/dashboard/menu/items/new" style={styles.primaryBtn}>
            + Add a Menu Dish
          </Link>
        </div>
      ) : (
        <div style={styles.tableCard}>
          <table style={styles.table}>
            <thead>
              <tr style={styles.thRow}>
                <th style={styles.th}>Dish Name</th>
                <th style={styles.th}>Classification</th>
                <th style={styles.th}>Base Price</th>
                <th style={styles.th}>Customizations</th>
                <th style={styles.th}>Stock Status</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => (
                <tr key={item.id} style={styles.tr}>
                  <td style={styles.td}>
                    <div style={{ fontWeight: 700, color: '#1B2420' }}>{item.name}</div>
                    {item.description && (
                      <div style={{ fontSize: '12px', color: '#6F7873', marginTop: '2px' }}>
                        {item.description}
                      </div>
                    )}
                  </td>

                  <td style={styles.td}>
                    <span style={item.vegKind === 'veg' ? styles.vegBadge : styles.nonVegBadge}>
                      {item.vegKind === 'veg' ? '🟢 VEG' : '🔴 NON-VEG'}
                    </span>
                  </td>

                  <td style={styles.td}>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: '#1B2420' }}>
                      {formatPaiseToInr(item.basePricePaise)}
                    </div>
                  </td>

                  <td style={styles.td}>
                    <span style={styles.customCount}>
                      {item.optionGroups?.length || 0} group(s)
                    </span>
                  </td>

                  <td style={styles.td}>
                    <button
                      onClick={() => handleToggleAvailability(item.id, item.available)}
                      style={styles.toggleBtn(item.available)}
                    >
                      {item.available ? '✓ In Stock' : '✕ Sold Out'}
                    </button>
                  </td>

                  <td style={styles.td}>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <Link
                        href={`/dashboard/menu/items/${item.id}/edit`}
                        style={styles.editBtn}
                      >
                        Edit
                      </Link>
                      <button
                        onClick={() => handleArchive(item.id, item.name)}
                        style={styles.archiveBtn}
                      >
                        Deactivate
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </VendorNav>
  );
}

const styles: Record<string, any> = {
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '24px',
  },
  title: {
    fontSize: '26px',
    fontWeight: 800,
    color: '#1B2420',
    margin: '0 0 6px 0',
  },
  subtitle: {
    fontSize: '14px',
    color: '#59635E',
  },
  primaryBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '14px',
    textDecoration: 'none',
    display: 'inline-block',
  },
  secondaryBtn: {
    backgroundColor: '#FFFFFF',
    color: '#1B2420',
    border: '1px solid #D2CDC6',
    padding: '10px 18px',
    borderRadius: '8px',
    fontWeight: 600,
    fontSize: '14px',
    textDecoration: 'none',
    display: 'inline-block',
  },
  filterBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '16px',
    marginBottom: '20px',
    flexWrap: 'wrap',
  },
  categoryTabs: {
    display: 'flex',
    gap: '8px',
    overflowX: 'auto',
  },
  tabBtn: (active: boolean) => ({
    padding: '8px 16px',
    borderRadius: '8px',
    border: active ? '1px solid #E94B2B' : '1px solid #D2CDC6',
    backgroundColor: active ? '#FFF4EE' : '#FFFFFF',
    color: active ? '#E94B2B' : '#414844',
    fontWeight: active ? 700 : 500,
    fontSize: '13px',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  }),
  searchInput: {
    padding: '8px 14px',
    borderRadius: '8px',
    border: '1px solid #D2CDC6',
    fontSize: '13px',
    width: '240px',
    fontFamily: 'inherit',
  },
  tableCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    border: '1px solid #E8E5DF',
    overflow: 'hidden',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  thRow: {
    backgroundColor: '#FAF8F5',
    borderBottom: '1px solid #E8E5DF',
  },
  th: {
    padding: '12px 16px',
    fontSize: '12px',
    fontWeight: 700,
    color: '#6F7873',
    textTransform: 'uppercase',
  },
  tr: {
    borderBottom: '1px solid #F3EFEA',
  },
  td: {
    padding: '14px 16px',
    fontSize: '13px',
  },
  vegBadge: {
    fontSize: '11px',
    fontWeight: 700,
    color: '#13795B',
  },
  nonVegBadge: {
    fontSize: '11px',
    fontWeight: 700,
    color: '#B42318',
  },
  customCount: {
    fontSize: '12px',
    color: '#59635E',
    backgroundColor: '#F3EFEA',
    padding: '3px 8px',
    borderRadius: '4px',
  },
  toggleBtn: (available: boolean) => ({
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 600,
    border: `1px solid ${available ? '#A6F4C5' : '#FECDCA'}`,
    backgroundColor: available ? '#ECFDF3' : '#FEF3F2',
    color: available ? '#027A48' : '#B42318',
    cursor: 'pointer',
  }),
  editBtn: {
    padding: '6px 12px',
    borderRadius: '6px',
    backgroundColor: '#F3EFEA',
    color: '#1B2420',
    fontSize: '12px',
    fontWeight: 600,
    textDecoration: 'none',
  },
  archiveBtn: {
    padding: '6px 10px',
    borderRadius: '6px',
    backgroundColor: 'transparent',
    border: '1px solid #EDE8E2',
    color: '#B42318',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  emptyState: {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    border: '1px dashed #D2CDC6',
    padding: '48px',
    textAlign: 'center',
  },
  errorBox: {
    backgroundColor: '#FEF3F2',
    color: '#B42318',
    padding: '12px',
    borderRadius: '8px',
    marginBottom: '16px',
    fontSize: '13px',
  },
};
