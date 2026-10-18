import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Image } from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { OutletSummaryDto } from '@localbite/shared-types';
import { getApiBaseUrl } from '../auth/firebaseClient';

interface OutletCardProps {
  outlet: OutletSummaryDto;
  onPress: (outletId: string) => void;
}

export const OutletCard: React.FC<OutletCardProps> = ({ outlet, onPress }) => {
  const isClosedOrPaused = outlet.isPaused;
  const apiBase = getApiBaseUrl();
  const logoUrl = outlet.logoUrl ? `${apiBase}${outlet.logoUrl}` : null;

  return (
    <TouchableOpacity
      style={[styles.card, isClosedOrPaused && styles.cardPaused]}
      onPress={() => onPress(outlet.id)}
      activeOpacity={0.8}
    >
      <View style={styles.imageContainer}>
        {logoUrl ? (
          <Image source={{ uri: logoUrl }} style={styles.outletImage} resizeMode="cover" />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Text style={styles.placeholderEmoji}>🍲</Text>
            <Text style={styles.placeholderCuisine}>{outlet.cuisine || 'Street Bites'}</Text>
          </View>
        )}

        {isClosedOrPaused && (
          <View style={styles.pausedOverlay}>
            <Text style={styles.pausedOverlayText}>TEMPORARILY CLOSED</Text>
          </View>
        )}

        <View style={styles.topBadges}>
          {outlet.distanceKm !== null && (
            <View style={styles.metaBadge}>
              <Text style={styles.metaBadgeText}>{outlet.distanceKm} km</Text>
            </View>
          )}

          <View style={[styles.metaBadge, styles.prepBadge]}>
            <Text style={styles.metaBadgeText}>⚡ ~{outlet.prepMinutes} mins</Text>
          </View>
        </View>
      </View>

      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {outlet.name}
          </Text>
          {outlet.fssaiLicenseNumber && (
            <View style={styles.fssaiBadge}>
              <Text style={styles.fssaiText}>FSSAI ✓</Text>
            </View>
          )}
        </View>

        <Text style={styles.cuisine} numberOfLines={1}>
          {outlet.cuisine || 'Authentic Street Food'} • {outlet.vendorDisplayName}
        </Text>

        <Text style={styles.address} numberOfLines={1}>
          📍 {outlet.pickupAddress}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  cardPaused: {
    opacity: 0.85,
  },
  imageContainer: {
    width: '100%',
    height: 140,
    backgroundColor: '#F7F3EE',
    position: 'relative',
  },
  outletImage: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5EBE6',
  },
  placeholderEmoji: {
    fontSize: 42,
  },
  placeholderCuisine: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  pausedOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(27, 36, 32, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pausedOverlayText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 1,
    backgroundColor: '#B42318',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
  },
  topBadges: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    flexDirection: 'row',
  },
  metaBadge: {
    backgroundColor: 'rgba(27, 36, 32, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 6,
  },
  prepBadge: {
    backgroundColor: colors.primaryDark,
  },
  metaBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  content: {
    padding: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
    flex: 1,
    marginRight: spacing.xs,
  },
  fssaiBadge: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  fssaiText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#2E7D32',
  },
  cuisine: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
    marginTop: 3,
  },
  address: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
});
