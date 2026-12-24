import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Face } from '@/components/figure';
import { ErrorText, Loading, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { fixed, spacing, useColors } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';
import { Message } from '@/types';
import { displayName } from '@/utils/names';

export function ChatMessages({ messages, loading, failed, onOpen }: { messages: Message[]; loading: boolean; failed: boolean; onOpen: (message: Message) => void }) {
  const colors = useColors();
  const { me } = useDemo();
  return <>
    <View style={styles.head}><YText kind="title" center>{copy.room.chat}</YText><YText kind="small" center>{copy.room.chatGone}</YText></View>
    {loading ? <Loading /> : failed ? <ErrorText>{copy.room.chatFailed}</ErrorText> : <View style={styles.messages}>{messages.map((message) => {
      const mine = message.author.id === me.id;
      const name = displayName(message.author.name);
      return mine
        ? <View key={message.id} accessible accessibilityLabel={`${copy.you}: ${message.body}`} style={[styles.bubble, styles.mine, { backgroundColor: colors.blue }]}><YText color={fixed.white}>{message.body}</YText></View>
        : <Pressable key={message.id} accessibilityRole="button" accessibilityLabel={`${name}: ${message.body}`} accessibilityHint={copy.room.messageHint} onPress={() => { tap(); onOpen(message); }} style={styles.theirs}><Face person={message.author} size={36} /><View style={[styles.bubble, styles.their, { backgroundColor: colors.field }]}><YText kind="small">{name}</YText><YText>{message.body}</YText></View></Pressable>;
    })}</View>}
  </>;
}

const styles = StyleSheet.create({
  head: { gap: spacing.xs }, messages: { gap: spacing.lg },
  bubble: { borderRadius: 20, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm + 2, flexShrink: 1 },
  mine: { alignSelf: 'flex-end', maxWidth: '85%', borderBottomRightRadius: 5 }, theirs: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, paddingRight: spacing.xxl }, their: { borderBottomLeftRadius: 5 },
});
