# Institutional Plant-Forward Menu Project

Interactive KPI tracker and feasibility dashboard (prepared with Acterra) supporting two 2030 institutional goals: **+30% plant-based menu options** and **−25% food-related emissions**.

## Contents

- **`dashboard/`** — self-contained, offline-capable static web dashboard (no build step or backend required).
- **`HOSTING_GUIDE.md`** — institution-facing step-by-step instructions for publishing on any hosting service (Netlify, GitHub Pages, Cloudflare, Vercel, Google Cloud/AWS, internal IT servers, or local offline use) and customizing branding/vendor names.
- **`HANDOFF_CHECKLIST.md`** — Acterra handoff guide covering what to send alongside the source code, privacy reminders, institution onboarding steps, and a ready-to-send email template.

## Key Features

- **Overview** — 2030 goals at a glance, institutional vegan menu-share baseline vs. target, emissions progress, roadmap phase status, establishment-type chart, and clickable reporting timeline.
- **Vendors** — 35 anonymized vendor baselines with live search, **Cards / Table** layout toggle, participation tracking (*Participating / In discussion / Not participating*), click-in vendor detail drawer (setup/capacity profile, per-vendor roadmap checklist, change log), and live portfolio thermometer.
- **Roadmap** — three implementation phases (2027–2030) and cross-cutting KPI trackers; vendor-count milestones automatically roll up from individual vendor roadmaps, with checkboxes for yes/no items.
- **Emissions & data** — clarified baseline→target 2030 emissions tracker (editable baseline year, metric tons / kg toggle, 3-step goal progress breakdown), high-impact food swap highlights, plain-language **Food footprint guide** with a **Simple / Technical** toggle (WRI Coolfood North America factors), methodology, and sources.
- **Save / Load backup, Reset & Print / PDF** — export and import `.json` progress snapshots for team sharing, safe reset-to-baselines confirmation, automatic last-updated timestamps, and clean print/PDF output.

## Run Locally

```bash
cd dashboard
python3 -m http.server 8000    # then open http://localhost:8000
# or simply open dashboard/index.html in a browser (works offline)
```

## Publishing

See [HOSTING_GUIDE.md](HOSTING_GUIDE.md) for universal deployment instructions. On GitHub, pushes to `main` also auto-deploy `dashboard/` to GitHub Pages via `.github/workflows/pages.yml`.

## Privacy

Original client spreadsheets and PDFs are kept in a **private working copy only** (`dashboard/data/.gitignore`) and are never committed or published. The dashboard ships anonymized vendor values and regional emission factors embedded in `dashboard/js/`.
