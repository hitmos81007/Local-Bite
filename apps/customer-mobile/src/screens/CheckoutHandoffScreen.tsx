import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { formatPaiseToInr } from '@localbite/shared-types';
import { useCart } from '../context/CartContext';
import { useLocation } from '../context/LocationContext';
import { useAuth } from '../auth/AuthContext';
import { VegBadge } from '../components/VegBadge';

interface CheckoutHandoffScreenProps {
  onBackToCart: () => void;
  onBackToHome: () => void;
  onLoginPress: () => void;
}

export const CheckoutHandoffScreen: React.FC<CheckoutHandoffScreenProps> = ({
  onBackToCart,
  onBackToHome,
  onLoginPress,
}) => {
  const { cart, foodSubtotalPaise, totalQuantity } = useCart();
  const { location } = useLocation();
  const { authState, user } = useAuth();
  const isGuest = authState === 'GUEST';

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={onBackToCart} activeOpacity={0.7}>
          <Text style={styles.backBtnText}>← Cart</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Checkout Handoff</Text>
        <View style={styles.headerRightPlaceholder} />
      </View>

      <ScrollView style={styles.content}>
        {/* Verification Success Pill */}
        <View style={styles.successBanner}>
          <Text style={styles.successEmoji}>🎯</Text>
          <View style={styles.successTextCol}>
            <Text style={styles.successTitle}>Phase 05 Discovery-to-Cart Complete</Text>
            <Text style={styles.successDesc}>
              Location validated, single-outlet cart built, customization verified, and food
              subtotal locked in integer paise.
            </Text>
          </View>
        </View>

        {/* Customer Identity Card */}
        <View style={styles.card}>
          <Text style={styles.cardHeader}>CUSTOMER IDENTITY</Text>
          {isGuest ? (
            <View style={styles.guestRow}>
              <View style={styles.guestInfo}>
                <Text style={styles.guestTitle}>Guest Customer Session</Text>
                <Text style={styles.guestSub}>
                  Cart items are securely linked to your guest token. Sign in to link your phone
                  number before payment.
                </Text>
              </View>
              <TouchableOpacity style={styles.signInBtn} onPress={onLoginPress} activeOpacity={0.8}>
                <Text style={styles.signInBtnText}>Sign In</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.authRow}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarLetter}>
                  {user?.displayName ? user.displayName.charAt(0).toUpperCase() : '👤'}
                </Text>
              </View>
              <View style={styles.authDetails}>
                <Text style={styles.authName}>{user?.displayName || 'Customer'}</Text>
                <Text style={styles.authPhone}>{user?.phoneE164}</Text>
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedText}>✓ Verified Profile</Text>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Delivery Destination Card */}
        <View style={styles.card}>
          <Text style={styles.cardHeader}>DELIVERY DESTINATION</Text>
          <View style={styles.locRow}>
            <Text style={styles.locPin}>📍</Text>
            <View style={styles.locDetails}>
              <Text style={styles.locName}>{location.name}</Text>
              <Text style={styles.locLocality}>
                {location.locality}, {location.city}
              </Text>
              <Text style={styles.locZone}>Zone: {location.serviceZoneName}</Text>
            </View>
          </View>
        </View>

        {/* Selected Outlet & Items Summary */}
        {cart && (
          <View style={styles.card}>
            <View style={styles.outletTitleRow}>
              <Text style={styles.cardHeader}>STALL & DISHES</Text>
              <Text style={styles.outletTag}>{cart.outletName}</Text>
            </View>

            <View style={styles.itemsSummaryList}>
              {cart.items.map((item) => (
                <View key={item.id} style={styles.summaryItemRow}>
                  <View style={styles.summaryItemNameRow}>
                    <VegBadge vegKind={item.vegKind} size={13} />
                    <Text style={styles.summaryItemName}>
                      {item.quantity}x {item.name}
                    </Text>
                  </View>
                  <Text style={styles.summaryItemPrice}>
                    {formatPaiseToInr(item.lineTotalPaise)}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.divider} />

            <View style={styles.subtotalRow}>
              <Text style={styles.subtotalLabel}>Food Subtotal ({totalQuantity} items)</Text>
              <Text style={styles.subtotalValue}>{formatPaiseToInr(foodSubtotalPaise)}</Text>
            </View>
          </View>
        )}

        {/* Phase 06 Roadmap Notice */}
        <View style={styles.roadmapCard}>
          <Text style={styles.roadmapTitle}>🚀 Next Phase: Checkout & Dispatch</Text>
          <Text style={styles.roadmapDesc}>
            In Phase 06, this screen hands off to the order quoting engine, dynamic distance
            delivery fee calculator, Razorpay payment gateway integration, and real-time rider
            dispatching.
          </Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.modifyCartBtn}
            onPress={onBackToCart}
            activeOpacity={0.8}
          >
            <Text style={styles.modifyCartText}>Modify Cart Items</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.exploreBtn}
            onPress={onBackToHome}
            activeOpacity={0.8}
          >
            <Text style={styles.exploreText}>Back to Discovery</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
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
    paddingVertical: 4,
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
    width: 48,
  },
  content: {
    flex: 1,
    padding: spacing.md,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  successEmoji: {
    fontSize: 28,
    marginRight: spacing.sm,
  },
  successTextCol: {
    flex: 1,
  },
  successTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2E7D32',
  },
  successDesc: {
    fontSize: 12,
    color: '#388E3C',
    marginTop: 2,
    lineHeight: 16,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
  },
  guestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  guestInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  guestTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  guestSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  signInBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: 8,
  },
  signInBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  authRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  avatarLetter: {
    fontSize: 20,
    color: '#FFFFFF',
    fontWeight: '800',
  },
  authDetails: {
    flex: 1,
  },
  authName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  authPhone: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  verifiedBadge: {
    backgroundColor: '#E8F5E9',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  verifiedText: {
    color: '#2E7D32',
    fontSize: 11,
    fontWeight: '700',
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locPin: {
    fontSize: 24,
    marginRight: spacing.sm,
  },
  locDetails: {
    flex: 1,
  },
  locName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  locLocality: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  locZone: {
    fontSize: 11,
    color: '#2E7D32',
    fontWeight: '600',
    marginTop: 2,
  },
  outletTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  outletTag: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  itemsSummaryList: {
    marginTop: 2,
  },
  summaryItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  summaryItemNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  summaryItemName: {
    fontSize: 14,
    color: colors.textPrimary,
    marginLeft: 6,
    fontWeight: '500',
  },
  summaryItemPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: '#EEEEEE',
    marginVertical: spacing.sm,
  },
  subtotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 2,
  },
  subtotalLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subtotalValue: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  roadmapCard: {
    backgroundColor: '#FFF8E1',
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#FFE082',
  },
  roadmapTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#F57F17',
  },
  roadmapDesc: {
    fontSize: 12,
    color: '#795548',
    marginTop: 4,
    lineHeight: 17,
  },
  actionButtons: {
    gap: 12,
  },
  modifyCartBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  modifyCartText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  exploreBtn: {
    backgroundColor: '#F5F5F5',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  exploreText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
