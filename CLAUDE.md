# Shopfront (working name)

A short-video app where every video is tagged to a business and viewers tap to enquire. Leads stay inside the app. The owner is not a developer, so explain changes in plain English.

- `apps/mobile`: Expo app (Expo Router, TypeScript). See `apps/mobile/AGENTS.md` for Expo rules; use `npx expo install` for packages.
- `supabase/migrations`: SQL run by hand in the Supabase SQL editor, in order. Never edit an applied migration; add a new numbered file.
- `supabase/tests`: security checks to run against a scratch Postgres (see its README).

How the app is laid out:
- `src/app/index.tsx` is the main screen. It holds the bottom bar and keeps the four tabs in `src/screens` loaded.
- Other files in `src/app` are screens pushed on top (business page, single video, enquiry form, post, lead, settings).
- `src/lib/api.ts` holds every database call. `src/lib/video-upload.ts` holds picking and uploading video.
- The app reads videos from the `video_cards` view, not the `videos` table.

Rules:
- Every video must be tagged to a business. Do not add a way to post without one.
- People may only write the columns granted to them in the migration. Counts, the admin flag and a lead's referrer are set by the database, never by the app.
- New tables need row level security and explicit grants for every kind of access the app uses, including `select` (Supabase no longer grants anything automatically), plus a test in `supabase/tests/security.sql`.
- Leads are private to the customer who sent them and the business they went to.
- Anything where the public can post needs report and block to keep working. Apple requires it.
- UK conventions: en-GB dates, British English in the UI.
- Before finishing: `npx tsc --noEmit` in `apps/mobile`, and run the database tests if SQL changed.
