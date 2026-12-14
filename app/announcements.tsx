import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ImageBackground, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_CHURCH_ID } from '../constants/church';
import { DarkThemeColors } from '../constants/theme';
import { auth, db } from '../firebaseConfig';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { sortNewestFirst } from '../utils/sort';

export default function AnnouncementsScreen() {
  const { isAdmin } = useIsAdmin();
  const insets = useSafeAreaInsets();
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);

  const [type, setType] = useState('general');
  const [title, setTitle] = useState('');
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [details, setDetails] = useState('');

  useEffect(() => { fetchAnnouncements(); }, []);

  async function fetchAnnouncements() {
    if (!auth.currentUser) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    setLoading(true);
    try {
      const q = query(
        collection(db, 'announcements'),
        where('churchId', '==', DEFAULT_CHURCH_ID),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      setAnnouncements(sortNewestFirst(snapshot.docs.map(d => ({ id: d.id, ...d.data() }))));
    } catch (error: any) {
      console.warn('Error fetching announcements:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load announcements.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd() {
    if (!title.trim() || !date.trim() || !details.trim()) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }
    if (type === 'death' && !name.trim()) {
      Alert.alert('Error', 'Please enter the deceased person name');
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, 'announcements'), {
        type,
        title: title.trim(),
        name: type === 'death' ? name.trim() : '',
        date: date.trim(),
        details: details.trim(),
        churchId: DEFAULT_CHURCH_ID,
        createdAt: new Date().toISOString(),
      });
      setTitle(''); setName(''); setDate(''); setDetails(''); setType('general');
      fetchAnnouncements();
      Alert.alert('Success', 'Announcement posted');
    } catch (error: any) {
      console.error('Error posting announcement:', error?.code, error?.message, error);
      Alert.alert('Error', error?.message || 'Failed to post');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    Alert.alert('Delete', 'Delete this announcement?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'announcements', id));
            fetchAnnouncements();
          } catch (error: any) {
            console.error('Error deleting announcement:', error?.code, error?.message, error);
            Alert.alert('Error', error?.message || 'Failed to delete announcement');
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
            <Text style={styles.title}>🔔 Announcements</Text>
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
          <Text style={styles.editSectionTitle}>Post New Announcement</Text>

          <View style={styles.typeRow}>
            <TouchableOpacity
              style={[styles.typeBtn, type === 'general' && styles.typeBtnSelected]}
              onPress={() => setType('general')}
              activeOpacity={0.75}
            >
              <Text style={[styles.typeBtnText, type === 'general' && styles.typeBtnTextSelected]}>
                General
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeBtn, type === 'death' && styles.typeBtnSelected]}
              onPress={() => setType('death')}
              activeOpacity={0.75}
            >
              <Text style={[styles.typeBtnText, type === 'death' && styles.typeBtnTextSelected]}>
                Obituary / Death
              </Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={styles.input}
            placeholder="Announcement Title *"
            placeholderTextColor="#8c9ba5"
            value={title}
            onChangeText={setTitle}
          />
          {type === 'death' && (
            <TextInput
              style={styles.input}
              placeholder="Deceased Person Name *"
              placeholderTextColor="#8c9ba5"
              value={name}
              onChangeText={setName}
            />
          )}
          <TextInput
            style={styles.input}
            placeholder="Date * e.g. 02 July 2026"
            placeholderTextColor="#8c9ba5"
            value={date}
            onChangeText={setDate}
          />
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Details *"
            placeholderTextColor="#8c9ba5"
            value={details}
            onChangeText={setDetails}
            multiline
            numberOfLines={4}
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
              <Text style={styles.saveText}>Post Announcement</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Announcements List */}
      {loadError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️ {loadError}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchAnnouncements}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : announcements.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No announcements posted yet</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {announcements.map((item) => (
            <View
              key={item.id}
              style={[
                styles.card,
                item.type === 'death' && styles.cardDeath,
              ]}
            >
              <View style={styles.cardTop}>
                <View
                  style={[
                    styles.badge,
                    item.type === 'death' ? styles.badgeDeath : styles.badgeGeneral,
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      item.type === 'death' ? styles.badgeTextDeath : styles.badgeTextGeneral,
                    ]}
                  >
                    {item.type === 'death' ? '🕊️ Obituary' : '📢 General'}
                  </Text>
                </View>
                <Text style={styles.cardDate}>📅 {item.date}</Text>
                {editMode && (
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDelete(item.id)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Text style={styles.cardTitle}>{item.title}</Text>
              {item.name ? (
                <Text style={styles.deceasedName}>Late: {item.name}</Text>
              ) : null}
              <Text style={styles.cardDetails}>{item.details}</Text>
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
  typeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: DarkThemeColors.surfaceElevated,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
  },
  typeBtnSelected: {
    backgroundColor: 'rgba(43, 108, 176, 0.25)',
    borderColor: DarkThemeColors.primaryLight,
  },
  typeBtnText: {
    fontSize: 13,
    color: DarkThemeColors.textSecondary,
    fontWeight: '600',
  },
  typeBtnTextSelected: {
    color: DarkThemeColors.textWhite,
    fontWeight: '700',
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
    height: 90,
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
    borderLeftWidth: 4,
    borderLeftColor: DarkThemeColors.primaryLight,
  },
  cardDeath: {
    borderLeftColor: '#94a3b8',
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeGeneral: {
    backgroundColor: 'rgba(43, 108, 176, 0.25)',
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
  },
  badgeDeath: {
    backgroundColor: 'rgba(148, 163, 184, 0.2)',
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  badgeTextGeneral: {
    color: '#93c5fd',
  },
  badgeTextDeath: {
    color: '#cbd5e1',
  },
  cardDate: {
    fontSize: 12,
    color: DarkThemeColors.textSecondary,
    flex: 1,
    textAlign: 'right',
    paddingRight: 8,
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
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: DarkThemeColors.textPrimary,
    marginBottom: 4,
  },
  deceasedName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#cbd5e1',
    marginBottom: 6,
    fontStyle: 'italic',
  },
  cardDetails: {
    fontSize: 13,
    color: DarkThemeColors.textSecondary,
    lineHeight: 19,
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
