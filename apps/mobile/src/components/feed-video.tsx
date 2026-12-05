import { useEvent } from 'expo';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { deleteVideo, fileUrl, setLiked, setVideoStatus } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { feedEvents } from '@/lib/events';
import { compactCount, errorMessage } from '@/lib/format';
import type { VideoCard } from '@/lib/types';

type FeedVideoProps = {
  video: VideoCard;
  // True when this is the video on screen, so it should be playing.
  active: boolean;
  height: number;
};

// One full-screen video with its business, caption and the Enquire button.
export function FeedVideo({ video, active, height }: FeedVideoProps) {
  const { session } = useAuth();
  const myId = session?.user.id ?? null;
  const isMine = myId === video.author_id;
  const isMyBusiness = myId === video.business_owner_id;

  const [paused, setPaused] = useState(false);
  const [wasActive, setWasActive] = useState(active);
  const [firstFrameShown, setFirstFrameShown] = useState(false);
  const [liked, setLikedState] = useState(video.liked);
  const [likeCount, setLikeCount] = useState(video.like_count);
  // Browsers only let a video start by itself if it is silent, so the web version starts muted.
  const [muted, setMuted] = useState(Platform.OS === 'web');

  // Scrolling away and back starts the video playing again.
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) setPaused(false);
  }

  const player = useVideoPlayer(fileUrl(video.storage_path), (created) => {
    created.loop = true;
    created.muted = Platform.OS === 'web';
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });

  useEffect(() => {
    if (active && !paused) {
      player.play();
    } else {
      player.pause();
    }
  }, [active, paused, player]);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  const toggleLike = async () => {
    if (!myId) return;
    const next = !liked;
    setLikedState(next);
    setLikeCount((count) => Math.max(0, count + (next ? 1 : -1)));
    try {
      await setLiked(video.id, myId, next);
    } catch {
      setLikedState(!next);
      setLikeCount((count) => Math.max(0, count + (next ? -1 : 1)));
    }
  };

  const takeDown = async () => {
    try {
      await setVideoStatus(video.id, 'hidden');
      feedEvents.emit({ type: 'remove-video', videoId: video.id });
    } catch (err) {
      Alert.alert('Could not take it down', errorMessage(err));
    }
  };

  const remove = async () => {
    try {
      await deleteVideo(video);
      feedEvents.emit({ type: 'remove-video', videoId: video.id });
    } catch (err) {
      Alert.alert('Could not delete it', errorMessage(err));
    }
  };

  const openReport = () =>
    router.push({
      pathname: '/report',
      params: { videoId: video.id, authorId: video.author_id, authorName: video.author_name },
    });

  const openMenu = () => {
    if (isMine) {
      Alert.alert('Your video', undefined, [
        { text: 'Take down (you can put it back)', onPress: takeDown },
        {
          text: 'Delete for good',
          style: 'destructive',
          onPress: () =>
            Alert.alert('Delete this video?', 'This cannot be undone.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: remove },
            ]),
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
    } else if (isMyBusiness) {
      Alert.alert('Video about your business', `Posted by ${video.author_name}`, [
        { text: 'Take it off my page', onPress: takeDown },
        { text: 'Report it', onPress: openReport },
        { text: 'Cancel', style: 'cancel' },
      ]);
    } else {
      openReport();
    }
  };

  const openEnquiry = () =>
    router.push({
      pathname: '/enquire',
      params: {
        businessId: video.business_id,
        businessName: video.business_name,
        buttonLabel: video.button_label,
        videoId: video.id,
      },
    });

  const thumbnail = video.thumbnail_path ? fileUrl(video.thumbnail_path) : null;
  const waiting = active && !paused && (status === 'loading' || !firstFrameShown);

  return (
    <View style={[styles.frame, { height }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setPaused((value) => !value)}>
        <View style={[StyleSheet.absoluteFill, styles.untouchable]}>
          <VideoView
            player={player}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            nativeControls={false}
            surfaceType="textureView"
            playsInline
            onFirstFrameRender={() => setFirstFrameShown(true)}
          />
          {!firstFrameShown && thumbnail && (
            <Image source={{ uri: thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" />
          )}
        </View>
      </Pressable>

      {waiting && <ActivityIndicator color="#ffffff" size="large" style={styles.centre} />}
      {paused && (
        <View style={[styles.centre, styles.untouchable]}>
          <Text style={styles.playGlyph}>▶</Text>
        </View>
      )}

      <View style={styles.side}>
        <Pressable onPress={toggleLike} hitSlop={10} style={styles.sideButton} accessibilityLabel="Like">
          <Text style={[styles.heart, liked && { color: Colors.dark.accent }]}>{liked ? '♥' : '♡'}</Text>
          <Text style={styles.sideCount}>{compactCount(likeCount)}</Text>
        </Pressable>
        {Platform.OS === 'web' && (
          <Pressable
            onPress={() => setMuted((value) => !value)}
            hitSlop={10}
            style={styles.sideButton}
            accessibilityLabel={muted ? 'Turn sound on' : 'Turn sound off'}>
            <Text style={styles.sound}>{muted ? '🔇' : '🔊'}</Text>
            <Text style={styles.sideCount}>{muted ? 'Sound' : 'On'}</Text>
          </Pressable>
        )}
        <Pressable onPress={openMenu} hitSlop={10} style={styles.sideButton} accessibilityLabel="More options">
          <Text style={styles.more}>•••</Text>
        </Pressable>
      </View>

      <View style={styles.bottom}>
        <Pressable
          onPress={() => router.push({ pathname: '/business/[id]', params: { id: video.business_id } })}
          hitSlop={6}>
          <Text style={styles.businessName} numberOfLines={1}>
            {video.business_name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {video.business_category} · {video.business_town}
          </Text>
        </Pressable>
        {video.author_id !== video.business_owner_id && (
          <Text style={styles.meta} numberOfLines={1}>
            Posted by {video.author_name}
          </Text>
        )}
        {!!video.caption && (
          <Text style={styles.caption} numberOfLines={3}>
            {video.caption}
          </Text>
        )}

        {isMyBusiness ? (
          <View style={[styles.action, styles.actionOwn]}>
            <Text style={styles.actionLabel}>
              {video.lead_count} {video.lead_count === 1 ? 'enquiry' : 'enquiries'} from this video
            </Text>
          </View>
        ) : (
          <Pressable
            onPress={openEnquiry}
            accessibilityRole="button"
            style={({ pressed }) => [styles.action, { backgroundColor: Colors.dark.accent }, pressed && styles.pressed]}>
            <Text style={styles.actionLabel}>{video.button_label}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const shadow = {
  textShadowColor: 'rgba(0,0,0,0.75)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 4,
} as const;

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  untouchable: {
    pointerEvents: 'none',
  },
  centre: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playGlyph: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 64,
    ...shadow,
  },
  side: {
    position: 'absolute',
    right: Spacing.three,
    bottom: 190,
    alignItems: 'center',
    gap: Spacing.four,
  },
  sideButton: {
    alignItems: 'center',
    minWidth: 44,
  },
  heart: {
    color: '#ffffff',
    fontSize: 36,
    lineHeight: 40,
    ...shadow,
  },
  sideCount: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 600,
    ...shadow,
  },
  sound: {
    fontSize: 26,
    lineHeight: 32,
  },
  more: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: 700,
    letterSpacing: 1,
    ...shadow,
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: Spacing.three,
    gap: Spacing.one,
    backgroundColor: 'rgba(0,0,0,0.32)',
  },
  businessName: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: 700,
    ...shadow,
  },
  meta: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
    fontWeight: 500,
    ...shadow,
  },
  caption: {
    color: '#ffffff',
    fontSize: 15,
    lineHeight: 20,
    marginTop: Spacing.one,
    ...shadow,
  },
  action: {
    marginTop: Spacing.two,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  actionOwn: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  actionLabel: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: 700,
  },
  pressed: {
    opacity: 0.8,
  },
});
