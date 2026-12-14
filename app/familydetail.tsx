import { useLocalSearchParams } from 'expo-router';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DarkThemeColors } from '../constants/theme';
import { db } from '../firebaseConfig';
import { sortMembers } from '../utils/sort';

export default function FamilyDetailScreen() {
  const { familyId } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const [family, setFamily] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFamily();
  }, []);

  async function fetchFamily() {
    try {
      const rawId = Array.isArray(familyId) ? familyId[0] : familyId;
      if (!rawId) {
        setLoading(false);
        return;
      }
      const id = rawId;
      const docRef = doc(db, 'families', id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setFamily({ id: docSnap.id, ...docSnap.data() });
      }

      const membersQuery = query(
        collection(db, 'members'),
        where('familyId', '==', id)
      );

      const membersSnapshot = await getDocs(membersQuery);

      const membersData = membersSnapshot.docs.map(d => ({
        id: d.id,
        ...d.data(),
      }));
      setMembers(sortMembers(membersData));

    } catch (error) {
      console.log('Error:', error);
    } finally {
      setLoading(false);
    }
  }

  async function callPhone(phone: string) {
    if (!phone) {
      Alert.alert('No Number', 'No phone number is available.');
      return;
    }
    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    const url = `tel:${cleanPhone}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Phone Call', `Direct phone dialer is unavailable on this device.\n\nPhone: ${phone}`);
      }
    } catch {
      Alert.alert('Phone Call', `Unable to make phone call to ${phone}`);
    }
  }

  async function sendEmail(email: string) {
    if (!email) {
      Alert.alert('No Email', 'No email address is available.');
      return;
    }
    const url = `mailto:${email.trim()}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Email', `No mail app is available on this device.\n\nEmail: ${email}`);
      }
    } catch {
      Alert.alert('Email', `Unable to open email client for ${email}`);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={DarkThemeColors.primaryLight} />
      </View>
    );
  }

  if (!family) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>Family details not found</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 52 }]}>
        {family.photoUrl ? (
          <Image
            source={{ uri: family.photoUrl }}
            style={styles.photo}
          />
        ) : (
          <View style={styles.photoPlaceholder}>
            <Text style={styles.photoEmoji}>👨‍👩‍👧</Text>
          </View>
        )}
        <Text style={styles.houseName}>{family.houseName || family.familyName}</Text>
        <Text style={styles.familyName}>{family.familyName}</Text>
        {family.wardName ? (
          <Text style={styles.locationTag}>
            {family.wardName} {family.unitName ? `— ${family.unitName}` : ''}
          </Text>
        ) : null}
      </View>

      {/* Contact Details */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact Details</Text>
        <View style={styles.contactCard}>
          {family.phone1 ? (
            <TouchableOpacity
              style={styles.contactRow}
              onPress={() => callPhone(family.phone1)}
              activeOpacity={0.7}
            >
              <Text style={styles.contactLabel}>📞 Primary Phone</Text>
              <Text style={styles.contactValueAction}>{family.phone1}</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.contactRow}>
              <Text style={styles.contactLabel}>📞 Primary Phone</Text>
              <Text style={styles.contactValue}>Not provided</Text>
            </View>
          )}

          {family.phone2 ? (
            <TouchableOpacity
              style={styles.contactRow}
              onPress={() => callPhone(family.phone2)}
              activeOpacity={0.7}
            >
              <Text style={styles.contactLabel}>📞 Alternate Phone</Text>
              <Text style={styles.contactValueAction}>{family.phone2}</Text>
            </TouchableOpacity>
          ) : null}

          {family.email ? (
            <TouchableOpacity
              style={styles.contactRow}
              onPress={() => sendEmail(family.email)}
              activeOpacity={0.7}
            >
              <Text style={styles.contactLabel}>✉️ Email</Text>
              <Text style={styles.contactValueAction}>{family.email}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Members Table */}
      {members.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Family Members ({members.length})</Text>
          <View style={styles.tableCard}>
            <ScrollView horizontal showsHorizontalScrollIndicator={true}>
              <View>
                <View style={styles.tableHeader}>
                  <Text style={[styles.tableHeaderCell, styles.nameCol]}>Full Name</Text>
                  <Text style={[styles.tableHeaderCell, styles.smallCol]}>Baptism Name</Text>
                  <Text style={[styles.tableHeaderCell, styles.smallCol]}>Role</Text>
                  <Text style={[styles.tableHeaderCell, styles.medCol]}>Occupation</Text>
                  <Text style={[styles.tableHeaderCell, styles.smallCol]}>Date of Birth</Text>
                  <Text style={[styles.tableHeaderCell, styles.smallCol]}>Marriage Date</Text>
                </View>
                {members.map((member: any, index: number) => (
                  <View
                    key={member.id}
                    style={[styles.tableRow, index % 2 === 0 ? styles.rowEven : styles.rowOdd]}
                  >
                    <Text style={[styles.tableCell, styles.nameCol]}>{member.fullName}</Text>
                    <Text style={[styles.tableCell, styles.smallCol]}>{member.baptismName || '-'}</Text>
                    <Text style={[styles.tableCell, styles.smallCol]}>{member.role || 'Member'}</Text>
                    <Text style={[styles.tableCell, styles.medCol]}>{member.occupation || '-'}</Text>
                    <Text style={[styles.tableCell, styles.smallCol]}>{member.dob || '-'}</Text>
                    <Text style={[styles.tableCell, styles.smallCol]}>{member.marriageDate || '-'}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: DarkThemeColors.background,
  },
  header: {
    backgroundColor: '#0a1628',
    paddingBottom: 26,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: DarkThemeColors.surfaceBorder,
  },
  photoPlaceholder: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: DarkThemeColors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: DarkThemeColors.primary,
    marginBottom: 12,
  },
  photo: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: DarkThemeColors.primaryLight,
    marginBottom: 12,
  },
  photoEmoji: {
    fontSize: 40,
  },
  houseName: {
    color: DarkThemeColors.textWhite,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  familyName: {
    color: '#93c5fd',
    fontSize: 15,
    marginTop: 4,
    textAlign: 'center',
  },
  locationTag: {
    color: '#dbeafe',
    fontSize: 12,
    marginTop: 6,
    backgroundColor: 'rgba(43, 108, 176, 0.3)',
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: DarkThemeColors.textPrimary,
    marginBottom: 10,
    letterSpacing: 0.2,
  },
  contactCard: {
    backgroundColor: DarkThemeColors.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  contactRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: DarkThemeColors.surfaceBorder,
  },
  contactLabel: {
    fontSize: 14,
    color: DarkThemeColors.textSecondary,
    fontWeight: '600',
  },
  contactValue: {
    fontSize: 14,
    color: DarkThemeColors.textMuted,
  },
  contactValueAction: {
    fontSize: 14,
    color: DarkThemeColors.primaryLight,
    fontWeight: '700',
  },
  tableCard: {
    backgroundColor: DarkThemeColors.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: DarkThemeColors.surfaceElevated,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 2,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
  },
  tableHeaderCell: {
    color: DarkThemeColors.textWhite,
    fontWeight: '700',
    fontSize: 12,
    paddingHorizontal: 10,
    textAlign: 'center',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderRadius: 6,
    marginBottom: 2,
  },
  rowEven: {
    backgroundColor: DarkThemeColors.surface,
  },
  rowOdd: {
    backgroundColor: DarkThemeColors.surfaceElevated,
  },
  tableCell: {
    fontSize: 13,
    color: DarkThemeColors.textPrimary,
    paddingHorizontal: 10,
    textAlign: 'center',
  },
  nameCol: {
    width: 150,
  },
  smallCol: {
    width: 110,
  },
  medCol: {
    width: 150,
  },
  emptyText: {
    color: DarkThemeColors.textMuted,
    fontSize: 15,
  },
});
