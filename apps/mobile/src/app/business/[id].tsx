import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { VideoGrid } from '@/components/video-tile';
import { Spacing } from '@/constants/theme';
import { getBusiness, listBusinessVideos } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/format';
import type { Business, VideoCard } from '@/lib/types';

function websiteLink(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

// A business's public page: who they are, their videos and the Enquire button.
export default function BusinessScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const [business, setBusiness] = useState<Business | null>(null);
  const [videos, setVideos] = useState<VideoCard[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [nextBusiness, nextVideos] = await Promise.all([getBusiness(id), listBusinessVideos(id)]);
      setBusiness(nextBusiness);
      setVideos(nextVideos);
      setState(nextBusiness ? 'ready' : 'missing');
    } catch (err) {
      setError(errorMessage(err));
      setState('error');
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (state !== 'ready' || !business) {
    return (
      <ThemedView style={styles.centre}>
        <ThemedText themeColor="textSecondary">
          {state === 'loading'
            ? 'Loading…'
            : state === 'missing'
              ? 'This business is no longer on Shopfront.'
              : (error ?? 'Could not load this business.')}
        </ThemedText>
      </ThemedView>
    );
  }

  const isMine = session?.user.id === business.owner_id;

  return (
    <ThemedView style={styles.screen}>
      <Stack.Screen options={{ title: business.name }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <ThemedText type="subtitle">{business.name}</ThemedText>
          <ThemedText themeColor="textSecondary">
            {business.category} · {business.town}
          </ThemedText>
          {!!business.description && <ThemedText>{business.description}</ThemedText>}
          {!!business.website && (
            <ThemedText type="linkPrimary" onPress={() => Linking.openURL(websiteLink(business.website ?? ''))}>
              {business.website}
            </ThemedText>
          )}
        </View>

        {isMine ? (
          <Button title="Edit your business" variant="secondary" onPress={() => router.push('/edit-business')} />
        ) : (
          <Button
            title={business.button_label}
            onPress={() =>
              router.push({
                pathname: '/enquire',
                params: {
                  businessId: business.id,
                  businessName: business.name,
                  buttonLabel: business.button_label,
                },
              })
            }
          />
        )}

        <View style={styles.section}>
          <ThemedText type="smallBold">Videos ({videos.length})</ThemedText>
          {videos.length === 0 ? (
            <ThemedText themeColor="textSecondary">No videos yet.</ThemedText>
          ) : (
            <VideoGrid videos={videos} />
          )}
        </View>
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
    gap: Spacing.two,
  },
});
