# FamilyFin

A mobile-first family expense manager built with React, Vite, Recharts and Lucide icons.

## Deploy to GitHub Pages

This project is configured for the repository `mrrammadhav/familyfin`.

1. Extract this ZIP file.
2. Open your GitHub repository: https://github.com/mrrammadhav/familyfin
3. Choose **Add file → Upload files**.
4. Upload the *contents* of the extracted `familyfin` folder (including the hidden `.github` folder and `vite.config.js`) to the repository root.
5. Commit the files to the `main` branch.
6. In GitHub, open **Settings → Pages**.
7. Under **Build and deployment → Source**, choose **GitHub Actions**.
8. Open the **Actions** tab and wait for **Deploy FamilyFin to GitHub Pages** to finish successfully.

Your site will be published at:

https://mrrammadhav.github.io/familyfin/

Every new commit pushed to `main` will trigger another deployment.

## Run locally

1. Install Node.js (LTS).
2. Open a terminal in this project folder.
3. Run:

```bash
npm install
npm run dev
```

4. Open the local URL printed by Vite (usually http://localhost:5173).

To create a production build locally, run `npm run build`.

## Included

- Responsive dashboard and mobile bottom navigation
- Income and expense entry form
- LocalStorage persistence in the current browser
- Budget editor and spending progress
- Family member spending overview
- Category pie chart and report bar chart
- Transaction search and delete

## Cloud sync setup (Supabase)

1. Create a free project at https://supabase.com.
2. Open **SQL Editor**, paste `supabase/schema.sql`, and run it.
3. (Optional, for quick testing) **Authentication → Providers → Email**: turn off "Confirm email".
4. Copy **Project URL** and **anon public key** from **Project Settings → API**.
5. Locally: copy `.env.example` to `.env` and fill in both values, then `npm install && npm run dev`.
6. For GitHub Pages: repo **Settings → Secrets and variables → Actions**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
7. **Authentication → URL Configuration**: set Site URL to https://mrrammadhav.github.io/familyfin/

The first person creates the family and shares the invite code (Family tab). Everyone else signs up and joins with it. Access is enforced by Postgres row-level security. The anon key is meant to be public.

Note: old LocalStorage data is not migrated.

## Upgrading an existing database

Run `Supabase/migration-2.sql` once in the Supabase SQL Editor. It adds the family owner, transaction editing, leave family and remove member.
