CREATE TABLE product_import_jobs (
    job_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    actor_user_id INT NOT NULL,
    idempotency_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    payload_digest BINARY(32) NOT NULL,
    template_version VARCHAR(32) NOT NULL,
    status ENUM('COMMITTED') NOT NULL,
    result_json JSON NOT NULL CHECK (JSON_TYPE(result_json) = 'OBJECT'),
    committed_at DATETIME(3) NOT NULL,
    PRIMARY KEY (job_id),
    UNIQUE KEY uq_product_import_actor_key (actor_user_id, idempotency_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;
