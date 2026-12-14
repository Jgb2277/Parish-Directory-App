import { StyleSheet, Text, View, TouchableOpacity, ScrollView, ActivityIndicator, Alert, Platform } from 'react-native';
import { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { collection, addDoc, getDocs, deleteDoc, doc, query, where, orderBy } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import DateTimePicker from '@react-native-community/datetimepicker';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { sortMassTimings } from '../../utils/sort';

// Fixed day order & options — no typing allowed
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const LANGUAGES = ['Malayalam', 'English', 'Latin'];

export default function AddMassTimingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [timings, setTimings] = useState<any[]>([]);
  
  // Selected day from dropdown
  const [selectedDay, setSelectedDay] = useState('');
  const [showDayPicker, setShowDayPicker] = useState(false);

  // Mass timings rows
  const [massTimings, setMassTimings] = useState([
    { time: new Date(), timeString: '6:00 AM', language: 'Malayalam', showPicker: false }
  ]);

  useEffect(() => {
    fetchTimings();
  }, []);

  // Fetch existing timings and sort by day order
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

  // Format time to "6:30 AM" format
  function formatTime(date: Date): string {
    let hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const minutesStr = minutes < 10 ? '0' + minutes : minutes;
    return `${hours}:${minutesStr} ${ampm}`;
  }

  // Add a new timing row
  function addTimingRow() {
    setMassTimings([
      ...massTimings,
      { time: new Date(), timeString: '6:00 AM', language: 'Malayalam', showPicker: false }
    ]);
  }

  // Remove a timing row
  function removeTimingRow(index: number) {
    setMassTimings(massTimings.filter((_, i) => i !== index));
  }

  // Update language for a row
  function updateLanguage(index: number, language: string) {
    const updated = [...massTimings];
    updated[index] = { ...updated[index], language };
    setMassTimings(updated);
  }

  // Show / toggle time picker for a specific row
  function showTimePicker(index: number) {
    const updated = [...massTimings];
    updated[index] = { ...updated[index], showPicker: !updated[index].showPicker };
    setMassTimings(updated);
  }

  // Handle time change from picker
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

    setLoading(true);
    try {
      // Check for duplicate day in Firestore
      const q = query(
        collection(db, 'masstimings'),
        where('churchId', '==', DEFAULT_CHURCH_ID)
      );
      const snapshot = await getDocs(q);
      const existingDays = snapshot.docs.map(d => (d.data() as any).day);

      if (existingDays.includes(selectedDay)) {
        Alert.alert(
          'Day Already Exists',
          'Mass timings for this day already exist. Please edit the existing day.'
        );
        return;
      }

      // Calculate order based on DAYS order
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
          text: 'OK', onPress: () => {
            setSelectedDay('');
            setMassTimings([{ time: new Date(), timeString: '6:00 AM', language: 'Malayalam', showPicker: false }]);
            fetchTimings();
          }
        }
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
        }
      }
    ]);
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.form}>

        {/* Load Error Banner */}
        {loadError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>⚠️ {loadError}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={fetchTimings}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Existing Timings */}
        {timings.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Current Mass Timings</Text>
            {timings.map((item) => (
              <View key={item.id} style={styles.existingCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.existingDay}>{item.day}</Text>
                  {item.timings && item.timings.map((t: any, i: number) => (
                    <Text key={i} style={styles.existingTiming}>
                      {t.time} — {t.language}
                    </Text>
                  ))}
                </View>
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(item.id, item.day)}
                >
                  <Text style={styles.deleteBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            ))}
          </>
        )}

        {/* Add New Timing */}
        <Text style={styles.sectionTitle}>Add New Day</Text>

        {/* Day Dropdown */}
        <Text style={styles.label}>Select Day *</Text>
        <TouchableOpacity
          style={styles.dropdown}
          onPress={() => setShowDayPicker(!showDayPicker)}
        >
          <Text style={selectedDay ? styles.dropdownText : styles.dropdownPlaceholder}>
            {selectedDay || 'Tap to select day'}
          </Text>
          <Text style={styles.dropdownArrow}>▼</Text>
        </TouchableOpacity>

        {/* Day Options */}
        {showDayPicker && (
          <View style={styles.dayOptions}>
            {DAYS.map((day) => {
              const alreadyExists = timings.some(t => t.day === day);
              return (
                <TouchableOpacity
                  key={day}
                  style={[
                    styles.dayOption,
                    selectedDay === day && styles.dayOptionSelected,
                    alreadyExists && styles.dayOptionDisabled,
                  ]}
                  onPress={() => {
                    if (!alreadyExists) {
                      setSelectedDay(day);
                      setShowDayPicker(false);
                    } else {
                      Alert.alert('Already Added', `${day} already has mass timings.`);
                    }
                  }}
                >
                  <Text style={[
                    styles.dayOptionText,
                    selectedDay === day && styles.dayOptionTextSelected,
                    alreadyExists && styles.dayOptionTextDisabled,
                  ]}>
                    {day} {alreadyExists ? '(already added)' : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Mass Timings Rows */}
        <Text style={styles.label}>Mass Timings *</Text>
        {massTimings.map((timing, index) => (
          <View key={index} style={styles.timingCard}>

            {/* Time Picker Button */}
            <TouchableOpacity
              style={styles.timePicker}
              onPress={() => showTimePicker(index)}
            >
              <Text style={styles.timePickerText}>🕐 {timing.timeString}</Text>
              <Text style={styles.timePickerHint}>Tap to change</Text>
            </TouchableOpacity>

            {/* Native Time Picker */}
            {timing.showPicker && (
              <View style={{ alignItems: 'center', marginVertical: 8 }}>
                <DateTimePicker
                  value={timing.time}
                  mode="time"
                  is24Hour={false}
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onChange={(event, date) => onTimeChange(index, event, date)}
                />
                {Platform.OS === 'ios' && (
                  <TouchableOpacity
                    style={{ alignSelf: 'flex-end', paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#eef3fb', borderRadius: 6, marginTop: 4 }}
                    onPress={() => showTimePicker(index)}
                  >
                    <Text style={{ color: '#1a4c8b', fontWeight: '700', fontSize: 13 }}>Done</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Language Buttons */}
            <View style={styles.langButtons}>
              {LANGUAGES.map((lang) => (
                <TouchableOpacity
                  key={lang}
                  style={[styles.langBtn, timing.language === lang && styles.langBtnSelected]}
                  onPress={() => updateLanguage(index, lang)}
                >
                  <Text style={[styles.langBtnText, timing.language === lang && styles.langBtnTextSelected]}>
                    {lang}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Remove Row Button */}
            {massTimings.length > 1 && (
              <TouchableOpacity
                style={styles.removeRowBtn}
                onPress={() => removeTimingRow(index)}
              >
                <Text style={styles.removeRowBtnText}>✕ Remove this time</Text>
              </TouchableOpacity>
            )}

          </View>
        ))}

        {/* Add Another Time Button */}
        <TouchableOpacity style={styles.addRowBtn} onPress={addTimingRow}>
          <Text style={styles.addRowBtnText}>+ Add Another Time</Text>
        </TouchableOpacity>

        {/* Save Button */}
        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleSave}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.saveText}>Save Mass Timing</Text>
          )}
        </TouchableOpacity>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090e1a' },
  form: { padding: 20 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#f0f4fc', marginBottom: 10, marginTop: 15 },
  label: { fontSize: 13, fontWeight: '600', color: '#94a7c6', marginBottom: 5, marginTop: 10 },
  dropdown: { backgroundColor: '#101a2e', borderRadius: 12, padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#1c2d4c', marginBottom: 5 },
  dropdownText: { fontSize: 15, color: '#f0f4fc' },
  dropdownPlaceholder: { fontSize: 15, color: '#627694' },
  dropdownArrow: { fontSize: 12, color: '#94a7c6' },
  dayOptions: { backgroundColor: '#101a2e', borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#1c2d4c', overflow: 'hidden' },
  dayOption: { padding: 14, borderBottomWidth: 1, borderBottomColor: '#1c2d4c' },
  dayOptionSelected: { backgroundColor: '#16233d' },
  dayOptionDisabled: { backgroundColor: '#0c1322' },
  dayOptionText: { fontSize: 15, color: '#94a7c6' },
  dayOptionTextSelected: { color: '#ffffff', fontWeight: 'bold' },
  dayOptionTextDisabled: { color: '#4a5568' },
  timingCard: { backgroundColor: '#101a2e', borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#1c2d4c' },
  timePicker: { backgroundColor: '#16233d', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#1c2d4c' },
  timePickerText: { fontSize: 18, color: '#93c5fd', fontWeight: 'bold' },
  timePickerHint: { fontSize: 11, color: '#627694', marginTop: 2 },
  langButtons: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  langBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: '#16233d', borderWidth: 1, borderColor: '#1c2d4c' },
  langBtnSelected: { backgroundColor: '#2b6cb0', borderColor: '#3b82f6' },
  langBtnText: { fontSize: 13, color: '#94a7c6' },
  langBtnTextSelected: { color: 'white', fontWeight: '600' },
  removeRowBtn: { alignSelf: 'flex-end', marginTop: 5 },
  removeRowBtnText: { color: '#ef4444', fontSize: 13 },
  addRowBtn: { backgroundColor: '#16233d', padding: 12, borderRadius: 10, alignItems: 'center', marginBottom: 15, borderWidth: 1, borderColor: '#1c2d4c' },
  addRowBtnText: { color: '#93c5fd', fontWeight: '600' },
  saveButton: { backgroundColor: '#2b6cb0', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 5, marginBottom: 30, shadowColor: '#2b6cb0', shadowOpacity: 0.35, shadowRadius: 8, elevation: 4 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  existingCard: { backgroundColor: '#101a2e', padding: 16, borderRadius: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#1c2d4c' },
  existingDay: { fontSize: 15, fontWeight: 'bold', color: '#f0f4fc', marginBottom: 4 },
  existingTiming: { fontSize: 13, color: '#94a7c6' },
  deleteBtn: { backgroundColor: 'rgba(239, 68, 68, 0.2)', borderWidth: 1, borderColor: '#ef4444', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  deleteBtnText: { color: '#ef4444', fontSize: 13, fontWeight: 'bold' },
  errorBanner: { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderWidth: 1, borderColor: '#ef4444', borderRadius: 12, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  errorBannerText: { color: '#fca5a5', fontSize: 13, flex: 1 },
  retryBtn: { backgroundColor: '#ef4444', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  retryBtnText: { color: 'white', fontSize: 12, fontWeight: '700' },
});