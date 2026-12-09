// Idempotent PostgreSQL schema. Runs at start-up.
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  mobile TEXT NOT NULL UNIQUE,
  email TEXT,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('farmer','admin','super_admin')),
  permissions TEXT[] NOT NULL DEFAULT '{}',
  prefs JSONB NOT NULL DEFAULT '{"badge":true,"popup":true}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT;
CREATE INDEX IF NOT EXISTS users_role_idx ON users (role, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (lower(email)) WHERE email IS NOT NULL AND email <> '';

CREATE TABLE IF NOT EXISTS farmer_profiles (
  user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  village TEXT NOT NULL,
  mandal TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  address TEXT NOT NULL,
  photo TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS farmer_loc_idx ON farmer_profiles (district, mandal, village);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS otp_codes (
  mobile TEXT NOT NULL,
  purpose TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (mobile, purpose)
);

CREATE TABLE IF NOT EXISTS auth_attempts (
  key TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_attempts_idx ON auth_attempts (key, at);

CREATE TABLE IF NOT EXISTS prawn_counts (
  id SERIAL PRIMARY KEY,
  count INT NOT NULL UNIQUE CHECK (count > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS price_lists (
  id SERIAL PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('draft','published','archived')),
  valid_until DATE,
  created_by INT REFERENCES users(id),
  published_by INT REFERENCES users(id),
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_list ON price_lists (status) WHERE status = 'published';
CREATE UNIQUE INDEX IF NOT EXISTS one_draft_list ON price_lists (status) WHERE status = 'draft';

CREATE TABLE IF NOT EXISTS prawn_prices (
  price_list_id INT NOT NULL REFERENCES price_lists(id) ON DELETE CASCADE,
  count_id INT NOT NULL REFERENCES prawn_counts(id),
  price NUMERIC(10,2) NOT NULL CHECK (price > 0),
  PRIMARY KEY (price_list_id, count_id)
);

CREATE TABLE IF NOT EXISTS price_history (
  id SERIAL PRIMARY KEY,
  price_list_id INT NOT NULL REFERENCES price_lists(id),
  count_id INT NOT NULL REFERENCES prawn_counts(id),
  old_price NUMERIC(10,2),
  new_price NUMERIC(10,2),
  changed_by INT REFERENCES users(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS price_history_idx ON price_history (count_id, id DESC);

CREATE SEQUENCE IF NOT EXISTS request_number_seq;
CREATE TABLE IF NOT EXISTS selling_requests (
  id SERIAL PRIMARY KEY,
  request_number TEXT NOT NULL UNIQUE,
  farmer_id INT NOT NULL REFERENCES users(id),
  farmer_name_snapshot TEXT NOT NULL,
  farmer_phone_snapshot TEXT NOT NULL,
  farmer_address_snapshot TEXT NOT NULL,
  farmer_village_snapshot TEXT NOT NULL,
  farmer_mandal_snapshot TEXT NOT NULL,
  farmer_district_snapshot TEXT NOT NULL,
  farmer_state_snapshot TEXT NOT NULL,
  prawn_count INT NOT NULL,
  quantity_kg NUMERIC(12,2) NOT NULL CHECK (quantity_kg > 0),
  expected_harvest_date DATE NOT NULL,
  additional_message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted','under_review','contacted','accepted','rejected','completed','cancelled')),
  admin_remarks TEXT NOT NULL DEFAULT '',
  seen_at TIMESTAMPTZ,
  client_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (farmer_id, client_key)
);
CREATE INDEX IF NOT EXISTS req_farmer_idx ON selling_requests (farmer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS req_status_idx ON selling_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS req_created_idx ON selling_requests (created_at DESC);

CREATE TABLE IF NOT EXISTS request_events (
  id SERIAL PRIMARY KEY,
  request_id INT NOT NULL REFERENCES selling_requests(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  farmer_message TEXT NOT NULL DEFAULT '',
  actor_id INT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS request_events_idx ON request_events (request_id, id);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('price_update','announcement','selling','general')),
  audience TEXT NOT NULL CHECK (audience IN ('all','selected')),
  target_ids INT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL CHECK (status IN ('draft','published','archived')),
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  request_id INT REFERENCES selling_requests(id) ON DELETE CASCADE,
  created_by INT REFERENCES users(id),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notif_pub_idx ON notifications (status, published_at DESC);

CREATE TABLE IF NOT EXISTS notification_recipients (
  notification_id INT NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delivered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ,
  PRIMARY KEY (notification_id, user_id)
);
CREATE INDEX IF NOT EXISTS recip_user_idx ON notification_recipients (user_id, read_at);

CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id SERIAL PRIMARY KEY,
  actor_id INT REFERENCES users(id),
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS activity_idx ON admin_activity_logs (id DESC);

CREATE TABLE IF NOT EXISTS company_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name TEXT NOT NULL DEFAULT 'Aqua Origin',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  notify_on_publish BOOLEAN NOT NULL DEFAULT TRUE
);

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_category_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_category_check
  CHECK (category IN ('price_update','announcement','selling','general','dealer','weather'));

-- "Show as a banner on the farmer home screen".
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS banner BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS market_rates (
  species TEXT NOT NULL CHECK (species IN ('vannamei','tiger')),
  market TEXT NOT NULL,
  count INT NOT NULL CHECK (count > 0),
  price NUMERIC(10,2) NOT NULL CHECK (price > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (species, market, count)
);

CREATE TABLE IF NOT EXISTS consultants (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  mobile TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS consultant_calls (
  id SERIAL PRIMARY KEY,
  farmer_id INT NOT NULL REFERENCES users(id),
  topic TEXT NOT NULL,
  slot TEXT NOT NULL,
  question TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','assigned','completed','cancelled')),
  consultant_id INT REFERENCES consultants(id),
  admin_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS calls_farmer_idx ON consultant_calls (farmer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS articles (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  body TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS farm_content (
  key TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS password_reset_requests (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','resolved','dismissed')),
  note TEXT NOT NULL DEFAULT '',
  resolved_by INT REFERENCES users(id),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pw_reset_req_idx ON password_reset_requests (status, created_at DESC);
`;

// On Supabase, tables are reachable through its public REST API unless Row Level
// Security is on. Enabling it with no policies blocks that route completely; this
// server connects as the table owner and is unaffected.
export const TABLES = [
  "users", "farmer_profiles", "sessions", "otp_codes", "auth_attempts", "prawn_counts", "price_lists",
  "prawn_prices", "price_history", "selling_requests", "request_events", "notifications",
  "notification_recipients", "admin_activity_logs", "company_settings",
  "market_rates", "consultants", "consultant_calls", "articles", "farm_content", "password_reset_requests",
];
