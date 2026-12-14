# Setting up Cynthia’s Suzuki Studio

This is the real app: one website for the teacher and the parents, with the same information on a phone and a laptop. Children do not get their own login. A parent opens the app and taps **Practice as** the child’s name.

You will create two free accounts (Supabase and Cloudflare) and paste two values into Cloudflare. You do not need to write code.

## The two keys, and where each one goes

Supabase gives you three things under **Project Settings → API**:

| What you see | Where it goes | Safe to put in the website? |
| --- | --- | --- |
| Project URL | Cloudflare, name `VITE_SUPABASE_URL` | Yes |
| `anon` `public` key | Cloudflare, name `VITE_SUPABASE_ANON_KEY` | Yes. The database rules decide what each person can see. |
| `service_role` `secret` key | Nowhere you type by hand. Supabase’s invite and cleanup functions already receive it. | **No.** Never put this in Cloudflare, in the website, or in email. |

If a screen asks you to paste a key and you are not sure which one, use the anon public key. If the only key left is labeled secret or service_role, stop.

## 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com) and create a free account.
2. Click **New project**. Name it something like `suzuki-studio`. Pick a database password and **save that password** in your password manager. Choose a region close to you.
3. Wait until the project says it is ready.

## 2. Create the tables

1. In the project, open **SQL Editor → New query**.
2. Open the file `supabase/migrations/20261213120000_init.sql` from this project on your computer, select all of it, and paste it into the query.
3. Click **Run**. It should finish without an error.
4. Open **Table Editor**. You should see tables such as `users`, `lessons`, and `payments`. `groups` is there on purpose. The app does not show a Groups page.

That SQL also creates two private file areas:

- **recordings** — 20 MB maximum per file. Video and audio only.
- **attachments** — 8 MB maximum per file. PDFs, pictures, and short audio or video.

Check **Storage**. Both buckets should be listed and marked private. If the SQL could not create them, create them yourself with those names, leave **Public bucket** off, and set the file size limits above.

## 3. Turn on sign-in email

1. Open **Authentication → Providers → Email**. Leave Email turned on.
2. Open **Authentication → URL configuration**.
   - **Site URL**: you will set this to the Cloudflare address in step 6. Until then, `http://127.0.0.1:5173` is fine.
   - **Redirect URLs**: add the Cloudflare address once you have it, for example `https://your-name.pages.dev` and `https://your-name.pages.dev/**`. Also add your own domain later if you buy one.
3. Open **Authentication → Email templates → Invite user**. The default template is fine. You can change the wording to sound like you. The link in the template must stay. That link is how a parent sets a password.
4. The free plan sends only a few emails per hour. For a studio of about 20 families that is enough if you invite them a few at a time. If mail starts failing, Supabase’s docs explain how to add your own email sender. You do not need that on day one.

Parents are invited by email. They do not use the studio join code to create an account. Children never get an email login.

## 4. Publish the two helper functions

These run on Supabase, not in the browser.

- `invite-parent` sends the parent’s invite when you add a family.
- `purge-recordings` deletes recordings older than 30 days, including the file. The free plan has 1 GB of file space, so old recordings are removed on purpose. Assignment files the teacher attaches are kept until you delete them.

The cleanup is a scheduled function, not a database job with a secret pasted into SQL. Supabase already gives the function the secret key. A database job would have to store that key in the database, which we do not do.

**Easiest path if you have the Supabase CLI installed** (or someone can run it once):

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase functions deploy invite-parent
npx supabase functions deploy purge-recordings --no-verify-jwt
```

`YOUR_PROJECT_REF` is the short id in the project URL (`https://YOUR_PROJECT_REF.supabase.co`).

Then open **Edge Functions → purge-recordings → Schedules** (or **Integrations → Cron**) and run it once a day. Add a secret named `CRON_SECRET` under **Edge Functions → Secrets** (any long random phrase) and send that same phrase as the header `x-cron-secret` if the scheduler asks for headers. Supabase’s built-in scheduler can also call the function with the service role. Either way is fine.

If you cannot use the CLI, open **Edge Functions → Deploy a new function** and paste `supabase/functions/invite-parent/index.ts` into a function named `invite-parent`, then the same for `purge-recordings`. Turn **Verify JWT** off only for `purge-recordings`.

You can add families before this step. The family is saved either way. If the invite email does not send, the app says so. Use **Resend invite** on that family’s page after the function is deployed.

## 5. Put the website on Cloudflare Pages

1. Create a free account at [Cloudflare](https://dash.cloudflare.com) and open **Workers & Pages → Create → Pages → Connect to Git**.
2. Choose this repository and the branch you want to publish (not necessarily `main` until the pull request is merged).
3. Build settings:
   - Framework preset: None
   - Build command: `npm run build`
   - Build output directory: `dist`
4. **Environment variables** (this is the important part). Add both of these for Production:
   - `VITE_SUPABASE_URL` = the Project URL from step 1 of “The two keys”
   - `VITE_SUPABASE_ANON_KEY` = the anon public key
5. Save and deploy. Cloudflare will give you an address ending in `.pages.dev`.
6. Copy that address back into Supabase **Authentication → URL configuration** as the Site URL, and add it under Redirect URLs. Then invite emails will return people to the real site.

A custom domain (your own web address) can be added later under the Pages project → **Custom domains**. Do the `.pages.dev` address first so you know sign-in works.

## 6. Create your teacher login

1. In Supabase, open **Authentication → Users → Add user → Create new user**.
2. Use your real email and a password you will remember. Turn on **Auto Confirm User** if you see it.
3. Open that user and copy the **User UID** (a long id with dashes).
4. Open **SQL Editor** and run this, with your email and the UID pasted in:

```sql
insert into public.users (id, auth_id, role, name, email)
values ('t1', 'PASTE-THE-USER-UID', 'teacher', 'Cynthia Lancaster', 'you@email.com');
```

5. Open the Cloudflare site and sign in with that email and password. You should see the teacher home page. The phone and the laptop show the same studio after this, because the data is no longer stored only in one browser.

The first time you sign in, the app adds the skills charts and the starter medals if they are not there yet.

## 7. Invite a parent

1. On the teacher site, open **Families → Add family**.
2. Type the parent’s name, their email, and the first student if you want.
3. The parent gets an email. They open the link, choose a password, and land on the site.
4. Before they can see the studio, they must check the box agreeing to the privacy policy (`/privacy.html`).
5. They should see only their own children, be able to open **Lesson schedule** and pick a time when sign-ups are open, and see their balance under **Billing**.
6. On the parent home page (or in the side menu) they tap **Practice as** the child’s name. That is the student screen. The practice timer logs a session, and it shows up on your teacher dashboard.

To remove a family completely, open the family, go to **Parent details**, and use **Delete this family’s data**. It asks you to confirm. This cannot be undone.

## 8. Install it on a phone

1. Open the Cloudflare address in Safari (iPhone) or Chrome (Android).
2. iPhone: Share → **Add to Home Screen**. Android: the browser menu → **Install app** or **Add to Home screen**.
3. The icon opens the studio without the browser bar. The shell of the app can open offline. Practice logs and the rest need a connection, and they save to Supabase when you are online.

## 9. Backups

The free Supabase plan does not keep automatic backups. In the app, open **Studio settings** and click **Download backup**. That downloads one JSON file of everything you can see as the teacher. Keep that file somewhere private (not in email). Do this after you have entered real families, and again every so often.

## Sample families (optional, for testing only)

The file `scripts/seed.mjs` can load the old sample families (Hannah Nguyen, and so on) so you can click around before real parents join. Do **not** run this after your real families are in the database. It writes those sample rows over the same ids.

On your computer, with the service role key only in your own terminal (not in Cloudflare):

```bash
export SUPABASE_URL="https://YOUR-PROJECT.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="the-secret-service-role-key"
npm run seed -- --sample
```

Every sample login uses the password `ViolinStudio-demo`. Priya’s sample parent is the one who still has to accept the privacy policy. Change or delete these people before you invite real families.

## If something goes wrong

- **“Almost ready” on the site** means Cloudflare is missing `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY`. Add them and redeploy. A new value is only picked up when the site is built again.
- **“No studio profile is linked to this email”** means the person can sign in, but there is no matching row in `users`. Teachers need the SQL in step 6. Parents need an invite from Families, sent to that same email.
- **Invite email never arrives** means `invite-parent` is not deployed yet, or the free email limit was hit. Check **Authentication → Users** to see if the parent was created, and use **Resend invite**.
- **A parent sees another family’s child, balance, or messages.** That should be impossible. Stop and do not ignore it. The rules are in the SQL file and are checked by `scripts/rls-test.sql`.
