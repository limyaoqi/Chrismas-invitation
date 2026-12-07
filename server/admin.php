<?php
/* 出席统计后台：/admin.php （密码在 config.php 的 admin_password） */
declare(strict_types=1);
require __DIR__ . '/lib/db.php';

$https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
session_set_cookie_params(['httponly' => true, 'samesite' => 'Strict', 'secure' => $https]);
session_name('xmas_admin');
session_start();
header('Cache-Control: no-store');
header('X-Frame-Options: DENY');
header('X-Robots-Tag: noindex');

$cfg = app_config();
if (empty($_SESSION['csrf'])) {
    $_SESSION['csrf'] = bin2hex(random_bytes(16));
}
$csrf = $_SESSION['csrf'];
$error = '';

function csrf_ok(): bool
{
    return hash_equals($_SESSION['csrf'] ?? '', (string)($_POST['csrf'] ?? ''));
}

/* ── 登入 / 登出 ── */
if (($_POST['action'] ?? '') === 'login' && csrf_ok()) {
    $pw = (string)($cfg['admin_password'] ?? '');
    if ($pw === '' || $pw === 'CHANGE_ME') {
        $error = '请先在 config.php 设置 admin_password';
    } elseif (hash_equals($pw, (string)($_POST['password'] ?? ''))) {
        session_regenerate_id(true);
        $_SESSION['admin'] = true;
        header('Location: admin.php');
        exit;
    } else {
        usleep(600000);
        $error = '密码不对';
    }
}
if (($_POST['action'] ?? '') === 'logout' && csrf_ok()) {
    $_SESSION = [];
    session_destroy();
    header('Location: admin.php');
    exit;
}

$authed = !empty($_SESSION['admin']);

if ($authed) {
    $pdo = db();

    /* ── 删除（例如测试数据） ── */
    if (($_POST['action'] ?? '') === 'delete' && csrf_ok()) {
        $pdo->prepare('DELETE FROM rsvps WHERE id = ?')->execute([(int)($_POST['id'] ?? 0)]);
        header('Location: admin.php');
        exit;
    }

    $rows = $pdo->query('SELECT id, name, attending, pax, note, created_at, updated_at FROM rsvps ORDER BY updated_at DESC')->fetchAll();

    /* ── 导出 CSV（Excel 可直接打开） ── */
    if (($_GET['export'] ?? '') === 'csv') {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="christmas-rsvp-' . date('Ymd-His') . '.csv"');
        $out = fopen('php://output', 'w');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, ['名字', '是否出席', '人数', '留言', '首次回复', '最后更新']);
        foreach ($rows as $r) {
            $name = preg_match('/^[=+\-@]/', $r['name']) ? "'" . $r['name'] : $r['name'];
            $note = preg_match('/^[=+\-@]/', $r['note']) ? "'" . $r['note'] : $r['note'];
            fputcsv($out, [$name, $r['attending'] ? '出席' : '缺席', $r['pax'], $note, $r['created_at'], $r['updated_at']]);
        }
        exit;
    }

    $yes = array_values(array_filter($rows, fn($r) => (int)$r['attending'] === 1));
    $no = array_values(array_filter($rows, fn($r) => (int)$r['attending'] === 0));
    $heads = array_sum(array_map(fn($r) => (int)$r['pax'], $yes));
}
?>
<!DOCTYPE html>
<html lang="zh-Hans">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>出席统计 · Christmas</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&family=Noto+Serif+SC:wght@400;600&display=swap">
<style>
  :root { --bg:#08110d; --card:#0e1f18; --line:rgba(216,181,106,.25); --gold:#d8b56a; --hi:#f7e6b4; --ivory:#f3ecdc; --muted:#a9b3a6; --red:#c2334a; }
  * { box-sizing: border-box; margin: 0; }
  body { min-height: 100vh; background: radial-gradient(100% 50% at 50% 0%, #17362a, transparent 60%), var(--bg); color: var(--ivory); font: 15px/1.6 "Noto Serif SC", serif; padding: 28px 16px 60px; }
  .wrap { max-width: 960px; margin: 0 auto; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .eyebrow { font: 500 12px "Cormorant Garamond", serif; letter-spacing: .36em; text-transform: uppercase; color: var(--gold); }
  h1 { font-weight: 400; font-size: 26px; letter-spacing: .1em; margin-top: 4px; }
  .actions { display: flex; gap: 10px; }
  .btn { display: inline-flex; align-items: center; min-height: 40px; padding: 0 16px; border: 1px solid var(--line); background: none; color: var(--hi); font: 14px "Noto Serif SC", serif; letter-spacing: .12em; text-decoration: none; cursor: pointer; border-radius: 2px; }
  .btn:hover { border-color: var(--gold); background: rgba(216,181,106,.08); }
  .btn--gold { background: linear-gradient(100deg,#9a7430,#d8b56a 30%,#f7e6b4 50%,#d8b56a 70%,#9a7430); color: #1b1405; border: 0; font-weight: 600; }
  .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 26px 0; }
  .stat { background: var(--card); border: 1px solid var(--line); padding: 18px 16px; }
  .stat b { display: block; font: 400 44px/1.1 "Cormorant Garamond", serif; color: var(--hi); font-variant-numeric: lining-nums; }
  .stat span { font-size: 12.5px; color: var(--muted); letter-spacing: .14em; }
  .stat--main { border-color: var(--gold); }
  .tabs { display: flex; gap: 8px; margin-bottom: 12px; }
  .tabs button { background: none; border: 1px solid var(--line); color: var(--muted); padding: 6px 14px; font: 13px "Noto Serif SC", serif; letter-spacing: .1em; cursor: pointer; border-radius: 2px; }
  .tabs button.on { color: var(--hi); border-color: var(--gold); background: rgba(216,181,106,.1); }
  .table { background: var(--card); border: 1px solid var(--line); overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; min-width: 560px; }
  th, td { text-align: left; padding: 12px 14px; border-bottom: 1px solid rgba(216,181,106,.12); vertical-align: top; }
  th { font: 500 12px "Cormorant Garamond", "Noto Serif SC", serif; letter-spacing: .2em; text-transform: uppercase; color: var(--gold); }
  tr:last-child td { border-bottom: 0; }
  td.num { font: 20px "Cormorant Garamond", serif; color: var(--hi); font-variant-numeric: lining-nums; }
  td.note { color: var(--muted); max-width: 280px; word-break: break-word; }
  td.time { color: var(--muted); font-size: 12.5px; white-space: nowrap; }
  .tag { display: inline-block; padding: 2px 10px; font-size: 12.5px; border-radius: 20px; letter-spacing: .1em; }
  .tag--yes { background: rgba(216,181,106,.16); color: var(--hi); }
  .tag--no { background: rgba(194,51,74,.16); color: #f0a3af; }
  .del { background: none; border: 0; color: var(--muted); cursor: pointer; font-size: 12.5px; text-decoration: underline; }
  .del:hover { color: #f0a3af; }
  .empty { padding: 40px; text-align: center; color: var(--muted); }
  .login { max-width: 360px; margin: 14vh auto 0; background: var(--card); border: 1px solid var(--line); padding: 36px 28px; text-align: center; }
  .login h1 { margin-bottom: 22px; }
  .login input { width: 100%; min-height: 48px; padding: 0 14px; margin-bottom: 14px; background: rgba(0,0,0,.25); border: 1px solid var(--line); color: var(--ivory); font-size: 16px; border-radius: 2px; }
  .login .btn { width: 100%; justify-content: center; min-height: 48px; }
  .err { color: #f0a3af; font-size: 13.5px; margin-bottom: 12px; }
  @media (max-width: 640px) { .stats { grid-template-columns: 1fr 1fr; } }
</style>
</head>
<body>
<div class="wrap">
<?php if (!$authed): ?>
  <form class="login" method="post">
    <p class="eyebrow">RSVP Dashboard</p>
    <h1>出席统计</h1>
    <?php if ($error): ?><p class="err"><?= h($error) ?></p><?php endif; ?>
    <input type="hidden" name="action" value="login">
    <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
    <input type="password" name="password" placeholder="后台密码" autocomplete="current-password" required autofocus>
    <button class="btn btn--gold" type="submit">登入</button>
  </form>
<?php else: ?>
  <header>
    <div>
      <p class="eyebrow">RSVP Dashboard</p>
      <h1>出席统计</h1>
    </div>
    <div class="actions">
      <a class="btn" href="admin.php">刷新</a>
      <a class="btn btn--gold" href="admin.php?export=csv">导出 Excel</a>
      <form method="post"><input type="hidden" name="action" value="logout"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><button class="btn" type="submit">登出</button></form>
    </div>
  </header>

  <section class="stats">
    <div class="stat stat--main"><b><?= $heads ?></b><span>出席总人数</span></div>
    <div class="stat"><b><?= count($yes) ?></b><span>出席回复</span></div>
    <div class="stat"><b><?= count($no) ?></b><span>缺席回复</span></div>
    <div class="stat"><b><?= count($rows) ?></b><span>全部回复</span></div>
  </section>

  <div class="tabs" role="tablist">
    <button class="on" data-f="all">全部</button>
    <button data-f="1">出席</button>
    <button data-f="0">缺席</button>
  </div>

  <div class="table">
  <?php if (!$rows): ?>
    <p class="empty">还没有人回复</p>
  <?php else: ?>
    <table>
      <thead><tr><th>名字</th><th>状态</th><th>人数</th><th>留言</th><th>更新时间</th><th></th></tr></thead>
      <tbody>
      <?php foreach ($rows as $r): ?>
        <tr data-a="<?= (int)$r['attending'] ?>">
          <td><?= h($r['name']) ?></td>
          <td><span class="tag <?= $r['attending'] ? 'tag--yes' : 'tag--no' ?>"><?= $r['attending'] ? '出席' : '缺席' ?></span></td>
          <td class="num"><?= $r['attending'] ? (int)$r['pax'] : '–' ?></td>
          <td class="note"><?= h($r['note']) ?></td>
          <td class="time"><?= h(substr($r['updated_at'], 5, 11)) ?></td>
          <td>
            <form method="post" onsubmit="return confirm('删除 <?= h(addslashes($r['name'])) ?> 的回复？')">
              <input type="hidden" name="action" value="delete">
              <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
              <input type="hidden" name="id" value="<?= (int)$r['id'] ?>">
              <button class="del" type="submit">删除</button>
            </form>
          </td>
        </tr>
      <?php endforeach; ?>
      </tbody>
    </table>
  <?php endif; ?>
  </div>
  <script>
    document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
      document.querySelectorAll('tbody tr').forEach((tr) => { tr.hidden = b.dataset.f !== 'all' && tr.dataset.a !== b.dataset.f; });
    }));
  </script>
<?php endif; ?>
</div>
</body>
</html>
