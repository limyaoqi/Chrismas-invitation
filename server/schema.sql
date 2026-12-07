-- 参考用：api/rsvp.php 第一次被调用时会自动建立这张表，一般不需要手动导入。
CREATE TABLE IF NOT EXISTS rsvps (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  token CHAR(32) NOT NULL,
  name VARCHAR(80) NOT NULL,
  attending TINYINT(1) NOT NULL,
  pax TINYINT UNSIGNED NOT NULL,
  note VARCHAR(255) NOT NULL DEFAULT '',
  ip VARCHAR(45) NOT NULL DEFAULT '',
  user_agent VARCHAR(255) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uniq_token (token),
  KEY idx_ip_time (ip, updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
