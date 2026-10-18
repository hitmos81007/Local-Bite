import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { useAuth } from '../auth/AuthContext';

interface WelcomeScreenProps {
  onSignInPress: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onSignInPress }) => {
  const { continueAsGuest } = useAuth();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.badgeContainer}>
          <Text style={styles.badgeText}>India-First Hyperlocal</Text>
        </View>
        <Text style={styles.title}>LocalBite</Text>
        <Text style={styles.subtitle}>
          Your city's famous street-food stalls, fresh and piping hot at your doorstep.
        </Text>
      </View>

      <View style={styles.features}>
        <View style={styles.featureItem}>
          <Text style={styles.featureIcon}>📍</Text>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Neighborhood Stalls</Text>
            <Text style={styles.featureDesc}>
              Direct delivery from verified local carts and iconic stalls.
            </Text>
          </View>
        </View>
        <View style={styles.featureItem}>
          <Text style={styles.featureIcon}>⚡</Text>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>20-Minute Hot Delivery</Text>
            <Text style={styles.featureDesc}>
              Dedicated local delivery partners in your microzone.
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.primaryButton} onPress={onSignInPress}>
          <Text style={styles.primaryButtonText}>Log In / Register with Mobile</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.secondaryButton} onPress={continueAsGuest}>
          <Text style={styles.secondaryButtonText}>Explore Stalls as Guest</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
    backgroundColor: colors.background,
    justifyContent: 'space-between',
  },
  header: {
    marginTop: spacing.xl,
  },
  badgeContainer: {
    backgroundColor: '#E8F5E9',
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: 6,
    marginBottom: spacing.xs,
  },
  badgeText: {
    color: '#2E7D32',
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    lineHeight: 22,
  },
  features: {
    marginVertical: spacing.xl,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  featureIcon: {
    fontSize: 24,
    marginRight: spacing.md,
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  featureDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  actions: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
});
