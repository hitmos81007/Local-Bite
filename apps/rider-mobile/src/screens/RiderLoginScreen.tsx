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

interface RiderLoginScreenProps {
  onSuccess: () => void;
  onBack: () => void;
}

export const RiderLoginScreen: React.FC<RiderLoginScreenProps> = ({ onSuccess, onBack }) => {
  const { startPhoneAuth, isLoading, error, resetError } = useRiderAuth();
  const [digits, setDigits] = useState('');

  const handleTextChange = (text: string) => {
    resetError();
    const cleaned = text.replace(/\D/g, '').slice(0, 10);
    setDigits(cleaned);
  };

  const handleContinue = async () => {
    if (digits.length !== 10) return;
    const result = await startPhoneAuth(`+91${digits}`);
    if (result.success) {
      onSuccess();
    }
  };

  const isValid = digits.length === 10 && /^[6-9]/.test(digits);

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
        <Text style={styles.heading}>Partner Phone Verification</Text>
        <Text style={styles.subheading}>
          Enter your registered mobile number to receive your one-time password.
        </Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.inputContainer}>
          <View style={styles.codeBox}>
            <Text style={styles.codeText}>🇮🇳 +91</Text>
          </View>
          <TextInput
            style={styles.input}
            placeholder="10-digit mobile number"
            placeholderTextColor="#9E9E9E"
            keyboardType="phone-pad"
            value={digits}
            onChangeText={handleTextChange}
            maxLength={10}
            autoFocus
          />
        </View>

        <Text style={styles.notice}>
          Rider accounts require active mobile verification for order dispatch and customer call
          bridging.
        </Text>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.button, (!isValid || isLoading) && styles.disabledButton]}
          onPress={handleContinue}
          disabled={!isValid || isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Send OTP</Text>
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
  inputContainer: {
    flexDirection: 'row',
    marginTop: spacing.xl,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    height: 56,
    overflow: 'hidden',
  },
  codeBox: {
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  codeText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  input: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
    letterSpacing: 1,
  },
  notice: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: spacing.lg,
    lineHeight: 18,
  },
  footer: {
    marginBottom: spacing.lg,
  },
  button: {
    backgroundColor: colors.primary,
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#CCCCCC',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
