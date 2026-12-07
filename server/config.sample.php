<?php
/*
 * 把 server/ 里的文件上传到 cPanel 子域名的文件夹（例如 public_html/xmas-api）。
 * 复制这个文件为 config.php，填上 cPanel 的 MySQL 资料。
 * config.php 不会进 git（已在 .gitignore），也被 .htaccess 挡住不能从网址打开。
 *
 * cPanel 设置：
 *   1. MySQL® Databases → 建一个数据库，例如 democom_xmas
 *   2. 同一页建一个用户，设密码
 *   3. 把用户加进数据库，权限勾 ALL PRIVILEGES
 *   表格会在第一次有人提交时自动建立，不需要手动导入。
 */
return [
    'db' => [
        'dsn'  => 'mysql:host=localhost;dbname=democom_xmas;charset=utf8mb4',
        'user' => 'democom_xmas',
        'pass' => 'CHANGE_ME',
    ],

    // 允许哪些前端网址提交出席回复（前端在 Vercel）
    // 有了正式域名后加进来；不要在结尾加 /
    'allowed_origins' => [
        'https://christmas-invitation.vercel.app',   // ← 换成你 Vercel 给的网址
        // 'https://christmas.demo.com.my',          // ← 之后绑定正式域名再打开
    ],

    // 后台 admin.php 的登入密码（请改成你自己的）
    'admin_password' => 'CHANGE_ME',

    // 同一个 IP 每小时最多提交几次（防止乱刷）
    'rate_limit_per_hour' => 20,

    // 后台显示的时间用哪个时区
    'timezone' => 'Asia/Kuala_Lumpur',
];
