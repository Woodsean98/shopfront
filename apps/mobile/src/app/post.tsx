import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { createVideo, searchBusinesses } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { feedEvents } from '@/lib/events';
import { errorMessage } from '@/lib/format';
import type { Business } from '@/lib/types';
import { MAX_VIDEO_SECONDS, pickVideo, removeUploads, uploadVideo, type PickedVideo } from '@/lib/video-upload';

type Target = { id: string; name: string; detail: string };

// Post a video. A business posts about itself; anyone else must say which business the video is about.
export default function PostScreen() {
  const theme = useTheme();
  const { session, business } = useAuth();
  const userId = session?.user.id ?? null;

  const ownTarget: Target | null = business
    ? { id: business.id, name: business.name, detail: `${business.category} · ${business.town}` }
    : null;

  const [video, setVideo] = useState<PickedVideo | null>(null);
  const [caption, setCaption] = useState('');
  const [target, setTarget] = useState<Target | null>(ownTarget);
  const [searchText, setSearchText] = useState('');
  const [matches, setMatches] = useState<Business[]>([]);
  const [picking, setPicking] = useState<'camera' | 'library' | null>(null);
  const [posting, setPosting] = useState(false);

  // Look up businesses as the person types, after a short pause.
  useEffect(() => {
    if (target || searchText.trim().length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const found = await searchBusinesses(searchText);
        if (!cancelled) setMatches(found.slice(0, 8));
      } catch {
        if (!cancelled) setMatches([]);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchText, target]);

  const choose = async (source: 'camera' | 'library') => {
    setPicking(source);
    try {
      const picked = await pickVideo(source);
      if (picked) setVideo(picked);
    } catch (err) {
      Alert.alert('Could not get the video', errorMessage(err));
    } finally {
      setPicking(null);
    }
  };

  const post = async () => {
    if (!userId || !video || !target) return;
    setPosting(true);
    let uploaded: { storagePath: string; thumbnailPath: string | null } | null = null;
    try {
      uploaded = await uploadVideo(userId, video);
      await createVideo({
        businessId: target.id,
        storagePath: uploaded.storagePath,
        thumbnailPath: uploaded.thumbnailPath,
        caption,
        durationMs: video.durationMs,
      });
      feedEvents.emit({ type: 'refresh' });
      router.back();
    } catch (err) {
      // Do not leave a stray file behind if saving the post failed.
      if (uploaded) removeUploads([uploaded.storagePath, uploaded.thumbnailPath]).catch(() => {});
      Alert.alert('Not posted', errorMessage(err));
    } finally {
      setPosting(false);
    }
  };

  const seconds = video?.durationMs != null ? Math.round(video.durationMs / 1000) : null;
  const megabytes = video?.fileSize != null ? (video.fileSize / (1024 * 1024)).toFixed(1) : null;
  const showMatches = !target && searchText.trim().length >= 2;

  return (
    <ThemedView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.section}>
            <ThemedText type="smallBold">1. The video</ThemedText>
            {video ? (
              <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText>Video ready</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {[seconds != null && `${seconds} seconds`, megabytes != null && `${megabytes} MB`]
                    .filter(Boolean)
                    .join(' · ') || 'Ready to post'}
                </ThemedText>
                <ThemedText type="linkPrimary" onPress={() => setVideo(null)}>
                  Choose a different one
                </ThemedText>
              </View>
            ) : (
              <>
                <ThemedText type="small" themeColor="textSecondary">
                  Up to {MAX_VIDEO_SECONDS} seconds. Filmed upright works best.
                </ThemedText>
                <Button
                  title="Record a video"
                  onPress={() => choose('camera')}
                  busy={picking === 'camera'}
                  disabled={!!picking}
                />
                <Button
                  title="Choose from my phone"
                  variant="secondary"
                  onPress={() => choose('library')}
                  busy={picking === 'library'}
                  disabled={!!picking}
                />
              </>
            )}
          </View>

          <View style={styles.section}>
            <ThemedText type="smallBold">2. Which business is it about?</ThemedText>
            {target ? (
              <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText>{target.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {target.detail}
                </ThemedText>
                <ThemedText
                  type="linkPrimary"
                  onPress={() => {
                    setTarget(null);
                    setSearchText('');
                    setMatches([]);
                  }}>
                  {ownTarget && target.id === ownTarget.id ? 'Post about a different business' : 'Change'}
                </ThemedText>
              </View>
            ) : (
              <>
                <TextField
                  label="Search for the business"
                  value={searchText}
                  onChangeText={setSearchText}
                  placeholder="Business name or town"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {showMatches &&
                  matches.map((match) => (
                    <Pressable
                      key={match.id}
                      onPress={() =>
                        setTarget({ id: match.id, name: match.name, detail: `${match.category} · ${match.town}` })
                      }
                      style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                      <ThemedText type="smallBold">{match.name}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {match.category} · {match.town}
                      </ThemedText>
                    </Pressable>
                  ))}
                {showMatches && matches.length === 0 && (
                  <ThemedText type="small" themeColor="textSecondary">
                    No business found with that name. They need to be on Shopfront before you can tag them.
                  </ThemedText>
                )}
                {ownTarget && (
                  <ThemedText type="linkPrimary" onPress={() => setTarget(ownTarget)}>
                    Post about {ownTarget.name} instead
                  </ThemedText>
                )}
              </>
            )}
          </View>

          <View style={styles.section}>
            <ThemedText type="smallBold">3. Say something about it (optional)</ThemedText>
            <TextField
              label="Caption"
              value={caption}
              onChangeText={setCaption}
              maxLength={300}
              multiline
              style={styles.multiline}
            />
          </View>

          <Button title="Post" onPress={post} busy={posting} disabled={!video || !target || posting} />
          {posting && (
            <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
              Uploading. Keep the app open until it finishes.
            </ThemedText>
          )}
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
    gap: Spacing.four,
  },
  section: {
    gap: Spacing.two,
  },
  card: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  multiline: {
    minHeight: 90,
    paddingTop: Spacing.two,
    textAlignVertical: 'top',
  },
  note: {
    textAlign: 'center',
  },
});
