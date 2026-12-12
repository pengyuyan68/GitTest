CREATE TABLE IF NOT EXISTS owner (id integer PRIMARY KEY CHECK(id=1), password_hash text NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token text PRIMARY KEY, csrf text NOT NULL, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS records (
 id uuid PRIMARY KEY, kind text NOT NULL CHECK(kind IN ('task','note','project','event')),
 title text NOT NULL, body text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'todo',
 priority text NOT NULL DEFAULT 'normal', date text NOT NULL DEFAULT '',
 "startsAt" text NOT NULL DEFAULT '', "endsAt" text NOT NULL DEFAULT '', "projectId" text NOT NULL DEFAULT '',
 version integer NOT NULL DEFAULT 1, "createdAt" timestamptz NOT NULL DEFAULT now(),
 "updatedAt" timestamptz NOT NULL DEFAULT now(), "deletedAt" timestamptz
);
CREATE INDEX IF NOT EXISTS records_kind_date ON records(kind,date);
CREATE TABLE IF NOT EXISTS attachments (id uuid PRIMARY KEY,name text NOT NULL,size integer NOT NULL,"recordId" text NOT NULL DEFAULT '',"createdAt" timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS idempotency (key text PRIMARY KEY, result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
