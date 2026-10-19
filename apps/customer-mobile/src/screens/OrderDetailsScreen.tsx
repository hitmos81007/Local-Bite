import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
} from 'react-native';
import { colors, spacing, radii } from '@localbite/design-tokens';
import {
  OrderDto,
  PaymentStatus,
  formatPaiseToInr,
  CustomerOrderTrackingDto,
} from '@localbite/shared-types';
import { CustomerApiClient } from '../api/client';
import { useAuth } from '../auth/AuthContext';

interface OrderDetailsScreenProps {
  orderId: string;
  onBack: () => void;
}

export const OrderDetailsScreen: React.FC<OrderDetailsScreenProps> = ({ orderId, onBack }) => {
  const { idToken } = useAuth();
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [tracking, setTracking] = useState<CustomerOrderTrackingDto | null>(null);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Cancellation modal
  const [showCancelModal, setShowCancelModal] = useState<boolean>(false);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [isSubmittingCancel, setIsSubmittingCancel] = useState<boolean>(false);

  // Support ticket modal
  const [showSupportModal, setShowSupportModal] = useState<boolean>(false);
  const [supportCategory, setSupportCategory] = useState<string>('WRONG_ITEM');
  const [supportDesc, setSupportDesc] = useState<string>('');
  const [isSubmittingSupport, setIsSubmittingSupport] = useState<boolean>(false);

  const fetchOrderDetails = async (isManualRefresh = false) => {
    if (!idToken) return;
    try {
      if (isManualRefresh) setRefreshing(true);
      else if (!order) setLoading(true);
      setError(null);
      const [orderData, trackingData, refundsData] = await Promise.all([
        CustomerApiClient.getOrderDetails(orderId, idToken),
        CustomerApiClient.getOrderTracking(orderId, idToken).catch(() => null),
        CustomerApiClient.getOrderRefunds(orderId, idToken).catch(() => []),
      ]);
      setOrder(orderData);
      if (trackingData) setTracking(trackingData);
      if (refundsData) setRefunds(refundsData);
    } catch (err: any) {
      if (!order) {
        setError(err.message || 'Failed to load order details');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRequestCancel = async () => {
    if (!idToken || !cancelReason.trim()) return;
    setIsSubmittingCancel(true);
    setActionNotice(null);
    try {
      await CustomerApiClient.requestOrderCancellation(orderId, cancelReason.trim(), idToken);
      setShowCancelModal(false);
      setCancelReason('');
      setActionNotice(
        'Cancellation request submitted successfully. Our operations team is evaluating policy eligibility.',
      );
      fetchOrderDetails();
    } catch (err: any) {
      setActionNotice(err.message || 'Failed to request cancellation');
    } finally {
      setIsSubmittingCancel(false);
    }
  };

  const handleCreateSupportTicket = async () => {
    if (!idToken || !supportDesc.trim()) return;
    setIsSubmittingSupport(true);
    setActionNotice(null);
    try {
      await CustomerApiClient.createSupportTicket(
        orderId,
        supportCategory,
        supportDesc.trim(),
        'NORMAL',
        idToken,
      );
      setShowSupportModal(false);
      setSupportDesc('');
      setActionNotice(
        'Support case opened. An operations representative has been assigned to your inquiry.',
      );
      fetchOrderDetails();
    } catch (err: any) {
      setActionNotice(err.message || 'Failed to create support ticket');
    } finally {
      setIsSubmittingSupport(false);
    }
  };

  useEffect(() => {
    fetchOrderDetails();
  }, [orderId, idToken]);

  // Periodic polling for active kitchen and delivery states
  useEffect(() => {
    if (!order) return;
    const activeStates = [
      'placed',
      'accepted',
      'preparing',
      'ready_for_pickup',
      'picked_up',
      'en_route',
    ];
    if (!activeStates.includes(order.status.toLowerCase())) return;

    const intervalId = setInterval(() => {
      fetchOrderDetails(false);
    }, 10000); // 10-second polling while order or delivery is active

    return () => clearInterval(intervalId);
  }, [order?.status, orderId, idToken]);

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

  const getStatusDisplay = (statusStr: string) => {
    const s = statusStr.toLowerCase();
    switch (s) {
      case 'placed':
        return {
          badge: 'ORDER PLACED',
          title: 'Order Sent to Kitchen',
          desc: 'Your payment is confirmed. Waiting for the restaurant to accept and assign preparation time.',
          color: '#0284C7',
          bgColor: '#E0F2FE',
          borderColor: '#BAE6FD',
          icon: '⏳',
          stepIndex: 0,
        };
      case 'accepted':
        return {
          badge: 'ORDER ACCEPTED',
          title: 'Restaurant Accepted Your Order',
          desc: order?.estimatedPrepMinutes
            ? `Estimated cooking time: ~${order.estimatedPrepMinutes} minutes.`
            : 'The stall has accepted your order and will begin cooking shortly.',
          color: '#059669',
          bgColor: '#D1FAE5',
          borderColor: '#A7F3D0',
          icon: '👨‍🍳',
          stepIndex: 1,
        };
      case 'preparing':
        return {
          badge: 'PREPARING FOOD',
          title: 'Food is Being Cooked',
          desc: 'The chef is actively preparing and packaging your fresh dishes.',
          color: '#D97706',
          bgColor: '#FEF3C7',
          borderColor: '#FDE68A',
          icon: '🔥',
          stepIndex: 2,
        };
      case 'ready_for_pickup':
        return {
          badge: 'READY FOR PICKUP',
          title: 'Food is Ready & Packed',
          desc: 'Freshly packed and waiting for delivery partner pickup at the stall.',
          color: '#047857',
          bgColor: '#D1FAE5',
          borderColor: '#6EE7B7',
          icon: '📦',
          stepIndex: 3,
        };
      case 'picked_up':
        return {
          badge: 'FOOD PICKED UP',
          title: 'Rider Collected Your Order',
          desc: 'Your delivery partner has safely picked up your package from the stall and is preparing for transit.',
          color: '#0891B2',
          bgColor: '#CFFAFE',
          borderColor: '#A5F3FC',
          icon: '🛵',
          stepIndex: 4,
        };
      case 'en_route':
        return {
          badge: 'OUT FOR DELIVERY',
          title: 'Rider is on the Way to You',
          desc: 'Your delivery partner is en route to your address. Please keep your 4-digit Delivery OTP ready.',
          color: '#7C3AED',
          bgColor: '#EDE9FE',
          borderColor: '#DDD6FE',
          icon: '🚀',
          stepIndex: 5,
        };
      case 'delivered':
        return {
          badge: 'DELIVERED SAFELY',
          title: 'Enjoy Your Street Food!',
          desc: 'Verified delivery completed with OTP. Thank you for supporting hyper-local food stalls!',
          color: '#15803D',
          bgColor: '#DCFCE7',
          borderColor: '#86EFAC',
          icon: '🎉',
          stepIndex: 6,
        };
      case 'cancelled':
        return {
          badge: 'ORDER CANCELLED / REJECTED',
          title: 'Order Could Not Be Fulfilled',
          desc: order?.rejectionReason
            ? `Restaurant reason: "${order.rejectionReason}".`
            : 'The restaurant was unable to accept or fulfill this order.',
          color: '#DC2626',
          bgColor: '#FEE2E2',
          borderColor: '#FECACA',
          icon: '✕',
          stepIndex: -1,
        };
      default:
        return {
          badge: statusStr.toUpperCase(),
          title: 'Order Processing',
          desc: 'Your order is currently progressing through the kitchen.',
          color: '#4B5563',
          bgColor: '#F3F4F6',
          borderColor: '#E5E7EB',
          icon: '📋',
          stepIndex: 0,
        };
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading authoritative order details...</Text>
      </View>
    );
  }

  if (error || !order) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorIcon}>⚠️</Text>
        <Text style={styles.errorTitle}>Could not load order</Text>
        <Text style={styles.errorDesc}>{error || 'Order record not found'}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => fetchOrderDetails(true)}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.backLink} onPress={onBack}>
          <Text style={styles.backLinkText}>← Back to Orders</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const orderNo = order.publicOrderNo || order.id.substring(0, 8).toUpperCase();
  const address = order.addressSnapshot || ({} as any);
  const statusInfo = getStatusDisplay(order.status);
  const isCancelled = order.status.toLowerCase() === 'cancelled';

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.7}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Order #{orderNo}</Text>
        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={() => fetchOrderDetails(true)}
          activeOpacity={0.7}
        >
          <Text style={styles.refreshBtnText}>{refreshing ? '⟳ ...' : '⟳ Refresh'}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollContent}
        contentContainerStyle={styles.scrollInner}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchOrderDetails(true)}
            colors={[colors.primary]}
          />
        }
      >
        {/* Status Stage Banner */}
        <View
          style={[
            styles.statusBanner,
            { backgroundColor: statusInfo.bgColor, borderColor: statusInfo.borderColor },
          ]}
        >
          <View style={styles.statusRow}>
            <View style={styles.statusBadgeWrap}>
              <Text style={styles.statusIcon}>{statusInfo.icon}</Text>
              <Text style={[styles.statusBadgeText, { color: statusInfo.color }]}>
                {statusInfo.badge}
              </Text>
            </View>
            <View style={styles.paymentBadge}>
              <Text style={styles.paymentBadgeText}>
                PAYMENT: {order.paymentStatus.toUpperCase()}
              </Text>
            </View>
          </View>
          <Text style={styles.statusTitle}>{statusInfo.title}</Text>
          <Text style={styles.statusDesc}>{statusInfo.desc}</Text>
          <Text style={styles.orderDateText}>Placed on {formatDate(order.placedAt)}</Text>
        </View>

        {/* Customer Delivery OTP Card */}
        {tracking?.customerDeliveryOtp &&
          !['delivered', 'cancelled'].includes(order.status.toLowerCase()) && (
            <View style={styles.otpCard}>
              <View style={styles.otpHeaderRow}>
                <Text style={styles.otpIcon}>🔒</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.otpBadge}>DELIVERY VERIFICATION CODE</Text>
                  <Text style={styles.otpInstruction}>
                    Share this 4-digit code with your delivery partner upon arrival:
                  </Text>
                </View>
              </View>
              <View style={styles.otpBox}>
                <Text style={styles.otpCode}>{tracking.customerDeliveryOtp}</Text>
              </View>
              <Text style={styles.otpSecurityNote}>
                ✓ Keep this confidential until you inspect and receive your food packages.
              </Text>
            </View>
          )}

        {/* Assigned Delivery Partner & Realtime GPS Telemetry Card */}
        {tracking?.rider && (
          <View style={styles.riderCard}>
            <View style={styles.riderHeader}>
              <View style={styles.riderAvatar}>
                <Text style={styles.riderAvatarText}>🛵</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.riderName}>{tracking.rider.displayName}</Text>
                <Text style={styles.riderVehicle}>
                  {tracking.rider.vehicleType} • {tracking.rider.maskedPhone}
                </Text>
              </View>
              <View style={styles.partnerTag}>
                <Text style={styles.partnerTagText}>Assigned Partner</Text>
              </View>
            </View>

            {/* GPS Telemetry Indicator */}
            <View style={styles.riderTelemetryRow}>
              <View
                style={[
                  styles.telemetryDot,
                  tracking.rider.isLocationStale && styles.telemetryDotStale,
                ]}
              />
              <Text
                style={[
                  styles.telemetryText,
                  tracking.rider.isLocationStale && styles.telemetryTextStale,
                ]}
              >
                {tracking.rider.isLocationStale
                  ? '⚠️ GPS telemetry temporarily delayed (>2m)'
                  : '📍 Live GPS: Active telemetry connection'}
              </Text>
            </View>
            {tracking.distanceMeters ? (
              <Text style={styles.riderDistanceText}>
                Trip Distance: ~{(tracking.distanceMeters / 1000).toFixed(1)} km • Single-stall
                transit
              </Text>
            ) : null}
          </View>
        )}

        {/* 6-Step Operational Progress Stepper */}
        {!isCancelled && (
          <View style={styles.stepperCard}>
            <Text style={styles.cardHeader}>DELIVERY LIFECYCLE PROGRESS</Text>
            <View style={styles.stepperRow}>
              {[
                { label: 'Placed', idx: 0 },
                { label: 'Accepted', idx: 1 },
                { label: 'Cooking', idx: 2 },
                { label: 'Ready', idx: 3 },
                { label: 'Picked Up', idx: 4 },
                { label: 'En Route', idx: 5 },
                { label: 'Delivered', idx: 6 },
              ].map((step, i) => {
                const isPassed = statusInfo.stepIndex > step.idx;
                const isCurrent = statusInfo.stepIndex === step.idx;
                return (
                  <React.Fragment key={step.label}>
                    <View style={styles.stepItem}>
                      <View
                        style={[
                          styles.stepCircle,
                          isPassed && styles.stepCirclePassed,
                          isCurrent && styles.stepCircleCurrent,
                        ]}
                      >
                        <Text
                          style={[
                            styles.stepNumber,
                            (isPassed || isCurrent) && styles.stepNumberActive,
                          ]}
                        >
                          {isPassed ? '✓' : step.idx + 1}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.stepLabel,
                          (isPassed || isCurrent) && styles.stepLabelActive,
                        ]}
                      >
                        {step.label}
                      </Text>
                    </View>
                    {i < 6 && (
                      <View
                        style={[
                          styles.stepLine,
                          statusInfo.stepIndex > step.idx && styles.stepLinePassed,
                        ]}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </View>
          </View>
        )}

        {/* Estimated Prep Time Card (When vendor provided estimate) */}
        {order.estimatedPrepMinutes ? (
          <View style={styles.prepEstimateCard}>
            <Text style={styles.prepEstimateIcon}>⏱️</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.prepEstimateTitle}>
                Estimated Cooking Time: ~{order.estimatedPrepMinutes} Mins
              </Text>
              <Text style={styles.prepEstimateDesc}>
                Set authoritatively by the vendor upon accepting your order.
              </Text>
            </View>
          </View>
        ) : null}

        {/* Rejection / Refund Information Notice */}
        {isCancelled && (
          <View style={styles.refundNoticeCard}>
            <Text style={styles.refundNoticeTitle}>💰 REFUND STATUS</Text>
            <Text style={styles.refundNoticeDesc}>
              {order.paymentStatus === PaymentStatus.CAPTURED ||
              (order.paymentStatus as string).toLowerCase() === 'captured'
                ? `A full refund of ${formatPaiseToInr(order.totalPaise)} has been registered. The amount is scheduled to be credited back to your original payment method. Normal banking settlement takes 3–5 business days.`
                : 'This order was not charged or payment was not captured.'}
            </Text>
          </View>
        )}

        {/* Vendor Card */}
        <View style={styles.sectionCard}>
          <Text style={styles.cardHeader}>RESTAURANT / STALL</Text>
          <Text style={styles.outletName}>{order.outletName || 'Local Street Food Vendor'}</Text>
          {order.outletPickupAddress ? (
            <Text style={styles.outletAddressText}>{order.outletPickupAddress}</Text>
          ) : null}
        </View>

        {/* Ordered Items (Immutable snapshot) */}
        <View style={styles.sectionCard}>
          <Text style={styles.cardHeader}>ITEMS ORDERED</Text>
          {order.items && order.items.length > 0 ? (
            order.items.map((item, idx) => (
              <View key={item.id || idx} style={styles.itemRow}>
                <View style={styles.itemDetails}>
                  <Text style={styles.itemName}>
                    {item.name} × {item.quantity}
                  </Text>
                  {item.note && <Text style={styles.itemNotes}>Note: {item.note}</Text>}
                </View>
                <Text style={styles.itemPrice}>
                  {formatPaiseToInr(item.lineTotalPaise || item.unitPricePaise * item.quantity)}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptyItemsText}>Snapshot items unavailable</Text>
          )}
        </View>

        {/* Authoritative Bill Breakdown */}
        <View style={styles.sectionCard}>
          <Text style={styles.cardHeader}>BILL BREAKDOWN</Text>

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Item Subtotal</Text>
            <Text style={styles.billValue}>{formatPaiseToInr(order.foodSubtotalPaise)}</Text>
          </View>

          {order.packagingPaise > 0 && (
            <View style={styles.billRow}>
              <Text style={styles.billLabel}>Packaging Charge</Text>
              <Text style={styles.billValue}>{formatPaiseToInr(order.packagingPaise)}</Text>
            </View>
          )}

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Delivery Fee</Text>
            <Text style={styles.billValue}>{formatPaiseToInr(order.deliveryFeePaise)}</Text>
          </View>

          {order.platformFeePaise > 0 && (
            <View style={styles.billRow}>
              <Text style={styles.billLabel}>Platform Fee</Text>
              <Text style={styles.billValue}>{formatPaiseToInr(order.platformFeePaise)}</Text>
            </View>
          )}

          {order.discountPaise > 0 && (
            <View style={styles.billRow}>
              <Text style={[styles.billLabel, styles.discountText]}>Discount Applied</Text>
              <Text style={[styles.billValue, styles.discountText]}>
                -{formatPaiseToInr(order.discountPaise)}
              </Text>
            </View>
          )}

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>GST & Restaurant Taxes</Text>
            <Text style={styles.billValue}>{formatPaiseToInr(order.taxTotalPaise)}</Text>
          </View>

          <View style={styles.totalDivider} />

          <View style={styles.billRow}>
            <Text style={styles.totalLabel}>Total Paid</Text>
            <Text style={styles.totalValue}>{formatPaiseToInr(order.totalPaise)}</Text>
          </View>
        </View>

        {/* Delivery Address Snapshot */}
        <View style={styles.sectionCard}>
          <Text style={styles.cardHeader}>DELIVERY ADDRESS</Text>
          <Text style={styles.addressLine}>
            {[address.line1, address.line2, address.locality, address.city, address.postcode]
              .filter(Boolean)
              .join(', ') || 'Saved delivery address'}
          </Text>
          {address.serviceNote && (
            <Text style={styles.serviceNote}>Delivery note: "{address.serviceNote}"</Text>
          )}
        </View>

        {/* Order Lifecycle Timeline */}
        <View style={styles.sectionCard}>
          <Text style={styles.cardHeader}>ORDER TIMELINE</Text>
          {order.timeline && order.timeline.length > 0 ? (
            order.timeline.map((evt, idx) => (
              <View key={idx} style={styles.timelineRow}>
                <View style={styles.timelineDot} />
                <View style={styles.timelineContent}>
                  <Text style={styles.timelineStatus}>{evt.status.toUpperCase()}</Text>
                  {evt.reasonCode && <Text style={styles.timelineNote}>{evt.reasonCode}</Text>}
                  <Text style={styles.timelineTime}>{formatDate(evt.occurredAt)}</Text>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.timelineRow}>
              <View style={styles.timelineDot} />
              <View style={styles.timelineContent}>
                <Text style={styles.timelineStatus}>ORDER PLACED</Text>
                <Text style={styles.timelineNote}>Order confirmed & payment verified.</Text>
                <Text style={styles.timelineTime}>{formatDate(order.placedAt)}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Action Notice */}
        {actionNotice && (
          <View
            style={{
              backgroundColor: '#ECFDF5',
              borderColor: '#10B981',
              borderWidth: 1,
              borderRadius: radii.md,
              padding: spacing.md,
              marginHorizontal: spacing.md,
              marginBottom: spacing.md,
            }}
          >
            <Text style={{ fontSize: 13, color: '#065F46', fontWeight: '600' }}>
              {actionNotice}
            </Text>
          </View>
        )}

        {/* Real Refund Status Section if any exist */}
        {refunds.length > 0 && (
          <View style={styles.sectionCard}>
            <Text style={styles.cardHeader}>REFUND STATUS</Text>
            {refunds.map((rfnd, rIdx) => (
              <View
                key={rfnd.id || rIdx}
                style={{
                  backgroundColor: '#F8FAFC',
                  borderRadius: radii.sm,
                  padding: spacing.sm,
                  marginTop: spacing.xs,
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                }}
              >
                <View
                  style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}
                >
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#1E293B' }}>
                    {formatPaiseToInr(rfnd.amountPaise)}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: rfnd.status === 'COMPLETED' ? '#059669' : '#D97706',
                    }}
                  >
                    {rfnd.status === 'COMPLETED'
                      ? 'Refund completed'
                      : rfnd.status === 'APPROVED'
                        ? 'Refund approved'
                        : 'Refund under review'}
                  </Text>
                </View>
                <Text style={{ fontSize: 12, color: '#64748B' }}>Reason: {rfnd.reason}</Text>
                {rfnd.providerRefundId && (
                  <Text style={{ fontSize: 11, color: '#94A3B8', marginTop: 2 }}>
                    Gateway Ref: {rfnd.providerRefundId}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Phase 09 Support & Cancellation Action Buttons */}
        <View style={{ paddingHorizontal: spacing.md, gap: spacing.sm, marginBottom: spacing.lg }}>
          {['placed', 'accepted', 'preparing', 'confirmed'].includes(
            order.status.toLowerCase(),
          ) && (
            <TouchableOpacity
              style={{
                backgroundColor: '#FEF2F2',
                borderColor: '#FCA5A5',
                borderWidth: 1,
                borderRadius: radii.md,
                paddingVertical: spacing.md,
                alignItems: 'center',
              }}
              onPress={() => setShowCancelModal(true)}
            >
              <Text style={{ color: '#DC2626', fontSize: 14, fontWeight: '700' }}>
                Request Order Cancellation
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={{
              backgroundColor: '#FFFFFF',
              borderColor: colors.primary,
              borderWidth: 1,
              borderRadius: radii.md,
              paddingVertical: spacing.md,
              alignItems: 'center',
            }}
            onPress={() => setShowSupportModal(true)}
          >
            <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '700' }}>
              🎧 Need Help? Open Support Ticket
            </Text>
          </TouchableOpacity>
        </View>

        {/* Cancellation Modal */}
        <Modal visible={showCancelModal} transparent animationType="slide">
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(0,0,0,0.5)',
              justifyContent: 'center',
              padding: spacing.lg,
            }}
          >
            <View
              style={{ backgroundColor: '#FFFFFF', borderRadius: radii.lg, padding: spacing.lg }}
            >
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: '700',
                  color: '#1E293B',
                  marginBottom: spacing.xs,
                }}
              >
                Cancel Order
              </Text>
              <Text style={{ fontSize: 13, color: '#64748B', marginBottom: spacing.md }}>
                Please provide the reason for your cancellation. Policy eligibility and refund
                capacity will be evaluated by operations.
              </Text>
              <TextInput
                style={{
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: radii.md,
                  padding: spacing.sm,
                  fontSize: 14,
                  color: '#1E293B',
                  minHeight: 80,
                  textAlignVertical: 'top',
                  marginBottom: spacing.md,
                }}
                placeholder="Why do you need to cancel this order?"
                multiline
                numberOfLines={3}
                value={cancelReason}
                onChangeText={setCancelReason}
              />
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }}>
                <TouchableOpacity
                  style={{ paddingVertical: spacing.sm, paddingHorizontal: spacing.md }}
                  onPress={() => setShowCancelModal(false)}
                >
                  <Text style={{ fontSize: 14, color: '#64748B', fontWeight: '600' }}>
                    Keep Order
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    backgroundColor: '#DC2626',
                    paddingVertical: spacing.sm,
                    paddingHorizontal: spacing.lg,
                    borderRadius: radii.md,
                  }}
                  disabled={isSubmittingCancel || !cancelReason.trim()}
                  onPress={handleRequestCancel}
                >
                  <Text style={{ fontSize: 14, color: '#FFFFFF', fontWeight: '700' }}>
                    {isSubmittingCancel ? 'Submitting...' : 'Confirm Cancel'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Support Ticket Modal */}
        <Modal visible={showSupportModal} transparent animationType="slide">
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(0,0,0,0.5)',
              justifyContent: 'center',
              padding: spacing.lg,
            }}
          >
            <View
              style={{ backgroundColor: '#FFFFFF', borderRadius: radii.lg, padding: spacing.lg }}
            >
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: '700',
                  color: '#1E293B',
                  marginBottom: spacing.xs,
                }}
              >
                Customer Support Request
              </Text>
              <Text style={{ fontSize: 13, color: '#64748B', marginBottom: spacing.sm }}>
                Select the issue category:
              </Text>

              {/* Category picker pills */}
              <View
                style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.md }}
              >
                {[
                  { label: 'Wrong Item', val: 'WRONG_ITEM' },
                  { label: 'Food Quality', val: 'FOOD_QUALITY' },
                  { label: 'Delivery Delay', val: 'DELIVERY_DELAY' },
                  { label: 'Damaged Packaging', val: 'DAMAGED_PACKAGING' },
                  { label: 'Payment Issue', val: 'PAYMENT_ISSUE' },
                ].map((cat) => (
                  <TouchableOpacity
                    key={cat.val}
                    style={{
                      paddingVertical: 4,
                      paddingHorizontal: 8,
                      borderRadius: radii.sm,
                      backgroundColor: supportCategory === cat.val ? colors.primary : '#F1F5F9',
                    }}
                    onPress={() => setSupportCategory(cat.val)}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: supportCategory === cat.val ? '#FFFFFF' : '#475569',
                      }}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                style={{
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: radii.md,
                  padding: spacing.sm,
                  fontSize: 14,
                  color: '#1E293B',
                  minHeight: 80,
                  textAlignVertical: 'top',
                  marginBottom: spacing.md,
                }}
                placeholder="Describe your issue in detail for our support team..."
                multiline
                numberOfLines={3}
                value={supportDesc}
                onChangeText={setSupportDesc}
              />

              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }}>
                <TouchableOpacity
                  style={{ paddingVertical: spacing.sm, paddingHorizontal: spacing.md }}
                  onPress={() => setShowSupportModal(false)}
                >
                  <Text style={{ fontSize: 14, color: '#64748B', fontWeight: '600' }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    backgroundColor: colors.primary,
                    paddingVertical: spacing.sm,
                    paddingHorizontal: spacing.lg,
                    borderRadius: radii.md,
                  }}
                  disabled={isSubmittingSupport || !supportDesc.trim()}
                  onPress={handleCreateSupportTicket}
                >
                  <Text style={{ fontSize: 14, color: '#FFFFFF', fontWeight: '700' }}>
                    {isSubmittingSupport ? 'Submitting...' : 'Submit Ticket'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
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
  refreshBtn: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  refreshBtnText: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: '600',
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    padding: spacing.md,
    paddingBottom: 40,
  },
  statusBanner: {
    borderRadius: radii.card,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  statusBadgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  statusBadgeText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  paymentBadge: {
    backgroundColor: '#DEF7EC',
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: 8,
  },
  paymentBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#03543F',
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  statusDesc: {
    fontSize: 13,
    color: '#374151',
    lineHeight: 18,
    marginBottom: 6,
  },
  orderDateText: {
    fontSize: 11,
    color: '#6B7280',
  },
  stepperCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.card,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  stepItem: {
    alignItems: 'center',
    width: 60,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stepCircleCurrent: {
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: '#059669',
  },
  stepCirclePassed: {
    backgroundColor: '#059669',
  },
  stepNumber: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
  },
  stepNumberActive: {
    color: '#FFFFFF',
  },
  stepLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: '#6B7280',
  },
  stepLabelActive: {
    color: '#111827',
    fontWeight: '700',
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#E5E7EB',
    marginBottom: 16,
  },
  stepLinePassed: {
    backgroundColor: '#059669',
  },
  prepEstimateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: radii.card,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  prepEstimateIcon: {
    fontSize: 24,
    marginRight: spacing.sm,
  },
  prepEstimateTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  prepEstimateDesc: {
    fontSize: 12,
    color: '#3B82F6',
    marginTop: 2,
  },
  refundNoticeCard: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: radii.card,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  refundNoticeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#B91C1C',
    marginBottom: 4,
  },
  refundNoticeDesc: {
    fontSize: 12,
    color: '#7F1D1D',
    lineHeight: 17,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.card,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
  },
  outletName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  outletAddressText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: '#F9FAFB',
  },
  itemDetails: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  itemNotes: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  emptyItemsText: {
    fontSize: 13,
    color: '#9CA3AF',
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  billLabel: {
    fontSize: 13,
    color: '#4B5563',
  },
  billValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  discountText: {
    color: '#059669',
  },
  totalDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: spacing.sm,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  addressLine: {
    fontSize: 13,
    color: '#374151',
    lineHeight: 18,
  },
  serviceNote: {
    fontSize: 12,
    color: '#6B7280',
    fontStyle: 'italic',
    marginTop: 4,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
    marginTop: 4,
    marginRight: spacing.sm,
  },
  timelineContent: {
    flex: 1,
  },
  timelineStatus: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  timelineNote: {
    fontSize: 12,
    color: '#4B5563',
    marginTop: 2,
  },
  timelineTime: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 2,
  },
  infoBox: {
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    padding: spacing.md,
    marginTop: spacing.xs,
  },
  infoText: {
    fontSize: 12,
    color: '#6B7280',
    lineHeight: 16,
  },
  otpCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: radii.card,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  otpHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  otpIcon: {
    fontSize: 24,
  },
  otpBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.5,
  },
  otpInstruction: {
    fontSize: 12,
    color: '#78350F',
    marginTop: 2,
  },
  otpBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#F59E0B',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    marginVertical: spacing.xs,
  },
  otpCode: {
    fontSize: 32,
    fontWeight: '900',
    color: '#B45309',
    letterSpacing: 10,
  },
  otpSecurityNote: {
    fontSize: 11,
    color: '#92400E',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 2,
  },
  riderCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: radii.card,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  riderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  riderAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  riderAvatarText: {
    fontSize: 22,
  },
  riderName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
  },
  riderVehicle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  partnerTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  partnerTagText: {
    color: '#15803D',
    fontSize: 10,
    fontWeight: '800',
  },
  riderTelemetryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 6,
  },
  telemetryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16A34A',
  },
  telemetryDotStale: {
    backgroundColor: '#F59E0B',
  },
  telemetryText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#15803D',
  },
  telemetryTextStale: {
    color: '#D97706',
  },
  riderDistanceText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 3,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  loadingText: {
    marginTop: spacing.sm,
    color: '#6B7280',
    fontSize: 14,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: spacing.sm,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  errorDesc: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: spacing.md,
  },
  retryBtn: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.card,
    marginBottom: spacing.xs,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  backLink: {
    paddingVertical: spacing.xs,
  },
  backLinkText: {
    color: colors.primary,
    fontSize: 14,
  },
});
