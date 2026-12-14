# Client Handoff Package Guide (For Acterra → Institution)

This document is for **Acterra** when handing the dashboard source code over to the institution so their team can customize, publish, and actively use it to track their 2030 goals.

---

## 1. What to Hand Over to the Institution

Send the institution the following items together:

1. **The dashboard source package** (ZIP file or Git repository) containing:
   - `dashboard/` — the complete, self-contained static web application (HTML, CSS, JavaScript, and bundled Chart.js).
   - `HOSTING_GUIDE.md` — plain-language, universal instructions the institution (or their IT team) can follow to publish `dashboard/` on *any* hosting platform and customize branding/vendor names.
2. **The private Vendor Name Mapping (sent separately & securely)**
   - In the shared source code, vendors are anonymized as `Vendor 1` through `Vendor 35` in `dashboard/js/vendor-data.js` for privacy.
   - Provide the institution with the matching vendor spreadsheet/key (or pre-fill the real vendor names for them before handoff—see Section 2 below) so their staff know which row corresponds to each business.
3. **The Feasibility Report & Implementation Roadmap**
   - The dashboard mirrors the three phases (2027–2030), vendor tracks (Coffee shop vs. Restaurant), and KPI framework from the roadmap so it works as a live companion tool alongside the report.

---

## 2. Optional Prep Acterra Can Do Before Passing It On

Everything in `dashboard/` is plain text HTML, CSS, and JavaScript. If Acterra wants to brand or personalize the package for the institution before sending it (and your team uses **Gemini** internally), you can ask Gemini to help with these quick edits:

- **Swap in real vendor names** (`dashboard/js/vendor-data.js`):
  - Only change the `"label"` field (e.g., `"Vendor 1"` → `"Actual Cafe Name"`).
  - Keep `"id": "v1"`..`"v35"` unchanged so saved progress backups always match the right vendors.
- **Add institutional branding**:
  - `dashboard/index.html`: update the page `<title>` and sidebar brand name (`Menu Initiative`).
  - `dashboard/css/styles.css`: adjust the `:root` brand colors (`--accent`, `--accent-dark`, `--bg`, `--ink`).
- **Pre-set the emissions baseline year or targets** (`dashboard/js/data.js`):
  - Defaults to `+30%` plant-based options, `−25%` emissions, and baseline year `1990` (which is also editable right inside the dashboard UI).

> **Important Privacy Reminder:** Once real vendor names are added to `dashboard/js/vendor-data.js`, advise the institution to host the dashboard **privately** (internal intranet, VPN, SSO, or password-protected static host) rather than on a public URL—and never place raw Excel/PDF source files inside the published `dashboard/` folder.

---

## 3. Making the Dashboard Usable Day-to-Day (Institution Onboarding)

Walk the institution's reporting lead through four quick steps during handoff:

1. **Choose where to host it** (`HOSTING_GUIDE.md`, Section 2):
   - No servers, databases, or subscriptions are required. They can drag-and-drop `dashboard/` to Netlify, deploy via GitHub Pages / Cloudflare / Vercel / Google Cloud / AWS S3, hand `dashboard/` to their IT department for their intranet, or run it offline locally.
2. **Designate one shared folder for progress backups**:
   - Because edits are stored in each user's web browser, the team should designate a shared folder (e.g., Google Drive or SharePoint) for their latest `.json` snapshot.
   - Workflow: open dashboard → click **Load backup** to pull the latest shared file → enter updates → click **Save backup** and upload the new `.json` file back to the shared folder.
3. **Use the Vendors tab to drive Roadmap progress**:
   - Click any vendor (in **Cards** or **Table** view) to set participation status (*Participating / In discussion / Not participating*), check off individual Phase 1–3 milestones, record kitchen/setup notes, and log dated changes.
   - Checked vendor milestones automatically roll up to the vendor-count KPIs on the **Roadmap** tab.
4. **Enter Phase 1 baselines & export leadership reports**:
   - Once Phase 1 measures institutional annual food emissions, enter the baseline on **Emissions & data** to activate the −25% 2030 tracker.
   - Use **Print / PDF** in the top bar for clean, date-stamped quarterly or annual board reports.

---

## 4. Ready-to-Send Handoff Email Template

> **Subject:** 2030 Plant-Forward Menu Goals Dashboard — Source Package & Setup Guide
>
> Hi [Name],
>
> Attached is the interactive **2030 Goals & Implementation Roadmap Dashboard** built as a companion KPI tracker to the feasibility report and implementation roadmap (+30% plant-based options and −25% food-related emissions by 2030).
>
> **What's included:**
> - **`dashboard/`** — A self-contained static web app (no database, backend server, or paid hosting required). You can preview it immediately by unzipping and opening `dashboard/index.html` in any browser.
> - **`HOSTING_GUIDE.md`** — Step-by-step instructions for your team or IT department to publish the `dashboard/` folder on whichever hosting service you prefer (intranet/IT server, Google Cloud, AWS, Netlify, GitHub Pages, etc.) and how to customize the branding and vendor names.
>
> **Quick notes to get started:**
> - **Privacy:** Vendor names are anonymized as `Vendor 1`–`Vendor 35` in the code. Once you plug in real vendor names (instructions in `HOSTING_GUIDE.md`), we recommend hosting the site privately behind your internal login/intranet.
> - **Team updates:** Because the dashboard runs with zero backend, edits save in your browser. Use the **Save backup** and **Load backup** buttons in the top right (hover over them for a quick reminder) to save and share `.json` progress snapshots across your team, and **Print / PDF** for leadership updates.
>
> Happy to do a quick walkthrough with your reporting lead whenever you're ready!
>
> Best,  
> [Your Name]
