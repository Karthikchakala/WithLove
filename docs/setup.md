# Setting up

You need about an hour, a Google account and free accounts on Supabase and Vercel. Do the parts in order.
You can stop after any part and use what works so far. Menus on these sites change, so names may differ slightly.

## 0. Try it with no keys

```powershell
npm install
npm run dev
```

Open http://localhost:3000/admin. This is local test mode: no login, and everything stays in the `.data` folder.

## 1. Make your settings file

Copy `.env.example` and name the copy `.env.local`. Every value below goes in there.

```powershell
Copy-Item .env.example .env.local
```

Put your Google address in `ADMIN_EMAIL`. After each part, test what you've filled in:

```powershell
npm run check-setup
```

The dashboard's **Setup** page shows the same checks. Restart `npm run dev` after changing the file.

## 2. Supabase: database, photos and sign-in

1. Create a project at https://supabase.com/dashboard. Choose the **Mumbai** region. Make the database password from
   letters and numbers only, and keep it.
2. Open **SQL Editor**. Paste in all of `supabase/migrations/0001_init.sql` and run it. Do the same with `0002_photo_bucket.sql`, `0003_unique_people.sql` and `0004_undo_delete.sql`.
3. **Project Settings → API Keys**: copy the publishable key to `SUPABASE_PUBLISHABLE_KEY` and the secret key to
   `SUPABASE_SECRET_KEY`. The project URL goes in `SUPABASE_URL`.
4. **Connect → Transaction pooler**: copy the address to `DATABASE_URL` and put your database password in it.

Google sign-in:

1. Open https://console.cloud.google.com and create a project.
2. Under **Google Auth Platform**, fill in the app name and your email, and choose **External**.
3. Under **Clients**, create a **Web application** client. Add this redirect address, with your own project's name:
   `https://YOUR-PROJECT.supabase.co/auth/v1/callback`
4. In Supabase, **Authentication → Sign In / Providers**: turn on **Google** and paste in the client ID and secret.
   Turn **Email** off, so Google is the only way in.
5. In Supabase, **Authentication → URL Configuration → Redirect URLs**: add `http://localhost:3000/auth/callback`.

Filling in `SUPABASE_URL` ends local test mode. People and events you added there don't move across.

## 3. Gmail: reminders to yourself

1. Turn on 2-Step Verification for your Google account.
2. Create an app password at https://myaccount.google.com/apppasswords and put its 16 letters in `GMAIL_APP_PASSWORD`.
3. Make a `CRON_SECRET`:

```powershell
-join ((48..57) + (97..122) | Get-Random -Count 32 | ForEach-Object { [char]$_ })
```

On the Setup page, **Send a test email** should reach your inbox.

## 4. Gemini: writing help (optional)

Create a key at https://aistudio.google.com/apikey and put it in `GEMINI_API_KEY`.
On the free plan Google may use what is sent to improve its products. The app sends only a first name, the occasion and
the notes you allow. It never sends notes marked "Never mention".

## 5. Google Drive: full-size photos (optional)

1. In the Google Cloud project from part 2, enable the **Google Drive API**.
2. Create a second **Web application** client. Add this redirect address:
   `http://localhost:3000/admin/api/drive/callback`
3. Put its ID and secret in `GOOGLE_DRIVE_CLIENT_ID` and `GOOGLE_DRIVE_CLIENT_SECRET`, then restart the app.
4. Under **Audience**, set the app to **In production**. While it says "Testing", Google ends the permission after 7 days.
5. On the Setup page, press **Connect Google Drive**. Put the value it shows in `GOOGLE_DRIVE_REFRESH_TOKEN` and restart.

The app can only see files it created itself.

## 6. Put it online

1. Push the project to a **private** GitHub repository.
2. In Vercel, import it. Under **Environment Variables**, add every value from `.env.local`, plus `SITE_URL` with the live address.
3. Add the live address in two places:
   - Supabase **Redirect URLs**: `https://YOUR-SITE/auth/callback`
   - The Drive client's redirect addresses: `https://YOUR-SITE/admin/api/drive/callback`
4. Deploy. `vercel.json` starts the reminders at 8 AM and 8 PM India time. On the free plan they can be up to 15 minutes late.

## Manual test

Use a made-up person. Tick these off on the live site, on a phone as well as a laptop.

- [ ] Setup shows **Working** beside every service you filled in.
- [ ] `/admin` in a private window asks you to sign in, and a different Google account is refused.
- [ ] Add a person with a birthday, and two notes.
- [ ] Add a birthday event with photos, a song, a message and a 3D scene. Try **Help me write**.
- [ ] Before it is ready, the link says there's nothing there.
- [ ] Mark it ready. Before the date, the link counts down.
- [ ] Turn the date lock off and open the link on a phone. Allow the microphone and blow. The candles go out, and the song plays.
- [ ] Open it again and refuse the microphone. Tapping the candles still works.
- [ ] The dashboard now says **Opened**.
- [ ] Add one of each: letter, memory (kept, never sent), festival, anniversary, other. A festival sent to two people gives two links.
- [ ] Add an event for tomorrow. An email arrives after 8 PM, and another after 8 AM on the day.
- [ ] If you connected Drive, the photo is in the folder **WithLove originals**.
- [ ] Pause the made-up person and check their link stops, then resume and delete them.

## Backups

**Setup > Download backup** saves all people, notes, events, messages and links as one file. Keep it private. It lists photos but doesn't hold them: they stay in Supabase storage, with originals in Google Drive.

To restore one, put the address of an empty database that already has its tables into `DATABASE_URL`, then run:

```
npm run restore-backup -- withlove-backup-2026-12-27.json
```

It refuses to touch a database that already has anything saved. Photos show again only if it's the same Supabase project.
