import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import type { SavedRecordingInfo } from '@/Shared/Types';
import { PrimaryButton } from '@/Shared/Components/PrimaryButton';
import { fontSize, radius, spacing, useThemeColors } from '@/Shared/Theme';
import { Format_DateTime, Format_Duration } from '@/Shared/RecordingHelpers';
import { useHistoryViewModel } from '@/History/HistoryViewModel';

export function HistoryScreen() {
  const colors = useThemeColors();
  const { state, Process_LoadRecordings, Process_ExportRecording, Process_DeleteRecording } = useHistoryViewModel();

  if (state.status === 'loading') {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
        <Text style={[styles.muted, { color: colors.textMuted }]}>Loading recordings…</Text>
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={[styles.heading, { color: colors.danger }]}>Could not load the history</Text>
        <Text style={[styles.muted, { color: colors.textMuted }]}>{state.error?.message}</Text>
        <PrimaryButton label="Try again" onPress={() => void Process_LoadRecordings()} />
      </View>
    );
  }

  if (state.recordings.length === 0) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={[styles.heading, { color: colors.text }]}>No recordings yet</Text>
        <Text style={[styles.muted, { color: colors.textMuted }]}>
          Recordings are saved here by themselves when you stop a measurement.
        </Text>
      </View>
    );
  }

  // Asking before deleting is the View's job; the ViewModel only deletes.
  const confirmDelete = (info: SavedRecordingInfo) =>
    Alert.alert('Delete recording?', `${Format_DateTime(info.startedAtIso)} will be deleted from the phone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void Process_DeleteRecording(info) },
    ]);

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.list}
      data={state.recordings}
      keyExtractor={(info) => String(info.id)}
      ListHeaderComponent={
        state.actionError ? (
          <Text style={[styles.muted, { color: colors.danger }]}>{state.actionError.message}</Text>
        ) : undefined
      }
      renderItem={({ item }) => (
        <RecordingCard
          info={item}
          isBusy={state.busyId === item.id}
          isDisabled={state.busyId !== null}
          onExport={() => void Process_ExportRecording(item)}
          onDelete={() => confirmDelete(item)}
        />
      )}
    />
  );
}

type CardProps = {
  info: SavedRecordingInfo;
  isBusy: boolean;
  isDisabled: boolean;
  onExport: () => void;
  onDelete: () => void;
};

function RecordingCard({ info, isBusy, isDisabled, onExport, onDelete }: CardProps) {
  const colors = useThemeColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.heading, { color: colors.text }]}>{Format_DateTime(info.startedAtIso)}</Text>
      <Text style={[styles.label, { color: colors.textMuted }]}>
        {`${Format_Duration(info.durationS)} · ${info.sampleCount} samples · ${info.source === 'phone' ? 'Phone' : 'Movesense'}`}
      </Text>
      <Text style={[styles.label, { color: colors.textMuted }]}>
        {'Highest angle: '}
        <Text style={{ color: colors.algorithm1 }}>{`${info.maxEwmaDeg.toFixed(0)}° (alg. 1)`}</Text>
        {' · '}
        <Text style={{ color: colors.algorithm2 }}>{`${info.maxFusedDeg.toFixed(0)}° (alg. 2)`}</Text>
      </Text>
      <View style={styles.buttonRow}>
        <View style={styles.button}>
          <PrimaryButton label={isBusy ? 'Working…' : 'Export CSV'} onPress={onExport} disabled={isDisabled} />
        </View>
        <View style={styles.button}>
          <PrimaryButton label="Delete" variant="secondary" onPress={onDelete} disabled={isDisabled} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md },
  centered: { flex: 1, padding: spacing.lg, gap: spacing.md, justifyContent: 'center', alignItems: 'center' },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm },
  heading: { fontSize: fontSize.heading, fontWeight: '600' },
  label: { fontSize: fontSize.body },
  muted: { fontSize: fontSize.body, textAlign: 'center' },
  buttonRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs },
  button: { flex: 1 },
});
