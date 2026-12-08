<?php
declare(strict_types=1);

function app_config(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $file = dirname(__DIR__) . '/config.php';
        if (!is_file($file)) {
            http_response_code(500);
            exit('Missing config.php — copy config.sample.php to config.php and fill in the database details.');
        }
        $cfg = require $file;
        date_default_timezone_set($cfg['timezone'] ?? 'Asia/Kuala_Lumpur');
    }
    return $cfg;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }
    $c = app_config()['db'];
    if (str_starts_with($c['dsn'], 'sqlite:')) {
        $dir = dirname(substr($c['dsn'], 7));
        if (!is_dir($dir)) {
            mkdir($dir, 0750, true);
        }
        if (!is_file($dir . '/.htaccess')) {
            file_put_contents($dir . '/.htaccess', "Require all denied\n");
        }
    }
    $pdo = new PDO($c['dsn'], $c['user'] ?? null, $c['pass'] ?? null, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
    ensure_schema($pdo);
    return $pdo;
}

/** 第一次使用时自动建表（MySQL；本地测试时也支持 SQLite） */
function ensure_schema(PDO $pdo): void
{
    if ($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite') {
        $pdo->exec('CREATE TABLE IF NOT EXISTS rsvps (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            token TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            attending INTEGER NOT NULL,
            pax INTEGER NOT NULL,
            note TEXT NOT NULL DEFAULT "",
            ip TEXT NOT NULL DEFAULT "",
            user_agent TEXT NOT NULL DEFAULT "",
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )');
        return;
    }
    $pdo->exec('CREATE TABLE IF NOT EXISTS rsvps (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        token CHAR(32) NOT NULL,
        name VARCHAR(80) NOT NULL,
        attending TINYINT(1) NOT NULL,
        pax TINYINT UNSIGNED NOT NULL,
        note VARCHAR(255) NOT NULL DEFAULT "",
        ip VARCHAR(45) NOT NULL DEFAULT "",
        user_agent VARCHAR(255) NOT NULL DEFAULT "",
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL,
        UNIQUE KEY uniq_token (token),
        KEY idx_ip_time (ip, updated_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
}

function now(): string
{
    return date('Y-m-d H:i:s');
}

/**
 * 宾客的真实 IP。经过 Cloudflare 代理时 REMOTE_ADDR 是 Cloudflare 的 IP，
 * 所有人会被当成同一个人而被频率限制挡住，所以优先读 Cloudflare 传来的 CF-Connecting-IP。
 */
function client_ip(): string
{
    $ip = (string)($_SERVER['HTTP_CF_CONNECTING_IP'] ?? '');
    if (filter_var($ip, FILTER_VALIDATE_IP) === false) {
        $ip = (string)($_SERVER['REMOTE_ADDR'] ?? '');
    }
    return substr($ip, 0, 45);
}

function h(?string $s): string
{
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}
