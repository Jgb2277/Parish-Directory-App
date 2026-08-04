import { StyleSheet, Text, View, ScrollView, ActivityIndicator, TouchableOpacity, Alert, Platform, ImageBackground } from 'react-native';
import { useState, useEffect } from 'react';
import { collection, getDocs, addDoc, deleteDoc, doc, query } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { useIsAdmin } from '../hooks/useIsAdmin';
import DateTimePicker from '@react-native-community/datetimepicker';

const DAY_ORDER = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LANGUAGES = ['Malayalam', 'English', 'Latin'];

export default function MassTimingsScreen() {
  const { isAdmin } = useIsAdmin();
  const [timings, setTimings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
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
    try {
      const snapshot = await getDocs(collection(db, 'masstimings'));
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      data.sort((a: any, b: any) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day));
      setTimings(data);
    } catch (error) {
      console.log('Error:', error);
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
    updated[index] = { ...updated[index], showPicker: true };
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

    try {
      const order = DAY_ORDER.indexOf(selectedDay);
      await addDoc(collection(db, 'masstimings'), {
        day: selectedDay,
        timings: massTimings.map(t => ({ time: t.timeString, language: t.language })),
        order,
        createdAt: new Date().toISOString(),
      });

      setSelectedDay('');
      setMassTimings([{ time: new Date(), timeString: '6:00 AM', language: 'Malayalam', showPicker: false }]);
      fetchTimings();
      Alert.alert('Success', 'Mass timing saved');
    } catch (error) {
      Alert.alert('Error', 'Failed to save');
    }
  }

  async function handleDelete(id: string, dayName: string) {
    Alert.alert('Delete', `Delete ${dayName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await deleteDoc(doc(db, 'masstimings', id));
          fetchTimings();
        }
      }
    ]);
  }

  if (loading) return <ActivityIndicator size="large" color="#1a4c8b" style={{ marginTop: 100 }} />;

  return (
    <ScrollView style={styles.container}>

      {/* Header */}
      <ImageBackground
        source={require('../assets/images/header.png')}
        style={styles.header}
        imageStyle={styles.headerImage}
      >
        <View style={styles.headerOverlay} />
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>⛪ Mass Timings</Text>
            <Text style={styles.subtitle}>Marth Mariam Forane Church</Text>
          </View>
          {isAdmin && (
            <TouchableOpacity
              style={[styles.editBtn, editMode && styles.editBtnActive]}
              onPress={() => setEditMode(!editMode)}
            >
              <Text style={styles.editBtnText}>{editMode ? '✕ Close' : '✏️ Edit'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </ImageBackground>

      {/* View Mode — Show Timings */}
      {timings.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No mass timings added yet</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {timings.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.day}>{item.day}</Text>
                {editMode && (
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDelete(item.id, item.day)}
                  >
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </TouchableOpacity>
                )}
              </View>
              {item.timings && item.timings.map((t: any, i: number) => (
                <View key={i} style={styles.timingRow}>
                  <Text style={styles.time}>{t.time}</Text>
                  <Text style={styles.language}>{t.language}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      )}

      {/* Edit Mode — Add New Day */}
      {editMode && (
        <View style={styles.editSection}>
          <Text style={styles.editSectionTitle}>Add New Day</Text>

          <Text style={styles.label}>Select Day *</Text>
          <TouchableOpacity
            style={styles.dropdown}
            onPress={() => setShowDayPicker(!showDayPicker)}
          >
            <Text style={selectedDay ? styles.dropdownText : styles.dropdownPlaceholder}>
              {selectedDay || 'Tap to select day'}
            </Text>
            <Text>▼</Text>
          </TouchableOpacity>

          {showDayPicker && (
            <View style={styles.dayOptions}>
              {DAYS.map((day) => {
                const exists = timings.some(t => t.day === day);
                return (
                  <TouchableOpacity
                    key={day}
                    style={[styles.dayOption, exists && styles.dayOptionDisabled]}
                    onPress={() => {
                      if (!exists) {
                        setSelectedDay(day);
                        setShowDayPicker(false);
                      } else {
                        Alert.alert('Already Added', `${day} already has timings.`);
                      }
                    }}
                  >
                    <Text style={[styles.dayOptionText, exists && styles.dayOptionTextDisabled]}>
                      {day} {exists ? '(added)' : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <Text style={styles.label}>Mass Timings *</Text>
          {massTimings.map((timing, index) => (
            <View key={index} style={styles.timingCard}>
              <TouchableOpacity style={styles.timePicker} onPress={() => showTimePicker(index)}>
                <Text style={styles.timePickerText}>🕐 {timing.timeString}</Text>
                <Text style={styles.timePickerHint}>Tap to change</Text>
              </TouchableOpacity>

              {timing.showPicker && (
                <DateTimePicker
                  value={timing.time}
                  mode="time"
                  is24Hour={false}
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onChange={(event, date) => onTimeChange(index, event, date)}
                />
              )}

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

              {massTimings.length > 1 && (
                <TouchableOpacity onPress={() => removeTimingRow(index)}>
                  <Text style={styles.removeRow}>✕ Remove</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}

          <TouchableOpacity style={styles.addRowBtn} onPress={addTimingRow}>
            <Text style={styles.addRowBtnText}>+ Add Another Time</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
            <Text style={styles.saveText}>Save Mass Timing</Text>
          </TouchableOpacity>
        </View>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#eef6ff' },
  header: { paddingBottom: 25, paddingHorizontal: 20, minHeight: 180, justifyContent: 'center', overflow: 'hidden' },
  headerImage: { resizeMode: 'cover', transform: [{ scale: 1.05 }] },
  headerOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0, 0, 0, 0.28)' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: 'white', fontSize: 22, fontWeight: 'bold' },
  subtitle: { color: '#cce0ff', fontSize: 13, marginTop: 4 },
  editBtn: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  editBtnActive: { backgroundColor: 'rgba(255,0,0,0.3)' },
  editBtnText: { color: 'white', fontWeight: 'bold', fontSize: 14 },
  list: { padding: 15, gap: 10 },
  emptyState: { alignItems: 'center', marginTop: 40 },
  emptyText: { fontSize: 16, color: '#888' },
  card: { backgroundColor: 'white', padding: 20, borderRadius: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  day: { fontSize: 18, fontWeight: 'bold', color: '#1a4c8b' },
  timingRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  time: { fontSize: 15, color: '#333', fontWeight: '600' },
  language: { fontSize: 14, color: '#888' },
  deleteBtn: { backgroundColor: '#dc3545', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  deleteBtnText: { color: 'white', fontSize: 13, fontWeight: 'bold' },
  editSection: { margin: 15, backgroundColor: 'white', borderRadius: 12, padding: 15, elevation: 2, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4 },
  editSectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1a4c8b', marginBottom: 15 },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 5, marginTop: 10 },
  dropdown: { backgroundColor: '#eef6ff', borderRadius: 10, padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  dropdownText: { fontSize: 15, color: '#333' },
  dropdownPlaceholder: { fontSize: 15, color: '#aaa' },
  dayOptions: { backgroundColor: '#eef6ff', borderRadius: 10, marginBottom: 10, overflow: 'hidden' },
  dayOption: { padding: 13, borderBottomWidth: 1, borderBottomColor: '#eee' },
  dayOptionDisabled: { backgroundColor: '#f9f9f9' },
  dayOptionText: { fontSize: 15, color: '#333' },
  dayOptionTextDisabled: { color: '#bbb' },
  timingCard: { backgroundColor: '#eef6ff', borderRadius: 10, padding: 12, marginBottom: 10 },
  timePicker: { backgroundColor: '#eef3fb', borderRadius: 8, padding: 12, marginBottom: 8 },
  timePickerText: { fontSize: 17, color: '#1a4c8b', fontWeight: 'bold' },
  timePickerHint: { fontSize: 11, color: '#888', marginTop: 2 },
  langButtons: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  langBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: 'white', borderWidth: 1, borderColor: '#ddd' },
  langBtnSelected: { backgroundColor: '#1a4c8b', borderColor: '#1a4c8b' },
  langBtnText: { fontSize: 13, color: '#555' },
  langBtnTextSelected: { color: 'white', fontWeight: '600' },
  removeRow: { color: '#dc3545', fontSize: 13, textAlign: 'right' },
  addRowBtn: { backgroundColor: '#eef3fb', padding: 12, borderRadius: 10, alignItems: 'center', marginBottom: 10 },
  addRowBtnText: { color: '#1a4c8b', fontWeight: '600' },
  saveButton: { backgroundColor: '#1a4c8b', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 5, marginBottom: 10 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
});