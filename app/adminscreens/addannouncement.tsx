import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { addDoc, collection } from 'firebase/firestore';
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

export default function AddAnnouncementScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState<'general' | 'death'>('general');
  const [title, setTitle] = useState('');
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [details, setDetails] = useState('');

  async function handleAdd() {
    if (!title.trim() || !date.trim() || !details.trim()) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    if (type === 'death' && !name.trim()) {
      Alert.alert('Error', 'Please enter the deceased person name');
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, 'announcements'), {
        type,
        title: title.trim(),
        name: type === 'death' ? name.trim() : '',
        date: date.trim(),
        details: details.trim(),
        churchId: DEFAULT_CHURCH_ID,
        createdAt: new Date().toISOString(),
      });

      Alert.alert('Success', 'Announcement posted successfully', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch {
      Alert.alert('Error', 'Failed to post announcement');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Post Announcement"
        subtitle="Parish notices & death notices"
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
          <SectionHeader title="Notice Details" />
          <GroupedCard style={styles.card}>
            <Text style={styles.label}>Type *</Text>
            <View style={styles.typeRow}>
              <Pressable
                onPress={() => setType('general')}
                style={({ pressed }) => [
                  styles.typeBtn,
                  type === 'general' && styles.typeBtnGeneralSelected,
                  pressed && styles.pressedOpacity,
                ]}
              >
                <Ionicons
                  name="notifications-outline"
                  size={17}
                  color={
                    type === 'general'
                      ? Theme.colors.warning
                      : Theme.colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.typeBtnText,
                    type === 'general' && styles.typeBtnTextGeneralSelected,
                  ]}
                >
                  General
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setType('death')}
                style={({ pressed }) => [
                  styles.typeBtn,
                  type === 'death' && styles.typeBtnDeathSelected,
                  pressed && styles.pressedOpacity,
                ]}
              >
                <Ionicons
                  name="flower-outline"
                  size={17}
                  color={
                    type === 'death'
                      ? Theme.colors.accent
                      : Theme.colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.typeBtnText,
                    type === 'death' && styles.typeBtnTextDeathSelected,
                  ]}
                >
                  Death Notice
                </Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Title *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Death Announcement"
              placeholderTextColor={Theme.colors.textMuted}
              value={title}
              onChangeText={setTitle}
            />

            {type === 'death' && (
              <>
                <Text style={styles.label}>Deceased Name *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Full name of deceased"
                  placeholderTextColor={Theme.colors.textMuted}
                  value={name}
                  onChangeText={setName}
                />
              </>
            )}

            <Text style={styles.label}>Date *</Text>
            <TextInput
              style={[styles.input, styles.tabularInput]}
              placeholder="e.g. 07 July 2026"
              placeholderTextColor={Theme.colors.textMuted}
              value={date}
              onChangeText={setDate}
            />

            <Text style={styles.label}>Details *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Full announcement details..."
              placeholderTextColor={Theme.colors.textMuted}
              value={details}
              onChangeText={setDetails}
              multiline
              numberOfLines={5}
            />
          </GroupedCard>

          <View style={styles.submitWrap}>
            <AppButton
              label="Post Announcement"
              icon="send-outline"
              onPress={handleAdd}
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
  typeRow: {
    flexDirection: 'row',
    gap: Theme.spacing.sm,
    marginBottom: Theme.spacing.md,
  },
  typeBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  typeBtnGeneralSelected: {
    backgroundColor: Theme.colors.warningSoft,
    borderColor: Theme.colors.warning,
  },
  typeBtnDeathSelected: {
    backgroundColor: Theme.colors.accentSoft,
    borderColor: Theme.colors.accent,
  },
  typeBtnText: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  typeBtnTextGeneralSelected: {
    color: Theme.colors.warning,
    fontWeight: '600',
  },
  typeBtnTextDeathSelected: {
    color: Theme.colors.accent,
    fontWeight: '600',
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
  tabularInput: {
    fontVariant: ['tabular-nums'],
  },
  textArea: {
    minHeight: 112,
    paddingTop: Theme.spacing.md,
    textAlignVertical: 'top',
    marginBottom: 0,
  },
  submitWrap: {
    marginTop: Theme.spacing.xl,
  },
  pressedOpacity: {
    opacity: 0.72,
  },
});
