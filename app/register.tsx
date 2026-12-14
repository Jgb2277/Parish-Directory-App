import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import { AppButton } from '../components/ui/AppButton';
import { GroupedCard } from '../components/ui/GroupedCard';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { SectionHeader } from '../components/ui/SectionHeader';
import { DEFAULT_CHURCH_ID } from '../constants/church';
import { Theme } from '../constants/theme';
import { auth, db } from '../firebaseConfig';
import {
  normalizeSearchText,
  scoreWordPrefixMatch,
  tokenizeWords,
} from '../utils/search';
import { compareAlpha, sortUnits, sortWards } from '../utils/sort';

interface ExistingFamilyOption {
  id: string;
  familyName: string;
  houseName?: string;
  wardId: string;
  wardName: string;
  unitId: string;
  unitName: string;
}

export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pendingUnitRef = useRef<{ id: string; name: string } | null>(null);

  // User details
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Autocomplete lookup
  const [existingFamilies, setExistingFamilies] = useState<ExistingFamilyOption[]>([]);
  const [selectedExistingFamily, setSelectedExistingFamily] =
    useState<ExistingFamilyOption | null>(null);

  // Ward / Unit
  const [wards, setWards] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);

  const [selectedWardId, setSelectedWardId] = useState('');
  const [selectedWardName, setSelectedWardName] = useState('');

  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [selectedUnitName, setSelectedUnitName] = useState('');

  const [loading, setLoading] = useState(false);
  const [loadingWards, setLoadingWards] = useState(true);
  const [loadingUnits, setLoadingUnits] = useState(false);

  // Load wards & public family index when screen opens
  useEffect(() => {
    fetchWards();
    fetchExistingFamilies();
  }, []);

  // Load units whenever ward changes
  useEffect(() => {
    if (selectedWardId) {
      fetchUnits(selectedWardId);
    } else {
      setUnits([]);
      setSelectedUnitId('');
      setSelectedUnitName('');
    }
  }, [selectedWardId]);

  async function fetchWards() {
    try {
      setLoadingWards(true);

      const snapshot = await getDocs(collection(db, 'wards'));

      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));

      setWards(sortWards(data));
    } catch (error) {
      console.log('Error fetching wards:', error);
      Alert.alert('Error', 'Unable to load wards');
    } finally {
      setLoadingWards(false);
    }
  }

  async function fetchExistingFamilies() {
    try {
      const mergedMap = new Map<string, ExistingFamilyOption>();

      try {
        const idxSnap = await getDocs(collection(db, 'familyDirectoryIndex'));
        for (const d of idxSnap.docs) {
          const data = d.data();
          if (data?.familyName) {
            mergedMap.set(d.id, {
              id: d.id,
              familyName: String(data.familyName || ''),
              houseName: data.houseName ? String(data.houseName) : '',
              wardId: String(data.wardId || ''),
              wardName: String(data.wardName || ''),
              unitId: String(data.unitId || ''),
              unitName: String(data.unitName || ''),
            });
          }
        }
      } catch {
        // Silently ignore if index collection is unavailable or empty
      }

      if (auth.currentUser) {
        try {
          const famSnap = await getDocs(collection(db, 'families'));
          for (const d of famSnap.docs) {
            const data = d.data();
            if (data?.familyName && !mergedMap.has(d.id)) {
              mergedMap.set(d.id, {
                id: d.id,
                familyName: String(data.familyName || ''),
                houseName: data.houseName ? String(data.houseName) : '',
                wardId: String(data.wardId || ''),
                wardName: String(data.wardName || ''),
                unitId: String(data.unitId || ''),
                unitName: String(data.unitName || ''),
              });
            }
          }
        } catch {
          // Silently fallback to index-only results
        }
      }

      setExistingFamilies(Array.from(mergedMap.values()));
    } catch {
      // Never show an error banner on registration if lookup is unavailable
    }
  }

  async function fetchUnits(wardId: string) {
    const preservedUnit = pendingUnitRef.current;
    pendingUnitRef.current = null;

    try {
      setLoadingUnits(true);

      const q = query(
        collection(db, 'units'),
        where('wardId', '==', wardId)
      );

      const snapshot = await getDocs(q);

      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));

      const sorted = sortUnits(data);
      setUnits(sorted);

      if (preservedUnit && preservedUnit.id) {
        const matchedUnit = sorted.find((u: any) => u.id === preservedUnit.id);
        setSelectedUnitId(preservedUnit.id);
        setSelectedUnitName((matchedUnit as any)?.name || preservedUnit.name);
      } else {
        setSelectedUnitId('');
        setSelectedUnitName('');
      }
    } catch (error) {
      console.log('Error fetching units:', error);
      Alert.alert('Error', 'Unable to load units');
    } finally {
      setLoadingUnits(false);
    }
  }

  const familySuggestions = useMemo(() => {
    if (selectedExistingFamily) return [];
    const fullQuery = normalizeSearchText(familyName);
    if (fullQuery.length < 1) return [];
    const queryTokens = tokenizeWords(fullQuery);
    if (queryTokens.length === 0) return [];

    return existingFamilies
      .map((item) => {
        const nameScore = scoreWordPrefixMatch(item.familyName, queryTokens, fullQuery);
        const rawHouseScore = scoreWordPrefixMatch(item.houseName, queryTokens, fullQuery);
        const houseScore =
          rawHouseScore > 0 ? Math.min(45, Math.round(rawHouseScore * 0.5)) : 0;
        const bestScore = Math.max(nameScore, houseScore);
        return { item, score: bestScore };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return compareAlpha(a.item.familyName, b.item.familyName);
      })
      .slice(0, 6)
      .map((entry) => entry.item);
  }, [familyName, existingFamilies, selectedExistingFamily]);

  function handleFamilyNameChange(text: string) {
    setFamilyName(text);
    if (
      selectedExistingFamily &&
      text.trim() !== selectedExistingFamily.familyName.trim()
    ) {
      setSelectedExistingFamily(null);
    }
  }

  function handleSelectExistingFamily(match: ExistingFamilyOption) {
    setFamilyName(match.familyName);
    setSelectedExistingFamily(match);

    if (match.wardId) {
      if (match.wardId !== selectedWardId) {
        pendingUnitRef.current = match.unitId
          ? { id: match.unitId, name: match.unitName }
          : null;
        setSelectedWardId(match.wardId);
        setSelectedWardName(match.wardName);
      } else {
        pendingUnitRef.current = null;
      }

      if (match.unitId) {
        setSelectedUnitId(match.unitId);
        setSelectedUnitName(match.unitName);
      }
    }
  }

  function handleClearExistingFamily() {
    setSelectedExistingFamily(null);
    pendingUnitRef.current = null;
  }

  async function handleRegister() {
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedFamilyName = familyName.trim();
    if (
      !fullName ||
      !trimmedEmail ||
      !phone ||
      !trimmedFamilyName ||
      !password ||
      !selectedWardId ||
      !selectedUnitId
    ) {
      Alert.alert(
        'Error',
        'Please fill all required fields and select your ward and unit'
      );
      return;
    }

    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      Alert.alert(
        'Invalid Phone Number',
        'Please enter a valid phone number with at least 7 digits.'
      );
      return;
    }

    setLoading(true);

    try {
      // Create Firebase Authentication account
      const userCredential =
        await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );

      const user = userCredential.user;

      const userPayload: Record<string, any> = {
        fullName,
        email: trimmedEmail,
        phone,

        // Family information
        familyName: trimmedFamilyName,

        // Location relationships
        wardId: selectedWardId,
        wardName: selectedWardName,

        unitId: selectedUnitId,
        unitName: selectedUnitName,

        // Account information
        role: 'user',
        status: 'pending',
        emailVerified: false,
        churchId: DEFAULT_CHURCH_ID,

        createdAt: new Date().toISOString(),
      };

      if (selectedExistingFamily?.id) {
        userPayload.selectedFamilyId = selectedExistingFamily.id;
      }

      // Save registration request
      await setDoc(doc(db, 'users', user.uid), userPayload);

      try {
        await sendEmailVerification(user);
      } catch (verifyErr) {
        console.warn('Initial verification email send failed:', verifyErr);
      }

      console.log('REGISTRATION CREATED:', user.uid);
      router.replace('/verifyemail' as any);
    } catch (error: any) {
      console.log('Registration error:', error);

      if (error?.code === 'auth/email-already-in-use') {
        try {
          const existingCred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
          const existingProfileSnap = await getDoc(doc(db, 'users', existingCred.user.uid));

          if (!existingProfileSnap.exists()) {
            const recoveredPayload: Record<string, any> = {
              fullName,
              email: trimmedEmail,
              phone,
              familyName: trimmedFamilyName,
              wardId: selectedWardId,
              wardName: selectedWardName,
              unitId: selectedUnitId,
              unitName: selectedUnitName,
              role: 'user',
              status: 'pending',
              emailVerified: existingCred.user.emailVerified,
              churchId: DEFAULT_CHURCH_ID,
              createdAt: serverTimestamp(),
            };

            if (selectedExistingFamily?.id) {
              recoveredPayload.selectedFamilyId = selectedExistingFamily.id;
            }

            await setDoc(doc(db, 'users', existingCred.user.uid), recoveredPayload);

            if (!existingCred.user.emailVerified) {
              try {
                await sendEmailVerification(existingCred.user);
              } catch (verifyErr) {
                console.warn('Recovery verification email send failed:', verifyErr);
              }
              router.replace('/verifyemail' as any);
            } else {
              router.replace('/pending');
            }
            return;
          }

          const existingData = existingProfileSnap.data();
          if (existingData?.status === 'approved' || existingData?.role === 'admin') {
            router.replace(existingData?.role === 'admin' ? '/admin' : '/(tabs)');
            Alert.alert(
              'Account Already Approved',
              'Your parish directory account is already active.'
            );
            return;
          }

          if (existingData?.status === 'rejected') {
            await updateDoc(doc(db, 'users', existingCred.user.uid), {
              fullName: fullName.trim(),
              email: trimmedEmail,
              phone: phone.trim(),
              familyName: trimmedFamilyName,
              selectedFamilyId: selectedExistingFamily
                ? selectedExistingFamily.id
                : deleteField(),
              wardId: selectedWardId,
              wardName: selectedWardName,
              unitId: selectedUnitId,
              unitName: selectedUnitName,
              role: 'user',
              status: 'pending',
              emailVerified: existingCred.user.emailVerified,
              updatedAt: serverTimestamp(),
            });

            if (!existingCred.user.emailVerified) {
              try {
                await sendEmailVerification(existingCred.user);
              } catch (verifyErr) {
                console.warn('Re-apply verification email send failed:', verifyErr);
              }
              router.replace('/verifyemail' as any);
            } else {
              router.replace('/pending');
            }
            return;
          }

          Alert.alert(
            'Request Already Submitted',
            existingCred.user.emailVerified
              ? 'Your access request is already pending administrator review.'
              : 'Your account already exists. Please verify your email address to continue.'
          );
          router.replace(
            !existingCred.user.emailVerified ? ('/verifyemail' as any) : '/pending'
          );
          return;
        } catch (signInErr: any) {
          if (
            signInErr?.code === 'auth/wrong-password' ||
            signInErr?.code === 'auth/invalid-credential'
          ) {
            Alert.alert(
              'Email Already Registered',
              'This email is already registered. Enter your previous password to resubmit your request, or reset your password first.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Reset Password', onPress: () => router.push('/forgotpassword') },
              ]
            );
          } else {
            Alert.alert(
              'Registration Error',
              signInErr?.message || 'Unable to verify existing account. Please try again.'
            );
          }
        }
      } else if (error?.code === 'auth/weak-password') {
        Alert.alert(
          'Error',
          'Password must be at least 6 characters'
        );
      } else {
        Alert.alert(
          'Error',
          'Something went wrong. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Request Access"
        subtitle="Marth Mariam Forane Church"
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
          {/* Section 1: Personal Details */}
          <SectionHeader title="Personal Details" />
          <GroupedCard style={styles.card}>
            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="Your full name"
              placeholderTextColor={Theme.colors.textMuted}
              value={fullName}
              onChangeText={setFullName}
            />

            <Text style={styles.label}>Email Address *</Text>
            <TextInput
              style={styles.input}
              placeholder="your@email.com"
              placeholderTextColor={Theme.colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.label}>Phone Number *</Text>
            <TextInput
              style={[styles.input, styles.tabularInput]}
              placeholder="Your phone number"
              placeholderTextColor={Theme.colors.textMuted}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />

            <Text style={styles.label}>Password *</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Min 6 characters"
                placeholderTextColor={Theme.colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <Pressable
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeButton}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={Theme.colors.textSecondary}
                />
              </Pressable>
            </View>
          </GroupedCard>

          {/* Section 2: Parish & Family */}
          <SectionHeader title="Parish & Family" style={styles.sectionGap} />
          <GroupedCard style={styles.card}>
            <Text style={styles.label}>Family Name *</Text>
            <TextInput
              style={[
                styles.input,
                (!familyName.trim() ||
                  familySuggestions.length > 0 ||
                  selectedExistingFamily) &&
                  styles.inputTightBottom,
              ]}
              placeholder="e.g. Pulickal Family"
              placeholderTextColor={Theme.colors.textMuted}
              value={familyName}
              onChangeText={handleFamilyNameChange}
              autoCorrect={false}
            />

            {!familyName.trim() && !selectedExistingFamily && (
              <Text style={styles.familyHelperCaption}>
                Start typing to find and join an existing family, or enter a new family name.
              </Text>
            )}

            {familySuggestions.length > 0 && (
              <View style={styles.suggestionBox}>
                <Text style={styles.suggestionHeader}>
                  SUGGESTED PARISH FAMILIES · TAP TO SELECT
                </Text>
                {familySuggestions.map((match, idx) => {
                  const subParts = [
                    match.houseName &&
                    match.houseName.trim().toLowerCase() !==
                      match.familyName.trim().toLowerCase()
                      ? match.houseName.trim()
                      : '',
                    match.wardName,
                    match.unitName,
                  ].filter(Boolean);

                  return (
                    <Pressable
                      key={match.id}
                      onPress={() => handleSelectExistingFamily(match)}
                      style={({ pressed }) => [
                        styles.suggestionRow,
                        idx < familySuggestions.length - 1 && styles.suggestionBorder,
                        pressed && { backgroundColor: Theme.colors.surface },
                      ]}
                    >
                      <View style={styles.suggestionTextCol}>
                        <Text style={styles.suggestionTitle} numberOfLines={1}>
                          {match.familyName}
                        </Text>
                        {subParts.length > 0 ? (
                          <Text style={styles.suggestionSub} numberOfLines={1}>
                            {subParts.join(' · ')}
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.selectPill}>
                        <Text style={styles.selectPillText}>Select</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {selectedExistingFamily && (
              <View style={styles.selectedFamilyBanner}>
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={Theme.colors.accent}
                />
                <Text style={styles.selectedFamilyText} numberOfLines={2}>
                  Joined {selectedExistingFamily.familyName} (
                  {selectedExistingFamily.wardName}
                  {selectedExistingFamily.unitName
                    ? ` · ${selectedExistingFamily.unitName}`
                    : ''}
                  )
                </Text>
                <Pressable
                  onPress={handleClearExistingFamily}
                  style={({ pressed }) => [
                    styles.clearMatchBtn,
                    pressed && styles.pressedOpacity,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Clear selected family"
                >
                  <Text style={styles.clearMatchText}>Clear</Text>
                </Pressable>
              </View>
            )}

            <Text style={styles.label}>Select Ward *</Text>
            {loadingWards ? (
              <View style={styles.inlineLoader}>
                <ActivityIndicator color={Theme.colors.accent} />
              </View>
            ) : wards.length === 0 ? (
              <Text style={styles.emptyHint}>No wards available</Text>
            ) : (
              <View style={styles.chipGrid}>
                {wards.map((ward) => {
                  const selected = selectedWardId === ward.id;
                  return (
                    <Pressable
                      key={ward.id}
                      onPress={() => {
                        pendingUnitRef.current = null;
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
            )}

            {selectedWardId ? (
              <View style={styles.unitGroup}>
                <Text style={styles.label}>Select Unit *</Text>
                {loadingUnits ? (
                  <View style={styles.inlineLoader}>
                    <ActivityIndicator color={Theme.colors.accent} />
                  </View>
                ) : units.length === 0 ? (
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
          </GroupedCard>

          {/* Section 3: Submit */}
          <View style={styles.submitSection}>
            <AppButton
              label="Submit Request"
              icon="checkmark-outline"
              onPress={handleRegister}
              loading={loading}
              disabled={loading}
              fullWidth
            />

            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [
                styles.signInLink,
                pressed && styles.pressedOpacity,
              ]}
            >
              <Text style={styles.signInText}>
                Already have access?{' '}
                <Text style={styles.signInAccent}>Sign In</Text>
              </Text>
            </Pressable>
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
    marginBottom: 6,
  },
  input: {
    minHeight: 50,
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: Theme.spacing.md,
    color: Theme.colors.textPrimary,
    fontSize: 15,
    marginBottom: Theme.spacing.md,
  },
  inputTightBottom: {
    marginBottom: Theme.spacing.sm,
  },
  familyHelperCaption: {
    color: Theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: Theme.spacing.md,
  },
  tabularInput: {
    fontVariant: ['tabular-nums'],
  },
  suggestionBox: {
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
    marginBottom: Theme.spacing.md,
    overflow: 'hidden',
  },
  suggestionHeader: {
    color: Theme.colors.accent,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    paddingHorizontal: Theme.spacing.md,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.colors.border,
    backgroundColor: Theme.colors.surfaceSubtle,
  },
  suggestionRow: {
    minHeight: 50,
    paddingHorizontal: Theme.spacing.md,
    paddingVertical: Theme.spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Theme.spacing.sm,
  },
  suggestionBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.colors.border,
  },
  suggestionTextCol: {
    flex: 1,
  },
  suggestionTitle: {
    color: Theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  suggestionSub: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  selectPill: {
    backgroundColor: Theme.colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Theme.radius.full,
  },
  selectPillText: {
    color: Theme.colors.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  selectedFamilyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.sm,
    backgroundColor: Theme.colors.accentSoft,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: 'rgba(201, 167, 92, 0.28)',
    paddingLeft: Theme.spacing.md,
    paddingRight: Theme.spacing.xs,
    paddingVertical: Theme.spacing.xs,
    marginBottom: Theme.spacing.md,
  },
  selectedFamilyText: {
    flex: 1,
    color: Theme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  clearMatchBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Theme.spacing.sm,
  },
  clearMatchText: {
    color: Theme.colors.accent,
    fontSize: 13,
    fontWeight: '600',
  },
  passwordWrap: {
    minHeight: 50,
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: Theme.spacing.md,
    paddingRight: Theme.spacing.xs,
  },
  passwordInput: {
    flex: 1,
    minHeight: 50,
    color: Theme.colors.textPrimary,
    fontSize: 15,
  },
  eyeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineLoader: {
    paddingVertical: Theme.spacing.md,
    alignItems: 'center',
  },
  emptyHint: {
    color: Theme.colors.textMuted,
    fontSize: 14,
    paddingVertical: Theme.spacing.sm,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.spacing.sm,
    marginTop: 2,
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
  submitSection: {
    marginTop: Theme.spacing.xl,
  },
  signInLink: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Theme.spacing.md,
  },
  signInText: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
  },
  signInAccent: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
  pressedOpacity: {
    opacity: 0.72,
  },
});
