# Hosting, Setup & Customization Guide

This dashboard is a **100% static website** (plain HTML, CSS, and JavaScript inside the `dashboard/` folder). It requires **no database, no backend server, no build step, and no runtime dependencies**—meaning you can publish it on virtually any web host, cloud platform, or internal company intranet, or even run it offline from a laptop.

---

## 1. What to Publish

Everything needed to run the dashboard lives inside one folder:

```text
dashboard/
  index.html              ← Main entry point
  css/styles.css          ← Visual theme, colors & layout
  js/vendor-data.js       ← Vendor list & baseline menu shares
  js/emission-data.js     ← Food emission factors (WRI Coolfood NA)
  js/data.js              ← 2030 goals, roadmap phases & KPIs
  js/calc.js              ← Goal & progress calculations
  js/charts.js            ← Chart rendering
  js/app.js               ← Interactive views & backup export/import
  lib/chart.umd.min.js    ← Bundled Chart.js library (works offline)
```

> **Privacy note:** Keep the raw source spreadsheets/PDFs out of the published `dashboard/` folder. The dashboard only reads the JavaScript files listed above. If you add real vendor names to `js/vendor-data.js`, make sure to publish behind your institution's private/internal hosting or enable password/SSO protection on your host.

---

## 2. How to Publish (Choose Any Option)

Pick whichever hosting method matches your organization's tools. **Only the `dashboard/` folder needs to be uploaded or configured as the site root.**

### Option A: Netlify Drop (Fastest — No Code or Git Required)
1. Go to [app.netlify.com/drop](https://app.netlify.com/drop) and sign in (or create a free account).
2. Drag and drop the **`dashboard/`** folder onto the page.
3. Netlify publishes it immediately and gives you a live HTTPS URL.
4. *(Optional)* In Netlify Site Settings, you can connect a custom domain (e.g., `menu-goals.yourorg.org`) or enable password protection.

### Option B: GitHub Pages (Already Pre-Configured)
This repository already includes `.github/workflows/pages.yml` configured to deploy `dashboard/`.
1. Upload or push this repository to your organization's GitHub account.
2. Open the repository on GitHub and go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push any change to the `main` branch (or open **Actions → Deploy dashboard to GitHub Pages → Run workflow**).
5. Your live URL will appear under **Settings → Pages** within 1–2 minutes.

### Option C: Cloudflare Pages or Vercel
Both support direct folder upload or connecting a Git repository:
- **Build command:** *(leave blank / none)*
- **Output / Publish directory:** `dashboard`
- Once deployed, you can attach a custom domain or enable Cloudflare Access / Vercel Authentication if you want to restrict access to internal staff.

### Option D: Google Cloud / Firebase Hosting or AWS S3
If your organization already uses Google Cloud or AWS:
- **Firebase Hosting (Google):**
  1. Install Firebase CLI (`npm install -g firebase-tools`) and run `firebase login`.
  2. Run `firebase init hosting` in the project root, set the public directory to `dashboard`, and answer **No** to single-page rewrite and **No** to overwriting `index.html`.
  3. Run `firebase deploy`.
- **Google Cloud Storage (GCS) / AWS S3:**
  1. Create a bucket configured for static website hosting with index document `index.html`.
  2. Upload the **contents** of the `dashboard/` folder to the bucket root.
  3. Place behind Cloud CDN / CloudFront (or internal Load Balancer + IAP/VPN if internal-only).

### Option E: Internal IT / Company Intranet Server (Nginx, Apache, IIS, etc.)
1. Send the **`dashboard/`** folder to your IT or web team.
2. Ask them to host it as a **static site** with `index.html` as the default document (no Node.js, Python, PHP, or database needed).
3. If the dashboard should stay internal, IT can place it behind your existing VPN, intranet portal, or SSO login without changing a single line of dashboard code.

### Option F: Run Locally / Offline (No Web Host Needed)
- **Quickest:** Double-click `dashboard/index.html` to open it directly in Chrome, Edge, Safari, or Firefox.
- **Recommended for regular local use** (avoids browser `file://` storage quirks): open a terminal inside `dashboard/` and run:
  ```bash
  python3 -m http.server 8000
  ```
  Then open `http://localhost:8000` in your browser.

---

## 3. Customizing for Your Institution

All configuration files are clean, human-readable text files. You can edit them in any text editor (VS Code, TextEdit, Notepad++)—or ask an internal AI assistant (such as Gemini) to help modify them safely.

### A. Replacing Anonymized Vendor Names (`Vendor 1` → Real Names)
Open `dashboard/js/vendor-data.js`. Each vendor is an entry like this:
```js
{
  "id": "v1",
  "label": "Vendor 1",          // ← Change to the real vendor name
  "cuisine": "Mexican",
  "type": "Casual Sit-Down / Bar",
  ...
}
```
Change `"label"` for each vendor, save the file, and re-upload `dashboard/`. *(Keep the `"id"` values like `"v1"` unchanged so any saved backups continue matching the right vendors.)*

### B. Updating Institution Name & Branding
- **Title & Sidebar Name:** Open `dashboard/index.html` and update `<title>` (line 6) and `<div class="brand-name">Menu Initiative</div>` (line 27).
- **Colors:** Open `dashboard/css/styles.css` and adjust the color variables at the top (`:root`), especially `--accent` (primary green), `--accent-dark`, `--bg`, and `--ink`.

### C. Updating Goals, Baseline Year, or Roadmap KPIs
- **Baseline Year for Emissions:** Can be edited directly inside the dashboard UI on the **Emissions & data** tab, or changed permanently in `dashboard/js/data.js` (`GOALS.emissions.baselineYear`).
- **2030 Target Percentages & Roadmap Phases:** Defined in `dashboard/js/data.js` under `GOALS`, `VENDOR_MILESTONES`, and `ROADMAP`.

---

## 4. Saving Progress & Sharing Updates Across a Team

Because this dashboard runs without a backend database, edits you make (vendor shares, participation status, roadmap checkmarks, notes, and emissions numbers) are stored **locally in your web browser**.

To keep your data safe and share updates with teammates:
- **Save backup** (top bar): Downloads a small `.json` snapshot file containing all current progress, vendor roadmaps, notes, and KPI entries (plus the last-updated timestamp). Save it in a shared folder (Google Drive, SharePoint, etc.) or email it to a colleague.
- **Load backup** (top bar): Select any previously saved `.json` backup file to instantly load all those updates into the dashboard on another browser or computer.
- **Reset data** (bottom of sidebar): Safely clears test edits back to the starting baselines after a confirmation prompt.
- **Print / PDF** (top bar): Generates a clean printable/PDF report of the current view with navigation chrome hidden and a last-updated / printed date header added automatically.
