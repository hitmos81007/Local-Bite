import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { colors, spacing, typography, radii } from '@localbite/design-tokens';
import { AddressDto } from '@localbite/shared-types';
import { CustomerApiClient } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useLocation } from '../context/LocationContext';

interface DeliveryAddressScreenProps {
  onBack: () => void;
  onAddressSelected: (address: AddressDto) => void;
}

export const DeliveryAddressScreen: React.FC<DeliveryAddressScreenProps> = ({
  onBack,
  onAddressSelected,
}) => {
  const { user, idToken } = useAuth();
  const { location } = useLocation();

  const [addresses, setAddresses] = useState<AddressDto[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [savingAddress, setSavingAddress] = useState<boolean>(false);

  // Form states for new address
  const [recipientName, setRecipientName] = useState(user?.displayName || '');
  const [phoneE164, setPhoneE164] = useState(user?.phoneE164 || '+91');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [locality, setLocality] = useState(location?.locality || '');
  const [city, setCity] = useState(location?.city || 'Bengaluru');
  const [postcode, setPostcode] = useState('');
  const [serviceNote, setServiceNote] = useState('');
  const [label, setLabel] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [isDefault, setIsDefault] = useState(false);

  useEffect(() => {
    fetchAddresses();
  }, [idToken]);

  const fetchAddresses = async () => {
    if (!idToken) return;
    try {
      setLoading(true);
      const data = await CustomerApiClient.getAddresses(idToken);
      setAddresses(data);
      if (data.length > 0) {
        // Auto-select default or first address
        const defaultAddr = data.find((a: AddressDto) => a.isDefault) || data[0];
        setSelectedAddressId(defaultAddr.id);
      }
    } catch (err: any) {
      Alert.alert('Addresses', err.message || 'Failed to load saved addresses');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNewAddress = async () => {
    if (!recipientName.trim() || !line1.trim()) {
      Alert.alert('Required Fields', 'Please enter your recipient name and flat/house number.');
      return;
    }

    if (!idToken) return;

    try {
      setSavingAddress(true);
      const newAddress = await CustomerApiClient.createAddress(
        {
          label,
          recipient_name: recipientName.trim(),
          phone_e164: phoneE164.trim() || undefined,
          line1: line1.trim(),
          line2: line2.trim() || undefined,
          landmark: landmark.trim() || undefined,
          locality: locality.trim() || undefined,
          city: city.trim() || 'Bengaluru',
          postcode: postcode.trim() || undefined,
          latitude: location?.latitude || 12.9716,
          longitude: location?.longitude || 77.5946,
          service_note: serviceNote.trim() || undefined,
          is_default: isDefault,
        },
        idToken!,
      );

      setShowAddModal(false);
      // Reset form
      setLine1('');
      setLine2('');
      setLandmark('');
      setServiceNote('');

      // Refresh and select
      await fetchAddresses();
      setSelectedAddressId(newAddress.id);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save address');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleProceed = () => {
    const selected = addresses.find((a) => a.id === selectedAddressId);
    if (!selected) {
      Alert.alert('Address Required', 'Please choose or add a delivery address.');
      return;
    }
    onAddressSelected(selected);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.7}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Delivery Address</Text>
        <View style={styles.headerSpacer} />
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading saved addresses...</Text>
        </View>
      ) : (
        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
          {/* Add New Address Action */}
          <TouchableOpacity
            style={styles.addNewCard}
            onPress={() => setShowAddModal(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.addIcon}>＋</Text>
            <View style={styles.addTextCol}>
              <Text style={styles.addTitle}>Add New Delivery Address</Text>
              <Text style={styles.addSubtitle}>House/flat, landmark and delivery notes</Text>
            </View>
          </TouchableOpacity>

          {/* Saved Addresses List */}
          <Text style={styles.sectionTitle}>SAVED ADDRESSES</Text>

          {addresses.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>📍</Text>
              <Text style={styles.emptyTitle}>No saved addresses found</Text>
              <Text style={styles.emptySubtitle}>
                Add your delivery address above to receive your hot local street food.
              </Text>
            </View>
          ) : (
            addresses.map((addr) => {
              const isSelected = addr.id === selectedAddressId;
              return (
                <TouchableOpacity
                  key={addr.id}
                  style={[styles.addressCard, isSelected && styles.addressCardSelected]}
                  onPress={() => setSelectedAddressId(addr.id)}
                  activeOpacity={0.8}
                >
                  <View style={styles.radioCol}>
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleActive]}>
                      {isSelected && <View style={styles.radioInner} />}
                    </View>
                  </View>

                  <View style={styles.addressInfoCol}>
                    <View style={styles.labelRow}>
                      <Text style={styles.addressLabel}>{addr.label || 'Delivery'}</Text>
                      {addr.isDefault && <Text style={styles.defaultBadge}>Default</Text>}
                    </View>
                    <Text style={styles.recipientText}>{addr.recipientName}</Text>
                    <Text style={styles.addressLine}>
                      {addr.line1}
                      {addr.line2 ? `, ${addr.line2}` : ''}
                    </Text>
                    {addr.landmark ? (
                      <Text style={styles.landmarkText}>Landmark: {addr.landmark}</Text>
                    ) : null}
                    <Text style={styles.cityText}>
                      {addr.city} {addr.postcode ? `- ${addr.postcode}` : ''}
                    </Text>
                    {addr.serviceNote ? (
                      <Text style={styles.serviceNoteText}>Note: {addr.serviceNote}</Text>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Sticky Bottom Action */}
      {!loading && addresses.length > 0 && (
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={[styles.proceedBtn, !selectedAddressId && styles.btnDisabled]}
            disabled={!selectedAddressId}
            onPress={handleProceed}
            activeOpacity={0.8}
          >
            <Text style={styles.proceedBtnText}>Deliver Here & Continue →</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Add New Address Modal */}
      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Delivery Address</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Text style={styles.closeBtn}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {/* Address Label Pills */}
              <Text style={styles.inputLabel}>ADDRESS TYPE</Text>
              <View style={styles.labelPickerRow}>
                {(['Home', 'Work', 'Other'] as const).map((item) => (
                  <TouchableOpacity
                    key={item}
                    style={[styles.pill, label === item && styles.pillActive]}
                    onPress={() => setLabel(item)}
                  >
                    <Text style={[styles.pillText, label === item && styles.pillTextActive]}>
                      {item === 'Home' ? '🏠 Home' : item === 'Work' ? '💼 Work' : '📍 Other'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>RECIPIENT NAME *</Text>
              <TextInput
                style={styles.textInput}
                value={recipientName}
                onChangeText={setRecipientName}
                placeholder="e.g. Mohit Sharma"
              />

              <Text style={styles.inputLabel}>CONTACT PHONE</Text>
              <TextInput
                style={styles.textInput}
                value={phoneE164}
                onChangeText={setPhoneE164}
                placeholder="+919876543210"
                keyboardType="phone-pad"
              />

              <Text style={styles.inputLabel}>FLAT / HOUSE / APARTMENT NO *</Text>
              <TextInput
                style={styles.textInput}
                value={line1}
                onChangeText={setLine1}
                placeholder="e.g. Flat 302, Sai Residency"
              />

              <Text style={styles.inputLabel}>BUILDING / STREET / ROAD</Text>
              <TextInput
                style={styles.textInput}
                value={line2}
                onChangeText={setLine2}
                placeholder="e.g. 12th Main, HAL 2nd Stage"
              />

              <Text style={styles.inputLabel}>LANDMARK</Text>
              <TextInput
                style={styles.textInput}
                value={landmark}
                onChangeText={setLandmark}
                placeholder="e.g. Near Indiranagar Metro Station"
              />

              <View style={styles.formRow}>
                <View style={styles.formCol}>
                  <Text style={styles.inputLabel}>LOCALITY / AREA</Text>
                  <TextInput
                    style={styles.textInput}
                    value={locality}
                    onChangeText={setLocality}
                    placeholder="Indiranagar"
                  />
                </View>
                <View style={styles.formCol}>
                  <Text style={styles.inputLabel}>PINCODE</Text>
                  <TextInput
                    style={styles.textInput}
                    value={postcode}
                    onChangeText={setPostcode}
                    placeholder="560038"
                    keyboardType="number-pad"
                  />
                </View>
              </View>

              <Text style={styles.inputLabel}>DELIVERY INSTRUCTIONS</Text>
              <TextInput
                style={styles.textInput}
                value={serviceNote}
                onChangeText={setServiceNote}
                placeholder="e.g. Leave at door, ring bell"
              />

              {/* Set as Default Switch */}
              <TouchableOpacity
                style={styles.defaultCheckboxRow}
                onPress={() => setIsDefault(!isDefault)}
                activeOpacity={0.7}
              >
                <View style={[styles.checkbox, isDefault && styles.checkboxActive]}>
                  {isDefault && <Text style={styles.checkmark}>✓</Text>}
                </View>
                <Text style={styles.checkboxLabel}>Make this my default address</Text>
              </TouchableOpacity>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.saveBtn, savingAddress && styles.btnDisabled]}
                disabled={savingAddress}
                onPress={handleSaveNewAddress}
                activeOpacity={0.8}
              >
                {savingAddress ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>Save Address & Continue</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backBtn: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  backBtnText: {
    fontSize: 16,
    color: colors.primary,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  headerSpacer: {
    width: 48,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: '#6B7280',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: spacing.md,
  },
  addNewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderStyle: 'dashed',
    marginBottom: spacing.lg,
  },
  addIcon: {
    fontSize: 24,
    color: colors.primary,
    fontWeight: '700',
    marginRight: spacing.md,
  },
  addTextCol: {
    flex: 1,
  },
  addTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  addSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: spacing.sm,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  addressCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  addressCardSelected: {
    borderColor: colors.primary,
    backgroundColor: '#FFFDF9',
  },
  radioCol: {
    paddingTop: 2,
    marginRight: spacing.sm,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#9CA3AF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioCircleActive: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  addressInfoCol: {
    flex: 1,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  addressLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  defaultBadge: {
    marginLeft: spacing.xs,
    fontSize: 11,
    color: '#059669',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    fontWeight: '600',
  },
  recipientText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },
  addressLine: {
    fontSize: 13,
    color: '#4B5563',
    marginTop: 2,
  },
  landmarkText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  cityText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  serviceNoteText: {
    fontSize: 12,
    color: '#D97706',
    marginTop: 4,
    fontStyle: 'italic',
  },
  bottomBar: {
    padding: spacing.md,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  proceedBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radii.md,
    alignItems: 'center',
  },
  btnDisabled: {
    opacity: 0.5,
  },
  proceedBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  closeBtn: {
    fontSize: 20,
    color: '#6B7280',
    padding: 4,
  },
  modalBody: {
    padding: spacing.md,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.5,
    marginTop: spacing.sm,
    marginBottom: 4,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  labelPickerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pillActive: {
    backgroundColor: '#FFF7ED',
    borderColor: colors.primary,
  },
  pillText: {
    fontSize: 13,
    color: '#4B5563',
    fontWeight: '500',
  },
  pillTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  formRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  formCol: {
    flex: 1,
  },
  defaultCheckboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.md,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#9CA3AF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  checkboxActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  checkboxLabel: {
    fontSize: 14,
    color: '#374151',
  },
  modalFooter: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  saveBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radii.md,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
