ALTER TABLE rab_versions ADD COLUMN is_period_revision boolean NOT NULL DEFAULT false;
ALTER TABLE rai_versions ADD COLUMN is_period_revision boolean NOT NULL DEFAULT false;
