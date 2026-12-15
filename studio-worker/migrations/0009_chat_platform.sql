-- Chat platform (replaces the Decision Engineering studio). The studio's tables
-- remain untouched. Production already has 0007_v2_m1 and 0008_v2_m2.

-- One row per student, keyed by email. Students join with their name, email and the
-- class code; joining again with the same email signs in to the same row.
CREATE TABLE IF NOT EXISTS chat_participants (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_sessions (
  token_hash TEXT PRIMARY KEY,
  participant_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_participant ON chat_sessions(participant_id);

CREATE TABLE IF NOT EXISTS chat_conversations (
  id TEXT PRIMARY KEY,
  participant_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_conversations_participant ON chat_conversations(participant_id, updated_at);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  model TEXT NOT NULL DEFAULT '',
  input_tokens INTEGER NOT NULL DEFAULT 0,
  cached_input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cost_micros INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ok',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation ON chat_messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_messages_participant ON chat_messages(participant_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created ON chat_messages(created_at);

-- The current response to each form, one per email. Submitting again updates it and
-- bumps the revision; every submission is also kept in form_response_revisions.
CREATE TABLE IF NOT EXISTS form_responses (
  form TEXT NOT NULL,
  email TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  answers_json TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  first_submitted_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (form, email)
);
CREATE INDEX IF NOT EXISTS idx_form_responses_updated ON form_responses(form, updated_at);

CREATE TABLE IF NOT EXISTS form_response_revisions (
  id TEXT PRIMARY KEY,
  form TEXT NOT NULL,
  email TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  revision INTEGER NOT NULL,
  answers_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_form_response_revisions_form ON form_response_revisions(form, email, revision);

-- When each form is open to students. A form is open while opens_at <= now and
-- (closes_at is empty or now < closes_at). No row, or no opens_at, means closed.
-- Times are ISO 8601 UTC strings.
CREATE TABLE IF NOT EXISTS form_access (
  form TEXT PRIMARY KEY,
  opens_at TEXT,
  closes_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS system_prompt_versions (
  id TEXT PRIMARY KEY,
  prompt TEXT NOT NULL,
  created_at TEXT NOT NULL
);
