# VALVIYAZH â€” Setup Guide

Everything you need to do, in order, to get VALVIYAZH running for your family.
Plan for about **1â€“2 hours** the first time. Steps marked **(optional)** can be done later.

**What you will set up**

| Piece | What it does | Cost |
|---|---|---|
| **Supabase** | Database, logins, file storage, scheduled reminders | Free plan is enough |
| **Vercel** | Hosts the website / phone app | Free (Hobby) plan |
| **Resend** *(optional)* | Sends reminder & invite emails | Free plan (3,000 emails/month) |
| **GitHub** | Stores the code (already done: `mahifamily8995/myfamily`) | Free |

Phone push notifications need **no extra account** â€” they use the keys already generated in your `.env.local`.

---

## 1. Create the Supabase project and find your keys

1. Go to <https://supabase.com> â†’ **Sign in** (you can use your GitHub account) â†’ **New project**.
2. Fill in:
   - **Name:** `valviyazh`
   - **Database password:** click *Generate a password* and **save it in your password manager**.
   - **Region:** **Southeast Asia (Singapore)** â€” closest to you, so the app is fast.
3. Click **Create new project** and wait ~2 minutes.
4. Open **Project Settings â†’ API Keys** (or **Settings â†’ API**). Copy these three values somewhere safe:

| Value in Supabase | Goes into `.env.local` as | Secret? |
|---|---|---|
| **Project URL** (e.g. `https://abcd1234.supabase.co`) | `NEXT_PUBLIC_SUPABASE_URL` | No |
| **Publishable key** (`sb_publishable_â€¦`) *or* legacy **anon** key | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No |
| **Secret key** (`sb_secret_â€¦`) *or* legacy **service_role** key | `SUPABASE_SERVICE_ROLE_KEY` | **YES â€” never share** |

> The **project ref** is the part before `.supabase.co` in the Project URL (here `abcd1234`). You will need it in step 4.

---

## 2. Run the SQL files (in this order)

The files are in [`supabase/migrations/`](supabase/migrations/). For **each** file:

1. In Supabase, open **SQL Editor â†’ New query**.
2. Open the file in VS Code, select all (`Ctrl+A`), copy (`Ctrl+C`), paste into the SQL Editor.
3. Click **Run** (or `Ctrl+Enter`). You should see **"Success. No rows returned"**.

| Order | File | What it creates |
|---|---|---|
| 1 | `001_schema.sql` | All tables |
| 2 | `002_functions_triggers.sql` | Permission checks, new-user trigger, calendar feed, reminder engine |
| 3 | `003_rls.sql` | Row Level Security (who can see/edit what) |
| 4 | `004_storage.sql` | Private bucket for children's documents |
| 5 | `005_seed.sql` | The 9 modules, 23 expense categories, default settings |
| 6 | `006_push.sql` | Phone push notification tables |
| 7 | `007_cron.sql` | **Not yet** â€” run it in **step 4.6**, after the email function is deployed |

Files 1â€“6 are safe to run again if something goes wrong part-way.

**Check it worked** â€” run this in a new SQL Editor query:

```sql
select
  (select count(*) from public.modules)              as modules,     -- expect 9
  (select count(*) from public.expense_categories)   as categories,  -- expect 23
  (select count(*) from storage.buckets where id = 'child-docs') as bucket, -- expect 1
  (select count(*) from pg_policies where schemaname = 'public') as policies; -- expect 60+
```

Also open **Table Editor**: you should see tables like `profiles`, `expenses`, `emis`, `trips`â€¦, each with a **RLS enabled** badge.

---

## 3. Auth settings in Supabase

### 3.1 Email login

**Authentication â†’ Sign In / Providers**:

- **Email** provider: **Enabled**.
- **Allow new users to sign up:** **OFF**. This is a private family app â€” only the Admin creates accounts. (You can still create users from the dashboard and from the app's Admin page.)
- **Confirm email:** can stay ON (accounts you create are confirmed automatically).

### 3.2 Site URL and Redirect URLs

**Authentication â†’ URL Configuration**:

- **Site URL:** `http://localhost:3100` for now. After deploying (step 8) change it to your live address, e.g. `https://valviyazh.vercel.app`.
- **Redirect URLs** â€” add both:
  - `http://localhost:3100/**`
  - `https://YOUR-APP.vercel.app/**` (add once you know the Vercel address)

### 3.3 Email templates (so invite & password-reset links work on any phone)

**Authentication â†’ Emails â†’ Templates** (sometimes called *Email Templates*):

**Invite user** â€” replace the link in the message body with:

```html
<h2>You're invited to VALVIYAZH</h2>
<p>Your family Admin created an account for you.</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/reset-password">Accept the invitation and set your password</a></p>
```

**Reset password** â€” replace the link with:

```html
<h2>Reset your VALVIYAZH password</h2>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password">Choose a new password</a></p>
```

Click **Save** on each.

### 3.4 Send auth emails through Resend *(optional, recommended)*

Supabase's built-in email server only sends a **few emails per hour** and only to team members. Once you have Resend (step 4.1), go to **Authentication â†’ Emails â†’ SMTP Settings â†’ Enable custom SMTP**:

| Field | Value |
|---|---|
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | your Resend API key |
| Sender email | e.g. `noreply@your-domain.com` (must be on your verified domain) |
| Sender name | `VALVIYAZH` |

> You don't strictly need this: you can always create accounts with an **initial password** instead of an email invite.

---

## 4. Email reminders, phone alerts and the scheduled job

How it works: every 15 minutes, a scheduled job in the database (`pg_cron`) creates the due notifications (EMIs, reminders, birthdays, school dates), then calls a small Supabase **Edge Function** named `send-notifications`, which sends the **emails** (through Resend) and the **phone push alerts**.

### 4.1 Resend account *(optional â€” skip if you only want in-app + phone alerts)*

1. Sign up at <https://resend.com>.
2. **Domains â†’ Add domain** â†’ enter a domain you own (e.g. `yourfamily.com`) â†’ add the DNS records it shows at your domain registrar â†’ wait until it says **Verified**.
   - *No domain?* You can test with the sender `onboarding@resend.dev`, but Resend will then only deliver to **your own** Resend login email.
3. **API Keys â†’ Create API key** (permission: *Sending access*). Copy it (`re_â€¦`).

### 4.2 Make a cron secret

This random password protects the Edge Function. In a PowerShell terminal run:

```powershell
[guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")
```

Copy the result â€” this is your **CRON_SECRET**.

### 4.3 Deploy the Edge Function (no extra tools needed)

1. In Supabase open **Edge Functions â†’ Deploy a new function â†’ Via Editor**.
2. **Function name:** `send-notifications` (exactly this).
3. Delete the sample code, then paste the whole contents of
   [`supabase/functions/send-notifications/index.ts`](supabase/functions/send-notifications/index.ts).
4. Click **Deploy function**.
5. Open the function's **Details / Settings** and turn **OFF** "**Verify JWT** / Enforce JWT verification". Save.
   (The function is protected by your CRON_SECRET instead.)

> Prefer the command line? `npx supabase login`, `npx supabase link --project-ref YOUR-PROJECT-REF`, then
> `npx supabase functions deploy send-notifications --no-verify-jwt --use-api`.

### 4.4 Add the function secrets

**Edge Functions â†’ Secrets** (or *Manage secrets*) â†’ add each of these:

| Name | Value |
|---|---|
| `CRON_SECRET` | the secret from 4.2 |
| `APP_URL` | your live app address, e.g. `https://valviyazh.vercel.app` (use `http://localhost:3100` until you deploy) |
| `VAPID_PUBLIC_KEY` | copy `NEXT_PUBLIC_VAPID_PUBLIC_KEY` from your `.env.local` |
| `VAPID_PRIVATE_KEY` | copy `VAPID_PRIVATE_KEY` from your `.env.local` |
| `VAPID_SUBJECT` | `mailto:` + your email, e.g. `mailto:you@gmail.com` |
| `RESEND_API_KEY` | *(optional)* the Resend key from 4.1 |
| `EMAIL_FROM` | *(optional)* e.g. `VALVIYAZH <reminders@your-domain.com>` |

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided to the function automatically â€” don't add them.

### 4.5 Turn on the scheduler extensions

**Database â†’ Extensions** (or **Integrations**): enable **pg_cron** and **pg_net**.
(The SQL file also tries to enable them, but enabling them here first avoids permission errors.)

### 4.6 Run `007_cron.sql`

1. Open [`supabase/migrations/007_cron.sql`](supabase/migrations/007_cron.sql) and replace the two placeholders:
   - `YOUR-PROJECT-REF` â†’ your project ref (from step 1)
   - `YOUR-CRON-SECRET` â†’ the secret from 4.2
2. Paste it into the SQL Editor and **Run**.
3. **Don't commit** the edited file with your secret in it â€” undo the edit afterwards (in VS Code: right-click the file â†’ *Discard Changes*), or just don't save it.

**Check it worked:**

```sql
select jobname, schedule, active from cron.job;                        -- 1 row: valviyazh-reminders, */15 * * * *
select status, start_time from cron.job_run_details order by start_time desc limit 5;   -- after 15 min: "succeeded"
select status_code, content from net._http_response order by created desc limit 5;     -- 200 and a small JSON report
```

**Test the function right now** (PowerShell, replace the two values):

```powershell
Invoke-RestMethod -Method Post -Uri "https://YOUR-PROJECT-REF.supabase.co/functions/v1/send-notifications" -Headers @{ "x-cron-secret" = "YOUR-CRON-SECRET" }
```

You should get something like `email: {claimed: 0, sent: 0}; push: {claimed: 0, sent: 0}`. A `401 Unauthorized` means the secret doesn't match.

**Reminder timing** (Admin â†’ Settings in the app): daily EMI/event reminders go out at **08:00 Singapore time** by default, EMIs **3 days before** and on the due day, events/birthdays **1 day before**. Custom reminders fire within 15 minutes of their time.

---

## 5. Fill in `.env.local`

A `.env.local` file already exists in the project folder (it is **not** uploaded to GitHub). Open it in VS Code and replace the placeholders:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://abcd1234.supabase.co      # from step 1
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...            # from step 1
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...                     # from step 1 â€” SECRET
NEXT_PUBLIC_SITE_URL=http://localhost:3100

NEXT_PUBLIC_VAPID_PUBLIC_KEY=BOSR0M7f...                    # already filled in for you
VAPID_PRIVATE_KEY=6GF8NRgl...                               # already filled in â€” SECRET
VAPID_SUBJECT=mailto:you@gmail.com                          # change to your email
```

Save the file. If you ever lose the VAPID keys, make new ones with `npx web-push generate-vapid-keys` and update **both** `.env.local`/Vercel **and** the Edge Function secrets (everyone then turns notifications on again).

---

## 6. Install and run on your computer

You need **Node.js 20 or newer** (you have v24) â€” open a terminal in VS Code (`` Ctrl+` ``) in the project folder:

```powershell
npm install
npm run dev
```

Open <http://localhost:3100>. You should see the purple-and-gold **login page** with the VALVIYAZH banner.

Other useful commands: `npm run build` (check everything compiles), `npm run lint`.

---

## 7. Create your Admin account and add the family

### 7.1 Your Admin account

1. In Supabase: **Authentication â†’ Users â†’ Add user â†’ Create new user**.
2. Enter **your email** and a **strong password**, tick **Auto Confirm User**, click **Create user**.
3. Because it is the **first** account, it automatically becomes **Admin**. Check in the SQL Editor:

   ```sql
   select email, role, relationship from public.profiles;
   ```

   If your role is not `admin` (e.g. you created a test user first), run:

   ```sql
   update public.profiles set role = 'admin', relationship = 'self' where email = 'you@example.com';
   ```

4. Log in at <http://localhost:3100> with that email and password. You'll see all 9 module tiles plus **Admin** in the menu.

### 7.2 Add family members

In the app: **Admin â†’ Family Accounts â†’ Add member**.

| Person | Relationship | Suggested role |
|---|---|---|
| You | Husband / Self | **Admin** (all access) |
| Wife | Wife | **Member** |
| Child 1 | Son / Daughter | **Viewer** (view-only) |
| Child 2 | Son / Daughter | **Viewer** (view-only) |

For each person choose **Set an initial password** (share it with them privately â€” they can change it in *My Profile*) or **Send an email invitation** (needs step 3.3/3.4).

### 7.3 Choose what each person can see

**Admin â†’ Module Access**: tap a cell to cycle **None â†’ View â†’ Edit**.
Example: Wife = *Edit* on everything; children = *View* on Calendar, Classes & Activities, Children & Education, Tour Planning.

Inside each module, every record also has **"Who can see this?"** â€” *Only me*, *Family* or *Selected* people. The database enforces all of this (Row Level Security), not just the screens.

---

## 8. Deploy to Vercel (so phones can use it anywhere)

1. Go to <https://vercel.com> â†’ sign in with **GitHub** (account `mahifamily8995`).
2. **Add New â†’ Project** â†’ import **`mahifamily8995/myfamily`** â†’ Framework: **Next.js** (auto-detected).
3. Open **Environment Variables** and add every line from your `.env.local`, with one change:
   - `NEXT_PUBLIC_SITE_URL` = your Vercel address, e.g. `https://myfamily.vercel.app`
4. Click **Deploy** and wait ~2 minutes. Note the address Vercel gives you.
5. *(Recommended)* **Project Settings â†’ Functions â†’ Function Region â†’ Singapore (sin1)** â€” same region as Supabase, so it's faster. Redeploy.
6. Back in **Supabase**:
   - **Authentication â†’ URL Configuration**: set **Site URL** to the Vercel address and add `https://YOUR-APP.vercel.app/**` to **Redirect URLs**.
   - **Edge Functions â†’ Secrets**: update `APP_URL` to the Vercel address.
7. If you add or change environment variables later, use **Deployments â†’ â‹¯ â†’ Redeploy** so they take effect.

Every `git push` to `main` redeploys automatically.

---

## 9. Install the app on phones and turn on alerts

Do this on **each** family member's phone after they log in.

**Android (Chrome / Samsung Internet / Edge)**
1. Open your Vercel address and log in.
2. Tap **Install app** on the dashboard card (or browser menu â‹® â†’ **Install app / Add to Home screen**).
3. Open VALVIYAZH from the home screen â†’ **Notifications** â†’ **Turn on notifications** â†’ *Allow*.
4. Tap **Send me a test** â€” an alert should pop up within seconds.

**iPhone / iPad (iOS 16.4 or newer)**
1. Open your Vercel address in **Safari** (not Chrome) and log in.
2. Tap **Share** â†’ **Add to Home Screen** â†’ **Add**.
3. Open VALVIYAZH **from the Home Screen icon** (push only works there) â†’ **Notifications** â†’ **Turn on notifications** â†’ *Allow*.
4. Tap **Send me a test**.

Alerts then arrive automatically for EMIs, reminders, birthdays and school dates â€” even when the app is closed.

---

## 10. Troubleshooting

| Problem | Fix |
|---|---|
| App shows an error right after `npm run dev` | `.env.local` values are missing/wrong. Check the Supabase URL and keys (step 5), then stop (`Ctrl+C`) and run `npm run dev` again. |
| "Incorrect email or password" for your admin | Re-check the user exists in **Authentication â†’ Users** and is confirmed. Reset its password there (â‹¯ â†’ *Send password recovery* or set a new one). |
| Logged in but **no module tiles** | You aren't Admin and have no module access. Run the `update public.profiles set role = 'admin' â€¦` query in 7.1, or grant access in **Admin â†’ Module Access**. |
| "You don't have permission to do that" | Working as intended: that person only has *View* access, is a *Viewer*, or the record belongs to someone else. Change access in **Admin â†’ Module Access**. |
| Creating a family member fails with "SUPABASE_SERVICE_ROLE_KEY is not set" | Add the secret key to `.env.local` (locally) or Vercel env vars (live), then restart/redeploy. |
| Invite / reset-password link says "invalid or expired" | Make sure the templates in 3.3 are saved, the **Site URL** is correct, and the link is opened within 24 hours. Or use **Reset password â†’ Set a new password** on the member's page instead. |
| Invite emails don't arrive | Supabase's default mail is heavily rate-limited â€” set up Resend SMTP (3.4) or create members with an initial password. |
| No reminder emails | Check `RESEND_API_KEY` and `EMAIL_FROM` secrets, that your domain is **Verified** in Resend, and `select email_status, email_error from public.notifications order by created_at desc limit 10;` |
| No phone alerts | On the phone: *Notifications â†’ Send me a test*. If "no devices", turn notifications on again. iPhone: must be opened from the Home Screen icon (iOS 16.4+). Check the `VAPID_*` secrets match `.env.local` exactly. |
| Scheduled job not running | `select * from cron.job_run_details order by start_time desc limit 5;` â€” if empty, re-run `007_cron.sql`; if errors, check the project ref and that **pg_net** is enabled. `select * from net._http_response order by created desc limit 5;` shows `401` if the cron secret doesn't match the function's `CRON_SECRET`. |
| Error running a SQL file | Run files strictly in order 001 â†’ 006. Each is safe to re-run, so fix the cause and run the same file again. Copy the exact error message if you need help. |
| Can't delete a family member in Supabase | By design, family data is never deleted silently. Use **Admin â†’ Family Accounts â†’ Deactivate** instead. |
| Vercel build fails | Make sure all environment variables from step 8.3 are present, then **Redeploy**. Run `npm run build` locally to see the same error. |
| `git push` asks for login / is refused | Your PC has two GitHub accounts saved. Run `git credential-manager github login` and sign in as **mahifamily8995**. |

---

### Where things live

| Folder / file | Contents |
|---|---|
| `src/app/` | Pages (login, dashboard, each module, admin) |
| `src/features/<module>/` | Each module's forms, validation and server actions |
| `src/components/` | Shared UI: layout, buttons, cards, modals, forms |
| `src/lib/` | Supabase clients, permission checks, SGD/INR & date formatting |
| `supabase/migrations/` | Database SQL (run in order) |
| `supabase/functions/send-notifications/` | Email + push sender |
| `public/sw.js`, `src/app/manifest.ts` | Phone app (install + push) |
