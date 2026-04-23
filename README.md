# SaaS Dashboard Builder (Google Sheets → Dashboard)

A lightweight MVP built with **Core PHP + MySQL + vanilla HTML/CSS/JS**. A
super-admin can paste a Google Sheet link, pick which columns to display,
and publish a live, auto-refreshing dashboard with tables and Chart.js charts.

---

## 1. File Structure

```
sheetdemo/
├── admin/                    # Admin panel (session auth)
│   ├── includes/
│   │   ├── header.php        # Sidebar + topbar partial
│   │   └── footer.php
│   ├── index.php             # Login
│   ├── dashboards.php        # List of dashboards
│   ├── add.php               # Create (2-step: fetch columns → save)
│   ├── edit.php              # Edit
│   ├── delete.php            # Delete handler
│   └── logout.php
│
├── api/                      # JSON endpoints
│   ├── fetch-sheet.php       # Proxies opensheet.elk.sh (returns rows)
│   └── dashboards.php        # CRUD for dashboards (session-auth)
│
├── public/                   # Public-facing pages
│   └── dashboard.php         # The rendered dashboard (?slug=...)
│
├── assets/
│   ├── css/
│   │   ├── admin.css
│   │   └── dashboard.css
│   └── js/
│       ├── admin.js          # Add/Edit form logic
│       └── dashboard.js      # Chart, table, auto-refresh, CSV
│
├── config/
│   ├── database.php          # DB credentials + db() helper
│   └── auth.php              # Session + helpers (login, logout, etc.)
│
├── database/
│   └── schema.sql            # Tables only (install.php seeds the admin)
│
├── install.php               # Web installer — run once
├── index.php                 # Redirects "/" to the admin login
└── README.md
```

---

## 2. Setup (XAMPP)

1. **Install XAMPP** (if you haven't already).
2. Copy this folder into `C:\xampp\htdocs\sheetdemo`.
3. Start **Apache** and **MySQL** from the XAMPP control panel.
4. In a browser, open:

   ```
   http://localhost/sheetdemo/install.php
   ```

   This will:
   - Create the database `sheetdemo`
   - Create the `users` and `dashboards` tables
   - Insert the default super admin

5. Go to the login page:

   ```
   http://localhost/sheetdemo/admin/index.php
   ```

   **Default credentials:**
   - Email: `admin@demo.com`
   - Password: `admin123`

6. For security, delete `install.php` once it has run successfully.

> If MySQL is not on default settings, edit `config/database.php` and update
> `DB_HOST`, `DB_USER`, `DB_PASS`, `DB_NAME`.
> If your app is not served from `http://localhost/sheetdemo`, update
> `BASE_URL` in the same file.

---

## 3. Creating Your First Dashboard

1. Log in, then click **+ New Dashboard**.
2. **Step 1** — Enter a dashboard name, paste the Google Sheet URL, and
   (optionally) the tab name. Example:

   ```
   https://docs.google.com/spreadsheets/d/1jOwHvm3DFfcx5WWjvbV2mTvWds2YFj0prpfgvvU77aQ/edit
   ```

   > The sheet must be **public** ("Anyone with the link can view") because
   > it's fetched via [opensheet.elk.sh](https://opensheet.elk.sh).

3. Click **Fetch columns →**. You'll see a preview of the first rows.
4. **Step 2** — Tick the columns you want to display. Optionally pick a
   **chart label column** and **chart value column** (numeric) to render a
   chart on the dashboard.
5. Click **Save Dashboard**.

Each dashboard gets a unique public URL. Both `?id=` and `?slug=` work:

```
http://localhost/sheetdemo/public/dashboard.php?id=1
http://localhost/sheetdemo/public/dashboard.php?slug=your-dashboard-name
```

Click the **↗ Share** button in the dashboard header to copy the link.

---

## 4. How Live Sync Works

- The public dashboard calls `api/fetch-sheet.php` which proxies
  `https://opensheet.elk.sh/{sheetId}/{sheetName}` and returns JSON.
- The JS (`assets/js/dashboard.js`) re-fetches every **10 seconds** while
  the **Auto-refresh** toggle is on.
- Each refresh updates the stat cards, table, and chart with no page reload.

---

## 5. Features

- Secure login (session + `password_hash`/`password_verify`).
- Multiple dashboards per user — each with its own public URL.
- Column selection stored as JSON in MySQL.
- Responsive SaaS layout (fixed sidebar + sticky topbar, mobile menu).
- Inter font, hover effects, elevated cards.
- Chart.js auto-generated bar + pie charts (numeric × categorical).
- **Auto-formatting** in table and stat cards:
  - Numbers → `1,000 → 1K`, `1,000,000 → 1M`, `1,000,000,000 → 1B`
  - Bytes (`11024.9M`, `10 GB`, `1024 KB`) → normalised to best unit (`10.77 GB`)
  - Dates (`2024-01-10`) → `10 Jan 2024`; with time → `10 Jan 2024 · 14:32:45`
- **Paginated table** — 10 / 25 / 50 rows per page, Prev/Next + page numbers.
  Only the current page is rendered to the DOM — stays smooth on large sheets.
- Client-side search with debounce.
- Export visible data as **CSV**.
- 10-second auto-refresh (toggleable).
- Shareable URL via `?id=` or `?slug=` (no login required for viewer).

### Reusable JS utilities

Exposed on `window.DU` so you can reuse them from any script:

```js
DU.formatNumber(1500000);     // "1.5M"
DU.formatBytesToGB('11024.9M'); // "10.77 GB"
DU.formatDateTime('2024-01-10 14:32:45'); // "10 Jan 2024 · 14:32:45"
```

---

## 6. Database Schema

```sql
users
  id, email, password (bcrypt), role, created_at

dashboards
  id, user_id, slug (unique), name,
  sheet_url, sheet_id, sheet_name,
  columns         -- JSON array of column names
  chart_column    -- label column for chart
  chart_value     -- value column for chart
  created_at
```

See `database/schema.sql` for the full definition.

---

## 7. Notes / Limitations

- Sheets must be publicly shared (opensheet cannot read private sheets).
- opensheet caches for a few seconds — "live" is near-real-time, not instant.
- This is an **MVP**. For production, add: CSRF tokens, rate limiting,
  HTTPS, a proper multi-tenant user management UI, and a scheduler for
  server-side caching.
