# Architecture

A private dashboard for one person. Each saved event produces a private web page and link.
The app reminds the owner; the owner forwards the link by hand. **It never contacts friends.**

## Flow

1. `/admin` (owner's Google account only) shows what's coming up, then six categories: Birthdays, Letters,
   Memories, Festivals, Anniversaries, Others. `/admin/people` holds everyone, each with their notes and all their events.
2. A category opens its own form (`src/features/events/schema.ts`) for an existing person or a new one.
3. Saving creates the person if new, the event, and one unfinished card per recipient. Its link shows "not found".
4. The owner previews the page and marks it ready, which turns on `/c/[token]`. Until the date it shows a
   countdown to midnight, unless the lock is switched off for that event.
5. Not built yet: reminder emails to the owner at 8 PM the day before and 8 AM on the day, with the link and contact details.
6. The owner forwards the link and marks it forwarded. The first tap on the page marks it opened.

After a yearly event passes, opening the dashboard prepares next year's card as unfinished.
Every category has a public page. `src/features/gift/` holds what every page shares:
the link rules, photos (which load through the same checks as the page) and the song, a looping 30-second Apple
preview that starts when the gift opens. To add a category, build its page, then add it to `gift/load.ts` and `GiftPage`.

### Festivals, anniversaries and other occasions

These share one page (`src/features/celebration/`): painted doors that part onto a full-screen 3D scene, with the message
and photos below it. A memory uses it too if the owner picks a scene; otherwise it is the pile of prints.
`card.ts` decides the words and the scene. An anniversary is counted from the wedding date.

`src/features/events/festivals.ts` lists the festivals known by name, with their greeting, scene and date.
**Once a year, add next year's dates there** for those that follow the moon. Any other festival still works, with the gift box.
Try them at `/test/scene?title=Diwali&photos=5` (also `kind`, `partner`, `template`, `message`, `quality`).

### 3D scenes

After the cake, a birthday can open into a full-screen 3D scene (`src/templates/`), with the message and photos below it.
The dashboard offers only entries in `registry.ts` that have a `load`, for the categories listed in their `kinds`.
Without a template, or on devices without 3D, the message and photos follow the cake directly.
To add one: build the scene from `kit.tsx`, `festive.tsx` and `features/stage/`, then give its registry entry a `load`, a `sky` and `doors`.
Aim for at most 50 draws and 100k triangles. Try it at `/test/blow?template=<id>&quality=low|medium|high|2d`.

## Running it

- `npm run dev` without `SUPABASE_URL` is local test mode: no login, with the database and photos in `.data/`.
  Production builds never use it and refuse to open the dashboard until every setting in `.env.example` is filled.
- Tests use an in-memory Postgres. `TEST_DATABASE_URL` points the data tests at an empty real one instead.

## Rules

- **Owner access** is checked on the server in every admin page and action, against `ADMIN_EMAIL`.
- **Links** work for anyone who has them, so tokens are random, pages are not indexed, and links can be revoked.
- **Database** access is server-only, through a direct Postgres connection. RLS is on with no policies.
- **One link per person**, even for festivals and shared memories.
- **Birthday templates never repeat** for a friend; the database enforces it.
- **Birth years stay on the server**; the page receives only the age.
- **Photos** are compressed in the browser and served from a private Supabase bucket. Google Drive keeps originals.
- **Dates and reminders** use India time (`Asia/Kolkata`).

## Services

Vercel (hosting, Schedules), Supabase (Postgres, Google login, photo storage), Gmail (reminders to the owner only),
Google Drive (original photos), Gemini (message drafts), iTunes Search (songs).
