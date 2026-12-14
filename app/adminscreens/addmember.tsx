import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  updateDoc,
} from 'firebase/firestore';
import { useState } from 'react';
import {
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
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { Theme } from '../../constants/theme';
import { db } from '../../firebaseConfig';

const ROLES = ['Father', 'Mother', 'Son', 'Daughter', 'Grandfather', 'Grandmother', 'Other'];

export default function AddMemberScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { familyId, familyName } = useLocalSearchParams();
  const [loading, setLoading] = useState(false);

  const [fullName, setFullName] = useState('');
  const [baptismName, setBaptismName] = useState('');
  const [role, setRole] = useState('');
  const [occupation, setOccupation] = useState('');
  const [dob, setDob] = useState('');
  const [marriageDate, setMarriageDate] = useState('');

  async function handleAddMember() {
    if (!familyId) {
      Alert.alert(
        'Missing Family',
        'Family information is missing. Please go back and select a family.'
      );
      return;
    }

    if (!fullName.trim() || !role) {
      Alert.alert(
        'Required Fields',
        "Please enter the member's full name and select their role in the family."
      );
      return;
    }

    setLoading(true);

    try {
      await addDoc(collection(db, 'members'), {
        familyId: familyId as string,
        fullName,
        baptismName,
        role,
        occupation,
        dob,
        marriageDate,
        churchId: DEFAULT_CHURCH_ID,
        createdAt: new Date().toISOString(),
      });

      const familyRef = doc(db, 'families', familyId as string);
      const familySnapshot = await getDoc(familyRef);

      if (familySnapshot.exists()) {
        const familyData = familySnapshot.data();
        const currentCount = familyData.memberCount || 0;

        await updateDoc(familyRef, {
          memberCount: currentCount + 1,
        });
      }

      Alert.alert(
        'Success',
        'Member added successfully',
        [
          {
            text: 'Add Another',
            onPress: () => {
              setFullName('');
              setBaptismName('');
              setRole('');
              setOccupation('');
              setDob('');
              setMarriageDate('');
            },
          },
          {
            text: 'Done',
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error: any) {
      console.log('ADD MEMBER ERROR:', error?.code, error?.message, error);
      Alert.alert('Error', error?.message || 'Failed to add member');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Add Family Member"
        subtitle={familyName ? String(familyName) : 'Register a member'}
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
          <SectionHeader title="Member Information" />
          <GroupedCard style={styles.card}>
            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. John Mathew Pulickal"
              placeholderTextColor={Theme.colors.textMuted}
              value={fullName}
              onChangeText={setFullName}
            />

            <Text style={styles.label}>Baptism Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Johannan"
              placeholderTextColor={Theme.colors.textMuted}
              value={baptismName}
              onChangeText={setBaptismName}
            />

            <Text style={styles.label}>Role in Family *</Text>
            <View style={styles.rolesContainer}>
              {ROLES.map((r) => {
                const selected = role === r;
                return (
                  <Pressable
                    key={r}
                    onPress={() => setRole(r)}
                    style={({ pressed }) => [
                      styles.roleBtn,
                      selected && styles.roleBtnSelected,
                      pressed && styles.pressedOpacity,
                    ]}
                  >
                    <Text
                      style={[
                        styles.roleBtnText,
                        selected && styles.roleBtnTextSelected,
                      ]}
                    >
                      {r}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Occupation</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Engineer / Studying - Class 10"
              placeholderTextColor={Theme.colors.textMuted}
              value={occupation}
              onChangeText={setOccupation}
            />

            <Text style={styles.label}>Date of Birth</Text>
            <TextInput
              style={[styles.input, styles.tabularInput]}
              placeholder="e.g. 15 Jan 1975"
              placeholderTextColor={Theme.colors.textMuted}
              value={dob}
              onChangeText={setDob}
            />

            <Text style={styles.label}>Marriage Date</Text>
            <TextInput
              style={[styles.input, styles.tabularInput, styles.inputLast]}
              placeholder="e.g. 20 May 2000 (optional)"
              placeholderTextColor={Theme.colors.textMuted}
              value={marriageDate}
              onChangeText={setMarriageDate}
            />
          </GroupedCard>

          <View style={styles.submitWrap}>
            <AppButton
              label="Add Member"
              icon="person-add-outline"
              onPress={handleAddMember}
              loading={loading}
              disabled={loading}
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
  rolesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.spacing.sm,
    marginBottom: Theme.spacing.md,
  },
  roleBtn: {
    minHeight: 44,
    paddingHorizontal: Theme.spacing.md,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBtnSelected: {
    backgroundColor: Theme.colors.accentSoft,
    borderColor: Theme.colors.accent,
  },
  roleBtnText: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  roleBtnTextSelected: {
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
