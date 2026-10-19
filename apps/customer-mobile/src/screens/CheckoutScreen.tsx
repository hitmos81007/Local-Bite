import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { colors, spacing, radii } from '@localbite/design-tokens';
import { AddressDto, CheckoutQuoteDto, formatPaiseToInr } from '@localbite/shared-types';
import { CustomerApiClient } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../context/CartContext';
import { VegBadge } from '../components/VegBadge';

interface CheckoutScreenProps {
  selectedAddress: AddressDto;
  onChangeAddress: () => void;
  onEditCart: () => void;
  onProceedToPayment: (initiationData: any) => void;
}

export const CheckoutScreen: React.FC<CheckoutScreenProps> = ({
  selectedAddress,
  onChangeAddress,
  onEditCart,
  onProceedToPayment,
}) => {
  const { user, idToken } = useAuth();
  const { cart } = useCart();

  const [quote, setQuote] = useState<CheckoutQuoteDto | null>(null);
  const [loadingQuote, setLoadingQuote] = useState<boolean>(true);
  const [promoCodeInput, setPromoCodeInput] = useState<string>('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [promoLoading, setPromoLoading] = useState<boolean>(false);
  const [initiatingPayment, setInitiatingPayment] = useState<boolean>(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  useEffect(() => {
    fetchAuthoritativeQuote(appliedPromo || undefined);
  }, [selectedAddress, appliedPromo]);

  const fetchAuthoritativeQuote = async (promoCode?: string) => {
    if (!idToken) return;
    try {
      setLoadingQuote(true);
      setQuoteError(null);
      const generatedQuote = await CustomerApiClient.createCheckoutQuote(
        {
          address_id: selectedAddress.id,
          promo_code: promoCode,
        },
        idToken,
      );
      setQuote(generatedQuote);
    } catch (err: any) {
      setQuoteError(err.message || 'Failed to generate checkout quote');
    } finally {
      setLoadingQuote(false);
    }
  };

  const handleApplyPromo = async () => {
    if (!promoCodeInput.trim()) {
      Alert.alert('Coupon Code', 'Please enter a promotion code (e.g. LOCAL10).');
      return;
    }
    if (!idToken || !quote) return;

    try {
      setPromoLoading(true);
      const result = await CustomerApiClient.validatePromotion(
        {
          code: promoCodeInput.trim(),
          outlet_id: quote.outletId,
          subtotal_paise: quote.foodSubtotalPaise,
        },
        idToken,
      );

      if (result.isValid) {
        setAppliedPromo(result.code);
        setPromoCodeInput('');
      } else {
        Alert.alert('Invalid Coupon', result.message || 'Code cannot be applied.');
      }
    } catch (err: any) {
      Alert.alert('Coupon Error', err.message || 'Failed to validate code.');
    } finally {
      setPromoLoading(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
  };

  const handlePayPress = async () => {
    if (!quote || !idToken) return;
    try {
      setInitiatingPayment(true);
      const idempotencyKey = `idemp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const initiationData = await CustomerApiClient.initiateCheckout(
        {
          quote_id: quote.id,
          idempotency_key: idempotencyKey,
        },
        idToken,
      );

      onProceedToPayment(initiationData);
    } catch (err: any) {
      Alert.alert(
        'Payment Initiation Failed',
        err.message || 'Could not start payment. Please retry.',
      );
    } finally {
      setInitiatingPayment(false);
    }
  };

  if (loadingQuote) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.centerLoadingText}>Generating server-authoritative quote...</Text>
      </View>
    );
  }

  if (quoteError || !quote) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorEmoji}>⚠️</Text>
        <Text style={styles.errorTitle}>Checkout Unavailable</Text>
        <Text style={styles.errorDesc}>{quoteError || 'Unable to load quote'}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => fetchAuthoritativeQuote()}>
          <Text style={styles.retryBtnText}>Retry Quote</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.backLink} onPress={onChangeAddress}>
          <Text style={styles.backLinkText}>Change Delivery Address</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onEditCart} activeOpacity={0.7}>
          <Text style={styles.backBtnText}>← Cart</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Checkout</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* SECTION 1: DELIVERY DETAILS */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardSectionTitle}>📍 DELIVERY ADDRESS</Text>
            <TouchableOpacity onPress={onChangeAddress}>
              <Text style={styles.actionLink}>Change</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.addressNameText}>{selectedAddress.recipientName}</Text>
          <Text style={styles.addressDetailText}>
            {selectedAddress.line1}
            {selectedAddress.line2 ? `, ${selectedAddress.line2}` : ''}
          </Text>
          <Text style={styles.addressCityText}>
            {selectedAddress.city} {selectedAddress.postcode ? `- ${selectedAddress.postcode}` : ''}
          </Text>
          {selectedAddress.serviceNote ? (
            <Text style={styles.noteText}>Note: {selectedAddress.serviceNote}</Text>
          ) : null}
          <View style={styles.serviceablePill}>
            <Text style={styles.serviceablePillText}>✓ Verified Serviceable Location</Text>
          </View>
        </View>

        {/* SECTION 2: FOOD ORDER SUMMARY */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardSectionTitle}>🍲 ORDER ITEMS</Text>
            <TouchableOpacity onPress={onEditCart}>
              <Text style={styles.actionLink}>Edit Cart</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.vendorName}>{quote.outletName || cart?.outletName}</Text>

          {quote.items.map((item, idx) => (
            <View key={item.menuItemId + idx} style={styles.itemRow}>
              <View style={styles.itemInfoCol}>
                <View style={styles.itemNameRow}>
                  <VegBadge vegKind={item.vegKind} size={14} />
                  <Text style={styles.itemNameText}>{item.name}</Text>
                </View>
                {item.selectedOptions && item.selectedOptions.length > 0 ? (
                  <Text style={styles.itemOptionsText}>
                    {item.selectedOptions.map((o) => o.optionName).join(', ')}
                  </Text>
                ) : null}
                <Text style={styles.itemQtyText}>Qty: {item.quantity}</Text>
              </View>
              <Text style={styles.itemPriceText}>{formatPaiseToInr(item.lineTotalPaise)}</Text>
            </View>
          ))}
        </View>

        {/* SECTION 3: PROMOTIONS */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>🏷️ OFFERS & PROMOTIONS</Text>
          {appliedPromo ? (
            <View style={styles.appliedPromoRow}>
              <View style={styles.appliedPromoInfo}>
                <Text style={styles.appliedPromoCode}>Coupon applied: {appliedPromo}</Text>
                <Text style={styles.appliedPromoSaving}>
                  Saved {formatPaiseToInr(quote.discountPaise)} on this order!
                </Text>
              </View>
              <TouchableOpacity onPress={handleRemovePromo}>
                <Text style={styles.removePromoText}>Remove</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.promoInputRow}>
              <TextInput
                style={styles.promoInput}
                value={promoCodeInput}
                onChangeText={setPromoCodeInput}
                placeholder="Enter coupon (e.g. LOCAL10)"
                autoCapitalize="characters"
              />
              <TouchableOpacity
                style={[styles.applyBtn, promoLoading && styles.btnDisabled]}
                disabled={promoLoading}
                onPress={handleApplyPromo}
              >
                {promoLoading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.applyBtnText}>Apply</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* SECTION 4: AUTHORITATIVE BILL DETAILS */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>🧾 BILL DETAILS</Text>

          <View style={styles.billLine}>
            <Text style={styles.billLabel}>Item Subtotal</Text>
            <Text style={styles.billValue}>{formatPaiseToInr(quote.foodSubtotalPaise)}</Text>
          </View>

          <View style={styles.billLine}>
            <Text style={styles.billLabel}>Packaging Charges</Text>
            <Text style={styles.billValue}>{formatPaiseToInr(quote.packagingPaise)}</Text>
          </View>

          <View style={styles.billLine}>
            <Text style={styles.billLabel}>Delivery Partner Fee</Text>
            <Text style={styles.billValue}>{formatPaiseToInr(quote.deliveryFeePaise)}</Text>
          </View>

          <View style={styles.billLine}>
            <Text style={styles.billLabel}>Platform Fee</Text>
            <Text style={styles.billValue}>{formatPaiseToInr(quote.platformFeePaise)}</Text>
          </View>

          {quote.discountPaise > 0 ? (
            <View style={styles.billLine}>
              <Text style={styles.billDiscountLabel}>Promotion Discount</Text>
              <Text style={styles.billDiscountValue}>-{formatPaiseToInr(quote.discountPaise)}</Text>
            </View>
          ) : null}

          {/* Tax line breakdown */}
          <View style={styles.billLine}>
            <Text style={styles.billLabel}>Taxes & GST (5% Food + 18% Platform)</Text>
            <Text style={styles.billValue}>{formatPaiseToInr(quote.taxTotalPaise)}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.billTotalLine}>
            <Text style={styles.billTotalLabel}>Total Amount to Pay</Text>
            <Text style={styles.billTotalValue}>{formatPaiseToInr(quote.payablePaise)}</Text>
          </View>
        </View>

        {/* SECTION 5: PAYMENT SECURITY */}
        <View style={styles.securityCard}>
          <Text style={styles.securityIcon}>🔒</Text>
          <View style={styles.securityTextCol}>
            <Text style={styles.securityTitle}>100% Secure Payment via Razorpay</Text>
            <Text style={styles.securitySubtitle}>
              Test Mode active. Supports UPI (Google Pay, PhonePe, Paytm), Cards & Netbanking.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* SECTION 6: STICKY BOTTOM PAY ACTION */}
      <View style={styles.stickyPayBar}>
        <View style={styles.payAmountCol}>
          <Text style={styles.payAmountLabel}>TO PAY</Text>
          <Text style={styles.payAmountValue}>{formatPaiseToInr(quote.payablePaise)}</Text>
        </View>

        <TouchableOpacity
          style={[styles.payBtn, initiatingPayment && styles.btnDisabled]}
          disabled={initiatingPayment}
          onPress={handlePayPress}
          activeOpacity={0.8}
        >
          {initiatingPayment ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.payBtnText}>Pay {formatPaiseToInr(quote.payablePaise)} →</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backBtn: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  backBtnText: {
    fontSize: 16,
    color: colors.primary,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  headerSpacer: {
    width: 48,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  centerLoadingText: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: '#6B7280',
  },
  errorEmoji: {
    fontSize: 40,
    marginBottom: spacing.sm,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  errorDesc: {
    fontSize: 14,
    color: '#EF4444',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: spacing.lg,
  },
  retryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: 12,
    borderRadius: radii.md,
    marginBottom: spacing.md,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  backLink: {
    padding: 8,
  },
  backLinkText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 14,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: spacing.md,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  cardSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.8,
  },
  actionLink: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: '600',
  },
  addressNameText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  addressDetailText: {
    fontSize: 13,
    color: '#4B5563',
    marginTop: 2,
  },
  addressCityText: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  noteText: {
    fontSize: 12,
    color: '#D97706',
    marginTop: 4,
    fontStyle: 'italic',
  },
  serviceablePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    marginTop: spacing.sm,
  },
  serviceablePillText: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '600',
  },
  vendorName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  itemInfoCol: {
    flex: 1,
    marginRight: spacing.sm,
  },
  itemNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemNameText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  itemOptionsText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  itemQtyText: {
    fontSize: 12,
    color: '#4B5563',
    marginTop: 2,
  },
  itemPriceText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  promoInputRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  promoInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    fontSize: 13,
    backgroundColor: '#FFFFFF',
  },
  applyBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: radii.sm,
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  appliedPromoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ECFDF5',
    padding: spacing.sm,
    borderRadius: radii.sm,
    marginTop: spacing.xs,
  },
  appliedPromoInfo: {
    flex: 1,
  },
  appliedPromoCode: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
  },
  appliedPromoSaving: {
    fontSize: 12,
    color: '#047857',
    marginTop: 2,
  },
  removePromoText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    paddingHorizontal: 4,
  },
  billLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  billLabel: {
    fontSize: 13,
    color: '#4B5563',
  },
  billValue: {
    fontSize: 13,
    fontWeight: '500',
    color: '#1F2937',
  },
  billDiscountLabel: {
    fontSize: 13,
    color: '#059669',
    fontWeight: '600',
  },
  billDiscountValue: {
    fontSize: 13,
    color: '#059669',
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: spacing.sm,
  },
  billTotalLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  billTotalLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  billTotalValue: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.primary,
  },
  securityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    padding: spacing.md,
    borderRadius: radii.md,
    marginBottom: spacing.xl,
  },
  securityIcon: {
    fontSize: 22,
    marginRight: spacing.sm,
  },
  securityTextCol: {
    flex: 1,
  },
  securityTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
  },
  securitySubtitle: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
  stickyPayBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  payAmountCol: {
    justifyContent: 'center',
  },
  payAmountLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
  },
  payAmountValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },
  payBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: 14,
    borderRadius: radii.md,
    minWidth: 160,
    alignItems: 'center',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  payBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
