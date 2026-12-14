import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ImageBackground, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_CHURCH_ID } from '../constants/church';
import { DarkThemeColors } from '../constants/theme';
import { auth, db } from '../firebaseConfig';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { sortNewestFirst } from '../utils/sort';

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

  useEffect(() => { fetchEvents(); }, []);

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
        title, date, time, location, description,
        churchId: DEFAULT_CHURCH_ID,
        createdAt: new Date().toISOString(),
      });
      setTitle(''); setDate(''); setTime(''); setLocation(''); setDescription('');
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
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'events', id));
            fetchEvents();
          } catch (error: any) {
            console.error('Error deleting event:', error?.code, error?.message, error);
            Alert.alert('Error', error?.message || 'Failed to delete event');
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
      <ImageBackground
        source={require('../assets/images/header.png')}
        style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 52 }]}
        imageStyle={styles.headerImage}
      >
        <View style={styles.headerOverlay} pointerEvents="none" />
        <View style={styles.headerRow}>
          <View style={styles.headerTitles}>
            <Text style={styles.title}>📅 Parish Events</Text>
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

      {/* Add Form — Edit Mode Only */}
      {editMode && (
        <View style={styles.editSection}>
          <Text style={styles.editSectionTitle}>Add New Event</Text>
          <TextInput
            style={styles.input}
            placeholder="Event Title *"
            placeholderTextColor="#8c9ba5"
            value={title}
            onChangeText={setTitle}
          />
          <TextInput
            style={styles.input}
            placeholder="Date * e.g. 02 July 2026"
            placeholderTextColor="#8c9ba5"
            value={date}
            onChangeText={setDate}
          />
          <TextInput
            style={styles.input}
            placeholder="Time * e.g. 10:00 AM"
            placeholderTextColor="#8c9ba5"
            value={time}
            onChangeText={setTime}
          />
          <TextInput
            style={styles.input}
            placeholder="Location *"
            placeholderTextColor="#8c9ba5"
            value={location}
            onChangeText={setLocation}
          />
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Description"
            placeholderTextColor="#8c9ba5"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
          />
          <TouchableOpacity
            style={[styles.saveButton, saving && { opacity: 0.6 }]}
            onPress={handleAdd}
            disabled={saving}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.saveText}>Save Event</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Events List */}
      {loadError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️ {loadError}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchEvents}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : events.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No upcoming events scheduled</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {events.map((event) => (
            <View key={event.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.dateBox}>
                  <Text style={styles.dateText}>📅 {event.date}</Text>
                </View>
                {editMode && (
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDelete(event.id)}
                    activeOpacity={0.75}
                  >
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
  input: {
    backgroundColor: DarkThemeColors.inputBackground,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    marginBottom: 10,
    color: DarkThemeColors.textPrimary,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  saveButton: {
    backgroundColor: DarkThemeColors.primary,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  saveText: {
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
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dateBox: {
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  dateText: {
    color: DarkThemeColors.primaryLight,
    fontWeight: '700',
    fontSize: 12,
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
  eventTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: DarkThemeColors.textPrimary,
    marginBottom: 6,
  },
  eventTime: {
    fontSize: 13,
    color: DarkThemeColors.textSecondary,
    marginBottom: 4,
  },
  eventLocation: {
    fontSize: 13,
    color: DarkThemeColors.textSecondary,
    marginBottom: 6,
  },
  eventDesc: {
    fontSize: 13,
    color: DarkThemeColors.textMuted,
    lineHeight: 19,
    marginTop: 2,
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
