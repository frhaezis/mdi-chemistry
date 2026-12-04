CREATE TABLE IF NOT EXISTS elementarium_records (
  record_key TEXT PRIMARY KEY NOT NULL,
  value_json TEXT NOT NULL,
  etag TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}'
) WITHOUT ROWID;
