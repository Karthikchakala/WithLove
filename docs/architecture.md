# Architecture

A private dashboard for one person. Each saved event produces a private web page and link.
The app reminds the owner; the owner forwards the link by hand. **It never contacts friends.**

## Flow

1. `/admin` (owner's Google account only) shows seven categories: Birthdays, Letters, Memories,
   Special Days, Festivals, Anniversaries, Others.
2. A category opens its own form (`src/features/events/schema.ts`).
3. Saving creates the friend if new, the event, and one card per recipient with its link `/c/[token]`.
4. A daily job emails the owner: the link, phone, Instagram and email of everyone due, with copy/open links.
5. The owner forwards the link, then marks the card as forwarded.

After a yearly event passes, the job creates next year's card as a draft with an unused birthday template.
If a card is still a draft when its reminder is due, the email says so and links to the dashboard instead.

## Rules

- **Owner access** is checked on the server in every admin page and action, against `ADMIN_EMAIL`.
- **Links** work for anyone who has them, so tokens are random, pages are not indexed, and links can be revoked.
- **Database** access is server-only. RLS is on with no policies.
- **One link per person**, even for festivals and shared memories.
- **Birthday templates never repeat** for a friend; the database enforces it.
- **Birth years stay on the server**; the page receives only the age.
- **Photos** are compressed in the browser and served from a private Supabase bucket. Google Drive keeps originals.
- **Dates and reminders** use India time (`Asia/Kolkata`).

## Services

Vercel (hosting, Schedules), Supabase (Postgres, Google login, photo storage), Gmail (reminders to the owner only),
Google Drive (original photos), Gemini (message drafts), iTunes Search (songs).
