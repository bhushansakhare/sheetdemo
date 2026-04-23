<?php
// ============================================
// Database Configuration
// ============================================
// Edit these values to match your MySQL setup.
// XAMPP defaults: host=localhost, user=root, password=""

define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'sheetdemo');

// Base URL of the app (used for redirects and public dashboard links)
define('BASE_URL', 'http://localhost/sheetdemo');

/**
 * Return a shared mysqli connection.
 * Throws a readable error if the DB is missing so users know to run install.php.
 */
function db() {
    static $conn = null;
    if ($conn === null) {
        $conn = @new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
        if ($conn->connect_error) {
            die(
                "<div style='font-family:sans-serif;padding:40px;max-width:600px;margin:auto'>
                    <h2>Database connection failed</h2>
                    <p><b>Error:</b> " . htmlspecialchars($conn->connect_error) . "</p>
                    <p>If this is a fresh setup, open
                       <a href='" . BASE_URL . "/install.php'>install.php</a>
                       to create the database.</p>
                </div>"
            );
        }
        $conn->set_charset('utf8mb4');
    }
    return $conn;
}
