import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChoiceChips } from '@/components/choice-chips';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getLead, setLeadStatus } from '@/lib/api';
import { errorMessage, formatDateTime } from '@/lib/format';
import { leadStatuses, leadStatusLabels, type Lead, type LeadStatus } from '@/lib/types';

// One lead, as the business sees it: who it is, what they want, and where it has got to.
export default function LeadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const [lead, setLead] = useState<Lead | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');

  useEffect(() => {
    let cancelled = false;
    getLead(id)
      .then((next) => {
        if (cancelled) return;
        setLead(next);
        setState(next ? 'ready' : 'missing');
      })
      .catch(() => {
        if (!cancelled) setState('missing');
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const changeStatus = async (status: LeadStatus) => {
    if (!lead || status === lead.status) return;
    const previous = lead.status;
    setLead({ ...lead, status });
    try {
      await setLeadStatus(lead.id, status);
    } catch (err) {
      setLead({ ...lead, status: previous });
      Alert.alert('Could not update', errorMessage(err));
    }
  };

  const contact = async (kind: 'tel' | 'sms') => {
    if (!lead) return;
    const number = lead.phone.replace(/[^\d+]/g, '');
    try {
      await Linking.openURL(`${kind}:${number}`);
      // Getting in touch moves a new lead on, so the inbox shows what still needs doing.
      if (lead.status === 'new') changeStatus('contacted');
    } catch {
      Alert.alert('Could not open that', `Their number is ${lead.phone}.`);
    }
  };

  if (state !== 'ready' || !lead) {
    return (
      <ThemedView style={styles.centre}>
        <ThemedText themeColor="textSecondary">
          {state === 'loading' ? 'Loading…' : 'This lead could not be found.'}
        </ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.screen}>
      <Stack.Screen options={{ title: lead.name }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <ThemedText type="subtitle">{lead.name}</ThemedText>
          <ThemedText themeColor="textSecondary">{formatDateTime(lead.created_at)}</ThemedText>
        </View>

        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="small" themeColor="textSecondary">
            Phone
          </ThemedText>
          <ThemedText selectable>{lead.phone}</ThemedText>
          {!!lead.message && (
            <>
              <ThemedText type="small" themeColor="textSecondary" style={styles.spaced}>
                Message
              </ThemedText>
              <ThemedText selectable>{lead.message}</ThemedText>
            </>
          )}
        </View>

        <View style={styles.buttonRow}>
          <Button title="Call" style={styles.rowButton} onPress={() => contact('tel')} />
          <Button title="Text" variant="secondary" style={styles.rowButton} onPress={() => contact('sms')} />
        </View>

        <ChoiceChips
          label="Where has this got to?"
          options={leadStatuses.map((status) => ({ value: status, label: leadStatusLabels[status] }))}
          value={lead.status}
          onChange={changeStatus}
        />

        {(lead.video_id || lead.referrer) && (
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="small" themeColor="textSecondary">
              Where it came from
            </ThemedText>
            <ThemedText>
              {lead.referrer
                ? `A video posted by ${lead.referrer.display_name}`
                : lead.video_id
                  ? 'One of your videos'
                  : 'Your business page'}
            </ThemedText>
            {!!lead.video_id && (
              <ThemedText
                type="linkPrimary"
                onPress={() => router.push({ pathname: '/video/[id]', params: { id: lead.video_id ?? '' } })}>
                Watch the video
              </ThemedText>
            )}
          </View>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.four,
  },
  section: {
    gap: Spacing.one,
  },
  card: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  spaced: {
    marginTop: Spacing.two,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  rowButton: {
    flex: 1,
  },
});
