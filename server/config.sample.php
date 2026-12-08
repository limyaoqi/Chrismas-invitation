<?php
/*
 * 把 server/ 里的文件上传到 cPanel 子域名的文件夹（public_html/chrismas）。
 * 复制这个文件为 config.php，改 allowed_origins 和 admin_password 就能用。
 * config.php 不会进 git（已在 .gitignore），也被 .htaccess 挡住不能从网址打开。
 *
 * 默认用 SQLite：回复存进一个文件，不需要在 cPanel 开数据库。
 * 文件放在 public_html 外面（/home/你的用户名/xmas-data/rsvp.sqlite），网址打不开，第一次提交时自动建立。
 *
 * 想改用 MySQL：把下面 SQLite 那行注释掉，打开 MySQL 那三行，
 * 然后在 cPanel → MySQL® Databases 建数据库和用户（权限 ALL PRIVILEGES）。
 */
return [
    'db' => [
        'dsn'  => 'sqlite:' . dirname(__DIR__, 2) . '/xmas-data/rsvp.sqlite',

        // 'dsn'  => 'mysql:host=localhost;dbname=cpuser_xmas;charset=utf8mb4',
        // 'user' => 'cpuser_xmas',
        // 'pass' => 'CHANGE_ME',
    ],

    // 允许哪些前端网址提交出席回复（前端在 Vercel）
    // 有了正式域名后加进来；不要在结尾加 /
    'allowed_origins' => [
        'https://christmas-invitation.vercel.app',   // ← 换成你 Vercel 给的网址
        // 'https://christmas.ipssoftware.my',          // ← 之后绑定正式域名再打开
    ],

    // 后台 admin.php 的登入密码（请改成你自己的）
    'admin_password' => 'CHANGE_ME',

    // 同一个 IP 每小时最多提交几次（防止乱刷）
    'rate_limit_per_hour' => 20,

    // 后台显示的时间用哪个时区
    'timezone' => 'Asia/Kuala_Lumpur',
];
