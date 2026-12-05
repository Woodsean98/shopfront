import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

// The longest video people can post, and the biggest file the storage bucket accepts.
export const MAX_VIDEO_SECONDS = 60;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export type PickedVideo = {
  uri: string;
  durationMs: number | null;
  mimeType: string;
  fileSize: number | null;
};

// Opens the camera or the phone's library and returns the chosen video.
// Returns null if the person cancels.
export async function pickVideo(source: 'camera' | 'library'): Promise<PickedVideo | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Camera permission is needed to record a video.');
  } else {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error('Photo library permission is needed to choose a video.');
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['videos'],
    videoMaxDuration: MAX_VIDEO_SECONDS,
    // Shrinks iPhone videos to 720p so they upload quickly and play on every phone.
    videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
  };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets || result.assets.length === 0) return null;

  const asset = result.assets[0];
  if (asset.duration != null && asset.duration > (MAX_VIDEO_SECONDS + 1) * 1000) {
    throw new Error(`Videos can be up to ${MAX_VIDEO_SECONDS} seconds long. Please pick a shorter one.`);
  }
  if (asset.fileSize != null && asset.fileSize > MAX_VIDEO_BYTES) {
    throw new Error('That video file is too big (over 50 MB). Try a shorter one.');
  }

  return {
    uri: asset.uri,
    durationMs: asset.duration ?? null,
    mimeType: asset.mimeType ?? 'video/mp4',
    fileSize: asset.fileSize ?? null,
  };
}

// Uploads the video (and a still picture of it) to storage.
// Returns the paths to save on the video row.
export async function uploadVideo(
  userId: string,
  video: PickedVideo
): Promise<{ storagePath: string; thumbnailPath: string | null }> {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const isQuickTime = video.mimeType === 'video/quicktime';
  const contentType = isQuickTime ? 'video/quicktime' : 'video/mp4';
  const storagePath = `${userId}/${stamp}.${isQuickTime ? 'mov' : 'mp4'}`;

  const body = await (await fetch(video.uri)).arrayBuffer();
  if (body.byteLength > MAX_VIDEO_BYTES) {
    throw new Error('That video file is too big (over 50 MB). Try a shorter one.');
  }
  const { error } = await supabase.storage.from('videos').upload(storagePath, body, { contentType });
  if (error) throw error;

  // The still picture is a nice-to-have, so a failure here never blocks the post.
  let thumbnailPath: string | null = null;
  if (Platform.OS !== 'web') {
    try {
      // Loaded only on phones: this package has no web version.
      const VideoThumbnails = await import('expo-video-thumbnails');
      const thumbnail = await VideoThumbnails.getThumbnailAsync(video.uri, { time: 500, quality: 0.6 });
      const picture = await (await fetch(thumbnail.uri)).arrayBuffer();
      const path = `${userId}/${stamp}.jpg`;
      const upload = await supabase.storage.from('videos').upload(path, picture, { contentType: 'image/jpeg' });
      if (!upload.error) thumbnailPath = path;
    } catch {
      thumbnailPath = null;
    }
  }

  return { storagePath, thumbnailPath };
}

// Removes uploaded files again, used when saving the post fails after the upload worked.
export async function removeUploads(paths: (string | null)[]): Promise<void> {
  const real = paths.filter((path): path is string => !!path);
  if (real.length > 0) await supabase.storage.from('videos').remove(real);
}
