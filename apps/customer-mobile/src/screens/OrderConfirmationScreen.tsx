import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { colors, spacing, radii } from '@localbite/design-tokens';
import { PaymentVerificationResponseDto } from '@localbite/shared-types';

interface OrderConfirmationScreenProps {
  confirmationData: PaymentVerificationResponseDto;
  onViewOrderDetails: (orderId: string) => void;
  onBackToHome: () => void;
}

export const OrderConfirmationScreen: React.FC<OrderConfirmationScreenProps> = ({
  confirmationData,
  onViewOrderDetails,
  onBackToHome,
}) => {
  const orderNumber = confirmationData.publicOrderNo || confirmationData.orderId.substring(0, 8).toUpperCase();

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollContent} contentContainerStyle={styles.scrollInner}>
        {/* Animated Check / Success Pill */}
        <View style={styles.celebrationCircle}>
          <Text style={styles.celebrationEmoji}>🎉</Text>
        </View>

        <Text style={styles.title}>Order Placed Successfully!</Text>
        <Text style={styles.subtitle}>
          Your payment has been securely captured and verified by Razorpay.
        </Text>

        {/* Order Reference Card */}
        <View style={styles.summaryCard}>
          <View style={styles.row}>
            <Text style={styles.label}>Order Number</Text>
            <Text style={styles.orderNumberText}>#{orderNumber}</Text>
          </View>
          <View style={styles.divider} />

          <View style={styles.row}>
            <Text style={styles.label}>Order Status</Text>
            <View style={styles.statusBadge}>
              <Text style={styles.statusBadgeText}>PLACED</Text>
            </View>
          </View>
          <View style={styles.divider} />

          <View style={styles.row}>
            <Text style={styles.label}>Payment Status</Text>
            <View style={styles.paymentBadge}>
              <Text style={styles.paymentBadgeText}>CAPTURED (PAID)</Text>
            </View>
          </View>
        </View>

        {/* Real Status Explanation Card */}
        <View style={styles.statusCard}>
          <Text style={styles.statusStepTitle}>⏳ Waiting for Vendor Acceptance</Text>
          <Text style={styles.statusStepDesc}>
            The street food stall or kitchen has received your order request and will review it shortly.
          </Text>
          <View style={styles.truthBox}>
            <Text style={styles.truthText}>
              ℹ️ LocalBite Real-Time Policy: Rider dispatch and preparation updates will begin once the vendor accepts your order in Phase 07.
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        <TouchableOpacity
          style={styles.viewDetailsBtn}
          onPress={() => onViewOrderDetails(confirmationData.orderId)}
          activeOpacity={0.85}
        >
          <Text style={styles.viewDetailsBtnText}>View Full Order Details</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.homeBtn}
          onPress={onBackToHome}
          activeOpacity={0.8}
        >
          <Text style={styles.homeBtnText}>Back to Home</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    padding: spacing.lg,
    alignItems: 'center',
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxl,
  },
  celebrationCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#DEF7EC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  celebrationEmoji: {
    fontSize: 40,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: spacing.lg,
    lineHeight: 20,
    paddingHorizontal: spacing.md,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    padding: spacing.md,
    width: '100%',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  divider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: spacing.xs,
  },
  label: {
    fontSize: 13,
    color: '#6B7280',
  },
  orderNumberText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  statusBadge: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusBadgeText: {
    color: '#0369A1',
    fontWeight: '700',
    fontSize: 11,
  },
  paymentBadge: {
    backgroundColor: '#DEF7EC',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 12,
  },
  paymentBadgeText: {
    color: '#03543F',
    fontWeight: '700',
    fontSize: 11,
  },
  statusCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.md,
    padding: spacing.md,
    width: '100%',
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  statusStepTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 4,
  },
  statusStepDesc: {
    fontSize: 13,
    color: '#78350F',
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  truthBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.sm,
    padding: spacing.sm,
  },
  truthText: {
    fontSize: 11,
    color: '#6B7280',
    lineHeight: 15,
  },
  viewDetailsBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    width: '100%',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  viewDetailsBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  homeBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  homeBtnText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '600',
  },
});
