# Institutional 2030 Goals & Implementation Roadmap Dashboard

An interactive, self-contained KPI tracker supporting the institutional feasibility report and the implementation strategy for two 2030 goals:

> **+30% plant-based options** and **−25% food-related emissions** by 2030.

Built with **no build step and no runtime dependencies** — everything (Chart.js included) is vendored locally, so the dashboard runs fully offline by opening `index.html` or publishing the `dashboard/` folder on any static web host. See `../HOSTING_GUIDE.md` for full deployment and customization steps.

---

## Quick start

```bash
cd dashboard
python3 -m http.server 8000     # recommended for local use
# open http://localhost:8000   (or double-click index.html)
```

- **Save / Load backup** — download or restore a `.json` progress snapshot from the top bar to back up your work or share updates across computers.
- **Print / PDF** — use the button in the top bar (or Ctrl/Cmd+P). Navigation and controls hide automatically in print output.
- **Auto-save** — edits persist automatically in the browser's `localStorage`.

## Views

| View | What it does |
|---|---|
| **Overview** | 2030 goals at a glance: baseline vegan menu share, +30% target, emissions progress, roadmap completion, plant-based share by establishment type, highest-impact food categories, and a clickable reporting timeline. |
| **Vendors** | All 35 vendors (anonymized). Filter by service type or participation status, sort by share or roadmap progress, record current vegan menu share, and **click any vendor card** to open its detail drawer (participation status, per-vendor roadmap checklist, dated changes log, and setup/capacity profile). |
| **Roadmap** | Clickable 2026–2030 timeline, three implementation phases, and five cross-cutting KPI groups. Vendor-count KPIs roll up automatically from individual vendor roadmaps in the Vendors tab. |
| **Emissions & data** | Clarified Baseline → 2030 Target (−25%) tracker with editable baseline year and metric-ton / kg toggle, milk per-liter comparison, high-impact menu swap cards, a plain-language **Food footprint guide** with a **Simple / Technical data** toggle, methodology, and references. |

## Project structure

```text
dashboard/
  index.html              # app shell, topbar actions & vendor detail drawer host
  css/styles.css          # design system (Acterra olive/green palette)
  js/vendor-data.js       # 35 vendor rows (anonymized)
  js/emission-data.js     # 31 North America emission factors (WRI Coolfood)
  js/data.js              # goals, milestones, roadmap phases & KPIs, sources
  js/calc.js              # pure calculation helpers
  js/charts.js            # Chart.js helpers
  js/app.js               # views, state, drawer, sync, backup export/import
  lib/chart.umd.min.js    # vendored Chart.js (offline)
  data/                   # private client sources (.gitignored — never published)
```
