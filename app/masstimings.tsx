import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Stack } from 'expo-router';
import { addDoc, collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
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
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../components/ui/AppButton';
import { GroupedCard, ListRow } from '../components/ui/GroupedCard';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { SectionHeader } from '../components/ui/SectionHeader';
import { StateMessage } from '../components/ui/StateMessage';
import { DEFAULT_CHURCH_ID } from '../constants/church';
import { Theme } from '../constants/theme';
import { auth, db } from '../firebaseConfig';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { sortMassTimings } from '../utils/sort';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LANGUAGES = ['Malayalam', 'English', 'Latin'];

export default function MassTimingsScreen() {
  const { isAdmin } = useIsAdmin();
  const insets = useSafeAreaInsets();
  const [timings, setTimings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);

  const [selectedDay, setSelectedDay] = useState('');
  const [showDayPicker, setShowDayPicker] = useState(false);
  const [massTimings, setMassTimings] = useState([
    { time: new Date(), timeString: '6:00 AM', language: 'Malayalam', showPicker: false },
  ]);

  const todayName = DAYS[new Date().getDay()];

  useEffect(() => {
    fetchTimings();
  }, []);

  async function fetchTimings() {
    if (!auth.currentUser) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    setLoading(true);
    try {
      const q = query(
        collection(db, 'masstimings'),
        where('churchId', '==', DEFAULT_CHURCH_ID)
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setTimings(sortMassTimings(data));
    } catch (error: any) {
      if (!auth.currentUser || error?.code === 'permission-denied') return;
      console.warn('Error fetching mass timings:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load mass timings.');
    } finally {
      setLoading(false);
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

    const existingDays = timings.map(t => t.day);
    if (existingDays.includes(selectedDay)) {
      Alert.alert('Already Exists', 'Mass timings for this day already exist. Delete it first.');
      return;
    }

    setSaving(true);
    try {
      const order = DAYS.indexOf(selectedDay);
      await addDoc(collection(db, 'masstimings'), {
        day: selectedDay,
        timings: massTimings.map(t => ({ time: t.timeString, language: t.language })),
        order,
        churchId: DEFAULT_CHURCH_ID,
        createdAt: new Date().toISOString(),
      });
      setSelectedDay('');
      setMassTimings([{ time: new Date(), timeString: '6:00 AM', language: 'Malayalam', showPicker: false }]);
      fetchTimings();
      Alert.alert('Success', 'Mass timings added');
    } catch (error: any) {
      console.error('Error saving mass timings:', error?.code, error?.message, error);
      Alert.alert('Error', error?.message || 'Failed to save mass timings');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, day: string) {
    Alert.alert('Delete', `Delete mass timings for ${day}?`, [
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
            Alert.alert('Error', error?.message || 'Failed to delete mass timings');
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Mass Timings"
        subtitle="Weekly liturgy schedule"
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
                name={editMode ? 'checkmark-outline' : 'create-outline'}
                size={16}
                color={editMode ? Theme.colors.primaryText : Theme.colors.accent}
              />
              <Text style={[styles.headerPillText, editMode && styles.headerPillTextActive]}>
                {editMode ? 'Done' : 'Edit'}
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
                    <Ionicons name="time-outline" size={18} color={Theme.colors.accent} />
                  </View>
                  <Text style={styles.formTitle}>Add Day Schedule</Text>
                </View>

                <Text style={styles.inputLabel}>Day of Week</Text>
                <Pressable
                  style={({ pressed }) => [
                    styles.selectBox,
                    pressed && { backgroundColor: Theme.colors.surface },
                  ]}
                  onPress={() => setShowDayPicker(!showDayPicker)}
                >
                  <Text style={[styles.selectText, !selectedDay && styles.placeholderText]}>
                    {selectedDay || 'Choose a day...'}
                  </Text>
                  <Ionicons
                    name={showDayPicker ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={Theme.colors.textSecondary}
                  />
                </Pressable>

                {showDayPicker && (
                  <View style={styles.dayList}>
                    {DAYS.map((day, idx) => {
                      const exists = timings.some(t => t.day === day);
                      const isSelected = selectedDay === day;
                      return (
                        <Pressable
                          key={day}
                          disabled={exists}
                          onPress={() => {
                            setSelectedDay(day);
                            setShowDayPicker(false);
                          }}
                          style={({ pressed }) => [
                            styles.dayOption,
                            idx < DAYS.length - 1 && styles.dayOptionBorder,
                            isSelected && styles.dayOptionSelected,
                            pressed && !exists && { backgroundColor: Theme.colors.surfaceElevated },
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayOptionText,
                              exists && styles.dayOptionDisabled,
                              isSelected && styles.dayOptionTextSelected,
                            ]}
                          >
                            {day}
                          </Text>
                          {exists && <Text style={styles.addedBadge}>Added</Text>}
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                <View style={styles.subHeaderRow}>
                  <Text style={styles.inputLabel}>Mass Times</Text>
                  <Pressable
                    onPress={addTimingRow}
                    style={({ pressed }) => [styles.addSlotBtn, pressed && styles.pressedOpacity]}
                    hitSlop={8}
                  >
                    <Ionicons name="add-circle-outline" size={16} color={Theme.colors.accent} />
                    <Text style={styles.addSlotText}>Add Time</Text>
                  </Pressable>
                </View>

                {massTimings.map((item, index) => (
                  <View key={index} style={styles.slotBox}>
                    <View style={styles.slotTopRow}>
                      <Pressable
                        onPress={() => showTimePicker(index)}
                        style={({ pressed }) => [styles.timeBtn, pressed && styles.pressedOpacity]}
                      >
                        <Ionicons name="time-outline" size={16} color={Theme.colors.accent} />
                        <Text style={styles.timeBtnText}>{item.timeString}</Text>
                      </Pressable>

                      {massTimings.length > 1 && (
                        <Pressable
                          onPress={() => removeTimingRow(index)}
                          style={({ pressed }) => [
                            styles.removeSlotBtn,
                            pressed && styles.pressedOpacity,
                          ]}
                          accessibilityLabel="Remove timing"
                        >
                          <Ionicons name="close-outline" size={18} color={Theme.colors.danger} />
                        </Pressable>
                      )}
                    </View>

                    {item.showPicker && (
                      <View style={styles.pickerWrap}>
                        <DateTimePicker
                          value={item.time}
                          mode="time"
                          is24Hour={false}
                          themeVariant="dark"
                          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                          onChange={(e, d) => onTimeChange(index, e, d)}
                        />
                        {Platform.OS === 'ios' && (
                          <AppButton
                            label="Done"
                            size="sm"
                            variant="secondary"
                            onPress={() => showTimePicker(index)}
                          />
                        )}
                      </View>
                    )}

                    <View style={styles.langRow}>
                      {LANGUAGES.map(lang => {
                        const active = item.language === lang;
                        return (
                          <Pressable
                            key={lang}
                            onPress={() => updateLanguage(index, lang)}
                            style={({ pressed }) => [
                              styles.langChip,
                              active && styles.langChipActive,
                              pressed && styles.pressedOpacity,
                            ]}
                          >
                            <Text style={[styles.langText, active && styles.langTextActive]}>
                              {lang}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))}

                <AppButton
                  label="Save Mass Timings"
                  icon="checkmark-outline"
                  onPress={handleSave}
                  loading={saving}
                  disabled={saving}
                  fullWidth
                  style={styles.saveBtn}
                />
              </GroupedCard>
            )}

            {loadError ? (
              <StateMessage
                icon="alert-circle-outline"
                tone="error"
                title="Couldn't load mass timings"
                message={loadError}
                actionLabel="Retry"
                onAction={fetchTimings}
              />
            ) : timings.length === 0 ? (
              <StateMessage
                icon="time-outline"
                tone="neutral"
                title="No mass timings listed"
                message="Weekly mass schedules will appear here once added by the parish office."
              />
            ) : (
              timings.map(item => {
                const isToday = item.day === todayName;
                const dayRows = Array.isArray(item.timings) ? item.timings : [];
                return (
                  <View key={item.id} style={styles.daySection}>
                    <View style={styles.dayHeaderRow}>
                      <View style={styles.dayTitleGroup}>
                        <SectionHeader
                          title={item.day}
                          count={dayRows.length}
                          style={styles.sectionHeaderNoMargin}
                        />
                        {isToday && (
                          <View style={styles.todayBadge}>
                            <Text style={styles.todayBadgeText}>Today</Text>
                          </View>
                        )}
                      </View>

                      {isAdmin && editMode && (
                        <Pressable
                          onPress={() => handleDelete(item.id, item.day)}
                          style={({ pressed }) => [
                            styles.deleteIconBtn,
                            pressed && styles.pressedOpacity,
                          ]}
                          accessibilityLabel={`Delete ${item.day} timings`}
                        >
                          <Ionicons name="trash-outline" size={18} color={Theme.colors.danger} />
                        </Pressable>
                      )}
                    </View>

                    <GroupedCard>
                      {dayRows.map((t: any, idx: number) => (
                        <ListRow
                          key={`${item.id}-${idx}`}
                          title={t.time || '—'}
                          subtitle={t.language ? `${t.language} Holy Qurbana` : 'Holy Qurbana'}
                          icon="time-outline"
                          iconColor={Theme.colors.success}
                          badgeText={t.language || undefined}
                          badgeTone={isToday ? 'accent' : 'success'}
                          isLast={idx === dayRows.length - 1}
                        />
                      ))}
                    </GroupedCard>
                  </View>
                );
              })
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
    backgroundColor: Theme.colors.accentSoft,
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
  selectBox: {
    minHeight: 48,
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: Theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Theme.spacing.md,
  },
  selectText: {
    color: Theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  placeholderText: {
    color: Theme.colors.textMuted,
    fontWeight: '400',
  },
  dayList: {
    backgroundColor: Theme.colors.surfaceSubtle,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    marginBottom: Theme.spacing.md,
    overflow: 'hidden',
  },
  dayOption: {
    minHeight: 44,
    paddingHorizontal: Theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayOptionBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.colors.border,
  },
  dayOptionSelected: {
    backgroundColor: Theme.colors.accentSoft,
  },
  dayOptionText: {
    color: Theme.colors.textPrimary,
    fontSize: 15,
  },
  dayOptionDisabled: {
    color: Theme.colors.textMuted,
  },
  dayOptionTextSelected: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
  addedBadge: {
    color: Theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  subHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Theme.spacing.sm,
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
  slotBox: {
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    padding: Theme.spacing.md,
    marginBottom: Theme.spacing.sm,
  },
  slotTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Theme.spacing.sm,
  },
  timeBtn: {
    flex: 1,
    minHeight: 44,
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.sm,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: Theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.sm,
  },
  timeBtnText: {
    color: Theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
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
    minHeight: 38,
    borderRadius: Theme.radius.sm,
    backgroundColor: Theme.colors.surface,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langChipActive: {
    backgroundColor: Theme.colors.accentSoft,
    borderColor: Theme.colors.accent,
  },
  langText: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  langTextActive: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
  saveBtn: {
    marginTop: Theme.spacing.sm,
  },
  daySection: {
    marginBottom: Theme.spacing.lg,
  },
  dayHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Theme.spacing.sm,
  },
  dayTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.sm,
  },
  sectionHeaderNoMargin: {
    marginBottom: 0,
  },
  todayBadge: {
    backgroundColor: Theme.colors.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Theme.radius.full,
  },
  todayBadgeText: {
    color: Theme.colors.accent,
    fontSize: 11,
    fontWeight: '600',
  },
  deleteIconBtn: {
    width: 44,
    height: 44,
    borderRadius: Theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
