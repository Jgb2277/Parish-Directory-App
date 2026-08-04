import { StyleSheet, Text, View, ScrollView, ActivityIndicator, TouchableOpacity, TextInput, Alert, ImageBackground } from 'react-native';
import { useState, useEffect } from 'react';
import { collection, getDocs, orderBy, query, addDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { useIsAdmin } from '../hooks/useIsAdmin';

export default function EventsScreen() {
  const { isAdmin } = useIsAdmin();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => { fetchEvents(); }, []);

  async function fetchEvents() {
    try {
      const q = query(collection(db, 'events'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      setEvents(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.log('Error:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd() {
    if (!title || !date || !time || !location) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }
    try {
      await addDoc(collection(db, 'events'), {
        title, date, time, location, description,
        createdAt: new Date().toISOString(),
      });
      setTitle(''); setDate(''); setTime(''); setLocation(''); setDescription('');
      fetchEvents();
      Alert.alert('Success', 'Event added');
    } catch (error) {
      Alert.alert('Error', 'Failed to add event');
    }
  }

  async function handleDelete(id: string) {
    Alert.alert('Delete', 'Delete this event?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await deleteDoc(doc(db, 'events', id));
          fetchEvents();
        }
      }
    ]);
  }

  if (loading) return <ActivityIndicator size="large" color="#1a4c8b" style={{ marginTop: 100 }} />;

  return (
    <ScrollView style={styles.container}>
      <ImageBackground
        source={require('../assets/images/header.png')}
        style={styles.header}
        imageStyle={styles.headerImage}
      >
        <View style={styles.headerOverlay} />
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>📅 Events</Text>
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

      {/* Add Form — Edit Mode Only */}
      {editMode && (
        <View style={styles.editSection}>
          <Text style={styles.editSectionTitle}>Add New Event</Text>
          <TextInput style={styles.input} placeholder="Event Title *" value={title} onChangeText={setTitle} />
          <TextInput style={styles.input} placeholder="Date * e.g. 02 July 2026" value={date} onChangeText={setDate} />
          <TextInput style={styles.input} placeholder="Time * e.g. 10:00 AM" value={time} onChangeText={setTime} />
          <TextInput style={styles.input} placeholder="Location *" value={location} onChangeText={setLocation} />
          <TextInput style={[styles.input, styles.textArea]} placeholder="Description" value={description} onChangeText={setDescription} multiline numberOfLines={3} />
          <TouchableOpacity style={styles.saveButton} onPress={handleAdd}>
            <Text style={styles.saveText}>Add Event</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Events List */}
      {events.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No events yet</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {events.map((event) => (
            <View key={event.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.dateBox}>
                  <Text style={styles.dateText}>{event.date}</Text>
                </View>
                {editMode && (
                  <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(event.id)}>
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </TouchableOpacity>
                )}
              </View>
              <Text style={styles.eventTitle}>{event.title}</Text>
              <Text style={styles.eventTime}>🕐 {event.time}</Text>
              <Text style={styles.eventLocation}>📍 {event.location}</Text>
              {event.description ? <Text style={styles.eventDesc}>{event.description}</Text> : null}
            </View>
          ))}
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
  editSection: { margin: 15, backgroundColor: 'white', borderRadius: 12, padding: 15, elevation: 2, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4 },
  editSectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1a4c8b', marginBottom: 15 },
  input: { backgroundColor: '#eef6ff', borderRadius: 10, padding: 14, fontSize: 15, marginBottom: 10, color: '#333' },
  textArea: { height: 80, textAlignVertical: 'top' },
  saveButton: { backgroundColor: '#1a4c8b', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 5 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  list: { padding: 15, gap: 10 },
  emptyState: { alignItems: 'center', marginTop: 40 },
  emptyText: { fontSize: 16, color: '#888' },
  card: { backgroundColor: 'white', padding: 20, borderRadius: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  dateBox: { backgroundColor: '#eef3fb', padding: 6, borderRadius: 6 },
  dateText: { color: '#1a4c8b', fontWeight: 'bold', fontSize: 13 },
  deleteBtn: { backgroundColor: '#dc3545', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  deleteBtnText: { color: 'white', fontSize: 12, fontWeight: 'bold' },
  eventTitle: { fontSize: 18, fontWeight: 'bold', color: '#1a4c8b', marginBottom: 6 },
  eventTime: { fontSize: 14, color: '#555', marginBottom: 4 },
  eventLocation: { fontSize: 14, color: '#555', marginBottom: 8 },
  eventDesc: { fontSize: 13, color: '#888', lineHeight: 20 },
});