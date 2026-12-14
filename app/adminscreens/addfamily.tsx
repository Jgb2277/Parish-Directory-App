import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useRouter } from 'expo-router';
import { addDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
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
import { uploadImageToCloudinary } from '../../cloudinaryConfig';
import { AppButton } from '../../components/ui/AppButton';
import { GroupedCard } from '../../components/ui/GroupedCard';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { StateMessage } from '../../components/ui/StateMessage';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { Theme } from '../../constants/theme';
import { db } from '../../firebaseConfig';
import { syncSingleFamilyToIndex } from '../../utils/familyIndex';
import { sortUnits, sortWards } from '../../utils/sort';

export default function AddFamilyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [wards, setWards] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [selectedWardId, setSelectedWardId] = useState('');
  const [selectedWardName, setSelectedWardName] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [selectedUnitName, setSelectedUnitName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [houseName, setHouseName] = useState('');
  const [phone1, setPhone1] = useState('');
  const [phone2, setPhone2] = useState('');
  const [email, setEmail] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetchWards();
  }, []);

  useEffect(() => {
    if (selectedWardId) {
      fetchUnits(selectedWardId);
      setSelectedUnitId('');
      setSelectedUnitName('');
    }
  }, [selectedWardId]);

  async function fetchWards() {
    setLoadError(null);
    try {
      const snapshot = await getDocs(collection(db, 'wards'));
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setWards(sortWards(data));
    } catch (error: any) {
      console.error('Error loading wards:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load wards.');
    }
  }

  async function fetchUnits(wardId: string) {
    setLoadError(null);
    try {
      const q = query(collection(db, 'units'), where('wardId', '==', wardId));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setUnits(sortUnits(data));
    } catch (error: any) {
      console.error('Error loading units:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load units for selected ward.');
    }
  }

  async function pickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow access to photos');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
      setPhotoBase64(result.assets[0].base64 || null);
      setPhotoMimeType(result.assets[0].mimeType || null);
    }
  }

  async function handleAddFamily() {
    if (!familyName || !houseName || !phone1 || !selectedWardId || !selectedUnitId) {
      Alert.alert(
        'Error',
        'Please fill all required fields and select ward and unit'
      );
      return;
    }

    setLoading(true);
    try {
      let finalPhotoUrl = '';
      if (photoUri) {
        setUploadingPhoto(true);
        try {
          finalPhotoUrl = await uploadImageToCloudinary(photoUri, {
            base64: photoBase64,
            mimeType: photoMimeType,
          });
        } catch (error: any) {
          console.warn('Family photo upload failed:', error?.message || error);
          Alert.alert(
            'Photo Upload Failed',
            `${error?.message || 'Photo upload failed'}\n\nFamily will be saved without photo.`
          );
        } finally {
          setUploadingPhoto(false);
        }
      }

      const familyRef = await addDoc(collection(db, 'families'), {
        familyName,
        houseName,
        phone1,
        phone2,
        email,

        // Location relationships
        wardId: selectedWardId,
        wardName: selectedWardName,
        unitId: selectedUnitId,
        unitName: selectedUnitName,

        // Family information
        photoUrl: finalPhotoUrl,
        memberCount: 0,

        // Family lifecycle
        status: 'active',
        churchId: DEFAULT_CHURCH_ID,

        createdAt: new Date().toISOString(),
      });

      try {
        await syncSingleFamilyToIndex(familyRef.id, {
          familyName,
          houseName,
          wardId: selectedWardId,
          wardName: selectedWardName,
          unitId: selectedUnitId,
          unitName: selectedUnitName,
          churchId: DEFAULT_CHURCH_ID,
        });
      } catch (idxErr) {
        console.warn('familyDirectoryIndex sync skipped:', idxErr);
      }

      console.log('FAMILY CREATED:', familyRef.id);

      Alert.alert('Success', 'Family added successfully', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error) {
      Alert.alert('Error', 'Failed to add family');
      console.log(error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Add New Family"
        subtitle="Register a parish family"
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
            { paddingBottom: Math.max(insets.bottom, 20) + 28 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Family Photo & Details */}
          <SectionHeader title="Family Details" />
          <GroupedCard style={styles.card}>
            <View style={styles.photoPickerWrap}>
              <Pressable
                onPress={pickPhoto}
                style={({ pressed }) => [
                  styles.photoPicker,
                  pressed && styles.pressedOpacity,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Pick family photo"
              >
                {photoUri ? (
                  <Image source={{ uri: photoUri }} style={styles.photoPreview} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons
                      name="camera-outline"
                      size={26}
                      color={Theme.colors.accent}
                    />
                    <Text style={styles.photoLabel}>Add Photo</Text>
                  </View>
                )}
              </Pressable>
            </View>

            <Text style={styles.label}>Family Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Mathew Family"
              placeholderTextColor={Theme.colors.textMuted}
              value={familyName}
              onChangeText={setFamilyName}
            />

            <Text style={styles.label}>House Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Pulickal House"
              placeholderTextColor={Theme.colors.textMuted}
              value={houseName}
              onChangeText={setHouseName}
            />

            <Text style={styles.label}>Phone 1 *</Text>
            <TextInput
              style={[styles.input, styles.tabularInput]}
              placeholder="+91 98765 43210"
              placeholderTextColor={Theme.colors.textMuted}
              value={phone1}
              onChangeText={setPhone1}
              keyboardType="phone-pad"
            />

            <Text style={styles.label}>Phone 2</Text>
            <TextInput
              style={[styles.input, styles.tabularInput]}
              placeholder="Optional"
              placeholderTextColor={Theme.colors.textMuted}
              value={phone2}
              onChangeText={setPhone2}
              keyboardType="phone-pad"
            />

            <Text style={styles.label}>Email</Text>
            <TextInput
              style={[styles.input, styles.inputLast]}
              placeholder="Optional"
              placeholderTextColor={Theme.colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </GroupedCard>

          {/* Parish Location */}
          <SectionHeader title="Parish Location" style={styles.sectionGap} />
          <GroupedCard style={styles.card}>
            {loadError ? (
              <StateMessage
                icon="alert-circle-outline"
                tone="error"
                title="Couldn't load location options"
                message={loadError}
                actionLabel="Retry"
                onAction={() => {
                  fetchWards();
                  if (selectedWardId) fetchUnits(selectedWardId);
                }}
              />
            ) : (
              <>
                <Text style={styles.label}>Select Ward *</Text>
                <View style={styles.chipGrid}>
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
                          styles.chip,
                          selected && styles.chipSelected,
                          pressed && styles.pressedOpacity,
                        ]}
                      >
                        {selected && (
                          <Ionicons
                            name="checkmark-circle"
                            size={15}
                            color={Theme.colors.accent}
                          />
                        )}
                        <Text
                          style={[
                            styles.chipText,
                            selected && styles.chipTextSelected,
                          ]}
                        >
                          {ward.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {selectedWardId ? (
                  <View style={styles.unitGroup}>
                    <Text style={styles.label}>Select Unit *</Text>
                    {units.length === 0 ? (
                      <Text style={styles.emptyHint}>
                        No units found for this ward
                      </Text>
                    ) : (
                      <View style={styles.chipGrid}>
                        {units.map((unit) => {
                          const selected = selectedUnitId === unit.id;
                          return (
                            <Pressable
                              key={unit.id}
                              onPress={() => {
                                setSelectedUnitId(unit.id);
                                setSelectedUnitName(unit.name);
                              }}
                              style={({ pressed }) => [
                                styles.chip,
                                selected && styles.chipSelected,
                                pressed && styles.pressedOpacity,
                              ]}
                            >
                              {selected && (
                                <Ionicons
                                  name="checkmark-circle"
                                  size={15}
                                  color={Theme.colors.accent}
                                />
                              )}
                              <Text
                                style={[
                                  styles.chipText,
                                  selected && styles.chipTextSelected,
                                ]}
                              >
                                {unit.name}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </View>
                ) : null}
              </>
            )}
          </GroupedCard>

          <View style={styles.submitWrap}>
            <AppButton
              label="Add Family"
              icon="checkmark-outline"
              onPress={handleAddFamily}
              loading={loading || uploadingPhoto}
              disabled={loading || uploadingPhoto}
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
  photoPickerWrap: {
    alignItems: 'center',
    marginBottom: Theme.spacing.lg,
  },
  photoPicker: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPreview: {
    width: 96,
    height: 96,
  },
  photoPlaceholder: {
    alignItems: 'center',
    gap: 4,
  },
  photoLabel: {
    color: Theme.colors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
  label: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 6,
  },
  input: {
    minHeight: 48,
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: Theme.spacing.md,
    color: Theme.colors.textPrimary,
    fontSize: 15,
    marginBottom: Theme.spacing.md,
  },
  inputLast: {
    marginBottom: 0,
  },
  tabularInput: {
    fontVariant: ['tabular-nums'],
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.spacing.sm,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: Theme.spacing.md,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipSelected: {
    backgroundColor: Theme.colors.accentSoft,
    borderColor: Theme.colors.accent,
  },
  chipText: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  chipTextSelected: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
  unitGroup: {
    marginTop: Theme.spacing.lg,
  },
  emptyHint: {
    color: Theme.colors.textMuted,
    fontSize: 14,
  },
  submitWrap: {
    marginTop: Theme.spacing.xl,
  },
  pressedOpacity: {
    opacity: 0.72,
  },
});
