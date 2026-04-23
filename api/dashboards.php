<?php
// ============================================
// API: Dashboard CRUD (session-authenticated)
// ============================================
// GET  ?id=123      → return one dashboard (owned by current user)
// GET  (no id)      → list user dashboards
// DELETE ?id=123    → delete (POST with _method=DELETE also works)

require_once __DIR__ . '/../config/auth.php';

if (!is_logged_in()) {
    json_response(['error' => 'Unauthorized'], 401);
}

$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'POST' && ($_POST['_method'] ?? '') === 'DELETE') {
    $method = 'DELETE';
}

$conn = db();
$uid  = current_user()['id'];
$id   = (int) ($_GET['id'] ?? 0);

if ($method === 'GET' && $id > 0) {
    $stmt = $conn->prepare('SELECT * FROM dashboards WHERE id=? AND user_id=? LIMIT 1');
    $stmt->bind_param('ii', $id, $uid);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if (!$row) json_response(['error' => 'Not found'], 404);
    $row['columns'] = json_decode($row['columns'] ?? '[]', true) ?: [];
    json_response($row);
}

if ($method === 'GET') {
    $stmt = $conn->prepare(
        'SELECT id, name, slug, sheet_id, sheet_name, created_at
         FROM dashboards WHERE user_id=? ORDER BY id DESC'
    );
    $stmt->bind_param('i', $uid);
    $stmt->execute();
    $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    $stmt->close();
    json_response(['rows' => $rows, 'count' => count($rows)]);
}

if ($method === 'DELETE' && $id > 0) {
    $stmt = $conn->prepare('DELETE FROM dashboards WHERE id=? AND user_id=?');
    $stmt->bind_param('ii', $id, $uid);
    $stmt->execute();
    $ok = $stmt->affected_rows > 0;
    $stmt->close();
    json_response(['ok' => $ok]);
}

json_response(['error' => 'Method not allowed'], 405);
