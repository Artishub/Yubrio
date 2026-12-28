import { Platform } from 'react-native';
import { Room } from '@/types';
import { displayTitle } from '@/utils/names';

/** Opens the calendar of the phone with everything filled in. Nothing is read, so no permission is needed. In a browser it is a file that every calendar understands. */
export async function addToCalendar(room: Room) {
  const event = { title: displayTitle(room.title), startDate: new Date(room.startsAt), endDate: new Date(room.endAt), location: room.placeName ?? room.onlineDetails ?? '' };
  if (Platform.OS !== 'web') {
    const { createEventInCalendarAsync } = await import('expo-calendar/legacy');
    await createEventInCalendarAsync(event);
    return;
  }
  const time = (date: Date) => date.toISOString().replace(/[-:]|\.\d+/g, '');
  const text = (value: string) => value.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yubrio//DE', 'BEGIN:VEVENT', `UID:${room.id}@yubrio`, `DTSTAMP:${time(new Date())}`, `DTSTART:${time(event.startDate)}`, `DTEND:${time(event.endDate)}`, `SUMMARY:${text(event.title)}`, ...(event.location ? [`LOCATION:${text(event.location)}`] : []), 'END:VEVENT', 'END:VCALENDAR'];
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
  link.download = `${event.title}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
