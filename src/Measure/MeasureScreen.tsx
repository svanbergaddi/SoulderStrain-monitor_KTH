import { StyleSheet, Text, View } from 'react-native';
import { fontSize, spacing, useThemeColors } from '@/Shared/Theme';

// Placeholder: milestone 2 shows live sensor data here.
export function MeasureScreen() {
  const colors = useThemeColors();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.text, { color: colors.textMuted }]}>Measurement comes in milestone 2.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.lg, justifyContent: 'center', alignItems: 'center' },
  text: { fontSize: fontSize.body },
});
