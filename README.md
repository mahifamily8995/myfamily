# VALVIYAZH · வாழ்வியல்

*Your Life. Your Family. Your Future.*

A private family management app — installable on Android and iPhone, with automatic push alerts.

**Modules:** Personal Finance · Expense Tracking · Monthly EMI · Future Planning · Children & Education ·
Classes & Activities · Family Calendar · Tour Planning · Email & Reminders — plus an Admin panel for family
accounts and per-module View/Edit access.

**Built with:** Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 · Supabase (Auth, Postgres with Row Level
Security, Storage, Edge Functions, pg_cron) · Web Push · Resend.

- Currencies: **SGD** (default) and **INR**, per record · Dates: **DD/MM/YYYY** · Timezone: **Asia/Singapore**
- Roles: **Admin**, **Member**, **Viewer** · Records can be private, family-wide or shared with selected people
- Permissions are enforced in the database (RLS), not just hidden in the UI

👉 **[SETUP.md](SETUP.md)** — step-by-step setup, deployment and troubleshooting.

```bash
npm install
# fill in .env.local (see .env.example and SETUP.md)
npm run dev
```
