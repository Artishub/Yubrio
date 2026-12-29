import React, { useState } from 'react';
import { Sheet } from '@/components/sheet';
import { TimeDial } from '@/components/time-dial';
import { Button, Chip, Chips, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { nextQuarter } from '@/lib/validation/rules';
import { clock, day } from '@/utils/when';

/** One of the given days, counted from today, and any time from `min` on. */
export function OtherTime({ title, opened, min, first, days, take, isOff, onClose, onTake, children }: { title: string; opened: number; min: number; first: number; days: number[]; take: (when: string) => string; isOff?: (time: number) => boolean; onClose: () => void; onTake: (time: number) => void; children?: React.ReactNode }) {
  const [value, setValue] = useState(first);
  const at = (index: number, hours: number) => { const date = new Date(opened); date.setDate(date.getDate() + index); return date.setHours(hours, 0, 0, 0); };
  const sameDay = (index: number) => new Date(at(index, 0)).toDateString() === new Date(value).toDateString();
  const soonest = nextQuarter(new Date(min));
  return <Sheet onClose={onClose} footer={<Button label={take(`${day(value, opened)} ${clock(value)}`)} disabled={isOff?.(value)} onPress={() => onTake(value)} />}>
    <YText kind="title">{title}</YText>
    <Chips>{days.filter((index) => index || soonest < at(1, 0)).map((index) => <Chip key={index} label={day(at(index, 12), opened)} selected={sameDay(index)} onPress={() => { const next = new Date(value); setValue(Math.max(index ? 0 : soonest, new Date(at(index, 0)).setHours(next.getHours(), next.getMinutes(), 0, 0))); }} />)}</Chips>
    <TimeDial label={copy.create.time} value={value} min={sameDay(0) ? min : new Date(value).setHours(0, 0, 0, 0)} wheelFrom={sameDay(0) ? min : new Date(value).setHours(6, 0, 0, 0)} max={new Date(value).setHours(23, 59, 0, 0)} onChange={setValue} />
    {children}
  </Sheet>;
}
