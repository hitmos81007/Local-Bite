import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { colors, spacing } from '@localbite/design-tokens';

interface ReportIssueModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (issueType: string, description: string) => Promise<void>;
}

const ISSUE_CATEGORIES = [
  { id: 'customer_unreachable', label: '📞 Customer Unreachable / Phone Off' },
  { id: 'wrong_address', label: '📍 Wrong or Incomplete Address' },
  { id: 'road_blocked', label: '🚧 Road Blocked / Waterlogged' },
  { id: 'vehicle_breakdown', label: '🛵 Vehicle Breakdown / Flat Tyre' },
  { id: 'accident_safety', label: '⚠️ Accident or Safety Emergency' },
  { id: 'package_damaged', label: '📦 Food Container Spilled / Damaged' },
  { id: 'outlet_unavailable', label: '🏬 Stall Closed or Out of Food' },
  { id: 'otp_unavailable', label: '🔢 Customer Refuses / Lost OTP' },
  { id: 'other', label: '❓ Other Operational Issue' },
];

export const ReportIssueModal: React.FC<ReportIssueModalProps> = ({
  visible,
  onClose,
  onSubmit,
}) => {
  const [selectedType, setSelectedType] = useState<string>('customer_unreachable');
  const [description, setDescription] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!description.trim() || description.trim().length < 5) {
      setError('Please provide at least 5 characters explaining the situation.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(selectedType, description.trim());
      setDescription('');
      onClose();
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to submit report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>🚨 Report Delivery Problem</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>
            Select the problem reason. Our operations control room will be alerted immediately.
          </Text>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <ScrollView style={styles.categoryScroll} showsVerticalScrollIndicator={false}>
            {ISSUE_CATEGORIES.map((cat) => {
              const isSelected = selectedType === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.categoryItem, isSelected && styles.categorySelected]}
                  onPress={() => setSelectedType(cat.id)}
                >
                  <Text
                    style={[
                      styles.categoryLabel,
                      isSelected && styles.categoryLabelSelected,
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <Text style={styles.inputLabel}>Additional Notes for Support:</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Explain details: e.g. Waited 10 mins outside gate..."
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={4}
              value={description}
              onChangeText={setDescription}
            />
          </ScrollView>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={submitting}>
              <Text style={styles.cancelBtnText}>Back</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.submitBtn}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>Submit to Ops</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.lg,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    fontSize: 16,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    padding: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.md,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
  },
  categoryScroll: {
    maxHeight: 320,
    marginBottom: spacing.md,
  },
  categoryItem: {
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
    backgroundColor: colors.surface,
  },
  categorySelected: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  categoryLabelSelected: {
    color: '#DC2626',
    fontWeight: '700',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  textInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    fontSize: 14,
    color: colors.textPrimary,
    backgroundColor: colors.background,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  submitBtn: {
    flex: 2,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#DC2626',
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
