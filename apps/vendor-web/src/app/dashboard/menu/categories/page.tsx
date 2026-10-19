'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useVendorAuth } from '../../../../auth/VendorAuthContext';
import VendorNav from '../../../../components/VendorNav';

interface MenuCategoryItem {
  id: string;
  name: string;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
  items?: any[];
}

export default function VendorCategoriesPage() {
  const { token } = useVendorAuth();

  const [categories, setCategories] = useState<MenuCategoryItem[]>([]);
  const [outletId, setOutletId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<MenuCategoryItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadCategories = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError(null);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const vendorRes = await fetch(`${apiBase}/v1/vendor-onboarding/draft`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!vendorRes.ok) throw new Error('Failed to load merchant profile');
      const vendorData = await vendorRes.json();

      if (vendorData.outlets && vendorData.outlets.length > 0) {
        const primaryOutlet = vendorData.outlets[0];
        setOutletId(primaryOutlet.id);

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
    loadCategories();
  }, [loadCategories]);

  const handleOpenAdd = () => {
    setEditingCategory(null);
    setName('');
    setDescription('');
    setSortOrder(categories.length);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (cat: MenuCategoryItem) => {
    setEditingCategory(cat);
    setName(cat.name);
    setDescription(cat.description || '');
    setSortOrder(cat.sortOrder);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outletId || !name.trim()) return;

    setIsSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

      if (editingCategory) {
        // Update existing category
        const res = await fetch(`${apiBase}/v1/vendor/catalog/categories/${editingCategory.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim() || undefined,
            sortOrder: Number(sortOrder) || 0,
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to update category');
        }

        setSuccessMsg(`Category "${name}" updated successfully.`);
      } else {
        // Create new category
        const res = await fetch(`${apiBase}/v1/vendor/catalog/categories`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            outletId,
            name: name.trim(),
            description: description.trim() || undefined,
            sortOrder: Number(sortOrder) || 0,
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to create category');
        }

        setSuccessMsg(`Category "${name}" created successfully.`);
      }

      setIsModalOpen(false);
      loadCategories();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (cat: MenuCategoryItem) => {
    if (!window.confirm(`Are you sure you want to deactivate category "${cat.name}"?`)) {
      return;
    }

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor/catalog/categories/${cat.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to deactivate category');
      }

      setSuccessMsg(`Category "${cat.name}" deactivated.`);
      loadCategories();
    } catch (err: unknown) {
      setError((err as Error).message);
    }
  };

  return (
    <VendorNav>
      <div style={styles.headerRow}>
        <div>
          <div style={styles.breadcrumb}>
            <Link href="/dashboard/menu" style={styles.breadcrumbLink}>
              Menu & Catalog
            </Link>{' '}
            / <span>Categories</span>
          </div>
          <h1 style={styles.title}>Menu Categories</h1>
          <p style={styles.subtitle}>
            Organize dishes into customer-facing sections (e.g. Samosas, Chaats, Beverages, Evening
            Combos).
          </p>
        </div>

        <button onClick={handleOpenAdd} style={styles.primaryBtn}>
          + Create Category
        </button>
      </div>

      {error && <div style={styles.alertError}>{error}</div>}
      {successMsg && <div style={styles.alertSuccess}>{successMsg}</div>}

      {isLoading ? (
        <div style={styles.loadingBox}>Loading categories...</div>
      ) : categories.length === 0 ? (
        <div style={styles.emptyCard}>
          <div style={{ fontSize: '40px', marginBottom: '12px' }}>📁</div>
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#1B2420' }}>
            No categories defined yet
          </h3>
          <p
            style={{
              color: '#59635E',
              fontSize: '14px',
              maxWidth: '420px',
              margin: '8px auto 20px',
            }}
          >
            Categories help customers navigate your menu quickly during peak lunchtime and evening
            rush hours.
          </p>
          <button onClick={handleOpenAdd} style={styles.primaryBtn}>
            + Add Your First Category
          </button>
        </div>
      ) : (
        <div style={styles.grid}>
          {categories.map((cat, idx) => (
            <div key={cat.id} style={styles.categoryCard}>
              <div style={styles.cardHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={styles.orderBadge}>#{cat.sortOrder ?? idx + 1}</span>
                  <h3 style={styles.cardTitle}>{cat.name}</h3>
                </div>
                <span style={cat.isActive ? styles.activeTag : styles.inactiveTag}>
                  {cat.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              {cat.description && <p style={styles.cardDesc}>{cat.description}</p>}

              <div style={styles.cardFooter}>
                <span style={styles.itemCount}>
                  🍲 {cat.items?.length || 0} {cat.items?.length === 1 ? 'dish' : 'dishes'}
                </span>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={() => handleOpenEdit(cat)} style={styles.editBtn}>
                    Edit
                  </button>
                  <button onClick={() => handleDelete(cat)} style={styles.deleteBtn}>
                    Deactivate
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>
                {editingCategory
                  ? `Edit Category: ${editingCategory.name}`
                  : 'Create Menu Category'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} style={styles.closeBtn}>
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} style={styles.modalForm}>
              <div style={styles.formGroup}>
                <label style={styles.label}>
                  Category Name <span style={{ color: '#DC2626' }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Samosas & Kachoris"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Description (Optional)</label>
                <textarea
                  rows={3}
                  placeholder="e.g. Freshly fried hot crispy samosas served with tangy tamarind chutney"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  style={styles.textarea}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Display Sort Order</label>
                <input
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                  style={styles.input}
                />
                <span style={styles.hint}>Lower numbers appear first on customer menus.</span>
              </div>

              <div style={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  style={styles.cancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={styles.submitBtn(isSubmitting)}
                >
                  {isSubmitting
                    ? 'Saving...'
                    : editingCategory
                      ? 'Save Changes'
                      : 'Create Category'}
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
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '24px',
    flexWrap: 'wrap',
    gap: '16px',
  },
  breadcrumb: {
    fontSize: '13px',
    color: '#8A948F',
    marginBottom: '6px',
  },
  breadcrumbLink: {
    color: '#E94B2B',
    textDecoration: 'none',
    fontWeight: 600,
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
  primaryBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '10px',
    padding: '12px 20px',
    fontWeight: 700,
    fontSize: '14px',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(233, 75, 43, 0.25)',
  },
  alertError: {
    backgroundColor: '#FEE2E2',
    color: '#991B1B',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
    border: '1px solid #F87171',
  },
  alertSuccess: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
    border: '1px solid #86EFAC',
  },
  loadingBox: {
    textAlign: 'center',
    padding: '60px 0',
    color: '#59635E',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '60px 24px',
    textAlign: 'center',
    border: '1px dashed #D2D9D5',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
    gap: '20px',
  },
  categoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '14px',
    padding: '20px',
    border: '1px solid #E2E8E5',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '10px',
  },
  orderBadge: {
    backgroundColor: '#F0F4F2',
    color: '#59635E',
    padding: '2px 8px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 700,
  },
  cardTitle: {
    fontSize: '17px',
    fontWeight: 700,
    color: '#1B2420',
    margin: 0,
  },
  activeTag: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
    fontSize: '11px',
    fontWeight: 700,
    padding: '3px 8px',
    borderRadius: '20px',
  },
  inactiveTag: {
    backgroundColor: '#FEE2E2',
    color: '#991B1B',
    fontSize: '11px',
    fontWeight: 700,
    padding: '3px 8px',
    borderRadius: '20px',
  },
  cardDesc: {
    fontSize: '13px',
    color: '#59635E',
    margin: '0 0 16px',
    lineHeight: 1.5,
  },
  cardFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTop: '1px solid #F0F4F2',
    paddingTop: '14px',
    marginTop: '10px',
  },
  itemCount: {
    fontSize: '13px',
    color: '#59635E',
    fontWeight: 600,
  },
  editBtn: {
    backgroundColor: '#F0F4F2',
    color: '#1B2420',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  deleteBtn: {
    backgroundColor: '#FFF1F2',
    color: '#BE123C',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '6px',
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
    maxWidth: '500px',
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
    overflow: 'hidden',
  },
  modalHeader: {
    padding: '20px 24px',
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
  modalForm: {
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
    marginBottom: '6px',
  },
  input: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid #D2D9D5',
    fontSize: '14px',
    outline: 'none',
    boxSizing: 'border-box',
  },
  textarea: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid #D2D9D5',
    fontSize: '14px',
    outline: 'none',
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  },
  hint: {
    display: 'block',
    fontSize: '12px',
    color: '#8A948F',
    marginTop: '4px',
  },
  modalActions: {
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
    padding: '10px 18px',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  submitBtn: (isSubmitting: boolean) => ({
    backgroundColor: isSubmitting ? '#9CA3AF' : '#E94B2B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 20px',
    fontSize: '14px',
    fontWeight: 700,
    cursor: isSubmitting ? 'not-allowed' : 'pointer',
  }),
};
