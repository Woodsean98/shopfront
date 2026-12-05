import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChoiceChips } from '@/components/choice-chips';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { listBusinessLeads, listMyEnquiries } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage, timeAgo } from '@/lib/format';
import { leadStatusLabels, type Lead } from '@/lib/types';

type Box = 'leads' | 'sent';

type InboxTabProps = {
  // Goes up by one whenever the list should reload (a new lead arrived, or the tab came back into view).
  version: number;
};

// For a business: the leads that have come in. For everyone: the enquiries they have sent.
export function InboxTab({ version }: InboxTabProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { session, business } = useAuth();
  const userId = session?.user.id ?? null;
  const [box, setBox] = useState<Box>(business ? 'leads' : 'sent');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const showing: Box = business ? box : 'sent';
  const businessId = business?.id ?? null;

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const next =
        showing === 'leads' && businessId ? await listBusinessLeads(businessId) : await listMyEnquiries(userId);
      setLeads(next);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showing, businessId, userId]);

  useEffect(() => {
    load();
  }, [load, version]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const emptyText =
    showing === 'leads'
      ? 'No leads yet. Post a video and they will land here when someone taps your button.'
      : 'You have not sent any enquiries yet. Tap the button under a video to send one.';

  return (
    <ThemedView style={[styles.screen, { paddingTop: insets.top + Spacing.two }]}>
      <View style={styles.header}>
        <ThemedText type="subtitle">{showing === 'leads' ? 'Leads' : 'Your enquiries'}</ThemedText>
        {business && (
          <ChoiceChips
            label="Show"
            options={[
              { value: 'leads', label: 'Leads for my business' },
              { value: 'sent', label: 'Enquiries I sent' },
            ]}
            value={box}
            onChange={(next) => {
              setLoading(true);
              setLeads([]);
              setBox(next);
            }}
          />
        )}
      </View>
      <FlatList
        data={leads}
        keyExtractor={(lead) => lead.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListEmptyComponent={
          <ThemedText themeColor="textSecondary" style={styles.empty}>
            {loading ? 'Loading…' : (error ?? emptyText)}
          </ThemedText>
        }
        renderItem={({ item }) =>
          showing === 'leads' ? (
            <Pressable
              onPress={() => router.push({ pathname: '/lead/[id]', params: { id: item.id } })}
              style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.cardTop}>
                <ThemedText type="smallBold">
                  {item.status === 'new' ? '● ' : ''}
                  {item.name}
                </ThemedText>
                <ThemedText type="small" style={{ color: item.status === 'new' ? theme.accent : theme.textSecondary }}>
                  {leadStatusLabels[item.status]}
                </ThemedText>
              </View>
              {!!item.message && (
                <ThemedText type="small" numberOfLines={2}>
                  {item.message}
                </ThemedText>
              )}
              <ThemedText type="small" themeColor="textSecondary">
                {timeAgo(item.created_at)}
              </ThemedText>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => router.push({ pathname: '/business/[id]', params: { id: item.business_id } })}
              style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">{item.business?.name ?? 'Business'}</ThemedText>
              {!!item.message && (
                <ThemedText type="small" numberOfLines={2}>
                  {item.message}
                </ThemedText>
              )}
              <ThemedText type="small" themeColor="textSecondary">
                Sent {timeAgo(item.created_at).toLowerCase()}
              </ThemedText>
            </Pressable>
          )
        }
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  list: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.two,
  },
  card: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.five,
    paddingHorizontal: Spacing.three,
  },
});
