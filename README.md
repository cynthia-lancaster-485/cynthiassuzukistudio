# Cynthia's Suzuki Studio

An all-in-one app for a Suzuki violin studio. Students log practice with a built-in timer, follow weekly assignments, track Suzuki skills charts, and earn gems and medals. Parents read lesson notes, book lesson times, and see tuition. The teacher manages lessons, the schedule, billing, and announcements in one place.

## How it works

Everyone signs in to the same app and sees the pages for their role.

**Teacher**
- Creates lessons with notes and assignments, written from scratch or attached from a reusable library.
- Tracks each student on Taught / Developing / Completed skills charts for Pre-Twinkle through Book 4, following Kirsten Wartberg's *Step by Step* series.
- Runs the weekly lesson schedule and studio calendar, and opens or closes parent sign-ups.
- Sets up challenges, prizes and medals.
- Records tuition payments and expenses, and exports them as CSV.

**Parents**
- See their child's practice week, lesson notes and assignments.
- Sign up for lesson times and add them to Apple or Google Calendar.
- Check their tuition balance and message the teacher.

**Students**
- Practice with a timer, metronome and checklist of the week's assignments.
- Earn gems for practicing, spend them in the prize shop, and collect medals.
- Follow their progress on their skills chart and share recordings.

## Running it

The app is a static site. Sign-in, the database, and files live on Supabase. Hosting is Cloudflare Pages. [SETUP.md](SETUP.md) walks through creating those accounts, where each key goes, and inviting a parent. Children do not get their own login. A parent uses **Practice as** to open a child’s practice screen.

For local development, copy `.env.example` to `.env` and fill in the Supabase URL and anon key:

```bash
npm install
npm run dev
```

`npm test` checks that the sample studio still round-trips into database rows. `npm run test:rls` checks that one parent cannot read another family’s children, payments, chat, or lessons. That test needs PostgreSQL on this machine.

## License

[MIT](LICENSE) © 2026 Cynthia Lancaster
