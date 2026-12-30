import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';

const ink = '#17120F';

const light = {
  page: '#FFFFFF', text: ink, soft: '#6A605A', line: '#EAE5E1', field: '#F6F3F0',
  /** The one main button or choice, and what stands on it. */
  main: ink, onMain: '#FFFFFF',
  /** Behind everything quieter than that. */
  quiet: '#F1EDE9', link: ink, redText: '#C6282C', free: '#2FC27F',
};
export type Colors = typeof light;
const dark: Colors = {
  page: ink, text: '#FFFFFF', soft: '#BDB3AC', line: '#38302B', field: '#27201C',
  main: '#FF6A3D', onMain: ink, quiet: '#302823', link: '#FF8A63', redText: '#FF9A9C', free: '#4FD08A',
};

/** A page or card in full color: the one thing you look at now, or a question that waits for you. The same in light and dark. */
export function openPage(color: string): Colors {
  return { page: color, text: ink, soft: 'rgba(23, 18, 15, 0.8)', line: 'rgba(23, 18, 15, 0.18)', field: '#FFFFFF', main: ink, onMain: '#FFFFFF', quiet: 'rgba(23, 18, 15, 0.11)', link: ink, redText: ink, free: ink };
}
/** A card in a list that needs nothing from you: only a touch of its color, on a light or dark page. */
export function softCard(color: string, isDark: boolean): Colors {
  return isDark ? { ...dark, page: `${color}2B`, main: color } : { ...light, page: `${color}4D`, soft: 'rgba(23, 18, 15, 0.8)' };
}

/** Everything inside takes these colors instead of the light or dark setting of the phone. */
export const PageColors = createContext<Colors | null>(null);
export function useDark() { return useColorScheme() === 'dark'; }
export function useColors() {
  const own = useContext(PageColors);
  const standard = useDark() ? dark : light;
  return own ?? standard;
}

export const fixed = { white: '#FFFFFF', ink, placeholder: '#756B65', backdrop: 'rgba(23, 18, 15, 0.55)', moreFaces: '#302823', shadow: '0px 8px 28px rgba(23, 18, 15, 0.18)' };

export const brand = '#FF6A3D';
export const freeColor = '#4FD08A';
/** A new meetup before anything is chosen. */
export const newColor = '#FFC933';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, huge: 40 };
export const radius = { field: 22, panel: 28, card: 34, sheet: 36, round: 999 };
/** Content stays readable on tablets and in a wide browser. */
export const maxWidth = 560;

// One family per weight: Android ignores fontWeight for loaded fonts.
const heavy = 'Gabarito_800ExtraBold';
export const type = {
  clock: { fontFamily: heavy, fontSize: 66, lineHeight: 72, letterSpacing: -2 },
  hero: { fontFamily: heavy, fontSize: 48, lineHeight: 50, letterSpacing: -1.2 },
  title: { fontFamily: heavy, fontSize: 34, lineHeight: 38, letterSpacing: -0.7 },
  strong: { fontFamily: heavy, fontSize: 20, lineHeight: 25, letterSpacing: -0.1 },
  button: { fontFamily: heavy, fontSize: 19, lineHeight: 24 },
  label: { fontFamily: 'Gabarito_700Bold', fontSize: 17, lineHeight: 22 },
  heading: { fontFamily: 'Figtree_700Bold', fontSize: 16, lineHeight: 21 },
  body: { fontFamily: 'Figtree_600SemiBold', fontSize: 17, lineHeight: 24 },
  small: { fontFamily: 'Figtree_500Medium', fontSize: 15, lineHeight: 20 },
};

/** Every activity has its own color, on the card and on the page of the meetup. */
export const activityColors = {
  drinks: brand, coffee: '#6FB6FF', food: '#B9A2FF', gaming: '#FFC933', gym: '#5FD6C0', walk: '#B7DD4F', custom: '#FF9CCB',
};
export type ActivityType = keyof typeof activityColors;
/** The page of a new meetup or round, by what is chosen so far. `own` are words of your own. */
export function planColor(activity?: ActivityType, own = '') { return activity ? activityColors[activity] : own.trim() ? activityColors.custom : newColor; }
export const activityChoices = ['drinks', 'coffee', 'food', 'gaming', 'gym', 'walk'] as const;
