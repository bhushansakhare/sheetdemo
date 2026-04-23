<?php
// ============================================
// Admin: Edit Dashboard
// ============================================
require_once __DIR__ . '/../config/auth.php';
require_login();

$pageTitle = 'Edit Dashboard';
$activeNav = 'dashboards';

$id  = (int) ($_GET['id'] ?? 0);
$uid = current_user()['id'];

$conn = db();
$stmt = $conn->prepare('SELECT * FROM dashboards WHERE id = ? AND user_id = ? LIMIT 1');
$stmt->bind_param('ii', $id, $uid);
$stmt->execute();
$dash = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$dash) {
    header('Location: ' . BASE_URL . '/admin/dashboards.php');
    exit;
}

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $name        = trim($_POST['name'] ?? '');
    $sheetUrl    = trim($_POST['sheet_url'] ?? '');
    $sheetName   = trim($_POST['sheet_name'] ?? 'Sheet1');
    $columns     = $_POST['columns'] ?? [];
    $chartColumn = trim($_POST['chart_column'] ?? '');
    $chartValue  = trim($_POST['chart_value'] ?? '');
    $sheetId     = extract_sheet_id($sheetUrl);

    if ($name === '' || !$sheetId) {
        $error = 'Name and a valid Google Sheet URL are required.';
    } elseif (empty($columns)) {
        $error = 'Select at least one column.';
    } else {
        $cols = json_encode(array_values($columns));
        $stmt = $conn->prepare(
            'UPDATE dashboards
                SET name=?, sheet_url=?, sheet_id=?, sheet_name=?,
                    columns=?, chart_column=?, chart_value=?
              WHERE id=? AND user_id=?'
        );
        $stmt->bind_param('sssssssii',
            $name, $sheetUrl, $sheetId, $sheetName,
            $cols, $chartColumn, $chartValue, $id, $uid);
        $stmt->execute();
        $stmt->close();
        header('Location: ' . BASE_URL . '/admin/dashboards.php?flash=updated');
        exit;
    }
}

$savedColumns = json_decode($dash['columns'] ?? '[]', true) ?: [];
include __DIR__ . '/includes/header.php';
?>

<?php if ($error): ?>
  <div class="alert alert-error"><?= htmlspecialchars($error) ?></div>
<?php endif; ?>

<form method="post" id="edit-form">
  <div class="card">
    <div class="card-body">
      <h3>Sheet details</h3>

      <div class="form-row">
        <label>Dashboard name</label>
        <input type="text" name="name" id="name" required
          value="<?= htmlspecialchars($dash['name']) ?>">
      </div>

      <div class="form-row">
        <label>Google Sheet URL</label>
        <input type="url" name="sheet_url" id="sheet_url" required
          value="<?= htmlspecialchars($dash['sheet_url']) ?>">
      </div>

      <div class="form-row">
        <label>Tab name</label>
        <input type="text" name="sheet_name" id="sheet_name"
          value="<?= htmlspecialchars($dash['sheet_name']) ?>">
      </div>

      <button type="button" id="refetch-btn" class="btn btn-ghost">↻ Re-fetch columns</button>
    </div>
  </div>

  <div class="card" style="margin-top:20px">
    <div class="card-body">
      <h3>Columns &amp; chart</h3>
      <div id="preview" class="preview-table-wrap"></div>

      <div class="form-row">
        <label>Columns to display</label>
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

      <button type="submit" class="btn btn-primary">Save Changes</button>
      <a href="<?= BASE_URL ?>/admin/dashboards.php" class="btn btn-ghost">Cancel</a>
    </div>
  </div>
</form>

<script>
window.BASE_URL      = <?= json_encode(BASE_URL) ?>;
window.EDIT_MODE     = true;
window.SAVED_COLUMNS = <?= json_encode($savedColumns) ?>;
window.SAVED_CHART   = {
  label: <?= json_encode($dash['chart_column']) ?>,
  value: <?= json_encode($dash['chart_value']) ?>
};
</script>
<?php include __DIR__ . '/includes/footer.php'; ?>
