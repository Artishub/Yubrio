import { activityChoices, ActivityType } from '@/design/tokens';
import { copy } from '@/design/copy';

function capital(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function displayName(name: string) {
  return capital(name.trim()) || copy.someone;
}

export function displayTitle(title: string) {
  return capital(title.trim().replace(/\s+/g, ' '));
}

/** "Max", "Max und Lisa", "Max, Lisa und 3 weitere". */
export function nameList(names: string[], shown = 3) {
  const parts = names.length > shown ? [...names.slice(0, shown - 1), copy.more(names.length - shown + 1)] : names;
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} ${copy.and} ${parts[parts.length - 1]}`;
}

/** A wish is one of the activities, or words of your own. */
export function wishActivity(note: string) {
  return activityChoices.find((activity) => activity === note);
}

export function wishName(note: string) {
  const activity = wishActivity(note);
  return activity ? copy.activities[activity].name : note;
}

export function activityTitle(activity: ActivityType) {
  return activity === 'custom' ? '' : copy.activities[activity].title;
}
