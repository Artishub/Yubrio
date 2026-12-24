import { useColorScheme } from 'react-native';

const light = {
  page: '#FFFFFF', text: '#23263A', soft: '#5F6580', line: '#E4E8F3', field: '#F3F6FD',
  blue: '#3B5BFF', blueEdge: '#2740C9', blueText: '#3150F0', bluePale: '#E9EDFF',
  green: '#127C46', greenEdge: '#0B5A32', redText: '#C6282C', free: '#1FB27A',
  waveBack: '#A5DAFF', waveFront: '#5DB7F8', sand: '#FFE3A6', bar: '#5DB7F8', icon: '#AEB5CC', iconSecond: '#CDD3E3',
};
export type Colors = typeof light;
const dark: Colors = {
  page: '#141829', text: '#F1F3FB', soft: '#AAB1CD', line: '#2F3653', field: '#1D2338',
  blue: '#3B5BFF', blueEdge: '#2740C9', blueText: '#A3B4FF', bluePale: '#28335F',
  green: '#127C46', greenEdge: '#0B5A32', redText: '#FF9A9C', free: '#1FB27A',
  waveBack: '#2B4C8C', waveFront: '#1D3568', sand: '#6A5638', bar: '#6E93E6', icon: '#6B7396', iconSecond: '#4A5174',
};

/** Follows the light or dark setting of the phone. */
export function useDark() { return useColorScheme() === 'dark'; }
export function useColors() { return useDark() ? dark : light; }

/** The same in light and dark. */
export const fixed = {
  white: '#FFFFFF', ink: '#23263A', inkSoft: '#4E546E', night: '#1C2A5E', wordmark: '#173A8C', whiteEdge: 'rgba(0, 0, 0, 0.18)', glass: 'rgba(255, 255, 255, 0.14)',
  backdrop: 'rgba(13, 20, 48, 0.5)', sun: '#FFAE1A', sunlight: '#FFD76A', moon: '#FFF1C9', coral: '#FF7A5C', treeGreen: '#1FB27A', treeGreenDark: '#0F7F54',
  celebrate: '#12805A', sent: '#3B5BFF', confetti: ['#FFC93C', '#FFFFFF', '#FF7A5C', '#7FE3C4', '#FFB3D0'],
};

/** Yubi's sky, by time of day. */
export const sky = {
  day: { top: '#D6F0FF', bottom: '#F1FAFF' },
  morning: { top: '#FFD9C4', bottom: '#FFF1DC' },
  night: { top: '#1C2A5E', bottom: '#3C5AA6' },
  dark: { top: '#0E1430', bottom: '#24376F' },
};
export const nightWaves = { back: '#4B78CF', front: '#2F56A8' };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, huge: 40 };
export const radius = { button: 18, field: 18, card: 24, sheet: 32, stage: 36 };
/** Content stays readable on tablets and in a wide browser. */
export const maxWidth = 560;

// One family per weight: Android ignores fontWeight for loaded fonts.
export const type = {
  huge: { fontFamily: 'Nunito_800ExtraBold', fontSize: 48, lineHeight: 56 },
  celebrate: { fontFamily: 'Nunito_800ExtraBold', fontSize: 35, lineHeight: 41 },
  title: { fontFamily: 'Nunito_800ExtraBold', fontSize: 29, lineHeight: 35 },
  strong: { fontFamily: 'Nunito_700Bold', fontSize: 18, lineHeight: 24 },
  heading: { fontFamily: 'Nunito_700Bold', fontSize: 17, lineHeight: 23 },
  button: { fontFamily: 'Nunito_800ExtraBold', fontSize: 18, lineHeight: 23 },
  body: { fontFamily: 'Nunito_600SemiBold', fontSize: 17, lineHeight: 24 },
  small: { fontFamily: 'Nunito_600SemiBold', fontSize: 15, lineHeight: 20 },
  tab: { fontFamily: 'Nunito_700Bold', fontSize: 13, lineHeight: 17 },
};

/** The pale color behind each activity in light mode. */
export const activityColors = {
  drinks: '#FFF3D6', coffee: '#E8EEFF', food: '#FFE9E2', gaming: '#F0E8FF', gym: '#DFF7F0', walk: '#E6F6D8', custom: '#FFEDE8',
};
export type ActivityType = keyof typeof activityColors;
export const activityChoices = ['drinks', 'coffee', 'food', 'gaming', 'gym', 'walk'] as const;
