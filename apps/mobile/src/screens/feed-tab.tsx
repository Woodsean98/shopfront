import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { FeedVideo } from '@/components/feed-video';
import { Spacing } from '@/constants/theme';
import { listFeed } from '@/lib/api';
import { feedEvents } from '@/lib/events';
import { errorMessage } from '@/lib/format';
import type { VideoCard } from '@/lib/types';

const PAGE_SIZE = 8;

// What the list tells us about each video as it scrolls into or out of view.
type Showing = { item: unknown; isViewable: boolean };

// A video counts as "the one on screen" once most of it is showing.
const viewabilityConfig = { itemVisiblePercentThreshold: 60 };

// The swipe feed: one video per screen, newest first.
// `active` is false when another tab or screen is in front, so playback stops.
export function FeedTab({ active }: { active: boolean }) {
  const [height, setHeight] = useState(0);
  const [videos, setVideos] = useState<VideoCard[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<FlatList<VideoCard>>(null);
  const loadingMore = useRef(false);

  const loadFirst = useCallback(async () => {
    try {
      const first = await listFeed(undefined, PAGE_SIZE);
      setVideos(first);
      setFinished(first.length < PAGE_SIZE);
      setCurrentId(first[0]?.id ?? null);
      setError(null);
    } catch (err) {
      setError(errorMessage(err, 'Could not load videos. Pull down to try again.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFirst();
  }, [loadFirst]);

  // Other screens tell the feed when something changed.
  useEffect(
    () =>
      feedEvents.subscribe((event) => {
        if (event.type === 'refresh') {
          listRef.current?.scrollToOffset({ offset: 0, animated: false });
          loadFirst();
        } else if (event.type === 'remove-video') {
          setVideos((list) => list.filter((video) => video.id !== event.videoId));
        } else {
          setVideos((list) =>
            list.filter((video) => video.author_id !== event.userId && video.business_owner_id !== event.userId)
          );
        }
      }),
    [loadFirst]
  );

  const refresh = async () => {
    setRefreshing(true);
    await loadFirst();
    setRefreshing(false);
  };

  const loadMore = async () => {
    if (loadingMore.current || finished || videos.length === 0) return;
    loadingMore.current = true;
    try {
      const next = await listFeed(videos[videos.length - 1].created_at, PAGE_SIZE);
      setFinished(next.length < PAGE_SIZE);
      setVideos((list) => {
        const seen = new Set(list.map((video) => video.id));
        return [...list, ...next.filter((video) => !seen.has(video.id))];
      });
    } catch {
      // Leave the list as it is; scrolling again retries.
    } finally {
      loadingMore.current = false;
    }
  };

  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: Showing[] }) => {
    const showing = viewableItems.find((token) => token.isViewable);
    if (showing) setCurrentId((showing.item as VideoCard).id);
  }, []);

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    if (next > 0 && next !== height) setHeight(next);
  };

  const playingId = currentId ?? videos[0]?.id ?? null;

  return (
    <View style={styles.screen} onLayout={onLayout}>
      {height > 0 && (
        <FlatList
          ref={listRef}
          data={videos}
          keyExtractor={(video) => video.id}
          renderItem={({ item }) => <FeedVideo video={item} active={active && item.id === playingId} height={height} />}
          getItemLayout={(_data, index) => ({ length: height, offset: height * index, index })}
          pagingEnabled
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={3}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          onEndReached={loadMore}
          onEndReachedThreshold={1.5}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#ffffff" />}
          ListEmptyComponent={
            <View style={[styles.empty, { height }]}>
              {loading ? (
                <ActivityIndicator color="#ffffff" size="large" />
              ) : (
                <>
                  <Text style={styles.emptyTitle}>{error ? 'Something went wrong' : 'No videos yet'}</Text>
                  <Text style={styles.emptyText}>
                    {error ?? 'Be the first. Tap the + button below to post a video about a business.'}
                  </Text>
                </>
              )}
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.five,
    gap: Spacing.two,
  },
  emptyTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: 700,
  },
  emptyText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
});
