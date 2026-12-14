import { useRouter } from 'expo-router';
import { addDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { db } from '../../firebaseConfig';
import { sortWards } from '../../utils/sort';

export default function AddUnitScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [unitNumberText, setUnitNumberText] = useState('');
  const [selectedWardId, setSelectedWardId] = useState('');
  const [selectedWardName, setSelectedWardName] = useState('');
  const [wards, setWards] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingWards, setLoadingWards] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetchWards();
  }, []);

  async function fetchWards() {
    setLoadError(null);
    setLoadingWards(true);
    try {
      const snapshot = await getDocs(collection(db, 'wards'));
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setWards(sortWards(data));
    } catch (error: any) {
      console.error('Error loading wards:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load wards.');
    } finally {
      setLoadingWards(false);
    }
  }

  const parsedNumber = parseInt(unitNumberText, 10);
  const hasValidNumber = !isNaN(parsedNumber) && parsedNumber >= 1;

  async function handleAddUnit() {
    const unitNumber = parseInt(unitNumberText, 10);
    if (isNaN(unitNumber) || unitNumber < 1 || !selectedWardId) {
      Alert.alert('Error', 'Please enter a valid unit number (1 or higher) and select a ward');
      return;
    }

    const formattedUnitName = 'Unit ' + unitNumber;

    setLoading(true);
    try {
      const q = query(
        collection(db, 'units'),
        where('wardId', '==', selectedWardId)
      );
      const snapshot = await getDocs(q);

      const alreadyExists = snapshot.docs.some((d) => {
        const data = d.data() as any;
        return (
          data.order === unitNumber ||
          String(data.name || '').trim().toLowerCase() === formattedUnitName.toLowerCase()
        );
      });

      if (alreadyExists) {
        Alert.alert('Already Exists', `${formattedUnitName} already exists in ${selectedWardName}.`);
        return;
      }

      await addDoc(collection(db, 'units'), {
        name: formattedUnitName,
        wardId: selectedWardId,
        wardName: selectedWardName,
        order: unitNumber,
        churchId: DEFAULT_CHURCH_ID,
        createdAt: new Date().toISOString(),
      });

      Alert.alert('Success', `${formattedUnitName} added successfully`, [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      console.warn('❌ Error adding unit:', error);
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to add unit');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.form}>

        <Text style={styles.label}>Unit Number *</Text>
        <View style={styles.prefixInputRow}>
          <View style={styles.prefixBox}>
            <Text style={styles.prefixText}>Unit</Text>
          </View>
          <TextInput
            style={styles.numberInput}
            placeholder="e.g. 1"
            placeholderTextColor="#627694"
            keyboardType="number-pad"
            maxLength={3}
            value={unitNumberText}
            onChangeText={(text) => setUnitNumberText(text.replace(/[^0-9]/g, ''))}
          />
        </View>
        {hasValidNumber && (
          <Text style={styles.previewCaption}>Will be saved as: Unit {parsedNumber}</Text>
        )}

        <Text style={styles.label}>Select Ward *</Text>
        {loadingWards ? (
          <ActivityIndicator size="small" color="#3b82f6" style={{ marginVertical: 16 }} />
        ) : loadError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {loadError}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={fetchWards}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : wards.length === 0 ? (
          <Text style={styles.noWards}>No wards found. Please create a ward first.</Text>
        ) : (
          <View style={styles.wardsContainer}>
            {wards.map((ward) => (
              <TouchableOpacity
                key={ward.id}
                style={[
                  styles.wardOption,
                  selectedWardId === ward.id && styles.wardOptionSelected
                ]}
                onPress={() => {
                  setSelectedWardId(ward.id);
                  setSelectedWardName(ward.name);
                }}
                activeOpacity={0.7}
              >
                <Text style={[
                  styles.wardOptionText,
                  selectedWardId === ward.id && styles.wardOptionTextSelected
                ]}>
                  {ward.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <TouchableOpacity
          style={[styles.saveButton, (loading || !hasValidNumber || !selectedWardId) && styles.saveButtonDisabled]}
          onPress={handleAddUnit}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.saveText}>Save Unit</Text>
          )}
        </TouchableOpacity>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090e1a',
  },
  form: {
    padding: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94a7c6',
    marginBottom: 8,
    marginTop: 5,
  },
  prefixInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#101a2e',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1c2d4c',
    marginBottom: 8,
    overflow: 'hidden',
  },
  prefixBox: {
    backgroundColor: '#16233d',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRightWidth: 1,
    borderRightColor: '#1c2d4c',
  },
  prefixText: {
    color: '#93c5fd',
    fontSize: 15,
    fontWeight: '700',
  },
  numberInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
    color: '#f0f4fc',
  },
  previewCaption: {
    fontSize: 12,
    color: '#93c5fd',
    marginBottom: 14,
    marginLeft: 2,
  },
  wardOption: {
    backgroundColor: '#101a2e',
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: '#1c2d4c',
  },
  wardOptionSelected: {
    borderColor: '#3b82f6',
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
  },
  wardOptionText: {
    fontSize: 15,
    color: '#94a7c6',
  },
  wardOptionTextSelected: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  saveButton: {
    backgroundColor: '#2b6cb0',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 15,
    marginBottom: 30,
    shadowColor: '#2b6cb0',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  noWards: {
    color: '#627694',
    fontSize: 14,
    marginBottom: 16,
    fontStyle: 'italic',
  },
  wardsContainer: {
    marginBottom: 10,
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#ef4444',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 13,
    flex: 1,
  },
  retryBtn: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  retryBtnText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '700',
  },
});