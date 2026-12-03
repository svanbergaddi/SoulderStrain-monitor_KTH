import { StyleSheet, Text, View } from 'react-native';
import { fontSize, spacing, useThemeColors } from '@/Shared/Theme';

// Placeholder: milestone 6 lists saved recordings here.
export function HistoryScreen() {
  const colors = useThemeColors();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.text, { color: colors.textMuted }]}>No recordings yet.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.lg, justifyContent: 'center', alignItems: 'center' },
  text: { fontSize: fontSize.body },
});
