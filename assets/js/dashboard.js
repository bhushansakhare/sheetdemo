// ============================================
// Dynamic SaaS Dashboard Renderer (v2)
// ============================================
//  - Auto-detects numeric / categorical / date / bytes columns
//  - Stats cards, charts (Chart.js), paginated table
//  - Shareable URL, CSV export, 10-second live refresh
//  - All 100% data-driven from the Google Sheet JSON
//
//  Reusable utility functions exposed on window.DU for easy reuse:
//    DU.formatNumber, DU.formatBytesToGB, DU.formatDateTime

(function () {
  'use strict';

  const D = window.DASHBOARD;
  const REFRESH_MS = D.refresh_ms || 10000;

  // Soft SaaS palette for donut/pie segments
  const PALETTE = [
    '#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b',
    '#ef4444', '#ec4899', '#3b82f6', '#14b8a6', '#a855f7',
    '#22c55e', '#eab308', '#f97316', '#0ea5e9', '#64748b'
  ];

  // ---------------------------------------------------------
  //  Chart.js plugin — outside labels with connector (leader) lines
  //  Only runs on doughnut/pie charts. Draws:
  //    slice edge → short radial line → elbow → horizontal line → label
  //  Label: "<category>" above + "<pct>%" below, aligned left/right
  //  Collision avoidance: stacks labels vertically on each side.
  // ---------------------------------------------------------
  const OUTSIDE_LABELS_PLUGIN = {
    id: 'outsideLabels',
    afterDatasetsDraw(chart) {
      const type = chart.config.type;
      if (type !== 'doughnut' && type !== 'pie') return;

      const meta    = chart.getDatasetMeta(0);
      const dataset = chart.data.datasets[0];
      const labels  = chart.data.labels || [];
      if (!meta || !meta.data || !meta.data.length) return;

      const total = dataset.data.reduce((a, b) => a + (Number(b) || 0), 0);
      if (!total) return;

      const { ctx, chartArea } = chart;
      const cx = (chartArea.left + chartArea.right) / 2;
      const cy = (chartArea.top  + chartArea.bottom) / 2;

      // Build one descriptor per slice — EVERY slice gets a label, no skipping.
      const items = [];
      meta.data.forEach((arc, i) => {
        const v = Number(dataset.data[i]) || 0;
        if (!v) return;
        const mid = (arc.startAngle + arc.endAngle) / 2;
        const r   = arc.outerRadius;
        items.push({
          idx: i,
          pct: (v / total) * 100,
          label: String(labels[i] || ''),
          x0: cx + Math.cos(mid) * r,
          y0: cy + Math.sin(mid) * r,
          x1: cx + Math.cos(mid) * (r + 22),   // anchor outward
          y1: cy + Math.sin(mid) * (r + 22),
          right: Math.cos(mid) >= 0
        });
      });

      // Smart overlap resolution: forward + backward passes, clamped to chartArea
      const MIN_GAP    = 18;
      const topLimit   = chartArea.top    + 6;
      const bottomLim  = chartArea.bottom - 6;

      function resolve(list) {
        if (!list.length) return;
        list.sort((a, b) => a.y1 - b.y1);
        for (let k = 1; k < list.length; k++) {
          if (list[k].y1 - list[k - 1].y1 < MIN_GAP) list[k].y1 = list[k - 1].y1 + MIN_GAP;
        }
        if (list[list.length - 1].y1 > bottomLim) {
          list[list.length - 1].y1 = bottomLim;
          for (let k = list.length - 2; k >= 0; k--) {
            if (list[k + 1].y1 - list[k].y1 < MIN_GAP) list[k].y1 = list[k + 1].y1 - MIN_GAP;
          }
        }
        if (list[0].y1 < topLimit) {
          list[0].y1 = topLimit;
          for (let k = 1; k < list.length; k++) {
            if (list[k].y1 - list[k - 1].y1 < MIN_GAP) list[k].y1 = list[k - 1].y1 + MIN_GAP;
          }
        }
      }
      resolve(items.filter(it =>  it.right));
      resolve(items.filter(it => !it.right));

      // Draw leader lines + single-line labels ("Category → 12.5%")
      items.forEach(it => {
        const color  = (dataset.backgroundColor && dataset.backgroundColor[it.idx]) || '#9ca3af';
        const x2     = it.right ? it.x1 + 28 : it.x1 - 28;
        const labelX = it.right ? x2 + 6    : x2 - 6;

        ctx.save();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(it.x0, it.y0);
        ctx.lineTo(it.x1, it.y1);
        ctx.lineTo(x2,    it.y1);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(it.x0, it.y0, 2.5, 0, Math.PI * 2);
        ctx.fill();

        let display = it.label;
        if (display.length > 16) display = display.slice(0, 15) + '…';

        ctx.textAlign = it.right ? 'left' : 'right';
        ctx.textBaseline = 'middle';
        ctx.font = '500 11px Inter, system-ui, sans-serif';
        ctx.fillStyle = '#111827';
        ctx.fillText(display + ' → ' + it.pct.toFixed(1) + '%', labelX, it.y1);
        ctx.restore();
      });
    }
  };
  if (window.Chart && typeof Chart.register === 'function') {
    Chart.register(OUTSIDE_LABELS_PLUGIN);
  }

  // ---------------------------------------------------------
  //  State
  // ---------------------------------------------------------
  let allRows      = [];
  let filteredRows = [];
  let colTypes     = {};                      // { col: { kind, format, unique, nonEmpty } }
  let visibleCols  = [];
  const charts     = {};                      // id → Chart instance
  let schemaKey    = '';                      // detects when column shape changes
  let refreshTimer = null;

  const page = { current: 1, size: 10 };

  // ---------------------------------------------------------
  //  Reusable Utility Formatters  (exposed on window.DU)
  // ---------------------------------------------------------

  /** 1000 → "1K", 1_500_000 → "1.5M", 2e9 → "2B" */
  function formatNumber(n, opts) {
    if (n === null || n === undefined || n === '' || isNaN(n)) return '–';
    const num = Number(n);
    const abs = Math.abs(num);
    const short = (opts && opts.short !== false);
    if (short) {
      if (abs >= 1e9) return (num / 1e9).toFixed(2).replace(/\.?0+$/, '') + 'B';
      if (abs >= 1e6) return (num / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
      if (abs >= 1e3) return (num / 1e3).toFixed(2).replace(/\.?0+$/, '') + 'K';
    }
    return num.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }

  /**
   * Converts values like "11024.9M", "10 GB", "1024", etc. to a human
   * readable byte string ("10.77 GB"). Uses binary (1024) units.
   * Pure numbers are treated as bytes.
   */
  function formatBytesToGB(val) {
    const bytes = parseBytes(val);
    if (isNaN(bytes)) return val == null ? '' : String(val);
    const abs = Math.abs(bytes);
    const TB = 1024 ** 4, GB = 1024 ** 3, MB = 1024 ** 2, KB = 1024;
    if (abs >= TB) return (bytes / TB).toFixed(2) + ' TB';
    if (abs >= GB) return (bytes / GB).toFixed(2) + ' GB';
    if (abs >= MB) return (bytes / MB).toFixed(2) + ' MB';
    if (abs >= KB) return (bytes / KB).toFixed(2) + ' KB';
    return bytes.toFixed(0) + ' B';
  }

  /** "11024.9M" → 11024.9 × 1 MB  (returns bytes; NaN if unparsable) */
  function parseBytes(val) {
    if (val === null || val === undefined || val === '') return NaN;
    const s = String(val).trim();
    const m = s.match(/^(-?[\d,.]+)\s*([KMGT])?B?$/i);
    if (!m) return NaN;
    const num = parseFloat(m[1].replace(/,/g, ''));
    if (isNaN(num)) return NaN;
    const unit = (m[2] || '').toUpperCase();
    const mult = { '': 1, K: 1024, M: 1048576, G: 1073741824, T: 1099511627776 }[unit];
    return num * mult;
  }

  /**
   * Strict numeric parse.
   *   "1,234.56"  → 1234.56
   *   "42"        → 42
   *   "abc"       → NaN   (has letters)
   *   "9876543210" → NaN  (looks like a phone/ID — 10+ digits, no separator)
   *   "+91 98765" → NaN   (not a clean number)
   *   "http://x" → NaN
   */
  function parseNum(v) {
    if (v === null || v === undefined) return NaN;
    const s = String(v).trim();
    if (s === '') return NaN;
    // Only accept pure numeric forms. No letters, no URL chars, no spaces.
    // Allowed: optional sign, digits, optional commas as thousand separators,
    //          optional decimal portion.
    if (!/^-?\d{1,3}(,\d{3})+(\.\d+)?$|^-?\d+(\.\d+)?$|^-?\.\d+$/.test(s)) return NaN;
    // Reject bare long integers — likely phone / ID / account numbers.
    const hasSeparator = s.includes('.') || s.includes(',');
    if (!hasSeparator) {
      const digits = s.replace(/^-/, '');
      if (digits.length >= 10) return NaN;
    }
    const n = parseFloat(s.replace(/,/g, ''));
    return isNaN(n) ? NaN : n;
  }

  /** "http://..." / "https://..." — treat as a URL cell */
  function isLinkString(s) {
    return /^https?:\/\/\S+$/i.test(String(s).trim());
  }

  /** "2024-01-10" → "10 Jan 2024"; with time → "10 Jan 2024 · 14:32:45" */
  function formatDateTime(val) {
    if (val === null || val === undefined || val === '') return '';
    const s = String(val).trim();
    if (!looksLikeDate(s)) return s;
    const d = new Date(s.replace(' ', 'T'));
    if (isNaN(d.getTime())) return s;
    const months = ['Jan','Feb','Mar','Apr','May','Jun',
                    'Jul','Aug','Sep','Oct','Nov','Dec'];
    const day  = d.getDate();
    const mon  = months[d.getMonth()];
    const year = d.getFullYear();
    const hasTime = /\d{1,2}:\d{2}/.test(s);
    let out = day + ' ' + mon + ' ' + year;
    if (hasTime) {
      const pad = n => String(n).padStart(2, '0');
      out += ' · ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
    }
    return out;
  }

  function looksLikeDate(s) {
    // YYYY-MM-DD, YYYY/MM/DD, DD-MM-YYYY, DD/MM/YYYY (optional time)
    return /^\d{4}[-\/]\d{1,2}[-\/]\d{1,2}(\s+\d{1,2}:\d{2}(:\d{2})?)?$/.test(s)
        || /^\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}(\s+\d{1,2}:\d{2}(:\d{2})?)?$/.test(s);
  }

  // Expose utilities for reuse
  window.DU = { formatNumber, formatBytesToGB, formatDateTime, parseNum, parseBytes };

  // ---------------------------------------------------------
  //  Tiny DOM helpers
  // ---------------------------------------------------------
  function $(sel) { return document.querySelector(sel); }
  function el(tag, attrs, kids) {
    const n = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === 'class')      n.className = attrs[k];
      else if (k === 'text')  n.textContent = attrs[k];
      else if (k === 'html')  n.innerHTML = attrs[k];
      else                    n.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(k => n.appendChild(k));
    return n;
  }

  // ---------------------------------------------------------
  //  Column type + format detection
  // ---------------------------------------------------------
  function isByteString(s) {
    return /^-?[\d,.]+\s*[KMGT]B?$/i.test(s);
  }

  function byteColumnName(col) {
    const c = col.toLowerCase();
    return /\b(byte|bytes|size|storage|memory|disk|ram|bandwidth|capacity|usage)\b/.test(c)
        || /\bmb\b|\bgb\b|\bkb\b|\btb\b/.test(c);
  }

  /**
   * Column names that strongly imply text — never summed.
   * Includes serial/ID variants ("Sr No", "Sl No", "S.No", "ID", "Rank", etc.)
   * so a 1-2-3 sequence isn't counted as a total.
   */
  function textColumnName(col) {
    const c = col.toLowerCase();
    return /\b(contact|phone|mobile|tel|fax|whatsapp|email|mail|address|location|street|city|state|country|pincode|pin|zip|postal|ssn|aadhar|aadhaar|pan|gstin|code|name|title|description|notes?|remarks?|comments?|sr|srno|sl|slno|no|number|serial|rank|index|id|ident|identifier|reference|ref)\b/.test(c);
  }

  /** Column names that are link-ish (url, link, website, site, youtube, video). */
  function linkColumnName(col) {
    const c = col.toLowerCase();
    return /\b(url|link|links?|website|site|youtube|video|image|photo|pic)\b/.test(c);
  }

  /**
   * Classifies each column as link / date / numeric(bytes|number) / categorical / text.
   * Key rule (fixes wrong SUMs):
   *   Columns named like "Contact", "Address", "Video Link" are forced to text/link,
   *   even if their values happen to look numeric.
   */
  function detectColumnTypes(rows) {
    const out = {};
    if (!rows.length) return out;
    const cols = Object.keys(rows[0]);

    cols.forEach(col => {
      let nonEmpty = 0, linkHits = 0, dateHits = 0, byteHits = 0, numericHits = 0;
      const unique = new Set();

      rows.forEach(r => {
        const raw = r[col];
        if (raw === null || raw === undefined || String(raw).trim() === '') return;
        const s = String(raw).trim();
        nonEmpty++;
        unique.add(s);

        if (isLinkString(s))                                          { linkHits++; return; }
        if (looksLikeDate(s) &&
            !isNaN(new Date(s.replace(' ', 'T')).getTime()))          { dateHits++; return; }
        if (isByteString(s))                                          { byteHits++; return; }
        if (!isNaN(parseNum(s)))                                      { numericHits++; return; }
      });

      if (!nonEmpty) { out[col] = { kind: 'text', format: 'text', unique: 0, nonEmpty: 0 }; return; }

      const uniq = unique.size;

      // --- Column-name overrides (these short-circuit bogus SUMs) ---
      // Only mark as "link" if the column really contains URLs — protects
      // unrelated columns whose name happens to include the word "link".
      if (linkHits > 0 && (linkColumnName(col) || linkHits / nonEmpty >= 0.5)) {
        out[col] = { kind: 'link', format: 'link', unique: uniq, nonEmpty };
        return;
      }
      if (textColumnName(col)) {
        out[col] = { kind: 'text', format: 'text', unique: uniq, nonEmpty };
        return;
      }

      // --- Value-based detection ---
      if (dateHits / nonEmpty >= 0.7) {
        out[col] = { kind: 'date', format: 'date', unique: uniq, nonEmpty };
      } else if (byteHits / nonEmpty >= 0.6 ||
                 (byteColumnName(col) && numericHits / nonEmpty >= 0.7)) {
        out[col] = { kind: 'numeric', format: 'bytes', unique: uniq, nonEmpty };
      } else if (numericHits / nonEmpty >= 0.7) {
        out[col] = { kind: 'numeric', format: 'number', unique: uniq, nonEmpty };
      } else if (uniq >= 2 && uniq <= Math.min(30, Math.ceil(nonEmpty * 0.8))) {
        out[col] = { kind: 'categorical', format: 'text', unique: uniq, nonEmpty };
      } else {
        out[col] = { kind: 'text', format: 'text', unique: uniq, nonEmpty };
      }
    });
    return out;
  }

  function columnsOfKind(types, kind) {
    return Object.keys(types).filter(c => types[c].kind === kind);
  }

  /** Returns the correct text formatter for a column (not used for link cells). */
  function formatterFor(col) {
    const t = colTypes[col];
    if (!t) return v => (v == null ? '' : String(v));
    switch (t.format) {
      case 'date':   return formatDateTime;
      case 'bytes':  return formatBytesToGB;
      case 'number': return v => isNaN(parseNum(v)) ? (v == null ? '' : String(v)) : formatNumber(v, { short: false });
      default:       return v => (v == null ? '' : String(v));
    }
  }

  /** Parses a value into a comparable number. Bytes collapse to byte count. */
  function toComparableNumber(val, format) {
    if (format === 'bytes') return parseBytes(val);
    return parseNum(val);
  }

  // ---------------------------------------------------------
  //  STATS
  // ---------------------------------------------------------
  function renderStats(rows, types) {
    const host = $('#stats-grid');
    host.innerHTML = '';

    // 1) Always: Total Rows
    host.appendChild(statCard({
      kind: 'total', icon: '#',
      label: 'Total Rows',
      value: formatNumber(rows.length, { short: false }),
      meta:  Object.keys(types).length + ' columns'
    }));

    // 2) One card per numeric column (sum + avg)
    columnsOfKind(types, 'numeric').forEach(col => {
      const fmt = types[col].format;   // 'bytes' or 'number'
      let sum = 0, count = 0;
      rows.forEach(r => {
        const n = toComparableNumber(r[col], fmt);
        if (!isNaN(n)) { sum += n; count++; }
      });
      const avg = count ? sum / count : 0;
      const isBytes = fmt === 'bytes';
      host.appendChild(statCard({
        kind: isBytes ? 'bytes' : 'sum',
        icon: isBytes ? 'GB' : 'Σ',
        label: 'Sum · ' + col,
        value: isBytes ? formatBytesToGB(sum) : formatNumber(sum),
        meta:  'avg ' + (isBytes ? formatBytesToGB(avg) : formatNumber(avg)) + ' · ' + count + ' rows'
      }));
    });

    // 3) First categorical → Unique values card
    const catCols = columnsOfKind(types, 'categorical');
    if (catCols.length) {
      const c = catCols[0];
      host.appendChild(statCard({
        kind: 'cat', icon: '◆',
        label: 'Unique · ' + c,
        value: formatNumber(types[c].unique, { short: false }),
        meta:  'distinct values'
      }));
    }

    // 4) First date column → Data Coverage card (time span of the data)
    const dateCols = columnsOfKind(types, 'date');
    if (dateCols.length) {
      const col = dateCols[0];
      let min = Infinity, max = -Infinity;
      rows.forEach(r => {
        const s = String(r[col] || '').trim();
        if (!s) return;
        const t = new Date(s.replace(' ', 'T')).getTime();
        if (isNaN(t)) return;
        if (t < min) min = t;
        if (t > max) max = t;
      });
      if (isFinite(min) && isFinite(max)) {
        const fromStr = formatDateTime(new Date(min).toISOString().slice(0, 10));
        const toStr   = formatDateTime(new Date(max).toISOString().slice(0, 10));
        host.appendChild(statCard({
          kind: 'avg', icon: '⌛',
          label: 'Data Coverage',
          value: 'From ' + fromStr,
          meta:  'to ' + toStr,
          tooltip: 'This shows the time span of your data (' + col + ')'
        }));
      }
    }
  }

  function statCard({ kind, icon, label, value, meta, tooltip }) {
    const attrs = { class: 'stat-card', 'data-kind': kind };
    if (tooltip) attrs.title = tooltip;
    const card = el('div', attrs);
    card.appendChild(el('div', { class: 'stat-icon', text: icon }));
    card.appendChild(el('div', { class: 'stat-label', text: label }));
    card.appendChild(el('div', { class: 'stat-value', text: value }));
    if (meta) card.appendChild(el('div', { class: 'stat-meta', text: meta }));
    return card;
  }

  // ---------------------------------------------------------
  //  CHARTS
  // ---------------------------------------------------------
  function computeSchemaKey(types) {
    return Object.keys(types).map(c => c + ':' + types[c].kind + '/' + types[c].format).join('|');
  }

  function renderCharts(rows, types) {
    const host = $('#charts-grid');

    const numericCols = columnsOfKind(types, 'numeric');
    const catCols     = columnsOfKind(types, 'categorical');

    if (!numericCols.length && !catCols.length) {
      destroyAllCharts(); host.innerHTML = '';
      host.appendChild(el('div', {
        class: 'empty-inline',
        text: 'No numeric or categorical data detected — nothing to chart.'
      }));
      return;
    }

    const primaryCat = (D.chart_column && types[D.chart_column] && types[D.chart_column].kind === 'categorical')
                         ? D.chart_column : (catCols[0] || null);
    const primaryNum = (D.chart_value  && types[D.chart_value]  && types[D.chart_value].kind === 'numeric')
                         ? D.chart_value  : (numericCols[0] || null);

    // Build the list of chart definitions
    const defs = [];
    const MAX = 6;

    if (primaryCat && primaryNum) {
      defs.push({
        id: 'bar-primary', type: 'bar',
        title: 'Sum of ' + primaryNum + ' by ' + primaryCat,
        sub: 'Aggregated totals per category',
        col: primaryNum, fmt: types[primaryNum].format,
        data: aggregateSum(rows, primaryCat, primaryNum, types[primaryNum].format)
      });
    }
    if (primaryCat) {
      defs.push({
        id: 'pie-primary', type: 'pie',
        title: 'Row distribution by ' + primaryCat,
        sub: 'Share of records per category',
        col: primaryCat, fmt: 'number',
        data: aggregateCount(rows, primaryCat)
      });
    }
    if (primaryCat) {
      numericCols.forEach(num => {
        if (defs.length >= MAX) return;
        if (num === primaryNum) return;
        defs.push({
          id: 'bar-' + safeId(num), type: 'bar',
          title: 'Sum of ' + num + ' by ' + primaryCat,
          sub: 'Additional metric', col: num, fmt: types[num].format,
          data: aggregateSum(rows, primaryCat, num, types[num].format)
        });
      });
    }
    catCols.forEach(cat => {
      if (defs.length >= MAX) return;
      if (cat === primaryCat) return;
      defs.push({
        id: 'pie-' + safeId(cat), type: 'pie',
        title: 'Distribution by ' + cat,
        sub: 'Row count per value',
        col: cat, fmt: 'number',
        data: aggregateCount(rows, cat)
      });
    });

    // If schema changed, rebuild cards; else just update chart data
    const newKey = computeSchemaKey(types) + '::' + defs.map(d => d.id).join(',');
    if (newKey !== schemaKey) {
      schemaKey = newKey;
      destroyAllCharts();
      host.innerHTML = '';
      defs.forEach(d => host.appendChild(buildChart(d)));
    } else {
      defs.forEach(d => updateChart(d));
    }
  }

  function safeId(s) { return String(s).replace(/\W+/g, '_'); }

  function buildChart(def) {
    const card   = el('div', { class: 'chart-card', 'data-id': def.id });

    // Bar charts keep their full title + sub. Pie/donut cards show only the
    // dynamic category column name — clean, minimal, no static prose.
    if (def.type === 'bar') {
      card.appendChild(el('h3', { text: def.title }));
      card.appendChild(el('div', { class: 'chart-sub', text: def.sub }));
    } else {
      card.classList.add('chart-card--pie');
      card.appendChild(el('h3', { class: 'pie-title', text: def.col || '' }));
    }

    const labels = Object.keys(def.data);
    const values = labels.map(l => def.data[l]);
    const fmt    = def.fmt || 'number';

    const tooltipLabel = ctx => {
      const v = ctx.parsed.y !== undefined ? ctx.parsed.y : ctx.parsed;
      if (fmt === 'bytes') return ctx.label + ': ' + formatBytesToGB(v);
      return ctx.label + ': ' + formatNumber(v);
    };

    const ticksCb = v => (fmt === 'bytes' ? formatBytesToGB(v) : formatNumber(v));

    if (def.type === 'bar') {
      const wrap = el('div', { class: 'chart-wrap' });
      const cvs  = el('canvas');
      wrap.appendChild(cvs);
      card.appendChild(wrap);

      charts[def.id] = new Chart(cvs, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: def.col, data: values,
            backgroundColor: '#4f46e5', borderRadius: 6, maxBarThickness: 42
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: tooltipLabel } } },
          scales: {
            y: { beginAtZero: true, grid: { color: '#eef0f5' }, ticks: { callback: ticksCb } },
            x: { grid: { display: false } }
          }
        }
      });
    } else {
      // Clean minimal donut — only the chart + outside labels (drawn by plugin).
      const wrap = el('div', { class: 'chart-wrap pie-wrap' });
      const cvs  = el('canvas');
      wrap.appendChild(cvs);
      card.appendChild(wrap);

      charts[def.id] = new Chart(cvs, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{
            data: values,
            backgroundColor: labels.map((_, i) => PALETTE[i % PALETTE.length]),
            borderColor: '#ffffff',
            borderWidth: 3,
            hoverOffset: 12,
            hoverBorderColor: '#ffffff',
            spacing: 2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '68%',
          // Plenty of room so outside labels never touch the card edges
          layout: { padding: { top: 24, bottom: 24, left: 96, right: 96 } },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#111827',
              padding: 10, cornerRadius: 8,
              titleFont: { size: 12, weight: '600' },
              bodyFont:  { size: 12 },
              callbacks: {
                label: ctx => {
                  const v = ctx.parsed;
                  const tot = ctx.dataset.data.reduce((a, b) => a + (Number(b) || 0), 0);
                  const pct = tot ? (v / tot * 100).toFixed(1) + '%' : '0%';
                  const val = fmt === 'bytes' ? formatBytesToGB(v) : formatNumber(v);
                  return ctx.label + ': ' + val + ' · ' + pct;
                }
              }
            }
          }
        }
      });
    }
    return card;
  }

  function updateChart(def) {
    const c = charts[def.id];
    if (!c) return;
    const labels = Object.keys(def.data);
    const values = labels.map(l => def.data[l]);
    c.data.labels = labels;
    c.data.datasets[0].data = values;
    if (def.type === 'pie') {
      c.data.datasets[0].backgroundColor = labels.map((_, i) => PALETTE[i % PALETTE.length]);
    }
    c.update('none');
  }

  function destroyAllCharts() {
    Object.values(charts).forEach(c => c.destroy());
    Object.keys(charts).forEach(k => delete charts[k]);
  }

  function aggregateSum(rows, catCol, numCol, fmt) {
    const out = {};
    rows.forEach(r => {
      const label = (r[catCol] == null ? '' : String(r[catCol])).trim() || '—';
      const n = toComparableNumber(r[numCol], fmt);
      if (isNaN(n)) return;
      out[label] = (out[label] || 0) + n;
    });
    return topN(out, 10);
  }
  function aggregateCount(rows, col) {
    const out = {};
    rows.forEach(r => {
      const label = (r[col] == null ? '' : String(r[col])).trim() || '—';
      out[label] = (out[label] || 0) + 1;
    });
    return topN(out, 10);
  }
  function topN(obj, n) {
    return Object.fromEntries(
      Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n)
    );
  }

  // ---------------------------------------------------------
  //  TABLE + PAGINATION
  // ---------------------------------------------------------
  function computeVisibleCols(rows) {
    const sheetCols = rows[0] ? Object.keys(rows[0]) : [];
    if (D.columns && D.columns.length) {
      return D.columns.filter(c => sheetCols.includes(c));
    }
    return sheetCols;
  }

  function applySearch() {
    const q = ($('#search').value || '').trim().toLowerCase();
    filteredRows = !q ? allRows
      : allRows.filter(r => Object.values(r).some(v => String(v).toLowerCase().includes(q)));
    page.current = 1;
    renderTableHeader();
    renderTablePage();
  }

  function renderTableHeader() {
    const thead = $('#thead-row');
    thead.innerHTML = '';
    const frag = document.createDocumentFragment();
    visibleCols.forEach(c => {
      const th = document.createElement('th');
      th.textContent = c;
      frag.appendChild(th);
    });
    thead.appendChild(frag);
  }

  /**
   * Produces one <td> for a cell.
   *  - Renders URLs as "Open" buttons — even if the URL is embedded inside text.
   *  - Formats numeric / bytes / date cells via the column's formatter.
   *  - Leaves plain text unchanged.
   *  - Uses DOM APIs (not innerHTML) so href is XSS-safe.
   */
  function renderCell(value, type, fn) {
    const td = document.createElement('td');
    const raw = value == null ? '' : String(value).trim();
    if (raw === '') return td;

    // Extract a URL from anywhere in the cell (not just "entire cell is URL")
    const urlMatch = raw.match(/https?:\/\/[^\s]+/i);
    const isLinkKind = type && type.kind === 'link';

    if (isLinkKind || urlMatch) {
      const url = urlMatch ? urlMatch[0] : raw;
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'link-btn';
      a.textContent = 'Open';
      a.title = url;
      td.appendChild(a);
      td.classList.add('link');
      return td;
    }

    td.textContent = fn(value);
    if (type && type.kind === 'numeric') td.className = 'num';
    else if (type && type.kind === 'date') td.className = 'date';
    return td;
  }

  function renderTablePage() {
    const tbody = $('#tbody');
    const total = filteredRows.length;
    const totalPages = Math.max(1, Math.ceil(total / page.size));
    if (page.current > totalPages) page.current = totalPages;

    const start = (page.current - 1) * page.size;
    const end   = Math.min(start + page.size, total);
    const slice = filteredRows.slice(start, end);

    // Pre-compute formatters per column (avoid re-looking up each cell)
    const fns = visibleCols.map(c => ({ col: c, fn: formatterFor(c), t: colTypes[c] }));

    tbody.innerHTML = '';
    const frag = document.createDocumentFragment();
    slice.forEach(r => {
      const tr = document.createElement('tr');
      fns.forEach(({ col, fn, t }) => {
        tr.appendChild(renderCell(r[col], t, fn));
      });
      frag.appendChild(tr);
    });
    tbody.appendChild(frag);

    // Info line
    $('#showing').textContent = total === 0
      ? 'No rows'
      : 'Showing ' + (start + 1) + '–' + end + ' of ' + formatNumber(total, { short: false });

    renderPaginationControls(totalPages);
  }

  function renderPaginationControls(totalPages) {
    const host = $('#pagination-controls');
    host.innerHTML = '';
    const frag = document.createDocumentFragment();

    const mkBtn = (label, pageNum, { disabled, active } = {}) => {
      const b = el('button', { class: 'page-btn' + (active ? ' active' : ''), text: label });
      if (disabled) b.disabled = true;
      b.addEventListener('click', () => { page.current = pageNum; renderTablePage(); });
      return b;
    };
    const mkEllipsis = () => el('span', { class: 'page-ellipsis', text: '…' });

    frag.appendChild(mkBtn('‹ Prev', Math.max(1, page.current - 1),
      { disabled: page.current === 1 }));

    const windowed = windowedPages(page.current, totalPages);
    let prev = 0;
    windowed.forEach(p => {
      if (prev && p - prev > 1) frag.appendChild(mkEllipsis());
      frag.appendChild(mkBtn(String(p), p, { active: p === page.current }));
      prev = p;
    });

    frag.appendChild(mkBtn('Next ›', Math.min(totalPages, page.current + 1),
      { disabled: page.current === totalPages || totalPages === 0 }));

    host.appendChild(frag);
  }

  /** Returns a de-duplicated list of page numbers with window around current. */
  function windowedPages(current, total) {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const set = new Set([1, total, current, current - 1, current + 1]);
    if (current <= 3)          [2, 3, 4].forEach(n => set.add(n));
    if (current >= total - 2)  [total - 1, total - 2, total - 3].forEach(n => set.add(n));
    return [...set].filter(n => n >= 1 && n <= total).sort((a, b) => a - b);
  }

  // ---------------------------------------------------------
  //  CSV download
  // ---------------------------------------------------------
  function downloadCsv() {
    const cols = visibleCols.length ? visibleCols : Object.keys(allRows[0] || {});
    const esc = v => {
      const s = String(v == null ? '' : v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [cols.join(',')];
    allRows.forEach(r => lines.push(cols.map(c => esc(r[c])).join(',')));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = (D.name || 'dashboard') + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ---------------------------------------------------------
  //  Share link
  // ---------------------------------------------------------
  function shareLink(url) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(
        () => showToast('Share link copied'),
        () => promptShare(url)
      );
    } else {
      promptShare(url);
    }
  }
  function promptShare(url) { window.prompt('Copy this shareable URL:', url); }

  let toastTimer = null;
  function showToast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = el('div', { class: 'toast' }); document.body.appendChild(t); }
    t.textContent = msg;
    requestAnimationFrame(() => t.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  // ---------------------------------------------------------
  //  Fetch + status + refresh loop
  // ---------------------------------------------------------
  function setStatus(state, text) {
    const box = document.querySelector('.side-status');
    box.classList.remove('live', 'error');
    if (state === 'live')  box.classList.add('live');
    if (state === 'error') box.classList.add('error');
    $('#status-text').textContent = text;
  }

  function fetchData() {
    const u = D.api_url
      + '?sheet_id='   + encodeURIComponent(D.sheet_id)
      + '&sheet_name=' + encodeURIComponent(D.sheet_name);
    return fetch(u)
      .then(r => r.json().catch(() => { throw new Error('Invalid response from server'); })
        .then(j => ({ r, j })))
      .then(({ r, j }) => {
        if (!r.ok || j.error) {
          const err = new Error(j.error || ('HTTP ' + r.status));
          err.hint     = j.hint     || '';
          err.upstream = j.upstream || '';
          err.kind     = j.kind     || '';
          throw err;
        }
        return j.rows || [];
      });
  }

  // ---- Error UI ----------------------------------------------
  let hasLoaded = false;

  function showError(err) {
    // Hide the normal sections
    document.querySelectorAll('.saas-content > section').forEach(s => { s.style.display = 'none'; });

    let panel = document.getElementById('error-panel');
    if (!panel) {
      panel = el('div', { id: 'error-panel', class: 'error-panel' });
      document.querySelector('.saas-content').appendChild(panel);
    }

    const msg  = err.message || 'Unable to load data';
    const hint = err.hint || hintFromMessage(msg);

    panel.innerHTML = '';
    const card = el('div', { class: 'error-card' });
    card.appendChild(el('div', { class: 'error-icon', text: '!' }));
    card.appendChild(el('h3', { text: 'Unable to load data' }));
    card.appendChild(el('p', { class: 'muted', text: hint }));
    if (err.upstream) {
      card.appendChild(el('p', { class: 'error-detail', text: err.upstream }));
    } else {
      card.appendChild(el('p', { class: 'error-detail', text: msg }));
    }
    const retry = el('button', { class: 'btn btn-primary', text: 'Retry' });
    retry.addEventListener('click', refresh);
    card.appendChild(retry);
    panel.appendChild(card);
    panel.style.display = 'block';
  }

  function hideError() {
    const panel = document.getElementById('error-panel');
    if (panel) panel.style.display = 'none';
    document.querySelectorAll('.saas-content > section').forEach(s => { s.style.display = ''; });
  }

  function hintFromMessage(msg) {
    const m = (msg || '').toLowerCase();
    if (m.includes('permission') || m.includes('private') || m.includes('403')) {
      return 'Make your Google Sheet public ("Anyone with the link can view").';
    }
    if (m.includes('range') || m.includes('tab') || m.includes('parse') || m.includes('404')) {
      return 'Tab not found. Check that the tab exists (default: Sheet1).';
    }
    if (m.includes('network') || m.includes('failed to fetch')) {
      return 'Network problem — check your internet connection and try again.';
    }
    return 'The sheet could not be loaded. Check the URL and that the sheet is public.';
  }

  function refresh() {
    setStatus('warn', 'syncing…');
    fetchData().then(rows => {
      hideError();
      hasLoaded   = true;
      allRows     = rows;
      colTypes    = detectColumnTypes(rows);
      visibleCols = computeVisibleCols(rows);

      renderStats(rows, colTypes);
      renderCharts(rows, colTypes);
      applySearch();                 // also renders table

      const now = new Date().toLocaleTimeString();
      $('#last-sync').textContent = 'Last synced ' + now + ' · '
        + formatNumber(rows.length, { short: false }) + ' rows';
      setStatus('live', 'Live · ' + now);
    }).catch(err => {
      setStatus('error', err.message);
      $('#last-sync').textContent = 'Sync failed: ' + err.message;
      // Only replace the whole UI with the error panel on the FIRST load.
      // Subsequent transient failures keep the last successful data on screen.
      if (!hasLoaded) showError(err);
    });
  }

  function startAutoRefresh() {
    stopAutoRefresh();
    refreshTimer = setInterval(refresh, REFRESH_MS);
  }
  function stopAutoRefresh() {
    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
  }

  // ---------------------------------------------------------
  //  Wire up on ready
  // ---------------------------------------------------------
  document.addEventListener('DOMContentLoaded', function () {
    $('#refresh-btn').addEventListener('click', refresh);
    $('#csv-btn').addEventListener('click', downloadCsv);
    $('#share-btn').addEventListener('click', function () {
      shareLink(this.getAttribute('data-url') || window.location.href);
    });

    $('#search').addEventListener('input', debounce(applySearch, 180));

    $('#auto-refresh').addEventListener('change', function () {
      if (this.checked) startAutoRefresh(); else stopAutoRefresh();
    });

    $('#page-size').addEventListener('change', function () {
      page.size = parseInt(this.value, 10) || 10;
      page.current = 1;
      renderTablePage();
    });

    // Smooth scroll + active nav — auto-closes sidebar on mobile
    document.querySelectorAll('.saas-nav a').forEach(link => {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        const id = this.getAttribute('href').slice(1);
        const target = document.getElementById(id);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        document.querySelectorAll('.saas-nav a').forEach(a => a.classList.remove('active'));
        this.classList.add('active');
        closeSidebar();
      });
    });

    // Mobile sidebar: backdrop click + Escape key close it
    const backdrop = document.querySelector('.saas-backdrop');
    if (backdrop) backdrop.addEventListener('click', closeSidebar);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeSidebar();
    });

    refresh();
    startAutoRefresh();
  });

  function closeSidebar() { document.body.classList.remove('sb-open'); }

  function debounce(fn, ms) {
    let t = null;
    return function () {
      const args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(() => fn.apply(ctx, args), ms);
    };
  }
})();
