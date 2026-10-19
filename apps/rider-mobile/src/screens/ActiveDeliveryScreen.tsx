import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Linking,
  Alert,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { RiderActiveTaskDto, DeliveryTaskStatus } from '@localbite/shared-types';
import { RiderApiClient } from '../api/RiderApiClient';
import { useRiderAuth } from '../auth/RiderAuthContext';
import { ReportIssueModal } from './ReportIssueModal';

interface ActiveDeliveryScreenProps {
  task: RiderActiveTaskDto;
  onRefreshTask: () => Promise<void>;
  onCompleted: (task: RiderActiveTaskDto) => void;
}

export const ActiveDeliveryScreen: React.FC<ActiveDeliveryScreenProps> = ({
  task,
  onRefreshTask,
  onCompleted,
}) => {
  const { idToken } = useRiderAuth();
  const [pickupCodeInput, setPickupCodeInput] = useState<string>('');
  const [dropoffOtpInput, setDropoffOtpInput] = useState<string>('');
  const [loadingAction, setLoadingAction] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showIssueModal, setShowIssueModal] = useState<boolean>(false);

  const openNavigation = (latitude: number, longitude: number, label: string) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&destination_place_id=${encodeURIComponent(label)}`;
    Linking.canOpenURL(url).then((supported) => {
      if (supported) {
        Linking.openURL(url);
      } else {
        Alert.alert('Navigation App', 'Could not open external maps navigation application.');
      }
    });
  };

  const handleArriveAtPickup = async () => {
    setLoadingAction(true);
    setErrorMessage(null);
    try {
      await RiderApiClient.arriveAtPickup(idToken, task.id);
      await onRefreshTask();
    } catch (err: unknown) {
      setErrorMessage((err as Error).message);
    } finally {
      setLoadingAction(false);
    }
  };

  const handleVerifyPickup = async () => {
    if (!pickupCodeInput.trim() || pickupCodeInput.trim().length !== 4) {
      setErrorMessage('Please enter the 4-digit pickup code from the vendor.');
      return;
    }
    setLoadingAction(true);
    setErrorMessage(null);
    try {
      await RiderApiClient.verifyPickup(idToken, task.id, pickupCodeInput.trim());
      setPickupCodeInput('');
      await onRefreshTask();
    } catch (err: unknown) {
      setErrorMessage((err as Error).message);
    } finally {
      setLoadingAction(false);
    }
  };

  const handleArriveAtDestination = async () => {
    setLoadingAction(true);
    setErrorMessage(null);
    try {
      await RiderApiClient.arriveAtDestination(idToken, task.id);
      await onRefreshTask();
    } catch (err: unknown) {
      setErrorMessage((err as Error).message);
    } finally {
      setLoadingAction(false);
    }
  };

  const handleVerifyDelivery = async () => {
    if (!dropoffOtpInput.trim() || dropoffOtpInput.trim().length !== 4) {
      setErrorMessage('Please enter the 4-digit Delivery OTP given by the customer.');
      return;
    }
    setLoadingAction(true);
    setErrorMessage(null);
    try {
      const completed = await RiderApiClient.verifyDelivery(
        idToken,
        task.id,
        dropoffOtpInput.trim(),
      );
      onCompleted(completed);
    } catch (err: unknown) {
      setErrorMessage((err as Error).message);
    } finally {
      setLoadingAction(false);
    }
  };

  const handleReportIssue = async (issueType: string, description: string) => {
    await RiderApiClient.reportIssue(idToken, task.id, issueType, description);
    Alert.alert(
      'Issue Reported',
      'Your report has been logged with operations support. A controller is reviewing the case.',
    );
  };

  const isAtPickup = task.status === DeliveryTaskStatus.ARRIVED_PICKUP;
  const isHeadingDropoff = task.status === DeliveryTaskStatus.PICKED_UP;
  const isAtDropoff = task.status === DeliveryTaskStatus.ARRIVED_DROPOFF;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.statusBar}>
        <View style={styles.orderBadge}>
          <Text style={styles.orderBadgeText}>ORDER #{task.publicOrderNo}</Text>
        </View>
        <Text style={styles.payoutBadge}>Pay: {task.formattedExpectedPay}</Text>
      </View>

      {errorMessage && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
        </View>
      )}

      {/* PHASE 1 & 2: PICKUP STALL */}
      {!isHeadingDropoff && !isAtDropoff && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.stepIndicator}>STEP 1 OF 2: PICKUP</Text>
            <Text style={styles.stallTitle}>{task.outlet.name}</Text>
            <Text style={styles.addressText}>{task.outlet.address}</Text>
          </View>

          <TouchableOpacity
            style={styles.navBtn}
            onPress={() =>
              openNavigation(task.outlet.latitude, task.outlet.longitude, task.outlet.name)
            }
          >
            <Text style={styles.navBtnText}>🗺️ Open Stall in Google Maps</Text>
          </TouchableOpacity>

          <View style={styles.itemsSummary}>
            <Text style={styles.itemsHeader}>Items to collect ({task.items.length}):</Text>
            {task.items.map((item, idx) => (
              <Text key={idx} style={styles.itemRow}>
                • {item.quantity}x {item.name}
              </Text>
            ))}
          </View>

          {!isAtPickup ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleArriveAtPickup}
              disabled={loadingAction}
            >
              {loadingAction ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>✓ I Have Arrived at Stall</Text>
              )}
            </TouchableOpacity>
          ) : (
            <View style={styles.verificationSection}>
              <Text style={styles.verifyTitle}>Enter 4-Digit Pickup Code:</Text>
              <Text style={styles.verifySub}>
                Ask stall chef for the code shown on the order packing bag / KDS screen.
              </Text>
              <TextInput
                style={styles.codeInput}
                placeholder="4-digit code"
                placeholderTextColor="#9CA3AF"
                keyboardType="number-pad"
                maxLength={4}
                value={pickupCodeInput}
                onChangeText={setPickupCodeInput}
              />
              <TouchableOpacity
                style={[styles.primaryBtn, styles.verifyBtn]}
                onPress={handleVerifyPickup}
                disabled={loadingAction}
              >
                {loadingAction ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Confirm Food Picked Up 📦</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* PHASE 3 & 4: CUSTOMER DROPOFF */}
      {(isHeadingDropoff || isAtDropoff) && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.stepIndicator}>STEP 2 OF 2: CUSTOMER DELIVERY</Text>
            <Text style={styles.stallTitle}>Deliver to: {task.customer.name}</Text>
            <Text style={styles.addressText}>{task.customer.address}</Text>
            {task.customer.landmark && (
              <Text style={styles.landmarkText}>Landmark: {task.customer.landmark}</Text>
            )}
            <Text style={styles.phoneText}>Phone: {task.customer.maskedPhone}</Text>
          </View>

          <TouchableOpacity
            style={styles.navBtn}
            onPress={() =>
              openNavigation(task.customer.latitude, task.customer.longitude, task.customer.name)
            }
          >
            <Text style={styles.navBtnText}>🗺️ Open Customer Pin in Google Maps</Text>
          </TouchableOpacity>

          {!isAtDropoff ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleArriveAtDestination}
              disabled={loadingAction}
            >
              {loadingAction ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>✓ I Have Arrived at Customer Gate</Text>
              )}
            </TouchableOpacity>
          ) : (
            <View style={styles.verificationSection}>
              <Text style={styles.verifyTitle}>Enter Customer Delivery OTP:</Text>
              <Text style={styles.verifySub}>
                Ask recipient for the 4-digit code shown on their order tracking screen.
              </Text>
              <TextInput
                style={styles.codeInput}
                placeholder="Customer OTP"
                placeholderTextColor="#9CA3AF"
                keyboardType="number-pad"
                maxLength={4}
                value={dropoffOtpInput}
                onChangeText={setDropoffOtpInput}
              />
              <TouchableOpacity
                style={[styles.primaryBtn, styles.deliveredBtn]}
                onPress={handleVerifyDelivery}
                disabled={loadingAction}
              >
                {loadingAction ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Complete Delivery 🎉</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      <TouchableOpacity style={styles.issueBtn} onPress={() => setShowIssueModal(true)}>
        <Text style={styles.issueBtnText}>⚠️ Report Problem / Need Help</Text>
      </TouchableOpacity>

      <ReportIssueModal
        visible={showIssueModal}
        onClose={() => setShowIssueModal(false)}
        onSubmit={handleReportIssue}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentContainer: {
    padding: spacing.md,
    paddingBottom: spacing.xl * 2,
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  orderBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  orderBadgeText: {
    color: '#4F46E5',
    fontSize: 12,
    fontWeight: '800',
  },
  payoutBadge: {
    fontSize: 14,
    fontWeight: '800',
    color: '#15803D',
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    padding: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.md,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  cardHeader: {
    marginBottom: spacing.md,
  },
  stepIndicator: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  stallTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  addressText: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  landmarkText: {
    fontSize: 13,
    color: '#059669',
    fontWeight: '600',
    marginTop: 2,
  },
  phoneText: {
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '600',
    marginTop: 4,
  },
  navBtn: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    padding: spacing.sm,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  navBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
  },
  itemsSummary: {
    backgroundColor: colors.background,
    padding: spacing.md,
    borderRadius: 10,
    marginBottom: spacing.lg,
  },
  itemsHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  itemRow: {
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '500',
    marginVertical: 1,
  },
  verificationSection: {
    backgroundColor: '#F9FAFB',
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  verifyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  verifySub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: spacing.sm,
  },
  codeInput: {
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 6,
    textAlign: 'center',
    paddingVertical: 10,
    marginBottom: spacing.md,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  verifyBtn: {
    backgroundColor: '#059669',
  },
  deliveredBtn: {
    backgroundColor: '#16A34A',
  },
  issueBtn: {
    padding: spacing.md,
    alignItems: 'center',
  },
  issueBtnText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '700',
  },
});
