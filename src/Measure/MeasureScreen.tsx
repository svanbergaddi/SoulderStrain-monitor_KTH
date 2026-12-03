import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Vector3 } from '@/Shared/Types';
import { PrimaryButton } from '@/Shared/Components/PrimaryButton';
import { fontSize, radius, spacing, useThemeColors } from '@/Shared/Theme';
import { COUNTDOWN_S, useMeasureViewModel } from '@/Measure/MeasureViewModel';
import { AngleChart } from '@/Shared/Components/AngleChart';
import { LIVE_WINDOW_S } from '@/Shared/ChartHelpers';

export function MeasureScreen() {
  const colors = useThemeColors();
  const {
    state,
    Process_Retry,
    Process_StartRecording,
    Process_Cancel,
    Process_StopRecording,
    Process_ExportCsv,
    Process_RetrySave,
    Process_NewRecording,
  } = useMeasureViewModel();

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

  if (state.status === 'countdown' || state.status === 'calibrating') {
    const isCountdown = state.status === 'countdown';
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        {isCountdown ? (
          <Text style={[styles.countdown, { color: colors.primary }]}>{state.countdownS}</Text>
        ) : (
          <ActivityIndicator color={colors.primary} size="large" />
        )}
        <Text style={[styles.heading, { color: colors.text }]}>Let your arm hang still at your side</Text>
        <Text style={[styles.muted, { color: state.calibrationMoved ? colors.danger : colors.textMuted }]}>
          {isCountdown
            ? 'Calibration starts when the countdown ends.'
            : state.calibrationMoved
              ? 'You moved a little. Keep still, trying again…'
              : 'Calibrating: this position becomes 0°. Recording starts by itself.'}
        </Text>
        <PrimaryButton label="Cancel" variant="secondary" onPress={Process_Cancel} />
      </View>
    );
  }

  if (state.status === 'finished' && state.summary) {
    const summary = state.summary;
    const isEmpty = summary.sampleCount === 0;
    return (
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.heading, { color: colors.text }]}>Recording finished</Text>
          <SummaryRow label="Duration" value={`${summary.durationS.toFixed(1)} s`} />
          <SummaryRow label="Samples" value={String(summary.sampleCount)} />
          <SummaryRow label="Highest angle, algorithm 1" value={`${summary.maxEwmaDeg.toFixed(0)}°`} />
          <SummaryRow label="Highest angle, algorithm 2" value={`${summary.maxFusedDeg.toFixed(0)}°`} />
        </View>
        {!isEmpty && <AngleChart points={state.chartPoints} windowS={null} />}
        {state.stoppedAutomatically && (
          <Text style={[styles.muted, { color: colors.textMuted }]}>Stopped automatically at the 30-minute limit.</Text>
        )}
        {isEmpty && (
          <Text style={[styles.muted, { color: colors.textMuted }]}>Nothing was recorded. Start a new recording.</Text>
        )}
        {state.saveStatus === 'saving' && (
          <Text style={[styles.muted, { color: colors.textMuted }]}>Saving to history…</Text>
        )}
        {state.saveStatus === 'saved' && (
          <Text style={[styles.muted, { color: colors.textMuted }]}>✓ Saved to history</Text>
        )}
        {state.saveStatus === 'failed' && (
          <>
            <Text style={[styles.muted, { color: colors.danger }]}>{state.saveError?.message}</Text>
            <PrimaryButton label="Try saving again" variant="secondary" onPress={Process_RetrySave} />
          </>
        )}
        {state.exportError && (
          <Text style={[styles.muted, { color: colors.danger }]}>{state.exportError.message}</Text>
        )}
        <PrimaryButton
          label={state.isExporting ? 'Exporting…' : 'Export CSV'}
          onPress={() => void Process_ExportCsv()}
          disabled={isEmpty || state.isExporting}
        />
        <PrimaryButton label="New recording" variant="secondary" onPress={() => void Process_NewRecording()} />
      </ScrollView>
    );
  }

  if (state.status === 'recording') {
    return (
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
        <View style={styles.angleRow}>
          <AngleCard title="Algorithm 1" subtitle="Accelerometer + EWMA" color={colors.algorithm1} degrees={state.angles?.ewmaDeg} />
          <AngleCard title="Algorithm 2" subtitle="+ gyroscope" color={colors.algorithm2} degrees={state.angles?.fusedDeg} />
        </View>
        <AngleChart points={state.chartPoints} windowS={LIVE_WINDOW_S} />
        <Text style={[styles.recordingTime, { color: colors.danger }]}>● {state.recordingElapsedS.toFixed(1)} s</Text>
        <PrimaryButton label="Stop" variant="danger" onPress={Process_StopRecording} />
      </ScrollView>
    );
  }

  // idle: sensors run, the user straps the phone on and taps Start.
  const sample = state.latestSample;
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.heading, { color: colors.text }]}>Before you start</Text>
        <Text style={[styles.label, { color: colors.textMuted }]}>
          {`1. Strap the phone firmly to your upper arm, any way round.\n2. Tap Start, then let your arm hang still.\n3. After ${COUNTDOWN_S} s and a short calibration, recording starts.`}
        </Text>
      </View>
      <PrimaryButton label="Start" onPress={Process_StartRecording} />
      <VectorCard title="Accelerometer" unit="g" vector={sample?.accelerationG} />
      <VectorCard title="Gyroscope" unit="rad/s" vector={sample?.rotationRadPerS} />
      <Text style={[styles.muted, { color: colors.textMuted }]}>{state.sampleRateHz} samples/s</Text>
    </ScrollView>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  const colors = useThemeColors();
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
    </View>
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
  label: { fontSize: fontSize.body },
  countdown: { fontSize: 72, fontWeight: '700', fontVariant: ['tabular-nums'] },
  recordingTime: { fontSize: fontSize.heading, fontWeight: '700', textAlign: 'center', fontVariant: ['tabular-nums'] },
});
