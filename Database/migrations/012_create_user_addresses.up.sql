CREATE TABLE user_addresses (
    address_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    address TEXT NOT NULL,
    is_default TINYINT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    default_user_id INT GENERATED ALWAYS AS (CASE WHEN is_default = 1 THEN user_id ELSE NULL END) PERSISTENT,
    PRIMARY KEY (address_id),
    KEY idx_user_addresses_owner (user_id, address_id),
    UNIQUE KEY uq_user_addresses_default (default_user_id),
    CONSTRAINT chk_user_addresses_default CHECK (is_default IN (0, 1)),
    CONSTRAINT fk_user_addresses_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;
