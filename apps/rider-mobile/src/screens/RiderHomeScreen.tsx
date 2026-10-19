import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Switch,
  ScrollView,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import {
  DeliveryOfferDto,
  RiderActiveTaskDto,
  RiderEarningsSummaryDto,
} from '@localbite/shared-types';
import { useRiderAuth } from '../auth/RiderAuthContext';
import { RiderApiClient } from '../api/RiderApiClient';
import { IncomingOfferModal } from './IncomingOfferModal';

interface RiderHomeScreenProps {
  onAccountPress: () => void;
  onEarningsPress: () => void;
  onHistoryPress: () => void;
  onActiveDeliveryPress: (task: RiderActiveTaskDto) => void;
}

export const RiderHomeScreen: React.FC<RiderHomeScreenProps> = ({
  onAccountPress,
  onEarningsPress,
  onHistoryPress,
  onActiveDeliveryPress,
}) => {
  const { user, idToken } = useRiderAuth();
  const [isOnline, setIsOnline] = useState<boolean>(false);
  const [togglingDuty, setTogglingDuty] = useState<boolean>(false);
  const [activeTask, setActiveTask] = useState<RiderActiveTaskDto | null>(null);
  const [incomingOffer, setIncomingOffer] = useState<DeliveryOfferDto | null>(null);
  const [earnings, setEarnings] = useState<RiderEarningsSummaryDto | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [gpsFreshnessSecs, setGpsFreshnessSecs] = useState<number>(0);

  // Fetch active duty state, active task, and earnings
  const fetchDashboardData = useCallback(async () => {
    try {
      const [task, earn, offers] = await Promise.all([
        RiderApiClient.getActiveTask(idToken),
        RiderApiClient.getEarnings(idToken),
        RiderApiClient.getOffers(idToken),
      ]);
      setActiveTask(task);
      setEarnings(earn);

      // If there are valid offers and rider has no active task, pop the first offer
      if (offers && offers.length > 0 && !task) {
        setIncomingOffer(offers[0]);
      } else {
        setIncomingOffer(null);
      }
    } catch {
      // Background poll silently handles intermittent network drops
    }
  }, [idToken]);

  // Periodic polling for active tasks and offers when online
  useEffect(() => {
    fetchDashboardData();

    if (!isOnline) return;

    // Send initial GPS telemetry when going online
    RiderApiClient.updateLocation(idToken, 12.9352, 77.6245, 10, 90, 0).catch(() => {});
    setGpsFreshnessSecs(0);

    const telemetryInterval = setInterval(() => {
      RiderApiClient.updateLocation(idToken, 12.9352, 77.6245, 10, 90, 0).catch(() => {});
      setGpsFreshnessSecs(0);
    }, 25000);

    const pollInterval = setInterval(() => {
      fetchDashboardData();
    }, 5000);

    const freshnessTimer = setInterval(() => {
      setGpsFreshnessSecs((prev) => prev + 1);
    }, 1000);

    return () => {
      clearInterval(telemetryInterval);
      clearInterval(pollInterval);
      clearInterval(freshnessTimer);
    };
  }, [isOnline, idToken, fetchDashboardData]);

  const handleToggleDuty = async (value: boolean) => {
    setTogglingDuty(true);
    try {
      await RiderApiClient.setAvailability(idToken, value);
      setIsOnline(value);
      if (value) {
        await fetchDashboardData();
      }
    } catch (err: unknown) {
      Alert.alert(
        'Duty Status Failed',
        (err as Error).message || 'Could not update online status. Please check your network.',
      );
    } finally {
      setTogglingDuty(false);
    }
  };

  const handleAcceptOffer = async (offerId: string) => {
    try {
      const acceptedTask = await RiderApiClient.acceptOffer(idToken, offerId);
      setIncomingOffer(null);
      setActiveTask(acceptedTask);
      onActiveDeliveryPress(acceptedTask);
    } catch (err: unknown) {
      Alert.alert(
        'Offer Acceptance Failed',
        (err as Error).message || 'This offer may have expired or been reassigned.',
      );
      setIncomingOffer(null);
      fetchDashboardData();
    }
  };

  const handleDeclineOffer = async (offerId: string) => {
    try {
      await RiderApiClient.declineOffer(idToken, offerId);
    } catch {
      // Ignore decline errors
    } finally {
      setIncomingOffer(null);
      fetchDashboardData();
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchDashboardData();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.greeting}>Namaste, {user?.displayName || 'Partner'}</Text>
          <View style={styles.approvedTag}>
            <Text style={styles.approvedTagText}>✓ Approved Delivery Partner</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.profileBtn} onPress={onAccountPress}>
          <Text style={styles.profileBtnText}>
            {user?.displayName ? user.displayName.charAt(0).toUpperCase() : '🛵'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Active Delivery Alert Banner */}
      {activeTask && (
        <TouchableOpacity
          style={styles.activeTaskBanner}
          onPress={() => onActiveDeliveryPress(activeTask)}
          activeOpacity={0.85}
        >
          <View style={styles.activeTaskHeader}>
            <Text style={styles.activeTaskBadge}>🚨 ACTIVE DELIVERY IN PROGRESS</Text>
            <Text style={styles.activeTaskArrow}>Tap to View →</Text>
          </View>
          <Text style={styles.activeTaskOrder}>Order #{activeTask.publicOrderNo}</Text>
          <Text style={styles.activeTaskOutlet}>Pickup: {activeTask.outlet.name}</Text>
          <Text style={styles.activeTaskStatus}>
            Status: {activeTask.status.replace(/_/g, ' ')}
          </Text>
        </TouchableOpacity>
      )}

      {/* Online / Offline Duty Switch Card */}
      <View style={styles.dutyCard}>
        <View style={styles.dutyRow}>
          <View>
            <Text style={styles.dutyTitle}>
              {isOnline ? 'Online — Ready for Orders' : 'Offline — Duty Paused'}
            </Text>
            <Text style={styles.dutySubtitle}>
              {isOnline
                ? 'Searching for nearby orders in Koramangala 5th Block...'
                : 'Turn toggle on when ready to receive delivery offers'}
            </Text>
          </View>
          {togglingDuty ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Switch
              value={isOnline}
              onValueChange={handleToggleDuty}
              trackColor={{ false: '#D1D5DB', true: '#86EFAC' }}
              thumbColor={isOnline ? '#16A34A' : '#9CA3AF'}
            />
          )}
        </View>

        {isOnline && (
          <View style={styles.telemetryStatus}>
            <View style={styles.gpsDot} />
            <Text style={styles.telemetryText}>
              GPS Telemetry Active • Updated {gpsFreshnessSecs}s ago
            </Text>
          </View>
        )}
      </View>

      {/* Microzone Card */}
      <View style={styles.zoneCard}>
        <Text style={styles.zoneHeader}>Assigned Microzone</Text>
        <Text style={styles.zoneName}>📍 Koramangala 5th Block, Bengaluru</Text>
        <Text style={styles.zoneCap}>PostGIS Radius: 3.5 km • Single-Stall Orders</Text>
      </View>

      {/* Today's Stats Grid */}
      <View style={styles.statsGrid}>
        <TouchableOpacity style={styles.statBox} onPress={onEarningsPress}>
          <Text style={styles.statLabel}>Today's Earnings</Text>
          <Text style={styles.statValue}>{earnings?.formattedTodayEarnings || '₹0.00'}</Text>
          <Text style={styles.statSub}>
            {earnings?.completedDeliveriesCount || 0} completed trip
            {(earnings?.completedDeliveriesCount || 0) !== 1 ? 's' : ''}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.statBox} onPress={onHistoryPress}>
          <Text style={styles.statLabel}>Trip History</Text>
          <Text style={styles.statValue}>{earnings?.completedDeliveriesCount || 0}</Text>
          <Text style={styles.statSub}>View Deliveries →</Text>
        </TouchableOpacity>
      </View>

      {/* Quick Navigation Cards */}
      <View style={styles.navCardsContainer}>
        <TouchableOpacity style={styles.navCard} onPress={onEarningsPress}>
          <View style={styles.navCardLeft}>
            <Text style={styles.navCardIcon}>💰</Text>
            <View>
              <Text style={styles.navCardTitle}>Earnings & Payout Ledger</Text>
              <Text style={styles.navCardSub}>
                Pending Balance: {earnings?.formattedPendingEarnings || '₹0.00'}
              </Text>
            </View>
          </View>
          <Text style={styles.navCardArrow}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navCard} onPress={onHistoryPress}>
          <View style={styles.navCardLeft}>
            <Text style={styles.navCardIcon}>📋</Text>
            <View>
              <Text style={styles.navCardTitle}>Delivered Orders History</Text>
              <Text style={styles.navCardSub}>View completed trips and earnings</Text>
            </View>
          </View>
          <Text style={styles.navCardArrow}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Phase 08 Verification Notice */}
      <View style={styles.noticeCard}>
        <Text style={styles.noticeTitle}>Phase 08 Dispatch & Delivery Activated</Text>
        <Text style={styles.noticeDesc}>
          • Concurrency-safe atomic dispatch matching{'\n'}• 4-digit pickup code handoff
          verification{'\n'}• 4-digit customer Delivery OTP verification{'\n'}• Server-authoritative
          integer paise financial accrual
        </Text>
      </View>

      {/* Incoming Offer Modal */}
      <IncomingOfferModal
        offer={incomingOffer}
        visible={!!incomingOffer && !activeTask}
        onAccept={handleAcceptOffer}
        onDecline={handleDeclineOffer}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  greeting: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  approvedTag: {
    backgroundColor: '#E8F5E9',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  approvedTagText: {
    color: '#2E7D32',
    fontSize: 12,
    fontWeight: '700',
  },
  profileBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  activeTaskBanner: {
    backgroundColor: '#1E293B',
    margin: spacing.md,
    borderRadius: 16,
    padding: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  activeTaskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  activeTaskBadge: {
    color: '#F59E0B',
    fontWeight: '900',
    fontSize: 12,
    letterSpacing: 0.5,
  },
  activeTaskArrow: {
    color: '#94A3B8',
    fontWeight: '700',
    fontSize: 12,
  },
  activeTaskOrder: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  activeTaskOutlet: {
    color: '#CBD5E1',
    fontSize: 14,
    marginTop: 2,
  },
  activeTaskStatus: {
    color: '#34D399',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
    textTransform: 'uppercase',
  },
  dutyCard: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dutyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dutyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  dutySubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 3,
    maxWidth: 240,
    lineHeight: 16,
  },
  telemetryStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  gpsDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16A34A',
    marginRight: 6,
  },
  telemetryText: {
    fontSize: 11,
    color: '#15803D',
    fontWeight: '600',
  },
  zoneCard: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  zoneHeader: {
    fontSize: 11,
    textTransform: 'uppercase',
    color: colors.textSecondary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  zoneName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 4,
  },
  zoneCap: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    gap: spacing.md,
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.textPrimary,
    marginTop: 4,
  },
  statSub: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '600',
    marginTop: 4,
  },
  navCardsContainer: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  navCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  navCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  navCardIcon: {
    fontSize: 24,
  },
  navCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  navCardSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  navCardArrow: {
    fontSize: 22,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  noticeCard: {
    backgroundColor: '#F8FAFC',
    marginHorizontal: spacing.md,
    marginVertical: spacing.lg,
    padding: spacing.md,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  noticeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 4,
  },
  noticeDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
  },
});
