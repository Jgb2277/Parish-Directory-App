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

const EVENT_BLUE = '#6B9BD2';
const EVENT_BLUE_SOFT = 'rgba(107, 155, 210, 0.14)';

export default function EventsScreen() {
  const { isAdmin } = useIsAdmin();
  const insets = useSafeAreaInsets();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    fetchEvents();
  }, []);

  async function fetchEvents() {
    if (!auth.currentUser) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    setLoading(true);
    try {
      const q = query(
        collection(db, 'events'),
        where('churchId', '==', DEFAULT_CHURCH_ID),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      setEvents(sortNewestFirst(snapshot.docs.map(d => ({ id: d.id, ...d.data() }))));
    } catch (error: any) {
      if (!auth.currentUser || error?.code === 'permission-denied') return;
      console.warn('Error fetching events:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd() {
    if (!title || !date || !time || !location) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, 'events'), {
        title,
        date,
        time,
        location,
        description,
        churchId: DEFAULT_CHURCH_ID,
        createdAt: new Date().toISOString(),
      });
      setTitle('');
      setDate('');
      setTime('');
      setLocation('');
      setDescription('');
      fetchEvents();
      Alert.alert('Success', 'Event added');
    } catch (error: any) {
      console.error('Error adding event:', error?.code, error?.message, error);
      Alert.alert('Error', error?.message || 'Failed to add event');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    Alert.alert('Delete', 'Delete this event?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'events', id));
            fetchEvents();
          } catch (error: any) {
            console.error('Error deleting event:', error?.code, error?.message, error);
            Alert.alert('Error', error?.message || 'Failed to delete event');
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Parish Events"
        subtitle="Feasts, retreats & gatherings"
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
                {editMode ? 'Close' : 'Add'}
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
                    <Ionicons name="calendar-outline" size={18} color={EVENT_BLUE} />
                  </View>
                  <Text style={styles.formTitle}>Add New Event</Text>
                </View>

                <Text style={styles.inputLabel}>Event Title *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Parish Feast Celebration"
                  placeholderTextColor={Theme.colors.textMuted}
                  value={title}
                  onChangeText={setTitle}
                />

                <View style={styles.twoColRow}>
                  <View style={styles.twoColItem}>
                    <Text style={styles.inputLabel}>Date *</Text>
                    <TextInput
                      style={[styles.input, styles.tabularInput]}
                      placeholder="15 Aug 2026"
                      placeholderTextColor={Theme.colors.textMuted}
                      value={date}
                      onChangeText={setDate}
                    />
                  </View>
                  <View style={styles.twoColItem}>
                    <Text style={styles.inputLabel}>Time *</Text>
                    <TextInput
                      style={[styles.input, styles.tabularInput]}
                      placeholder="10:00 AM"
                      placeholderTextColor={Theme.colors.textMuted}
                      value={time}
                      onChangeText={setTime}
                    />
                  </View>
                </View>

                <Text style={styles.inputLabel}>Location *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Main Church Hall"
                  placeholderTextColor={Theme.colors.textMuted}
                  value={location}
                  onChangeText={setLocation}
                />

                <Text style={styles.inputLabel}>Description</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Optional event details..."
                  placeholderTextColor={Theme.colors.textMuted}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                />

                <AppButton
                  label="Add Event"
                  icon="checkmark-outline"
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
                title="Couldn't load events"
                message={loadError}
                actionLabel="Retry"
                onAction={fetchEvents}
              />
            ) : events.length === 0 ? (
              <StateMessage
                icon="calendar-outline"
                tone="neutral"
                title="No upcoming events"
                message="Upcoming feasts, retreats, and parish gatherings will appear here."
              />
            ) : (
              <>
                <SectionHeader title="Upcoming Events" count={events.length} />
                {events.map(item => (
                  <GroupedCard key={item.id} style={styles.eventCard}>
                    <View style={styles.eventTopRow}>
                      <View style={styles.datePill}>
                        <Ionicons name="calendar-outline" size={14} color={EVENT_BLUE} />
                        <Text style={styles.datePillText}>
                          {item.date} · {item.time}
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

                    <Text style={styles.eventTitle}>{item.title}</Text>

                    <View style={styles.locationRow}>
                      <Ionicons name="location-outline" size={15} color={Theme.colors.textSecondary} />
                      <Text style={styles.locationText}>{item.location}</Text>
                    </View>

                    {!!item.description && (
                      <Text style={styles.descriptionText}>{item.description}</Text>
                    )}
                  </GroupedCard>
                ))}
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
    backgroundColor: EVENT_BLUE_SOFT,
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
  twoColRow: {
    flexDirection: 'row',
    gap: Theme.spacing.md,
  },
  twoColItem: {
    flex: 1,
  },
  textArea: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  eventCard: {
    padding: Theme.spacing.lg,
    marginBottom: Theme.spacing.md,
  },
  eventTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Theme.spacing.sm,
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: EVENT_BLUE_SOFT,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Theme.radius.full,
  },
  datePillText: {
    color: EVENT_BLUE,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  deleteIconBtn: {
    width: 44,
    height: 44,
    borderRadius: Theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  eventTitle: {
    color: Theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 24,
    marginBottom: Theme.spacing.xs,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: Theme.spacing.sm,
  },
  locationText: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
    flex: 1,
  },
  descriptionText: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    paddingTop: Theme.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.colors.border,
  },
});
