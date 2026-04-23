<?php
// ============================================
// Public Dashboard Viewer (SaaS layout)
// ============================================
// Public URL: /public/dashboard.php?id=123   (or ?slug=...)
// No login required. Anyone with the link can view.

require_once __DIR__ . '/../config/database.php';

$id   = (int) ($_GET['id']   ?? 0);
$slug = trim($_GET['slug']  ?? '');

if ($id <= 0 && $slug === '') {
    http_response_code(400);
    echo 'Missing ?id or ?slug parameter.'; exit;
}

$conn = db();
if ($id > 0) {
    $stmt = $conn->prepare('SELECT * FROM dashboards WHERE id = ? LIMIT 1');
    $stmt->bind_param('i', $id);
} else {
    $stmt = $conn->prepare('SELECT * FROM dashboards WHERE slug = ? LIMIT 1');
    $stmt->bind_param('s', $slug);
}
$stmt->execute();
$dash = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$dash) {
    http_response_code(404);
    echo '<h2>Dashboard not found.</h2>'; exit;
}

$columns   = json_decode($dash['columns'] ?? '[]', true) ?: [];
$shareUrl  = BASE_URL . '/public/dashboard.php?id=' . (int)$dash['id'];
?>
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title><?= htmlspecialchars($dash['name']) ?> · Dashboard</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="<?= BASE_URL ?>/assets/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="<?= BASE_URL ?>/assets/css/dashboard.css">
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
</head>
<body>
<div class="saas">
  <!-- Mobile sidebar backdrop -->
  <div class="saas-backdrop" aria-hidden="true"></div>

  <!-- Sidebar -->
  <aside class="saas-sidebar" id="sidebar">
    <div class="saas-brand">
      <div class="saas-logo">SB</div>
      <div>
        <div class="saas-title"><?= htmlspecialchars($dash['name']) ?></div>
        <div class="saas-subtitle">Live Dashboard</div>
      </div>
    </div>

    <nav class="saas-nav">
      <a href="#overview" class="active">
        <span class="nav-ico">▦</span> Overview
      </a>
      <a href="#charts">
        <span class="nav-ico">◐</span> Charts
      </a>
      <a href="#data">
        <span class="nav-ico">☰</span> Data
      </a>
    </nav>

    <div class="saas-sidefoot">
      <div class="side-status">
        <span class="dot" id="status-dot"></span>
        <span id="status-text">connecting…</span>
      </div>
      <a class="saas-back" href="<?= BASE_URL ?>/admin/dashboards.php">← Admin</a>
    </div>
  </aside>

  <!-- Main -->
  <main class="saas-main">
    <header class="saas-header">
      <button class="saas-burger" onclick="document.body.classList.toggle('sb-open')">☰</button>
      <div class="saas-header-title">
        <h1><?= htmlspecialchars($dash['name']) ?></h1>
        <p class="muted" id="last-sync">syncing…</p>
      </div>
      <div class="saas-header-actions">
        <label class="switch">
          <input type="checkbox" id="auto-refresh" checked>
          <span>Auto-refresh</span>
        </label>
        <button id="share-btn" class="btn btn-ghost" data-url="<?= htmlspecialchars($shareUrl) ?>">↗ Share</button>
        <button id="refresh-btn" class="btn btn-ghost">↻ Refresh</button>
        <button id="csv-btn" class="btn btn-primary">⇩ CSV</button>
      </div>
    </header>

    <div class="saas-content">
      <!-- Stats -->
      <section id="overview">
        <div class="section-title">
          <h2>Overview</h2>
          <p class="muted">Auto-generated from your sheet columns</p>
        </div>
        <div class="stats-grid" id="stats-grid"></div>
      </section>

      <!-- Charts -->
      <section id="charts">
        <div class="section-title">
          <h2>Charts</h2>
          <p class="muted">Bar &amp; pie charts for numeric and categorical data</p>
        </div>
        <div class="charts-grid" id="charts-grid"></div>
      </section>

      <!-- Data table -->
      <section id="data">
        <div class="section-title">
          <h2>Data</h2>
          <input type="text" id="search" class="search" placeholder="Search…">
        </div>
        <div class="table-card">
          <div class="table-wrap">
            <table id="data-table">
              <thead><tr id="thead-row"></tr></thead>
              <tbody id="tbody"></tbody>
            </table>
          </div>

          <!-- Pagination -->
          <div class="pagination" id="pagination">
            <div class="pagination-info">
              <span id="showing">–</span>
              <label class="page-size-label">
                Rows per page
                <select id="page-size" class="page-size-select">
                  <option>10</option>
                  <option>25</option>
                  <option>50</option>
                </select>
              </label>
            </div>
            <div class="pagination-controls" id="pagination-controls"></div>
          </div>
        </div>
      </section>
    </div>

    <footer class="saas-foot muted">
      Built with Sheet Dashboard · auto-refresh 10s
    </footer>
  </main>
</div>

<script>
window.DASHBOARD = <?= json_encode([
    'id'            => (int)$dash['id'],
    'name'          => $dash['name'],
    'sheet_id'      => $dash['sheet_id'],
    'sheet_name'    => $dash['sheet_name'],
    'columns'       => $columns,
    'chart_column'  => $dash['chart_column'],
    'chart_value'   => $dash['chart_value'],
    'api_url'       => BASE_URL . '/api/fetch-sheet.php',
    'refresh_ms'    => 10000,
    'share_url'     => $shareUrl,
]) ?>;
</script>
<script src="<?= BASE_URL ?>/assets/js/dashboard.js"></script>
</body>
</html>
