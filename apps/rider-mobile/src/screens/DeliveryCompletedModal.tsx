import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { RiderActiveTaskDto } from '@localbite/shared-types';

interface DeliveryCompletedModalProps {
  visible: boolean;
  task: RiderActiveTaskDto | null;
  onDone: () => void;
}

export const DeliveryCompletedModal: React.FC<DeliveryCompletedModalProps> = ({
  visible,
  task,
  onDone,
}) => {
  if (!task) return null;

  const distanceKm = task.distanceMeters ? (task.distanceMeters / 1000).toFixed(1) : '2.5';

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Text style={styles.icon}>🎉</Text>
          </View>

          <Text style={styles.title}>Delivery Completed!</Text>
          <Text style={styles.subtitle}>
            Order #{task.publicOrderNo} delivered safely to {task.customer.name}.
          </Text>

          <View style={styles.earningsBox}>
            <Text style={styles.earningsLabel}>EARNED FOR THIS TRIP</Text>
            <Text style={styles.earningsValue}>{task.formattedExpectedPay}</Text>
            <Text style={styles.earningsCredited}>
              ✓ Added to your pending payout balance
            </Text>
          </View>

          <View style={styles.tripSummary}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Pickup Stall:</Text>
              <Text style={styles.summaryVal}>{task.outlet.name}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total Distance:</Text>
              <Text style={styles.summaryVal}>~{distanceKm} km</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Dishes Delivered:</Text>
              <Text style={styles.summaryVal}>{task.items.length} items</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.homeBtn} onPress={onDone}>
            <Text style={styles.homeBtnText}>Ready for Next Order 🛵</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: spacing.xl,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  icon: {
    fontSize: 36,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  earningsBox: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 16,
    padding: spacing.md,
    width: '100%',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  earningsLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
    letterSpacing: 0.5,
  },
  earningsValue: {
    fontSize: 36,
    fontWeight: '900',
    color: '#166534',
    marginVertical: 4,
  },
  earningsCredited: {
    fontSize: 12,
    color: '#15803D',
    fontWeight: '600',
  },
  tripSummary: {
    width: '100%',
    backgroundColor: colors.background,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.xl,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  summaryLabel: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  summaryVal: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  homeBtn: {
    backgroundColor: colors.primary,
    height: 52,
    borderRadius: 14,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  homeBtnText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
});
