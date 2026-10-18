import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { useRiderAuth } from '../auth/RiderAuthContext';

interface RiderProfileSetupScreenProps {
  onSuccess: () => void;
}

const VEHICLE_OPTIONS = [
  { id: '2_wheeler', label: 'Motorcycle / Scooter (Petrol)', icon: '🛵' },
  { id: 'ev_scooter', label: 'Electric Scooter (EV)', icon: '⚡' },
  { id: 'bicycle', label: 'Bicycle / Cycle', icon: '🚲' },
];

export const RiderProfileSetupScreen: React.FC<RiderProfileSetupScreenProps> = ({ onSuccess }) => {
  const { completeRiderProfile, isLoading, error } = useRiderAuth();
  const [name, setName] = useState('');
  const [vehicle, setVehicle] = useState('2_wheeler');

  const handleSubmit = async () => {
    if (!name.trim()) return;
    const res = await completeRiderProfile(name.trim(), vehicle);
    if (res.success) {
      onSuccess();
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <View style={styles.content}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Onboarding Step 1</Text>
        </View>
        <Text style={styles.heading}>Partner Profile</Text>
        <Text style={styles.subheading}>
          Enter your full legal name as per Aadhaar / Driving License and your delivery vehicle.
        </Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.formGroup}>
          <Text style={styles.label}>Full Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Anand Kumar"
            placeholderTextColor="#9E9E9E"
            value={name}
            onChangeText={setName}
            autoFocus
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Primary Vehicle Type *</Text>
          {VEHICLE_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.id}
              style={[styles.vehicleOption, vehicle === opt.id && styles.vehicleOptionSelected]}
              onPress={() => setVehicle(opt.id)}
            >
              <Text style={styles.vehicleIcon}>{opt.icon}</Text>
              <Text
                style={[styles.vehicleLabel, vehicle === opt.id && styles.vehicleLabelSelected]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.submitButton, (!name.trim() || isLoading) && styles.disabledButton]}
          onPress={handleSubmit}
          disabled={!name.trim() || isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitButtonText}>Submit for Verification</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
    backgroundColor: colors.background,
    justifyContent: 'space-between',
  },
  content: {
    flex: 1,
    marginTop: spacing.xl,
  },
  badge: {
    backgroundColor: '#E0F2F1',
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: 6,
    marginBottom: spacing.xs,
  },
  badgeText: {
    color: '#00695C',
    fontSize: 12,
    fontWeight: '700',
  },
  heading: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subheading: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    lineHeight: 22,
  },
  errorBox: {
    backgroundColor: '#FFEBEE',
    borderLeftWidth: 4,
    borderLeftColor: '#D32F2F',
    padding: spacing.sm,
    borderRadius: 6,
    marginTop: spacing.md,
  },
  errorText: {
    color: '#D32F2F',
    fontSize: 14,
    fontWeight: '500',
  },
  formGroup: {
    marginTop: spacing.lg,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    height: 52,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    color: colors.textPrimary,
  },
  vehicleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  vehicleOptionSelected: {
    borderColor: colors.primary,
    backgroundColor: '#F1F8E9',
  },
  vehicleIcon: {
    fontSize: 22,
    marginRight: spacing.md,
  },
  vehicleLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  vehicleLabelSelected: {
    color: colors.primary,
    fontWeight: '700',
  },
  footer: {
    marginBottom: spacing.lg,
  },
  submitButton: {
    backgroundColor: colors.primary,
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#CCCCCC',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
