# Architecture

A private dashboard for one person. Each saved event produces a private web page and link.
The app reminds the owner; the owner forwards the link by hand. **It never contacts friends.**

## Flow

1. `/admin` (owner's Google account only) shows what's coming up, then festival wishes for anyone chosen,
   then five categories: Birthdays, Letters, Memories, Anniversaries, Others. `/admin/people` holds everyone, each with their notes and all their events.
2. A category opens its own form (`src/features/events/schema.ts`) for an existing person or a new one.
3. Saving creates the person if new, the event, and one unfinished card per recipient. Its link shows "not found".
4. The owner previews the page and marks it ready, which turns on `/c/[token]`. Until the date it shows a
   countdown to midnight, unless the lock is switched off for that event.
5. Vercel calls `/api/reminders` at 8 PM the day before and 8 AM on the day. The owner gets one email with the links and
   contact details (`src/features/reminders/`). Each reminder is claimed in the database first, so it is never sent twice.
   A failed one is tried again. Cards already forwarded or opened are skipped.
6. The owner forwards the link and marks it forwarded. The first tap on the page marks it opened.

After a yearly event passes, opening the dashboard prepares next year's card as unfinished.
Every category except memories has a public page. `src/features/gift/` holds what every page shares:
the link rules, photos (which load through the same checks as the page) and the song, a looping 30-second Apple
preview that starts when the gift opens. To add a category, build its page, then add it to `gift/load.ts` and `GiftPage`.

### Festivals, anniversaries and other occasions

These share one page (`src/features/celebration/`): painted doors that part onto a full-screen 3D scene, with the message
and photos below it.
`card.ts` decides the words and the scene. An anniversary is counted from the wedding date.

A festival opens as a greeting card instead of doors (`src/features/festival/`), the same one for every festival in its own colours:
the card, three 3D gift boxes (`templates/Present.tsx`, drawn over ordinary buttons; a blessing, sweets, a scratch card the owner can write), then the 3D scene as the last surprise.
It never shows who it's for: the name isn't even sent to the page. Soft music (`public/music`) plays unless a song was chosen.

`src/features/events/festivals.ts` lists the festivals known by name, with their greeting, blessing, scene and date.
**Once a year, add next year's dates there** for those that follow the moon. Any other festival still works, with the gift box.
Try them at `/test/scene?title=Diwali&photos=5` (also `kind`, `partner`, `template`, `message`, `quality`).

### 3D scenes

A birthday opens step by step (`src/features/birthday/steps/`): letter, photo booth, song, the 3D cake to blow out, and a last wish. It needs at least one photo before the link can be shared; an empty letter gets a ready-made one. Happy birthday music (`public/music`) plays unless they have their own song, which is carried over to each new year. Other categories can open in a 3D scene (`src/templates/`).
The dashboard offers the entries in `registry.ts` for the categories listed in their `kinds`. Their 3D code is listed separately in `scenes.ts`, which only client components may import: when the server could reach it, every friend's page downloaded the whole 3D engine, even the countdown.
Without a template, or on devices without 3D, the message and photos follow the cake directly.
Scenes that write something use the friend's name, or the year for New Year.
Each also needs a 320×400 picture at `public/scenes/<id>.webp` for the dashboard.
To add one: build the scene from `kit.tsx`, `festive.tsx` and `features/stage/`, add it to `scenes.ts`, then give its registry entry a `sky` and `doors`.
Aim for at most 50 draws and 100k triangles. Try it at `/test/blow?template=<id>&quality=low|medium|high|2d`.

### Writing help

`src/features/drafts/` asks Gemini for three drafts; the owner picks one and edits it. Only a first name or nickname, the
occasion and allowed notes are sent. "Never mention" notes, and notes with writing help switched off, never leave the database.

### Original photos

The browser sends the full-size file straight to the owner's Google Drive (`src/lib/drive.ts`), after making the smaller copy
the site shows. The app can only reach files it created. Each reminder run also deletes site photos no event has used for a day;
Drive copies are never touched.

### Setup check

`src/features/setup/checks.ts` tries every service. The Setup page and `npm run check-setup` both use it. See [setup.md](setup.md).

## Running it

- `npm run dev` without `SUPABASE_URL` is local test mode: no login, with the database and photos in `.data/`.
  Production builds never use it and refuse to open the dashboard until the settings under "Needed for the real site" in `.env.example` are filled.
- `/test` pages are open on this computer, but only to the owner on the live site.
- Tests use an in-memory Postgres. `TEST_DATABASE_URL` points the data tests at an empty real one instead.

## Rules

- **Owner access** is checked on the server in every admin page and action, against `ADMIN_EMAIL`.
- **Links close after their day** (midnight to midnight in India), checked on the server for the page and its photos
  (`src/features/events/window.ts`). Nothing is deleted; the owner can reopen one for 24 hours or turn its expiry off.
- **Links** work for anyone who has them, so tokens are random, pages are not indexed, and links can be revoked.
- **Database** access is server-only, through a direct Postgres connection. RLS is on with no policies.
- **One link per person**, even for festivals sent to many. The page of a shared event lists everyone's links.
- **Memories are only stored.** They have no link, date or reminder, and `loadPublicCard` never returns one. The owner looks back at them through the preview. Their photos do join the photo booth on the birthday pages of everyone tagged (`PAGE_PHOTOS` in `events/data.ts`); their words never do.
- **Everyone is saved once.** `0003_unique_people.sql` gives each person a permanent number (WL-001) and refuses a second person with the same name, phone, Instagram ID or email.
- **Pausing a person** (`friends.archived_at`) stops their reminders, new events and links until they are resumed.
- **Deleting a person** (`friends.deleted_at`) hides them everywhere and closes their links. `FROM` in `src/features/events/data.ts` leaves them out, so new queries should use it. The reminders job removes them for good after 30 days.
- **The first time a page is opened**, the owner gets an email (`src/app/c/actions.ts`). It's sent once and not retried; the dashboard shows Opened either way.
- **A backup** (`src/features/setup/backup.ts`) is every table as one file. A new table must be added to its list.
- **The home page's calendar** (`events/calendar.ts`) reads one month at a time from `?month=2027-03`. Yearly events show in every later year. Festivals that follow the moon only show for the years listed in `festivals.ts`, so add each new year's dates there.
- **Festivals start on the home page**, not on a person's profile. (`friends.tier` is no longer used.)
- **Birth years stay on the server**; the page receives only the age.
- **Photos** are compressed in the browser and served from a private Supabase bucket. Google Drive keeps originals.
- **Dates and reminders** use India time (`Asia/Kolkata`).

## Services

Vercel (hosting, Schedules), Supabase (Postgres, Google login, photo storage), Gmail (reminders to the owner only),
Google Drive (original photos), Gemini (message drafts), iTunes Search (songs).

## Light and dark

Pages follow the device until the owner or a friend presses the sun or moon button; the choice is kept in that browser.
`src/lib/theme.ts` sets `data-theme` on `<html>`, and both palettes are in `src/app/globals.css` and `src/app/admin/admin.css`.
The dashboard has a quieter look of its own in `src/app/admin/desk.css`. Sign-in, previews and friends' pages keep the pink one.
Use `--surface`, `--ink` and `--rose` (or `bg-surface`, `text-ink`, `text-rose`) rather than fixed colours. `--berry` is only for
filled buttons. 3D scenes keep their own colours in both modes.
