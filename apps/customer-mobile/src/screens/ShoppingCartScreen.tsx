import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { formatPaiseToInr } from '@localbite/shared-types';
import { useCart } from '../context/CartContext';
import { useLocation } from '../context/LocationContext';
import { VegBadge } from '../components/VegBadge';

interface ShoppingCartScreenProps {
  onBack: () => void;
  onExplore: () => void;
  onProceedToCheckout: () => void;
}

export const ShoppingCartScreen: React.FC<ShoppingCartScreenProps> = ({
  onBack,
  onExplore,
  onProceedToCheckout,
}) => {
  const { cart, isLoading, updateQty, removeItem, clearCart, foodSubtotalPaise, totalQuantity } =
    useCart();
  const { location } = useLocation();

  const [isClearing, setIsClearing] = useState(false);

  const hasItems = cart && cart.items && cart.items.length > 0;

  const handleClearCart = () => {
    Alert.alert(
      'Clear Cart?',
      'Are you sure you want to remove all dishes from your cart?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsClearing(true);
              await clearCart();
            } finally {
              setIsClearing(false);
            }
          },
        },
      ],
      { cancelable: true },
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.7}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Your Cart</Text>

        {hasItems ? (
          <TouchableOpacity
            style={styles.clearBtn}
            onPress={handleClearCart}
            disabled={isClearing || isLoading}
          >
            <Text style={styles.clearBtnText}>Clear</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.headerRightPlaceholder} />
        )}
      </View>

      {/* Empty State */}
      {!hasItems && (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>🛒</Text>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptySub}>
            Good street food is waiting! Explore sizzling dosas, crunchy chaats, and iconic local
            treats.
          </Text>
          <TouchableOpacity style={styles.exploreBtn} onPress={onExplore} activeOpacity={0.8}>
            <Text style={styles.exploreBtnText}>Explore Street Stalls</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Active Cart Content */}
      {hasItems && (
        <View style={styles.flex1}>
          <ScrollView style={styles.scrollArea}>
            {/* Outlet Header Card */}
            <View style={styles.outletCard}>
              <View style={styles.outletRow}>
                <Text style={styles.outletEmoji}>🍲</Text>
                <View style={styles.outletDetails}>
                  <Text style={styles.outletTitle}>{cart.outletName}</Text>
                  <Text style={styles.outletAddress}>{cart.outletPickupAddress}</Text>
                </View>
              </View>

              {cart.isPaused && (
                <View style={styles.pausedNotice}>
                  <Text style={styles.pausedText}>
                    ⚠️ This stall is currently paused. Delivery may take longer.
                  </Text>
                </View>
              )}

              {cart.warnings && cart.warnings.length > 0 && (
                <View style={styles.warningCard}>
                  {cart.warnings.map((w, idx) => (
                    <Text key={idx} style={styles.warningText}>
                      • {w}
                    </Text>
                  ))}
                </View>
              )}
            </View>

            {/* Delivery Locality Pill */}
            <View style={styles.deliveryPill}>
              <Text style={styles.deliveryPin}>📍</Text>
              <Text style={styles.deliveryText}>
                Delivering to: <Text style={styles.deliveryBold}>{location.name}</Text> (~25 mins)
              </Text>
            </View>

            {/* Items List */}
            <View style={styles.itemsSection}>
              <Text style={styles.sectionHeading}>DISHES ADDED ({totalQuantity})</Text>

              {cart.items.map((item) => (
                <View key={item.id} style={styles.itemRow}>
                  <View style={styles.itemInfo}>
                    <View style={styles.itemNameRow}>
                      <VegBadge vegKind={item.vegKind} size={14} />
                      <Text style={styles.itemName}>{item.name}</Text>
                    </View>

                    {/* Selected Options Customizations */}
                    {item.selectedOptions && item.selectedOptions.length > 0 && (
                      <View style={styles.optionsList}>
                        {item.selectedOptions.map((opt, oIdx) => (
                          <Text key={oIdx} style={styles.optionTag}>
                            + {opt.optionName}
                            {opt.deltaPricePaise > 0
                              ? ` (${formatPaiseToInr(opt.deltaPricePaise)})`
                              : ''}
                          </Text>
                        ))}
                      </View>
                    )}

                    {/* Customer Cooking Note */}
                    {item.note && (
                      <Text style={styles.itemNote}>📝 "{item.note}"</Text>
                    )}

                    <Text style={styles.itemPrice}>
                      {formatPaiseToInr(item.lineTotalPaise)}
                    </Text>
                  </View>

                  {/* Quantity Stepper */}
                  <View style={styles.stepperWrap}>
                    <TouchableOpacity
                      style={styles.stepperBtn}
                      onPress={() => {
                        if (item.quantity <= 1) {
                          removeItem(item.id);
                        } else {
                          updateQty(item.id, item.quantity - 1);
                        }
                      }}
                      disabled={isLoading}
                    >
                      <Text style={styles.stepperBtnText}>−</Text>
                    </TouchableOpacity>

                    <Text style={styles.stepperQty}>{item.quantity}</Text>

                    <TouchableOpacity
                      style={styles.stepperBtn}
                      onPress={() => updateQty(item.id, item.quantity + 1)}
                      disabled={isLoading}
                    >
                      <Text style={styles.stepperBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>

            {/* Bill Details Breakdown */}
            <View style={styles.billCard}>
              <Text style={styles.billHeading}>BILL DETAILS</Text>

              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Item Total (Food Subtotal)</Text>
                <Text style={styles.billValue}>{formatPaiseToInr(foodSubtotalPaise)}</Text>
              </View>

              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Delivery Partner Fee</Text>
                <Text style={styles.billSubnote}>Calculated at checkout</Text>
              </View>

              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Platform & Service Fee</Text>
                <Text style={styles.billSubnote}>Calculated at checkout</Text>
              </View>

              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Govt Taxes & GST</Text>
                <Text style={styles.billSubnote}>Applicable at checkout</Text>
              </View>

              <View style={styles.billDivider} />

              <View style={styles.billRowTotal}>
                <Text style={styles.billTotalLabel}>Food Total to Pay</Text>
                <Text style={styles.billTotalValue}>{formatPaiseToInr(foodSubtotalPaise)}</Text>
              </View>
            </View>

            {/* Hyperlocal Street Food Policy Guarantee */}
            <View style={styles.policyCard}>
              <Text style={styles.policyEmoji}>⚡</Text>
              <View style={styles.policyTextCol}>
                <Text style={styles.policyTitle}>Hyperlocal Freshness Guarantee</Text>
                <Text style={styles.policyDesc}>
                  Direct from street-cart hot pans to your doorstep in 25 minutes. No multi-outlet
                  stops.
                </Text>
              </View>
            </View>

            <View style={{ height: 100 }} />
          </ScrollView>

          {/* Sticky Checkout Bar */}
          <View style={styles.checkoutFooter}>
            <View style={styles.checkoutPriceCol}>
              <Text style={styles.checkoutLabel}>TO PAY</Text>
              <Text style={styles.checkoutAmount}>{formatPaiseToInr(foodSubtotalPaise)}</Text>
            </View>

            <TouchableOpacity
              style={styles.checkoutBtn}
              onPress={onProceedToCheckout}
              disabled={isLoading || isClearing}
              activeOpacity={0.8}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.checkoutBtnText}>Proceed to Checkout →</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex1: {
    flex: 1,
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
  clearBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  clearBtnText: {
    fontSize: 14,
    color: '#D32F2F',
    fontWeight: '700',
  },
  headerRightPlaceholder: {
    width: 48,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  emptyEmoji: {
    fontSize: 54,
    marginBottom: spacing.sm,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  emptySub: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
    maxWidth: 280,
  },
  exploreBtn: {
    marginTop: spacing.xl,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: 14,
    borderRadius: 12,
  },
  exploreBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  scrollArea: {
    flex: 1,
    padding: spacing.md,
  },
  outletCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  outletRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  outletEmoji: {
    fontSize: 28,
    marginRight: spacing.sm,
  },
  outletDetails: {
    flex: 1,
  },
  outletTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  outletAddress: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  pausedNotice: {
    backgroundColor: '#FFF3E0',
    borderRadius: 8,
    padding: spacing.xs,
    marginTop: spacing.xs,
  },
  pausedText: {
    fontSize: 11,
    color: '#E65100',
    fontWeight: '600',
  },
  warningCard: {
    backgroundColor: '#FFEBEE',
    borderRadius: 8,
    padding: spacing.xs,
    marginTop: spacing.xs,
  },
  warningText: {
    fontSize: 11,
    color: '#C62828',
    fontWeight: '600',
  },
  deliveryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: spacing.md,
  },
  deliveryPin: {
    fontSize: 14,
    marginRight: 6,
  },
  deliveryText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  deliveryBold: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  itemsSection: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  itemInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  itemNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginLeft: 6,
    flex: 1,
  },
  optionsList: {
    marginTop: 4,
  },
  optionTag: {
    fontSize: 12,
    color: colors.textSecondary,
    marginLeft: 20,
  },
  itemNote: {
    fontSize: 11,
    fontStyle: 'italic',
    color: colors.textSecondary,
    marginLeft: 20,
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginLeft: 20,
    marginTop: 4,
  },
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  stepperBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  stepperBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  stepperQty: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    minWidth: 18,
    textAlign: 'center',
  },
  billCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  billHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  billLabel: {
    fontSize: 13,
    color: colors.textPrimary,
  },
  billValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  billSubnote: {
    fontSize: 11,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
  billDivider: {
    height: 1,
    backgroundColor: '#EEEEEE',
    marginVertical: spacing.sm,
  },
  billRowTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  billTotalLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  billTotalValue: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  policyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  policyEmoji: {
    fontSize: 24,
    marginRight: spacing.sm,
  },
  policyTextCol: {
    flex: 1,
  },
  policyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2E7D32',
  },
  policyDesc: {
    fontSize: 11,
    color: '#388E3C',
    marginTop: 2,
    lineHeight: 15,
  },
  checkoutFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 8,
  },
  checkoutPriceCol: {
    flex: 1,
  },
  checkoutLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  checkoutAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  checkoutBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },
});
