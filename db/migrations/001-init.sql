CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9._-]{3,32}$'),
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 80),
  role TEXT NOT NULL CHECK (role IN ('founder', 'reviewer', 'viewer')),
  password_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE INDEX sessions_expires_idx ON sessions(expires_at);

CREATE TABLE audit_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_occurred_idx ON audit_log(occurred_at DESC);

CREATE TABLE study (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  founder_approved_at DATE,
  start_date DATE,
  reviewed DATE,
  evidence_ready BOOLEAN NOT NULL DEFAULT FALSE,
  approved_offer TEXT,
  review_resolved BOOLEAN,
  review_credible_volume BOOLEAN,
  review_costs_rupees INTEGER CHECK (review_costs_rupees IS NULL OR review_costs_rupees >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (start_date IS NULL OR founder_approved_at IS NOT NULL),
  CHECK (reviewed IS NULL OR reviewed >= start_date)
);
INSERT INTO study (id) VALUES (1);

CREATE TABLE sources (
  id TEXT PRIMARY KEY,
  issuing_body TEXT NOT NULL,
  issued_on DATE,
  url TEXT,
  page TEXT,
  applicability TEXT,
  outcome_quote TEXT,
  searches TEXT,
  verified_by TEXT,
  verified_at DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE buyers (
  id TEXT PRIMARY KEY,
  institution_ref TEXT NOT NULL,
  level1_teaching BOOLEAN NOT NULL DEFAULT FALSE,
  gujarati_cohort BOOLEAN NOT NULL DEFAULT FALSE,
  authority_25000 BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'unverified' CHECK (status IN ('confirmed', 'unverified', 'disqualified')),
  intro_route TEXT,
  next_contact TEXT,
  evidence_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (status <> 'confirmed' OR (level1_teaching AND gujarati_cohort AND authority_25000 AND evidence_date IS NOT NULL))
);

CREATE TABLE interviews (
  id TEXT PRIMARY KEY,
  college TEXT NOT NULL REFERENCES buyers(id) ON DELETE RESTRICT,
  interview_date DATE NOT NULL,
  lecturer_role TEXT,
  current_materials TEXT,
  prep_minutes INTEGER CHECK (prep_minutes IS NULL OR prep_minutes >= 0),
  student_difficulty TEXT,
  workaround TEXT,
  works_well TEXT,
  gap_linked BOOLEAN NOT NULL DEFAULT FALSE,
  confirmed_with_lecturer BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE offer_versions (
  version TEXT PRIMARY KEY,
  lesson_ready BOOLEAN NOT NULL DEFAULT FALSE,
  offline_ready BOOLEAN NOT NULL DEFAULT FALSE,
  rehearsal_minutes INTEGER CHECK (rehearsal_minutes IS NULL OR rehearsal_minutes BETWEEN 1 AND 30),
  pass_target_pct INTEGER NOT NULL DEFAULT 80 CHECK (pass_target_pct = 80),
  terms TEXT,
  approved_at DATE,
  approved_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (approved_at IS NULL OR (lesson_ready AND offline_ready AND rehearsal_minutes IS NOT NULL AND terms IS NOT NULL))
);
ALTER TABLE study ADD CONSTRAINT study_approved_offer_fk
  FOREIGN KEY (approved_offer) REFERENCES offer_versions(version) ON DELETE RESTRICT;

CREATE TABLE offers (
  id TEXT PRIMARY KEY,
  college TEXT NOT NULL REFERENCES buyers(id) ON DELETE RESTRICT,
  version TEXT NOT NULL REFERENCES offer_versions(version) ON DELETE RESTRICT,
  presented DATE NOT NULL,
  approver_role TEXT,
  meeting_evidence_ref TEXT,
  written_terms_sent BOOLEAN NOT NULL DEFAULT FALSE,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  response TEXT,
  objection TEXT,
  expected_decision_date DATE,
  follow_up TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (college, version),
  CHECK (NOT verified OR (written_terms_sent AND meeting_evidence_ref IS NOT NULL))
);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  college TEXT NOT NULL REFERENCES buyers(id) ON DELETE RESTRICT,
  offer_id TEXT NOT NULL REFERENCES offers(id) ON DELETE RESTRICT,
  receipt TEXT NOT NULL UNIQUE,
  cleared DATE NOT NULL,
  rupees INTEGER NOT NULL CHECK (rupees = 2500),
  refunded DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (refunded IS NULL OR refunded >= cleared)
);
CREATE INDEX payments_college_idx ON payments(college);

CREATE TABLE classes (
  id TEXT PRIMARY KEY,
  college TEXT NOT NULL UNIQUE REFERENCES buyers(id) ON DELETE RESTRICT,
  held_on DATE NOT NULL,
  attendance INTEGER NOT NULL CHECK (attendance >= 0),
  correct INTEGER NOT NULL CHECK (correct >= 0),
  incorrect INTEGER NOT NULL CHECK (incorrect >= 0),
  assisted INTEGER NOT NULL CHECK (assisted >= 0),
  incomplete INTEGER NOT NULL CHECK (incomplete >= 0),
  lecturer_prep_minutes INTEGER CHECK (lecturer_prep_minutes IS NULL OR lecturer_prep_minutes >= 0),
  delivery_cost_rupees INTEGER CHECK (delivery_cost_rupees IS NULL OR delivery_cost_rupees >= 0),
  notes TEXT,
  confirmed_with_lecturer BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (correct + incorrect + assisted + incomplete = attendance)
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  college TEXT NOT NULL UNIQUE REFERENCES buyers(id) ON DELETE RESTRICT,
  signed DATE NOT NULL,
  rupees INTEGER NOT NULL CHECK (rupees = 25000),
  signatory_role TEXT,
  conditions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE cost_entries (
  id TEXT PRIMARY KEY,
  entry_date DATE NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('outreach', 'delivery', 'onboarding', 'hosting', 'support', 'founder_time', 'production')),
  description TEXT NOT NULL,
  rupees INTEGER NOT NULL CHECK (rupees >= 0),
  college TEXT REFERENCES buyers(id) ON DELETE SET NULL,
  recorded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
