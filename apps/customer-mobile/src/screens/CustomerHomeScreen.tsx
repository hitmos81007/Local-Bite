import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { OutletSummaryDto } from '@localbite/shared-types';
import { useAuth } from '../auth/AuthContext';
import { useLocation } from '../context/LocationContext';
import { CustomerApiClient } from '../api/client';
import { AppHeader } from '../components/AppHeader';
import { OutletCard } from '../components/OutletCard';

interface CustomerHomeScreenProps {
  onAccountPress: () => void;
  onLoginPress: () => void;
  onChangeLocationPress: () => void;
  onOutletPress: (outletId: string) => void;
  onSearchPress: () => void;
}

const CUISINE_CATEGORIES = [
  { id: 'ALL', label: 'All Cuisines', emoji: '🍽️' },
  { id: 'Chaat', label: 'Chaat', emoji: '🥟' },
  { id: 'Tiffin & Dosa', label: 'Tiffin & Dosa', emoji: '🥞' },
  { id: 'South Indian', label: 'South Indian', emoji: '🍛' },
  { id: 'Snacks & Beverages', label: 'Beverages', emoji: '☕' },
];

export const CustomerHomeScreen: React.FC<CustomerHomeScreenProps> = ({
  onAccountPress,
  onLoginPress,
  onChangeLocationPress,
  onOutletPress,
  onSearchPress,
}) => {
  const { authState, user } = useAuth();
  const { location } = useLocation();
  const isGuest = authState === 'GUEST';

  const [outlets, setOutlets] = useState<OutletSummaryDto[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Filter states
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [vegOnly, setVegOnly] = useState<boolean>(false);
  const [openNow, setOpenNow] = useState<boolean>(false);

  const fetchOutlets = useCallback(async () => {
    try {
      setError(null);
      const params: Parameters<typeof CustomerApiClient.discoverOutlets>[0] = {
        lat: location.latitude,
        lng: location.longitude,
        radius_km: 10, // Wider discovery search radius
        veg_only: vegOnly ? true : undefined,
        open_now: openNow ? true : undefined,
        cuisine: selectedCategory !== 'ALL' ? selectedCategory : undefined,
      };

      const data = await CustomerApiClient.discoverOutlets(params);
      setOutlets(data);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load street-food stalls');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [location.latitude, location.longitude, selectedCategory, vegOnly, openNow]);

  useEffect(() => {
    setIsLoading(true);
    fetchOutlets();
  }, [fetchOutlets]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchOutlets();
  };

  return (
    <View style={styles.container}>
      {/* Top Header with location selector */}
      <AppHeader
        onChangeLocationPress={onChangeLocationPress}
        onAccountPress={onAccountPress}
        onLoginPress={onLoginPress}
      />

      <ScrollView
        style={styles.scrollArea}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
          />
        }
      >
        {/* Search Bar Banner Button */}
        <TouchableOpacity style={styles.searchBarBtn} onPress={onSearchPress} activeOpacity={0.8}>
          <Text style={styles.searchBarIcon}>🔍</Text>
          <Text style={styles.searchBarPlaceholder}>
            Search street food, stalls or dishes (e.g. Dosa, Chaat)...
          </Text>
        </TouchableOpacity>

        {/* Guest Banner if not authenticated */}
        {isGuest && (
          <View style={styles.guestBanner}>
            <View style={styles.guestBannerText}>
              <Text style={styles.guestBannerTitle}>Browsing as Guest</Text>
              <Text style={styles.guestBannerDesc}>
                Add your favorite street foods to cart now. You can sign in smoothly during
                checkout!
              </Text>
            </View>
            <TouchableOpacity
              style={styles.guestBannerBtn}
              onPress={onLoginPress}
              activeOpacity={0.8}
            >
              <Text style={styles.guestBannerBtnText}>Sign In</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Category Horizontal Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {CUISINE_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryChip, isSelected && styles.categoryChipSelected]}
                onPress={() => setSelectedCategory(cat.id)}
                activeOpacity={0.7}
              >
                <Text style={styles.categoryEmoji}>{cat.emoji}</Text>
                <Text style={[styles.categoryLabel, isSelected && styles.categoryLabelSelected]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Quick Toggles (Veg Only, Open Now) */}
        <View style={styles.togglesRow}>
          <TouchableOpacity
            style={[styles.toggleBtn, vegOnly && styles.toggleBtnActiveVeg]}
            onPress={() => setVegOnly((prev) => !prev)}
            activeOpacity={0.7}
          >
            <Text style={[styles.toggleText, vegOnly && styles.toggleTextActiveVeg]}>
              🌱 Pure Veg
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.toggleBtn, openNow && styles.toggleBtnActiveOpen]}
            onPress={() => setOpenNow((prev) => !prev)}
            activeOpacity={0.7}
          >
            <Text style={[styles.toggleText, openNow && styles.toggleTextActiveOpen]}>
              ⚡ Open Now
            </Text>
          </TouchableOpacity>
        </View>

        {/* Out of zone warning banner */}
        {!location.isServiceable && (
          <View style={styles.unserviceableCard}>
            <Text style={styles.unserviceableTitle}>📍 Outside Service Zone</Text>
            <Text style={styles.unserviceableDesc}>
              We are currently serving Koramangala, Indiranagar, HSR, Jayanagar and BTM Layout.
            </Text>
            <TouchableOpacity
              style={styles.switchZoneBtn}
              onPress={onChangeLocationPress}
              activeOpacity={0.8}
            >
              <Text style={styles.switchZoneBtnText}>Switch to Serviceable Area</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Section Header */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Street Food Stalls Near You</Text>
            <Text style={styles.sectionSubtitle}>
              {isLoading
                ? 'Finding local vendors...'
                : `${outlets.length} verified stalls delivering in ~25 mins`}
            </Text>
          </View>
        </View>

        {/* Loading State */}
        {isLoading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingSub}>Loading street-food stalls...</Text>
          </View>
        )}

        {/* Error State */}
        {error && !isLoading && (
          <View style={styles.errorBox}>
            <Text style={styles.errorEmoji}>⚠️</Text>
            <Text style={styles.errorTitle}>Could not load stalls</Text>
            <Text style={styles.errorSub}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={fetchOutlets}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Empty State */}
        {!isLoading && !error && outlets.length === 0 && (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyEmoji}>🍲</Text>
            <Text style={styles.emptyTitle}>No street food stalls found</Text>
            <Text style={styles.emptySub}>
              No active stalls match your current filters in this delivery radius. Try clearing your
              filters or switching localities.
            </Text>
            {(selectedCategory !== 'ALL' || vegOnly || openNow) && (
              <TouchableOpacity
                style={styles.clearFiltersBtn}
                onPress={() => {
                  setSelectedCategory('ALL');
                  setVegOnly(false);
                  setOpenNow(false);
                }}
              >
                <Text style={styles.clearFiltersText}>Reset Filters</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Stalls List */}
        {!isLoading && !error && outlets.length > 0 && (
          <View style={styles.stallsList}>
            {outlets.map((outlet) => (
              <OutletCard key={outlet.id} outlet={outlet} onPress={onOutletPress} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollArea: {
    flex: 1,
  },
  searchBarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  searchBarIcon: {
    fontSize: 16,
    marginRight: spacing.sm,
  },
  searchBarPlaceholder: {
    fontSize: 14,
    color: colors.textSecondary,
    flex: 1,
  },
  guestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#E8F5E9',
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  guestBannerText: {
    flex: 1,
    marginRight: spacing.sm,
  },
  guestBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2E7D32',
  },
  guestBannerDesc: {
    fontSize: 12,
    color: '#388E3C',
    marginTop: 2,
    lineHeight: 16,
  },
  guestBannerBtn: {
    backgroundColor: '#2E7D32',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: 8,
  },
  guestBannerBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  categoryScroll: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 8,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  categoryChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryEmoji: {
    fontSize: 14,
    marginRight: 6,
  },
  categoryLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  categoryLabelSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  togglesRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xs,
    gap: 8,
  },
  toggleBtn: {
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  toggleBtnActiveVeg: {
    backgroundColor: '#E8F5E9',
    borderColor: '#2E7D32',
  },
  toggleBtnActiveOpen: {
    backgroundColor: '#FFF3E0',
    borderColor: colors.primary,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  toggleTextActiveVeg: {
    color: '#2E7D32',
    fontWeight: '700',
  },
  toggleTextActiveOpen: {
    color: colors.primary,
    fontWeight: '700',
  },
  unserviceableCard: {
    backgroundColor: '#FFEBEE',
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFCDD2',
  },
  unserviceableTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#C62828',
  },
  unserviceableDesc: {
    fontSize: 12,
    color: '#C62828',
    marginTop: 2,
    lineHeight: 16,
  },
  switchZoneBtn: {
    backgroundColor: '#C62828',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },
  switchZoneBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sectionHeader: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  loadingBox: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  loadingSub: {
    marginTop: spacing.sm,
    fontSize: 13,
    color: colors.textSecondary,
  },
  errorBox: {
    alignItems: 'center',
    padding: spacing.xl,
    margin: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  errorEmoji: {
    fontSize: 32,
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
    marginTop: 4,
    textAlign: 'center',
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
  emptyBox: {
    alignItems: 'center',
    padding: spacing.xl,
    margin: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyEmoji: {
    fontSize: 36,
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  emptySub: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    textAlign: 'center',
    lineHeight: 18,
  },
  clearFiltersBtn: {
    marginTop: spacing.md,
    backgroundColor: '#F5F5F5',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  clearFiltersText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  stallsList: {
    padding: spacing.md,
  },
});
