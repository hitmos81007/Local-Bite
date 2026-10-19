'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useVendorAuth } from '../../../../../../auth/VendorAuthContext';
import VendorNav from '../../../../../../components/VendorNav';

interface Option {
  id: string;
  name: string;
  deltaPricePaise: number;
  isDefault: boolean;
  sortOrder: number;
}

interface OptionGroup {
  id: string;
  name: string;
  minSelections: number;
  maxSelections: number;
  sortOrder: number;
  options: Option[];
}

export default function EditMenuItemPage() {
  const params = useParams();
  const router = useRouter();
  const itemId = params?.itemId as string;
  const { token } = useVendorAuth();

  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [outletId, setOutletId] = useState<string | null>(null);

  // Dish details
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priceRupees, setPriceRupees] = useState<number | ''>('');
  const [vegKind, setVegKind] = useState<'VEG' | 'NON_VEG' | 'VEGAN' | 'EGG'>('VEG');
  const [prepTimeMinutes, setPrepTimeMinutes] = useState<number>(10);
  const [spicyLevel, setSpicyLevel] = useState<number>(1);
  const [packagingFeeRupees, setPackagingFeeRupees] = useState<number>(0);
  const [isSignature, setIsSignature] = useState(false);
  const [available, setAvailable] = useState(true);

  // Media
  const [imageUrl, setImageUrl] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Option Groups
  const [optionGroups, setOptionGroups] = useState<OptionGroup[]>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupMin, setNewGroupMin] = useState<number>(0);
  const [newGroupMax, setNewGroupMax] = useState<number>(1);
  const [isAddingGroup, setIsAddingGroup] = useState(false);

  // Add option to group
  const [activeGroupForOption, setActiveGroupForOption] = useState<string | null>(null);
  const [newOptionName, setNewOptionName] = useState('');
  const [newOptionPriceRupees, setNewOptionPriceRupees] = useState<number>(0);
  const [newOptionDefault, setNewOptionDefault] = useState(false);

  // State
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadItemData = useCallback(async () => {
    if (!token || !itemId) return;
    setIsLoading(true);
    setError(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

      // 1. Fetch item
      const itemRes = await fetch(`${apiBase}/v1/vendor/catalog/items/${itemId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!itemRes.ok) {
        throw new Error('Failed to load menu item details');
      }

      const item = await itemRes.json();
      setName(item.name);
      setDescription(item.description || '');
      // INVARIANT: Convert integer paise to display rupees
      setPriceRupees(item.basePricePaise / 100);
      setVegKind(item.vegKind || 'VEG');
      setPrepTimeMinutes(item.preparationMinutes || 10);
      setPackagingFeeRupees((item.packagingFeePaise || 0) / 100);
      setIsSignature(Boolean(item.isSignature));
      setAvailable(Boolean(item.available));
      setSelectedCategoryId(item.categoryId);
      setOutletId(item.outletId);
      setImageUrl(item.imageObjectKey || '');
      setOptionGroups(item.optionGroups || []);

      // 2. Fetch categories for this outlet
      const catRes = await fetch(
        `${apiBase}/v1/vendor/catalog/categories?outlet_id=${item.outletId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (catRes.ok) {
        const cats = await catRes.json();
        setCategories(cats);
      }
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, [token, itemId]);

  useEffect(() => {
    loadItemData();
  }, [loadItemData]);

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Image size exceeds 5MB limit.');
      return;
    }

    setIsUploadingImage(true);
    setUploadError(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', 'food_item');

      const res = await fetch(`${apiBase}/v1/media/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Image upload failed');
      }

      const data = await res.json();
      setImageUrl(data.url);
    } catch (err: unknown) {
      setUploadError((err as Error).message);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (priceRupees === '' || Number(priceRupees) < 0) {
      setError('Please enter a valid price.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const basePricePaise = Math.round(Number(priceRupees) * 100);

      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        base_price_paise: basePricePaise,
        veg_kind: vegKind.toLowerCase(),
        preparation_minutes: Number(prepTimeMinutes) || 10,
        image_object_key: imageUrl || undefined,
      };

      const res = await fetch(`${apiBase}/v1/vendor/catalog/items/${itemId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to update menu item');
      }

      setSuccessMsg('Item details updated successfully!');
      loadItemData();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor/catalog/option-groups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          menu_item_id: itemId,
          name: newGroupName.trim(),
          min_selections: Number(newGroupMin) || 0,
          max_selections: Number(newGroupMax) || 1,
          sort_order: optionGroups.length,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to create customization group');
      }

      setNewGroupName('');
      setNewGroupMin(0);
      setNewGroupMax(1);
      setIsAddingGroup(false);
      loadItemData();
    } catch (err: unknown) {
      setError((err as Error).message);
    }
  };

  const handleDeleteGroup = async (groupId: string, groupName: string) => {
    if (!window.confirm(`Delete option group "${groupName}"?`)) return;

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor/catalog/option-groups/${groupId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        loadItemData();
      }
    } catch {
      // ignore
    }
  };

  const handleCreateOption = async (e: React.FormEvent, groupId: string) => {
    e.preventDefault();
    if (!newOptionName.trim()) return;

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const deltaPricePaise = Math.round(Number(newOptionPriceRupees) * 100);

      const res = await fetch(`${apiBase}/v1/vendor/catalog/options`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          group_id: groupId,
          name: newOptionName.trim(),
          delta_price_paise: deltaPricePaise,
          is_default: newOptionDefault,
          sort_order: 0,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to add option choice');
      }

      setNewOptionName('');
      setNewOptionPriceRupees(0);
      setNewOptionDefault(false);
      setActiveGroupForOption(null);
      loadItemData();
    } catch (err: unknown) {
      setError((err as Error).message);
    }
  };

  const handleDeleteOption = async (optionId: string) => {
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor/catalog/options/${optionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        loadItemData();
      }
    } catch {
      // ignore
    }
  };

  return (
    <VendorNav>
      <div style={styles.breadcrumb}>
        <Link href="/dashboard/menu" style={styles.breadcrumbLink}>
          Menu & Catalog
        </Link>{' '}
        / <span>Edit Dish</span>
      </div>

      <div style={styles.headerRow}>
        <div>
          <h1 style={styles.title}>Edit Dish: {name || 'Loading...'}</h1>
          <p style={styles.subtitle}>
            Update pricing, dietary specifications, food image, and variants. Stored in integer
            paise.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button onClick={() => router.push('/dashboard/menu')} style={styles.backBtn}>
            ← Back to Menu
          </button>
        </div>
      </div>

      {error && <div style={styles.alertError}>{error}</div>}
      {successMsg && <div style={styles.alertSuccess}>{successMsg}</div>}

      {isLoading ? (
        <div style={styles.loadingBox}>Loading dish details...</div>
      ) : (
        <div style={styles.layout}>
          {/* Main Edit Form */}
          <form onSubmit={handleSaveItem} style={styles.mainForm}>
            <section style={styles.card}>
              <h2 style={styles.sectionTitle}>Dish Details</h2>

              <div style={styles.grid2}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Dish Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Menu Category</label>
                  <select
                    value={selectedCategoryId}
                    onChange={(e) => setSelectedCategoryId(e.target.value)}
                    style={styles.select}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  style={styles.textarea}
                />
              </div>

              <div style={styles.grid3}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Base Price (₹) *</label>
                  <div style={styles.inputPrefixWrap}>
                    <span style={styles.prefix}>₹</span>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      required
                      value={priceRupees}
                      onChange={(e) =>
                        setPriceRupees(e.target.value === '' ? '' : Number(e.target.value))
                      }
                      style={styles.inputWithPrefix}
                    />
                  </div>
                  <span style={styles.hint}>
                    Stored as {priceRupees !== '' ? Math.round(Number(priceRupees) * 100) : 0} paise
                  </span>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Dietary Classification</label>
                  <select
                    value={vegKind}
                    onChange={(e) => setVegKind(e.target.value as any)}
                    style={styles.select}
                  >
                    <option value="VEG">🟢 100% Pure Veg</option>
                    <option value="NON_VEG">🔴 Non-Vegetarian</option>
                    <option value="VEGAN">🌱 Plant-Based Vegan</option>
                    <option value="EGG">🟡 Contains Egg</option>
                  </select>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Prep Time (Minutes)</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={prepTimeMinutes}
                    onChange={(e) => setPrepTimeMinutes(Number(e.target.value))}
                    style={styles.input}
                  />
                </div>
              </div>

              {/* Photo */}
              <div style={{ marginTop: '20px' }}>
                <label style={styles.label}>Dish Photo</label>
                <div style={styles.imageUploadRow}>
                  {imageUrl ? (
                    <div style={styles.previewBox}>
                      <img
                        src={
                          imageUrl.startsWith('http')
                            ? imageUrl
                            : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}${imageUrl}`
                        }
                        alt="Dish Preview"
                        style={styles.previewImg}
                      />
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        style={styles.removeImgBtn}
                      >
                        ✕ Remove
                      </button>
                    </div>
                  ) : (
                    <div style={styles.uploadPlaceholder}>
                      <div style={{ fontSize: '28px' }}>📷</div>
                      <span style={{ fontSize: '12px', color: '#8A948F' }}>No Photo</span>
                    </div>
                  )}

                  <div style={{ flex: 1 }}>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageFileChange}
                      disabled={isUploadingImage}
                      style={styles.fileInput}
                    />
                    <span style={styles.hint}>Max 5MB (JPEG, PNG, WebP)</span>
                    {uploadError && (
                      <div style={{ color: '#DC2626', fontSize: '12px' }}>{uploadError}</div>
                    )}
                  </div>
                </div>
              </div>

              <div style={styles.formActions}>
                <button type="submit" disabled={isSubmitting} style={styles.saveBtn(isSubmitting)}>
                  {isSubmitting ? 'Saving Changes...' : 'Save Dish Details'}
                </button>
              </div>
            </section>
          </form>

          {/* Option Groups & Variants Sidebar/Section */}
          <section style={styles.variantsCard}>
            <div style={styles.cardHeaderRow}>
              <div>
                <h2 style={styles.sectionTitle}>Customizations & Add-ons</h2>
                <p style={styles.sectionSub}>Sizes, add-on dips, spice levels, and combos.</p>
              </div>

              <button
                type="button"
                onClick={() => setIsAddingGroup(true)}
                style={styles.addGroupBtn}
              >
                + Add Customization Group
              </button>
            </div>

            {/* Form to add new option group */}
            {isAddingGroup && (
              <form onSubmit={handleCreateGroup} style={styles.newGroupForm}>
                <h4 style={{ margin: '0 0 10px', fontSize: '14px', fontWeight: 700 }}>
                  New Customization Group
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <input
                    type="text"
                    required
                    placeholder="Group Name (e.g. Portion Size, Extras)"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    style={styles.input}
                  />
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <div style={{ flex: 1 }}>
                      <label style={styles.miniLabel}>Min Choices (0=opt, 1=req)</label>
                      <input
                        type="number"
                        min="0"
                        value={newGroupMin}
                        onChange={(e) => setNewGroupMin(Number(e.target.value))}
                        style={styles.input}
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={styles.miniLabel}>Max Choices (1=radio)</label>
                      <input
                        type="number"
                        min="1"
                        value={newGroupMax}
                        onChange={(e) => setNewGroupMax(Number(e.target.value))}
                        style={styles.input}
                      />
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '8px',
                    marginTop: '12px',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setIsAddingGroup(false)}
                    style={styles.cancelSmallBtn}
                  >
                    Cancel
                  </button>
                  <button type="submit" style={styles.saveSmallBtn}>
                    Create Group
                  </button>
                </div>
              </form>
            )}

            {optionGroups.length === 0 ? (
              <div style={styles.emptyVariants}>
                No variants configured yet. Add groups like &quot;Portion Size&quot; or &quot;Extra
                Cheese&quot;.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {optionGroups.map((group) => (
                  <div key={group.id} style={styles.groupBox}>
                    <div style={styles.groupHeader}>
                      <div>
                        <strong style={{ fontSize: '15px', color: '#1B2420' }}>{group.name}</strong>
                        <span style={styles.groupMeta}>
                          {group.minSelections > 0 ? 'Mandatory' : 'Optional'} • Max{' '}
                          {group.maxSelections}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteGroup(group.id, group.name)}
                        style={styles.deleteGroupBtn}
                      >
                        ✕
                      </button>
                    </div>

                    {/* Choices */}
                    <div style={styles.choicesList}>
                      {group.options?.map((opt) => (
                        <div key={opt.id} style={styles.choiceRow}>
                          <span style={styles.choiceName}>
                            {opt.name} {opt.isDefault && '⭐ (Default)'}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={styles.choicePrice}>
                              +₹{(opt.deltaPricePaise / 100).toFixed(0)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteOption(opt.id)}
                              style={styles.choiceDelBtn}
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      ))}

                      {/* Add option to this group */}
                      {activeGroupForOption === group.id ? (
                        <form
                          onSubmit={(e) => handleCreateOption(e, group.id)}
                          style={styles.addOptionInlineForm}
                        >
                          <input
                            type="text"
                            required
                            placeholder="Choice name (e.g. Regular)"
                            value={newOptionName}
                            onChange={(e) => setNewOptionName(e.target.value)}
                            style={styles.input}
                          />
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <input
                              type="number"
                              min="0"
                              placeholder="+₹"
                              value={newOptionPriceRupees}
                              onChange={(e) => setNewOptionPriceRupees(Number(e.target.value))}
                              style={{ ...styles.input, width: '80px' }}
                            />
                            <label
                              style={{
                                fontSize: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={newOptionDefault}
                                onChange={(e) => setNewOptionDefault(e.target.checked)}
                              />
                              Default
                            </label>
                            <button type="submit" style={styles.saveChoiceBtn}>
                              Add
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveGroupForOption(null)}
                              style={styles.cancelSmallBtn}
                            >
                              ✕
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveGroupForOption(group.id)}
                          style={styles.addOptionBtn}
                        >
                          + Add Option Choice
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </VendorNav>
  );
}

const styles: Record<string, any> = {
  breadcrumb: {
    fontSize: '13px',
    color: '#8A948F',
    marginBottom: '8px',
  },
  breadcrumbLink: {
    color: '#E94B2B',
    textDecoration: 'none',
    fontWeight: 600,
  },
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '24px',
    flexWrap: 'wrap',
    gap: '12px',
  },
  title: {
    fontSize: '24px',
    fontWeight: 800,
    color: '#1B2420',
    margin: '0 0 4px',
  },
  subtitle: {
    fontSize: '14px',
    color: '#59635E',
    margin: 0,
  },
  backBtn: {
    backgroundColor: '#F0F4F2',
    color: '#1B2420',
    border: 'none',
    borderRadius: '8px',
    padding: '8px 16px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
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
  layout: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
    gap: '24px',
    alignItems: 'start',
  },
  mainForm: {
    display: 'flex',
    flexDirection: 'column',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '24px',
    border: '1px solid #E2E8E5',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
  },
  variantsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '24px',
    border: '1px solid #E2E8E5',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
  },
  cardHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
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
  grid2: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '16px',
    marginBottom: '16px',
  },
  grid3: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
    gap: '16px',
    marginBottom: '16px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
  },
  label: {
    fontSize: '13px',
    fontWeight: 700,
    color: '#1B2420',
    marginBottom: '6px',
  },
  miniLabel: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#59635E',
    marginBottom: '4px',
    display: 'block',
  },
  input: {
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid #D2D9D5',
    fontSize: '14px',
    outline: 'none',
  },
  select: {
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid #D2D9D5',
    fontSize: '14px',
    outline: 'none',
    backgroundColor: '#FFFFFF',
  },
  textarea: {
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid #D2D9D5',
    fontSize: '14px',
    outline: 'none',
    fontFamily: 'inherit',
    marginBottom: '16px',
  },
  inputPrefixWrap: {
    display: 'flex',
    alignItems: 'center',
    borderRadius: '8px',
    border: '1px solid #D2D9D5',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  prefix: {
    padding: '0 10px',
    backgroundColor: '#F0F4F2',
    color: '#59635E',
    fontSize: '14px',
    fontWeight: 700,
  },
  inputWithPrefix: {
    flex: 1,
    padding: '10px 14px',
    border: 'none',
    outline: 'none',
    fontSize: '14px',
  },
  hint: {
    fontSize: '11px',
    color: '#8A948F',
    marginTop: '4px',
  },
  imageUploadRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    marginTop: '8px',
  },
  previewBox: {
    position: 'relative',
    width: '90px',
    height: '90px',
    borderRadius: '10px',
    overflow: 'hidden',
    border: '1px solid #E2E8E5',
  },
  previewImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  removeImgBtn: {
    position: 'absolute',
    bottom: '2px',
    left: '2px',
    right: '2px',
    backgroundColor: 'rgba(0,0,0,0.7)',
    color: '#FFF',
    border: 'none',
    borderRadius: '4px',
    fontSize: '9px',
    padding: '2px 0',
    cursor: 'pointer',
  },
  uploadPlaceholder: {
    width: '90px',
    height: '90px',
    borderRadius: '10px',
    border: '2px dashed #D2D9D5',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAFBFB',
  },
  fileInput: {
    fontSize: '13px',
  },
  formActions: {
    marginTop: '24px',
    display: 'flex',
    justifyContent: 'flex-end',
  },
  saveBtn: (isSubmitting: boolean) => ({
    backgroundColor: isSubmitting ? '#9CA3AF' : '#E94B2B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '8px',
    padding: '12px 24px',
    fontSize: '14px',
    fontWeight: 700,
    cursor: isSubmitting ? 'not-allowed' : 'pointer',
  }),
  addGroupBtn: {
    backgroundColor: '#F0F4F2',
    color: '#1B2420',
    border: 'none',
    borderRadius: '8px',
    padding: '8px 12px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  newGroupForm: {
    backgroundColor: '#F9FBFA',
    padding: '16px',
    borderRadius: '10px',
    border: '1px solid #E2E8E5',
    marginBottom: '16px',
  },
  cancelSmallBtn: {
    backgroundColor: '#F0F4F2',
    color: '#59635E',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    cursor: 'pointer',
  },
  saveSmallBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFF',
    border: 'none',
    padding: '6px 14px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  emptyVariants: {
    padding: '24px',
    textAlign: 'center',
    color: '#8A948F',
    backgroundColor: '#F9FBFA',
    borderRadius: '10px',
    fontSize: '13px',
  },
  groupBox: {
    backgroundColor: '#F9FBFA',
    borderRadius: '12px',
    padding: '16px',
    border: '1px solid #E2E8E5',
  },
  groupHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '12px',
  },
  groupMeta: {
    display: 'block',
    fontSize: '11px',
    color: '#8A948F',
    marginTop: '2px',
  },
  deleteGroupBtn: {
    backgroundColor: 'transparent',
    color: '#DC2626',
    border: 'none',
    cursor: 'pointer',
    fontSize: '14px',
  },
  choicesList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  choiceRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 12px',
    backgroundColor: '#FFFFFF',
    borderRadius: '8px',
    border: '1px solid #E2E8E5',
  },
  choiceName: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#1B2420',
  },
  choicePrice: {
    fontSize: '13px',
    fontWeight: 700,
    color: '#E94B2B',
  },
  choiceDelBtn: {
    backgroundColor: 'transparent',
    color: '#DC2626',
    border: 'none',
    cursor: 'pointer',
    fontSize: '12px',
  },
  addOptionInlineForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    padding: '10px',
    backgroundColor: '#FFFFFF',
    borderRadius: '8px',
    border: '1px dashed #D2D9D5',
  },
  saveChoiceBtn: {
    backgroundColor: '#166534',
    color: '#FFF',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  addOptionBtn: {
    alignSelf: 'flex-start',
    backgroundColor: 'transparent',
    color: '#E94B2B',
    border: '1px dashed #E94B2B',
    borderRadius: '6px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
    marginTop: '4px',
  },
};
