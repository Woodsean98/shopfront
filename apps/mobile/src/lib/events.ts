// A tiny noticeboard so one screen can tell the feed that something changed
// (a new video was posted, a video was taken down, someone was blocked).

export type FeedEvent =
  | { type: 'refresh' }
  | { type: 'remove-video'; videoId: string }
  | { type: 'remove-person'; userId: string };

type Listener = (event: FeedEvent) => void;

const listeners = new Set<Listener>();

export const feedEvents = {
  emit(event: FeedEvent) {
    listeners.forEach((listener) => listener(event));
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
