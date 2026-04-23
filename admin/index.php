<?php
// ============================================
// Admin Login Page
// ============================================
require_once __DIR__ . '/../config/auth.php';

if (is_logged_in()) {
    header('Location: dashboards.php');
    exit;
}

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = trim($_POST['email'] ?? '');
    $pass  = $_POST['password'] ?? '';

    if ($email === '' || $pass === '') {
        $error = 'Please fill in both fields.';
    } elseif (login_user($email, $pass)) {
        header('Location: dashboards.php');
        exit;
    } else {
        $error = 'Invalid email or password.';
    }
}
?>
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Login - Dashboard Builder</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="../assets/favicon.png">
<link rel="stylesheet" href="../assets/css/admin.css">
</head>
<body class="auth-body">
  <div class="auth-card">
    <div class="brand">
      <div class="brand-logo">SB</div>
      <h1>Sheet Dashboard</h1>
      <p class="muted">Sign in to your admin panel</p>
    </div>

    <?php if ($error): ?>
      <div class="alert alert-error"><?= htmlspecialchars($error) ?></div>
    <?php endif; ?>

    <form method="post" autocomplete="on">
      <label>Email</label>
      <input type="email" name="email" value="admin@demo.com" required>

      <label>Password</label>
      <input type="password" name="password" value="admin123" required>

      <button type="submit" class="btn btn-primary btn-block">Sign In</button>
    </form>

    <p class="muted center small">
      Default: admin@demo.com / admin123
    </p>
  </div>
</body>
</html>
