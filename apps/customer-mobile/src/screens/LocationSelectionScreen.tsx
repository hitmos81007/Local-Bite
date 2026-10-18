import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { useLocation, DeliveryLocation } from '../context/LocationContext';
import { PilotAreaDto } from '@localbite/shared-types';

interface LocationSelectionScreenProps {
  onBack: () => void;
}

export const LocationSelectionScreen: React.FC<LocationSelectionScreenProps> = ({ onBack }) => {
  const { location, pilotAreas, isLoading, selectPilotArea, checkServiceability, setLocation } =
    useLocation();

  const [searchQuery, setSearchQuery] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [serviceStatus, setServiceStatus] = useState<{
    tested: boolean;
    isServiceable: boolean;
    zoneName?: string;
    maxMinutes?: number;
    message?: string;
  } | null>(null);

  const filteredPilotAreas = pilotAreas.filter(
    (area) =>
      area.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      area.locality.toLowerCase().includes(searchQuery.toLowerCase()) ||
      area.city.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleSelectArea = (area: PilotAreaDto) => {
    selectPilotArea(area);
    onBack();
  };

  const handleTestCoordinates = async (lat: number, lng: number, name: string, locality: string) => {
    try {
      setIsChecking(true);
      const res = await checkServiceability(lat, lng);
      setServiceStatus({
        tested: true,
        isServiceable: res.isServiceable,
        zoneName: res.serviceZoneName || undefined,
        maxMinutes: res.maxDeliveryMinutes || undefined,
        message: res.message,
      });

      if (res.isServiceable) {
        const newLoc: DeliveryLocation = {
          name,
          locality,
          city: 'Bengaluru',
          latitude: lat,
          longitude: lng,
          isServiceable: true,
          serviceZoneName: res.serviceZoneName || undefined,
          maxDeliveryMinutes: res.maxDeliveryMinutes || 25,
        };
        setLocation(newLoc);
      }
    } catch (err: unknown) {
      setServiceStatus({
        tested: true,
        isServiceable: false,
        message: (err as Error).message || 'Location check failed',
      });
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.7}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Delivery Location</Text>
        <View style={styles.headerRightPlaceholder} />
      </View>

      <ScrollView style={styles.content} keyboardShouldPersistTaps="handled">
        {/* Current Location Card */}
        <View style={styles.currentLocCard}>
          <Text style={styles.cardHeaderLabel}>CURRENT SELECTED ADDRESS</Text>
          <View style={styles.currentLocRow}>
            <Text style={styles.pinLarge}>📍</Text>
            <View style={styles.currentLocDetails}>
              <Text style={styles.currentLocName}>{location.name}</Text>
              <Text style={styles.currentLocCity}>
                {location.locality}, {location.city}
              </Text>
              <Text style={styles.currentLocCoords}>
                {location.latitude.toFixed(4)}° N, {location.longitude.toFixed(4)}° E
              </Text>
            </View>
          </View>

          {location.isServiceable ? (
            <View style={styles.serviceBadgeGreen}>
              <Text style={styles.serviceBadgeTextGreen}>
                ✓ Hyperlocal 25-Min Delivery Zone Active
              </Text>
            </View>
          ) : (
            <View style={styles.serviceBadgeRed}>
              <Text style={styles.serviceBadgeTextRed}>
                ✕ Outside Current Operational Delivery Zone
              </Text>
            </View>
          )}
        </View>

        {/* Search / Filter Input */}
        <View style={styles.searchSection}>
          <Text style={styles.sectionTitle}>Bengaluru Pilot Launch Zones</Text>
          <Text style={styles.sectionSubtitle}>
            LocalBite is currently operational in select high-density food clusters in Bengaluru.
          </Text>

          <View style={styles.searchBar}>
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Search pilot locality (e.g. Koramangala, Indiranagar)..."
              placeholderTextColor={colors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Text style={styles.clearSearch}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Loading Spinner */}
        {isLoading && (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.loadingText}>Fetching available service zones...</Text>
          </View>
        )}

        {/* Service status feedback if testing */}
        {serviceStatus && (
          <View
            style={[
              styles.feedbackCard,
              serviceStatus.isServiceable ? styles.feedbackCardGreen : styles.feedbackCardRed,
            ]}
          >
            <Text
              style={[
                styles.feedbackTitle,
                serviceStatus.isServiceable ? styles.feedbackTitleGreen : styles.feedbackTitleRed,
              ]}
            >
              {serviceStatus.isServiceable
                ? `✓ Serviceable: ${serviceStatus.zoneName || 'Pilot Zone'}`
                : '✕ Outside Service Zone'}
            </Text>
            <Text style={styles.feedbackBody}>{serviceStatus.message}</Text>
          </View>
        )}

        {/* Pilot Areas List */}
        <View style={styles.areaList}>
          {filteredPilotAreas.map((area) => {
            const isSelected =
              Math.abs(location.latitude - area.centerLat) < 0.001 &&
              Math.abs(location.longitude - area.centerLng) < 0.001;

            return (
              <TouchableOpacity
                key={area.id}
                style={[styles.areaCard, isSelected && styles.areaCardSelected]}
                onPress={() => handleSelectArea(area)}
                activeOpacity={0.7}
              >
                <View style={styles.areaInfoCol}>
                  <View style={styles.areaTitleRow}>
                    <Text style={[styles.areaName, isSelected && styles.areaNameSelected]}>
                      {area.name}
                    </Text>
                    {isSelected && (
                      <View style={styles.selectedPill}>
                        <Text style={styles.selectedPillText}>Active</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.areaLocality}>
                    {area.locality}, {area.city}
                  </Text>
                  <View style={styles.areaMetaRow}>
                    <Text style={styles.areaEta}>⚡ Max 25m Delivery</Text>
                    <Text style={styles.areaDot}>•</Text>
                    <Text style={styles.areaRadius}>1.5–2.0 km cluster</Text>
                  </View>
                </View>
                <Text style={styles.chevron}>→</Text>
              </TouchableOpacity>
            );
          })}

          {filteredPilotAreas.length === 0 && !isLoading && (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyEmoji}>🗺️</Text>
              <Text style={styles.emptyTitle}>No matching pilot zone found</Text>
              <Text style={styles.emptySub}>
                Try searching for "Koramangala", "HSR", "Indiranagar", or "Jayanagar".
              </Text>
            </View>
          )}
        </View>

        {/* Custom Location Simulation Card */}
        <View style={styles.simulateCard}>
          <Text style={styles.simulateTitle}>📍 Simulate Outside Zone</Text>
          <Text style={styles.simulateSub}>
            Verify out-of-boundary serviceability behavior (e.g. Electronic City).
          </Text>
          <TouchableOpacity
            style={styles.simulateBtn}
            disabled={isChecking}
            onPress={() =>
              handleTestCoordinates(
                12.8399,
                77.677,
                'Electronic City Phase 1',
                'Electronic City',
              )
            }
          >
            {isChecking ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.simulateBtnText}>Test Electronic City (Out of Zone)</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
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
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  backBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  headerRightPlaceholder: {
    width: 50,
  },
  content: {
    flex: 1,
    padding: spacing.md,
  },
  currentLocCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeaderLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.8,
    marginBottom: spacing.xs,
  },
  currentLocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  pinLarge: {
    fontSize: 28,
    marginRight: spacing.sm,
  },
  currentLocDetails: {
    flex: 1,
  },
  currentLocName: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  currentLocCity: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 2,
  },
  currentLocCoords: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
    fontFamily: 'monospace',
  },
  serviceBadgeGreen: {
    backgroundColor: '#E8F5E9',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },
  serviceBadgeTextGreen: {
    color: '#2E7D32',
    fontSize: 12,
    fontWeight: '700',
  },
  serviceBadgeRed: {
    backgroundColor: '#FFEBEE',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },
  serviceBadgeTextRed: {
    color: '#C62828',
    fontSize: 12,
    fontWeight: '700',
  },
  searchSection: {
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 3,
    marginBottom: spacing.md,
    lineHeight: 18,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
  },
  clearSearch: {
    fontSize: 14,
    color: colors.textSecondary,
    paddingHorizontal: 4,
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
  feedbackCard: {
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
  },
  feedbackCardGreen: {
    backgroundColor: '#E8F5E9',
    borderColor: '#C8E6C9',
  },
  feedbackCardRed: {
    backgroundColor: '#FFEBEE',
    borderColor: '#FFCDD2',
  },
  feedbackTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  feedbackTitleGreen: {
    color: '#2E7D32',
  },
  feedbackTitleRed: {
    color: '#C62828',
  },
  feedbackBody: {
    fontSize: 12,
    color: colors.textPrimary,
  },
  areaList: {
    marginBottom: spacing.xl,
  },
  areaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: 12,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  areaCardSelected: {
    borderColor: colors.primary,
    backgroundColor: '#FFF8F3',
  },
  areaInfoCol: {
    flex: 1,
  },
  areaTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  areaName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  areaNameSelected: {
    color: colors.primary,
  },
  selectedPill: {
    backgroundColor: colors.primary,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: spacing.sm,
  },
  selectedPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  areaLocality: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  areaMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  areaEta: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2E7D32',
  },
  areaDot: {
    fontSize: 12,
    color: colors.textSecondary,
    marginHorizontal: 6,
  },
  areaRadius: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  chevron: {
    fontSize: 18,
    color: colors.textSecondary,
    marginLeft: spacing.sm,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  emptyEmoji: {
    fontSize: 32,
    marginBottom: spacing.sm,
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
    maxWidth: 240,
  },
  simulateCard: {
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.xxl,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  simulateTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  simulateSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: spacing.sm,
  },
  simulateBtn: {
    backgroundColor: '#757575',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  simulateBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
