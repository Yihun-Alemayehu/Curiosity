-- Migration: Update embedding dimensions from OpenAI (1536) to Gemini (768)
-- This migration changes the vector column size for Gemini compatibility

-- First, clear any existing embeddings (they're incompatible with new dimensions)
UPDATE curiosities SET embedding = NULL WHERE embedding IS NOT NULL;

-- Now alter the column type to use Gemini's 768 dimensions
ALTER TABLE curiosities 
  ALTER COLUMN embedding TYPE vector(768);

-- Note: Any existing embeddings have been cleared and will need to be regenerated
-- using Gemini by calling the expansion endpoint again for each curiosity
