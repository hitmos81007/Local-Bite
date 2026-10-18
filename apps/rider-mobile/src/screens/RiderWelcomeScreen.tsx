import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';

interface RiderWelcomeScreenProps {
  onLoginPress: () => void;
}

export const RiderWelcomeScreen: React.FC<RiderWelcomeScreenProps> = ({ onLoginPress }) => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.badgeContainer}>
          <Text style={styles.badgeText}>Delivery Partner Console</Text>
        </View>
        <Text style={styles.title}>LocalBite Rider</Text>
        <Text style={styles.subtitle}>
          Deliver India's most loved street-food stalls in your neighborhood. Flexible shifts, fast
          payouts.
        </Text>
      </View>

      <View style={styles.infoCards}>
        <View style={styles.card}>
          <Text style={styles.cardIcon}>⚡</Text>
          <View style={styles.cardText}>
            <Text style={styles.cardTitle}>Hyperlocal Deliveries (1-3 km)</Text>
            <Text style={styles.cardDesc}>Short distance trips within your chosen microzone.</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardIcon}>💰</Text>
          <View style={styles.cardText}>
            <Text style={styles.cardTitle}>Guaranteed Transparent Pay</Text>
            <Text style={styles.cardDesc}>
              Clear breakdown in paise before accepting any delivery offer.
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardIcon}>🛡️</Text>
          <View style={styles.cardText}>
            <Text style={styles.cardTitle}>Safety & Compliance</Text>
            <Text style={styles.cardDesc}>Verified identity and digital onboarding.</Text>
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.primaryButton} onPress={onLoginPress}>
          <Text style={styles.primaryButtonText}>Partner Login / Register</Text>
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
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.primary,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    lineHeight: 22,
  },
  infoCards: {
    marginVertical: spacing.lg,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  cardIcon: {
    fontSize: 24,
    marginRight: spacing.md,
  },
  cardText: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  cardDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  footer: {
    marginBottom: spacing.lg,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
