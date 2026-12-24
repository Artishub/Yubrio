import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { ActivityType, fixed } from '@/design/tokens';

const icons = {
  home: (color: string) => <><Circle cx="16" cy="16" r="7" fill={color} /><G stroke={color} strokeWidth="3.6" strokeLinecap="round"><Path d="M16 2.5v2.5M16 27v2.5M2.5 16H5M27 16h2.5M6.5 6.5l1.7 1.7M23.8 23.8l1.7 1.7M25.5 6.5l-1.7 1.7M8.2 23.8l-1.7 1.7" /></G></>,
  friends: (color: string, second: string) => <><Circle cx="11" cy="11" r="6" fill={color} /><Path d="M1.5 27c0-7 4-9.5 9.5-9.5s9.5 2.5 9.5 9.5Z" fill={color} /><Circle cx="22.5" cy="12" r="4.8" fill={second} /><Path d="M22.5 27H31c0-6-3-8.5-8.5-8.5Z" fill={second} /></>,
  plans: (color: string, second: string) => <><Rect x="3" y="5" width="26" height="24" rx="6" fill={color} /><Path d="M3 11a6 6 0 0 1 6-6h14a6 6 0 0 1 6 6v2H3Z" fill={second} /><Path d="M10 2.5v5M22 2.5v5" stroke={second} strokeWidth="3.5" strokeLinecap="round" /><Path d="M10.5 21l4 3.8 7-7.6" fill="none" stroke={fixed.white} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></>,
  plus: (color: string) => <Path d="M16 6v20M6 16h20" stroke={color} strokeWidth="5" strokeLinecap="round" />,
  minus: (color: string) => <Path d="M6 16h20" stroke={color} strokeWidth="5" strokeLinecap="round" />,
  check: (color: string) => <Path d="M7 17 13.5 23.5 25 10" stroke={color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  close: (color: string) => <Path d="M8 8 24 24M24 8 8 24" stroke={color} strokeWidth="4" strokeLinecap="round" />,
  back: (color: string) => <Path d="M20 6 10 16 20 26" stroke={color} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  forward: (color: string) => <Path d="M12 6 22 16 12 26" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  send: (color: string) => <Path d="M5 16 27 5 20 27 15.5 18.5Z" fill={color} />,
  shuffle: (color: string, second: string) => <><Rect x="4" y="4" width="24" height="24" rx="7" fill={color} /><G fill={second}><Circle cx="11" cy="11" r="2.5" /><Circle cx="21" cy="11" r="2.5" /><Circle cx="16" cy="16" r="2.5" /><Circle cx="11" cy="21" r="2.5" /><Circle cx="21" cy="21" r="2.5" /></G></>,
};
export type IconName = keyof typeof icons;

export function Icon({ name, size, color, second = fixed.white }: { name: IconName; size: number; color: string; second?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>{icons[name](color, second)}</Svg>;
}

const activities: Record<ActivityType, React.ReactNode> = {
  drinks: <><Path d="M32 18h5a6 6 0 0 1 6 6v7a6 6 0 0 1-6 6h-5" fill="none" stroke="#C9D3EA" strokeWidth="4.5" /><Rect x="10" y="14" width="24" height="29" rx="5" fill="#FFB01F" /><Path d="M17 23v13M27 23v13" stroke="#FFD67A" strokeWidth="4" strokeLinecap="round" /><Path d="M8 17a7 7 0 0 1 6-9 9 9 0 0 1 16 0 7 7 0 0 1 6 9c0 4-6 4-7 1-2 4-7 4-8 0-1 4-13 4-13-1Z" fill="#fff" stroke="#E3E8F4" strokeWidth="2" /></>,
  coffee: <><Path d="M33 22h4a6 6 0 0 1 0 12h-5" fill="none" stroke="#3B5BFF" strokeWidth="4.5" /><Path d="M8 18h27v12a11 11 0 0 1-11 11h-5A11 11 0 0 1 8 30Z" fill="#3B5BFF" /><Rect x="8" y="16" width="27" height="6" rx="3" fill="#8A4B25" /><Path d="M16 11c-3-3 3-4 0-8M26 11c-3-3 3-4 0-8" stroke="#B9C2DD" strokeWidth="3.5" strokeLinecap="round" fill="none" /></>,
  food: <><Path d="M24 44 6 14C16 6 32 6 42 14Z" fill="#FFC93C" /><Path d="M5 15C15 6 33 6 43 15" fill="none" stroke="#D9822B" strokeWidth="7" strokeLinecap="round" /><Circle cx="19" cy="21" r="4.5" fill="#F0452B" /><Circle cx="30" cy="22" r="4.5" fill="#F0452B" /><Circle cx="24" cy="32" r="4" fill="#F0452B" /></>,
  gaming: <><Path d="M14 13h20c11 0 15 21 8 25-6 3-9-7-13-7H19c-4 0-7 10-13 7-7-4-3-25 8-25Z" fill="#8B5CF6" /><Path d="M15 18v9M10.5 22.5h9" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /><Circle cx="31" cy="20" r="2.7" fill="#FFC93C" /><Circle cx="36" cy="25" r="2.7" fill="#FF8E72" /></>,
  gym: <><Circle cx="24" cy="24" r="19" fill="#12B894" /><Path d="M8 14c9 6 9 14 0 20M40 14c-9 6-9 14 0 20" fill="none" stroke="#fff" strokeWidth="3.5" /><Path d="M24 5v38" stroke="#fff" strokeWidth="3.5" /></>,
  walk: <><Rect x="20.5" y="28" width="7" height="17" rx="3" fill="#8A4B25" /><Circle cx="24" cy="18" r="14.5" fill="#5DBB2F" /><Circle cx="13" cy="25" r="8.5" fill="#5DBB2F" /><Circle cx="35" cy="25" r="8.5" fill="#5DBB2F" /><Circle cx="19" cy="14" r="4.5" fill="#8ADB5C" /></>,
  custom: <><Path d="M12 7h24a8 8 0 0 1 8 8v13a8 8 0 0 1-8 8H23l-10 8v-8h-1a8 8 0 0 1-8-8V15a8 8 0 0 1 8-8Z" fill="#FF7A5C" /><G fill="#fff"><Circle cx="14.5" cy="21.5" r="3" /><Circle cx="24" cy="21.5" r="3" /><Circle cx="33.5" cy="21.5" r="3" /></G></>,
};

export function ActivityIcon({ activity, size }: { activity: ActivityType; size: number }) {
  return <Svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>{activities[activity]}</Svg>;
}
