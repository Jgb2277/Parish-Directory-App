import { useRouter } from 'expo-router';
import { addDoc, collection } from 'firebase/firestore';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { db } from '../../firebaseConfig';

export default function AddAnnouncementScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
        churchId: DEFAULT_CHURCH_ID,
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
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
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
  container: { flex: 1, backgroundColor: '#090e1a' },
  form: { padding: 20 },
  label: { fontSize: 13, fontWeight: '600', color: '#94a7c6', marginBottom: 6, marginTop: 10 },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 15 },
  typeBtn: { flex: 1, padding: 12, borderRadius: 12, backgroundColor: '#101a2e', alignItems: 'center', borderWidth: 1.5, borderColor: '#1c2d4c' },
  typeBtnSelected: { borderColor: '#3b82f6', backgroundColor: 'rgba(59, 130, 246, 0.15)' },
  typeBtnText: { fontSize: 14, color: '#94a7c6', fontWeight: '600' },
  typeBtnTextSelected: { color: '#ffffff', fontWeight: 'bold' },
  input: { backgroundColor: '#101a2e', borderRadius: 12, padding: 14, fontSize: 15, marginBottom: 10, borderWidth: 1, borderColor: '#1c2d4c', color: '#f0f4fc' },
  textArea: { height: 120, textAlignVertical: 'top' },
  saveButton: { backgroundColor: '#2b6cb0', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 15, marginBottom: 30, shadowColor: '#2b6cb0', shadowOpacity: 0.35, shadowRadius: 8, elevation: 4 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
});