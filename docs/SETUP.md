# Setting up Shopfront

This gets the app running on your own phone. It is the same routine as Solar Cert: a Supabase project for the database, then Expo Go on your phone. Allow about 30 minutes.

## 1. Create the database (Supabase)

1. At [supabase.com](https://supabase.com) click **New project**. Pick the **London (eu-west-2)** region. Save the database password somewhere safe. Use a new project, not the Solar Cert one.
2. When the project is ready, open **SQL Editor**, click **New query**, paste in the whole of [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql) and click **Run**. You should see "Success". Then do the same with [`supabase/migrations/0002_grants.sql`](../supabase/migrations/0002_grants.sql). Run each file once, in that order.
3. In the **Authentication** settings, find the **Email** sign-in provider and switch off **Confirm email** while you are testing. Otherwise every test account has to click a link in an email before it can sign in.
4. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key. You need both in the next step.

## 2. Run the app on your phone

1. On your computer, download this repo (GitHub → **Code → Download ZIP**, or `git clone`).
2. In the `apps/mobile` folder, copy `.env.example` to a new file called `.env` and paste in the Project URL and anon key from step 1.
3. Open a terminal in `apps/mobile` and run:

   ```bash
   npm install
   npx expo start
   ```

4. Scan the QR code with your phone camera (iPhone) or the Expo Go app (Android). The app opens on your phone.

If `npm install` complains about package versions, run `npx expo install --fix` and then `npx expo start` again.

## 3. Try it

You need two logins to see the whole loop, so use two email addresses.

1. **Business account.** Tap **Create an account**, then choose **I have a business** and fill in the details.
2. Tap **+**, record or choose a short video, add a caption and tap **Post**. It appears at the top of **Home**.
3. Go to **Profile → Settings → Sign out**.
4. **Customer account.** Create a second account and choose **Watching and booking**.
5. On **Home**, tap the button under the video, fill in the form and send it.
6. Sign out, sign back in as the business, and open **Leads**. The enquiry is there. Open it to call, text or change its status.

To see a referral: as the customer, tap **+**, post a video and tag the business. Then enquire from that video with a third account. The lead shows who posted the video.

## 4. Looking after reports

There is no admin screen yet, so reports are handled in the Supabase **SQL Editor**.

See open reports:

```sql
select r.created_at, r.reason, r.details, v.id as video_id, v.caption, v.status, p.display_name as posted_by
from reports r
join videos v on v.id = r.video_id
join profiles p on p.id = v.author_id
where r.resolved_at is null
order by r.created_at desc;
```

Remove a video (paste its `video_id`), or put one back:

```sql
update videos set status = 'removed' where id = 'VIDEO-ID-HERE';
update videos set status = 'live' where id = 'VIDEO-ID-HERE';
```

Mark a video's reports as dealt with:

```sql
update reports set resolved_at = now() where video_id = 'VIDEO-ID-HERE';
```

A video reported by three different people is removed from the feed automatically until you put it back.

## 5. Things to know

- Videos are limited to 60 seconds and 50 MB. iPhone videos are shrunk to 720p before upload.
- Videos are stored as plain files for now, so they can be slow to start on a weak signal. Proper streaming is the next job.
- Deleting an account removes its videos from the app but leaves the video files in storage. They can be cleared from **Storage → videos** in Supabase.
- The app name, icon and the wording on the **Rules and terms** screen are placeholders.

## Stuck?

Copy the error message into this project's chat and Claude will help.
