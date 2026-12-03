import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/Shared/Components/PrimaryButton';
import { fontSize, spacing, useThemeColors } from '@/Shared/Theme';

export function HomeScreen() {
  const colors = useThemeColors();
  const router = useRouter();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Arm Elevation</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Strap the phone to your upper arm, then raise the arm from your side (0°) to horizontal (90°).
        </Text>
      </View>
      <View style={styles.actions}>
        <PrimaryButton label="Start measurement" onPress={() => router.push('/measure')} />
        <PrimaryButton label="History" variant="secondary" onPress={() => router.push('/history')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.lg, justifyContent: 'space-between' },
  header: { gap: spacing.sm, marginTop: spacing.xl },
  title: { fontSize: fontSize.title, fontWeight: '700' },
  subtitle: { fontSize: fontSize.body, lineHeight: 22 },
  actions: { gap: spacing.md, marginBottom: spacing.xl },
});
