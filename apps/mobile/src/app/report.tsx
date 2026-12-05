import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { ChoiceChips } from '@/components/choice-chips';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { blockPerson, reportVideo } from '@/lib/api';
import { feedEvents } from '@/lib/events';
import { errorMessage } from '@/lib/format';
import { reportReasons, type ReportReason } from '@/lib/types';

// Report a video, block the person who posted it, or both.
export default function ReportScreen() {
  const { videoId, authorId, authorName } = useLocalSearchParams<{
    videoId: string;
    authorId: string;
    authorName?: string;
  }>();
  const who = authorName ?? 'this account';

  const [reason, setReason] = useState<ReportReason>('spam');
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [busy, setBusy] = useState<'report' | 'block' | null>(null);

  const finish = (title: string, text: string) => {
    Alert.alert(title, text);
    router.back();
  };

  const report = async () => {
    setBusy('report');
    try {
      await reportVideo(videoId, reason, details);
      if (alsoBlock) {
        await blockPerson(authorId);
        feedEvents.emit({ type: 'remove-person', userId: authorId });
      } else {
        // Either way, the person reporting should not have to see it again.
        feedEvents.emit({ type: 'remove-video', videoId });
      }
      finish('Thanks, reported', 'We look at every report and remove videos that break the rules.');
    } catch (err) {
      Alert.alert('Not sent', errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const blockOnly = async () => {
    setBusy('block');
    try {
      await blockPerson(authorId);
      feedEvents.emit({ type: 'remove-person', userId: authorId });
      finish('Blocked', `You will not see videos from ${who} again. You can undo this in Settings.`);
    } catch (err) {
      Alert.alert('Could not block', errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <ThemedView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ChoiceChips label="What is wrong with this video?" options={reportReasons} value={reason} onChange={setReason} />
          <TextField
            label="Anything to add? (optional)"
            value={details}
            onChangeText={setDetails}
            maxLength={500}
            multiline
            style={styles.multiline}
          />
          <View style={styles.switchRow}>
            <ThemedText style={styles.switchLabel}>Also block {who}</ThemedText>
            <Switch value={alsoBlock} onValueChange={setAlsoBlock} />
          </View>
          <Button title="Send report" onPress={report} busy={busy === 'report'} disabled={!!busy} />
          <Button
            title={`Just block ${who}`}
            variant="secondary"
            onPress={blockOnly}
            busy={busy === 'block'}
            disabled={!!busy}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  multiline: {
    minHeight: 90,
    paddingTop: Spacing.two,
    textAlignVertical: 'top',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  switchLabel: {
    flex: 1,
  },
});
