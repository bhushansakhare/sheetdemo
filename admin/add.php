<?php
// ============================================
// Admin: Create Dashboard (2-step form)
//  Step 1: name + sheet URL + sheet name  → fetch columns
//  Step 2: pick columns + chart fields    → save
// ============================================
require_once __DIR__ . '/../config/auth.php';
require_login();

$pageTitle = 'New Dashboard';
$activeNav = 'add';

$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'create') {
    $name         = trim($_POST['name'] ?? '');
    $sheetUrl     = trim($_POST['sheet_url'] ?? '');
    $sheetName    = trim($_POST['sheet_name'] ?? 'Sheet1');
    $columns      = $_POST['columns'] ?? [];
    $chartColumn  = trim($_POST['chart_column'] ?? '');
    $chartValue   = trim($_POST['chart_value'] ?? '');

    $sheetId = extract_sheet_id($sheetUrl);

    if ($name === '' || !$sheetId) {
        $error = 'Name and a valid Google Sheet URL are required.';
    } elseif (empty($columns)) {
        $error = 'Select at least one column to display.';
    } else {
        $conn = db();
        $uid  = current_user()['id'];

        // Ensure unique slug
        $base = slugify($name);
        $slug = $base;
        $i    = 2;
        $chk  = $conn->prepare('SELECT id FROM dashboards WHERE slug = ? LIMIT 1');
        while (true) {
            $chk->bind_param('s', $slug);
            $chk->execute();
            if (!$chk->get_result()->fetch_assoc()) break;
            $slug = $base . '-' . $i++;
        }
        $chk->close();

        $cols = json_encode(array_values($columns));
        $stmt = $conn->prepare(
            'INSERT INTO dashboards
                (user_id, slug, name, sheet_url, sheet_id, sheet_name, columns, chart_column, chart_value)
             VALUES (?,?,?,?,?,?,?,?,?)'
        );
        $stmt->bind_param('issssssss',
            $uid, $slug, $name, $sheetUrl, $sheetId, $sheetName, $cols, $chartColumn, $chartValue);
        $stmt->execute();
        $stmt->close();

        header('Location: ' . BASE_URL . '/admin/dashboards.php?flash=created');
        exit;
    }
}

include __DIR__ . '/includes/header.php';
?>

<?php if ($error): ?>
  <div class="alert alert-error"><?= htmlspecialchars($error) ?></div>
<?php endif; ?>

<div class="card">
  <div class="card-body">
    <h3>Step 1 — Sheet details</h3>
    <p class="muted">Paste a public Google Sheet link. Make sure the sheet is
      shared as <b>Anyone with the link can view</b>.</p>

    <form id="fetch-form" class="form-grid">
      <div class="form-row">
        <label>Dashboard name *</label>
        <input type="text" id="name" required placeholder="e.g. Sales Report">
      </div>

      <div class="form-row">
        <label>Google Sheet URL *</label>
        <input type="url" id="sheet_url" required
          placeholder="https://docs.google.com/spreadsheets/d/..../edit">
      </div>

      <div class="form-row">
        <label>Tab name</label>
        <input type="text" id="sheet_name" value="Sheet1" placeholder="Sheet1">
        <small class="muted">The name of the tab at the bottom of your sheet (default: Sheet1).</small>
      </div>

      <button type="submit" class="btn btn-primary">Fetch columns →</button>
    </form>
  </div>
</div>

<div id="step2" class="card" style="display:none;margin-top:20px">
  <div class="card-body">
    <h3>Step 2 — Select columns &amp; chart</h3>
    <p class="muted">Preview of the first rows fetched from your sheet:</p>

    <div id="preview" class="preview-table-wrap"></div>

    <form method="post" action="" id="save-form">
      <input type="hidden" name="action" value="create">
      <input type="hidden" name="name" id="h_name">
      <input type="hidden" name="sheet_url" id="h_sheet_url">
      <input type="hidden" name="sheet_name" id="h_sheet_name">

      <div class="form-row">
        <label>Columns to display *</label>
        <div id="columns-list" class="checkbox-grid"></div>
      </div>

      <div class="chart-picker">
        <div class="chart-picker-head">
          <h4>Chart configuration</h4>
          <p class="muted">Pick one text column for grouping and one numeric column to measure.</p>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="chart_column">Select Category <span class="axis-tag">X-axis</span></label>
            <select name="chart_column" id="chart_column">
              <option value="">— None —</option>
            </select>
            <small class="field-hint">Category = text column (e.g. Name)</small>
          </div>
          <div class="field">
            <label for="chart_value">Select Numeric Value <span class="axis-tag">Y-axis</span></label>
            <select name="chart_value" id="chart_value">
              <option value="">— None —</option>
            </select>
            <small class="field-hint">Value = numeric column (e.g. Sales)</small>
          </div>
        </div>
      </div>

      <button type="submit" class="btn btn-primary">Save Dashboard</button>
      <a href="<?= BASE_URL ?>/admin/dashboards.php" class="btn btn-ghost">Cancel</a>
    </form>
  </div>
</div>

<script>window.BASE_URL = <?= json_encode(BASE_URL) ?>;</script>
<?php include __DIR__ . '/includes/footer.php'; ?>
