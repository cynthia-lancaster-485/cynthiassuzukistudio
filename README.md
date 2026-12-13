# Cynthia's Suzuki Studio

Cynthia's Suzuki Studio is an all-in-one app for a Suzuki violin studio. Students log practice with a built-in timer, follow weekly assignments, track Suzuki skills charts, and earn gems and medals. Parents read lesson notes, book lesson times, and see tuition. The teacher manages lessons, the schedule, billing, and announcements in one place.

It's built as a web app that can be installed on a phone's home screen, so families don't need an app store.

## Features

### Teacher
- **Dashboard**: this week's lessons, who needs a practice nudge, monthly tuition collected, active challenges and recent practice.
- **Students**: each student has tabs for Lessons, Skills chart, Practice log, Progress, Gems and Settings.
- **Lessons**: create a lesson with notes and assignments, either written from scratch or attached from the library. Assignments support formatted text and file attachments.
- **Calendar & schedule**: week, day and month views. Parent sign-ups can be turned on and off, and you can add studio events such as group lessons, recitals and closures.
- **Skills charts**: Taught / Developing / Completed checklists for Pre-Twinkle and Books 1–4, following Kirsten Wartberg's *Step by Step* series. You can edit the charts.
- **Library**: reusable assignments with search, filters, bulk import, and assigning several items to several students at once.
- **Challenges, leaderboard, rewards and medals**: goals students complete for gems, a prize shop, and medals earned automatically or awarded by hand.
- **Families**: parent and student accounts, studio join code, and student PINs.
- **Billing**: monthly tuition by family, payment recording (cash, check and others), charges and credits, and a combined income and expense list with CSV export.

### Parents
- Dashboard with practice progress, weekly sign-off, announcements and recent lessons.
- Read-only lesson pages with notes and assignments.
- Lesson time sign-up when open, and adding lessons to Apple or Google Calendar.
- Tuition balance and payment history.
- Chat with the teacher.

### Students
- Practice session with timer, metronome and assignment checklist.
- Skills chart progress path, challenges, leaderboard, gem history, prize shop and medals.
- Recording uploads to the activity feed.

## Project status

This is a working **prototype**. The whole app is a single `index.html` file, and data is saved in the browser's local storage, so it is not yet shared between devices or users. Sign-in is simulated: the start screen lets you pick any sample account.

## Running it locally

No build step is needed.

```bash
# any static file server works, for example:
npx serve .
# or
python3 -m http.server 8000
```

Then open the address it prints (for example `http://localhost:8000`). You can also open `index.html` directly in a browser.

To start over with the sample data, go to **Studio settings → Reset demo data**.

## Roadmap

1. Split `index.html` into a proper project structure.
2. Move data to [Supabase](https://supabase.com) (Postgres database, authentication and file storage) with row-level security, so each family only sees its own children.
3. Real sign-in: teacher email and password, parent email invites, and students using the app through their parent's account.
4. Host the front end on [Cloudflare Pages](https://pages.cloudflare.com) with a custom domain.
5. Make it an installable PWA (manifest, icons, offline caching) and add practice reminders.
6. Add a privacy policy, parental consent at sign-up, and data export and deletion.
7. Offer a calendar subscription link that stays up to date automatically.

## Privacy

This app is meant to hold information about children and their families. Never commit real student, family or payment data to this repository. Keep secrets such as Supabase keys in environment files, which are excluded by `.gitignore`.

## License

[MIT](LICENSE) © 2026 Cynthia Lancaster

*Suzuki* and *Step by Step* are referenced to describe the teaching material this studio uses. This project is not affiliated with or endorsed by the Suzuki Association, Alfred Music or Kirsten Wartberg.
