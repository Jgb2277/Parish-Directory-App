import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../../firebaseConfig';

export default function AddAnnouncementScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState('general');
  const [title, setTitle] = useState('');
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [details, setDetails] = useState('');

  async function handleAdd() {
    if (!title || !date || !details) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, 'announcements'), {
        type,
        title,
        name: type === 'death' ? name : '',
        date,
        details,
        createdAt: new Date().toISOString(),
      });

      Alert.alert('Success', 'Announcement posted successfully', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      Alert.alert('Error', 'Failed to post announcement');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.form}>

        <Text style={styles.label}>Type *</Text>
        <View style={styles.typeRow}>
          <TouchableOpacity
            style={[styles.typeBtn, type === 'general' && styles.typeBtnSelected]}
            onPress={() => setType('general')}
          >
            <Text style={[styles.typeBtnText, type === 'general' && styles.typeBtnTextSelected]}>
              📢 General
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.typeBtn, type === 'death' && styles.typeBtnSelected]}
            onPress={() => setType('death')}
          >
            <Text style={[styles.typeBtnText, type === 'death' && styles.typeBtnTextSelected]}>
              ✝️ Death Notice
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Title *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Death Announcement"
          value={title}
          onChangeText={setTitle}
        />

        {type === 'death' && (
          <>
            <Text style={styles.label}>Deceased Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Full name of deceased"
              value={name}
              onChangeText={setName}
            />
          </>
        )}

        <Text style={styles.label}>Date *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. 07 July 2026"
          value={date}
          onChangeText={setDate}
        />

        <Text style={styles.label}>Details *</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Full announcement details..."
          value={details}
          onChangeText={setDetails}
          multiline
          numberOfLines={5}
        />

        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleAdd}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.saveText}>Post Announcement</Text>
          )}
        </TouchableOpacity>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  form: { padding: 20 },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 5, marginTop: 10 },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 15 },
  typeBtn: { flex: 1, padding: 12, borderRadius: 10, backgroundColor: 'white', alignItems: 'center', borderWidth: 2, borderColor: 'transparent', elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4 },
  typeBtnSelected: { borderColor: '#1a4c8b', backgroundColor: '#eef3fb' },
  typeBtnText: { fontSize: 14, color: '#555', fontWeight: '600' },
  typeBtnTextSelected: { color: '#1a4c8b' },
  input: { backgroundColor: 'white', borderRadius: 10, padding: 14, fontSize: 15, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, color: '#333' },
  textArea: { height: 120, textAlignVertical: 'top' },
  saveButton: { backgroundColor: '#1a4c8b', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 15, marginBottom: 30 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
});