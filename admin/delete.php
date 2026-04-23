<?php
// ============================================
// Admin: Delete Dashboard
// ============================================
require_once __DIR__ . '/../config/auth.php';
require_login();

$id  = (int) ($_GET['id'] ?? 0);
$uid = current_user()['id'];

if ($id > 0) {
    $conn = db();
    $stmt = $conn->prepare('DELETE FROM dashboards WHERE id = ? AND user_id = ?');
    $stmt->bind_param('ii', $id, $uid);
    $stmt->execute();
    $stmt->close();
}

header('Location: ' . BASE_URL . '/admin/dashboards.php?flash=deleted');
exit;
