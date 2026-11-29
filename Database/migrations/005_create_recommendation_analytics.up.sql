-- Phase 6A.1 Recommendation Analytics
-- Stores anonymous, normalized Finder/Chatbot runs and server-verified result clicks.

CREATE TABLE recommendation_analytics_runs (
    run_id CHAR(36) NOT NULL,
    recommendation_id CHAR(36) NOT NULL,
    source ENUM('FINDER','CHATBOT') NOT NULL,
    status ENUM('STARTED','COMPLETED','EMPTY') NOT NULL DEFAULT 'STARTED',
    skill_level ENUM('BEGINNER','INTERMEDIATE','ADVANCED','UNSURE') NULL,
    play_style ENUM('POWER','CONTROL','BALANCED','UNSURE') NULL,
    sport_background ENUM('TENNIS','BADMINTON','TABLE_TENNIS','NONE','OTHER') NULL,
    primary_priority ENUM('FORGIVENESS','MANEUVERABILITY','REACH','TWO_HANDED','BALANCED','UNSURE') NULL,
    weight_preference ENUM('LIGHTER','MEDIUM','HEAVIER','NO_PREFERENCE') NULL,
    budget_vnd INT UNSIGNED NULL,
    top_k TINYINT UNSIGNED NULL,
    algorithm_version VARCHAR(64) NULL,
    started_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    completed_at DATETIME(3) NULL,
    PRIMARY KEY (run_id),
    CONSTRAINT chk_recommendation_runs_run_uuid CHECK (run_id REGEXP '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
    CONSTRAINT chk_recommendation_runs_recommendation_uuid CHECK (recommendation_id REGEXP '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
    CONSTRAINT chk_recommendation_runs_budget CHECK (budget_vnd IS NULL OR budget_vnd BETWEEN 1 AND 100000000),
    CONSTRAINT chk_recommendation_runs_top_k CHECK (top_k IS NULL OR top_k BETWEEN 1 AND 5),
    CONSTRAINT chk_recommendation_runs_completion CHECK (
        (status = 'STARTED' AND completed_at IS NULL AND algorithm_version IS NULL)
        OR
        (status IN ('COMPLETED','EMPTY') AND completed_at IS NOT NULL AND algorithm_version IS NOT NULL
         AND skill_level IS NOT NULL AND play_style IS NOT NULL AND sport_background IS NOT NULL
         AND primary_priority IS NOT NULL AND weight_preference IS NOT NULL
         AND budget_vnd IS NOT NULL AND top_k IS NOT NULL)
    ),
    INDEX idx_recommendation_runs_started_source (started_at, source),
    INDEX idx_recommendation_runs_completed_source (completed_at, source, status),
    INDEX idx_recommendation_runs_journey (recommendation_id, started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;

CREATE TABLE recommendation_analytics_results (
    run_id CHAR(36) NOT NULL,
    product_id INT NOT NULL,
    result_rank TINYINT UNSIGNED NOT NULL,
    PRIMARY KEY (run_id, product_id),
    CONSTRAINT uq_recommendation_results_rank UNIQUE (run_id, result_rank),
    CONSTRAINT uq_recommendation_results_identity UNIQUE (run_id, product_id, result_rank),
    CONSTRAINT fk_recommendation_results_run FOREIGN KEY (run_id)
        REFERENCES recommendation_analytics_runs(run_id) ON UPDATE RESTRICT ON DELETE CASCADE,
    CONSTRAINT fk_recommendation_results_product FOREIGN KEY (product_id)
        REFERENCES products(product_id) ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_recommendation_results_rank CHECK (result_rank BETWEEN 1 AND 5),
    INDEX idx_recommendation_results_product (product_id, result_rank)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;

CREATE TABLE recommendation_analytics_clicks (
    click_event_id CHAR(36) NOT NULL,
    run_id CHAR(36) NOT NULL,
    product_id INT NOT NULL,
    result_rank TINYINT UNSIGNED NOT NULL,
    clicked_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (click_event_id),
    CONSTRAINT uq_recommendation_clicks_run_product UNIQUE (run_id, product_id),
    CONSTRAINT fk_recommendation_clicks_result FOREIGN KEY (run_id, product_id, result_rank)
        REFERENCES recommendation_analytics_results(run_id, product_id, result_rank) ON UPDATE RESTRICT ON DELETE CASCADE,
    CONSTRAINT chk_recommendation_clicks_event_uuid CHECK (click_event_id REGEXP '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
    CONSTRAINT chk_recommendation_clicks_rank CHECK (result_rank BETWEEN 1 AND 5),
    INDEX idx_recommendation_clicks_time (clicked_at),
    INDEX idx_recommendation_clicks_product (product_id, clicked_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;
