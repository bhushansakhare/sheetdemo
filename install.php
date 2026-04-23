<?php
// ============================================
// Web Installer
// ============================================
// Open once: http://localhost/sheetdemo/install.php
// Creates the database, tables, and the default admin user.
// Delete (or rename) this file after installing.

require_once __DIR__ . '/config/database.php';

$messages = [];
$error = null;

try {
    // 1) Connect to MySQL server (without DB selected)
    $root = @new mysqli(DB_HOST, DB_USER, DB_PASS);
    if ($root->connect_error) {
        throw new Exception('MySQL connection failed: ' . $root->connect_error);
    }

    // 2) Create database
    $root->query("CREATE DATABASE IF NOT EXISTS `" . DB_NAME . "`
        DEFAULT CHARACTER SET utf8mb4 DEFAULT COLLATE utf8mb4_unicode_ci");
    $messages[] = 'Database created or already exists: ' . DB_NAME;

    $root->select_db(DB_NAME);

    // 3) Create tables
    $root->query("
        CREATE TABLE IF NOT EXISTS `users` (
          `id` INT AUTO_INCREMENT PRIMARY KEY,
          `email` VARCHAR(191) NOT NULL UNIQUE,
          `password` VARCHAR(255) NOT NULL,
          `role` ENUM('super_admin','admin') NOT NULL DEFAULT 'super_admin',
          `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB
    ");
    $messages[] = 'Table ready: users';

    $root->query("
        CREATE TABLE IF NOT EXISTS `dashboards` (
          `id` INT AUTO_INCREMENT PRIMARY KEY,
          `user_id` INT NOT NULL,
          `slug` VARCHAR(100) NOT NULL UNIQUE,
          `name` VARCHAR(150) NOT NULL,
          `sheet_url` TEXT NOT NULL,
          `sheet_id` VARCHAR(100) NOT NULL,
          `sheet_name` VARCHAR(100) NOT NULL DEFAULT 'Sheet1',
          `columns` TEXT NULL,
          `chart_column` VARCHAR(150) NULL,
          `chart_value` VARCHAR(150) NULL,
          `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT `fk_dashboards_user` FOREIGN KEY (`user_id`)
            REFERENCES `users`(`id`) ON DELETE CASCADE
        ) ENGINE=InnoDB
    ");
    $messages[] = 'Table ready: dashboards';

    // 4) Seed default admin (admin@demo.com / admin123)
    $email = 'admin@demo.com';
    $hash  = password_hash('admin123', PASSWORD_BCRYPT);

    $stmt = $root->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
    $stmt->bind_param('s', $email);
    $stmt->execute();
    $exists = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$exists) {
        $stmt = $root->prepare("INSERT INTO users (email, password, role) VALUES (?, ?, 'super_admin')");
        $stmt->bind_param('ss', $email, $hash);
        $stmt->execute();
        $stmt->close();
        $messages[] = 'Default admin created.';
    } else {
        $messages[] = 'Default admin already exists (skipped).';
    }

} catch (Exception $e) {
    $error = $e->getMessage();
}
?>
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Install - Sheet Dashboard Builder</title>
<link rel="icon" href="assets/favicon.png">
<link rel="stylesheet" href="assets/css/admin.css">
</head>
<body class="auth-body">
  <div class="auth-card" style="max-width:520px">
    <h1>Installer</h1>
    <?php if ($error): ?>
      <div class="alert alert-error"><?= htmlspecialchars($error) ?></div>
    <?php else: ?>
      <div class="alert alert-success">Install complete.</div>
      <ul class="install-steps">
        <?php foreach ($messages as $m): ?>
          <li><?= htmlspecialchars($m) ?></li>
        <?php endforeach; ?>
      </ul>
      <div class="alert alert-info">
        <b>Default login</b><br>
        Email: <code>admin@demo.com</code><br>
        Password: <code>admin123</code>
      </div>
      <a href="admin/index.php" class="btn btn-primary btn-block">Go to Login</a>
      <p class="muted" style="margin-top:16px;font-size:13px">
        For security, delete <code>install.php</code> after setup.
      </p>
    <?php endif; ?>
  </div>
</body>
</html>
