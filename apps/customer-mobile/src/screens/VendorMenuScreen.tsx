import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { CustomerApiClient } from '../api/client';
import { useCart } from '../context/CartContext';
import { FoodItemCard, FoodItemData } from '../components/FoodItemCard';
import { ItemCustomizationModal } from '../components/ItemCustomizationModal';
import { CartStickyBar } from '../components/CartStickyBar';

interface VendorMenuScreenProps {
  outletId: string;
  onBack: () => void;
  onViewCart: () => void;
}

interface MenuCategoryData {
  id: string;
  name: string;
  description: string | null;
  items: FoodItemData[];
}

interface OutletDetails {
  id: string;
  name: string;
  addressLine1: string;
  locality: string;
  city: string;
  cuisine: string | null;
  prepMinutes: number;
  isPaused: boolean;
  fssaiLicenseNumber: string | null;
  vendorDisplayName?: string;
}

export const VendorMenuScreen: React.FC<VendorMenuScreenProps> = ({
  outletId,
  onBack,
  onViewCart,
}) => {
  const { cart, addItem, updateQty, removeItem } = useCart();

  const [outlet, setOutlet] = useState<OutletDetails | null>(null);
  const [categories, setCategories] = useState<MenuCategoryData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [customizingItem, setCustomizingItem] = useState<FoodItemData | null>(null);

  const fetchOutletAndMenu = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [outletData, menuData] = await Promise.all([
        CustomerApiClient.getOutlet(outletId),
        CustomerApiClient.getMenu(outletId),
      ]);

      setOutlet(outletData);
      setCategories(menuData);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load stall menu');
    } finally {
      setIsLoading(false);
    }
  }, [outletId]);

  useEffect(() => {
    fetchOutletAndMenu();
  }, [fetchOutletAndMenu]);

  // Quantity mapping per item in cart
  const itemQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    if (cart && cart.items) {
      cart.items.forEach((ci) => {
        map[ci.menuItemId] = (map[ci.menuItemId] || 0) + ci.quantity;
      });
    }
    return map;
  }, [cart]);

  // Filtered categories
  const displayedCategories = useMemo(() => {
    if (selectedCategoryId === 'ALL') return categories;
    return categories.filter((c) => c.id === selectedCategoryId);
  }, [categories, selectedCategoryId]);

  const handleAddPress = (item: FoodItemData) => {
    const hasOptions = item.optionGroups && item.optionGroups.length > 0;
    if (hasOptions) {
      setCustomizingItem(item);
    } else {
      addItem({
        outlet_id: outletId,
        menu_item_id: item.id,
        quantity: 1,
        selected_option_ids: [],
      });
    }
  };

  const handleIncrement = (item: FoodItemData) => {
    const hasOptions = item.optionGroups && item.optionGroups.length > 0;
    if (hasOptions) {
      // For customizable items, open modal so user can configure extra options or add another custom portion
      setCustomizingItem(item);
    } else {
      const existing = cart?.items.find((ci) => ci.menuItemId === item.id);
      if (existing) {
        updateQty(existing.id, existing.quantity + 1);
      } else {
        addItem({
          outlet_id: outletId,
          menu_item_id: item.id,
          quantity: 1,
          selected_option_ids: [],
        });
      }
    }
  };

  const handleDecrement = (item: FoodItemData) => {
    const matching = cart?.items.filter((ci) => ci.menuItemId === item.id) || [];
    if (matching.length > 0) {
      // Pick the last added one to decrement
      const target = matching[matching.length - 1];
      if (target.quantity <= 1) {
        removeItem(target.id);
      } else {
        updateQty(target.id, target.quantity - 1);
      }
    }
  };

  const handleModalAddToCart = async (params: {
    outletId: string;
    menuItemId: string;
    quantity: number;
    selectedOptionIds: string[];
    note?: string;
  }) => {
    await addItem({
      outlet_id: params.outletId,
      menu_item_id: params.menuItemId,
      quantity: params.quantity,
      selected_option_ids: params.selectedOptionIds,
      note: params.note,
    });
    setCustomizingItem(null);
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.7}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {outlet?.name || 'Street Stall'}
        </Text>
        <TouchableOpacity style={styles.cartIconBtn} onPress={onViewCart} activeOpacity={0.7}>
          <Text style={styles.cartIcon}>🛒</Text>
          {cart && cart.items.length > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{cart.items.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Loading state */}
      {isLoading && (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading stall and fresh menu...</Text>
        </View>
      )}

      {/* Error state */}
      {error && !isLoading && (
        <View style={styles.centerContainer}>
          <Text style={styles.errorEmoji}>⚠️</Text>
          <Text style={styles.errorTitle}>Menu unavailable</Text>
          <Text style={styles.errorSub}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchOutletAndMenu}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Main Content */}
      {!isLoading && !error && outlet && (
        <ScrollView style={styles.scrollArea}>
          {/* Stall Overview Card */}
          <View style={styles.outletHero}>
            <View style={styles.outletHeroHeader}>
              <View style={styles.outletInfoCol}>
                <Text style={styles.stallName}>{outlet.name}</Text>
                <Text style={styles.stallCuisine}>{outlet.cuisine || 'Authentic Street Food'}</Text>
                <Text style={styles.stallLocality}>
                  {outlet.locality}, {outlet.city}
                </Text>
              </View>

              <View style={styles.ratingBox}>
                <Text style={styles.ratingStar}>★ 4.8</Text>
                <Text style={styles.ratingCount}>500+ orders</Text>
              </View>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <Text style={styles.metaLabel}>PREP TIME</Text>
                <Text style={styles.metaValue}>⚡ ~{outlet.prepMinutes} mins</Text>
              </View>
              <View style={styles.metaDivider} />
              <View style={styles.metaItem}>
                <Text style={styles.metaLabel}>HYPERLOCAL</Text>
                <Text style={styles.metaValue}>🛵 Under 25 mins</Text>
              </View>
              {outlet.fssaiLicenseNumber && (
                <>
                  <View style={styles.metaDivider} />
                  <View style={styles.metaItem}>
                    <Text style={styles.metaLabel}>FSSAI VERIFIED</Text>
                    <Text style={styles.metaValue}>✓ Active</Text>
                  </View>
                </>
              )}
            </View>

            {outlet.isPaused && (
              <View style={styles.pausedNotice}>
                <Text style={styles.pausedNoticeText}>
                  ⚠️ This stall is currently not accepting new orders.
                </Text>
              </View>
            )}
          </View>

          {/* Categories Horizontal Tabs */}
          {categories.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryPillsScroll}
            >
              <TouchableOpacity
                style={[
                  styles.categoryPill,
                  selectedCategoryId === 'ALL' && styles.categoryPillActive,
                ]}
                onPress={() => setSelectedCategoryId('ALL')}
              >
                <Text
                  style={[
                    styles.categoryPillText,
                    selectedCategoryId === 'ALL' && styles.categoryPillTextActive,
                  ]}
                >
                  All Items ({categories.reduce((acc, c) => acc + c.items.length, 0)})
                </Text>
              </TouchableOpacity>

              {categories.map((cat) => {
                const isActive = selectedCategoryId === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[styles.categoryPill, isActive && styles.categoryPillActive]}
                    onPress={() => setSelectedCategoryId(cat.id)}
                  >
                    <Text
                      style={[
                        styles.categoryPillText,
                        isActive && styles.categoryPillTextActive,
                      ]}
                    >
                      {cat.name} ({cat.items.length})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Menu Sections & Dishes */}
          <View style={styles.menuSections}>
            {displayedCategories.map((category) => (
              <View key={category.id} style={styles.categorySection}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.categorySectionTitle}>{category.name}</Text>
                  <Text style={styles.categorySectionCount}>
                    {category.items.length} {category.items.length === 1 ? 'dish' : 'dishes'}
                  </Text>
                </View>
                {category.description && (
                  <Text style={styles.categorySectionDesc}>{category.description}</Text>
                )}

                <View style={styles.itemsList}>
                  {category.items.map((item) => (
                    <FoodItemCard
                      key={item.id}
                      item={item}
                      quantityInCart={itemQuantities[item.id] || 0}
                      onAddPress={() => handleAddPress(item)}
                      onIncrement={() => handleIncrement(item)}
                      onDecrement={() => handleDecrement(item)}
                    />
                  ))}
                </View>
              </View>
            ))}

            {displayedCategories.length === 0 && (
              <View style={styles.emptyMenuWrap}>
                <Text style={styles.emptyMenuEmoji}>🍲</Text>
                <Text style={styles.emptyMenuTitle}>No items currently listed</Text>
                <Text style={styles.emptyMenuSub}>
                  This stall is updating its seasonal menu. Check back shortly.
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}

      {/* Persistent Cart Sticky Bar */}
      <CartStickyBar onPress={onViewCart} />

      {/* Item Customization Modal */}
      <ItemCustomizationModal
        item={customizingItem}
        outletId={outletId}
        visible={!!customizingItem}
        onClose={() => setCustomizingItem(null)}
        onAddToCart={handleModalAddToCart}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    paddingRight: spacing.sm,
    paddingVertical: 4,
  },
  backBtnText: {
    fontSize: 24,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
    flex: 1,
    textAlign: 'center',
    marginHorizontal: spacing.sm,
  },
  cartIconBtn: {
    padding: 6,
    position: 'relative',
  },
  cartIcon: {
    fontSize: 22,
  },
  cartBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: colors.primary,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  cartBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.sm,
    fontSize: 13,
    color: colors.textSecondary,
  },
  errorEmoji: {
    fontSize: 36,
    marginBottom: spacing.xs,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  errorSub: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  retryBtn: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  scrollArea: {
    flex: 1,
  },
  outletHero: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  outletHeroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  outletInfoCol: {
    flex: 1,
    marginRight: spacing.sm,
  },
  stallName: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  stallCuisine: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
    fontWeight: '600',
  },
  stallLocality: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  ratingBox: {
    backgroundColor: '#E8F5E9',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  ratingStar: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2E7D32',
  },
  ratingCount: {
    fontSize: 10,
    color: '#388E3C',
    marginTop: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
    borderRadius: 10,
    padding: spacing.sm,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  metaItem: {
    flex: 1,
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  metaValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 2,
  },
  metaDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E0E0E0',
  },
  pausedNotice: {
    backgroundColor: '#FFF3E0',
    borderRadius: 8,
    padding: spacing.sm,
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: '#FFE0B2',
  },
  pausedNoticeText: {
    fontSize: 12,
    color: '#E65100',
    fontWeight: '600',
  },
  categoryPillsScroll: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  categoryPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  categoryPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  menuSections: {
    paddingBottom: spacing.xxl,
  },
  categorySection: {
    paddingTop: spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    marginBottom: 4,
  },
  categorySectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  categorySectionCount: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  categorySectionDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xs,
  },
  itemsList: {
    paddingHorizontal: spacing.md,
  },
  emptyMenuWrap: {
    alignItems: 'center',
    padding: spacing.xxl,
  },
  emptyMenuEmoji: {
    fontSize: 36,
    marginBottom: spacing.xs,
  },
  emptyMenuTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  emptyMenuSub: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
});
