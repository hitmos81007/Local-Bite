'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useVendorAuth } from '../../../../../auth/VendorAuthContext';
import VendorNav from '../../../../../components/VendorNav';

interface OptionItemInput {
  name: string;
  priceRupees: number;
  isDefault: boolean;
}

interface OptionGroupInput {
  name: string;
  minSelections: number;
  maxSelections: number;
  options: OptionItemInput[];
}

export default function NewMenuItemPage() {
  const router = useRouter();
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

  // Media
  const [imageUrl, setImageUrl] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Option Groups / Customizations
  const [optionGroups, setOptionGroups] = useState<OptionGroupInput[]>([]);

  // State
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      loadInitialData();
    }
  }, [token]);

  const loadInitialData = async () => {
    setIsLoading(true);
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
          if (cats.length > 0) {
            setSelectedCategoryId(cats[0].id);
          }
        }
      }
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (5MB)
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

  // Option Groups management
  const handleAddOptionGroup = () => {
    setOptionGroups([
      ...optionGroups,
      {
        name: '',
        minSelections: 0,
        maxSelections: 1,
        options: [{ name: '', priceRupees: 0, isDefault: false }],
      },
    ]);
  };

  const handleRemoveOptionGroup = (index: number) => {
    setOptionGroups(optionGroups.filter((_, i) => i !== index));
  };

  const handleUpdateOptionGroup = (index: number, field: keyof OptionGroupInput, val: any) => {
    const updated = [...optionGroups];
    updated[index] = { ...updated[index], [field]: val };
    setOptionGroups(updated);
  };

  const handleAddOptionItem = (groupIndex: number) => {
    const updated = [...optionGroups];
    updated[groupIndex].options.push({ name: '', priceRupees: 0, isDefault: false });
    setOptionGroups(updated);
  };

  const handleRemoveOptionItem = (groupIndex: number, itemIndex: number) => {
    const updated = [...optionGroups];
    updated[groupIndex].options = updated[groupIndex].options.filter((_, i) => i !== itemIndex);
    setOptionGroups(updated);
  };

  const handleUpdateOptionItem = (
    groupIndex: number,
    itemIndex: number,
    field: keyof OptionItemInput,
    val: any,
  ) => {
    const updated = [...optionGroups];
    updated[groupIndex].options[itemIndex] = {
      ...updated[groupIndex].options[itemIndex],
      [field]: val,
    };
    setOptionGroups(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outletId) {
      setError('No outlet found. Please add an outlet first.');
      return;
    }
    if (!selectedCategoryId) {
      setError('Please select or create a menu category first.');
      return;
    }
    if (priceRupees === '' || Number(priceRupees) < 0) {
      setError('Please enter a valid base price.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // INVARIANT: Convert rupees to integer paise
      const basePricePaise = Math.round(Number(priceRupees) * 100);
      const packagingFeePaise = Math.round(Number(packagingFeeRupees) * 100);

      // Map option groups to DTO schema
      const formattedOptionGroups = optionGroups
        .filter((g) => g.name.trim().length > 0)
        .map((g, gIdx) => ({
          name: g.name.trim(),
          minSelections: Number(g.minSelections) || 0,
          maxSelections: Number(g.maxSelections) || 1,
          sortOrder: gIdx,
          options: g.options
            .filter((opt) => opt.name.trim().length > 0)
            .map((opt, optIdx) => ({
              name: opt.name.trim(),
              pricePaise: Math.round(Number(opt.priceRupees) * 100),
              isDefault: Boolean(opt.isDefault),
              sortOrder: optIdx,
            })),
        }));

      const payload = {
        outletId,
        categoryId: selectedCategoryId,
        name: name.trim(),
        description: description.trim() || undefined,
        basePricePaise,
        vegKind,
        preparationTimeMinutes: Number(prepTimeMinutes) || 10,
        imageUrl: imageUrl || undefined,
        isSignature,
        spicyLevel: Number(spicyLevel) || 0,
        packagingFeePaise,
        optionGroups: formattedOptionGroups.length > 0 ? formattedOptionGroups : undefined,
      };

      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/v1/vendor/catalog/items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to create menu item');
      }

      router.push('/dashboard/menu');
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <VendorNav>
      <div style={styles.breadcrumb}>
        <Link href="/dashboard/menu" style={styles.breadcrumbLink}>
          Menu & Catalog
        </Link>{' '}
        / <span>Add New Dish</span>
      </div>

      <div style={styles.headerRow}>
        <h1 style={styles.title}>Add New Menu Item</h1>
        <p style={styles.subtitle}>
          Add a fresh dish to your outlet catalog. Prices are stored and calculated in integer
          paise.
        </p>
      </div>

      {error && <div style={styles.alertError}>{error}</div>}

      {isLoading ? (
        <div style={styles.loadingBox}>Loading catalog information...</div>
      ) : categories.length === 0 ? (
        <div style={styles.emptyCard}>
          <div style={{ fontSize: '36px', marginBottom: '12px' }}>📁</div>
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#1B2420' }}>No Category Found</h3>
          <p style={{ color: '#59635E', fontSize: '14px', margin: '8px 0 20px' }}>
            You need to create at least one category (e.g. &quot;Snacks&quot;, &quot;Rolls&quot;,
            &quot;Combos&quot;) before adding dishes.
          </p>
          <Link href="/dashboard/menu/categories" style={styles.primaryLink}>
            + Create First Category
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={styles.form}>
          {/* Card 1: Basic Information */}
          <section style={styles.card}>
            <h2 style={styles.sectionTitle}>1. Basic Dish Details</h2>

            <div style={styles.grid2}>
              <div style={styles.formGroup}>
                <label style={styles.label}>
                  Dish Name <span style={{ color: '#DC2626' }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Special Paneer Tikka Kathi Roll"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>
                  Menu Category <span style={{ color: '#DC2626' }}>*</span>
                </label>
                <select
                  required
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
                placeholder="Describe key ingredients, preparation method, texture and aroma..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={styles.textarea}
              />
            </div>

            {/* Price & Veg Kind */}
            <div style={styles.grid3}>
              <div style={styles.formGroup}>
                <label style={styles.label}>
                  Base Price (₹) <span style={{ color: '#DC2626' }}>*</span>
                </label>
                <div style={styles.inputPrefixWrap}>
                  <span style={styles.prefix}>₹</span>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    required
                    placeholder="e.g. 120"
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
                <label style={styles.label}>Preparation Time (Minutes)</label>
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

            <div style={styles.grid3}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Spiciness Level</label>
                <select
                  value={spicyLevel}
                  onChange={(e) => setSpicyLevel(Number(e.target.value))}
                  style={styles.select}
                >
                  <option value={0}>Mild (No Chili)</option>
                  <option value={1}>Medium (Classic Indian Spice)</option>
                  <option value={2}>Hot (Spicy)</option>
                  <option value={3}>Extra Hot (Very Spicy)</option>
                </select>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Packaging Fee (₹)</label>
                <div style={styles.inputPrefixWrap}>
                  <span style={styles.prefix}>₹</span>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={packagingFeeRupees}
                    onChange={(e) => setPackagingFeeRupees(Number(e.target.value))}
                    style={styles.inputWithPrefix}
                  />
                </div>
                <span style={styles.hint}>Eco-friendly container or parcel charges</span>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Signature Highlight</label>
                <div style={{ marginTop: '10px' }}>
                  <label
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
                  >
                    <input
                      type="checkbox"
                      checked={isSignature}
                      onChange={(e) => setIsSignature(e.target.checked)}
                      style={{ width: '18px', height: '18px' }}
                    />
                    <span style={{ fontSize: '14px', fontWeight: 600, color: '#1B2420' }}>
                      Mark as Stall Signature ⭐
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </section>

          {/* Card 2: Food Image Upload */}
          <section style={styles.card}>
            <h2 style={styles.sectionTitle}>2. Dish Photo</h2>
            <p style={styles.sectionSub}>
              Clear photos of food increase street food order conversions by up to 40%.
            </p>

            <div style={styles.imageUploadRow}>
              {imageUrl ? (
                <div style={styles.previewBox}>
                  <img
                    src={
                      imageUrl.startsWith('http')
                        ? imageUrl
                        : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}${imageUrl}`
                    }
                    alt="Food Dish Preview"
                    style={styles.previewImg}
                  />
                  <button type="button" onClick={() => setImageUrl('')} style={styles.removeImgBtn}>
                    ✕ Remove Image
                  </button>
                </div>
              ) : (
                <div style={styles.uploadPlaceholder}>
                  <div style={{ fontSize: '32px' }}>📷</div>
                  <span style={{ fontSize: '13px', color: '#59635E', marginTop: '6px' }}>
                    {isUploadingImage ? 'Uploading image...' : 'No image selected'}
                  </span>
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
                <span style={styles.hint}>
                  Supported formats: JPEG, PNG, WebP. Maximum file size: 5MB.
                </span>
                {uploadError && (
                  <div style={{ color: '#DC2626', fontSize: '12px', marginTop: '4px' }}>
                    {uploadError}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Card 3: Variants & Add-ons Builder */}
          <section style={styles.card}>
            <div style={styles.cardHeaderRow}>
              <div>
                <h2 style={styles.sectionTitle}>3. Customization Groups & Variants</h2>
                <p style={styles.sectionSub}>
                  Optional sizes, toppings, dips, and spice adjustments for this dish.
                </p>
              </div>

              <button type="button" onClick={handleAddOptionGroup} style={styles.secondaryBtn}>
                + Add Customization Group
              </button>
            </div>

            {optionGroups.length === 0 ? (
              <div style={styles.emptyOptions}>
                No customizations or variants configured for this dish.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {optionGroups.map((group, gIdx) => (
                  <div key={gIdx} style={styles.optionGroupBox}>
                    <div style={styles.groupHeaderRow}>
                      <span style={styles.groupNum}>Group #{gIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveOptionGroup(gIdx)}
                        style={styles.groupDeleteBtn}
                      >
                        ✕ Remove Group
                      </button>
                    </div>

                    <div style={styles.grid3}>
                      <div style={styles.formGroup}>
                        <label style={styles.label}>Group Name</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Choose Size or Add Dips"
                          value={group.name}
                          onChange={(e) => handleUpdateOptionGroup(gIdx, 'name', e.target.value)}
                          style={styles.input}
                        />
                      </div>

                      <div style={styles.formGroup}>
                        <label style={styles.label}>Min Selections</label>
                        <input
                          type="number"
                          min="0"
                          value={group.minSelections}
                          onChange={(e) =>
                            handleUpdateOptionGroup(gIdx, 'minSelections', Number(e.target.value))
                          }
                          style={styles.input}
                        />
                        <span style={styles.hint}>0 = Optional, 1 = Mandatory</span>
                      </div>

                      <div style={styles.formGroup}>
                        <label style={styles.label}>Max Selections</label>
                        <input
                          type="number"
                          min="1"
                          value={group.maxSelections}
                          onChange={(e) =>
                            handleUpdateOptionGroup(gIdx, 'maxSelections', Number(e.target.value))
                          }
                          style={styles.input}
                        />
                        <span style={styles.hint}>1 = Radio choice, &gt;1 = Multi-select</span>
                      </div>
                    </div>

                    {/* Options list inside group */}
                    <div style={styles.optionsList}>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: '#1B2420' }}>
                        Choices within &quot;{group.name || 'this group'}&quot;:
                      </span>

                      {group.options.map((opt, oIdx) => (
                        <div key={oIdx} style={styles.optionRow}>
                          <div style={{ flex: 2 }}>
                            <input
                              type="text"
                              required
                              placeholder="Choice name (e.g. Regular, Jumbo, Mint Chutney)"
                              value={opt.name}
                              onChange={(e) =>
                                handleUpdateOptionItem(gIdx, oIdx, 'name', e.target.value)
                              }
                              style={styles.input}
                            />
                          </div>

                          <div style={{ flex: 1 }}>
                            <div style={styles.inputPrefixWrap}>
                              <span style={styles.prefix}>+₹</span>
                              <input
                                type="number"
                                step="1"
                                min="0"
                                placeholder="0"
                                value={opt.priceRupees}
                                onChange={(e) =>
                                  handleUpdateOptionItem(
                                    gIdx,
                                    oIdx,
                                    'priceRupees',
                                    Number(e.target.value),
                                  )
                                }
                                style={styles.inputWithPrefix}
                              />
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <label
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '12px',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={opt.isDefault}
                                onChange={(e) =>
                                  handleUpdateOptionItem(gIdx, oIdx, 'isDefault', e.target.checked)
                                }
                              />
                              Default
                            </label>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveOptionItem(gIdx, oIdx)}
                            style={styles.optDeleteBtn}
                          >
                            ✕
                          </button>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => handleAddOptionItem(gIdx)}
                        style={styles.addChoiceBtn}
                      >
                        + Add Choice
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Form Actions */}
          <div style={styles.actionsBar}>
            <Link href="/dashboard/menu" style={styles.cancelLink}>
              Cancel
            </Link>
            <button type="submit" disabled={isSubmitting} style={styles.saveBtn(isSubmitting)}>
              {isSubmitting ? 'Saving Dish...' : 'Publish Dish to Menu'}
            </button>
          </div>
        </form>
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
    marginBottom: '24px',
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
    marginBottom: '20px',
    border: '1px solid #F87171',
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
  primaryLink: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    textDecoration: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '14px',
    display: 'inline-block',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  card: {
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
    margin: '0 0 16px',
  },
  grid2: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '16px',
    marginBottom: '16px',
  },
  grid3: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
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
    padding: '0 12px',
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
    gap: '24px',
    flexWrap: 'wrap',
  },
  previewBox: {
    position: 'relative',
    width: '120px',
    height: '120px',
    borderRadius: '12px',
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
    bottom: '4px',
    left: '4px',
    right: '4px',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '4px',
    fontSize: '10px',
    padding: '4px 0',
    cursor: 'pointer',
  },
  uploadPlaceholder: {
    width: '120px',
    height: '120px',
    borderRadius: '12px',
    border: '2px dashed #D2D9D5',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAFBFB',
  },
  fileInput: {
    display: 'block',
    fontSize: '14px',
  },
  secondaryBtn: {
    backgroundColor: '#F0F4F2',
    color: '#1B2420',
    border: 'none',
    borderRadius: '8px',
    padding: '8px 14px',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  emptyOptions: {
    padding: '24px',
    textAlign: 'center',
    color: '#8A948F',
    backgroundColor: '#F9FBFA',
    borderRadius: '10px',
    fontSize: '13px',
  },
  optionGroupBox: {
    backgroundColor: '#F9FBFA',
    borderRadius: '12px',
    padding: '18px',
    border: '1px solid #E2E8E5',
  },
  groupHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
  },
  groupNum: {
    fontSize: '13px',
    fontWeight: 800,
    color: '#E94B2B',
  },
  groupDeleteBtn: {
    backgroundColor: 'transparent',
    color: '#DC2626',
    border: 'none',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  optionsList: {
    marginTop: '12px',
    paddingTop: '12px',
    borderTop: '1px solid #E2E8E5',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  optionRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  optDeleteBtn: {
    backgroundColor: '#FEE2E2',
    color: '#991B1B',
    border: 'none',
    borderRadius: '6px',
    padding: '6px 10px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  addChoiceBtn: {
    alignSelf: 'flex-start',
    backgroundColor: 'transparent',
    color: '#E94B2B',
    border: '1px dashed #E94B2B',
    borderRadius: '6px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
    marginTop: '6px',
  },
  actionsBar: {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: '16px',
    marginTop: '12px',
  },
  cancelLink: {
    color: '#59635E',
    textDecoration: 'none',
    fontSize: '14px',
    fontWeight: 600,
  },
  saveBtn: (isSubmitting: boolean) => ({
    backgroundColor: isSubmitting ? '#9CA3AF' : '#E94B2B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '10px',
    padding: '14px 28px',
    fontSize: '15px',
    fontWeight: 700,
    cursor: isSubmitting ? 'not-allowed' : 'pointer',
    boxShadow: '0 4px 14px rgba(233, 75, 43, 0.3)',
  }),
};
