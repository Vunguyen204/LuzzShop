CREATE TABLE order_status_history (
    history_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    from_status ENUM('Pending','Confirmed','Shipping','Completed','Cancelled') NULL,
    to_status ENUM('Pending','Confirmed','Shipping','Completed','Cancelled') NOT NULL,
    source ENUM('checkout','customer','admin') NOT NULL,
    actor_user_id INT NULL,
    recorded_at DATETIME(3) NOT NULL,
    KEY idx_order_status_history_order (order_id, history_id),
    CONSTRAINT fk_order_status_history_order FOREIGN KEY (order_id) REFERENCES orders (order_id) ON DELETE RESTRICT,
    CONSTRAINT fk_order_status_history_actor FOREIGN KEY (actor_user_id) REFERENCES users (user_id) ON DELETE SET NULL
) ENGINE=InnoDB;
