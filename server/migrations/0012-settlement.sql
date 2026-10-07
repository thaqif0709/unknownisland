-- S1: the village's stage on each island (DESIGN.md section 13, Q4): { stage: 'campfire' | 'camp' | 'settlement' | 'village' | 'home' }.
ALTER TABLE islands ADD COLUMN IF NOT EXISTS settlement JSONB;
