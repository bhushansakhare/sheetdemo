<?php
require_once __DIR__ . '/../../config/auth.php';
require_login();
$pageTitle = $pageTitle ?? 'Dashboard';
$activeNav = $activeNav ?? 'dashboards';
?>
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title><?= htmlspecialchars($pageTitle) ?> - Sheet Dashboard</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="<?= BASE_URL ?>/assets/favicon.png">
<link rel="stylesheet" href="<?= BASE_URL ?>/assets/css/admin.css">
</head>
<body>
<div class="app">
  <aside class="sidebar">
    <div class="sidebar-brand">
      <div class="brand-logo">SB</div>
      <span>Sheet Dashboard</span>
    </div>
    <nav class="sidebar-nav">
      <a href="<?= BASE_URL ?>/admin/dashboards.php"
         class="<?= $activeNav === 'dashboards' ? 'active' : '' ?>">
         <span class="nav-ico">▦</span> Dashboards
      </a>
      <a href="<?= BASE_URL ?>/admin/add.php"
         class="<?= $activeNav === 'add' ? 'active' : '' ?>">
         <span class="nav-ico">＋</span> New Dashboard
      </a>
    </nav>
    <div class="sidebar-foot">
      <div class="user-chip">
        <div class="user-avatar"><?= strtoupper(substr(current_user()['email'], 0, 1)) ?></div>
        <div class="user-meta">
          <div class="user-email"><?= htmlspecialchars(current_user()['email']) ?></div>
          <div class="user-role"><?= htmlspecialchars(current_user()['role']) ?></div>
        </div>
      </div>
      <a class="btn btn-ghost btn-block" href="<?= BASE_URL ?>/admin/logout.php">Log out</a>
    </div>
  </aside>

  <main class="main">
    <header class="topbar">
      <button class="menu-toggle" onclick="document.body.classList.toggle('sidebar-open')">☰</button>
      <h1><?= htmlspecialchars($pageTitle) ?></h1>
    </header>

    <div class="content">
