<?php
// ============================================
// Auth helpers (session-based)
// ============================================
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

require_once __DIR__ . '/database.php';

function current_user() {
    return $_SESSION['user'] ?? null;
}

function is_logged_in() {
    return !empty($_SESSION['user']);
}

function require_login() {
    if (!is_logged_in()) {
        header('Location: ' . BASE_URL . '/admin/index.php');
        exit;
    }
}

function login_user($email, $password) {
    $conn = db();
    $stmt = $conn->prepare('SELECT id, email, password, role FROM users WHERE email = ? LIMIT 1');
    $stmt->bind_param('s', $email);
    $stmt->execute();
    $res = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$res) return false;
    if (!password_verify($password, $res['password'])) return false;

    $_SESSION['user'] = [
        'id'    => (int) $res['id'],
        'email' => $res['email'],
        'role'  => $res['role'],
    ];
    return true;
}

function logout_user() {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000,
            $p['path'], $p['domain'], $p['secure'], $p['httponly']);
    }
    session_destroy();
}

/**
 * Extract the sheet ID from any Google Sheets URL.
 * Accepts full URLs or a raw ID.
 */
function extract_sheet_id($url) {
    if (preg_match('#/spreadsheets/d/([a-zA-Z0-9-_]+)#', $url, $m)) {
        return $m[1];
    }
    // If the user pasted just the ID
    if (preg_match('/^[a-zA-Z0-9-_]{20,}$/', trim($url))) {
        return trim($url);
    }
    return null;
}

/** Simple slug generator for dashboard URLs */
function slugify($text) {
    $text = strtolower(trim($text));
    $text = preg_replace('/[^a-z0-9]+/', '-', $text);
    $text = trim($text, '-');
    return $text ?: 'dashboard-' . time();
}

/** Small helper to send JSON responses from API endpoints */
function json_response($data, $status = 200) {
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}
