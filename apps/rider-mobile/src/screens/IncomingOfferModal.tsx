import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { DeliveryOfferDto } from '@localbite/shared-types';

interface IncomingOfferModalProps {
  offer: DeliveryOfferDto | null;
  visible: boolean;
  onAccept: (offerId: string) => Promise<void>;
  onDecline: (offerId: string) => Promise<void>;
}

export const IncomingOfferModal: React.FC<IncomingOfferModalProps> = ({
  offer,
  visible,
  onAccept,
  onDecline,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(45);
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!offer || !visible) return;

    const expiryTime = new Date(offer.expiresAt).getTime();
    const updateCountdown = () => {
      const diff = Math.max(0, Math.round((expiryTime - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff <= 0) {
        onDecline(offer.id);
      }
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [offer, visible, onDecline]);

  if (!offer) return null;

  const handleAccept = async () => {
    setActionLoading(true);
    try {
      await onAccept(offer.id);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDecline = async () => {
    setActionLoading(true);
    try {
      await onDecline(offer.id);
    } finally {
      setActionLoading(false);
    }
  };

  const distanceKm = offer.distanceMeters ? (offer.distanceMeters / 1000).toFixed(1) : '2.5';
  const durationMins = offer.estimatedDurationSecs
    ? Math.round(offer.estimatedDurationSecs / 60)
    : 15;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>⚡ INCOMING DELIVERY OFFER</Text>
            </View>
            <View style={styles.timerCircle}>
              <Text style={styles.timerText}>{secondsLeft}s</Text>
            </View>
          </View>

          <View style={styles.payContainer}>
            <Text style={styles.payLabel}>Expected Earning</Text>
            <Text style={styles.payAmount}>{offer.formattedExpectedPay}</Text>
            <Text style={styles.paySub}>
              Trip: ~{distanceKm} km ({durationMins} mins)
            </Text>
          </View>

          <View style={styles.routeContainer}>
            <View style={styles.routeStep}>
              <Text style={styles.routeIcon}>🏬</Text>
              <View style={styles.routeInfo}>
                <Text style={styles.routeStepLabel}>PICKUP FROM</Text>
                <Text style={styles.outletName}>{offer.outletName}</Text>
                <Text style={styles.outletAddress} numberOfLines={2}>
                  {offer.outletAddress}
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.routeStep}>
              <Text style={styles.routeIcon}>📍</Text>
              <View style={styles.routeInfo}>
                <Text style={styles.routeStepLabel}>DELIVER TO</Text>
                <Text style={styles.customerArea}>{offer.customerArea}</Text>
                <Text style={styles.customerSub}>
                  Exact address & OTP revealed upon pickup
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.actionsContainer}>
            <TouchableOpacity
              style={[styles.btn, styles.declineBtn]}
              onPress={handleDecline}
              disabled={actionLoading}
            >
              <Text style={styles.declineBtnText}>Decline</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btn, styles.acceptBtn]}
              onPress={handleAccept}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.acceptBtnText}>Accept Order</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.lg,
    paddingBottom: spacing.xl + 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  badge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    color: '#D97706',
    fontWeight: '800',
    fontSize: 12,
  },
  timerCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  payContainer: {
    backgroundColor: '#F0FDF4',
    padding: spacing.md,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  payLabel: {
    fontSize: 13,
    color: '#166534',
    fontWeight: '600',
  },
  payAmount: {
    fontSize: 32,
    fontWeight: '900',
    color: '#15803D',
    marginVertical: 2,
  },
  paySub: {
    fontSize: 12,
    color: '#166534',
    fontWeight: '500',
  },
  routeContainer: {
    backgroundColor: colors.background,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  routeStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  routeIcon: {
    fontSize: 24,
    marginRight: spacing.sm,
    marginTop: 2,
  },
  routeInfo: {
    flex: 1,
  },
  routeStepLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  outletName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 2,
  },
  outletAddress: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  customerArea: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 2,
  },
  customerSub: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
    marginLeft: 32,
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  btn: {
    flex: 1,
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  declineBtn: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  declineBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  acceptBtn: {
    backgroundColor: '#16A34A',
    flex: 2,
  },
  acceptBtnText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
