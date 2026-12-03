import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Vector3 } from '@/Shared/Types';
import { PrimaryButton } from '@/Shared/Components/PrimaryButton';
import { fontSize, radius, spacing, useThemeColors } from '@/Shared/Theme';
import { useMeasureViewModel } from '@/Measure/MeasureViewModel';

export function MeasureScreen() {
  const colors = useThemeColors();
  const { state, Process_Retry, Process_Calibrate } = useMeasureViewModel();

  if (state.status === 'checking') {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
        <Text style={[styles.muted, { color: colors.textMuted }]}>Starting the motion sensors…</Text>
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={[styles.heading, { color: colors.danger }]}>Sensors not available</Text>
        <Text style={[styles.muted, { color: colors.textMuted }]}>{state.error?.message}</Text>
        <PrimaryButton label="Try again" onPress={Process_Retry} />
      </View>
    );
  }

  if (state.status === 'calibrating') {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
        <Text style={[styles.heading, { color: colors.text }]}>Hold your arm still at your side</Text>
        <Text style={[styles.muted, { color: state.calibrationMoved ? colors.danger : colors.textMuted }]}>
          {state.calibrationMoved
            ? 'You moved a little. Keep still, trying again…'
            : 'Calibrating: this position becomes 0°.'}
        </Text>
      </View>
    );
  }

  const sample = state.latestSample;
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <View style={styles.angleRow}>
        <AngleCard title="Algorithm 1" subtitle="Accelerometer + EWMA" color={colors.algorithm1} degrees={state.angles?.ewmaDeg} />
        <AngleCard title="Algorithm 2" subtitle="+ gyroscope" color={colors.algorithm2} degrees={state.angles?.fusedDeg} />
      </View>
      <VectorCard title="Accelerometer" unit="g" vector={sample?.accelerationG} />
      <VectorCard title="Gyroscope" unit="rad/s" vector={sample?.rotationRadPerS} />
      <Text style={[styles.muted, { color: colors.textMuted }]}>{state.sampleRateHz} samples/s</Text>
      <PrimaryButton label="Recalibrate" variant="secondary" onPress={Process_Calibrate} />
    </ScrollView>
  );
}

function AngleCard({ title, subtitle, color, degrees }: { title: string; subtitle: string; color: string; degrees?: number }) {
  const colors = useThemeColors();
  return (
    <View style={[styles.card, styles.angleCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.angleTitle, { color }]}>{title}</Text>
      <Text style={[styles.angleValue, { color: colors.text }]}>{degrees === undefined ? '–' : `${degrees.toFixed(0)}°`}</Text>
      <Text style={[styles.small, { color: colors.textMuted }]}>{subtitle}</Text>
    </View>
  );
}

function VectorCard({ title, unit, vector }: { title: string; unit: string; vector?: Vector3 }) {
  const colors = useThemeColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.heading, { color: colors.text }]}>
        {title} <Text style={{ color: colors.textMuted }}>({unit})</Text>
      </Text>
      {(['x', 'y', 'z'] as const).map((axis) => (
        <View key={axis} style={styles.row}>
          <Text style={[styles.axis, { color: colors.textMuted }]}>{axis}</Text>
          <Text style={[styles.value, { color: colors.text }]}>{vector ? vector[axis].toFixed(3) : '–'}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  angleRow: { flexDirection: 'row', gap: spacing.md },
  angleCard: { flex: 1, alignItems: 'center' },
  angleTitle: { fontSize: fontSize.body, fontWeight: '700' },
  angleValue: { fontSize: 48, fontWeight: '700', fontVariant: ['tabular-nums'] },
  small: { fontSize: fontSize.small },
  centered: { flex: 1, padding: spacing.lg, gap: spacing.md, justifyContent: 'center', alignItems: 'center' },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm },
  heading: { fontSize: fontSize.heading, fontWeight: '600' },
  muted: { fontSize: fontSize.body, textAlign: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  axis: { fontSize: fontSize.body, fontWeight: '600' },
  value: { fontSize: fontSize.body, fontVariant: ['tabular-nums'] },
});
