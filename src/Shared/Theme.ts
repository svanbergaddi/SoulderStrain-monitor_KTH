import { useColorScheme } from 'react-native';

// All colours and spacing live here, so screens never hard-code a colour.
const lightColors = {
  background: '#F6F7F9',
  surface: '#FFFFFF',
  text: '#12161C',
  textMuted: '#5B6573',
  primary: '#1F6FEB',
  onPrimary: '#FFFFFF',
  border: '#E1E5EB',
  danger: '#C62828',
  algorithm1: '#1F6FEB',
  algorithm2: '#E8590C',
};

const darkColors: typeof lightColors = {
  background: '#0E1116',
  surface: '#171B22',
  text: '#EEF1F5',
  textMuted: '#98A2B0',
  primary: '#4C8DFF',
  onPrimary: '#0E1116',
  border: '#2A303A',
  danger: '#FF6B6B',
  algorithm1: '#4C8DFF',
  algorithm2: '#FF8C42',
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = { md: 12, lg: 16 };
export const fontSize = { body: 16, small: 13, title: 28, heading: 20 };

export type ThemeColors = typeof lightColors;

export function useThemeColors(): ThemeColors {
  return useColorScheme() === 'dark' ? darkColors : lightColors;
}
