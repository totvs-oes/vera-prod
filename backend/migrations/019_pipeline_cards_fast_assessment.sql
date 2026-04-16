ALTER TABLE pipeline_cards
  ADD COLUMN IF NOT EXISTS fast_assessment_responsible VARCHAR(255) NOT NULL DEFAULT '';
