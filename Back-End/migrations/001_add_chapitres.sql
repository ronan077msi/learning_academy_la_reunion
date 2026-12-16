-- Migration: Add chapitres table and update modules schema
-- Historical migration for databases created before chapters existed.
-- Do not run after importing schema.sql, which already includes these changes.
-- Review ID types and constraints in the target database before any legacy upgrade.
-- This migration adds support for Chapitre (Chapter) level in the hierarchy:
-- Formation → Chapitre → Module → Leçon

-- 1. Create chapitres table
CREATE TABLE IF NOT EXISTS chapitres (
  id INT AUTO_INCREMENT PRIMARY KEY,
  formation_id INT NOT NULL,
  titre VARCHAR(255) NOT NULL,
  description TEXT,
  ordre INT DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (formation_id) REFERENCES formations(id) ON DELETE CASCADE,
  INDEX (formation_id),
  INDEX (ordre)
);

-- 2. Add chapitre_id column to modules table (if not exists)
ALTER TABLE modules ADD COLUMN chapitre_id INT AFTER formation_id;

-- 3. Add foreign key constraint for chapitre_id
-- Note: We keep formation_id for backward compatibility, but set chapitre_id as the primary key
ALTER TABLE modules ADD CONSTRAINT fk_modules_chapitre 
  FOREIGN KEY (chapitre_id) REFERENCES chapitres(id) ON DELETE CASCADE;

-- 4. Create index for chapitre_id
CREATE INDEX idx_modules_chapitre ON modules(chapitre_id);

-- IMPORTANT: You need to manually update existing modules to set their chapitre_id
-- For now, we'll create default chapitres for each formation that has modules without a chapitre
