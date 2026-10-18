import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Image,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { formatPaiseToInr } from '@localbite/shared-types';
import { VegBadge } from './VegBadge';
import { FoodItemData } from './FoodItemCard';
import { getApiBaseUrl } from '../auth/firebaseClient';

interface ItemCustomizationModalProps {
  item: FoodItemData | null;
  outletId: string;
  visible: boolean;
  onClose: () => void;
  onAddToCart: (params: {
    outletId: string;
    menuItemId: string;
    quantity: number;
    selectedOptionIds: string[];
    note?: string;
  }) => void;
}

export const ItemCustomizationModal: React.FC<ItemCustomizationModalProps> = ({
  item,
  outletId,
  visible,
  onClose,
  onAddToCart,
}) => {
  if (!item) return null;

  const [quantity, setQuantity] = useState<number>(1);
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>(() => {
    const defaults: string[] = [];
    (item.optionGroups || []).forEach((grp) => {
      // If group is required single-choice, auto-select first available option
      if (grp.required && grp.minSelect === 1 && grp.maxSelect === 1) {
        const firstAvail = grp.options.find((o) => o.available);
        if (firstAvail) defaults.push(firstAvail.id);
      }
    });
    return defaults;
  });
  const [note, setNote] = useState<string>('');

  const optionGroups = item.optionGroups || [];

  const handleToggleOption = (
    groupId: string,
    optionId: string,
    minSelect: number,
    maxSelect: number,
  ) => {
    const grp = optionGroups.find((g) => g.id === groupId);
    if (!grp) return;

    if (maxSelect === 1) {
      // Single choice: replace any existing option from this group with optionId
      const otherGroupOptionIds = grp.options.map((o) => o.id);
      const filtered = selectedOptionIds.filter((id) => !otherGroupOptionIds.includes(id));
      setSelectedOptionIds([...filtered, optionId]);
    } else {
      // Multi choice: toggle optionId while checking maxSelect limit
      if (selectedOptionIds.includes(optionId)) {
        setSelectedOptionIds(selectedOptionIds.filter((id) => id !== optionId));
      } else {
        const currentSelectedInGroup = grp.options.filter((o) =>
          selectedOptionIds.includes(o.id),
        );
        if (currentSelectedInGroup.length < maxSelect) {
          setSelectedOptionIds([...selectedOptionIds, optionId]);
        }
      }
    }
  };

  // Validation: are all required groups satisfied?
  const isSatisfied = useMemo(() => {
    for (const grp of optionGroups) {
      const selectedInGroup = grp.options.filter((o) => selectedOptionIds.includes(o.id));
      if (grp.required && selectedInGroup.length < grp.minSelect) {
        return false;
      }
      if (selectedInGroup.length > grp.maxSelect) {
        return false;
      }
    }
    return true;
  }, [optionGroups, selectedOptionIds]);

  // Total price calculation in integer paise
  const calculatedUnitPricePaise = useMemo(() => {
    let total = item.basePricePaise;
    for (const grp of optionGroups) {
      for (const opt of grp.options) {
        if (selectedOptionIds.includes(opt.id)) {
          total += opt.deltaPricePaise;
        }
      }
    }
    return total;
  }, [item.basePricePaise, optionGroups, selectedOptionIds]);

  const calculatedTotalPaise = calculatedUnitPricePaise * quantity;

  const handleConfirm = () => {
    if (!isSatisfied) return;
    onAddToCart({
      outletId,
      menuItemId: item.id,
      quantity,
      selectedOptionIds,
      note: note.trim() || undefined,
    });
    onClose();
  };

  const apiBase = getApiBaseUrl();
  const imageUrl = item.imageUrl ? `${apiBase}${item.imageUrl}` : null;

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.sheetHeader}>
            <View style={styles.headerTitleRow}>
              <VegBadge vegKind={item.vegKind} size={16} />
              <Text style={styles.headerTitle} numberOfLines={1}>
                {item.name}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollContent} contentContainerStyle={styles.scrollInner}>
            {/* Item overview */}
            <View style={styles.itemOverview}>
              <View style={styles.overviewText}>
                <Text style={styles.itemBasePrice}>{formatPaiseToInr(item.basePricePaise)}</Text>
                {item.description ? (
                  <Text style={styles.itemDesc}>{item.description}</Text>
                ) : null}
              </View>

              {imageUrl ? (
                <Image source={{ uri: imageUrl }} style={styles.itemThumb} resizeMode="cover" />
              ) : null}
            </View>

            {/* Customization option groups */}
            {optionGroups.map((grp) => {
              const isSingle = grp.maxSelect === 1;
              const selectedInGroup = grp.options.filter((o) => selectedOptionIds.includes(o.id));
              const satisfiesGroup = !grp.required || selectedInGroup.length >= grp.minSelect;

              return (
                <View key={grp.id} style={styles.groupCard}>
                  <View style={styles.groupHeader}>
                    <View>
                      <Text style={styles.groupName}>{grp.name}</Text>
                      <Text style={styles.groupSub}>
                        {grp.required ? `Required • Choose ${grp.maxSelect}` : `Optional • Up to ${grp.maxSelect}`}
                      </Text>
                    </View>
                    {!satisfiesGroup && (
                      <View style={styles.requiredTag}>
                        <Text style={styles.requiredTagText}>Required</Text>
                      </View>
                    )}
                  </View>

                  {grp.options.map((opt) => {
                    const isSelected = selectedOptionIds.includes(opt.id);

                    return (
                      <TouchableOpacity
                        key={opt.id}
                        style={[styles.optionRow, !opt.available && styles.optionDisabled]}
                        onPress={() =>
                          opt.available &&
                          handleToggleOption(grp.id, opt.id, grp.minSelect, grp.maxSelect)
                        }
                        disabled={!opt.available}
                        activeOpacity={0.7}
                      >
                        <View style={styles.optionLeft}>
                          <View
                            style={[
                              isSingle ? styles.radioOuter : styles.checkboxOuter,
                              isSelected && styles.selectedOuter,
                            ]}
                          >
                            {isSelected && (
                              <View
                                style={isSingle ? styles.radioInner : styles.checkboxInner}
                              />
                            )}
                          </View>
                          <Text
                            style={[
                              styles.optionName,
                              isSelected && styles.optionNameSelected,
                              !opt.available && styles.optionNameDisabled,
                            ]}
                          >
                            {opt.name}
                          </Text>
                        </View>

                        <Text style={styles.deltaPrice}>
                          {opt.available
                            ? opt.deltaPricePaise > 0
                              ? `+${formatPaiseToInr(opt.deltaPricePaise)}`
                              : 'Free'
                            : 'Unavailable'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              );
            })}

            {/* Special instructions */}
            <View style={styles.noteCard}>
              <Text style={styles.noteTitle}>Special Instructions (Optional)</Text>
              <TextInput
                style={styles.noteInput}
                placeholder="E.g., Extra crispy, less spicy, no onion"
                placeholderTextColor={colors.textDisabled}
                value={note}
                onChangeText={setNote}
                maxLength={150}
              />
            </View>
          </ScrollView>

          {/* Footer action bar */}
          <View style={styles.footer}>
            <View style={styles.quantityStepper}>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                activeOpacity={0.7}
              >
                <Text style={styles.qtyBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={styles.qtyText}>{quantity}</Text>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={() => setQuantity((q) => Math.min(10, q + 1))}
                activeOpacity={0.7}
              >
                <Text style={styles.qtyBtnText}>+</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.submitBtn, !isSatisfied && styles.submitBtnDisabled]}
              onPress={handleConfirm}
              disabled={!isSatisfied}
              activeOpacity={0.8}
            >
              <Text style={styles.submitBtnText}>
                {isSatisfied
                  ? `Add to Cart • ${formatPaiseToInr(calculatedTotalPaise)}`
                  : 'Select required choices'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(27, 36, 32, 0.5)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '88%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
    marginLeft: 8,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3EFEA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  scrollContent: {
    maxHeight: 460,
  },
  scrollInner: {
    padding: spacing.md,
  },
  itemOverview: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  overviewText: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  itemBasePrice: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  itemDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },
  itemThumb: {
    width: 70,
    height: 70,
    borderRadius: 10,
  },
  groupCard: {
    backgroundColor: '#FAF7F2',
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  groupName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  groupSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  requiredTag: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  requiredTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.destructiveRed,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EFEAE2',
  },
  optionDisabled: {
    opacity: 0.5,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  selectedOuter: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  checkboxOuter: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  checkboxInner: {
    width: 10,
    height: 10,
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  optionName: {
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  optionNameSelected: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  optionNameDisabled: {
    color: colors.textDisabled,
  },
  deltaPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  noteCard: {
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  noteTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  noteInput: {
    backgroundColor: '#FAF7F2',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    backgroundColor: colors.surface,
  },
  quantityStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3EFEA',
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 4,
    marginRight: spacing.sm,
  },
  qtyBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  qtyBtnText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  qtyText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
    marginHorizontal: 8,
  },
  submitBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnDisabled: {
    backgroundColor: colors.textDisabled,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
