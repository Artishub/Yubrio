import React, { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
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

/** Two colors per surface, light at the top left and dark at the bottom right. */
const surfaces: Record<ActivityType, [string, string][]> = {
  drinks: [['#FFC94D', '#F39A0A'], ['#FFFFFF', '#DDE5F5'], ['#D9E1F2', '#AEBAD6']],
  coffee: [['#6F8BFF', '#2C48DD'], ['#A9643A', '#5E2F16'], ['#DCE4F5', '#B4C0DC']],
  food: [['#FFDB6B', '#F9B21F'], ['#EFA04A', '#B96418'], ['#FF6A4B', '#D42F1B']],
  gaming: [['#A985FF', '#6D3FE0'], ['#FFD968', '#FFAE1A'], ['#FFA68F', '#F56A4A']],
  gym: [['#35D6B1', '#0A9476'], ['#FFFFFF', '#DDF7F0']],
  walk: [['#8FE05A', '#3E9A22'], ['#A9643A', '#6E3818'], ['#74CB3F', '#3E9A22']],
  custom: [['#FF9B80', '#F2583A']],
};
const activities: Record<ActivityType, (fills: string[]) => React.ReactNode> = {
  drinks: ([beer, foam, glass]) => <><Path d="M33 20h4a5.5 5.5 0 0 1 5.5 5.5v5A5.5 5.5 0 0 1 37 36h-4" fill="none" stroke={glass} strokeWidth="4.5" /><Path d="M10 15h24l-1.2 24.5A4 4 0 0 1 28.8 43.5H15.2A4 4 0 0 1 11.2 39.5Z" fill={beer} /><Path d="M16 23l.6 14M22 24v14" stroke="#FFF3CF" strokeWidth="3.2" strokeLinecap="round" opacity={0.75} /><G fill="#FFF3CF" opacity={0.8}><Circle cx="28" cy="36" r="1.5" /><Circle cx="29" cy="29" r="1.2" /></G><Path d="M8 17a6.5 6.5 0 0 1 5-9 9 9 0 0 1 17 0 6.5 6.5 0 0 1 6 9c-.6 3.6-5.5 3.6-7 .8-1.2 3.4-3 5.7-5.2 5.7s-2.8-3-4.3-4.8c-2.2 3-10.5 3.6-11.5-1.7Z" fill={foam} /><Path d="M15 10.5a6 6 0 0 1 5-4" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></>,
  coffee: ([cup, drink, steam]) => <><Path d="M17 11.5c-3-3 3-4.5 0-8M26 11.5c-3-3 3-4.5 0-8" stroke={steam} strokeWidth="3.2" strokeLinecap="round" fill="none" /><Ellipse cx="21.5" cy="42.5" rx="17" ry="3" fill={steam} /><Path d="M33.5 22.5h3.5a5.5 5.5 0 0 1 0 11h-5" fill="none" stroke={cup} strokeWidth="4.2" /><Path d="M7.5 18.5h28V29A12 12 0 0 1 23.5 41h-4A12 12 0 0 1 7.5 29Z" fill={cup} /><Ellipse cx="21.5" cy="18.5" rx="14" ry="4.2" fill="#8EA4FF" /><Ellipse cx="21.5" cy="19" rx="11.5" ry="2.9" fill={drink} /><Path d="M12 26v3a7.5 7.5 0 0 0 2.5 5.5" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" opacity={0.45} /></>,
  food: ([cheese, crust, salami]) => <><Path d="M7 15.5C17 8.5 31 8.5 41 15.5L26 42.5a2.4 2.4 0 0 1-4 0Z" fill={cheese} /><Path d="M12 24c0 3 3.5 3 3.5 0M33 26c0 3.5 3.5 3 3.5-.5" fill={cheese} stroke="#F9B21F" strokeWidth="2.5" /><Path d="M6 15C16 6 32 6 42 15" fill="none" stroke={crust} strokeWidth="7.5" strokeLinecap="round" /><Path d="M9.5 12.2C17 6.8 27 6.2 34 9" fill="none" stroke="#FFD49A" strokeWidth="2" strokeLinecap="round" opacity={0.8} /><Circle cx="18.5" cy="21.5" r="4.6" fill={salami} /><Circle cx="30" cy="22.5" r="4.6" fill={salami} /><Circle cx="24" cy="32.5" r="4" fill={salami} /><G fill="#fff" opacity={0.4}><Circle cx="17.2" cy="20" r="1.3" /><Circle cx="28.7" cy="21" r="1.3" /><Circle cx="22.9" cy="31.2" r="1.1" /></G></>,
  gaming: ([body, yellow, coral]) => <><Path d="M14 12.5h20c11 0 15 21.5 8 25.5-6 3-9-7-13-7H19c-4 0-7 10-13 7-7-4-3-25.5 8-25.5Z" fill={body} /><Path d="M9.5 19.5c1.2-2.4 3-3.6 5.5-3.6h9" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity={0.4} /><Path d="M15 18.8v8.4M10.8 23h8.4" stroke="#fff" strokeWidth="3.8" strokeLinecap="round" /><Circle cx="31" cy="20.5" r="3" fill={yellow} /><Circle cx="36.5" cy="25.5" r="3" fill={coral} /></>,
  gym: ([ball, line]) => <><Circle cx="24" cy="24" r="19.5" fill={ball} /><G fill="none" stroke={line} strokeWidth="3.2" strokeLinecap="round"><Path d="M8.5 14c9 6 9 14 0 20M39.5 14c-9 6-9 14 0 20M23.9 5.5l.2 37" /></G><Path d="M12.5 11.5A17 17 0 0 1 20 7.3" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity={0.6} /></>,
  walk: ([light, trunk, leaves]) => <><Ellipse cx="24" cy="44" rx="13" ry="2.5" fill="#2F6B1C" opacity={0.18} /><Path d="M21 27h6l1 15a1.8 1.8 0 0 1-1.8 1.9h-4.4A1.8 1.8 0 0 1 20 42Z" fill={trunk} /><Circle cx="13.5" cy="25" r="8.5" fill={leaves} /><Circle cx="34.5" cy="25" r="8.5" fill={leaves} /><Circle cx="24" cy="18" r="14.5" fill={light} /><Path d="M14.5 15.5a10.5 10.5 0 0 1 6.5-6.7" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" opacity={0.5} /></>,
  custom: ([bubble]) => <><Path d="M12 7h24a8 8 0 0 1 8 8v13a8 8 0 0 1-8 8H23l-10 8v-8h-1a8 8 0 0 1-8-8V15a8 8 0 0 1 8-8Z" fill={bubble} /><Path d="M8.5 17v-1.5a4.5 4.5 0 0 1 4.5-4.5h8" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity={0.5} /><G fill="#fff"><Circle cx="14.5" cy="22" r="3" /><Circle cx="24" cy="22" r="3" /><Circle cx="33.5" cy="22" r="3" /></G></>,
};

export function ActivityIcon({ activity, size }: { activity: ActivityType; size: number }) {
  const id = useId();
  return <Svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
    <Defs>{surfaces[activity].map(([light, dark], index) => <LinearGradient key={light} id={`${id}${index}`} x1="0.2" y1="0" x2="0.75" y2="1"><Stop offset="0" stopColor={light} /><Stop offset="1" stopColor={dark} /></LinearGradient>)}</Defs>
    {activities[activity](surfaces[activity].map((_, index) => `url(#${id}${index})`))}
  </Svg>;
}
