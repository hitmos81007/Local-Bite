import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Image } from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { formatPaiseToInr } from '@localbite/shared-types';
import { VegBadge } from './VegBadge';
import { getApiBaseUrl } from '../auth/firebaseClient';

export interface FoodItemData {
  id: string;
  name: string;
  description: string | null;
  basePricePaise: number;
  vegKind: string;
  available: boolean;
  imageUrl: string | null;
  preparationMinutes?: number;
  optionGroups?: Array<{
    id: string;
    name: string;
    required: boolean;
    minSelect: number;
    maxSelect: number;
    options: Array<{
      id: string;
      name: string;
      deltaPricePaise: number;
      available: boolean;
    }>;
  }>;
}

interface FoodItemCardProps {
  item: FoodItemData;
  quantityInCart: number;
  onAddPress: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
}

export const FoodItemCard: React.FC<FoodItemCardProps> = ({
  item,
  quantityInCart,
  onAddPress,
  onIncrement,
  onDecrement,
}) => {
  const isCustomizable = item.optionGroups && item.optionGroups.length > 0;
  const isSoldOut = !item.available;
  const apiBase = getApiBaseUrl();
  const imageUrl = item.imageUrl ? `${apiBase}${item.imageUrl}` : null;

  return (
    <View style={[styles.container, isSoldOut && styles.containerSoldOut]}>
      <View style={styles.detailsCol}>
        <View style={styles.badgeRow}>
          <VegBadge vegKind={item.vegKind} size={15} />
          {isCustomizable && !isSoldOut && (
            <View style={styles.customizablePill}>
              <Text style={styles.customizableText}>Customisable</Text>
            </View>
          )}
        </View>

        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.price}>{formatPaiseToInr(item.basePricePaise)}</Text>

        {item.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
      </View>

      <View style={styles.actionCol}>
        <View style={styles.imageBox}>
          {imageUrl ? (
            <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="cover" />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Text style={styles.imagePlaceholderEmoji}>🍛</Text>
            </View>
          )}

          {isSoldOut ? (
            <View style={styles.soldOutBadge}>
              <Text style={styles.soldOutText}>Sold Out</Text>
            </View>
          ) : quantityInCart > 0 ? (
            <View style={styles.stepperContainer}>
              <TouchableOpacity style={styles.stepperBtn} onPress={onDecrement} activeOpacity={0.7}>
                <Text style={styles.stepperMinus}>−</Text>
              </TouchableOpacity>
              <Text style={styles.stepperQty}>{quantityInCart}</Text>
              <TouchableOpacity style={styles.stepperBtn} onPress={onIncrement} activeOpacity={0.7}>
                <Text style={styles.stepperPlus}>+</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.addBtn} onPress={onAddPress} activeOpacity={0.8}>
              <Text style={styles.addBtnText}>ADD +</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    backgroundColor: colors.surface,
  },
  containerSoldOut: {
    opacity: 0.65,
  },
  detailsCol: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  customizablePill: {
    backgroundColor: '#FFF4ED',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    marginLeft: 6,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  customizableText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  price: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: 2,
  },
  description: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 16,
  },
  actionCol: {
    alignItems: 'center',
  },
  imageBox: {
    width: 96,
    height: 84,
    borderRadius: 12,
    backgroundColor: '#F7F3EE',
    position: 'relative',
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAF5EE',
  },
  imagePlaceholderEmoji: {
    fontSize: 32,
  },
  soldOutBadge: {
    position: 'absolute',
    bottom: -8,
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  soldOutText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6B7280',
    textTransform: 'uppercase',
  },
  addBtn: {
    position: 'absolute',
    bottom: -10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  stepperContainer: {
    position: 'absolute',
    bottom: -10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  stepperBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  stepperMinus: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  stepperPlus: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  stepperQty: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
    marginHorizontal: 6,
  },
});
