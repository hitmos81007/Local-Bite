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

interface OtpVerificationScreenProps {
  onSuccess: () => void;
  onEditNumber: () => void;
}

export const OtpVerificationScreen: React.FC<OtpVerificationScreenProps> = ({
  onSuccess,
  onEditNumber,
}) => {
  const { verifyOtp, resendOtp, resendCooldown, phoneE164, isLoading, error, resetError } =
    useAuth();
  const [otp, setOtp] = useState('');

  const handleOtpChange = (text: string) => {
    resetError();
    const digitsOnly = text.replace(/\D/g, '').slice(0, 6);
    setOtp(digitsOnly);
  };

  const handleVerify = async () => {
    if (otp.length !== 6) return;
    const result = await verifyOtp(otp);
    if (result.success) {
      onSuccess();
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setOtp('');
    await resendOtp();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onEditNumber} style={styles.backButton}>
          <Text style={styles.backText}>← Change Number</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Text style={styles.heading}>Verify Phone Number</Text>
        <Text style={styles.subheading}>
          Enter the 6-digit verification code sent to{' '}
          <Text style={styles.phoneHighlight}>{phoneE164 || 'your number'}</Text>
        </Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.otpInputWrapper}>
          <TextInput
            style={styles.otpInput}
            value={otp}
            onChangeText={handleOtpChange}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="000000"
            placeholderTextColor="#BDBDBD"
            autoFocus
          />
        </View>

        <View style={styles.resendSection}>
          {resendCooldown > 0 ? (
            <Text style={styles.cooldownText}>
              Resend OTP in <Text style={styles.countdownHighlight}>{resendCooldown}s</Text>
            </Text>
          ) : (
            <TouchableOpacity onPress={handleResend} style={styles.resendButton}>
              <Text style={styles.resendButtonText}>Resend OTP via SMS</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.verifyButton, (otp.length !== 6 || isLoading) && styles.disabledButton]}
          onPress={handleVerify}
          disabled={otp.length !== 6 || isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.verifyButtonText}>Verify & Continue</Text>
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
  phoneHighlight: {
    fontWeight: '700',
    color: colors.textPrimary,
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
  otpInputWrapper: {
    marginTop: spacing.xl,
    alignItems: 'center',
  },
  otpInput: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 16,
    width: '100%',
    height: 64,
    fontSize: 32,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 16,
    color: colors.textPrimary,
  },
  resendSection: {
    marginTop: spacing.lg,
    alignItems: 'center',
  },
  cooldownText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  countdownHighlight: {
    color: colors.primary,
    fontWeight: '700',
  },
  resendButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  resendButtonText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '700',
  },
  footer: {
    marginBottom: spacing.lg,
  },
  verifyButton: {
    backgroundColor: colors.primary,
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#CCCCCC',
  },
  verifyButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
