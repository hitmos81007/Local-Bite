import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { RiderEarningsSummaryDto } from '@localbite/shared-types';
import { RiderApiClient } from '../api/RiderApiClient';
import { useRiderAuth } from '../auth/RiderAuthContext';

interface RiderEarningsScreenProps {
  onBack: () => void;
}

export const RiderEarningsScreen: React.FC<RiderEarningsScreenProps> = ({ onBack }) => {
  const { idToken } = useRiderAuth();
  const [earnings, setEarnings] = useState<RiderEarningsSummaryDto | null>(null);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchEarnings = async () => {
    try {
      setError(null);
      const [earningsData, payoutsData] = await Promise.all([
        RiderApiClient.getEarnings(idToken),
        RiderApiClient.getPayouts(idToken).catch(() => []),
      ]);
      setEarnings(earningsData);
      setPayouts(payoutsData);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load earnings');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchEarnings();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchEarnings();
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
    >
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Earnings Overview</Text>
      </View>

      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading earnings ledger...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️ {error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchEarnings}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.heroCard}>
            <Text style={styles.heroLabel}>TODAY'S EARNINGS</Text>
            <Text style={styles.heroAmount}>{earnings?.formattedTodayEarnings || '₹0.00'}</Text>
            <Text style={styles.heroSub}>
              {earnings?.completedDeliveriesCount || 0} completed deliveries
            </Text>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Pending Balance</Text>
              <Text style={styles.statValue}>{earnings?.formattedPendingEarnings || '₹0.00'}</Text>
              <Text style={styles.statDesc}>Payable weekly</Text>
            </View>

            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Settled Payouts</Text>
              <Text style={styles.statValue}>{earnings?.formattedSettledEarnings || '₹0.00'}</Text>
              <Text style={styles.statDesc}>Bank transfers</Text>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Trip Payouts</Text>
          </View>

          {!earnings?.recentDeliveries || earnings.recentDeliveries.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No deliveries recorded yet today.</Text>
            </View>
          ) : (
            earnings.recentDeliveries.map((delivery) => (
              <View key={delivery.id} style={styles.deliveryCard}>
                <View>
                  <Text style={styles.orderNo}>#{delivery.publicOrderNo}</Text>
                  <Text style={styles.stallName}>{delivery.outletName}</Text>
                  <Text style={styles.deliveryDate}>
                    {new Date(delivery.deliveredAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
                <Text style={styles.deliveryPay}>+{delivery.formattedPay}</Text>
              </View>
            ))
          )}

          {/* Phase 09 Rider Payout Statements */}
          <View style={[styles.sectionHeader, { marginTop: spacing.lg }]}>
            <Text style={styles.sectionTitle}>Disbursement & Payout Batches</Text>
          </View>

          {payouts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No payout batches processed yet. Pending earnings accrue to weekly settlement cycle.
              </Text>
            </View>
          ) : (
            payouts.map((p) => {
              const isPaid =
                p.status?.toLowerCase() === 'completed' || p.status?.toLowerCase() === 'approved';
              return (
                <View key={p.id} style={styles.deliveryCard}>
                  <View>
                    <Text style={styles.orderNo}>
                      {p.batchReference || `Batch #${p.id.slice(0, 8)}`}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        color: isPaid ? '#059669' : '#D97706',
                        fontWeight: '700',
                        marginTop: 2,
                      }}
                    >
                      Status: {p.status?.toUpperCase()}
                    </Text>
                    <Text style={styles.deliveryDate}>
                      {new Date(p.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                  <Text style={[styles.deliveryPay, { color: isPaid ? '#059669' : '#D97706' }]}>
                    {p.formattedTotalAmount ||
                      `₹${(Number(p.amountPaise || p.totalAmountPaise || 0) / 100).toFixed(2)}`}
                  </Text>
                </View>
              );
            })
          )}
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xl * 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  backBtn: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: 8,
    marginRight: spacing.md,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  centerContainer: {
    paddingVertical: spacing.xl * 2,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.textSecondary,
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    padding: spacing.md,
    borderRadius: 12,
    alignItems: 'center',
    marginVertical: spacing.md,
  },
  errorText: {
    color: '#DC2626',
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  retryBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  heroCard: {
    backgroundColor: '#166534',
    borderRadius: 20,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  heroLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#BBF7D0',
    letterSpacing: 0.5,
  },
  heroAmount: {
    fontSize: 40,
    fontWeight: '900',
    color: '#FFFFFF',
    marginVertical: 4,
  },
  heroSub: {
    fontSize: 13,
    color: '#DCFCE7',
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    marginVertical: 4,
  },
  statDesc: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '600',
  },
  sectionHeader: {
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    padding: spacing.xl,
    borderRadius: 14,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  deliveryCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  orderNo: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  stallName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: 2,
  },
  deliveryDate: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  deliveryPay: {
    fontSize: 18,
    fontWeight: '800',
    color: '#16A34A',
  },
});
