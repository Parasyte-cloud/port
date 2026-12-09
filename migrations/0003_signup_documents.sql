-- Self-service sign-up with a one-time code (e-mail or SMS), and supporting-document files.

-- One-time codes for verifying an e-mail address or phone number at sign-up. Code stored as a keyed hash.
CREATE TABLE IF NOT EXISTS otp_codes (
  id          TEXT PRIMARY KEY,
  purpose     TEXT    NOT NULL,           -- signup
  channel     TEXT    NOT NULL,           -- email | sms
  destination TEXT    NOT NULL,           -- normalised e-mail or +234 phone
  code_hash   TEXT    NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  verified_at INTEGER,
  used_at     INTEGER
);
CREATE INDEX IF NOT EXISTS otp_dest ON otp_codes (destination, created_at);

-- Uploaded supporting documents (photos, scans, PDFs). The ledger keeps only metadata and the SHA-256
-- digest (document.attach), so the audit trail proves which exact file was filed.
CREATE TABLE IF NOT EXISTS documents (
  id         TEXT PRIMARY KEY,               -- storeRef in the ledger
  bl_id      TEXT    NOT NULL,
  org_id     TEXT    NOT NULL,
  mime       TEXT    NOT NULL,
  size       INTEGER NOT NULL,
  digest     TEXT    NOT NULL,
  data       TEXT    NOT NULL,               -- base64
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS documents_bl ON documents (bl_id);
