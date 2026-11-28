# FamilyFin — Family Finance Manager

> A modern, mobile-friendly family finance app where every member signs in on their own phone and shares one set of transactions, budgets and reports, synced in real time.

**Tech:** React, Vite, JavaScript, CSS, Supabase (PostgreSQL), Recharts  
**Tools:** GitHub, GitHub Actions, GitHub Pages, Supabase  
**AI Tools:** Claude


- **Live site:** https://mrrammadhav.github.io/familyfin/
- **Repository:** https://github.com/mrrammadhav/familyfin
- **Status:** deployed to GitHub Pages and connected to Supabase. It has **not been run locally or formally tested**, so use the [first-run checklist](#6-first-run-checklist) to verify everything.

---

## Contents

1. [Features](#1-features)
2. [How it works](#2-how-it-works)
3. [Project structure](#3-project-structure)
4. [Setup from scratch](#4-setup-from-scratch)
5. [Upgrading an existing setup](#5-upgrading-an-existing-setup)
6. [First-run checklist](#6-first-run-checklist)
7. [Using the app](#7-using-the-app)
8. [Updating the code later](#8-updating-the-code-later)
9. [Database reference](#9-database-reference)
10. [Troubleshooting](#10-troubleshooting)
11. [Security notes](#11-security-notes)
12. [Limitations and ideas](#12-limitations-and-ideas)

---

## 1. Features

**Accounts and family**
- Email and password registration and login, with sign out.
- Forgot password: emails a reset link, then shows a "Choose a new password" screen.
- Create a family, or join one with an invite code.
- Every member has their own account. Each transaction records who added it.
- The family owner (the person who created it) can remove members. Anyone can leave.
- If the owner leaves, the longest-standing member becomes the owner.

**Money tracking**
- Add, edit and delete income and expense transactions.
- Expense categories: Grocery, Medicine, Transport, Dining, Bills, Education, Shopping, Personal Care, Other.
- Income categories: Salary, Business, Other.
- Payment methods: UPI, Cash, Card, Bank.
- Search transactions by name, category or member.
- A shared monthly budget with a progress bar and an 80% warning.

**Reports and insights**
- Dashboard: balance, this month's income and expenses, budget progress, a spending-by-category chart for this month, and recent transactions.
- Reports: pick any month (or "All time") to see income, expenses, savings, a category bar chart and a category list with percentages.
- Notification bell: budget warnings plus the latest transactions added by other family members. The red dot disappears once you open the panel.

**Sync, backup and settings**
- Real-time sync: a change on one phone appears on the others without refreshing.
- Backup to JSON, export to CSV, and restore from a JSON backup (duplicates are skipped).
- Settings page: change your name and password, see the family, copy the invite code, leave the family, remove members (owner only).

---

## 2. How it works

| Part | What it is | Where it runs |
|---|---|---|
| Website | React + Vite single-page app (Recharts for charts, Lucide for icons) | Hosted free on **GitHub Pages** |
| Backend | **Supabase**: Postgres database, email/password auth, real-time updates | Supabase cloud (free tier) |
| Deployment | A **GitHub Actions** workflow builds the site and publishes it on every push to `main` | GitHub |

- The website is static. It talks to Supabase directly from the browser using the project URL and the **anon (public) key**.
- Those two values are baked in at build time from GitHub Actions secrets (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
- **Row-level security (RLS)** in Postgres decides who can see what: a signed-in user can only read and change data that belongs to their own family. The security is in the database, not in the app code.
- Joining or creating a family goes through database functions (`create_family`, `join_family`), so nobody can put themselves into a family without its invite code.

---

## 3. Project structure

```
familyfin/
├── .github/workflows/deploy.yml   Builds and deploys to GitHub Pages
├── .env.example                   Template for local environment variables
├── .gitignore
├── index.html
├── package.json
├── public/                        Favicon and app icons (served as-is)
│   ├── favicon.svg                Main icon (browser tabs)
│   ├── favicon.ico                Fallback for older browsers
│   ├── apple-touch-icon.png       iPhone/iPad home-screen icon
│   └── icon-512.png               Large icon
├── vite.config.js                 base: '/familyfin/' (needed for GitHub Pages)
├── README.md
├── Supabase/
│   ├── schema.sql                 Full database setup (new projects)
│   └── migration-2.sql            Upgrade for databases created from the first schema
└── src/
    ├── main.jsx                   Entry point (renders Root)
    ├── Root.jsx                   Login, forgot/reset password, family setup, data loading, realtime, database calls
    ├── App.jsx                    The main UI: dashboard, expenses, budget, family, reports, settings
    ├── supabaseClient.js          Creates the Supabase client from the environment variables
    └── index.css                  All styles
```

---

## 4. Setup from scratch

Do the parts in order. Everything can be done from a phone browser (turn on **Desktop site** for the Supabase and GitHub settings pages).

### Part A: Put the code on GitHub and enable Pages

1. Create a GitHub repository named `familyfin` (public, so free GitHub Pages works).
2. Unzip the project on your device.
3. In the repo, tap **Add file → Upload files** and upload the **contents** of the unzipped `familyfin-main` folder to the repository root. This includes the `src` folder, the `Supabase` folder and the hidden `.github` folder.
   - Upload the contents, not the folder itself. Otherwise everything ends up nested one level down and the site will not build. See [Updating the code later](#8-updating-the-code-later).
4. Commit to the `main` branch.
5. Open **Settings → Pages**. Under **Build and deployment → Source**, choose **GitHub Actions**.

> If your repository has a different name, change `base: '/familyfin/'` in `vite.config.js` to match it.

### Part B: Create the Supabase project and database

1. Go to https://supabase.com, sign in and create a new project. Save the database password somewhere safe. Wait for the project to finish setting up.
2. Open **SQL Editor → New query**.
3. Open `Supabase/schema.sql`, copy **everything**, paste it into the editor and tap **Run**. It should finish without errors.
   - This creates the tables, security rules, helper functions and real-time settings, including everything from `migration-2.sql`.
   - Run it **once**. Running it again on the same project fails with "already exists" errors. Already ran the older version? See [Upgrading an existing setup](#5-upgrading-an-existing-setup).
4. Check **Table Editor**. You should see `families`, `profiles` and `transactions`.

### Part C: Configure sign-in

1. **Authentication → Sign In / Providers → Email**: make sure Email is enabled.
   - While testing you can turn **Confirm email** off so new accounts can log in immediately.
   - If you leave it on, new users must click the link in the confirmation email before logging in.
2. **Authentication → URL Configuration**:
   - Set **Site URL** to `https://mrrammadhav.github.io/familyfin/`
   - Under **Redirect URLs**, add the same address and save.
   - If you skip this, confirmation and password-reset links send people to `localhost:3000`, which fails.

### Part D: Connect the website to Supabase

1. In Supabase open **Project Settings → API** (it may be called **Data API** or **API Keys**).
2. Copy the **Project URL** (like `https://abcd1234.supabase.co`) and the **anon / public key** (a long string starting with `eyJ`, or labelled "publishable"). Never use the `service_role` key.
3. In GitHub open your repo **Settings → Secrets and variables → Actions → New repository secret** and add two secrets with **exactly** these names:
   - `VITE_SUPABASE_URL` = the Project URL
   - `VITE_SUPABASE_ANON_KEY` = the anon key
4. Open the **Actions** tab, choose **Deploy FamilyFin**, tap **Run workflow**, and wait for the green tick (about a minute). The secrets are only picked up by a **new** build.
5. Open https://mrrammadhav.github.io/familyfin/. You should see the login screen. If you see "Backend not connected", see [Troubleshooting](#10-troubleshooting).

### Part E (optional): Run on a computer

Not required, and not needed for the live site.

1. Install Node.js (LTS).
2. In the project folder, copy `.env.example` to `.env` and fill in your two values.
3. Run:
   ```bash
   npm install
   npm run dev
   ```
4. Open the address Vite prints (usually http://localhost:5173/familyfin/).

`npm run build` creates a production build in `dist/`.

---

## 5. Upgrading an existing setup

If you set up the database with the **first** version of `schema.sql` (before editing, reports by month, leave/remove member and settings were added):

1. Open Supabase **SQL Editor → New query**.
2. Paste the full contents of `Supabase/migration-2.sql` and tap **Run**.
3. This adds the family owner, the edit policy for transactions, and the functions `set_my_name`, `leave_family` and `remove_member`. It also updates `create_family` and `join_family`, and makes the earliest account in each existing family its owner.
4. It is safe to run more than once.

Without this step the following show errors: Edit transaction, Change name, Leave family, Remove member.

---

## 6. First-run checklist

Nothing has been tested yet. Work through this once and note anything that fails.

1. Open the live site. The login screen appears (not "Backend not connected").
2. **Create an account** with your name, email and a password of at least 6 characters.
   - If email confirmation is on, click the link in the email, then log in.
3. On "Set up your family", enter a family name and tap **Create family**.
4. Add an **expense** and an **income** transaction. Both appear in Expenses and on the Dashboard.
5. **Edit** one (pencil icon) and confirm the change saves.
6. Open **Reports**, switch months with the arrows, and try **All time**.
7. Open **Settings → Backup (JSON)**. A file downloads.
8. Open **Settings → Family** and copy the **invite code**.
9. On a second phone or browser, **sign up** a second account, choose **Join with an invite code**, and paste the code.
10. Add a transaction on one device and confirm it appears on the other **without refreshing**.
11. Check the **notification bell** on the first device. It should mention the other member's transaction.
12. Test **Forgot password** with a throwaway account.
13. Test **Remove** (as owner) and **Leave family** (as the other member).

---

## 7. Using the app

**Dashboard.** Overview of the current month plus your overall balance (all-time income minus all-time expenses).

**Expenses.** All transactions, newest first. Use **Add transaction**, search, the pencil icon to edit, and the bin icon to delete. Any family member can edit or delete any family transaction.

**Budget.** One monthly limit for the whole family. It is saved automatically a moment after you stop typing. Progress counts only the current month's expenses.

**Family.** Members with their total recorded expenses, plus the invite code. Share the code with relatives. They sign up and enter it to join.

**Reports.** Choose a month with the arrows or the month box, or tap **All time**. Shows income, expenses, savings, a bar chart and a category breakdown.

**Settings.**
- *Profile:* change your name and password.
- *Family:* see members, copy the invite code, **Leave family**, and (owner only) **Remove** a member.
- *Backup and restore:* **Backup (JSON)** and **Export (CSV)** download your data. **Restore** reads a FamilyFin JSON backup and adds any transactions not already present. Imported entries are attributed to whoever restores them. The budget is not restored.

**Bell icon.** Shows a budget warning at 80% and when you go over, plus the six most recent transactions added by other members.

**Forgot password.** On the login screen tap **Forgot password?**, enter your email and open the link you receive. You land on a screen to choose a new password.

**Leaving a family.** After you leave, you return to "Set up your family" where you can join another family or create a new one. If you were the last member, the family and its data stay in the database and can be rejoined with the invite code.

---

## 8. Updating the code later

Whenever you receive updated files:

1. Unzip them on your device.
2. Upload each file to the **same folder path** it has in the repo. For example, `App.jsx`, `Root.jsx` and `index.css` go into the repo's `src` folder.
   - Open the folder in GitHub first (for example `src`), then **Add file → Upload files**. A file with the same name replaces the old one.
   - **Do not** upload the whole unzipped folder into the root. That creates a nested folder like `familyfin-main (2)/familyfin-main/...`, which the build ignores, so your changes will not appear.
3. Commit. The **Actions** tab shows the deployment. Wait for the green tick.
4. Reload the site. If it still looks old, close the tab and reopen it.
5. If the update includes a new `.sql` file, run it in the Supabase SQL Editor too.

---

## 9. Database reference

**Tables**
- `families`: `id`, `name`, `invite_code`, `budget`, `owner_id`, `created_at`
- `profiles`: `id` (the auth user), `full_name`, `family_id`
- `transactions`: `id`, `family_id`, `user_id`, `title`, `category`, `amount`, `type` (income/expense), `method`, `date`, `created_at`

**Functions** (called by the app; they run with elevated rights and check who is calling)
- `create_family(family_name)`: creates a family owned by the caller and puts them in it.
- `join_family(code)`: joins the family with that invite code.
- `set_my_name(new_name)`: changes the caller's display name.
- `leave_family()`: removes the caller from their family and hands over ownership if needed.
- `remove_member(member_id)`: owner only; removes another member.
- `my_family()`: returns the caller's family id (used by the security rules).
- A trigger creates a `profiles` row whenever someone signs up.

**Security rules (RLS)**
- Users can read their own profile and the profiles of their family members. They cannot change `family_id` directly.
- Users can read their own family's row and update its budget.
- Users can read, add, edit and delete only their own family's transactions. New transactions must be recorded under the caller's own user id.

**Real-time.** `transactions`, `profiles` and `families` are added to the `supabase_realtime` publication.

---

## 10. Troubleshooting

**The site shows "Backend not connected".**
The build did not receive the Supabase values.
- Check `.github/workflows/deploy.yml` has the `env:` lines under "Build React app".
- Check both secret names are exact: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- Run the workflow again from the **Actions** tab. Secrets only apply to new builds.

**My changes are not showing on the website.**
- Open the **Actions** tab. The latest run must have a green tick. A red cross means the build failed; open it to read the error.
- Check the files are in the right folders (for example `src/App.jsx`), not inside a nested folder.
- Close and reopen the tab to clear the cached copy.

**Confirmation or reset email opens `localhost:3000` ("This site can't be reached").**
Set **Authentication → URL Configuration → Site URL** to `https://mrrammadhav.github.io/familyfin/` and add it to **Redirect URLs**. For a link you already received, ignore the error page and just log in on the live site; the account is already confirmed.

**"Invalid login credentials".**
Wrong password, or the email is not confirmed yet. Use **Forgot password?**, or confirm the email.

**Sign-up fails or the family screen shows an error.**
The database setup is missing or incomplete. Confirm the three tables exist and that you ran `schema.sql` (new project) or `migration-2.sql` (older project).

**"function ... does not exist", or Edit/Leave/Remove/Change name fails.**
Run `Supabase/migration-2.sql` in the SQL Editor.

**Changes do not appear live on the other phone.**
- Make sure both devices are in the same family.
- In Supabase, check **Database → Publications → supabase_realtime** includes `transactions`, `profiles` and `families`.
- Refreshing the page always loads the latest data.

**Removed member's old transactions show "Member".**
Their transactions stay in the family but their name is no longer listed.

**The GitHub Action fails at "Install dependencies" or "Build".**
Open the failed run and read the log. `package.json` uses `latest` for most packages, so a new major release of a library can occasionally break the build. Pinning versions in `package.json` fixes that.

**Delete a test user.**
Supabase **Authentication → Users**, tap ⋮ on the user, then **Delete user**. If it fails because of saved transactions, run this first (replace the email):
```sql
delete from public.transactions
where user_id = (select id from auth.users where email = 'their@email.com');
```

**Wipe all test data and start fresh.**
```sql
delete from public.transactions;
delete from public.families;
```
Then delete the users from **Authentication → Users**.

**Tidy up old category names.**
The app already shows old "Food" entries as Grocery and old "Housing" entries as Other. To change the saved values:
```sql
update public.transactions set category = 'Grocery' where category = 'Food';
update public.transactions set category = 'Other' where category = 'Housing';
```

---

## 11. Security notes

- The **anon key is designed to be public**; it is safe in the built website. Access is limited by the row-level security rules.
- **Never** put the `service_role` key in this project or in GitHub secrets for the site.
- Do not commit a `.env` file. `.gitignore` already excludes it.
- Anyone with a family's invite code can join that family, so share it only with people you trust. Remove members from **Settings** if needed.
- Data is stored in your Supabase project. Use **Backup (JSON)** regularly, because the free tier has no guaranteed backups.

---

## 12. Limitations and ideas

- Data from the old LocalStorage version is not migrated.
- Not yet tested locally or on real devices (see the [first-run checklist](#6-first-run-checklist)).
- Amounts are in rupees (₹); there is no multi-currency support.
- Restore adds transactions only; it does not restore the budget or reattribute entries to the original members.
- Possible next steps: installable home-screen app (PWA), recurring transactions, per-category budgets, delete account, and pinned dependency versions.
