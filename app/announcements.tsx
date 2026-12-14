import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query, where } from 'firebase/firestore';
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
import { AppButton } from '../components/ui/AppButton';
import { GroupedCard } from '../components/ui/GroupedCard';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { SectionHeader } from '../components/ui/SectionHeader';
import { StateMessage } from '../components/ui/StateMessage';
import { DEFAULT_CHURCH_ID } from '../constants/church';
import { Theme } from '../constants/theme';
import { auth, db } from '../firebaseConfig';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { sortNewestFirst } from '../utils/sort';

export default function AnnouncementsScreen() {
  const { isAdmin } = useIsAdmin();
  const insets = useSafeAreaInsets();
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);

  const [type, setType] = useState('general');
  const [title, setTitle] = useState('');
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [details, setDetails] = useState('');

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  async function fetchAnnouncements() {
    if (!auth.currentUser) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    setLoading(true);
    try {
      const q = query(
        collection(db, 'announcements'),
        where('churchId', '==', DEFAULT_CHURCH_ID),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      setAnnouncements(sortNewestFirst(snapshot.docs.map(d => ({ id: d.id, ...d.data() }))));
    } catch (error: any) {
      if (!auth.currentUser || error?.code === 'permission-denied') return;
      console.warn('Error fetching announcements:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load announcements.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd() {
    if (!title.trim() || !date.trim() || !details.trim()) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }
    if (type === 'death' && !name.trim()) {
      Alert.alert('Error', 'Please enter the deceased person name');
      return;
    }
    setSaving(true);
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
      setTitle('');
      setName('');
      setDate('');
      setDetails('');
      setType('general');
      fetchAnnouncements();
      Alert.alert('Success', 'Announcement posted');
    } catch (error: any) {
      console.error('Error posting announcement:', error?.code, error?.message, error);
      Alert.alert('Error', error?.message || 'Failed to post');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    Alert.alert('Delete', 'Delete this announcement?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'announcements', id));
            fetchAnnouncements();
          } catch (error: any) {
            console.error('Error deleting announcement:', error?.code, error?.message, error);
            Alert.alert('Error', error?.message || 'Failed to delete announcement');
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Announcements"
        subtitle="Parish notices & death notices"
        showBack
        rightAction={
          isAdmin ? (
            <Pressable
              onPress={() => setEditMode(!editMode)}
              style={({ pressed }) => [
                styles.headerPill,
                editMode && styles.headerPillActive,
                pressed && styles.pressedOpacity,
              ]}
              hitSlop={6}
            >
              <Ionicons
                name={editMode ? 'close-outline' : 'add-outline'}
                size={16}
                color={editMode ? Theme.colors.primaryText : Theme.colors.accent}
              />
              <Text style={[styles.headerPillText, editMode && styles.headerPillTextActive]}>
                {editMode ? 'Close' : 'Post'}
              </Text>
            </Pressable>
          ) : undefined
        }
      />

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Theme.colors.accent} />
        </View>
      ) : (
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
            {isAdmin && editMode && (
              <GroupedCard style={styles.formCard}>
                <View style={styles.formHeaderRow}>
                  <View style={styles.formHeaderIcon}>
                    <Ionicons name="notifications-outline" size={18} color={Theme.colors.warning} />
                  </View>
                  <Text style={styles.formTitle}>Post Announcement</Text>
                </View>

                <Text style={styles.inputLabel}>Notice Type</Text>
                <View style={styles.typeRow}>
                  <Pressable
                    onPress={() => setType('general')}
                    style={({ pressed }) => [
                      styles.typeBtn,
                      type === 'general' && styles.typeBtnGeneralActive,
                      pressed && styles.pressedOpacity,
                    ]}
                  >
                    <Ionicons
                      name="notifications-outline"
                      size={16}
                      color={type === 'general' ? Theme.colors.warning : Theme.colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.typeText,
                        type === 'general' && styles.typeTextGeneralActive,
                      ]}
                    >
                      General
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setType('death')}
                    style={({ pressed }) => [
                      styles.typeBtn,
                      type === 'death' && styles.typeBtnMemorialActive,
                      pressed && styles.pressedOpacity,
                    ]}
                  >
                    <Ionicons
                      name="flower-outline"
                      size={16}
                      color={type === 'death' ? Theme.colors.accent : Theme.colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.typeText,
                        type === 'death' && styles.typeTextMemorialActive,
                      ]}
                    >
                      Death Notice
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.inputLabel}>Title *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter announcement title"
                  placeholderTextColor={Theme.colors.textMuted}
                  value={title}
                  onChangeText={setTitle}
                />

                {type === 'death' && (
                  <>
                    <Text style={styles.inputLabel}>Deceased Person Name *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Full name"
                      placeholderTextColor={Theme.colors.textMuted}
                      value={name}
                      onChangeText={setName}
                    />
                  </>
                )}

                <Text style={styles.inputLabel}>Date *</Text>
                <TextInput
                  style={[styles.input, styles.tabularInput]}
                  placeholder="e.g. 14 Aug 2026"
                  placeholderTextColor={Theme.colors.textMuted}
                  value={date}
                  onChangeText={setDate}
                />

                <Text style={styles.inputLabel}>Details *</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Announcement details..."
                  placeholderTextColor={Theme.colors.textMuted}
                  value={details}
                  onChangeText={setDetails}
                  multiline
                />

                <AppButton
                  label="Post Announcement"
                  icon="send-outline"
                  onPress={handleAdd}
                  loading={saving}
                  disabled={saving}
                  fullWidth
                />
              </GroupedCard>
            )}

            {loadError ? (
              <StateMessage
                icon="alert-circle-outline"
                tone="error"
                title="Couldn't load announcements"
                message={loadError}
                actionLabel="Retry"
                onAction={fetchAnnouncements}
              />
            ) : announcements.length === 0 ? (
              <StateMessage
                icon="notifications-outline"
                tone="neutral"
                title="No announcements yet"
                message="Parish notices and memorial announcements will appear here."
              />
            ) : (
              <>
                <SectionHeader title="Recent Notices" count={announcements.length} />
                {announcements.map(item => {
                  const isDeath = item.type === 'death';
                  return (
                    <GroupedCard
                      key={item.id}
                      style={[
                        styles.noticeCard,
                        isDeath && styles.memorialCard,
                      ]}
                    >
                      <View style={styles.noticeTopRow}>
                        <View
                          style={[
                            styles.badgePill,
                            isDeath ? styles.memorialBadge : styles.generalBadge,
                          ]}
                        >
                          <Ionicons
                            name={isDeath ? 'flower-outline' : 'notifications-outline'}
                            size={14}
                            color={isDeath ? Theme.colors.accent : Theme.colors.warning}
                          />
                          <Text
                            style={[
                              styles.badgeText,
                              isDeath ? styles.memorialBadgeText : styles.generalBadgeText,
                            ]}
                          >
                            {isDeath ? 'Death Notice' : 'Parish Notice'}
                          </Text>
                        </View>

                        {isAdmin && editMode && (
                          <Pressable
                            onPress={() => handleDelete(item.id)}
                            style={({ pressed }) => [
                              styles.deleteIconBtn,
                              pressed && styles.pressedOpacity,
                            ]}
                            accessibilityLabel={`Delete ${item.title}`}
                          >
                            <Ionicons name="trash-outline" size={18} color={Theme.colors.danger} />
                          </Pressable>
                        )}
                      </View>

                      <Text style={styles.noticeTitle}>{item.title}</Text>

                      {isDeath && !!item.name && (
                        <Text style={styles.deceasedName}>{item.name}</Text>
                      )}

                      <View style={styles.dateRow}>
                        <Ionicons
                          name="calendar-outline"
                          size={14}
                          color={Theme.colors.textSecondary}
                        />
                        <Text style={styles.dateText}>{item.date}</Text>
                      </View>

                      <Text style={styles.detailsText}>{item.details}</Text>
                    </GroupedCard>
                  );
                })}
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    paddingHorizontal: Theme.spacing.lg,
    paddingTop: Theme.spacing.md,
  },
  headerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: Theme.radius.full,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
  },
  headerPillActive: {
    backgroundColor: Theme.colors.primaryBg,
    borderColor: Theme.colors.primaryBg,
  },
  headerPillText: {
    color: Theme.colors.accent,
    fontSize: 13,
    fontWeight: '600',
  },
  headerPillTextActive: {
    color: Theme.colors.primaryText,
  },
  pressedOpacity: {
    opacity: 0.72,
  },
  formCard: {
    padding: Theme.spacing.lg,
    marginBottom: Theme.spacing.xl,
  },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.sm,
    marginBottom: Theme.spacing.md,
  },
  formHeaderIcon: {
    width: 32,
    height: 32,
    borderRadius: Theme.radius.sm,
    backgroundColor: Theme.colors.warningSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formTitle: {
    color: Theme.colors.textPrimary,
    fontSize: 17,
    fontWeight: '600',
  },
  inputLabel: {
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
    minHeight: 44,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  typeBtnGeneralActive: {
    backgroundColor: Theme.colors.warningSoft,
    borderColor: Theme.colors.warning,
  },
  typeBtnMemorialActive: {
    backgroundColor: Theme.colors.accentSoft,
    borderColor: Theme.colors.accent,
  },
  typeText: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  typeTextGeneralActive: {
    color: Theme.colors.warning,
    fontWeight: '600',
  },
  typeTextMemorialActive: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
  input: {
    minHeight: 46,
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: Theme.spacing.md,
    paddingVertical: Theme.spacing.sm,
    color: Theme.colors.textPrimary,
    fontSize: 15,
    marginBottom: Theme.spacing.md,
  },
  tabularInput: {
    fontVariant: ['tabular-nums'],
  },
  textArea: {
    minHeight: 92,
    textAlignVertical: 'top',
  },
  noticeCard: {
    padding: Theme.spacing.lg,
    marginBottom: Theme.spacing.md,
  },
  memorialCard: {
    borderColor: 'rgba(201, 167, 92, 0.28)',
  },
  noticeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Theme.spacing.sm,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Theme.radius.full,
  },
  generalBadge: {
    backgroundColor: Theme.colors.warningSoft,
  },
  memorialBadge: {
    backgroundColor: Theme.colors.accentSoft,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  generalBadgeText: {
    color: Theme.colors.warning,
  },
  memorialBadgeText: {
    color: Theme.colors.accent,
  },
  deleteIconBtn: {
    width: 44,
    height: 44,
    borderRadius: Theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  noticeTitle: {
    color: Theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 24,
    marginBottom: Theme.spacing.xs,
  },
  deceasedName: {
    color: Theme.colors.accent,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: Theme.spacing.xs,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: Theme.spacing.sm,
  },
  dateText: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  detailsText: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    paddingTop: Theme.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.colors.border,
  },
});
