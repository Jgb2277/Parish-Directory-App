import { StyleSheet, Text, View, TouchableOpacity, ScrollView, ActivityIndicator, Alert, Platform } from 'react-native';
import { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { collection, addDoc, getDocs, deleteDoc, doc, query, orderBy } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import DateTimePicker from '@react-native-community/datetimepicker';

// Day order for sorting
const DAY_ORDER = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Fixed day options — no typing allowed
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const LANGUAGES = ['Malayalam', 'English', 'Latin'];

export default function AddMassTimingScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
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
    try {
      const snapshot = await getDocs(collection(db, 'masstimings'));
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      
      // Sort by DAY_ORDER
      data.sort((a: any, b: any) => {
        return DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day);
      });
      
      setTimings(data);
    } catch (error) {
      console.log('Error:', error);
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

  // Show time picker for a specific row
  function showTimePicker(index: number) {
    const updated = [...massTimings];
    updated[index] = { ...updated[index], showPicker: true };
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

    // Check for duplicate day in Firestore
    const snapshot = await getDocs(collection(db, 'masstimings'));
    const existingDays = snapshot.docs.map(d => (d.data() as any).day);
    
    if (existingDays.includes(selectedDay)) {
      Alert.alert(
        'Day Already Exists',
        'Mass timings for this day already exist. Please edit the existing day.'
      );
      return;
    }

    setLoading(true);
    try {
      // Calculate order based on DAY_ORDER
      const order = DAY_ORDER.indexOf(selectedDay);

      await addDoc(collection(db, 'masstimings'), {
        day: selectedDay,
        timings: massTimings.map(t => ({
          time: t.timeString,
          language: t.language,
        })),
        order,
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
    } catch (error) {
      Alert.alert('Error', 'Failed to save');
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
          await deleteDoc(doc(db, 'masstimings', id));
          fetchTimings();
        }
      }
    ]);
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.form}>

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
              <DateTimePicker
                value={timing.time}
                mode="time"
                is24Hour={false}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, date) => onTimeChange(index, event, date)}
              />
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
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  form: { padding: 20 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1a4c8b', marginBottom: 10, marginTop: 15 },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 5, marginTop: 10 },
  dropdown: { backgroundColor: 'white', borderRadius: 10, padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, marginBottom: 5 },
  dropdownText: { fontSize: 15, color: '#333' },
  dropdownPlaceholder: { fontSize: 15, color: '#aaa' },
  dropdownArrow: { fontSize: 12, color: '#888' },
  dayOptions: { backgroundColor: 'white', borderRadius: 10, marginBottom: 15, elevation: 3, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4, overflow: 'hidden' },
  dayOption: { padding: 14, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  dayOptionSelected: { backgroundColor: '#eef3fb' },
  dayOptionDisabled: { backgroundColor: '#f9f9f9' },
  dayOptionText: { fontSize: 15, color: '#333' },
  dayOptionTextSelected: { color: '#1a4c8b', fontWeight: 'bold' },
  dayOptionTextDisabled: { color: '#bbb' },
  timingCard: { backgroundColor: 'white', borderRadius: 10, padding: 15, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4 },
  timePicker: { backgroundColor: '#eef3fb', borderRadius: 8, padding: 12, marginBottom: 10 },
  timePickerText: { fontSize: 18, color: '#1a4c8b', fontWeight: 'bold' },
  timePickerHint: { fontSize: 11, color: '#888', marginTop: 2 },
  langButtons: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  langBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: '#f5f5f5', borderWidth: 1, borderColor: '#ddd' },
  langBtnSelected: { backgroundColor: '#1a4c8b', borderColor: '#1a4c8b' },
  langBtnText: { fontSize: 13, color: '#555' },
  langBtnTextSelected: { color: 'white', fontWeight: '600' },
  removeRowBtn: { alignSelf: 'flex-end', marginTop: 5 },
  removeRowBtnText: { color: '#dc3545', fontSize: 13 },
  addRowBtn: { backgroundColor: '#eef3fb', padding: 12, borderRadius: 10, alignItems: 'center', marginBottom: 15 },
  addRowBtnText: { color: '#1a4c8b', fontWeight: '600' },
  saveButton: { backgroundColor: '#1a4c8b', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 5, marginBottom: 30 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  existingCard: { backgroundColor: 'white', padding: 15, borderRadius: 10, marginBottom: 10, flexDirection: 'row', alignItems: 'center', elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4 },
  existingDay: { fontSize: 15, fontWeight: 'bold', color: '#1a4c8b', marginBottom: 4 },
  existingTiming: { fontSize: 13, color: '#555' },
  deleteBtn: { backgroundColor: '#dc3545', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  deleteBtnText: { color: 'white', fontSize: 13, fontWeight: 'bold' },
});