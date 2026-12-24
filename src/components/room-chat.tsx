import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Face } from '@/components/figure';
import { Icon } from '@/components/icons';
import { ErrorText, Field, Loading, tap, YText } from '@/components/ui';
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

export function ChatInput({ onSend }: { onSend: (text: string) => Promise<void> }) {
  const colors = useColors();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true); setFailed(false); setText('');
    try { await onSend(body); } catch { setText(body); setFailed(true); } finally { setBusy(false); }
  };
  return <View style={styles.compose}>
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
    <View style={styles.input}><Field accessibilityLabel={copy.room.write} value={text} onChangeText={setText} maxLength={1000} returnKeyType="send" submitBehavior="submit" onSubmitEditing={() => void send()} placeholder={copy.room.write} style={styles.field} />
      <Pressable accessibilityRole="button" accessibilityLabel={copy.room.send} disabled={busy || !text.trim()} onPress={() => { tap(); void send(); }} style={[styles.send, { backgroundColor: text.trim() ? colors.blue : colors.line }]}><Icon name="send" size={24} color={text.trim() ? fixed.white : colors.soft} /></Pressable></View>
  </View>;
}

const styles = StyleSheet.create({
  head: { gap: spacing.xs }, messages: { gap: spacing.lg },
  bubble: { borderRadius: 20, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm + 2, flexShrink: 1 },
  mine: { alignSelf: 'flex-end', maxWidth: '85%', borderBottomRightRadius: 5 }, theirs: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, paddingRight: spacing.xxl }, their: { borderBottomLeftRadius: 5 },
  compose: { gap: spacing.sm }, input: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }, field: { flex: 1 }, send: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
