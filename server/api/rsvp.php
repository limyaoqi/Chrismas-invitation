<?php
/*
 * 出席确认接口：POST JSON → 写入 MySQL
 * { token, name, attending: true|false, pax: 1-10, note, website(蜜罐，必须为空) }
 * 同一部手机（同一个 token）再提交会覆盖之前的回复，方便宾客改主意。
 */
declare(strict_types=1);
require dirname(__DIR__) . '/lib/db.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

/* ── CORS：前端在 Vercel、后端在 cPanel，只允许 config.php 里列出的网址来提交 ── */
$origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
$allowed = false;
foreach ((array)(app_config()['allowed_origins'] ?? []) as $pattern) {
    // 支持 https://*.vercel.app 这种写法（* 只匹配一段子域名）
    $re = '#^' . str_replace('\*', '[a-z0-9-]+', preg_quote(rtrim((string)$pattern, '/'), '#')) . '$#i';
    if ($origin !== '' && preg_match($re, $origin)) {
        $allowed = true;
        break;
    }
}
header('Vary: Origin');
if ($allowed) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Max-Age: 86400');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {   // 浏览器的预检请求
    http_response_code($allowed ? 204 : 403);
    exit;
}
if ($origin !== '' && !$allowed) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'error' => 'origin_not_allowed']);
    exit;
}

function reply(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    reply(405, ['ok' => false, 'error' => 'method_not_allowed']);
}

$raw = file_get_contents('php://input', false, null, 0, 8192);
$in = json_decode((string)$raw, true);
if (!is_array($in)) {
    reply(400, ['ok' => false, 'error' => 'bad_json']);
}

// 蜜罐：真人看不到这个栏位，机器人才会填
if (!empty($in['website'])) {
    reply(200, ['ok' => true]);
}

$clean = static function ($v, int $max): string {
    $v = trim(preg_replace('/\s+/u', ' ', (string)$v) ?? '');
    return mb_substr($v, 0, $max, 'UTF-8');
};

$token = (string)($in['token'] ?? '');
$name = $clean($in['name'] ?? '', 80);
$attending = !empty($in['attending']) ? 1 : 0;
$pax = $attending ? max(1, min(10, (int)($in['pax'] ?? 1))) : 0;
$note = $clean($in['note'] ?? '', 255);

if (!preg_match('/^[a-f0-9]{32}$/', $token)) {
    reply(400, ['ok' => false, 'error' => 'bad_token']);
}
if ($name === '') {
    reply(422, ['ok' => false, 'error' => 'name_required']);
}

try {
    $pdo = db();
    $ip = client_ip();

    $limit = (int)(app_config()['rate_limit_per_hour'] ?? 20);
    $q = $pdo->prepare('SELECT COUNT(*) FROM rsvps WHERE ip = ? AND updated_at > ?');
    $q->execute([$ip, date('Y-m-d H:i:s', time() - 3600)]);
    if ((int)$q->fetchColumn() >= $limit) {
        reply(429, ['ok' => false, 'error' => 'too_many']);
    }

    $ua = mb_substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255, 'UTF-8');
    $t = now();

    $find = $pdo->prepare('SELECT id FROM rsvps WHERE token = ?');
    $find->execute([$token]);
    $id = $find->fetchColumn();

    if ($id) {
        $pdo->prepare('UPDATE rsvps SET name=?, attending=?, pax=?, note=?, ip=?, user_agent=?, updated_at=? WHERE id=?')
            ->execute([$name, $attending, $pax, $note, $ip, $ua, $t, $id]);
        $updated = true;
    } else {
        $pdo->prepare('INSERT INTO rsvps (token, name, attending, pax, note, ip, user_agent, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
            ->execute([$token, $name, $attending, $pax, $note, $ip, $ua, $t, $t]);
        $updated = false;
    }

    reply(200, ['ok' => true, 'updated' => $updated]);
} catch (Throwable $e) {
    error_log('[rsvp] ' . $e->getMessage());
    reply(500, ['ok' => false, 'error' => 'server_error']);
}
