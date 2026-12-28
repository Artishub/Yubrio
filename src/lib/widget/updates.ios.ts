import { useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isRunningInExpoGo } from 'expo';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { heads } from '@/design/pictures';
import { toLook } from '@/components/figure';
import { AppState, currentMeetup, pictureName, widgetTimeline } from '@/lib/widget/content';
import { widgetKey } from '@/lib/widget/key';
import { useAuth } from '@/stores/auth-store';
import { useDemo } from '@/stores/demo-store';
import { Person } from '@/types';

type Shown = Omit<AppState, 'folder' | 'key'>;
const signedOut: Shown = { me: { id: '', name: '' }, people: [], rooms: [], rounds: [], availability: [] };
const startedKey = '@yubrio/live-activity';
/** After this long without the app, the live activity says how old it is. */
const fresh = 15 * 60 * 1000;

let shown = '';
let queue = Promise.resolve();

/** The widget cannot reach the files of the app, so the heads it needs are copied to where both can. */
async function copyHeads(people: Person[], folder: string) {
  const looks = new Map(people.flatMap((person) => { const look = toLook(person.figure); return look ? [[pictureName(look.head, look.skin), look] as const] : []; }));
  await Promise.all([...looks].map(async ([name, look]) => {
    const copy = new File(folder, name);
    if (copy.exists) return;
    const { localUri } = await Asset.fromModule(heads[look.head][look.skin] as number).downloadAsync();
    if (localUri) await new File(localUri).copy(copy);
  }));
}

async function update(now: number, content: Shown) {
  const [{ widgetsDirectory: folder }, { meetupActivity, todayWidget }] = await Promise.all([import('expo-widgets'), import('@/lib/widget/layouts')]);
  const state = { ...content, folder, key: await widgetKey() };
  await copyHeads([state.me, ...state.people, ...state.rooms.flatMap((room) => room.participantDetails ?? []), ...state.rounds.flatMap((round) => round.members)], folder);

  // iOS cannot store "undefined", so it is dropped here.
  const timeline = JSON.stringify(widgetTimeline(state, now).map(({ date, props }, index) => ({ from: index ? date.getTime() : 0, props })));
  if (timeline !== shown) {
    todayWidget.updateTimeline((JSON.parse(timeline) as { from: number; props: ReturnType<typeof widgetTimeline>[number]['props'] }[]).map(({ from, props }) => ({ date: new Date(from || now), props })));
    shown = timeline;
  }

  // It starts by itself once per meetup. Whoever swipes it away does not get it again.
  const meetup = currentMeetup(state, now);
  const started = await AsyncStorage.getItem(startedKey);
  const running = meetupActivity.getInstances();
  if (meetup?.room.id !== started) await Promise.all(running.map((activity) => activity.end('immediate')));
  if (!meetup) return;
  const staleDate = new Date(Math.min(now + fresh, meetup.room.endAt));
  if (meetup.room.id === started) { await Promise.all(running.map((activity) => activity.update(meetup.content, staleDate))); return; }
  meetupActivity.start(meetup.content, meetup.url, staleDate);
  await AsyncStorage.setItem(startedKey, meetup.room.id);
}

/** Hands everything the widget and the live activity show over to iOS while the app is open. */
export function useWidgetUpdates() {
  const { demoMode, loading, session } = useAuth();
  const { me, people, rooms, rounds, availability, now, remoteActive } = useDemo();
  const known = demoMode || remoteActive;
  const empty = !loading && !demoMode && !session;
  useEffect(() => {
    if (isRunningInExpoGo() || (!known && !empty)) return;
    // One after the other. Live activities can be turned off in the settings, then there is just the widget.
    queue = queue.then(() => update(now, known ? { me, people, rooms, rounds, availability } : signedOut)).catch(() => undefined);
  }, [availability, empty, known, me, now, people, rooms, rounds]);
}
