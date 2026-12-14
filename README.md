# Group Hub

A private web app for a small group of Android developers who test each other's apps every day.

Google Play asks new developer accounts to run a **closed test with 12+ testers for 14 days** before an app can go to production. Group Hub keeps that effort organised: every member lists their app, opens the others' apps daily, and each owner can see who actually tested and for how many days.

Built mobile-first and installable on the home screen (PWA).

## Features

- **Open sign-up**: anyone with the link creates an account with email and password. Logins last 30 days and renew on every visit.
- **Today**: every member's app as a to-do list, with untested apps first. Tapping **Open app** marks it as tested (with Undo). Counts reset each day. Also shows a progress bar, a 🔥 daily streak and an "All done 🎉" state.
- **My apps**: add your app (name, testing link, emoji, color), then follow:
  - a readiness badge (12 active testers × 14 days)
  - a 14-day timeline per tester, with ✓ if they tested today
  - testers missing for 2+ days, with a **Nudge** email button
  - a one-tap copy of all tester emails for the Play Console
  - a "What to test today" message and an inbox of tester feedback
- **Members**: everyone, their apps and their streaks.
- **Profile**: name, Play Store email, password, install the app, daily reminder.
- **Daily reminder**: an evening push notification if apps are still waiting for your test.

## Tech stack

| Part | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Server Actions, Cache Components) |
| Database | PostgreSQL through Prisma 6 |
| Auth | Email + password (bcrypt), signed JWT in an httpOnly cookie (`jose`) |
| Push | Web Push with VAPID keys (`web-push`) and a service worker |
| Hosting | Vercel (free tier), with a daily Vercel Cron job |

No UI library: plain CSS in `app/globals.css`, with light and dark mode.

## Getting started

Requirements: Node.js 20+ and a PostgreSQL database. A free Neon or Prisma Postgres database works.

```bash
npm install            # also runs `prisma generate`
cp .env.example .env   # or create .env by hand (see below)
npx prisma db push     # create the tables
npm run dev            # http://localhost:3000
```

### Environment variables

Create a `.env` file in the project root. It is ignored by git, so never commit it.

| Variable | What it is |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `SESSION_SECRET` | Long random string used to sign login cookies |
| `APP_TIMEZONE` | When "today" rolls over, e.g. `Europe/Athens` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Push notifications: public key |
| `VAPID_PRIVATE_KEY` | Push notifications: private key |
| `VAPID_SUBJECT` | `mailto:` address of the app owner |
| `CRON_SECRET` | Protects the daily reminder endpoint |

Generate the secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # SESSION_SECRET / CRON_SECRET
npx web-push generate-vapid-keys                                           # VAPID keys
```

Push notifications are optional: without VAPID keys, the reminder is switched off.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run lint` | ESLint |
| `npx prisma db push` | Apply `prisma/schema.prisma` to the database |
| `npx prisma studio` | Browse and edit the data in your browser |

> **Windows:** stop `npm run dev` before running `npx prisma generate`. The dev server locks Prisma's engine file and generation fails with `EPERM`.

## Deploying to Vercel

1. Push this folder to a private GitHub repository.
2. On vercel.com, choose **Add New → Project** and import the repository.
3. Add every variable from the table above under **Environment Variables**.
4. Deploy. The daily reminder runs from `vercel.json` (16:00 UTC).

Every `git push` redeploys. After changing an environment variable, redeploy for it to take effect.

## Project structure

```
app/
  actions.ts            server actions (all writes: auth, testing, apps, profile, push)
  feed/                 Today
  me/                   My apps
  members/              Members
  profile/              Profile
  login/                Log in / sign up
  api/cron/remind/      daily push reminder (called by Vercel Cron)
  manifest.ts, icon*    PWA manifest and icons
components/             client components (test buttons, toasts, forms, PWA, nav)
lib/
  auth.ts, session.ts   login sessions and day helpers
  testing.ts            testing rules (12 testers, 14 days) and streaks
  push.ts               sending push notifications
  db.ts                 Prisma client
prisma/schema.prisma    database schema
proxy.ts                renews the login cookie (rolling 30 days)
public/sw.js            service worker (push notifications)
```

### Adjusting the testing rules

The thresholds live in `lib/testing.ts`:

- `TARGET_TESTERS = 12`
- `TARGET_DAYS = 14`
- `ACTIVE_WINDOW = 3`: days within which a tester counts as active
- `MISSING_AFTER = 2`: days before a tester is flagged

The readiness badge is an estimate. Google counts testers who stay *opted in*, while Group Hub measures daily activity.

## Managing the group

- **Make someone admin:** `npm run make-admin -- their@email.com` (add `--remove` to undo). Admins see the dashboard at `/admin`.
- **Remove a member:** use **Remove** on the admin dashboard, or delete their row in `npx prisma studio`. Their apps, tests and feedback are deleted with it.
