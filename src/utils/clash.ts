import { copy } from '@/design/copy';
import { clashing } from '@/lib/validation/rules';
import { Room, Round } from '@/types';
import { displayTitle } from '@/utils/names';
import { clock } from '@/utils/when';

/** What you already have at one of these times: meetups you are in, and rounds unless you said no. Only knows what is in Yubrio. */
export function clashText({ rooms, rounds, me, times, length, room }: { rooms: Room[]; rounds: Round[]; me: string; times: number[]; length: number; room?: Room }) {
  const plans = [
    ...rooms.filter((item) => item.id !== room?.id && !item.calledOff && !item.times.length && (item.joined || (item.round && !item.declined.includes(me)))),
    ...rounds.filter((round) => round.id !== room?.round?.id).map((round) => ({ title: round.title, startsAt: round.nextAt, endAt: round.nextAt + round.length })),
  ];
  const plan = clashing(plans, times, length);
  return plan ? copy.time.clash(displayTitle(plan.title), clock(plan.startsAt)) : '';
}
