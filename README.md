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

## Important

This is a frontend starter. Data is stored in the browser on the current device only. It does not yet provide shared family accounts, secure login, cloud sync, or a production database.
