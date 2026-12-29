import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui';
import { hasLegalPages, publicUrl } from '@/config/links';
import { copy } from '@/design/copy';
import { spacing } from '@/design/tokens';

export function LegalLinks() {
  if (!hasLegalPages) return null;
  return <View style={styles.links}>
    <Button small kind="plain" label={copy.profile.privacy} onPress={() => void Linking.openURL(publicUrl('/datenschutz'))} />
    <Button small kind="plain" label={copy.profile.imprint} onPress={() => void Linking.openURL(publicUrl('/impressum'))} />
  </View>;
}

const styles = StyleSheet.create({ links: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm } });
