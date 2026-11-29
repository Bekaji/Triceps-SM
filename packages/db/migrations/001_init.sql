-- Triceps Social: accounts, sessions, brand, connected accounts, posts, user skills.

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL CHECK (email = lower(email) AND position('@' in email) > 1),
  name          text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_key ON users (email);

CREATE TABLE sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  bytea NOT NULL UNIQUE,          -- sha256 of the bearer token; the token itself is never stored
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

CREATE TABLE brand_profiles (
  user_id       uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name          text NOT NULL,
  about         text NOT NULL,
  audience      text,
  voice         text,
  example_posts text[] NOT NULL DEFAULT '{}',
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE connected_accounts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform          text NOT NULL CHECK (platform IN ('facebook','instagram','x','linkedin','tiktok')),
  external_id       text NOT NULL,
  handle            text NOT NULL,
  access_token_enc  bytea NOT NULL,           -- AES-256-GCM, see packages/db/src/crypto.ts
  refresh_token_enc bytea,
  token_expires_at  timestamptz,
  scopes            text[] NOT NULL DEFAULT '{}',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, platform, external_id)
);

CREATE TABLE posts (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id       uuid NOT NULL REFERENCES connected_accounts(id) ON DELETE CASCADE,
  platform         text NOT NULL CHECK (platform IN ('facebook','instagram','x','linkedin','tiktok')),
  text             text NOT NULL DEFAULT '',
  media            jsonb NOT NULL DEFAULT '[]',
  publish_at       timestamptz NOT NULL,
  status           text NOT NULL DEFAULT 'scheduled'
                   CHECK (status IN ('scheduled','publishing','published','failed','cancelled')),
  attempts         integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  external_post_id text,
  url              text,
  error            text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX posts_user_publish_idx ON posts (user_id, publish_at);
CREATE INDEX posts_account_id_idx ON posts (account_id);
CREATE INDEX posts_due_idx ON posts (publish_at) WHERE status = 'scheduled';

CREATE TABLE user_skills (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       text NOT NULL,
  version    text NOT NULL,
  markdown   text NOT NULL CHECK (length(markdown) <= 25000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);
