import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { VideoGrid } from '@/components/video-tile';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { listBusinessVideos, listVideosBy } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { VideoCard } from '@/lib/types';

type ProfileTabProps = {
  // Goes up by one whenever the tab should reload.
  version: number;
};

// Your own page: your business (if you have one) and the videos you have posted.
export function ProfileTab({ version }: ProfileTabProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { profile, business } = useAuth();
  const [mine, setMine] = useState<VideoCard[]>([]);
  const [tagged, setTagged] = useState<VideoCard[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const profileId = profile?.id ?? null;
  const businessId = business?.id ?? null;

  const load = useCallback(async () => {
    if (!profileId) return;
    try {
      const [posted, aboutBusiness] = await Promise.all([
        listVideosBy(profileId),
        businessId ? listBusinessVideos(businessId, true) : Promise.resolve([] as VideoCard[]),
      ]);
      setMine(posted);
      // Videos customers posted about this business.
      setTagged(aboutBusiness.filter((video) => video.author_id !== profileId));
    } catch {
      // Keep whatever is already showing.
    }
  }, [profileId, businessId]);

  useEffect(() => {
    load();
  }, [load, version]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (!profile) return null;

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.three }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <ThemedText type="subtitle" numberOfLines={1}>
              {profile.display_name}
            </ThemedText>
            {!!profile.town && <ThemedText themeColor="textSecondary">{profile.town}</ThemedText>}
          </View>
          <ThemedText type="linkPrimary" onPress={() => router.push('/settings')}>
            Settings
          </ThemedText>
        </View>

        {business ? (
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">{business.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {business.category} · {business.town}
            </ThemedText>
            {!!business.description && <ThemedText type="small">{business.description}</ThemedText>}
            <View style={styles.buttonRow}>
              <Button
                title="Edit"
                variant="secondary"
                style={styles.rowButton}
                onPress={() => router.push('/edit-business')}
              />
              <Button
                title="Public page"
                variant="secondary"
                style={styles.rowButton}
                onPress={() => router.push({ pathname: '/business/[id]', params: { id: business.id } })}
              />
            </View>
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">Got a business?</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Add it to post your own videos and get enquiries sent straight to you.
            </ThemedText>
            <Button title="Add your business" onPress={() => router.push('/edit-business')} />
          </View>
        )}

        <View style={styles.section}>
          <ThemedText type="smallBold">Your videos ({mine.length})</ThemedText>
          {mine.length === 0 ? (
            <ThemedText themeColor="textSecondary">Nothing posted yet. Tap + to post your first video.</ThemedText>
          ) : (
            <VideoGrid videos={mine} showStatus />
          )}
        </View>

        {business && tagged.length > 0 && (
          <View style={styles.section}>
            <ThemedText type="smallBold">Posted by your customers ({tagged.length})</ThemedText>
            <VideoGrid videos={tagged} showStatus />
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
  content: {
    padding: Spacing.three,
    gap: Spacing.four,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  headerText: {
    flex: 1,
  },
  card: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  rowButton: {
    flex: 1,
  },
  section: {
    gap: Spacing.two,
  },
});
