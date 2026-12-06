# Shopfront (working name)

A short-video app where every video is about a real business. People swipe through videos, and under each one is a button (Enquire, Book or Get a quote). Tapping it sends that business the viewer's name, number and message. The business sees its leads in an inbox inside the app.

Anyone can post, but every video must be tagged to a business. So a customer can post "just had these fitted" about a business, and if someone enquires from that video the app records who referred them.

## What is in this repo

| Folder | What it is |
| --- | --- |
| `apps/mobile` | The app, built with Expo (React Native) for iPhone and Android |
| `supabase/migrations` | The database: profiles, businesses, videos, likes, leads, reports, blocks, and video storage |
| `supabase/tests` | Checks that the security rules do their job |
| `docs` | Setup guide |

## What works in version one

- Create a login, then choose **Watching and booking** or **I have a business**.
- **Home**: a full-screen swipe feed, newest first. Tap a video to pause it. Tap the heart to like it.
- **The button**: under every video. It opens a short form and sends a lead to the business.
- **+**: record or choose a video (up to 60 seconds), pick the business it is about, add a caption, post.
- **Search**: find a business by name, town or type of work.
- **Leads** (business accounts): every enquiry, newest first, with a badge for new ones. New leads appear while the app is open. Open one to call, text and mark it Contacted, Won or Lost.
- **Enquiries** (everyone): the enquiries you have sent.
- **Profile**: your business details, your videos, and videos customers have posted about you.
- **Business pages**: details, the button, and a grid of their videos.
- **Safety**: report a video, block a person, take down a video about your own business. Three reports from different people take a video out of the feed until an admin looks.
- **Settings**: change your name, unblock people, sign out, delete your account.

## What is not built yet

1. **Proper video streaming.** Videos are stored as plain files in Supabase storage. That is fine for testing, but for real use they should go through a video service (Cloudflare Stream or Mux) so they start instantly on any connection. The upload code is in one file (`apps/mobile/src/lib/video-upload.ts`) so this is a contained change.
2. **Push notifications** for new leads. Right now leads only appear live while the app is open.
3. **Payments and commission.** Nothing charges anyone yet. Each lead already records the video it came from and who posted it (`referrer_id`), which is what commission will be worked out from.
4. **A web version** so a shared link opens in a browser.
5. **An admin screen** for reports. For now reports are handled in the Supabase SQL editor (see the setup guide).
6. **Real terms and a privacy policy.** The wording in `apps/mobile/src/components/terms-sheet.tsx` is a placeholder.
7. **App Store build.** The app name, icon and bundle identifier (`uk.shopfront.app`) are placeholders.

## Getting started

Follow [docs/SETUP.md](docs/SETUP.md).
