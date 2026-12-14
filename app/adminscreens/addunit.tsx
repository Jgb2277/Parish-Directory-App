import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { addDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../../components/ui/AppButton';
import { GroupedCard } from '../../components/ui/GroupedCard';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { StateMessage } from '../../components/ui/StateMessage';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { Theme } from '../../constants/theme';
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
      const data = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data(),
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
      Alert.alert(
        'Error',
        'Please enter a valid unit number (1 or higher) and select a ward'
      );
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
        Alert.alert(
          'Already Exists',
          `${formattedUnitName} already exists in ${selectedWardName}.`
        );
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
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error) {
      console.warn('Error adding unit:', error);
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Failed to add unit'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Add New Unit"
        subtitle="Add a unit under a ward"
        showBack
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 20) + 24 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <SectionHeader title="Unit Number" />
          <GroupedCard style={styles.card}>
            <Text style={styles.label}>Unit Number *</Text>
            <View style={styles.prefixInputRow}>
              <View style={styles.prefixBox}>
                <Text style={styles.prefixText}>Unit</Text>
              </View>
              <TextInput
                style={styles.numberInput}
                placeholder="e.g. 1"
                placeholderTextColor={Theme.colors.textMuted}
                keyboardType="number-pad"
                maxLength={3}
                value={unitNumberText}
                onChangeText={(text) => setUnitNumberText(text.replace(/[^0-9]/g, ''))}
              />
            </View>
            {hasValidNumber && (
              <Text style={styles.previewCaption}>
                Will be saved as: Unit {parsedNumber}
              </Text>
            )}
          </GroupedCard>

          <SectionHeader title="Parent Ward" style={styles.sectionGap} />
          <GroupedCard style={styles.card}>
            {loadingWards ? (
              <View style={styles.loaderBox}>
                <ActivityIndicator size="small" color={Theme.colors.accent} />
              </View>
            ) : loadError ? (
              <StateMessage
                icon="alert-circle-outline"
                tone="error"
                title="Couldn't load wards"
                message={loadError}
                actionLabel="Retry"
                onAction={fetchWards}
              />
            ) : wards.length === 0 ? (
              <StateMessage
                icon="layers-outline"
                tone="neutral"
                title="No wards found"
                message="Please create a ward first before adding units."
              />
            ) : (
              <View style={styles.wardsWrap}>
                {wards.map((ward) => {
                  const selected = selectedWardId === ward.id;
                  return (
                    <Pressable
                      key={ward.id}
                      onPress={() => {
                        setSelectedWardId(ward.id);
                        setSelectedWardName(ward.name);
                      }}
                      style={({ pressed }) => [
                        styles.wardRow,
                        selected && styles.wardRowSelected,
                        pressed && styles.pressedOpacity,
                      ]}
                    >
                      <Text
                        style={[
                          styles.wardText,
                          selected && styles.wardTextSelected,
                        ]}
                      >
                        {ward.name}
                      </Text>
                      {selected && (
                        <Ionicons
                          name="checkmark-circle"
                          size={18}
                          color={Theme.colors.accent}
                        />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </GroupedCard>

          <View style={styles.submitWrap}>
            <AppButton
              label="Add Unit"
              icon="add-outline"
              onPress={handleAddUnit}
              loading={loading}
              disabled={loading || !hasValidNumber || !selectedWardId}
              fullWidth
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Theme.spacing.lg,
    paddingTop: Theme.spacing.md,
  },
  sectionGap: {
    marginTop: Theme.spacing.lg,
  },
  card: {
    padding: Theme.spacing.lg,
  },
  label: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 8,
  },
  prefixInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    overflow: 'hidden',
  },
  prefixBox: {
    minHeight: 50,
    backgroundColor: Theme.colors.surfaceSubtle,
    paddingHorizontal: Theme.spacing.lg,
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: Theme.colors.border,
  },
  prefixText: {
    color: Theme.colors.accent,
    fontSize: 15,
    fontWeight: '600',
  },
  numberInput: {
    flex: 1,
    minHeight: 50,
    paddingHorizontal: Theme.spacing.md,
    fontSize: 16,
    color: Theme.colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  previewCaption: {
    color: Theme.colors.accent,
    fontSize: 13,
    fontWeight: '500',
    marginTop: Theme.spacing.sm,
    fontVariant: ['tabular-nums'],
  },
  loaderBox: {
    paddingVertical: Theme.spacing.lg,
    alignItems: 'center',
  },
  wardsWrap: {
    gap: Theme.spacing.sm,
  },
  wardRow: {
    minHeight: 48,
    paddingHorizontal: Theme.spacing.md,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wardRowSelected: {
    backgroundColor: Theme.colors.accentSoft,
    borderColor: Theme.colors.accent,
  },
  wardText: {
    color: Theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  wardTextSelected: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
  submitWrap: {
    marginTop: Theme.spacing.xl,
  },
  pressedOpacity: {
    opacity: 0.72,
  },
});
