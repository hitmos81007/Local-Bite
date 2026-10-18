import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { OutletSummaryDto, DishSearchMatchDto, SearchResultsDto } from '@localbite/shared-types';
import { useLocation } from '../context/LocationContext';
import { CustomerApiClient } from '../api/client';
import { VegBadge } from '../components/VegBadge';
import { OutletCard } from '../components/OutletCard';

interface SearchScreenProps {
  onBack: () => void;
  onOutletPress: (outletId: string) => void;
}

const POPULAR_SUGGESTIONS = [
  'Thatte Idli',
  'Benne Dosa',
  'Dahi Puri',
  'Sev Puri',
  'Filter Coffee',
  'Pani Puri',
  'Vada',
];

type SearchTab = 'ALL' | 'DISHES' | 'STALLS';

export const SearchScreen: React.FC<SearchScreenProps> = ({ onBack, onOutletPress }) => {
  const { location } = useLocation();
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('ALL');
  const [vegOnly, setVegOnly] = useState(false);
  const [openNow, setOpenNow] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<SearchResultsDto>({ outlets: [], dishes: [] });
  const [hasSearched, setHasSearched] = useState(false);

  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }

    if (!query.trim()) {
      setResults({ outlets: [], dishes: [] });
      setHasSearched(false);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    searchTimerRef.current = setTimeout(async () => {
      try {
        const data = await CustomerApiClient.searchCatalog({
          search: query.trim(),
          lat: location.latitude,
          lng: location.longitude,
          veg_only: vegOnly ? true : undefined,
          open_now: openNow ? true : undefined,
          radius_km: 10,
        });
        setResults(data);
        setHasSearched(true);
      } catch (err) {
        console.error('Search failed:', err);
      } finally {
        setIsLoading(false);
      }
    }, 350);

    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [query, vegOnly, openNow, location.latitude, location.longitude]);

  const totalDishes = results.dishes.length;
  const totalOutlets = results.outlets.length;
  const totalMatches = totalDishes + totalOutlets;

  return (
    <View style={styles.container}>
      {/* Top Header / Search Input */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.7}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>

        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search dishes or stalls..."
            placeholderTextColor={colors.textSecondary}
            value={query}
            onChangeText={setQuery}
            autoFocus={true}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')} style={styles.clearBtn}>
              <Text style={styles.clearText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filter Toggles */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterChip, vegOnly && styles.filterChipVegActive]}
          onPress={() => setVegOnly((prev) => !prev)}
          activeOpacity={0.7}
        >
          <Text style={[styles.filterChipText, vegOnly && styles.filterChipTextVegActive]}>
            🌱 Pure Veg
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, openNow && styles.filterChipOpenActive]}
          onPress={() => setOpenNow((prev) => !prev)}
          activeOpacity={0.7}
        >
          <Text style={[styles.filterChipText, openNow && styles.filterChipTextOpenActive]}>
            ⚡ Open Now
          </Text>
        </TouchableOpacity>
      </View>

      {/* Result Tabs (when searched and results exist) */}
      {hasSearched && totalMatches > 0 && (
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'ALL' && styles.tabBtnActive]}
            onPress={() => setActiveTab('ALL')}
          >
            <Text style={[styles.tabText, activeTab === 'ALL' && styles.tabTextActive]}>
              All ({totalMatches})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'DISHES' && styles.tabBtnActive]}
            onPress={() => setActiveTab('DISHES')}
          >
            <Text style={[styles.tabText, activeTab === 'DISHES' && styles.tabTextActive]}>
              Dishes ({totalDishes})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'STALLS' && styles.tabBtnActive]}
            onPress={() => setActiveTab('STALLS')}
          >
            <Text style={[styles.tabText, activeTab === 'STALLS' && styles.tabTextActive]}>
              Stalls ({totalOutlets})
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Loading Spinner */}
      {isLoading && (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Searching street-food catalog...</Text>
        </View>
      )}

      <ScrollView style={styles.content} keyboardShouldPersistTaps="handled">
        {/* State 1: No Query -> Popular Suggestions */}
        {!query.trim() && (
          <View style={styles.suggestionsContainer}>
            <Text style={styles.suggestionsTitle}>Popular Bengaluru Street Foods</Text>
            <View style={styles.tagsContainer}>
              {POPULAR_SUGGESTIONS.map((item) => (
                <TouchableOpacity
                  key={item}
                  style={styles.suggestionTag}
                  onPress={() => setQuery(item)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.suggestionText}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* State 2: Has Searched & Empty */}
        {hasSearched && !isLoading && totalMatches === 0 && (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>🔍</Text>
            <Text style={styles.emptyTitle}>No matching street foods or stalls</Text>
            <Text style={styles.emptySub}>
              We couldn't find anything matching "{query}". Try checking your spelling or search for
              popular items like "Idli", "Dosa", or "Chaat".
            </Text>
          </View>
        )}

        {/* State 3: Search Results */}
        {!isLoading && totalMatches > 0 && (
          <View style={styles.resultsWrap}>
            {/* Dishes Section */}
            {(activeTab === 'ALL' || activeTab === 'DISHES') && totalDishes > 0 && (
              <View style={styles.sectionWrap}>
                <Text style={styles.sectionTitle}>Dishes ({totalDishes})</Text>
                {results.dishes.map((dish) => (
                  <TouchableOpacity
                    key={dish.id}
                    style={styles.dishCard}
                    onPress={() => onOutletPress(dish.outletId)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.dishHeader}>
                      <View style={styles.dishInfo}>
                        <View style={styles.dishNameRow}>
                          <VegBadge vegKind={dish.vegKind} size={15} />
                          <Text style={styles.dishName}>{dish.name}</Text>
                        </View>
                        <Text style={styles.dishPrice}>{dish.formattedPrice}</Text>
                        {dish.description && (
                          <Text style={styles.dishDesc} numberOfLines={2}>
                            {dish.description}
                          </Text>
                        )}
                        <View style={styles.dishStallRow}>
                          <Text style={styles.stallLabel}>From </Text>
                          <Text style={styles.stallNameHighlight}>{dish.outletName}</Text>
                          {dish.distanceKm !== null && (
                            <Text style={styles.dishDistance}> • {dish.distanceKm} km</Text>
                          )}
                        </View>
                      </View>

                      <View style={styles.dishActionCol}>
                        <View style={styles.viewMenuBtn}>
                          <Text style={styles.viewMenuText}>View Stall →</Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Stalls Section */}
            {(activeTab === 'ALL' || activeTab === 'STALLS') && totalOutlets > 0 && (
              <View style={styles.sectionWrap}>
                <Text style={styles.sectionTitle}>Street Food Stalls ({totalOutlets})</Text>
                {results.outlets.map((outlet) => (
                  <OutletCard key={outlet.id} outlet={outlet} onPress={onOutletPress} />
                ))}
              </View>
            )}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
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
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
  },
  clearBtn: {
    paddingHorizontal: 6,
  },
  clearText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    gap: 8,
  },
  filterChip: {
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  filterChipVegActive: {
    backgroundColor: '#E8F5E9',
    borderColor: '#2E7D32',
  },
  filterChipOpenActive: {
    backgroundColor: '#FFF3E0',
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterChipTextVegActive: {
    color: '#2E7D32',
    fontWeight: '700',
  },
  filterChipTextOpenActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  tabBtn: {
    paddingVertical: 10,
    marginRight: spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: colors.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  loadingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
  },
  loadingText: {
    marginLeft: spacing.sm,
    fontSize: 13,
    color: colors.textSecondary,
  },
  content: {
    flex: 1,
  },
  suggestionsContainer: {
    padding: spacing.md,
  },
  suggestionsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  suggestionTag: {
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
    marginBottom: 8,
  },
  suggestionText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  emptyContainer: {
    alignItems: 'center',
    padding: spacing.xl,
    marginTop: spacing.xl,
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
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    maxWidth: 280,
  },
  resultsWrap: {
    padding: spacing.md,
  },
  sectionWrap: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  dishCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dishHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dishInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  dishNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  dishName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginLeft: 6,
    flex: 1,
  },
  dishPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  dishDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 16,
    marginBottom: 6,
  },
  dishStallRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stallLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  stallNameHighlight: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  dishDistance: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  dishActionCol: {
    justifyContent: 'center',
  },
  viewMenuBtn: {
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  viewMenuText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
});
