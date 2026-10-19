import React from 'react';
import { StyleSheet, Text, View, Modal, TouchableOpacity } from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';
import { useCart } from '../context/CartContext';

export const ConfirmReplaceCartModal: React.FC = () => {
  const { conflictData, confirmReplaceCart, dismissConflict, isLoading } = useCart();

  if (!conflictData) {
    return null;
  }

  return (
    <Modal visible={true} transparent={true} animationType="fade" onRequestClose={dismissConflict}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          <View style={styles.iconCircle}>
            <Text style={styles.iconText}>⚠️</Text>
          </View>

          <Text style={styles.title}>Replace cart items?</Text>
          <Text style={styles.message}>
            Your cart already contains dishes from{' '}
            <Text style={styles.stallHighlight}>{conflictData.currentOutletName}</Text>.
          </Text>

          <Text style={styles.subMessage}>
            LocalBite orders from one street food stall at a time for fast 25-minute delivery. Would
            you like to discard the existing items and start a new cart from{' '}
            <Text style={styles.stallHighlight}>{conflictData.newOutletName}</Text>?
          </Text>

          <View style={styles.btnRow}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={dismissConflict}
              disabled={isLoading}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelBtnText}>Keep Existing Cart</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.replaceBtn}
              onPress={confirmReplaceCart}
              disabled={isLoading}
              activeOpacity={0.8}
            >
              <Text style={styles.replaceBtnText}>
                {isLoading ? 'Replacing...' : 'Replace Cart'}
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
    backgroundColor: 'rgba(27, 36, 32, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.lg,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  iconText: {
    fontSize: 24,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  message: {
    fontSize: 14,
    color: colors.textPrimary,
    textAlign: 'center',
    lineHeight: 20,
  },
  stallHighlight: {
    fontWeight: '800',
    color: colors.primaryDark,
  },
  subMessage: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  btnRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    marginRight: spacing.xs,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  replaceBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    marginLeft: spacing.xs,
  },
  replaceBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
