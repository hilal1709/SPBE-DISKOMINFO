ALTER TABLE services DROP CONSTRAINT services_target_check;

ALTER TABLE services ALTER COLUMN target TYPE text[]
  USING CASE WHEN target IS NULL THEN NULL ELSE ARRAY[target] END;

ALTER TABLE services ADD CONSTRAINT services_target_check CHECK (
  target IS NULL OR (
    array_ndims(target) = 1
    AND cardinality(target) BETWEEN 1 AND 4
    AND target <@ ARRAY['masyarakat', 'usaha', 'asn', 'pemerintah']::text[]
  )
);
