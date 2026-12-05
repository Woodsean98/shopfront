import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { fileUrl } from '@/lib/api';
import type { VideoCard } from '@/lib/types';

// A small still of a video for grids on profile and business pages. Tap to watch it.
export function VideoTile({ video, showStatus = false }: { video: VideoCard; showStatus?: boolean }) {
  const thumbnail = video.thumbnail_path ? fileUrl(video.thumbnail_path) : null;

  return (
    <Pressable
      style={styles.tile}
      onPress={() => router.push({ pathname: '/video/[id]', params: { id: video.id } })}
      accessibilityRole="button"
      accessibilityLabel={video.caption ?? `Video about ${video.business_name}`}>
      {thumbnail ? (
        <Image source={{ uri: thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={styles.placeholder}>
          <Text style={styles.placeholderText} numberOfLines={4}>
            {video.caption ?? video.business_name}
          </Text>
        </View>
      )}
      {showStatus && video.status !== 'live' && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{video.status === 'removed' ? 'Removed' : 'Taken down'}</Text>
        </View>
      )}
      <View style={styles.footer}>
        <Text style={styles.footerText}>♥ {video.like_count}</Text>
      </View>
    </Pressable>
  );
}

// Lays tiles out three to a row.
export function VideoGrid({ videos, showStatus = false }: { videos: VideoCard[]; showStatus?: boolean }) {
  return (
    <View style={styles.grid}>
      {videos.map((video) => (
        <VideoTile key={video.id} video={video} showStatus={showStatus} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  tile: {
    width: '32.4%',
    aspectRatio: 9 / 16,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#1c1c1e',
  },
  placeholder: {
    flex: 1,
    padding: Spacing.two,
    justifyContent: 'center',
  },
  placeholderText: {
    color: '#ffffff',
    fontSize: 12,
    textAlign: 'center',
  },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 600,
  },
  footer: {
    position: 'absolute',
    left: 6,
    bottom: 4,
  },
  footerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 600,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
