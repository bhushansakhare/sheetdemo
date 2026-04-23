// ============================================
// Admin: Add / Edit Dashboard client logic
// ============================================
// Handles:
//   - Step 1: fetch columns from opensheet via /api/fetch-sheet.php
//   - Render preview + checkbox list of columns
//   - Chart label/value dropdowns
//   - Pre-populate selections in edit mode

(function () {
  'use strict';

  // ---------- helpers ----------
  function $(sel) { return document.querySelector(sel); }
  function el(tag, attrs, children) {
    const n = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    if (children) children.forEach(c => n.appendChild(c));
    return n;
  }

  function extractSheetId(url) {
    const m = String(url).match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (m) return m[1];
    if (/^[a-zA-Z0-9-_]{20,}$/.test(String(url).trim())) return String(url).trim();
    return null;
  }

  function fetchSheet(sheetUrl, sheetName) {
    const id = extractSheetId(sheetUrl);
    if (!id) return Promise.reject(new Error('Invalid Google Sheet URL'));
    const u = window.BASE_URL + '/api/fetch-sheet.php'
              + '?sheet_id=' + encodeURIComponent(id)
              + '&sheet_name=' + encodeURIComponent(sheetName || 'Sheet1');
    return fetch(u).then(r => r.json()).then(j => {
      if (j.error) throw new Error(j.error);
      return j;
    });
  }

  function renderPreview(rows, targetId) {
    const target = document.getElementById(targetId);
    target.innerHTML = '';
    if (!rows.length) {
      target.innerHTML = '<p class="muted" style="padding:12px">No rows found.</p>';
      return [];
    }
    const cols = Object.keys(rows[0]);
    const table = el('table');
    const thead = el('thead');
    const trh   = el('tr');
    cols.forEach(c => trh.appendChild(el('th', { text: c })));
    thead.appendChild(trh);
    table.appendChild(thead);

    const tbody = el('tbody');
    rows.slice(0, 5).forEach(r => {
      const tr = el('tr');
      cols.forEach(c => tr.appendChild(el('td', { text: r[c] ?? '' })));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    target.appendChild(table);
    return cols;
  }

  function renderColumns(cols, listId, savedCols) {
    const host = document.getElementById(listId);
    host.innerHTML = '';
    const saved = new Set(savedCols || []);
    const useSaved = savedCols && savedCols.length > 0;
    cols.forEach(c => {
      const checked = useSaved ? saved.has(c) : true;
      const lbl = document.createElement('label');
      lbl.innerHTML =
        '<input type="checkbox" name="columns[]" value="' + escapeHtml(c) + '"' +
        (checked ? ' checked' : '') + '> ' + escapeHtml(c);
      host.appendChild(lbl);
    });
  }

  // Strict numeric parse — mirrors dashboard.js so the admin picker stays in sync.
  // Rejects letters, URLs, and bare long IDs (10+ digits, no separator).
  function parseNum(v) {
    if (v === null || v === undefined) return NaN;
    const s = String(v).trim();
    if (s === '') return NaN;
    if (!/^-?\d{1,3}(,\d{3})+(\.\d+)?$|^-?\d+(\.\d+)?$|^-?\.\d+$/.test(s)) return NaN;
    const hasSeparator = s.includes('.') || s.includes(',');
    if (!hasSeparator) {
      const digits = s.replace(/^-/, '');
      if (digits.length >= 10) return NaN;
    }
    const n = parseFloat(s.replace(/,/g, ''));
    return isNaN(n) ? NaN : n;
  }

  function isByteString(s) { return /^-?[\d,.]+\s*[KMGT]B?$/i.test(s); }

  function textColumnName(col) {
    const c = col.toLowerCase();
    return /\b(contact|phone|mobile|tel|fax|whatsapp|email|mail|address|location|street|city|state|country|pincode|pin|zip|postal|ssn|aadhar|aadhaar|pan|gstin|code|name|title|description|notes?|remarks?|comments?|sr|srno|sl|slno|no|number|serial|rank|index|id|ident|identifier|reference|ref)\b/.test(c);
  }

  /** Decide whether a column is numeric, based on its values + column-name heuristics. */
  function classifyColumns(rows) {
    const out = {};
    if (!rows.length) return out;
    Object.keys(rows[0]).forEach(col => {
      if (textColumnName(col)) { out[col] = 'text'; return; }
      let nonEmpty = 0, numericHits = 0;
      rows.forEach(r => {
        const raw = r[col];
        if (raw === null || raw === undefined || String(raw).trim() === '') return;
        nonEmpty++;
        const s = String(raw).trim();
        if (!isNaN(parseNum(s)) || isByteString(s)) numericHits++;
      });
      out[col] = (nonEmpty > 0 && numericHits / nonEmpty >= 0.7) ? 'numeric' : 'text';
    });
    return out;
  }

  function fillChartSelects(cols, label, value, rows) {
    const kinds       = classifyColumns(rows || []);
    const numericCols = cols.filter(c => kinds[c] === 'numeric');
    const textCols    = cols.filter(c => kinds[c] !== 'numeric');

    // Auto-pick first text → label, first numeric → value, when no saved value
    const autoLabel = label || textCols[0]    || cols[0]        || '';
    const autoValue = value || numericCols[0] || '';

    const labelSel = document.getElementById('chart_column');
    labelSel.innerHTML = '<option value="">— None —</option>';
    cols.forEach(c => {
      const o = document.createElement('option');
      o.value = c;
      o.textContent = c + (kinds[c] === 'numeric' ? ' · number' : ' · text');
      if (c === autoLabel) o.selected = true;
      labelSel.appendChild(o);
    });

    // Value dropdown: ONLY numeric columns (validation requirement)
    const valSel = document.getElementById('chart_value');
    valSel.innerHTML = '';
    if (!numericCols.length) {
      valSel.innerHTML = '<option value="">— No numeric columns detected —</option>';
      valSel.disabled = true;
    } else {
      valSel.disabled = false;
      valSel.innerHTML = '<option value="">— None —</option>';
      numericCols.forEach(c => {
        const o = document.createElement('option');
        o.value = c; o.textContent = c;
        if (c === autoValue) o.selected = true;
        valSel.appendChild(o);
      });
    }
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  // ---------- ADD page wiring ----------
  const fetchForm = document.getElementById('fetch-form');
  if (fetchForm) {
    fetchForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const name      = $('#name').value.trim();
      const sheetUrl  = $('#sheet_url').value.trim();
      const sheetName = $('#sheet_name').value.trim() || 'Sheet1';

      if (!name || !sheetUrl) { alert('Name and sheet URL are required.'); return; }

      const btn = fetchForm.querySelector('button[type=submit]');
      btn.disabled = true;
      btn.textContent = 'Fetching…';

      fetchSheet(sheetUrl, sheetName)
        .then(j => {
          const cols = renderPreview(j.rows, 'preview');
          renderColumns(cols, 'columns-list', null);
          fillChartSelects(cols, '', '', j.rows);
          $('#h_name').value       = name;
          $('#h_sheet_url').value  = sheetUrl;
          $('#h_sheet_name').value = sheetName;
          $('#step2').style.display = 'block';
          $('#step2').scrollIntoView({ behavior: 'smooth' });
        })
        .catch(err => alert('Error: ' + err.message))
        .finally(() => {
          btn.disabled = false;
          btn.textContent = 'Fetch columns →';
        });
    });
  }

  // ---------- EDIT page wiring ----------
  if (window.EDIT_MODE) {
    const loadColumns = function () {
      const sheetUrl  = $('#sheet_url').value.trim();
      const sheetName = $('#sheet_name').value.trim() || 'Sheet1';
      fetchSheet(sheetUrl, sheetName).then(j => {
        const cols = renderPreview(j.rows, 'preview');
        renderColumns(cols, 'columns-list', window.SAVED_COLUMNS);
        fillChartSelects(cols, window.SAVED_CHART.label, window.SAVED_CHART.value, j.rows);
      }).catch(err => alert('Error: ' + err.message));
    };

    loadColumns();
    const btn = document.getElementById('refetch-btn');
    if (btn) btn.addEventListener('click', loadColumns);
  }
})();
