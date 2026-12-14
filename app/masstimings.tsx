import DateTimePicker from '@react-native-community/datetimepicker';
import { addDoc, collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ImageBackground, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_CHURCH_ID } from '../constants/church';
import { DarkThemeColors } from '../constants/theme';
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

  // Add new timing states
  const [selectedDay, setSelectedDay] = useState('');
  const [showDayPicker, setShowDayPicker] = useState(false);
  const [massTimings, setMassTimings] = useState([
    { time: new Date(), timeString: '6:00 AM', language: 'Malayalam', showPicker: false }
  ]);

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
    setMassTimings([...massTimings, { time: new Date(), timeString: '6:00 AM', language: 'Malayalam', showPicker: false }]);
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

  function onTimeChange(index: number, event: any, selectedDate?: Date) {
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
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'masstimings', id));
            fetchTimings();
          } catch (error: any) {
            console.error('Error deleting mass timing:', error?.code, error?.message, error);
            Alert.alert('Error', error?.message || 'Failed to delete mass timings');
          }
        }
      }
    ]);
  }

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={DarkThemeColors.primaryLight} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header */}
      <ImageBackground
        source={require('../assets/images/header.png')}
        style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 52 }]}
        imageStyle={styles.headerImage}
      >
        <View style={styles.headerOverlay} pointerEvents="none" />
        <View style={styles.headerRow}>
          <View style={styles.headerTitles}>
            <Text style={styles.title}>⛪ Holy Mass Timings</Text>
            <Text style={styles.subtitle}>Marth Mariam Forane Church</Text>
          </View>
          {isAdmin && (
            <TouchableOpacity
              style={[styles.editBtn, editMode && styles.editBtnActive]}
              onPress={() => setEditMode(!editMode)}
              activeOpacity={0.75}
            >
              <Text style={styles.editBtnText}>{editMode ? '✕ Done' : '✏️ Edit'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </ImageBackground>

      {/* Edit Mode — Add New Timing */}
      {editMode && (
        <View style={styles.editSection}>
          <Text style={styles.editSectionTitle}>Add Mass Timing</Text>

          <Text style={styles.inputLabel}>Select Day *</Text>
          <View style={styles.daySelector}>
            {DAYS.map((day) => (
              <TouchableOpacity
                key={day}
                style={[styles.dayChip, selectedDay === day && styles.dayChipActive]}
                onPress={() => setSelectedDay(day)}
                activeOpacity={0.75}
              >
                <Text style={[styles.dayChipText, selectedDay === day && styles.dayChipTextActive]}>
                  {day.slice(0, 3)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.inputLabel, { marginTop: 12 }]}>Timings & Languages</Text>
          {massTimings.map((item, index) => (
            <View key={index} style={styles.timingCardItem}>
              <View style={styles.timingRow}>
                <TouchableOpacity
                  style={styles.timePickerBtn}
                  onPress={() => showTimePicker(index)}
                >
                  <Text style={styles.timePickerText}>🕐 {item.timeString}</Text>
                </TouchableOpacity>

                <View style={styles.langSelector}>
                  {LANGUAGES.map((lang) => (
                    <TouchableOpacity
                      key={lang}
                      style={[styles.langChip, item.language === lang && styles.langChipActive]}
                      onPress={() => updateLanguage(index, lang)}
                    >
                      <Text style={[styles.langChipText, item.language === lang && styles.langChipTextActive]}>
                        {lang.slice(0, 3)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {massTimings.length > 1 && (
                  <TouchableOpacity
                    style={styles.removeRowBtn}
                    onPress={() => removeTimingRow(index)}
                  >
                    <Text style={styles.removeRowText}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>

              {item.showPicker && (
                <View style={styles.pickerContainer}>
                  <DateTimePicker
                    value={item.time}
                    mode="time"
                    is24Hour={false}
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(e, date) => onTimeChange(index, e, date)}
                  />
                  {Platform.OS === 'ios' && (
                    <TouchableOpacity
                      style={styles.pickerDoneBtn}
                      onPress={() => showTimePicker(index)}
                    >
                      <Text style={styles.pickerDoneText}>Done</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          ))}

          <TouchableOpacity style={styles.addRowBtn} onPress={addTimingRow} activeOpacity={0.75}>
            <Text style={styles.addRowText}>+ Add Another Time</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.saveBtn, saving && { opacity: 0.6 }]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.saveBtnText}>Save Timings</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* View Mode — Show Timings */}
      {loadError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️ {loadError}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchTimings}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : timings.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No mass timings scheduled yet</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {timings.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.dayBadge}>
                  <Text style={styles.day}>{item.day}</Text>
                </View>
                {editMode && (
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDelete(item.id, item.day)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.timingsList}>
                {item.timings?.map((t: any, index: number) => (
                  <View key={index} style={styles.timingItem}>
                    <Text style={styles.timingTime}>{t.time}</Text>
                    <View style={styles.timingLangBadge}>
                      <Text style={styles.timingLang}>{t.language}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DarkThemeColors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: DarkThemeColors.background,
  },
  header: {
    backgroundColor: '#0a1628',
    paddingBottom: 24,
    paddingHorizontal: 16,
    minHeight: 180,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderBottomWidth: 1,
    borderBottomColor: DarkThemeColors.surfaceBorder,
  },
  headerImage: {
    resizeMode: 'cover',
    transform: [{ scale: 1.05 }],
  },
  headerOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5, 10, 20, 0.55)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitles: {
    flex: 1,
    paddingRight: 10,
  },
  title: {
    color: DarkThemeColors.textWhite,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  subtitle: {
    color: '#93c5fd',
    fontSize: 13,
    marginTop: 4,
    letterSpacing: 0.5,
  },
  editBtn: {
    backgroundColor: 'rgba(43, 108, 176, 0.3)',
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  editBtnActive: {
    backgroundColor: 'rgba(239, 68, 68, 0.3)',
    borderColor: 'rgba(239, 68, 68, 0.5)',
  },
  editBtnText: {
    color: DarkThemeColors.textWhite,
    fontWeight: '700',
    fontSize: 13,
  },
  editSection: {
    margin: 16,
    backgroundColor: DarkThemeColors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    padding: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  editSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: DarkThemeColors.textPrimary,
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: DarkThemeColors.textSecondary,
    marginBottom: 8,
  },
  daySelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dayChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
  },
  dayChipActive: {
    backgroundColor: DarkThemeColors.primary,
    borderColor: DarkThemeColors.primaryLight,
  },
  dayChipText: {
    fontSize: 13,
    color: DarkThemeColors.textSecondary,
    fontWeight: '600',
  },
  dayChipTextActive: {
    color: 'white',
  },
  timingCardItem: {
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderRadius: 8,
    marginBottom: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
  },
  timingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  pickerDoneBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    borderRadius: 6,
    marginTop: 4,
  },
  pickerDoneText: {
    color: DarkThemeColors.primaryLight,
    fontWeight: '700',
    fontSize: 13,
  },
  timePickerBtn: {
    backgroundColor: DarkThemeColors.inputBackground,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
  },
  timePickerText: {
    fontSize: 13,
    color: DarkThemeColors.primaryLight,
    fontWeight: '600',
  },
  langSelector: {
    flexDirection: 'row',
    gap: 4,
    flex: 1,
  },
  langChip: {
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
  },
  langChipActive: {
    backgroundColor: DarkThemeColors.primary,
    borderColor: DarkThemeColors.primaryLight,
  },
  langChipText: {
    fontSize: 12,
    color: DarkThemeColors.textSecondary,
  },
  langChipTextActive: {
    color: 'white',
    fontWeight: '600',
  },
  removeRowBtn: {
    padding: 6,
  },
  removeRowText: {
    color: '#f87171',
    fontSize: 16,
    fontWeight: 'bold',
  },
  addRowBtn: {
    borderWidth: 1,
    borderColor: DarkThemeColors.primaryLight,
    borderStyle: 'dashed',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 14,
  },
  addRowText: {
    color: DarkThemeColors.primaryLight,
    fontSize: 13,
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: DarkThemeColors.primary,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveBtnText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '700',
  },
  list: {
    padding: 16,
    gap: 12,
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 15,
    color: DarkThemeColors.textMuted,
  },
  card: {
    backgroundColor: DarkThemeColors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: DarkThemeColors.surfaceBorder,
  },
  dayBadge: {
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
  day: {
    fontSize: 16,
    fontWeight: '700',
    color: DarkThemeColors.textPrimary,
  },
  deleteBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  deleteBtnText: {
    color: '#f87171',
    fontSize: 11,
    fontWeight: '700',
  },
  timingsList: {
    gap: 8,
  },
  timingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  timingTime: {
    fontSize: 15,
    fontWeight: '600',
    color: DarkThemeColors.textPrimary,
  },
  timingLangBadge: {
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  timingLang: {
    fontSize: 12,
    color: DarkThemeColors.textSecondary,
    fontWeight: '500',
  },
  errorBox: {
    margin: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#ef4444',
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 14,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryBtnText: {
    color: 'white',
    fontWeight: '700',
    fontSize: 13,
  },
});
