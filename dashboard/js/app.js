/* ==========================================================================
   Institutional Plant-Forward Menu Dashboard
   Main application: state, navigation, views, vendor drawer, roadmap sync,
   emissions tracker & food footprint guide, backup export/import, charts.
   ========================================================================== */
'use strict';

const App = (() => {

  const STORAGE_KEY = 'plantfutures-dashboard-v5';
  const LEGACY_KEYS = ['plantfutures-dashboard-v4'];

  /* ---------------- state ---------------- */
  function defaultVendorMeta() {
    const out = {};
    DATA.VENDORS.forEach(v => {
      out[v.id] = {
        status: 'participating',
        milestones: {},
        setupNotes: '',
        changes: []
      };
    });
    return out;
  }

  function defaultState() {
    const measured = {};
    DATA.VENDORS.forEach(v => { measured[v.id] = (v.veganShare != null ? v.veganShare : 0); });
    const kpi = {};
    DATA.ROADMAP.phases.forEach(p => {
      kpi[p.id] = {};
      p.kpis.forEach(k => { kpi[p.id][k.id] = { now: 0, target: (k.target != null ? k.target : '') }; });
    });
    DATA.ROADMAP.kpiGroups.forEach(g => {
      kpi[g.id] = {};
      g.kpis.forEach(k => { kpi[g.id][k.id] = { now: 0, target: (k.target != null ? k.target : '') }; });
    });
    return {
      measured,
      vendorMeta: defaultVendorMeta(),
      emissionsBaselineYear: DATA.GOALS.emissions.baselineYear,
      emissionsUnit: 't',         // 't' (metric tons CO2e/yr) or 'kg' (kg CO2e/yr)
      baselineEmissions: '',
      currentEmissions: '',
      kpi,
      lastUpdated: null
    };
  }

  function mergeKpi(def, saved) {
    const out = {};
    Object.keys(def).forEach(parent => {
      out[parent] = {};
      Object.keys(def[parent]).forEach(kid => {
        const s = saved && saved[parent] && saved[parent][kid];
        const d = def[parent][kid];
        const target = (s && s.target != null && s.target !== '') ? s.target : d.target;
        out[parent][kid] = { now: (s && s.now != null) ? s.now : d.now, target };
      });
    });
    return out;
  }

  function mergeVendorMeta(def, saved) {
    const out = {};
    Object.keys(def).forEach(vid => {
      const s = saved && saved[vid];
      const status = (s && DATA.PARTICIPATION_STATUSES[s.status]) ? s.status : def[vid].status;
      const milestones = (s && s.milestones && typeof s.milestones === 'object') ? { ...s.milestones } : {};
      const setupNotes = (s && typeof s.setupNotes === 'string') ? s.setupNotes : '';
      const changes = (s && Array.isArray(s.changes))
        ? s.changes.filter(c => c && typeof c.text === 'string').map(c => ({ date: String(c.date || ''), text: String(c.text) }))
        : [];
      out[vid] = { status, milestones, setupNotes, changes };
    });
    return out;
  }

  function hydrateState(saved, fromLegacy) {
    const d = defaultState();
    if (!saved || typeof saved !== 'object') return d;
    const merged = { ...d, ...saved };
    merged.measured = { ...d.measured, ...(saved.measured || {}) };
    merged.vendorMeta = mergeVendorMeta(d.vendorMeta, saved.vendorMeta);
    merged.kpi = mergeKpi(d.kpi, saved.kpi);
    merged.emissionsBaselineYear = saved.emissionsBaselineYear ? Number(saved.emissionsBaselineYear) : d.emissionsBaselineYear;
    if (fromLegacy && (saved.baselineEmissions || saved.currentEmissions)) {
      merged.emissionsUnit = 'kg';
    } else {
      merged.emissionsUnit = saved.emissionsUnit === 'kg' ? 'kg' : 't';
    }
    merged.lastUpdated = typeof saved.lastUpdated === 'string' ? saved.lastUpdated : null;
    return merged;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return hydrateState(JSON.parse(raw), false);
      for (const legacy of LEGACY_KEYS) {
        const lraw = localStorage.getItem(legacy);
        if (lraw) return hydrateState(JSON.parse(lraw), true);
      }
      return defaultState();
    } catch (e) {
      return defaultState();
    }
  }

  let state = loadState();

  function formatStamp(iso) {
    if (!iso) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function renderLastUpdated() {
    const label = document.getElementById('last-updated-label');
    const printMeta = document.getElementById('print-meta');
    const stamp = formatStamp(state.lastUpdated);
    if (label) label.textContent = stamp ? ('Updated ' + stamp) : 'Starting baselines';
    if (printMeta) {
      const printed = formatStamp(new Date().toISOString());
      printMeta.textContent = `Institutional 2030 Goals & Implementation Roadmap \u00b7 Data ${stamp ? 'last updated ' + stamp : 'at starting baselines'} \u00b7 Printed ${printed}`;
    }
  }

  function persist(skipStamp) {
    if (!skipStamp) state.lastUpdated = new Date().toISOString();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
    renderLastUpdated();
  }

  /* ---------------- helpers ---------------- */
  const fmt = (n, d = 0) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmtPct = (n, d = 0) => fmt(n, d) + '%';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const groupMeta = g => DATA.GROUP_META[g] || DATA.GROUP_META['Other'];

  function fmtEmissions(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return '\u2014';
    const unit = state.emissionsUnit === 'kg' ? 'kg' : 't';
    const decimals = unit === 't' ? (Math.abs(num) < 10 ? 2 : 1) : 0;
    return fmt(num, decimals) + ' ' + unit + ' CO\u2082e';
  }

  function statusFromPct(pct) {
    return pct >= 100 ? { cls: 'green', label: 'Complete' }
      : (pct >= 40 ? { cls: 'amber', label: 'In progress' } : { cls: 'gray', label: 'Not yet started' });
  }

  function getVendorMeta(vid) {
    if (!state.vendorMeta[vid]) {
      state.vendorMeta[vid] = { status: 'participating', milestones: {}, setupNotes: '', changes: [] };
    }
    return state.vendorMeta[vid];
  }

  function kpiResolve(parentId, k) {
    const rec = (state.kpi[parentId] && state.kpi[parentId][k.id]) || { now: 0, target: '' };
    if (k.syncedFrom) {
      const counts = Calc.vendorMilestoneCounts(state.vendorMeta);
      return { now: counts[k.syncedFrom] || 0, target: rec.target, synced: true };
    }
    return { now: rec.now, target: rec.target, synced: false };
  }

  let toastTimer = null;
  function showToast(msg, isError) {
    const el = document.getElementById('app-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3400);
  }

  /* ---------------- backup export / import ---------------- */
  function exportBackup() {
    try {
      const payload = {
        app: 'plant-futures-dashboard',
        version: 5,
        exportedAt: new Date().toISOString(),
        state
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `plant-futures-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Backup downloaded — keep it safe or share with a teammate.');
    } catch (e) {
      showToast('Could not export backup file.', true);
    }
  }

  function importBackupFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const candidate = (parsed && parsed.state && typeof parsed.state === 'object') ? parsed.state : parsed;
        if (!candidate || typeof candidate !== 'object' || (!candidate.measured && !candidate.kpi && !candidate.vendorMeta)) {
          showToast('That file does not look like a dashboard backup.', true);
          return;
        }
        state = hydrateState(candidate, false);
        if (!state.lastUpdated && parsed && parsed.exportedAt) state.lastUpdated = parsed.exportedAt;
        persist(true);
        if (renderers[activeSection]) renderers[activeSection]();
        if (openDrawerVendorId) renderVendorDrawer(openDrawerVendorId);
        showToast('Backup loaded — all dashboard views updated.');
      } catch (e) {
        showToast('Could not read that backup file (invalid JSON).', true);
      }
    };
    reader.readAsText(file);
  }

  function openResetModal() {
    const bd = document.getElementById('reset-modal-backdrop');
    if (!bd) return;
    bd.classList.remove('hidden');
    bd.setAttribute('aria-hidden', 'false');
  }

  function closeResetModal() {
    const bd = document.getElementById('reset-modal-backdrop');
    if (!bd) return;
    bd.classList.add('hidden');
    bd.setAttribute('aria-hidden', 'true');
  }

  function resetAllData() {
    state = defaultState();
    try {
      localStorage.removeItem(STORAGE_KEY);
      LEGACY_KEYS.forEach(k => localStorage.removeItem(k));
    } catch (e) { /* ignore */ }
    closeResetModal();
    closeVendorDrawer();
    renderLastUpdated();
    if (renderers[activeSection]) renderers[activeSection]();
    showToast('All edits reset to starting baselines.');
  }

  /* ---------------- navigation ---------------- */
  const NAV = [
    ['overview', 'Overview', 'M3 12h18 M12 3v18'],
    ['vendors', 'Vendors', 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'],
    ['roadmap', 'Roadmap', 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z'],
    ['emissions', 'Emissions & data', 'M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1m0-12.8l-2.1 2.1M7.7 16.3l-2.1 2.1']
  ];

  let activeSection = 'overview';
  const renderers = {};

  function show(id) {
    activeSection = id === 'sources' ? 'emissions' : id;
    document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('active', a.dataset.section === activeSection));
    const crumb = NAV.find(n => n[0] === activeSection);
    const crumbEl = document.getElementById('crumb-name');
    if (crumbEl) crumbEl.textContent = crumb ? crumb[1] : '';
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    const el = document.getElementById('view-' + activeSection);
    if (!el) {
      activeSection = NAV[0][0];
      document.getElementById('view-' + activeSection).classList.remove('hidden');
      renderers[activeSection]();
      return;
    }
    el.classList.remove('hidden');
    if (renderers[activeSection]) renderers[activeSection]();
    window.scrollTo(0, 0);
  }

  function scrollToAnchor(sel) {
    const el = document.querySelector(sel);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function gotoHash(target) {
    if (target === '#em-top') {
      show('emissions');
      return;
    }
    if (document.getElementById('view-roadmap').classList.contains('hidden')) {
      show('roadmap');
      setTimeout(() => scrollToAnchor(target), 120);
    } else {
      scrollToAnchor(target);
    }
  }

  function bindAnchors() {
    document.querySelectorAll('[data-jump]').forEach(el => el.addEventListener('click', () => gotoHash(el.getAttribute('data-jump'))));
  }

  /* ---------------- generic builders ---------------- */
  function goalBlock(label, current, target, pct, cls) {
    return `<div class="goal-block">
      <div class="goal-meta">
        <div class="t">${label}</div>
        <div class="v">${current} \u2192 target ${target} by ${DATA.GOALS.targetYear}</div>
      </div>
      <div class="goal-track">
        <div class="progress"><span class="${cls}" style="width:${pct}%"></span></div>
      </div>
      <div class="goal-pct">${fmt(pct, 1)}%</div>
    </div>`;
  }

  function kpiBox(label, value, note, opts) {
    const color = opts && opts.color ? `style="color:${opts.color}"` : '';
    return `<div class="card kpi">
      <div class="kpi-label">${label}</div>
      <div class="kpi-value" ${color}>${value}</div>
      <div class="kpi-note">${note}</div>
    </div>`;
  }

  /* ================================================================
     OVERVIEW
     ================================================================ */
  renderers.overview = function renderOverview() {
    const st = Calc.institutionStats(state.measured, state.vendorMeta);
    const optsTarget = Calc.optionsTargetShare(st.baselineShare);
    const oPct = Calc.optionsProgress(st.currentShare, st.baselineShare);
    const oCls = oPct >= 100 ? 'ok' : (oPct >= 40 ? 'warn' : '');

    const hasBaseEmiss = state.baselineEmissions !== '' && Number(state.baselineEmissions) > 0;
    const hasCurrEmiss = state.currentEmissions !== '' && state.currentEmissions != null && !Number.isNaN(Number(state.currentEmissions));
    const baseEmiss = hasBaseEmiss ? Number(state.baselineEmissions) : 0;
    const currEmiss = hasCurrEmiss ? Number(state.currentEmissions) : 0;
    const ghgTarget = hasBaseEmiss ? Calc.emissionsTarget(baseEmiss) : null;
    const ePct = (hasBaseEmiss && hasCurrEmiss) ? Calc.emissionsProgress(currEmiss, baseEmiss) : 0;
    const eCls = ePct >= 100 ? 'ok' : (ePct >= 40 ? 'warn' : '');

    const emissCurrentLabel = !hasBaseEmiss
      ? 'baseline TBD (Phase 1)'
      : (hasCurrEmiss ? fmtEmissions(currEmiss) : 'current TBD');

    const topFoods = [...DATA.EMISSION_FACTORS].sort((a, b) => b.total - a.total).slice(0, 6);

    const phasePcts = DATA.ROADMAP.phases.map(p => ({ p, pct: Calc.avgPct(p.kpis, k => kpiResolve(p.id, k)) }));
    const roadmapOverall = phasePcts.length ? phasePcts.reduce((s, x) => s + x.pct, 0) / phasePcts.length : 0;

    const partChip = st.participatingCount < DATA.VENDORS.length
      ? `${st.participatingCount} of ${DATA.VENDORS.length} vendors participating`
      : `${DATA.VENDORS.length} vendors`;

    const el = document.getElementById('view-overview');
    el.innerHTML = `
      <section class="hero">
        <div class="eyebrow">Institutional dashboard</div>
        <h1>2030 goals &amp; implementation roadmap</h1>
        <p>A working KPI tracker built on the institution\u2019s vendor menu data, North America emission factors,
        and the three-phase implementation roadmap. Baselines are confirmed and measured in Phase&nbsp;1.</p>
        <div class="chips">
          <span class="chip">${partChip}</span>
          <span class="chip">${fmtPct(st.baselineShare, 1)} baseline plant-based (vegan) menu share</span>
          <span class="chip">Target ${fmtPct(optsTarget, 1)} by ${DATA.GOALS.targetYear}</span>
          <span class="chip">${DATA.EMISSION_FACTORS.length} food emission factors (North America)</span>
        </div>
      </section>

      <div class="grid cols-4">
        ${kpiBox('Baseline plant-based menu share', fmtPct(st.baselineShare, 1), 'Mean vegan menu share across all ' + DATA.VENDORS.length + ' vendors', { color: Charts.PALETTE.forest })}
        ${kpiBox('Current recorded share', fmtPct(st.currentShare, 1), st.participatingCount < DATA.VENDORS.length ? 'All vendors avg \u00b7 participating avg ' + fmtPct(st.participatingShare, 1) : 'Mean of per-vendor current shares', { color: Charts.PALETTE.plant })}
        ${kpiBox('2030 options target', fmtPct(optsTarget, 1), '+30% plant-based options vs baseline', { color: Charts.PALETTE.forest })}
        ${kpiBox('Roadmap overall progress', fmtPct(roadmapOverall, 0), 'Avg across the three roadmap phases', {})}
      </div>

      <div class="grid cols-3-2 mt2">
        <div class="card">
          <h3>Progress toward ${DATA.GOALS.targetYear} goals</h3>
          <div class="card-sub">Menu baseline ${DATA.GOALS.baselineYear} \u00b7 emissions baseline ${esc(state.emissionsBaselineYear)} \u00b7 cadence: ${DATA.GOALS.cadence}</div>
          ${goalBlock(DATA.GOALS.options.short, fmtPct(st.currentShare, 1) + ' menu share', fmtPct(optsTarget, 1), oPct, oCls)}
          ${goalBlock(DATA.GOALS.emissions.short, emissCurrentLabel, hasBaseEmiss ? fmtEmissions(ghgTarget) : '\u2014', ePct, eCls)}
          <div class="callout ok" style="margin:12px 0 0">
            <strong>Baseline plant-based menu share:</strong> ${fmtPct(st.baselineShare, 1)} (${DATA.VENDORS.length} vendors) \u00b7 target
            +${DATA.GOALS.options.targetPct}% = ${fmtPct(optsTarget, 1)} \u00b7 the ${esc(state.emissionsBaselineYear)} emissions baseline is measured in Phase 1.
          </div>
        </div>
        <div class="card">
          <h3>Roadmap at a glance</h3>
          <div class="card-sub">Three phases to reach the 2030 goals</div>
          ${phasePcts.map(({ p, pct }) => {
            const s = statusFromPct(pct);
            return `<div class="goal-block" data-jump="#phase-${p.id}" style="cursor:pointer" title="Jump to phase">
              <div class="goal-meta">
                <div class="t">${esc(p.name)}</div>
                <div class="v">${esc(p.window)}</div>
              </div>
              <div class="goal-track">
                <div class="progress"><span class="${pct >= 100 ? 'ok' : (pct >= 40 ? 'warn' : '')}" style="width:${pct}%"></span></div>
              </div>
              <div class="goal-pct"><span class="pill ${s.cls}">${s.label}</span></div>
            </div>`;
          }).join('')}
          <div class="mt1">
            <button class="btn primary" type="button" onclick="App.go('roadmap')">Open roadmap \u2192</button>
            <button class="btn" type="button" onclick="App.go('vendors')">Vendor tracker \u2192</button>
          </div>
        </div>
      </div>

      <div class="grid cols-2 mt2">
        <div class="card">
          <h3>Plant-based menu share by establishment type</h3>
          <div class="card-sub">Baseline vegan menu share (%) from the vendor list</div>
          <div class="chart-box chart-md"><canvas id="ov-groups"></canvas></div>
        </div>
        <div class="card">
          <h3>Highest-impact foods — supply-chain kg CO\u2082e / kg</h3>
          <div class="card-sub">North America Coolfood emission factors</div>
          <div class="chart-box chart-md"><canvas id="ov-foods"></canvas></div>
        </div>
      </div>

      <div class="grid cols-2 mt2">
        <div class="card">
          <h3>Reporting timeline to ${DATA.GOALS.targetYear}</h3>
          <div class="card-sub">Click a dot to jump to that phase</div>
          <div class="mt2">${timelineHTML()}</div>
        </div>
        <div class="card">
          <h3>Roadmap &amp; what\u2019s tracked</h3>
          <ul style="padding-left:18px;margin:0;line-height:1.7;font-size:13px;color:var(--ink-soft)">
            <li><strong>Phase 1</strong> — contracts, leads, targets, baselines</li>
            <li><strong>Phase 2</strong> — milk default pilot, training, dish tests</li>
            <li><strong>Phase 3</strong> — rollout &amp; promotion by EOY 2029</li>
          </ul>
          <div class="callout tip mt1">Vendor milestones checked in the <strong>Vendors</strong> tab automatically roll up to the Roadmap KPIs.</div>
        </div>
      </div>
    `;

    bindAnchors();

    const groupStats = {};
    DATA.VENDORS.forEach(v => {
      groupStats[v.group] = groupStats[v.group] || { sum: 0, n: 0 };
      groupStats[v.group].sum += (v.veganShare != null ? v.veganShare : 0);
      groupStats[v.group].n += 1;
    });
    const gRows = Object.entries(groupStats)
      .map(([g, s]) => ({ g, share: s.sum / s.n, n: s.n }))
      .sort((a, b) => b.share - a.share);
    Charts.upsert('ov-groups', {
      type: 'bar',
      data: {
        labels: gRows.map(r => groupMeta(r.g).emoji + ' ' + r.g),
        datasets: [{ data: gRows.map(r => +r.share.toFixed(1)),
          backgroundColor: gRows.map(r => groupMeta(r.g).color), borderRadius: 6 }]
      },
      options: {
        indexAxis: 'y', scales: {
          x: { title: { display: true, text: '% plant-based (vegan) menu items' }, min: 0, max: 100, grid: { color: Charts.PALETTE.grid } },
          y: { grid: { display: false } }
        },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ' ' + fmt(c.raw, 1) + '% (n=' + gRows[c.dataIndex].n + ')' } } }
      }
    });

    Charts.upsert('ov-foods', {
      type: 'bar',
      data: {
        labels: topFoods.map(f => f.food),
        datasets: [{ data: topFoods.map(f => f.total),
          backgroundColor: topFoods.map(f => f.category === 'Milk' ? Charts.PALETTE.dairy
            : (f.total >= 6 ? Charts.PALETTE.animal
              : (f.category === 'Plant proteins & substitutes' ? Charts.PALETTE.plant : Charts.PALETTE.sage))), borderRadius: 6 }]
      },
      options: {
        indexAxis: 'y', scales: {
          x: { title: { display: true, text: 'kg CO\u2082e per kg food' }, grid: { color: Charts.PALETTE.grid } },
          y: { grid: { display: false } }
        },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ' ' + fmt(c.raw, 2) + ' kg CO\u2082e/kg' } } }
      }
    });
  };

  /* clickable countdown timeline: 2026..2030 */
  function timelineHTML() {
    const yearNow = new Date().getFullYear();
    const stops = [
      [DATA.GOALS.baselineYear, 'baseline', '#rm-top'],
      [2027, 'Phase 1', '#phase-phase1'],
      [2028, 'Phase 2', '#phase-phase2'],
      [2029, 'Phase 3', '#phase-phase3'],
      [DATA.GOALS.targetYear, '2030 goal', '#em-top']
    ];
    const items = stops.map(([y, d, target]) => {
      const done = y < yearNow, active = y === yearNow;
      return `<div class="tl-item ${done ? 'done' : ''} ${active ? 'active' : ''}" data-jump="${target}" title="Jump to ${d} (${y})" style="cursor:pointer">
        <div class="tl-dot"></div><div class="tl-t">${y}</div>
        <div class="tl-d">${done ? 'passed' : (active ? 'now \u00b7 ' + d : d)}</div>
      </div>`;
    });
    return `<div class="timeline">${items.join('')}</div>`;
  }

  /* ================================================================
     VENDORS & PER-VENDOR ROADMAP DRAWER
     ================================================================ */
  const vendorUI = { search: '', group: 'all', status: 'all', sort: 'veg', options: 'none', layout: 'cards' };
  let openDrawerVendorId = null;

  renderers.vendors = function renderVendors() {
    const el = document.getElementById('view-vendors');
    const st = Calc.institutionStats(state.measured, state.vendorMeta);
    const optsTarget = Calc.optionsTargetShare(st.baselineShare);
    const groups = [...new Set(DATA.VENDORS.map(v => v.group))].sort();

    el.innerHTML = `
      <div class="section-head">
        <div>
          <h2>Vendors</h2>
          <div class="sub">${DATA.VENDORS.length} vendors \u00b7 plant-based = vegan \u00b7 click any vendor for setup details, participation &amp; individual roadmap</div>
        </div>
        <div class="spacer"></div>
        <div class="meta">portfolio target: ${fmtPct(optsTarget, 1)} plant-based by ${DATA.GOALS.targetYear}</div>
      </div>

      <div class="card thermometer-card" id="vendor-thermo">
        <div class="thermo-head">
          <span class="thermo-label">Institution-wide progress (all ${DATA.VENDORS.length} vendors)</span>
          <span class="thermo-values" id="thermo-values"></span>
        </div>
        <div class="thermo" id="thermo-track"></div>
        <div class="thermo-scale">
          <span>0%</span>
          <span id="thermo-now-label" class="thermo-now-label"></span>
          <span id="thermo-goal-label" class="thermo-goal-label"></span>
          <span>100%</span>
        </div>
        <div class="thermo-meta" id="thermo-meta"></div>
      </div>

      <div class="card vendor-controls mt2">
        <div class="vendor-search-bar">
          <input type="search" id="vf-search" class="vendor-search-input" placeholder="Search vendors by name, cuisine, service type, or menu item..." value="${esc(vendorUI.search)}" />
          <div class="seg" id="vf-layout-seg" aria-label="Vendor list layout">
            <button type="button" data-layout="cards" class="${vendorUI.layout === 'cards' ? 'on' : ''}">Cards</button>
            <button type="button" data-layout="table" class="${vendorUI.layout === 'table' ? 'on' : ''}">Table</button>
          </div>
          <button type="button" class="btn small hidden" id="vf-clear">Clear filters</button>
        </div>
        <div class="grid cols-4">
          <div class="control-field">
            <label>Service type</label>
            <select id="vf-group">
              <option value="all">All service types</option>
              ${groups.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('')}
            </select>
          </div>
          <div class="control-field">
            <label>Participation</label>
            <select id="vf-status">
              <option value="all">All statuses</option>
              <option value="participating">Participating</option>
              <option value="discussion">In discussion</option>
              <option value="not_participating">Not participating</option>
            </select>
          </div>
          <div class="control-field">
            <label>Sort / rank</label>
            <select id="vf-sort">
              <option value="veg">Plant-based (vegan) share \u2193</option>
              <option value="roadmap">Roadmap progress \u2193</option>
              <option value="title">Service type (A\u2192Z)</option>
            </select>
          </div>
          <div class="control-field">
            <label>Menu options shown</label>
            <select id="vf-options">
              <option value="none">None (compact)</option>
              <option value="veg">Vegetarian</option>
              <option value="vegan">Vegan</option>
              <option value="both">Both</option>
            </select>
          </div>
        </div>
        <div class="badge-util" id="vf-count" style="margin-top:10px"></div>
      </div>

      <div id="vendor-list"></div>
    `;

    const searchInp = document.getElementById('vf-search');
    const clearBtn = document.getElementById('vf-clear');
    const groupSel = document.getElementById('vf-group');
    const statusSel = document.getElementById('vf-status');
    const sortSel = document.getElementById('vf-sort');
    const optSel = document.getElementById('vf-options');
    groupSel.value = vendorUI.group;
    statusSel.value = vendorUI.status;
    sortSel.value = vendorUI.sort;
    optSel.value = vendorUI.options;

    searchInp.addEventListener('input', () => { vendorUI.search = searchInp.value; renderVendorList(); });
    groupSel.addEventListener('change', () => { vendorUI.group = groupSel.value; renderVendorList(); });
    statusSel.addEventListener('change', () => { vendorUI.status = statusSel.value; renderVendorList(); });
    sortSel.addEventListener('change', () => { vendorUI.sort = sortSel.value; renderVendorList(); });
    optSel.addEventListener('change', () => { vendorUI.options = optSel.value; renderVendorList(); });

    el.querySelectorAll('#vf-layout-seg button').forEach(btn => {
      btn.addEventListener('click', () => {
        vendorUI.layout = btn.getAttribute('data-layout');
        el.querySelectorAll('#vf-layout-seg button').forEach(b => b.classList.toggle('on', b === btn));
        renderVendorList();
      });
    });

    clearBtn.addEventListener('click', () => {
      vendorUI.search = '';
      vendorUI.group = 'all';
      vendorUI.status = 'all';
      searchInp.value = '';
      groupSel.value = 'all';
      statusSel.value = 'all';
      renderVendorList();
    });

    renderVendorList();
  };

  function filteredVendors() {
    const q = (vendorUI.search || '').trim().toLowerCase();
    let vs = DATA.VENDORS.filter(v => {
      const m = getVendorMeta(v.id);
      const groupOk = vendorUI.group === 'all' || v.group === vendorUI.group;
      const statusOk = vendorUI.status === 'all' || m.status === vendorUI.status;
      if (!groupOk || !statusOk) return false;
      if (!q) return true;
      const hay = [v.label, v.cuisine, v.type, v.group, v.vegOptions, v.veganOptions, v.popular, v.notes, m.setupNotes].join(' ').toLowerCase();
      return hay.includes(q);
    });
    if (vendorUI.sort === 'veg') {
      vs = vs.slice().sort((a, b) => (state.measured[b.id] ?? b.veganShare ?? 0) - (state.measured[a.id] ?? a.veganShare ?? 0));
    } else if (vendorUI.sort === 'roadmap') {
      vs = vs.slice().sort((a, b) => Calc.vendorProgress(b, getVendorMeta(b.id)).pct - Calc.vendorProgress(a, getVendorMeta(a.id)).pct);
    } else {
      vs = vs.slice().sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label));
    }
    return vs;
  }

  function renderVendorList() {
    const list = document.getElementById('vendor-list');
    if (!list) return;
    const vs = filteredVendors();
    const count = document.getElementById('vf-count');
    if (count) count.textContent = vs.length + ' of ' + DATA.VENDORS.length + ' vendors shown';
    const clearBtn = document.getElementById('vf-clear');
    if (clearBtn) {
      const hasFilter = !!(vendorUI.search.trim() || vendorUI.group !== 'all' || vendorUI.status !== 'all');
      clearBtn.classList.toggle('hidden', !hasFilter);
    }

    if (!vs.length) {
      list.innerHTML = `<div class="card mt2"><p class="muted" style="margin:0">No vendors match your search or filters.</p></div>`;
      renderThermometer();
      return;
    }

    if (vendorUI.layout === 'table') {
      list.innerHTML = `
        <div class="card mt2" style="padding:0;overflow:hidden">
          <div class="table-wrap" style="border:none;border-radius:0">
            <table class="tbl">
              <thead>
                <tr>
                  <th>Vendor</th>
                  <th>Track / Service</th>
                  <th>Participation</th>
                  <th class="num">Baseline</th>
                  <th class="num">Current %</th>
                  <th class="num">Roadmap</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${vs.map(v => {
                  const cur = state.measured[v.id] != null ? state.measured[v.id] : (v.veganShare != null ? v.veganShare : 0);
                  const base = v.veganShare != null ? v.veganShare : 0;
                  const meta = getVendorMeta(v.id);
                  const prog = Calc.vendorProgress(v, meta);
                  const dimCls = meta.status === 'not_participating' ? 'vt-row-dim' : '';
                  return `<tr class="vt-row-click ${dimCls}" data-vid="${esc(v.id)}">
                    <td>
                      <strong>${esc(v.label)}</strong>
                      <div class="small muted">${esc(v.cuisine)}</div>
                    </td>
                    <td class="small muted">${v.track === 'coffee' ? 'Coffee shop' : 'Restaurant'} \u00b7 ${esc(v.group)}</td>
                    <td class="vt-no-open">
                      <select class="vt-status-sel st-${esc(meta.status)}" data-vt-status="${esc(v.id)}" aria-label="${esc(v.label)} participation">
                        ${Object.entries(DATA.PARTICIPATION_STATUSES).map(([k, info]) => `<option value="${k}" ${meta.status === k ? 'selected' : ''}>${esc(info.label)}</option>`).join('')}
                      </select>
                    </td>
                    <td class="num">${fmt(base, 0)}%</td>
                    <td class="num vt-no-open">
                      <span class="vt-share-wrap">
                        <input type="number" class="vt-share-inp" data-vt-share="${esc(v.id)}" min="0" max="100" step="1" value="${cur}" aria-label="${esc(v.label)} current plant-based percent">
                        <span class="muted small">%</span>
                      </span>
                    </td>
                    <td class="num">${prog.done}/${prog.total}</td>
                    <td style="text-align:right"><button type="button" class="btn small ghost" data-vt-open="${esc(v.id)}">Details \u2192</button></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>`;

      list.querySelectorAll('tr[data-vid]').forEach(row => {
        row.addEventListener('click', (e) => {
          if (e.target.closest('.vt-no-open')) return;
          openVendorDrawer(row.getAttribute('data-vid'));
        });
      });
      list.querySelectorAll('[data-vt-open]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openVendorDrawer(btn.getAttribute('data-vt-open'));
        });
      });
      list.querySelectorAll('[data-vt-status]').forEach(sel => {
        sel.addEventListener('change', () => {
          const vid = sel.getAttribute('data-vt-status');
          const m = getVendorMeta(vid);
          m.status = sel.value;
          persist();
          sel.className = 'vt-status-sel st-' + sel.value;
          const row = sel.closest('tr');
          if (row) row.classList.toggle('vt-row-dim', sel.value === 'not_participating');
          renderThermometer();
        });
      });
      list.querySelectorAll('[data-vt-share]').forEach(inp => {
        const update = () => {
          const vid = inp.getAttribute('data-vt-share');
          const vv = Math.min(100, Math.max(0, Math.round(Number(inp.value) || 0)));
          state.measured[vid] = vv;
          persist();
          renderThermometer();
        };
        inp.addEventListener('input', update);
        inp.addEventListener('change', () => { inp.value = state.measured[inp.getAttribute('data-vt-share')]; });
      });
      renderThermometer();
      return;
    }

    list.innerHTML = `<div class="vendor-cards">${vs.map(v => vendorCardHTML(v)).join('')}</div>`;

    vs.forEach(v => {
      const card = document.getElementById('vendor-' + v.id);
      if (card) {
        card.addEventListener('click', (e) => {
          if (e.target.closest('.vendor-slider')) return;
          openVendorDrawer(v.id);
        });
      }
      const slider = document.getElementById('vm-' + v.id);
      const num = document.getElementById('vmn-' + v.id);
      const sync = (val) => {
        const vv = Math.min(100, Math.max(0, Math.round(Number(val) || 0)));
        state.measured[v.id] = vv;
        if (slider) slider.value = vv;
        if (num) num.value = vv;
        persist();
        renderThermometer();
      };
      if (slider) slider.addEventListener('input', () => sync(slider.value));
      if (num) num.addEventListener('input', () => sync(num.value));
      if (num) num.addEventListener('change', () => sync(num.value));
    });
    renderThermometer();
  }

  function renderThermometer() {
    const track = document.getElementById('thermo-track');
    if (!track) return;
    const st = Calc.institutionStats(state.measured, state.vendorMeta);
    const target = Calc.optionsTargetShare(st.baselineShare);
    const cur = st.currentShare;
    const goalW = Math.min(100, Math.max(0, target));
    const curW = Math.min(100, Math.max(0, cur));
    track.innerHTML = `<div class="thermo-rail"></div>
      <div class="thermo-fill" style="width:${curW}%"></div>
      <div class="thermo-goal" style="left:${goalW}%"></div>`;
    const vals = document.getElementById('thermo-values');
    if (vals) vals.innerHTML = `<strong>${fmtPct(cur, 1)}</strong> now \u00b7 baseline ${fmtPct(st.baselineShare, 1)} &rarr; target ${fmtPct(target, 1)}`;
    const nowLabel = document.getElementById('thermo-now-label');
    if (nowLabel) nowLabel.style.left = curW + '%';
    const gl = document.getElementById('thermo-goal-label');
    if (gl) { gl.textContent = 'goal ' + fmtPct(target, 1); gl.style.left = Math.min(100, Math.max(6, goalW)) + '%'; }

    const meta = document.getElementById('thermo-meta');
    if (meta) {
      const partAvg = st.participatingCount ? fmtPct(st.participatingShare, 1) : '\u2014';
      const bits = [`<strong>Participating:</strong> ${st.participatingCount} of ${DATA.VENDORS.length} (avg ${partAvg})`];
      if (st.discussionCount) bits.push(`<strong>In discussion:</strong> ${st.discussionCount}`);
      if (st.notParticipatingCount) bits.push(`<strong>Not participating:</strong> ${st.notParticipatingCount}`);
      meta.innerHTML = `<span>${bits.join(' \u00b7 ')}</span><span class="muted">Goal averages all ${DATA.VENDORS.length} vendors \u00b7 click a card for details</span>`;
    }
  }

  function vendorCardHTML(v) {
    const cur = state.measured[v.id] != null ? state.measured[v.id] : (v.veganShare != null ? v.veganShare : 0);
    const base = v.veganShare != null ? v.veganShare : 0;
    const meta = getVendorMeta(v.id);
    const stInfo = DATA.PARTICIPATION_STATUSES[meta.status] || DATA.PARTICIPATION_STATUSES.participating;
    const prog = Calc.vendorProgress(v, meta);
    const showOpts = vendorUI.options;
    const lastChange = meta.changes && meta.changes.length ? meta.changes[0] : null;
    const nonPartCls = meta.status === 'not_participating' ? 'is-nonpart' : '';

    return `
      <div class="vendor ${nonPartCls}" id="vendor-${v.id}" tabindex="0" role="button" aria-label="Open details and roadmap for ${esc(v.label)}">
        <div class="v-head">
          <div class="v-emoji">${groupMeta(v.group).emoji}</div>
          <div style="flex:1;min-width:0">
            <div class="flex-between" style="gap:6px">
              <div class="v-name">${esc(v.label)}</div>
              <span class="pill ${stInfo.cls}">${esc(stInfo.label)}</span>
            </div>
            <div class="v-cat">${esc(v.cuisine)}${v.track === 'coffee' ? ' \u00b7 coffee shop' : ''} \u00b7 <span class="v-type">${esc(v.group)}</span></div>
          </div>
        </div>
        <div class="v-stat">
          <div class="st"><div class="l">Plant-based baseline</div><div class="v">${fmt(base, 0)}%</div></div>
          <div class="st"><div class="l">Vendor roadmap</div><div class="v">${prog.done}/${prog.total} <small class="muted" style="font-size:11px;font-weight:500">steps</small></div></div>
        </div>
        <div class="vendor-slider">
          <label class="vs-label" for="vm-${v.id}">Current %</label>
          <input type="range" id="vm-${v.id}" min="0" max="100" step="1" value="${cur}">
          <input type="number" class="vs-num" id="vmn-${v.id}" min="0" max="100" step="1" value="${cur}" aria-label="${esc(v.label)} current plant-based percent">
          <span class="vs-pct">%</span>
        </div>
        ${showOpts === 'none' ? '' : `<div class="grid cols-2 vendor-opts">
          ${(showOpts === 'veg' || showOpts === 'both') ? `<div><strong>Vegetarian:</strong> ${esc(v.vegOptions || '\u2014')}</div>` : ''}
          ${(showOpts === 'vegan' || showOpts === 'both') ? `<div><strong>Vegan:</strong> ${esc(v.veganOptions || '\u2014')}</div>` : ''}
        </div>`}
        <div class="v-foot">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${lastChange ? 'Latest: ' + esc(lastChange.text) : (v.track === 'coffee' ? 'Coffee-shop track' : 'Restaurant track')}</span>
          <span class="v-open-link">Details &amp; roadmap \u2192</span>
        </div>
      </div>`;
  }

  function openVendorDrawer(vid) {
    openDrawerVendorId = vid;
    const backdrop = document.getElementById('vendor-drawer-backdrop');
    if (!backdrop) return;
    renderVendorDrawer(vid);
    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeVendorDrawer() {
    openDrawerVendorId = null;
    const backdrop = document.getElementById('vendor-drawer-backdrop');
    if (!backdrop) return;
    backdrop.classList.add('hidden');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function renderVendorDrawer(vid) {
    const v = DATA.VENDORS.find(x => x.id === vid);
    const drawer = document.getElementById('vendor-drawer');
    if (!v || !drawer) return;
    const meta = getVendorMeta(vid);
    const cur = state.measured[vid] != null ? state.measured[vid] : (v.veganShare != null ? v.veganShare : 0);
    const base = v.veganShare != null ? v.veganShare : 0;
    const prog = Calc.vendorProgress(v, meta);
    const milestones = Calc.milestonesForVendor(v);

    const phaseOrder = [
      ['phase1', 'Phase 1 \u2014 Communication & Preparation'],
      ['phase2', 'Phase 2 \u2014 Pilot & Training'],
      ['phase3', 'Phase 3 \u2014 Rollout & Promotion']
    ];

    const milestoneHTML = phaseOrder.map(([pid, plabel]) => {
      const items = milestones.filter(m => m.phase === pid);
      if (!items.length) return '';
      return `
        <div class="ms-phase-label">${esc(plabel)}</div>
        ${items.map(m => {
          const checked = !!meta.milestones[m.id];
          return `
            <label class="ms-item ${checked ? 'checked' : ''}">
              <input type="checkbox" data-ms="${esc(m.id)}" ${checked ? 'checked' : ''}>
              <span class="ms-text">${esc(m.label)}</span>
              ${m.syncKpi ? '<span class="ms-sync-tag" title="Automatically counted in the main Roadmap tab">syncs to Roadmap</span>' : ''}
            </label>`;
        }).join('')}`;
    }).join('');

    drawer.innerHTML = `
      <div class="drawer-head">
        <div class="v-emoji" style="width:44px;height:44px;border-radius:11px;background:var(--sage-100);display:grid;place-items:center;font-size:22px;flex:0 0 auto">${groupMeta(v.group).emoji}</div>
        <div style="min-width:0">
          <div class="d-title" id="drawer-title">${esc(v.label)}</div>
          <div class="d-sub">${esc(v.cuisine)} \u00b7 ${esc(v.type || v.group)} \u00b7 ${v.track === 'coffee' ? 'Coffee-shop track' : 'Restaurant track'}</div>
        </div>
        <button class="drawer-close" id="drawer-close-btn" type="button" aria-label="Close vendor details">&times;</button>
      </div>

      <div class="drawer-body">
        <!-- Participation & menu share -->
        <div class="drawer-section">
          <h4>Participation &amp; plant-based menu share</h4>
          <div class="ds-sub">Mark whether this vendor is participating. Institution-wide 2030 progress continues to average all ${DATA.VENDORS.length} vendors, with participating progress shown alongside.</div>
          <div class="status-seg" id="dr-status-seg">
            ${Object.entries(DATA.PARTICIPATION_STATUSES).map(([key, info]) => `
              <button type="button" data-status="${key}" class="st-${key} ${meta.status === key ? 'active' : ''}">${esc(info.label)}</button>
            `).join('')}
          </div>
          <div class="vendor-slider mt2">
            <label class="vs-label" for="dr-share-range">Current share</label>
            <input type="range" id="dr-share-range" min="0" max="100" step="1" value="${cur}">
            <input type="number" class="vs-num" id="dr-share-num" min="0" max="100" step="1" value="${cur}">
            <span class="vs-pct">%</span>
          </div>
          <div class="small muted mt1">Baseline vegan menu share: <strong>${fmt(base, 0)}%</strong> \u00b7 Vegetarian context: ${fmt(v.vegShare || 0, 0)}%</div>
        </div>

        <!-- Per-vendor roadmap -->
        <div class="drawer-section">
          <div class="flex-between">
            <h4>Vendor roadmap</h4>
            <span class="mono small" id="dr-ms-summary"><strong>${prog.done}/${prog.total}</strong> (${fmt(prog.pct, 0)}%)</span>
          </div>
          <div class="ds-sub">Check off milestones as this vendor completes them. Tagged items automatically update the counts on the Roadmap tab.</div>
          <div class="progress thin mb2"><span id="dr-ms-bar" class="${prog.pct >= 100 ? 'ok' : (prog.pct >= 40 ? 'warn' : '')}" style="width:${prog.pct}%"></span></div>
          <div id="dr-milestones">${milestoneHTML}</div>
        </div>

        <!-- Changes made / progress log -->
        <div class="drawer-section">
          <h4>Changes made &amp; progress log</h4>
          <div class="ds-sub">Record menu additions, milk default rollout, or reasons a vendor has paused or opted out.</div>
          <div class="changelog-list" id="dr-changelog">
            ${meta.changes.length ? meta.changes.map((c, idx) => `
              <div class="changelog-entry">
                <span class="cl-date">${esc(c.date)}</span>
                <span class="cl-text">${esc(c.text)}</span>
                <button type="button" class="cl-del" data-del-change="${idx}" title="Remove note">&times;</button>
              </div>`).join('') : '<div class="small muted">No updates recorded yet.</div>'}
          </div>
          <div class="changelog-add">
            <input type="text" id="dr-change-input" placeholder="e.g., Added tofu banh mi to lunch menu, or Waiting on franchise approval..." />
            <button type="button" class="btn small primary" id="dr-change-add">Add note</button>
          </div>
        </div>

        <!-- Profile, setup & capacity -->
        <div class="drawer-section">
          <h4>Restaurant setup, capacity &amp; profile</h4>
          <div class="ds-sub">Baseline details from the vendor list plus editable setup/capacity notes.</div>
          <div class="info-kv">
            <div class="k">Service type</div><div class="v">${esc(v.type || v.group)}</div>
            <div class="k">Opened</div><div class="v">${esc(v.opened || '\u2014')}</div>
            ${v.clients ? `<div class="k">Est. traffic</div><div class="v">${esc(v.clients)}</div>` : ''}
            <div class="k">Commitments</div><div class="v">${esc(v.commitments || '\u2014')}</div>
            <div class="k">Popular items</div><div class="v">${esc(v.popular || '\u2014')}</div>
            <div class="k">Vegan options</div><div class="v">${esc(v.veganOptions || '\u2014')}</div>
            <div class="k">Veg options</div><div class="v">${esc(v.vegOptions || '\u2014')}</div>
            ${v.notes ? `<div class="k">Baseline notes</div><div class="v">${esc(v.notes)}</div>` : ''}
          </div>
          <div class="mt2">
            <label for="dr-setup-notes" class="small" style="display:block;font-weight:650;color:var(--ink-soft);margin-bottom:5px">Setup, kitchen capacity &amp; constraints (editable)</label>
            <textarea id="dr-setup-notes" class="drawer-textarea" placeholder="Kitchen equipment, prep space, franchise approval path, contact lead...">${esc(meta.setupNotes || '')}</textarea>
          </div>
        </div>
      </div>
    `;

    // Close button
    const closeBtn = document.getElementById('drawer-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeVendorDrawer);

    // Participation status buttons
    drawer.querySelectorAll('#dr-status-seg button').forEach(btn => {
      btn.addEventListener('click', () => {
        meta.status = btn.getAttribute('data-status');
        persist();
        renderVendorDrawer(vid);
        if (activeSection === 'vendors') renderVendorList();
      });
    });

    // Current menu share slider + input
    const rangeInp = document.getElementById('dr-share-range');
    const numInp = document.getElementById('dr-share-num');
    const syncShare = (val) => {
      const vv = Math.min(100, Math.max(0, Math.round(Number(val) || 0)));
      state.measured[vid] = vv;
      if (rangeInp) rangeInp.value = vv;
      if (numInp) numInp.value = vv;
      const cardSlider = document.getElementById('vm-' + vid);
      const cardNum = document.getElementById('vmn-' + vid);
      const tableNum = document.querySelector(`[data-vt-share="${vid}"]`);
      if (cardSlider) cardSlider.value = vv;
      if (cardNum) cardNum.value = vv;
      if (tableNum) tableNum.value = vv;
      persist();
      renderThermometer();
    };
    if (rangeInp) rangeInp.addEventListener('input', () => syncShare(rangeInp.value));
    if (numInp) numInp.addEventListener('input', () => syncShare(numInp.value));

    // Milestone checkboxes
    drawer.querySelectorAll('#dr-milestones input[type="checkbox"]').forEach(cb => {
      cb.addEventListener('change', () => {
        const mid = cb.getAttribute('data-ms');
        meta.milestones[mid] = cb.checked;
        persist();
        const item = cb.closest('.ms-item');
        if (item) item.classList.toggle('checked', cb.checked);
        const np = Calc.vendorProgress(v, meta);
        const sumEl = document.getElementById('dr-ms-summary');
        if (sumEl) sumEl.innerHTML = `<strong>${np.done}/${np.total}</strong> (${fmt(np.pct, 0)}%)`;
        const barEl = document.getElementById('dr-ms-bar');
        if (barEl) {
          barEl.style.width = np.pct + '%';
          barEl.className = np.pct >= 100 ? 'ok' : (np.pct >= 40 ? 'warn' : '');
        }
        if (activeSection === 'vendors') renderVendorList();
      });
    });

    // Change log add & delete
    const addInp = document.getElementById('dr-change-input');
    const addBtn = document.getElementById('dr-change-add');
    const addChange = () => {
      const text = (addInp && addInp.value || '').trim();
      if (!text) return;
      const today = new Date().toISOString().slice(0, 10);
      meta.changes.unshift({ date: today, text });
      persist();
      renderVendorDrawer(vid);
      if (activeSection === 'vendors') renderVendorList();
    };
    if (addBtn) addBtn.addEventListener('click', addChange);
    if (addInp) addInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addChange(); } });
    drawer.querySelectorAll('[data-del-change]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-del-change'));
        meta.changes.splice(idx, 1);
        persist();
        renderVendorDrawer(vid);
        if (activeSection === 'vendors') renderVendorList();
      });
    });

    // Setup / capacity notes
    const setupArea = document.getElementById('dr-setup-notes');
    if (setupArea) {
      setupArea.addEventListener('input', () => {
        meta.setupNotes = setupArea.value;
        persist();
      });
    }
  }

  /* ================================================================
     ROADMAP
     ================================================================ */
  renderers.roadmap = function renderRoadmap() {
    const el = document.getElementById('view-roadmap');
    const R = DATA.ROADMAP;
    const overall = R.phases.reduce((s, p) => s + Calc.avgPct(p.kpis, k => kpiResolve(p.id, k)), 0) / R.phases.length;

    el.innerHTML = `
      <div class="section-head" id="rm-top">
        <div>
          <h2>Implementation roadmap</h2>
          <div class="sub">${esc(R.timeline.window)} \u00b7 click timeline dots to jump &nbsp;\u00b7 edit KPI values to track progress</div>
        </div>
        <div class="spacer"></div>
        <div class="meta">overall: ${fmt(overall, 0)}%</div>
      </div>

      <div class="card">
        <div class="flex-between" style="margin-bottom:8px">
          <h3>Baselines, targets &amp; reporting</h3>
          <span class="badge-util">${new Date().getFullYear()} \u2192 ${DATA.GOALS.targetYear}</span>
        </div>
        <p style="line-height:1.55;font-size:13.5px;color:var(--ink-soft);margin:8px 0 0">
          <strong>Menu share</strong> baseline: ${fmtPct(Calc.institutionStats(state.measured, state.vendorMeta).baselineShare, 1)} \u00b7 milk, emissions
          &amp; food-waste baselines to be established in <strong>Phase 1</strong>.
        </p>
        <p style="line-height:1.55;font-size:13.5px;color:var(--ink-soft);margin:6px 0 0">
          KPIs marked <span class="sync-pill" style="cursor:default">auto \u00b7 Vendors</span> are counted automatically from individual vendor roadmaps in the <strong>Vendors</strong> tab. All other KPIs can be edited directly below.
        </p>
      </div>

      <div class="card mt2">
        <div class="flex-between" style="margin-bottom:8px">
          <h3>Roadmap timeline</h3>
          <span class="badge-util">${new Date().getFullYear()} \u2192 ${DATA.GOALS.targetYear}</span>
        </div>
        ${timelineHTML()}
      </div>

      ${R.phases.map(phaseHTML).join('')}

      <div class="mt2">
        <h3>Cross-cutting KPI groups</h3>
        <div class="sub" style="color:var(--muted);font-size:13px;margin:2px 0 12px">Interactive trackers \u2014 set <em>now</em> and <em>target</em> per KPI.</div>
        <div class="grid cols-2">${R.kpiGroups.map(g => kpiGroupHTML(g)).join('')}</div>
      </div>
    `;

    bindAnchors();
    wireAllKpiInputs();
    el.querySelectorAll('[data-open-vendors]').forEach(btn => {
      btn.addEventListener('click', () => show('vendors'));
    });
  };

  function phaseHTML(p) {
    const pct = Calc.avgPct(p.kpis, k => kpiResolve(p.id, k));
    const s = statusFromPct(pct);
    return `
      <div class="card mt2 roadmap-phase" id="phase-${p.id}">
        <div class="flex-between" style="margin-bottom:8px">
          <div>
            <h2 style="font-size:19px">${esc(p.name)}</h2>
            <div class="sub" style="font-size:12.5px;color:var(--muted)">${esc(p.window)} \u00b7 ${esc(p.pillars)}</div>
          </div>
          <div style="text-align:right">
            <span class="pill ${s.cls}">${s.label}</span>
            <div class="meta" style="margin-top:4px">${fmt(pct, 0)}% complete</div>
          </div>
        </div>
        <div class="progress mb2"><span class="${pct >= 100 ? 'ok' : (pct >= 40 ? 'warn' : '')}" style="width:${pct}%"></span></div>
        <div class="card-sub" style="margin-bottom:10px">${esc(p.desc)}</div>
        ${kpiTableHTML(p, p.kpis)}
      </div>`;
  }

  function kpiGroupHTML(g) {
    return `<div class="card" id="group-${g.id}">
      <h3 style="font-size:16px">${g.emoji} ${esc(g.name)}</h3>
      <div class="card-sub">${esc(g.desc)}</div>
      ${kpiTableHTML(g, g.kpis, true)}
    </div>`;
  }

  function kpiTableHTML(parent, kpis, compact) {
    const pcts = kpis.map(k => Calc.kpiPct(kpiResolve(parent.id, k).now, kpiResolve(parent.id, k).target));
    const groupPct = pcts.filter(x => x != null);
    const pct = groupPct.length ? groupPct.reduce((a, b) => a + b, 0) / groupPct.length : 0;
    return `
      <div class="roadmap-kpi">
        <div class="rk-head">
          <span style="flex:1">KPI</span>
          <span style="width:76px">Metric</span>
          <span style="width:96px">Now</span>
          <span style="width:96px">Target</span>
          <span style="flex:0 0 150px">Progress</span>
        </div>
        ${kpis.map(k => kpiRowHTML(parent, k)).join('')}
        ${!compact ? '' : `<div class="rk-row rk-total"><span style="flex:1"><strong>Group progress</strong></span><span style="width:76px"></span><span style="width:96px"></span><span style="width:96px"></span><span style="flex:0 0 150px" class="kpi-prog">
          <div class="bar-inline"><div class="track"><span class="${pct >= 100 ? 'ok' : (pct >= 40 ? 'warn' : '')}" style="width:${pct}%"></span></div><span class="muted small">${groupPct.length ? fmt(pct, 0) + '%' : '\u2014'}</span></div>
        </span></div>`}
      </div>`;
  }

  function kpiRowHTML(parent, k) {
    const rec = kpiResolve(parent.id, k);
    const prog = Calc.kpiPct(rec.now, rec.target);
    const isCheck = k.metric === 'checkbox';
    const barOrNA = prog == null
      ? `<span class="muted small">set target \u2192 \u2212</span>`
      : `<div class="bar-inline"><div class="track"><span class="${prog >= 100 ? 'ok' : (prog >= 40 ? 'warn' : '')}" style="width:${prog}%"></span></div>
         <span class="muted small">${fmt(prog, 0)}%</span></div>`;
    const syncBadge = rec.synced
      ? `<button type="button" class="sync-pill" data-open-vendors="1" title="Counted automatically from individual vendor roadmaps in the Vendors tab. Click to update vendors.">auto \u00b7 Vendors \u2197</button>`
      : '';
    const nowControl = rec.synced
      ? `<span class="kpi-auto-val" title="Automatically counted from Vendors tab">${rec.now}</span>`
      : (isCheck
          ? `<label class="kpi-check-label ${rec.now >= 1 ? 'is-done' : ''}"><input type="checkbox" class="kpi-check" ${rec.now >= 1 ? 'checked' : ''}><span class="kpi-check-txt">${rec.now >= 1 ? 'Done' : 'Not yet'}</span></label>`
          : `<input type="number" class="kpi-now" min="0" step="1" value="${rec.now}">`);
    const targetControl = isCheck
      ? `<span class="muted small">Yes</span>`
      : `<input type="number" class="kpi-target" min="0" step="1" placeholder="\u2014" value="${rec.target === '' ? '' : rec.target}">`;
    return `
      <div class="rk-row" data-parent="${esc(parent.id)}" data-kid="${esc(k.id)}">
        <span style="flex:1">${esc(k.label)}${syncBadge}</span>
        <span style="width:76px" class="muted small">${esc(isCheck ? 'yes / no' : k.metric)}</span>
        <span style="width:96px">${nowControl}</span>
        <span style="width:96px">${targetControl}</span>
        <span style="flex:0 0 150px" class="kpi-prog">${barOrNA}</span>
      </div>`;
  }

  function findKpiDef(parentId, kid) {
    const p = DATA.ROADMAP.phases.find(x => x.id === parentId) || DATA.ROADMAP.kpiGroups.find(x => x.id === parentId);
    return p ? p.kpis.find(k => k.id === kid) : null;
  }

  function refreshRow(row, parent) {
    const kid = row.getAttribute('data-kid');
    const kdef = findKpiDef(parent, kid);
    if (!kdef) return;
    const rec = kpiResolve(parent, kdef);
    const nowInp = row.querySelector('.kpi-now');
    const tgtInp = row.querySelector('.kpi-target');
    if (nowInp && nowInp !== document.activeElement) nowInp.value = rec.now;
    if (tgtInp && tgtInp !== document.activeElement) tgtInp.value = rec.target === '' ? '' : rec.target;
    const prog = Calc.kpiPct(rec.now, rec.target);
    const box = row.querySelector('.kpi-prog');
    if (box) {
      if (prog == null) box.innerHTML = `<span class="muted small">set target \u2192 \u2212</span>`;
      else box.innerHTML = `<div class="bar-inline"><div class="track"><span class="${prog >= 100 ? 'ok' : (prog >= 40 ? 'warn' : '')}" style="width:${prog}%"></span></div>
        <span class="muted small">${fmt(prog, 0)}%</span></div>`;
    }
  }

  function refreshPhase(pid) {
    const p = DATA.ROADMAP.phases.find(x => x.id === pid);
    if (!p) return;
    const card = document.getElementById('phase-' + pid);
    if (!card) return;
    const pct = Calc.avgPct(p.kpis, k => kpiResolve(pid, k));
    const pill = card.querySelector('.pill');
    if (pill) { const s = statusFromPct(pct); pill.className = 'pill ' + s.cls; pill.textContent = s.label; }
    const meta = card.querySelector('.meta'); if (meta) meta.textContent = fmt(pct, 0) + '% complete';
    const bar = card.querySelector(':scope > .progress > span'); if (bar) { bar.className = pct >= 100 ? 'ok' : (pct >= 40 ? 'warn' : ''); bar.style.width = pct + '%'; }
    card.querySelectorAll('.rk-row[data-kid]').forEach(row => refreshRow(row, pid));
  }

  function refreshGroup(gid) {
    const g = DATA.ROADMAP.kpiGroups.find(x => x.id === gid);
    if (!g) return;
    const card = document.getElementById('group-' + gid);
    if (!card) return;
    const pcts = g.kpis.map(k => Calc.kpiPct(kpiResolve(gid, k).now, kpiResolve(gid, k).target)).filter(x => x != null);
    const pct = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : 0;
    card.querySelectorAll('.rk-row[data-kid]').forEach(row => refreshRow(row, gid));
    const totalRow = card.querySelector('.rk-total');
    if (totalRow) {
      const box = totalRow.querySelector('.kpi-prog');
      if (box) box.innerHTML = `<div class="bar-inline"><div class="track"><span class="${pct >= 100 ? 'ok' : (pct >= 40 ? 'warn' : '')}" style="width:${pct}%"></span></div>
        <span class="muted small">${pcts.length ? fmt(pct, 0) + '%' : '\u2014'}</span></div>`;
    }
  }

  function wireAllKpiInputs() {
    document.querySelectorAll('.kpi-check').forEach(cb => cb.addEventListener('change', () => {
      const row = cb.closest('.rk-row');
      const parent = row.getAttribute('data-parent');
      const kid = row.getAttribute('data-kid');
      state.kpi[parent][kid].now = cb.checked ? 1 : 0;
      const lbl = cb.closest('.kpi-check-label');
      if (lbl) lbl.classList.toggle('is-done', cb.checked);
      const txt = row.querySelector('.kpi-check-txt');
      if (txt) txt.textContent = cb.checked ? 'Done' : 'Not yet';
      persist();
      refreshRow(row, parent);
      if (document.getElementById('phase-' + parent)) refreshPhase(parent);
      else refreshGroup(parent);
      refreshOveralls();
    }));
    document.querySelectorAll('.kpi-now').forEach(inp => inp.addEventListener('input', () => {
      const row = inp.closest('.rk-row');
      const parent = row.getAttribute('data-parent');
      const kid = row.getAttribute('data-kid');
      state.kpi[parent][kid].now = Number(inp.value) || 0;
      persist();
      refreshRow(row, parent);
      if (document.getElementById('phase-' + parent)) refreshPhase(parent);
      else refreshGroup(parent);
      refreshOveralls();
    }));
    document.querySelectorAll('.kpi-target').forEach(inp => inp.addEventListener('input', () => {
      const row = inp.closest('.rk-row');
      const parent = row.getAttribute('data-parent');
      const kid = row.getAttribute('data-kid');
      state.kpi[parent][kid].target = inp.value === '' ? '' : Number(inp.value);
      persist();
      refreshRow(row, parent);
      if (document.getElementById('phase-' + parent)) refreshPhase(parent);
      else refreshGroup(parent);
      refreshOveralls();
    }));
  }

  function refreshOveralls() {
    const overall = DATA.ROADMAP.phases.reduce((s, p) => s + Calc.avgPct(p.kpis, k => kpiResolve(p.id, k)), 0) / DATA.ROADMAP.phases.length;
    const overallMeta = document.querySelector('#view-roadmap .section-head .meta');
    if (overallMeta) overallMeta.textContent = 'overall: ' + fmt(overall, 0) + '%';
  }

  /* ================================================================
     EMISSIONS & DATA (clarified tracker + user-friendly food guide)
     ================================================================ */
  const emissionsUI = { mode: 'simple', category: 'all' };

  function updateEmissionsReadout() {
    const box = document.getElementById('em-readout');
    if (!box) return;
    const base = state.baselineEmissions !== '' && Number(state.baselineEmissions) > 0 ? Number(state.baselineEmissions) : null;
    const hasCur = state.currentEmissions !== '' && state.currentEmissions != null && !Number.isNaN(Number(state.currentEmissions));
    const cur = hasCur ? Number(state.currentEmissions) : null;
    const byear = state.emissionsBaselineYear || DATA.GOALS.emissions.baselineYear;

    if (base === null) {
      box.innerHTML = `<div class="callout warn" style="margin:0"><strong>Baseline not entered yet.</strong> Once the institution\u2019s annual food emissions baseline is measured in Phase 1, enter it above to calculate the \u2212${DATA.GOALS.emissions.targetPct}% 2030 target automatically.</div>`;
      return;
    }

    const target = Calc.emissionsTarget(base);
    const needed = base - target;

    if (cur === null) {
      box.innerHTML = `
        <div class="em-summary-panel">
          <div class="flex-between">
            <strong style="font-size:14px">2030 Target calculated (\u2212${DATA.GOALS.emissions.targetPct}% vs ${esc(byear)})</strong>
            <span class="pill gray">Waiting for current CO\u2082e</span>
          </div>
          <div class="em-tri">
            <div class="et-box">
              <div class="et-l">Baseline (${esc(byear)})</div>
              <div class="et-v">${fmtEmissions(base)}</div>
              <div class="et-sub">starting point</div>
            </div>
            <div class="et-box">
              <div class="et-l">Current</div>
              <div class="et-v">\u2014</div>
              <div class="et-sub">enter to track</div>
            </div>
            <div class="et-box">
              <div class="et-l">2030 Target</div>
              <div class="et-v" style="color:var(--forest-700)">${fmtEmissions(target)}</div>
              <div class="et-sub">need \u2212${fmtEmissions(needed)}</div>
            </div>
          </div>
          <div class="small muted">Enter <strong>Current CO\u2082e</strong> on the left to calculate what share of the ${fmtEmissions(needed)} reduction has been achieved.</div>
        </div>`;
      return;
    }

    const ePct = Calc.emissionsProgress(cur, base);
    const diff = base - cur;
    const remaining = Math.max(0, cur - target);
    const pctChange = (diff / base) * 100;
    const statusPill = ePct >= 100
      ? '<span class="pill green">Goal met</span>'
      : (diff > 0 ? `<span class="pill amber">${fmt(ePct, 0)}% of goal reached</span>` : '<span class="pill gray">0% of goal reached</span>');
    const plainLine = diff >= 0
      ? (remaining > 0
          ? `Cut <strong>${fmtEmissions(diff)}</strong> of the <strong>${fmtEmissions(needed)}</strong> reduction needed (${fmtEmissions(remaining)} left to reach 2030 target).`
          : `Cut <strong>${fmtEmissions(diff)}</strong> — exceeded the ${fmtEmissions(needed)} reduction target!`)
      : `Currently <strong>${fmtEmissions(Math.abs(diff))}</strong> (${fmt(Math.abs(pctChange), 1)}%) above the ${esc(byear)} baseline — need to cut <strong>${fmtEmissions(cur - target)}</strong> to reach the 2030 target.`;

    box.innerHTML = `
      <div class="em-summary-panel">
        <div class="flex-between">
          <strong style="font-size:14px">Goal progress (\u2212${DATA.GOALS.emissions.targetPct}% vs ${esc(byear)})</strong>
          ${statusPill}
        </div>
        <div class="em-tri">
          <div class="et-box">
            <div class="et-l">Baseline (${esc(byear)})</div>
            <div class="et-v">${fmtEmissions(base)}</div>
            <div class="et-sub">starting point</div>
          </div>
          <div class="et-box">
            <div class="et-l">Current</div>
            <div class="et-v">${fmtEmissions(cur)}</div>
            <div class="et-sub">${diff >= 0 ? '\u2212' + fmt(pctChange, 1) + '% vs baseline' : '+' + fmt(Math.abs(pctChange), 1) + '% vs baseline'}</div>
          </div>
          <div class="et-box">
            <div class="et-l">2030 Target</div>
            <div class="et-v" style="color:var(--forest-700)">${fmtEmissions(target)}</div>
            <div class="et-sub">\u2212${DATA.GOALS.emissions.targetPct}% goal</div>
          </div>
        </div>
        <div class="progress"><span class="${ePct >= 100 ? 'ok' : (ePct >= 40 ? 'warn' : '')}" style="width:${ePct}%"></span></div>
        <div class="small muted mt1">${plainLine}</div>
      </div>`;
  }

  function swapHighlightCardsHTML() {
    const byName = name => DATA.EMISSION_FACTORS.find(f => f.food === name);
    const pairs = [
      { from: byName('Beef & buffalo'), to: byName('Beans & pulses (dried)'), label: 'Beef \u2192 Beans & pulses', unit: 'kg' },
      { from: byName('Beef & buffalo'), to: byName('Plant-based meat'), label: 'Beef \u2192 Plant-based meat', unit: 'kg' },
      { from: byName('Dairy milk'), to: byName('Oat milk'), label: 'Dairy milk \u2192 Oat milk', unit: 'L' },
      { from: byName('Cheese'), to: byName('Soy / tofu'), label: 'Cheese \u2192 Soy / tofu', unit: 'kg' }
    ].filter(p => p.from && p.to);

    return `<div class="swap-grid">
      ${pairs.map(p => {
        const cut = Math.round((1 - p.to.total / p.from.total) * 100);
        return `<div class="swap-card">
          <div class="sw-pair">${esc(p.label)}</div>
          <div class="sw-cut">\u2212${cut}% CO\u2082e</div>
          <div class="sw-meta">${fmt(p.from.total, 1)} \u2192 ${fmt(p.to.total, 1)} kg CO\u2082e / ${p.unit}</div>
        </div>`;
      }).join('')}
    </div>`;
  }

  function renderFoodGuideTable() {
    const wrap = document.getElementById('em-food-table-wrap');
    const glossary = document.getElementById('em-tech-glossary');
    if (!wrap) return;

    const allFoods = [...DATA.EMISSION_FACTORS].sort((a, b) => b.total - a.total);
    const maxTotal = allFoods.length ? allFoods[0].total : 1;
    const foods = emissionsUI.category === 'all'
      ? allFoods
      : allFoods.filter(f => f.category === emissionsUI.category);

    if (emissionsUI.mode === 'simple') {
      wrap.innerHTML = `
        <table class="tbl">
          <thead>
            <tr>
              <th>Food</th>
              <th>Category</th>
              <th>Impact level</th>
              <th style="min-width:200px">Footprint (kg CO\u2082e per kg food)</th>
            </tr>
          </thead>
          <tbody>
            ${foods.map(f => {
              const tier = Calc.impactTier(f.total);
              const w = Math.max(2, Math.min(100, (f.total / maxTotal) * 100));
              return `<tr>
                <td><strong>${esc(f.food)}</strong></td>
                <td class="muted">${esc(f.category)}</td>
                <td><span class="pill ${tier.cls}">${tier.label}</span></td>
                <td>
                  <div class="fp-bar-cell">
                    <div class="fp-bar-track"><div class="fp-bar-fill ${tier.cls}" style="width:${w}%"></div></div>
                    <span class="fp-bar-num">${fmt(f.total, 1)}</span>
                  </div>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>`;
      if (glossary) glossary.classList.add('hidden');
    } else {
      wrap.innerHTML = `
        <table class="tbl tbl-tech">
          <thead>
            <tr>
              <th>Food</th><th>Category</th><th>Pillar</th>
              <th class="num">On-farm</th><th class="num">Off-farm</th>
              <th class="num col-hl">Supply-chain total</th><th class="num">sLUC</th><th class="num">Total + sLUC</th>
            </tr>
          </thead>
          <tbody>
            ${foods.map(f => `<tr>
              <td><strong>${esc(f.food)}</strong></td>
              <td class="muted">${esc(f.category)}</td>
              <td class="muted">${esc(f.pillar)}</td>
              <td class="num">${fmt(f.onFarm, 2)}</td>
              <td class="num">${fmt(f.offFarm, 2)}</td>
              <td class="num col-hl" style="font-weight:700">${fmt(f.total, 2)}</td>
              <td class="num">${fmt(f.sluc, 4)}</td>
              <td class="num">${fmt(f.totalSluc, 2)}</td>
            </tr>`).join('')}
          </tbody>
        </table>`;
      if (glossary) glossary.classList.remove('hidden');
    }
  }

  renderers.emissions = function renderEmissions() {
    const el = document.getElementById('view-emissions');
    const cats = {};
    DATA.EMISSION_FACTORS.forEach(f => { (cats[f.category] = cats[f.category] || []).push(f); });
    const milks = DATA.MILKS.slice().sort((a, b) => a.total - b.total);
    const catNames = Object.keys(cats);
    const unitLabel = state.emissionsUnit === 'kg' ? 'kg CO\u2082e / yr' : 'metric tons (t) CO\u2082e / yr';
    const guideOpen = !state.baselineEmissions ? 'open' : '';

    el.innerHTML = `
      <div class="section-head" id="em-top">
        <div>
          <h2>Food-related emissions &amp; data</h2>
          <div class="sub">Track progress toward \u2212${DATA.GOALS.emissions.targetPct}% food emissions by ${DATA.GOALS.targetYear} and compare food footprints</div>
        </div>
      </div>

      <div class="card">
        <div class="em-unit-bar">
          <div>
            <h3>Baseline &amp; target ${DATA.GOALS.targetYear} emissions</h3>
            <div class="card-sub" style="margin-bottom:0">Track annual institutional food emissions toward the \u2212${DATA.GOALS.emissions.targetPct}% goal.</div>
          </div>
          <div class="seg" id="em-unit-seg" title="Switch display and input units between metric tons and kilograms">
            <button type="button" data-unit="t" class="${state.emissionsUnit === 't' ? 'on' : ''}">Metric tons (t)</button>
            <button type="button" data-unit="kg" class="${state.emissionsUnit === 'kg' ? 'on' : ''}">kg</button>
          </div>
        </div>

        <details class="em-guide" ${guideOpen}>
          <summary>&#9432; How this works</summary>
          <ol>
            <li>Enter the institution\u2019s <strong>baseline annual food emissions</strong> (measured in Phase 1).</li>
            <li>The <strong>2030 target</strong> is calculated automatically (25% lower than the baseline).</li>
            <li>Enter <strong>current annual emissions</strong> each reporting period — progress % shows how much of that 25% reduction has been completed.</li>
          </ol>
        </details>

        <div class="em-tracker-grid">
          <div>
            <div class="control-row" style="padding:6px 0">
              <label style="flex:0 0 135px" for="em-year">Baseline year</label>
              <input type="number" id="em-year" class="em-year-inp" min="1900" max="2035" step="1" value="${esc(state.emissionsBaselineYear)}">
              <span class="small muted">(editable)</span>
            </div>
            <div class="control-row" style="padding:6px 0">
              <label style="flex:0 0 135px" for="em-baseline">Baseline CO\u2082e</label>
              <input type="number" id="em-baseline" min="0" step="any" placeholder="${esc(unitLabel)}">
            </div>
            <div class="control-row" style="padding:6px 0">
              <label style="flex:0 0 135px" for="em-current">Current CO\u2082e</label>
              <input type="number" id="em-current" min="0" step="any" placeholder="${esc(unitLabel)}">
            </div>
          </div>
          <div id="em-readout"></div>
        </div>
      </div>

      <div class="grid cols-2 mt2">
        <div class="card">
          <h3>Milk emissions — CO\u2082e per liter</h3>
          <div class="card-sub">Coffee-shop pillar (kg CO\u2082e per liter of milk)</div>
          <div class="chart-box chart-md"><canvas id="em-milks"></canvas></div>
          <div class="card-foot">Switching from dairy to the lowest-GHG plant milk cuts ~${milks[0] ? fmt((milks.find(m => m.food === 'Dairy milk') ? milks.find(m => m.food === 'Dairy milk').total : 2.17) - milks[0].total, 2) : '\u2014'} kg CO\u2082e per liter.</div>
        </div>

        <div class="card">
          <h3>Food categories — average emissions</h3>
          <div class="card-sub">Mean kg CO\u2082e per kg of food by category</div>
          <div class="chart-box chart-md"><canvas id="em-cats"></canvas></div>
          <div class="card-foot">Animal proteins average several times the emissions of plant proteins and grains.</div>
        </div>
      </div>

      <div class="card mt2">
        <div class="flex-between" style="gap:12px">
          <div>
            <h3>Food footprint guide — which swaps cut emissions most</h3>
            <div class="card-sub" style="margin-bottom:0">A plain-language reference to help vendors and staff see which menu swaps make the biggest climate impact. Lower numbers mean a smaller carbon footprint.</div>
          </div>
          <div class="seg" id="em-mode-seg">
            <button type="button" data-mode="simple" class="${emissionsUI.mode === 'simple' ? 'on' : ''}">Simple view</button>
            <button type="button" data-mode="technical" class="${emissionsUI.mode === 'technical' ? 'on' : ''}">Technical data</button>
          </div>
        </div>

        ${swapHighlightCardsHTML()}

        <div class="flex-between mb2" style="gap:10px">
          <div class="cat-pills" id="em-cat-pills">
            <button type="button" class="cat-pill ${emissionsUI.category === 'all' ? 'on' : ''}" data-cat="all">All foods (${DATA.EMISSION_FACTORS.length})</button>
            ${catNames.map(c => `<button type="button" class="cat-pill ${emissionsUI.category === c ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
          </div>
        </div>

        <div class="table-wrap" id="em-food-table-wrap"></div>

        <div class="glossary-strip hidden" id="em-tech-glossary">
          <span><strong>On-farm:</strong> emissions from growing crops or raising animals.</span>
          <span><strong>Off-farm:</strong> processing, transport, packaging &amp; retail.</span>
          <span><strong>sLUC:</strong> statistical land-use change (reported separately per WRI Coolfood; excluded from headline total).</span>
        </div>

        <div class="card-foot">Source: WRI Coolfood Pledge Calculator (North America regional averages, Poore &amp; Nemecek 2018). Unit: kg CO\u2082e per kg of food purchased (1 kg of milk \u2248 1 liter).</div>
      </div>

      <div class="grid cols-2 mt2">
        <div class="card">
          <h3>Methodology &amp; caveats</h3>
          <ol style="padding-left:18px;margin:0;line-height:1.7;font-size:13px;color:var(--ink-soft)">
            <li><strong>Vendor baseline</strong> — mean vegan menu share across ${DATA.VENDORS.length} vendors (plant-based = vegan only), unweighted by volume until sales data is available.</li>
            <li><strong>Emission factors</strong> — Coolfood Pledge Calculator (North America), headline = supply-chain total (on-farm + off-farm). sLUC and carbon opportunity cost excluded per source workbook.</li>
            <li><strong>2030 emissions baseline</strong> — measured in Phase 1; this tracker accepts institutional annual CO\u2082e in metric tons or kilograms.</li>
            <li><strong>Goal math</strong> — options goal: +${DATA.GOALS.options.targetPct}% relative to baseline menu share; emissions goal: \u2212${DATA.GOALS.emissions.targetPct}% vs baseline year.</li>
            <li><strong>Roadmap</strong> — vendor-count milestones roll up automatically from the Vendors tab; other KPIs are user-entered.</li>
          </ol>
        </div>
        <div class="card">
          <h3>References</h3>
          ${DATA.SOURCES.map(s => `
            <div class="source">
              <div class="s-title">${esc(s.title)}</div>
              <div class="s-meta">${esc(s.meta)}</div>
              ${s.url ? `<div class="mt1"><a href="${s.url}" target="_blank" rel="noopener">${s.url}</a></div>` : ''}
            </div>`).join('')}
        </div>
      </div>
    `;

    const yInp = document.getElementById('em-year');
    const bInp = document.getElementById('em-baseline');
    const cInp = document.getElementById('em-current');
    if (bInp) bInp.value = state.baselineEmissions;
    if (cInp) cInp.value = state.currentEmissions;

    if (yInp) yInp.addEventListener('input', () => {
      const yr = Number(yInp.value);
      if (yr >= 1900 && yr <= 2100) {
        state.emissionsBaselineYear = yr;
        persist();
        updateEmissionsReadout();
      }
    });
    if (bInp) bInp.addEventListener('input', () => { state.baselineEmissions = bInp.value; persist(); updateEmissionsReadout(); });
    if (cInp) cInp.addEventListener('input', () => { state.currentEmissions = cInp.value; persist(); updateEmissionsReadout(); });

    // Unit toggle (converts existing values cleanly between t and kg)
    el.querySelectorAll('#em-unit-seg button').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextUnit = btn.getAttribute('data-unit');
        if (nextUnit === state.emissionsUnit) return;
        const factor = nextUnit === 'kg' ? 1000 : 0.001;
        const convert = val => {
          if (val === '' || val == null || Number.isNaN(Number(val))) return '';
          const converted = Number(val) * factor;
          return String(Number(converted.toPrecision(10)));
        };
        state.baselineEmissions = convert(state.baselineEmissions);
        state.currentEmissions = convert(state.currentEmissions);
        state.emissionsUnit = nextUnit;
        persist();
        renderEmissions();
      });
    });

    // Food footprint Simple / Technical toggle
    el.querySelectorAll('#em-mode-seg button').forEach(btn => {
      btn.addEventListener('click', () => {
        emissionsUI.mode = btn.getAttribute('data-mode');
        el.querySelectorAll('#em-mode-seg button').forEach(b => b.classList.toggle('on', b === btn));
        renderFoodGuideTable();
      });
    });

    // Food footprint category pills
    el.querySelectorAll('#em-cat-pills button').forEach(btn => {
      btn.addEventListener('click', () => {
        emissionsUI.category = btn.getAttribute('data-cat');
        el.querySelectorAll('#em-cat-pills button').forEach(b => b.classList.toggle('on', b === btn));
        renderFoodGuideTable();
      });
    });

    updateEmissionsReadout();
    renderFoodGuideTable();

    Charts.upsert('em-milks', {
      type: 'bar',
      data: { labels: milks.map(f => f.food), datasets: [{ data: milks.map(f => f.total),
        backgroundColor: milks.map(f => f.food === 'Dairy milk' ? Charts.PALETTE.animal : Charts.PALETTE.plant), borderRadius: 6 }] },
      options: { indexAxis: 'y', scales: { x: { title: { display: true, text: 'kg CO\u2082e per liter' }, grid: { color: Charts.PALETTE.grid } }, y: { grid: { display: false }, ticks: { autoSkip: false, font: { size: 11.5 } } } },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ' ' + fmt(c.raw, 3) + ' kg CO\u2082e/L' } } } }
    });

    const catShortLabel = {
      'Meat, seafood, dairy & eggs': ['Meat, seafood,', 'dairy & eggs'],
      'Plant proteins & substitutes': ['Plant proteins', '& substitutes'],
      'Grains, starches & produce': ['Grains, starches', '& produce'],
      'Milk': 'Milk'
    };
    const cRows = Object.entries(cats)
      .filter(([c]) => c !== 'Milk')
      .map(([c, fs]) => ({ c, mean: fs.reduce((s, f) => s + f.total, 0) / fs.length, n: fs.length }))
      .sort((a, b) => b.mean - a.mean);
    Charts.upsert('em-cats', {
      type: 'bar',
      data: { labels: cRows.map(r => catShortLabel[r.c] || r.c), datasets: [{ data: cRows.map(r => +r.mean.toFixed(2)),
        backgroundColor: cRows.map(r => r.c === 'Milk' ? Charts.PALETTE.dairy : (r.c === 'Meat, seafood, dairy & eggs' ? Charts.PALETTE.animal : Charts.PALETTE.plant)),
        borderRadius: 6, categoryPercentage: 0.55, barPercentage: 0.85 }] },
      options: { indexAxis: 'y',
        scales: {
          x: { title: { display: true, text: 'mean kg CO\u2082e/kg' }, grid: { color: Charts.PALETTE.grid } },
          y: { grid: { display: false }, ticks: { autoSkip: false, font: { size: 11 } } }
        },
        plugins: { legend: { display: false }, tooltip: { callbacks: {
          title: items => (items[0] && cRows[items[0].dataIndex]) ? cRows[items[0].dataIndex].c : '',
          label: c => ' ' + fmt(c.raw, 2) + ' kg CO\u2082e/kg (n=' + cRows[c.dataIndex].n + ')'
        } } } }
    });
  };

  /* ---------------- boot ---------------- */
  function init() {
    const nav = document.getElementById('main-nav');
    nav.innerHTML = NAV.map(([id, label, path]) => `
      <a href="#${id}" data-section="${id}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>
        ${label}
      </a>`).join('');
    nav.querySelectorAll('a').forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      show(a.dataset.section);
    }));

    // Export / Import backup buttons
    const expBtn = document.getElementById('btn-export');
    const impBtn = document.getElementById('btn-import');
    const impFile = document.getElementById('import-file');
    if (expBtn) expBtn.addEventListener('click', exportBackup);
    if (impBtn && impFile) {
      impBtn.addEventListener('click', () => { impFile.value = ''; impFile.click(); });
      impFile.addEventListener('change', () => {
        if (impFile.files && impFile.files[0]) importBackupFile(impFile.files[0]);
      });
    }

    // Reset data modal
    const resetBtn = document.getElementById('btn-reset');
    const resetBackdrop = document.getElementById('reset-modal-backdrop');
    const resetCancel = document.getElementById('reset-cancel');
    const resetConfirm = document.getElementById('reset-confirm');
    if (resetBtn) resetBtn.addEventListener('click', openResetModal);
    if (resetCancel) resetCancel.addEventListener('click', closeResetModal);
    if (resetConfirm) resetConfirm.addEventListener('click', resetAllData);
    if (resetBackdrop) {
      resetBackdrop.addEventListener('click', (e) => {
        if (e.target === resetBackdrop) closeResetModal();
      });
    }

    // Drawer backdrop & Escape key close
    const backdrop = document.getElementById('vendor-drawer-backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeVendorDrawer();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (openDrawerVendorId) closeVendorDrawer();
        closeResetModal();
      }
    });

    // Keyboard activation for vendor cards
    document.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('vendor')) {
        e.preventDefault();
        const vid = e.target.id.replace('vendor-', '');
        openVendorDrawer(vid);
      }
    });

    const brandYear = document.getElementById('brand-year');
    if (brandYear) brandYear.textContent = new Date().getFullYear();
    renderLastUpdated();
    show('overview');
  }

  function go(id) {
    show(id);
  }

  return {
    init, go, show,
    get state() { return state; },
    persist, scrollToAnchor, gotoHash,
    openVendorDrawer, closeVendorDrawer, exportBackup
  };
})();

window.App = App;
document.addEventListener('DOMContentLoaded', App.init);
