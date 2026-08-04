import { StyleSheet, Text, View, ScrollView, ActivityIndicator, TouchableOpacity, TextInput, Alert, ImageBackground } from 'react-native';
import { useState, useEffect } from 'react';
import { collection, getDocs, orderBy, query, addDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { useIsAdmin } from '../hooks/useIsAdmin';

export default function AnnouncementsScreen() {
  const { isAdmin } = useIsAdmin();
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);

  const [type, setType] = useState('general');
  const [title, setTitle] = useState('');
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [details, setDetails] = useState('');

  useEffect(() => { fetchAnnouncements(); }, []);

  async function fetchAnnouncements() {
    try {
      const q = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      setAnnouncements(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.log('Error:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd() {
    if (!title || !date || !details) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }
    try {
      await addDoc(collection(db, 'announcements'), {
        type, title,
        name: type === 'death' ? name : '',
        date, details,
        createdAt: new Date().toISOString(),
      });
      setTitle(''); setName(''); setDate(''); setDetails(''); setType('general');
      fetchAnnouncements();
      Alert.alert('Success', 'Announcement posted');
    } catch (error) {
      Alert.alert('Error', 'Failed to post');
    }
  }

  async function handleDelete(id: string) {
    Alert.alert('Delete', 'Delete this announcement?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await deleteDoc(doc(db, 'announcements', id));
          fetchAnnouncements();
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
            <Text style={styles.title}>🔔 Announcements</Text>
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
          <Text style={styles.editSectionTitle}>Post New Announcement</Text>

          <View style={styles.typeRow}>
            <TouchableOpacity
              style={[styles.typeBtn, type === 'general' && styles.typeBtnSelected]}
              onPress={() => setType('general')}
            >
              <Text style={[styles.typeBtnText, type === 'general' && styles.typeBtnTextSelected]}>📢 General</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeBtn, type === 'death' && styles.typeBtnSelected]}
              onPress={() => setType('death')}
            >
              <Text style={[styles.typeBtnText, type === 'death' && styles.typeBtnTextSelected]}>✝️ Death Notice</Text>
            </TouchableOpacity>
          </View>

          <TextInput style={styles.input} placeholder="Title *" value={title} onChangeText={setTitle} />
          {type === 'death' && (
            <TextInput style={styles.input} placeholder="Deceased Name" value={name} onChangeText={setName} />
          )}
          <TextInput style={styles.input} placeholder="Date * e.g. 07 July 2026" value={date} onChangeText={setDate} />
          <TextInput style={[styles.input, styles.textArea]} placeholder="Details *" value={details} onChangeText={setDetails} multiline numberOfLines={4} />

          <TouchableOpacity style={styles.saveButton} onPress={handleAdd}>
            <Text style={styles.saveText}>Post Announcement</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Announcements List */}
      {announcements.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No announcements yet</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {announcements.map((item) => (
            <View key={item.id} style={[styles.card, item.type === 'death' && styles.deathCard]}>
              <View style={styles.topRow}>
                <View style={[styles.typeBadge, item.type === 'death' ? styles.deathBadge : styles.generalBadge]}>
                  <Text style={styles.badgeText}>{item.type === 'death' ? '✝️ Death' : '📢 General'}</Text>
                </View>
                <View style={styles.topRight}>
                  <Text style={styles.date}>{item.date}</Text>
                  {editMode && (
                    <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item.id)}>
                      <Text style={styles.deleteBtnText}>Delete</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              <Text style={styles.announcementTitle}>{item.title}</Text>
              {item.type === 'death' && item.name && <Text style={styles.personName}>{item.name}</Text>}
              <Text style={styles.details}>{item.details}</Text>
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
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  typeBtn: { flex: 1, padding: 12, borderRadius: 10, backgroundColor: '#eef6ff', alignItems: 'center', borderWidth: 2, borderColor: 'transparent' },
  typeBtnSelected: { borderColor: '#1a4c8b', backgroundColor: '#eef3fb' },
  typeBtnText: { fontSize: 14, color: '#555', fontWeight: '600' },
  typeBtnTextSelected: { color: '#1a4c8b' },
  input: { backgroundColor: '#eef6ff', borderRadius: 10, padding: 14, fontSize: 15, marginBottom: 10, color: '#333' },
  textArea: { height: 100, textAlignVertical: 'top' },
  saveButton: { backgroundColor: '#1a4c8b', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 5 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  list: { padding: 15, gap: 10 },
  emptyState: { alignItems: 'center', marginTop: 40 },
  emptyText: { fontSize: 16, color: '#888' },
  card: { backgroundColor: 'white', padding: 20, borderRadius: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4 },
  deathCard: { borderLeftWidth: 4, borderLeftColor: '#555' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typeBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  deathBadge: { backgroundColor: '#e0e0e0' },
  generalBadge: { backgroundColor: '#eef3fb' },
  badgeText: { fontSize: 12, fontWeight: '600', color: '#333' },
  date: { fontSize: 12, color: '#888' },
  deleteBtn: { backgroundColor: '#dc3545', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  deleteBtnText: { color: 'white', fontSize: 12, fontWeight: 'bold' },
  announcementTitle: { fontSize: 17, fontWeight: 'bold', color: '#1a4c8b', marginBottom: 5 },
  personName: { fontSize: 15, fontWeight: '600', color: '#333', marginBottom: 8 },
  details: { fontSize: 13, color: '#666', lineHeight: 20 },
});