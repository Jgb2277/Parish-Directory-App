import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Stack } from 'expo-router';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../../components/ui/AppButton';
import { GroupedCard, ListRow } from '../../components/ui/GroupedCard';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { StateMessage } from '../../components/ui/StateMessage';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { Theme } from '../../constants/theme';
import { db } from '../../firebaseConfig';
import { sortMassTimings } from '../../utils/sort';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LANGUAGES = ['Malayalam', 'English', 'Latin'];

export default function AddMassTimingScreen() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [timings, setTimings] = useState<any[]>([]);

  const [selectedDay, setSelectedDay] = useState('');
  const [massTimings, setMassTimings] = useState([
    { time: new Date(), timeString: '6:00 AM', language: 'Malayalam', showPicker: false },
  ]);

  useEffect(() => {
    fetchTimings();
  }, []);

  async function fetchTimings() {
    setLoadError(null);
    try {
      const q = query(
        collection(db, 'masstimings'),
        where('churchId', '==', DEFAULT_CHURCH_ID)
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setTimings(sortMassTimings(data));
    } catch (error: any) {
      console.error('Error fetching mass timings:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load existing mass timings.');
    }
  }

  function formatTime(date: Date): string {
    let hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const minutesStr = minutes < 10 ? '0' + minutes : minutes;
    return `${hours}:${minutesStr} ${ampm}`;
  }

  function addTimingRow() {
    setMassTimings([
      ...massTimings,
      { time: new Date(), timeString: '6:00 AM', language: 'Malayalam', showPicker: false },
    ]);
  }

  function removeTimingRow(index: number) {
    setMassTimings(massTimings.filter((_, i) => i !== index));
  }

  function updateLanguage(index: number, language: string) {
    const updated = [...massTimings];
    updated[index] = { ...updated[index], language };
    setMassTimings(updated);
  }

  function showTimePicker(index: number) {
    const updated = [...massTimings];
    updated[index] = { ...updated[index], showPicker: !updated[index].showPicker };
    setMassTimings(updated);
  }

  function onTimeChange(index: number, _event: any, selectedDate?: Date) {
    const updated = [...massTimings];
    updated[index] = {
      ...updated[index],
      showPicker: Platform.OS === 'ios',
      time: selectedDate || updated[index].time,
      timeString: selectedDate ? formatTime(selectedDate) : updated[index].timeString,
    };
    setMassTimings(updated);
  }

  async function handleSave() {
    if (!selectedDay) {
      Alert.alert('Error', 'Please select a day');
      return;
    }

    setLoading(true);
    try {
      const q = query(
        collection(db, 'masstimings'),
        where('churchId', '==', DEFAULT_CHURCH_ID)
      );
      const snapshot = await getDocs(q);
      const existingDays = snapshot.docs.map(d => (d.data() as any).day);

      if (existingDays.includes(selectedDay)) {
        Alert.alert(
          'Day Already Exists',
          'Mass timings for this day already exist. Please delete the existing day first.'
        );
        return;
      }

      const order = DAYS.indexOf(selectedDay);

      await addDoc(collection(db, 'masstimings'), {
        day: selectedDay,
        timings: massTimings.map(t => ({
          time: t.timeString,
          language: t.language,
        })),
        order,
        churchId: DEFAULT_CHURCH_ID,
        createdAt: new Date().toISOString(),
      });

      Alert.alert('Success', 'Mass timing added', [
        {
          text: 'OK',
          onPress: () => {
            setSelectedDay('');
            setMassTimings([
              { time: new Date(), timeString: '6:00 AM', language: 'Malayalam', showPicker: false },
            ]);
            fetchTimings();
          },
        },
      ]);
    } catch (error: any) {
      console.error('Error saving mass timing:', error?.code, error?.message, error);
      Alert.alert('Error', error?.message || 'Failed to save');
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string, dayName: string) {
    Alert.alert('Delete', `Delete ${dayName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'masstimings', id));
            fetchTimings();
          } catch (error: any) {
            console.error('Error deleting mass timing:', error?.code, error?.message, error);
            Alert.alert('Error', error?.message || 'Failed to delete mass timing');
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Manage Mass Timings"
        subtitle="Weekly liturgical schedule"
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
          {loadError && (
            <StateMessage
              icon="alert-circle-outline"
              tone="error"
              title="Couldn't load mass timings"
              message={loadError}
              actionLabel="Retry"
              onAction={fetchTimings}
              style={styles.errorState}
            />
          )}

          {timings.length > 0 && (
            <View style={styles.existingSection}>
              <SectionHeader title="Current Mass Timings" count={timings.length} />
              <GroupedCard>
                {timings.map((item, idx) => {
                  const summary = Array.isArray(item.timings)
                    ? item.timings
                        .map((t: any) => `${t.time} (${t.language})`)
                        .join(' · ')
                    : '';

                  return (
                    <ListRow
                      key={item.id}
                      title={item.day}
                      subtitle={summary}
                      icon="time-outline"
                      iconColor={Theme.colors.success}
                      trailing={
                        <AppButton
                          label="Delete"
                          variant="danger"
                          size="sm"
                          onPress={() => handleDelete(item.id, item.day)}
                        />
                      }
                      isLast={idx === timings.length - 1}
                    />
                  );
                })}
              </GroupedCard>
            </View>
          )}

          <SectionHeader title="Add Day Schedule" />
          <GroupedCard style={styles.card}>
            <Text style={styles.label}>Select Day *</Text>
            <View style={styles.dayChipsWrap}>
              {DAYS.map((day) => {
                const alreadyExists = timings.some(t => t.day === day);
                const selected = selectedDay === day;

                return (
                  <Pressable
                    key={day}
                    onPress={() => {
                      if (!alreadyExists) {
                        setSelectedDay(day);
                      } else {
                        Alert.alert('Already Added', `${day} already has mass timings.`);
                      }
                    }}
                    style={({ pressed }) => [
                      styles.dayChip,
                      selected && styles.dayChipSelected,
                      alreadyExists && styles.dayChipDisabled,
                      pressed && styles.pressedOpacity,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayChipText,
                        selected && styles.dayChipTextSelected,
                        alreadyExists && styles.dayChipTextDisabled,
                      ]}
                    >
                      {day}
                    </Text>
                    {alreadyExists && (
                      <Ionicons
                        name="checkmark-circle"
                        size={14}
                        color={Theme.colors.textMuted}
                      />
                    )}
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.subHeaderRow}>
              <Text style={styles.label}>Mass Timings *</Text>
              <Pressable
                onPress={addTimingRow}
                style={({ pressed }) => [styles.addSlotBtn, pressed && styles.pressedOpacity]}
                hitSlop={6}
              >
                <Ionicons name="add-circle-outline" size={16} color={Theme.colors.accent} />
                <Text style={styles.addSlotText}>Add Time</Text>
              </Pressable>
            </View>

            {massTimings.map((timing, index) => (
              <View key={index} style={styles.timingCard}>
                <View style={styles.slotTopRow}>
                  <Pressable
                    onPress={() => showTimePicker(index)}
                    style={({ pressed }) => [styles.timeBtn, pressed && styles.pressedOpacity]}
                  >
                    <Ionicons name="time-outline" size={18} color={Theme.colors.accent} />
                    <View>
                      <Text style={styles.timeBtnText}>{timing.timeString}</Text>
                      <Text style={styles.timeBtnHint}>Tap to change time</Text>
                    </View>
                  </Pressable>

                  {massTimings.length > 1 && (
                    <Pressable
                      onPress={() => removeTimingRow(index)}
                      style={({ pressed }) => [
                        styles.removeSlotBtn,
                        pressed && styles.pressedOpacity,
                      ]}
                      accessibilityLabel="Remove time slot"
                    >
                      <Ionicons name="trash-outline" size={18} color={Theme.colors.danger} />
                    </Pressable>
                  )}
                </View>

                {timing.showPicker && (
                  <View style={styles.pickerWrap}>
                    <DateTimePicker
                      value={timing.time}
                      mode="time"
                      is24Hour={false}
                      themeVariant="dark"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      onChange={(event, date) => onTimeChange(index, event, date)}
                    />
                    {Platform.OS === 'ios' && (
                      <AppButton
                        label="Done"
                        variant="secondary"
                        size="sm"
                        onPress={() => showTimePicker(index)}
                      />
                    )}
                  </View>
                )}

                <View style={styles.langRow}>
                  {LANGUAGES.map((lang) => {
                    const selected = timing.language === lang;
                    return (
                      <Pressable
                        key={lang}
                        onPress={() => updateLanguage(index, lang)}
                        style={({ pressed }) => [
                          styles.langChip,
                          selected && styles.langChipSelected,
                          pressed && styles.pressedOpacity,
                        ]}
                      >
                        <Text
                          style={[
                            styles.langChipText,
                            selected && styles.langChipTextSelected,
                          ]}
                        >
                          {lang}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}

            <AppButton
              label="Add Mass Timing"
              icon="checkmark-outline"
              onPress={handleSave}
              loading={loading}
              disabled={loading}
              fullWidth
              style={styles.saveBtn}
            />
          </GroupedCard>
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
  errorState: {
    marginBottom: Theme.spacing.lg,
  },
  existingSection: {
    marginBottom: Theme.spacing.xl,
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
  dayChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.spacing.sm,
    marginBottom: Theme.spacing.lg,
  },
  dayChip: {
    minHeight: 44,
    paddingHorizontal: Theme.spacing.md,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dayChipSelected: {
    backgroundColor: Theme.colors.accentSoft,
    borderColor: Theme.colors.accent,
  },
  dayChipDisabled: {
    backgroundColor: Theme.colors.surfaceSubtle,
    opacity: 0.6,
  },
  dayChipText: {
    color: Theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  dayChipTextSelected: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
  dayChipTextDisabled: {
    color: Theme.colors.textMuted,
  },
  subHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Theme.spacing.xs,
  },
  addSlotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 8,
  },
  addSlotText: {
    color: Theme.colors.accent,
    fontSize: 13,
    fontWeight: '600',
  },
  timingCard: {
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    padding: Theme.spacing.md,
    marginBottom: Theme.spacing.md,
  },
  slotTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Theme.spacing.sm,
  },
  timeBtn: {
    flex: 1,
    minHeight: 50,
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.sm,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: Theme.spacing.md,
    paddingVertical: Theme.spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.md,
  },
  timeBtnText: {
    color: Theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  timeBtnHint: {
    color: Theme.colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  removeSlotBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Theme.spacing.xs,
  },
  pickerWrap: {
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.sm,
    padding: Theme.spacing.sm,
    marginBottom: Theme.spacing.sm,
    alignItems: 'center',
  },
  langRow: {
    flexDirection: 'row',
    gap: Theme.spacing.sm,
  },
  langChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: Theme.radius.sm,
    backgroundColor: Theme.colors.surface,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langChipSelected: {
    backgroundColor: Theme.colors.accentSoft,
    borderColor: Theme.colors.accent,
  },
  langChipText: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  langChipTextSelected: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
  saveBtn: {
    marginTop: Theme.spacing.xs,
  },
  pressedOpacity: {
    opacity: 0.72,
  },
});
