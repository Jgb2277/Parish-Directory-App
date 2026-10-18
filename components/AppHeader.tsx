import { ImageBackground, StyleSheet, Text, View } from 'react-native';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  rightComponent?: React.ReactNode;
}

export function AppHeader({ title, subtitle, rightComponent }: AppHeaderProps) {
  return (
    <ImageBackground
      source={require('../assets/images/header.png')}
      style={styles.header}
      imageStyle={styles.headerImage}
      resizeMode="cover"
    >
      <View style={styles.textContainer}>
        <Text style={styles.title}>{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {rightComponent && (
        <View style={styles.rightContainer}>
          {rightComponent}
        </View>
      )}
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: 25,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  headerImage: {
    resizeMode: 'cover',
  },
  textContainer: { flex: 1 },
  title: {
    color: 'white',
    fontSize: 22,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#cce0ff',
    fontSize: 13,
    marginTop: 4,
  },
  rightContainer: { marginLeft: 16 },
});