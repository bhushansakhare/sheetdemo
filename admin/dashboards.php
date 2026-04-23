<?php
// ============================================
// Admin: List all dashboards
// ============================================
require_once __DIR__ . '/../config/auth.php';
require_login();

$pageTitle = 'My Dashboards';
$activeNav = 'dashboards';

$conn = db();
$uid  = current_user()['id'];

$stmt = $conn->prepare(
    'SELECT id, name, slug, sheet_id, sheet_name, created_at
     FROM dashboards WHERE user_id = ? ORDER BY id DESC'
);
$stmt->bind_param('i', $uid);
$stmt->execute();
$rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

// Handle delete flash
$flash = $_GET['flash'] ?? '';

include __DIR__ . '/includes/header.php';
?>

<?php if ($flash === 'created'): ?>
  <div class="alert alert-success">Dashboard created successfully.</div>
<?php elseif ($flash === 'updated'): ?>
  <div class="alert alert-success">Dashboard updated.</div>
<?php elseif ($flash === 'deleted'): ?>
  <div class="alert alert-success">Dashboard deleted.</div>
<?php endif; ?>

<div class="page-head">
  <div>
    <h2 class="page-subtitle">All dashboards you have built from Google Sheets.</h2>
  </div>
  <a href="<?= BASE_URL ?>/admin/add.php" class="btn btn-primary">+ New Dashboard</a>
</div>

<?php if (empty($rows)): ?>
  <div class="empty-state">
    <h3>No dashboards yet</h3>
    <p>Create your first dashboard from a Google Sheet.</p>
    <a href="<?= BASE_URL ?>/admin/add.php" class="btn btn-primary">Create dashboard</a>
  </div>
<?php else: ?>
  <div class="grid-cards">
    <?php foreach ($rows as $r):
      $publicUrl = BASE_URL . '/public/dashboard.php?slug=' . urlencode($r['slug']);
    ?>
      <div class="card dashboard-card">
        <div class="card-body">
          <div class="card-title"><?= htmlspecialchars($r['name']) ?></div>
          <div class="card-sub">
            <span class="tag"><?= htmlspecialchars($r['sheet_name']) ?></span>
            <span class="muted">· <?= date('M j, Y', strtotime($r['created_at'])) ?></span>
          </div>
          <div class="card-url">
            <input type="text" readonly value="<?= htmlspecialchars($publicUrl) ?>" onclick="this.select()">
          </div>
        </div>
        <div class="card-actions">
          <a class="btn btn-sm btn-primary" target="_blank" href="<?= htmlspecialchars($publicUrl) ?>">Open</a>
          <a class="btn btn-sm btn-ghost" href="<?= BASE_URL ?>/admin/edit.php?id=<?= (int)$r['id'] ?>">Edit</a>
          <a class="btn btn-sm btn-danger"
             href="<?= BASE_URL ?>/admin/delete.php?id=<?= (int)$r['id'] ?>"
             onclick="return confirm('Delete this dashboard?');">Delete</a>
        </div>
      </div>
    <?php endforeach; ?>
  </div>
<?php endif; ?>

<?php include __DIR__ . '/includes/footer.php'; ?>
