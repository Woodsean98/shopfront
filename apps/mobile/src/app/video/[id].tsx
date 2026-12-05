import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FeedVideo } from '@/components/feed-video';
import { Spacing } from '@/constants/theme';
import { getVideo } from '@/lib/api';
import { feedEvents } from '@/lib/events';
import type { VideoCard } from '@/lib/types';

// One video on its own, opened from a grid on a profile or business page.
export default function VideoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [video, setVideo] = useState<VideoCard | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [height, setHeight] = useState(0);
  const [focused, setFocused] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getVideo(id)
      .then((next) => {
        if (cancelled) return;
        setVideo(next);
        setState(next ? 'ready' : 'missing');
      })
      .catch(() => {
        if (!cancelled) setState('missing');
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Stop playing while another screen (the enquiry form, say) is in front.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );

  // If this video is taken down or its poster is blocked from here, go back.
  useEffect(
    () =>
      feedEvents.subscribe((event) => {
        const gone =
          (event.type === 'remove-video' && event.videoId === id) ||
          (event.type === 'remove-person' && video !== null && event.userId === video.author_id);
        if (gone && router.canGoBack()) router.back();
      }),
    [id, video]
  );

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    if (next > 0 && next !== height) setHeight(next);
  };

  return (
    <View style={styles.screen} onLayout={onLayout}>
      <StatusBar style="light" />
      {state === 'loading' && <ActivityIndicator color="#ffffff" size="large" style={styles.centre} />}
      {state === 'missing' && (
        <View style={styles.centre}>
          <Text style={styles.message}>This video is no longer available.</Text>
        </View>
      )}
      {state === 'ready' && video && height > 0 && <FeedVideo video={video} active={focused} height={height} />}

      <Pressable
        onPress={() => router.back()}
        hitSlop={12}
        style={[styles.close, { top: insets.top + Spacing.two }]}
        accessibilityRole="button"
        accessibilityLabel="Close">
        <Text style={styles.closeGlyph}>✕</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  centre: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  message: {
    color: '#ffffff',
    fontSize: 16,
    textAlign: 'center',
  },
  close: {
    position: 'absolute',
    left: Spacing.three,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 700,
  },
});
