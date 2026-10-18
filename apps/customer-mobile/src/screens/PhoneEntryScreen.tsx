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
import { useAuth } from '../auth/AuthContext';

interface PhoneEntryScreenProps {
  onSuccess: () => void;
  onBack: () => void;
}

export const PhoneEntryScreen: React.FC<PhoneEntryScreenProps> = ({ onSuccess, onBack }) => {
  const { startPhoneAuth, isLoading, error, resetError } = useAuth();
  const [phoneDigits, setPhoneDigits] = useState('');

  const handlePhoneChange = (text: string) => {
    resetError();
    // Allow only numeric digits, max 10
    const cleaned = text.replace(/\D/g, '').slice(0, 10);
    setPhoneDigits(cleaned);
  };

  const handleSubmit = async () => {
    if (phoneDigits.length !== 10) return;
    const fullPhone = `+91${phoneDigits}`;
    const result = await startPhoneAuth(fullPhone);
    if (result.success) {
      onSuccess();
    }
  };

  const isValidLength = phoneDigits.length === 10;
  const startsWithValidPrefix = phoneDigits.length === 0 || /^[6-9]/.test(phoneDigits);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Text style={styles.heading}>Enter Mobile Number</Text>
        <Text style={styles.subheading}>
          We will send a 6-digit verification code to confirm your phone number.
        </Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.inputContainer}>
          <View style={styles.countryCodeBadge}>
            <Text style={styles.flagText}>🇮🇳</Text>
            <Text style={styles.codeText}>+91</Text>
          </View>
          <TextInput
            style={styles.input}
            placeholder="Enter 10-digit number"
            placeholderTextColor="#9E9E9E"
            keyboardType="phone-pad"
            value={phoneDigits}
            onChangeText={handlePhoneChange}
            maxLength={10}
            autoFocus
          />
        </View>

        {!startsWithValidPrefix && (
          <Text style={styles.validationHint}>
            Indian mobile numbers must start with 6, 7, 8, or 9
          </Text>
        )}

        <Text style={styles.consentNotice}>
          By continuing, you agree to LocalBite's Terms of Service and Privacy Policy. Standard SMS
          charges may apply.
        </Text>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.submitButton,
            (!isValidLength || !startsWithValidPrefix || isLoading) && styles.disabledButton,
          ]}
          onPress={handleSubmit}
          disabled={!isValidLength || !startsWithValidPrefix || isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitButtonText}>Continue with OTP</Text>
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
  topBar: {
    marginTop: spacing.md,
  },
  backButton: {
    paddingVertical: spacing.xs,
  },
  backText: {
    fontSize: 16,
    color: colors.primary,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    marginTop: spacing.lg,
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
    lineHeight: 21,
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
  inputContainer: {
    flexDirection: 'row',
    marginTop: spacing.xl,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    height: 56,
  },
  countryCodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    paddingHorizontal: spacing.md,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  flagText: {
    fontSize: 18,
    marginRight: 6,
  },
  codeText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  input: {
    flex: 1,
    fontSize: 18,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
    fontWeight: '600',
    letterSpacing: 1,
  },
  validationHint: {
    fontSize: 13,
    color: '#D32F2F',
    marginTop: spacing.xs,
  },
  consentNotice: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: spacing.lg,
    lineHeight: 18,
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
