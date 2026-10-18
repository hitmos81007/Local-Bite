import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { colors, spacing, radii } from '@localbite/design-tokens';
import { OrderDto, formatPaiseToInr } from '@localbite/shared-types';
import { CustomerApiClient } from '../api/client';
import { useAuth } from '../auth/AuthContext';

interface OrdersScreenProps {
  onExplore: () => void;
  onLoginPress: () => void;
  onSelectOrder?: (orderId: string) => void;
}

export const OrdersScreen: React.FC<OrdersScreenProps> = ({
  onExplore,
  onLoginPress,
  onSelectOrder,
}) => {
  const { authState, idToken } = useAuth();
  const isGuest = authState === 'GUEST';

  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  useEffect(() => {
    if (!isGuest && idToken) {
      loadOrders();
    } else {
      setLoading(false);
    }
  }, [idToken, isGuest]);

  const loadOrders = async () => {
    if (!idToken) return;
    try {
      const data = await CustomerApiClient.getOrders(idToken);
      setOrders(data);
    } catch {
      // Keep existing orders if error
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  const renderStatusBadge = (status: string) => {
    let badgeBg = '#E0F2FE';
    let textColor = '#0369A1';
    let label = status.toUpperCase();

    if (status === 'placed') {
      badgeBg = '#FEF3C7';
      textColor = '#92400E';
      label = 'ORDER PLACED';
    } else if (status === 'delivered') {
      badgeBg = '#DEF7EC';
      textColor = '#03543F';
      label = 'DELIVERED';
    } else if (status === 'cancelled') {
      badgeBg = '#FEE2E2';
      textColor = '#DC2626';
      label = 'CANCELLED';
    }

    return (
      <View style={[styles.statusBadge, { backgroundColor: badgeBg }]}>
        <Text style={[styles.statusBadgeText, { color: textColor }]}>{label}</Text>
      </View>
    );
  };

  if (isGuest) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Your Orders</Text>
        </View>
        <View style={styles.content}>
          <Text style={styles.emoji}>🛍️</Text>
          <Text style={styles.title}>Sign in to view orders</Text>
          <Text style={styles.subtitle}>
            Sign in to track live food deliveries, view past orders, and review detailed receipts.
          </Text>
          <TouchableOpacity style={styles.actionBtn} onPress={onLoginPress} activeOpacity={0.8}>
            <Text style={styles.actionBtnText}>Sign In / Register</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Your Orders</Text>
        </View>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading your orders...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Your Orders</Text>
      </View>

      {orders.length === 0 ? (
        <View style={styles.content}>
          <Text style={styles.emoji}>🍲</Text>
          <Text style={styles.title}>No orders yet</Text>
          <Text style={styles.subtitle}>
            Explore authentic street food and kitchen stalls in your neighborhood!
          </Text>
          <TouchableOpacity style={styles.actionBtn} onPress={onExplore} activeOpacity={0.8}>
            <Text style={styles.actionBtnText}>Discover Street Food</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
            />
          }
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const orderNo = item.publicOrderNo || item.id.substring(0, 8).toUpperCase();
            return (
              <TouchableOpacity
                style={styles.orderCard}
                onPress={() => onSelectOrder && onSelectOrder(item.id)}
                activeOpacity={0.8}
              >
                <View style={styles.cardTopRow}>
                  <View style={styles.outletCol}>
                    <Text style={styles.outletName}>{item.outletName || 'Local Street Stall'}</Text>
                    <Text style={styles.orderNoText}>Order #{orderNo}</Text>
                  </View>
                  {renderStatusBadge(item.status)}
                </View>

                <View style={styles.cardDivider} />

                <View style={styles.cardDetailsRow}>
                  <Text style={styles.dateText}>{formatDate(item.placedAt)}</Text>
                  <Text style={styles.amountText}>
                    {formatPaiseToInr(item.totalPaise)}
                  </Text>
                </View>

                {item.items && item.items.length > 0 && (
                  <Text style={styles.itemsSummaryText} numberOfLines={1}>
                    {item.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                  </Text>
                )}

                <View style={styles.cardActionRow}>
                  <Text style={styles.viewDetailsText}>View Order Details & Receipt →</Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: spacing.sm,
    color: colors.textSecondary,
    fontSize: 14,
  },
  emoji: {
    fontSize: 54,
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
    maxWidth: 290,
  },
  actionBtn: {
    marginTop: spacing.xl,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: 14,
    borderRadius: radii.card,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  listContent: {
    padding: spacing.md,
    paddingBottom: 40,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.card,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  outletCol: {
    flex: 1,
    marginRight: spacing.sm,
  },
  outletName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  orderNoText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: spacing.sm,
  },
  cardDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  amountText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },
  itemsSummaryText: {
    fontSize: 13,
    color: '#4B5563',
    marginTop: 6,
  },
  cardActionRow: {
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F9FAFB',
  },
  viewDetailsText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
});
