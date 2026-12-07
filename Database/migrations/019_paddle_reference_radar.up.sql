CREATE TABLE paddle_reference_radar (
    product_id INT NOT NULL PRIMARY KEY,
    power DECIMAL(4,2) NOT NULL CHECK (power BETWEEN 0 AND 10),
    control DECIMAL(4,2) NOT NULL CHECK (control BETWEEN 0 AND 10),
    spin DECIMAL(4,2) NOT NULL CHECK (spin BETWEEN 0 AND 10),
    sweet_spot DECIMAL(4,2) NOT NULL CHECK (sweet_spot BETWEEN 0 AND 10),
    hand_speed DECIMAL(4,2) NOT NULL CHECK (hand_speed BETWEEN 0 AND 10),
    assessment_version VARCHAR(40) NOT NULL CHECK (CHAR_LENGTH(assessment_version) > 0),
    source_url VARCHAR(300) NOT NULL CHECK (source_url LIKE 'https://www.thichpickleball.com/vot/%'),
    source_model VARCHAR(160) NOT NULL CHECK (CHAR_LENGTH(source_model) > 0),
    collected_on DATE NOT NULL,
    identity_status ENUM('EXACT_MATCH','EQUIVALENT') NOT NULL,
    equivalence_evidence_url VARCHAR(300) NULL,
    limitations VARCHAR(1000) NOT NULL CHECK (CHAR_LENGTH(limitations) > 0),
    CONSTRAINT chk_reference_radar_equivalence CHECK (
      (identity_status = 'EXACT_MATCH' AND equivalence_evidence_url IS NULL)
      OR (identity_status = 'EQUIVALENT' AND equivalence_evidence_url LIKE 'https://%' AND equivalence_evidence_url IS NOT NULL)
    ),
    CONSTRAINT fk_reference_radar_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
) ENGINE=InnoDB;
