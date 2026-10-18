import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { useLocation } from '../context/LocationContext';
import { useAuth } from '../auth/AuthContext';

interface AppHeaderProps {
  onChangeLocationPress: () => void;
  onAccountPress: () => void;
  onLoginPress: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  onChangeLocationPress,
  onAccountPress,
  onLoginPress,
}) => {
  const { location } = useLocation();
  const { authState, user } = useAuth();
  const isGuest = authState === 'GUEST';

  return (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.locationSelector}
        onPress={onChangeLocationPress}
        activeOpacity={0.7}
      >
        <Text style={styles.deliveringLabel}>DELIVERING TO</Text>
        <View style={styles.locationRow}>
          <Text style={styles.pinIcon}>📍</Text>
          <Text style={styles.locationText} numberOfLines={1}>
            {location.name}
          </Text>
          <Text style={styles.chevron}>▾</Text>
        </View>

        {location.isServiceable ? (
          <View style={styles.serviceablePill}>
            <View style={styles.greenDot} />
            <Text style={styles.serviceableText}>Delivering Now</Text>
          </View>
        ) : (
          <View style={[styles.serviceablePill, styles.unserviceablePill]}>
            <View style={[styles.greenDot, styles.redDot]} />
            <Text style={[styles.serviceableText, styles.unserviceableText]}>Not Serviceable</Text>
          </View>
        )}
      </TouchableOpacity>

      <View style={styles.actionContainer}>
        {isGuest ? (
          <TouchableOpacity style={styles.loginBtn} onPress={onLoginPress} activeOpacity={0.8}>
            <Text style={styles.loginBtnText}>Log In</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.avatarBtn} onPress={onAccountPress} activeOpacity={0.8}>
            <Text style={styles.avatarText}>
              {user?.displayName ? user.displayName.charAt(0).toUpperCase() : '👤'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  locationSelector: {
    flex: 1,
    marginRight: spacing.sm,
  },
  deliveringLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  pinIcon: {
    fontSize: 13,
    marginRight: 4,
  },
  locationText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    maxWidth: '82%',
  },
  chevron: {
    fontSize: 14,
    color: colors.textSecondary,
    marginLeft: 4,
  },
  serviceablePill: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    backgroundColor: '#E6F4EA',
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 8,
  },
  unserviceablePill: {
    backgroundColor: '#FDE8E8',
  },
  greenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#13795B',
    marginRight: 4,
  },
  redDot: {
    backgroundColor: '#B42318',
  },
  serviceableText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#13795B',
  },
  unserviceableText: {
    color: '#B42318',
  },
  actionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loginBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  avatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});
