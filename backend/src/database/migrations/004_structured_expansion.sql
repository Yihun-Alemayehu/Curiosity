-- Migration: Change expansion from single text field to structured JSON fields
-- This supports the new AI expansion format that opens thinking paths

-- Add new structured expansion columns
ALTER TABLE curiosities 
  ADD COLUMN IF NOT EXISTS expansion_deeper_questions JSONB,
  ADD COLUMN IF NOT EXISTS expansion_related_topics JSONB,
  ADD COLUMN IF NOT EXISTS expansion_contrasting_perspectives JSONB,
  ADD COLUMN IF NOT EXISTS expansion_reflection_prompts JSONB;

-- Drop the old single content column (after migrating any existing data)
-- First, clear old expansion data since it's incompatible with new format
UPDATE curiosities SET expansion_content = NULL WHERE expansion_content IS NOT NULL;

-- Now drop the old column
ALTER TABLE curiosities DROP COLUMN IF EXISTS expansion_content;
