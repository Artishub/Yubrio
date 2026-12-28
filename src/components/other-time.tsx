import React, { useState } from 'react';
import { Sheet } from '@/components/sheet';
import { TimeDial } from '@/components/time-dial';
import { Button, Chip, Chips, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { clock, day } from '@/utils/when';

/** One of the given days, counted from today, and any half hour. */
export function OtherTime({ title, opened, soonest, first, days, take, isOff, onClose, onTake, children }: { title: string; opened: number; soonest: number; first: number; days: number[]; take: (when: string) => string; isOff?: (time: number) => boolean; onClose: () => void; onTake: (time: number) => void; children?: React.ReactNode }) {
  const [value, setValue] = useState(first);
  const at = (index: number, hours: number) => { const date = new Date(opened); date.setDate(date.getDate() + index); return date.setHours(hours, 0, 0, 0); };
  const sameDay = (index: number) => new Date(at(index, 0)).toDateString() === new Date(value).toDateString();
  const lastToday = new Date(opened).setHours(23, 30, 0, 0);
  return <Sheet onClose={onClose} footer={<Button label={take(`${day(value, opened)} ${clock(value)}`)} disabled={isOff?.(value)} onPress={() => onTake(value)} />}>
    <YText kind="title">{title}</YText>
    <Chips>{days.filter((index) => index || soonest < lastToday).map((index) => <Chip key={index} label={day(at(index, 12), opened)} selected={sameDay(index)} onPress={() => { const next = new Date(value); setValue(Math.max(index ? 0 : soonest, new Date(at(index, 0)).setHours(next.getHours(), next.getMinutes(), 0, 0))); }} />)}</Chips>
    <TimeDial label={copy.create.time} value={value} min={sameDay(0) ? soonest : new Date(value).setHours(6, 0, 0, 0)} max={new Date(value).setHours(23, 30, 0, 0)} onChange={setValue} />
    {children}
  </Sheet>;
}
