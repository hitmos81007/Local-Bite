import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { useCart } from '../context/CartContext';

interface CartStickyBarProps {
  onPress: () => void;
}

export const CartStickyBar: React.FC<CartStickyBarProps> = ({ onPress }) => {
  const { cart, totalQuantity, formattedFoodSubtotal } = useCart();

  if (!cart || totalQuantity <= 0) {
    return null;
  }

  return (
    <View style={styles.wrapper}>
      <TouchableOpacity style={styles.bar} onPress={onPress} activeOpacity={0.9}>
        <View style={styles.infoCol}>
          <Text style={styles.itemsBadge}>
            🛒 {totalQuantity} {totalQuantity === 1 ? 'ITEM' : 'ITEMS'} • {formattedFoodSubtotal}
          </Text>
          <Text style={styles.outletName} numberOfLines={1}>
            From {cart.outletName}
          </Text>
        </View>

        <View style={styles.actionBtn}>
          <Text style={styles.actionText}>View Cart</Text>
          <Text style={styles.arrowIcon}>→</Text>
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: 'transparent',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primaryDark,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  infoCol: {
    flex: 1,
    marginRight: spacing.sm,
  },
  itemsBadge: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  outletName: {
    fontSize: 12,
    color: '#FFE2DB',
    marginTop: 2,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primaryDark,
    marginRight: 4,
  },
  arrowIcon: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primaryDark,
  },
});
