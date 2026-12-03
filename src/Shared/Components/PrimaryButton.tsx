import { Pressable, StyleSheet, Text } from 'react-native';
import { fontSize, radius, spacing, useThemeColors } from '@/Shared/Theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
};

export function PrimaryButton({ label, onPress, variant = 'primary', disabled = false }: Props) {
  const colors = useThemeColors();
  const background = { primary: colors.primary, secondary: colors.surface, danger: colors.danger }[variant];
  const border = variant === 'secondary' ? colors.border : background;
  const textColor = variant === 'secondary' ? colors.text : colors.onPrimary;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: background,
          borderColor: border,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <Text style={[styles.label, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
  },
  label: { fontSize: fontSize.body, fontWeight: '600' },
});
