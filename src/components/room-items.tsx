import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Face } from '@/components/figure';
import { Icon } from '@/components/icons';
import { Chip, Chips, ErrorText, IconButton, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { spacing, useColors } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';
import { Person, Room, RoomItem } from '@/types';
import { displayName } from '@/utils/names';

/** The same number the database allows (migration 0018). */
export const maxItems = 30;

/** Tap a free thing to bring it, tap your own to give it back. */
export function RoomItems({ room, others }: { room: Room; others: Person[] }) {
  const colors = useColors();
  const { me, addItem, bringItem, removeItem } = useDemo();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setFailed(false);
    try { await action(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const ideas = copy.room.itemIdeas.filter((idea) => !room.items.some((item) => item.name.toLowerCase() === idea.toLowerCase()));
  const line = (item: RoomItem, index: number) => {
    const mine = item.by === me.id;
    const person = mine ? me : others.find((other) => other.id === item.by);
    const detail = mine ? copy.room.itemMine : item.by ? copy.room.itemBy(displayName(person?.name ?? '')) : copy.room.itemMissing;
    return <View key={item.id} style={[styles.item, index > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={`${item.name}, ${detail}`} aria-checked={mine} disabled={Boolean(item.by) && !mine} onPress={() => { tap(); void run(() => bringItem(room.id, item.id, !mine)); }} style={styles.main}>
        {person ? <Face person={person} size={44} /> : <View style={[styles.free, { borderColor: colors.soft }]}><Icon name="plus" size={18} color={colors.soft} /></View>}
        <View style={styles.text}><YText kind="strong">{item.name}</YText><YText kind="small" color={mine ? colors.blueText : undefined}>{detail}</YText></View>
      </Pressable>
      {mine || !item.by ? <IconButton icon="close" label={`${copy.room.itemRemove}: ${item.name}`} onPress={() => void run(() => removeItem(room.id, item.id))} /> : null}
    </View>;
  };
  return <>
    <View style={styles.head}><YText kind="title" center>{copy.room.itemsTitle}</YText><YText center color={colors.soft}>{room.items.length ? copy.room.itemsHint : copy.room.itemsNone}</YText></View>
    {room.items.length ? <View>{room.items.map(line)}</View> : null}
    {ideas.length && room.items.length < maxItems ? <Chips>{ideas.map((idea) => <Chip key={idea} label={idea} selected={false} onPress={() => void run(() => addItem(room.id, idea))} />)}</Chips> : null}
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </>;
}

const styles = StyleSheet.create({
  head: { gap: spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 72, paddingVertical: spacing.sm }, text: { flex: 1, gap: 2 },
  free: { width: 40, height: 40, marginHorizontal: 2, borderRadius: 20, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
});
