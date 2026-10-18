import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator } from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { useRiderAuth } from '../auth/RiderAuthContext';

export const RiderStatusScreen: React.FC = () => {
  const { authState, riderStatus, user, checkStatus, logout, isLoading } = useRiderAuth();

  const isPending = authState === 'PENDING_APPROVAL' || riderStatus === 'pending';
  const isSuspended = authState === 'SUSPENDED' || riderStatus === 'suspended';
  const isRejected = authState === 'REJECTED' || riderStatus === 'rejected';

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={[styles.iconCircle, isPending ? styles.pendingCircle : styles.blockedCircle]}>
          <Text style={styles.iconText}>{isPending ? '⏳' : '⛔'}</Text>
        </View>

        <Text style={styles.title}>
          {isPending && 'Application Under Review'}
          {isSuspended && 'Account Suspended'}
          {isRejected && 'Application Not Approved'}
        </Text>

        <View style={styles.partnerTag}>
          <Text style={styles.partnerTagText}>
            Partner: {user?.displayName} ({user?.phoneE164})
          </Text>
        </View>

        <Text style={styles.description}>
          {isPending &&
            'Your delivery partner application has been received. Our operations team in Bengaluru is verifying your identity and vehicle documents.'}
          {isSuspended &&
            'Your rider account has been temporarily suspended from receiving delivery offers due to an operations or compliance flag.'}
          {isRejected &&
            'Your application could not be approved at this time based on current zone capacity or compliance review.'}
        </Text>

        {isPending && (
          <View style={styles.stepsCard}>
            <Text style={styles.stepsTitle}>Next Steps:</Text>
            <Text style={styles.stepItem}>• Operations review in progress (Koramangala Zone)</Text>
            <Text style={styles.stepItem}>• Background verification checks</Text>
            <Text style={styles.stepItem}>• You will receive SMS notification upon approval</Text>
          </View>
        )}
      </View>

      <View style={styles.footer}>
        {isPending && (
          <TouchableOpacity style={styles.checkBtn} onPress={checkStatus} disabled={isLoading}>
            {isLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.checkBtnText}>Check Approval Status</Text>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutBtnText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.xl,
    backgroundColor: colors.background,
    justifyContent: 'space-between',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  pendingCircle: {
    backgroundColor: '#FFF8E1',
  },
  blockedCircle: {
    backgroundColor: '#FFEBEE',
  },
  iconText: {
    fontSize: 36,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  partnerTag: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 8,
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  partnerTagText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  description: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.md,
    lineHeight: 22,
  },
  stepsCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    width: '100%',
    marginTop: spacing.lg,
  },
  stepsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  stepItem: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
  },
  footer: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  checkBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  checkBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  logoutBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  logoutBtnText: {
    color: '#D32F2F',
    fontSize: 15,
    fontWeight: '700',
  },
});
