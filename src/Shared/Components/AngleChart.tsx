import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { Calc_ChartRange, Format_SvgPath, type ChartPoint } from '@/Shared/ChartHelpers';
import { fontSize, radius, spacing, useThemeColors } from '@/Shared/Theme';

type Props = {
  points: ChartPoint[];
  /** Seconds shown while recording (scrolling window); null shows the whole recording. */
  windowS: number | null;
  height?: number;
};

const AXIS_LABEL_WIDTH = 34;
const AXIS_LABEL_HEIGHT = 18;
/** Room above the top grid line so its label isn't cut off. */
const PLOT_TOP = 8;

/** Line chart of both algorithms over time. Only draws: all maths is in ChartHelpers. */
export function AngleChart({ points, windowS, height = 200 }: Props) {
  const colors = useThemeColors();
  const [width, setWidth] = useState(0);

  const plotWidth = Math.max(width - AXIS_LABEL_WIDTH, 0);
  const plotHeight = height - AXIS_LABEL_HEIGHT - PLOT_TOP;
  const range = Calc_ChartRange(points, windowS);
  const gridDegs = Array.from({ length: range.maxDeg / 30 + 1 }, (_, i) => i * 30);
  const toY = (deg: number) => PLOT_TOP + plotHeight - (deg / range.maxDeg) * plotHeight;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && (
          <Svg width={width} height={height}>
            {gridDegs.map((deg) => (
              <Line
                key={deg}
                x1={AXIS_LABEL_WIDTH}
                x2={width}
                y1={toY(deg)}
                y2={toY(deg)}
                stroke={deg === 90 ? colors.textMuted : colors.border}
                strokeDasharray={deg === 90 ? '4 4' : undefined}
                strokeWidth={1}
              />
            ))}
            {gridDegs.map((deg) => (
              <SvgText key={`label-${deg}`} x={AXIS_LABEL_WIDTH - 6} y={toY(deg) + 4} fontSize={11} fill={colors.textMuted} textAnchor="end">
                {`${deg}°`}
              </SvgText>
            ))}
            <Path
              d={Format_SvgPath(points, (p) => p.ewmaDeg, range, plotWidth, plotHeight)}
              transform={`translate(${AXIS_LABEL_WIDTH}, ${PLOT_TOP})`}
              stroke={colors.algorithm1}
              strokeWidth={2}
              fill="none"
            />
            <Path
              d={Format_SvgPath(points, (p) => p.fusedDeg, range, plotWidth, plotHeight)}
              transform={`translate(${AXIS_LABEL_WIDTH}, ${PLOT_TOP})`}
              stroke={colors.algorithm2}
              strokeWidth={2}
              fill="none"
            />
            <SvgText x={AXIS_LABEL_WIDTH} y={height - 4} fontSize={11} fill={colors.textMuted}>
              {`${range.fromS.toFixed(0)} s`}
            </SvgText>
            <SvgText x={width} y={height - 4} fontSize={11} fill={colors.textMuted} textAnchor="end">
              {`${range.toS.toFixed(0)} s`}
            </SvgText>
          </Svg>
        )}
      </View>
      <View style={styles.legend}>
        <LegendItem color={colors.algorithm1} label="Algorithm 1 (EWMA)" />
        <LegendItem color={colors.algorithm2} label="Algorithm 2 (+ gyro)" />
      </View>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  const colors = useThemeColors();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendSwatch, { backgroundColor: color }]} />
      <Text style={[styles.legendText, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendSwatch: { width: 14, height: 3, borderRadius: 2 },
  legendText: { fontSize: fontSize.small },
});
