-- Add the learner-facing price visibility setting.
-- Fresh installations already receive this column from schema.sql.
ALTER TABLE formations
  ADD COLUMN prix_visible TINYINT(1) NOT NULL DEFAULT 1 AFTER prix;
