import { useRouter } from 'expo-router';
import { addDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { db } from '../../firebaseConfig';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { sortWards } from '../../utils/sort';

export default function AddWardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [wardNumber, setWardNumber] = useState(1);
  const [loading, setLoading] = useState(false);
  const [existingWards, setExistingWards] = useState<number[]>([]);
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetchExistingWards();
  }, []);

  async function fetchExistingWards() {
    setLoadError(null);
    setLoadingExisting(true);
    try {
      const snapshot = await getDocs(collection(db, 'wards'));
      const sortedWards = sortWards(
        snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as { name?: string; order?: number | string }) }))
      );
      const orders = sortedWards
        .map(w => w.order)
        .filter((o): o is number => typeof o === 'number');
      setExistingWards(orders);

      // Pre-select first available ward number
      for (let i = 1; i <= 30; i++) {
        if (!orders.includes(i)) {
          setWardNumber(i);
          break;
        }
      }
    } catch (err: any) {
      console.error('Error checking existing wards:', err?.code, err?.message, err);
      setLoadError(err?.message || 'Failed to load existing wards.');
    } finally {
      setLoadingExisting(false);
    }
  }

  async function handleAddWard() {
    setLoading(true);

    try {
      const q = query(
        collection(db, 'wards'),
        where('order', '==', wardNumber)
      );

      const snapshot = await getDocs(q);

      if (!snapshot.empty) {
        Alert.alert(
          'Already Exists',
          `Ward ${wardNumber} already exists in the parish directory.`
        );
        return;
      }

      await addDoc(collection(db, 'wards'), {
        name: `Ward ${wardNumber}`,
        order: wardNumber,
        churchId: DEFAULT_CHURCH_ID,
        createdAt: new Date().toISOString(),
      });

      Alert.alert(
        'Success',
        `Ward ${wardNumber} added successfully.`,
        [{ text: 'OK', onPress: () => router.back() }]
      );

    } catch (error) {
      console.error('❌ Error adding ward:', error);
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Failed to add ward. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: Math.max(insets.bottom, 20) + 24 }
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Text style={styles.label}>Select Ward Number</Text>
        <Text style={styles.helpText}>
          Choose the ward number to add to Marth Mariam Forane Church directory.
        </Text>

        {loadingExisting ? (
          <ActivityIndicator size="small" color="#3b82f6" style={{ marginVertical: 20 }} />
        ) : loadError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {loadError}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={fetchExistingWards}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView
            style={styles.wardNumberList}
            showsVerticalScrollIndicator={true}
            nestedScrollEnabled={true}
            keyboardShouldPersistTaps="handled"
          >
            {Array.from({ length: 30 }, (_, index) => index + 1).map((number) => {
              const alreadyExists = existingWards.includes(number);
              const isSelected = wardNumber === number;

              return (
                <TouchableOpacity
                  key={number}
                  style={[
                    styles.wardNumberButton,
                    isSelected && styles.selectedWardNumber,
                    alreadyExists && !isSelected && styles.alreadyExistsWardNumber,
                  ]}
                  onPress={() => setWardNumber(number)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.wardNumberText,
                      isSelected && styles.selectedWardNumberText,
                      alreadyExists && !isSelected && styles.alreadyExistsWardNumberText,
                    ]}
                  >
                    Ward {number} {alreadyExists ? '✓ (Added)' : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        <TouchableOpacity
          style={[styles.saveButton, loading && styles.saveButtonDisabled]}
          onPress={handleAddWard}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.saveText}>Save Ward {wardNumber}</Text>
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
  content: {
    padding: 16,
  },
  card: {
    backgroundColor: '#101a2e',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1c2d4c',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f0f4fc',
    marginBottom: 4,
  },
  helpText: {
    fontSize: 13,
    color: '#94a7c6',
    marginBottom: 16,
  },
  wardNumberList: {
    maxHeight: 280,
    marginBottom: 20,
  },
  wardNumberButton: {
    backgroundColor: '#16233d',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: '#1c2d4c',
  },
  selectedWardNumber: {
    backgroundColor: '#2b6cb0',
    borderColor: '#3b82f6',
  },
  alreadyExistsWardNumber: {
    backgroundColor: '#0c1527',
    borderColor: '#152238',
    opacity: 0.6,
  },
  wardNumberText: {
    fontSize: 16,
    color: '#94a7c6',
    textAlign: 'center',
    fontWeight: '600',
  },
  selectedWardNumberText: {
    color: 'white',
    fontWeight: '700',
  },
  alreadyExistsWardNumberText: {
    color: '#556987',
  },
  saveButton: {
    backgroundColor: '#2b6cb0',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#2b6cb0',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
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
