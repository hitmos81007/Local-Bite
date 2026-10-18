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
import { colors, spacing, radii } from '@localbite/design-tokens';
import {
  formatPaiseToInr,
  InitiateCheckoutResponseDto,
  PaymentVerificationResponseDto,
  OrderStatus,
  PaymentStatus,
} from '@localbite/shared-types';
import { CustomerApiClient } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../context/CartContext';

interface PaymentProcessingScreenProps {
  initiationData: InitiateCheckoutResponseDto;
  onPaymentSuccess: (result: PaymentVerificationResponseDto) => void;
  onPaymentFailed: (errorMsg: string) => void;
  onCancel: () => void;
}

type PaymentFlowState =
  | 'SELECTION'
  | 'PROCESSING_GATEWAY'
  | 'VERIFYING_SERVER'
  | 'FAILED'
  | 'CANCELLED'
  | 'DELAYED_RECHECK';

export const PaymentProcessingScreen: React.FC<PaymentProcessingScreenProps> = ({
  initiationData,
  onPaymentSuccess,
  onPaymentFailed,
  onCancel,
}) => {
  const { idToken } = useAuth();
  const { clearCart } = useCart();

  const [flowState, setFlowState] = useState<PaymentFlowState>('SELECTION');
  const [selectedMethod, setSelectedMethod] = useState<'UPI' | 'CARD' | 'NETBANKING'>('UPI');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const amountFormatted = formatPaiseToInr(initiationData.amountPaise);

  /**
   * Complete payment simulation / gateway callback
   * In sandbox mode, produces test signatures and invokes the server's verification endpoint.
   */
  const handleSimulatePayment = async (outcome: 'SUCCESS' | 'FAIL' | 'CANCEL') => {
    if (!idToken) {
      Alert.alert('Session Expired', 'Please sign in to complete payment');
      return;
    }

    if (outcome === 'CANCEL') {
      setFlowState('CANCELLED');
      return;
    }

    if (outcome === 'FAIL') {
      setFlowState('FAILED');
      setErrorMessage('Payment was declined by the bank or gateway simulator.');
      return;
    }

    // SUCCESS flow:
    try {
      setFlowState('PROCESSING_GATEWAY');
      setStatusMessage('Razorpay processing transaction...');

      // Small delay simulating gateway completion
      await new Promise((resolve) => setTimeout(resolve, 800));

      setFlowState('VERIFYING_SERVER');
      setStatusMessage('Verifying payment signature with LocalBite server...');

      const mockPaymentId = `pay_mock_${Date.now()}`;
      // In mock mode, razorpay.adapter accepts mock_sig_ or test_mock_signature
      const mockSignature = `mock_sig_${initiationData.providerOrderId}_${mockPaymentId}`;

      const verificationPayload = {
        payment_attempt_id: initiationData.paymentAttemptId,
        razorpay_order_id: initiationData.providerOrderId,
        razorpay_payment_id: mockPaymentId,
        razorpay_signature: mockSignature,
      };

      const verificationResult = await CustomerApiClient.verifyPayment(
        verificationPayload,
        idToken,
      );

      // On successful verification and order placement, clear the active cart
      await clearCart();
      onPaymentSuccess(verificationResult);
    } catch (err: any) {
      setFlowState('FAILED');
      const msg = err.message || 'Payment verification failed on server.';
      setErrorMessage(msg);
      onPaymentFailed(msg);
    }
  };

  /**
   * Safe check for delayed webhook/payment confirmation
   */
  const handleCheckPendingStatus = async () => {
    if (!idToken) return;
    try {
      setFlowState('VERIFYING_SERVER');
      setStatusMessage('Checking payment status with server...');
      const statusRes = await CustomerApiClient.getPaymentStatus(
        initiationData.paymentAttemptId,
        idToken,
      );

      if (statusRes.status === 'captured') {
        await clearCart();
        onPaymentSuccess({
          success: true,
          orderId: initiationData.orderId,
          publicOrderNo: (initiationData.publicOrderNo || initiationData.paymentAttemptId.substring(0, 8)).toUpperCase(),
          status: OrderStatus.PLACED,
          paymentStatus: PaymentStatus.CAPTURED,
          message: 'Payment verified successfully',
        });
      } else {
        setFlowState('DELAYED_RECHECK');
        setStatusMessage(
          `Payment status is currently "${statusRes.status}". If debited, your order will update automatically via webhook.`,
        );
      }
    } catch (err: any) {
      setFlowState('FAILED');
      setErrorMessage(err.message || 'Unable to retrieve payment status.');
    }
  };

  // 1. Processing or Verifying state
  if (flowState === 'PROCESSING_GATEWAY' || flowState === 'VERIFYING_SERVER') {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.processingTitle}>
          {flowState === 'PROCESSING_GATEWAY'
            ? 'Processing with Razorpay'
            : 'Authorizing & Confirming Order'}
        </Text>
        <Text style={styles.processingSub}>{statusMessage}</Text>
        <View style={styles.warningBox}>
          <Text style={styles.warningText}>
            🔒 Do not close the app or tap back while we secure your payment and confirm your order.
          </Text>
        </View>
      </View>
    );
  }

  // 2. Failed state
  if (flowState === 'FAILED') {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorIcon}>❌</Text>
        <Text style={styles.resultTitle}>Payment Failed</Text>
        <Text style={styles.resultDesc}>{errorMessage}</Text>
        <Text style={styles.hintText}>
          No money has been permanently deducted. If your account was charged, a refund will automatically be initiated.
        </Text>

        <TouchableOpacity
          style={styles.retryBtn}
          onPress={() => setFlowState('SELECTION')}
          activeOpacity={0.8}
        >
          <Text style={styles.retryBtnText}>Retry Payment ({amountFormatted})</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.checkStatusBtn}
          onPress={handleCheckPendingStatus}
          activeOpacity={0.8}
        >
          <Text style={styles.checkStatusBtnText}>Recheck Bank Status</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelLink} onPress={onCancel} activeOpacity={0.7}>
          <Text style={styles.cancelLinkText}>Return to Checkout</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 3. Cancelled state
  if (flowState === 'CANCELLED') {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorIcon}>↩️</Text>
        <Text style={styles.resultTitle}>Payment Cancelled</Text>
        <Text style={styles.resultDesc}>
          You cancelled the checkout session. Your cart and quote remain saved.
        </Text>

        <TouchableOpacity
          style={styles.retryBtn}
          onPress={() => setFlowState('SELECTION')}
          activeOpacity={0.8}
        >
          <Text style={styles.retryBtnText}>Pay Now ({amountFormatted})</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelLink} onPress={onCancel} activeOpacity={0.7}>
          <Text style={styles.cancelLinkText}>Return to Checkout</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 4. Delayed Recheck state
  if (flowState === 'DELAYED_RECHECK') {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorIcon}>⏳</Text>
        <Text style={styles.resultTitle}>Payment Processing</Text>
        <Text style={styles.resultDesc}>{statusMessage}</Text>
        <Text style={styles.hintText}>
          Reference: {initiationData.paymentAttemptId}
        </Text>

        <TouchableOpacity
          style={styles.retryBtn}
          onPress={handleCheckPendingStatus}
          activeOpacity={0.8}
        >
          <Text style={styles.retryBtnText}>Refresh Status</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelLink} onPress={onCancel} activeOpacity={0.7}>
          <Text style={styles.cancelLinkText}>View Order History</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 5. Default Selection Screen (C09)
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onCancel} activeOpacity={0.7}>
          <Text style={styles.backBtnText}>← Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Select Payment Method</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.scrollContent} contentContainerStyle={styles.scrollInner}>
        {/* Total Payable Summary Card */}
        <View style={styles.amountCard}>
          <Text style={styles.amountLabel}>Total Payable</Text>
          <Text style={styles.amountValue}>{amountFormatted}</Text>
          <View style={styles.securityPill}>
            <Text style={styles.securityPillText}>🔒 100% Encrypted & PCI-DSS Compliant</Text>
          </View>
        </View>

        {/* Razorpay Test Mode Banner */}
        <View style={styles.testModeBanner}>
          <Text style={styles.testBadge}>TEST SANDBOX</Text>
          <Text style={styles.testModeText}>
            Razorpay Test Mode Active. You can complete sandbox test payments safely without real money.
          </Text>
        </View>

        {/* Payment Methods */}
        <Text style={styles.sectionHeading}>PAYMENT OPTIONS</Text>

        {/* UPI Option */}
        <TouchableOpacity
          style={[styles.methodCard, selectedMethod === 'UPI' && styles.methodCardSelected]}
          onPress={() => setSelectedMethod('UPI')}
          activeOpacity={0.8}
        >
          <View style={styles.methodHeader}>
            <Text style={styles.methodIcon}>⚡</Text>
            <View style={styles.methodInfo}>
              <Text style={styles.methodTitle}>UPI (Instant & Free)</Text>
              <Text style={styles.methodSub}>Google Pay, PhonePe, Paytm, CRED & UPI ID</Text>
            </View>
            <View
              style={[
                styles.radioCircle,
                selectedMethod === 'UPI' && styles.radioCircleSelected,
              ]}
            >
              {selectedMethod === 'UPI' && <View style={styles.radioDot} />}
            </View>
          </View>
        </TouchableOpacity>

        {/* Card Option */}
        <TouchableOpacity
          style={[styles.methodCard, selectedMethod === 'CARD' && styles.methodCardSelected]}
          onPress={() => setSelectedMethod('CARD')}
          activeOpacity={0.8}
        >
          <View style={styles.methodHeader}>
            <Text style={styles.methodIcon}>💳</Text>
            <View style={styles.methodInfo}>
              <Text style={styles.methodTitle}>Credit / Debit Cards</Text>
              <Text style={styles.methodSub}>Visa, MasterCard, RuPay, Maestro</Text>
            </View>
            <View
              style={[
                styles.radioCircle,
                selectedMethod === 'CARD' && styles.radioCircleSelected,
              ]}
            >
              {selectedMethod === 'CARD' && <View style={styles.radioDot} />}
            </View>
          </View>
        </TouchableOpacity>

        {/* NetBanking Option */}
        <TouchableOpacity
          style={[
            styles.methodCard,
            selectedMethod === 'NETBANKING' && styles.methodCardSelected,
          ]}
          onPress={() => setSelectedMethod('NETBANKING')}
          activeOpacity={0.8}
        >
          <View style={styles.methodHeader}>
            <Text style={styles.methodIcon}>🏦</Text>
            <View style={styles.methodInfo}>
              <Text style={styles.methodTitle}>Net Banking</Text>
              <Text style={styles.methodSub}>HDFC, ICICI, SBI, Axis, Kotak & 50+ Banks</Text>
            </View>
            <View
              style={[
                styles.radioCircle,
                selectedMethod === 'NETBANKING' && styles.radioCircleSelected,
              ]}
            >
              {selectedMethod === 'NETBANKING' && <View style={styles.radioDot} />}
            </View>
          </View>
        </TouchableOpacity>

        {/* Test Mode Simulation Actions */}
        <View style={styles.sandboxActionsContainer}>
          <Text style={styles.sandboxHeading}>SANDBOX TEST ACTIONS</Text>
          <TouchableOpacity
            style={styles.sandboxSuccessBtn}
            onPress={() => handleSimulatePayment('SUCCESS')}
            activeOpacity={0.8}
          >
            <Text style={styles.sandboxSuccessText}>
              ✓ Complete Test Payment ({amountFormatted})
            </Text>
          </TouchableOpacity>

          <View style={styles.sandboxRow}>
            <TouchableOpacity
              style={styles.sandboxFailBtn}
              onPress={() => handleSimulatePayment('FAIL')}
              activeOpacity={0.8}
            >
              <Text style={styles.sandboxFailText}>Simulate Bank Decline</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sandboxCancelBtn}
              onPress={() => handleSimulatePayment('CANCEL')}
              activeOpacity={0.8}
            >
              <Text style={styles.sandboxCancelText}>Simulate User Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Pay Button */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.payBtn}
          onPress={() => handleSimulatePayment('SUCCESS')}
          activeOpacity={0.85}
        >
          <Text style={styles.payBtnText}>Pay {amountFormatted} via Razorpay</Text>
        </TouchableOpacity>
      </View>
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
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  backBtn: {
    paddingVertical: spacing.xs,
  },
  backBtnText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  headerSpacer: {
    width: 60,
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    padding: spacing.md,
    paddingBottom: 100,
  },
  amountCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.card,
    padding: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  amountLabel: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  amountValue: {
    fontSize: 32,
    fontWeight: '800',
    color: '#111827',
    marginVertical: spacing.xs,
  },
  securityPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 20,
    marginTop: 4,
  },
  securityPillText: {
    fontSize: 11,
    color: '#065F46',
    fontWeight: '600',
  },
  testModeBanner: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 8,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  testBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
    marginBottom: 2,
  },
  testModeText: {
    fontSize: 12,
    color: '#92400E',
    lineHeight: 16,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    marginBottom: spacing.xs,
    letterSpacing: 0.5,
  },
  methodCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  methodCardSelected: {
    borderColor: colors.primary,
    backgroundColor: '#FFF9F5',
  },
  methodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  methodIcon: {
    fontSize: 24,
    marginRight: spacing.sm,
  },
  methodInfo: {
    flex: 1,
  },
  methodTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  methodSub: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    borderColor: colors.primary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  sandboxActionsContainer: {
    marginTop: spacing.md,
    backgroundColor: '#F9FAFB',
    borderRadius: radii.card,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sandboxHeading: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4B5563',
    marginBottom: spacing.sm,
  },
  sandboxSuccessBtn: {
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  sandboxSuccessText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  sandboxRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  sandboxFailBtn: {
    flex: 1,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    paddingVertical: spacing.xs,
    alignItems: 'center',
  },
  sandboxFailText: {
    color: '#DC2626',
    fontWeight: '600',
    fontSize: 11,
  },
  sandboxCancelBtn: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    paddingVertical: spacing.xs,
    alignItems: 'center',
  },
  sandboxCancelText: {
    color: '#4B5563',
    fontWeight: '600',
    fontSize: 11,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  payBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.card,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  payBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  processingTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginTop: spacing.md,
    textAlign: 'center',
  },
  processingSub: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  warningBox: {
    marginTop: spacing.xl,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  warningText: {
    fontSize: 12,
    color: '#92400E',
    textAlign: 'center',
    lineHeight: 16,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: spacing.sm,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  resultDesc: {
    fontSize: 14,
    color: '#4B5563',
    textAlign: 'center',
    marginBottom: spacing.sm,
    lineHeight: 20,
  },
  hintText: {
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  retryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.card,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
    width: '100%',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  checkStatusBtn: {
    backgroundColor: '#F3F4F6',
    borderRadius: radii.card,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
    width: '100%',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  checkStatusBtnText: {
    color: '#374151',
    fontWeight: '600',
    fontSize: 14,
  },
  cancelLink: {
    paddingVertical: spacing.xs,
  },
  cancelLinkText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 14,
  },
});
