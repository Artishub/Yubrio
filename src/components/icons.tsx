import React from 'react';
import { Image } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { things } from '@/design/pictures';
import { ActivityType } from '@/design/tokens';

const lines = {
  plus: 'M16 6v20M6 16h20', minus: 'M6 16h20', check: 'M7 17 13.5 23.5 25 10', close: 'M8 8 24 24M24 8 8 24', back: 'M20 6 10 16 20 26', forward: 'M12 6 22 16 12 26', send: 'M16 27V6M7 14.5 16 5.5 25 14.5',
};
export type IconName = keyof typeof lines;

export function Icon({ name, size, color }: { name: IconName; size: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 32 32" aria-hidden><Path d={lines[name]} stroke={color} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>;
}

export function ActivityIcon({ activity, size }: { activity: ActivityType; size: number }) {
  return <Image aria-hidden source={things[activity]} style={{ width: size, height: size }} />;
}
