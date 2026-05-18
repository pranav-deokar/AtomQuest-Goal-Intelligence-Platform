/*
  # AtomQuest Goal Setting & Tracking Portal — Initial Schema

  ## Overview
  Complete schema for the In-House Goal Setting & Tracking Portal.
  Supports three roles: Employee, Manager (L1), Admin/HR.

  ## Tables Created
  1. `profiles` — Extended user profile linked to auth.users
  2. `departments` — Organizational departments
  3. `thrust_areas` — Goal thrust area categories
  4. `goal_cycles` — Annual/phase cycles configuration
  5. `goals` — Core goal records
  6. `shared_goal_links` — Links shared goals to multiple employees
  7. `goal_checkins` — Quarterly check-in records
  8. `checkin_comments` — Manager comments on check-ins
  9. `audit_logs` — Full audit trail for all changes
  10. `notifications` — In-app notification queue
  11. `escalation_rules` — Configurable escalation config
  12. `escalation_logs` — Escalation event history

  ## Security
  RLS enabled on all tables with role-based policies.
*/

-- EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ENUM TYPES
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('employee', 'manager', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE goal_status AS ENUM ('draft', 'submitted', 'under_review', 'approved', 'rejected', 'rework');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE uom_type AS ENUM ('numeric_min', 'numeric_max', 'timeline', 'zero_based');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE progress_status AS ENUM ('not_started', 'on_track', 'at_risk', 'completed', 'missed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE checkin_period AS ENUM ('q1', 'q2', 'q3', 'q4_annual');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE audit_action AS ENUM ('created', 'updated', 'deleted', 'approved', 'rejected', 'locked', 'unlocked', 'submitted', 'returned', 'checkin_submitted', 'checkin_approved');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- DEPARTMENTS
CREATE TABLE IF NOT EXISTS departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text UNIQUE NOT NULL,
  head_user_id uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE departments ENABLE ROW LEVEL SECURITY;

-- PROFILES (extends auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  role user_role NOT NULL DEFAULT 'employee',
  department_id uuid REFERENCES departments(id),
  manager_id uuid REFERENCES profiles(id),
  employee_id text,
  designation text DEFAULT '',
  avatar_url text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- THRUST AREAS
CREATE TABLE IF NOT EXISTS thrust_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text DEFAULT '',
  color text DEFAULT '#4B5563',
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE thrust_areas ENABLE ROW LEVEL SECURITY;

-- GOAL CYCLES
CREATE TABLE IF NOT EXISTS goal_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  year integer NOT NULL,
  phase1_start date NOT NULL,
  phase1_end date NOT NULL,
  q1_start date,
  q1_end date,
  q2_start date,
  q2_end date,
  q3_start date,
  q3_end date,
  q4_start date,
  q4_end date,
  is_active boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE goal_cycles ENABLE ROW LEVEL SECURITY;

-- GOALS
CREATE TABLE IF NOT EXISTS goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES profiles(id),
  manager_id uuid REFERENCES profiles(id),
  cycle_id uuid NOT NULL REFERENCES goal_cycles(id),
  thrust_area_id uuid REFERENCES thrust_areas(id),
  title text NOT NULL,
  description text DEFAULT '',
  uom uom_type NOT NULL DEFAULT 'numeric_min',
  target_value numeric,
  target_date date,
  weightage numeric NOT NULL DEFAULT 10 CHECK (weightage >= 10 AND weightage <= 100),
  status goal_status NOT NULL DEFAULT 'draft',
  is_locked boolean DEFAULT false,
  is_shared boolean DEFAULT false,
  shared_by uuid REFERENCES profiles(id),
  parent_goal_id uuid REFERENCES goals(id),
  manager_notes text DEFAULT '',
  rejection_reason text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE goals ENABLE ROW LEVEL SECURITY;

-- SHARED GOAL LINKS
CREATE TABLE IF NOT EXISTS shared_goal_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_goal_id uuid NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  target_employee_id uuid NOT NULL REFERENCES profiles(id),
  target_goal_id uuid REFERENCES goals(id),
  weightage_override numeric DEFAULT 10 CHECK (weightage_override >= 10),
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE shared_goal_links ENABLE ROW LEVEL SECURITY;

-- GOAL CHECK-INS
CREATE TABLE IF NOT EXISTS goal_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES profiles(id),
  period checkin_period NOT NULL,
  cycle_id uuid NOT NULL REFERENCES goal_cycles(id),
  planned_value numeric,
  actual_value numeric,
  completion_date date,
  progress_status progress_status NOT NULL DEFAULT 'not_started',
  computed_progress numeric GENERATED ALWAYS AS (NULL) STORED,
  employee_notes text DEFAULT '',
  is_submitted boolean DEFAULT false,
  is_approved boolean DEFAULT false,
  submitted_at timestamptz,
  approved_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE goal_checkins ENABLE ROW LEVEL SECURITY;

-- Drop the generated column workaround and add a real computed_progress
ALTER TABLE goal_checkins DROP COLUMN IF EXISTS computed_progress;
ALTER TABLE goal_checkins ADD COLUMN IF NOT EXISTS computed_progress numeric;

-- CHECKIN COMMENTS
CREATE TABLE IF NOT EXISTS checkin_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  checkin_id uuid NOT NULL REFERENCES goal_checkins(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES profiles(id),
  comment text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE checkin_comments ENABLE ROW LEVEL SECURITY;

-- AUDIT LOGS
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  action audit_action NOT NULL,
  actor_id uuid REFERENCES profiles(id),
  old_values jsonb,
  new_values jsonb,
  description text DEFAULT '',
  ip_address text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL DEFAULT 'info',
  is_read boolean DEFAULT false,
  link text,
  metadata jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- ESCALATION RULES
CREATE TABLE IF NOT EXISTS escalation_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  trigger_type text NOT NULL,
  trigger_days integer NOT NULL DEFAULT 7,
  escalate_to text NOT NULL DEFAULT 'manager',
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE escalation_rules ENABLE ROW LEVEL SECURITY;

-- ESCALATION LOGS
CREATE TABLE IF NOT EXISTS escalation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id uuid REFERENCES escalation_rules(id),
  employee_id uuid REFERENCES profiles(id),
  manager_id uuid REFERENCES profiles(id),
  escalated_to uuid REFERENCES profiles(id),
  reason text NOT NULL,
  status text DEFAULT 'open',
  resolved_at timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE escalation_logs ENABLE ROW LEVEL SECURITY;

-- ==============================
-- RLS POLICIES
-- ==============================

-- DEPARTMENTS (everyone can read)
CREATE POLICY "Departments are viewable by all authenticated"
  ON departments FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Only admins can manage departments"
  ON departments FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Only admins can update departments"
  ON departments FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- PROFILES
CREATE POLICY "Users can view all profiles"
  ON profiles FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (auth.uid() = id OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- THRUST AREAS (readable by all, writable by admin)
CREATE POLICY "Thrust areas viewable by all"
  ON thrust_areas FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins manage thrust areas"
  ON thrust_areas FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins update thrust areas"
  ON thrust_areas FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- GOAL CYCLES
CREATE POLICY "Cycles viewable by all"
  ON goal_cycles FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins manage cycles"
  ON goal_cycles FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins update cycles"
  ON goal_cycles FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- GOALS
CREATE POLICY "Employees see own goals"
  ON goals FOR SELECT TO authenticated
  USING (
    employee_id = auth.uid()
    OR manager_id = auth.uid()
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
  );

CREATE POLICY "Employees create own goals"
  ON goals FOR INSERT TO authenticated
  WITH CHECK (employee_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin')));

CREATE POLICY "Employees update own draft goals"
  ON goals FOR UPDATE TO authenticated
  USING (
    employee_id = auth.uid()
    OR manager_id = auth.uid()
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
  )
  WITH CHECK (
    employee_id = auth.uid()
    OR manager_id = auth.uid()
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
  );

-- SHARED GOAL LINKS
CREATE POLICY "View shared goal links"
  ON shared_goal_links FOR SELECT TO authenticated
  USING (
    target_employee_id = auth.uid()
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
  );

CREATE POLICY "Create shared goal links"
  ON shared_goal_links FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin')));

-- GOAL CHECKINS
CREATE POLICY "View relevant checkins"
  ON goal_checkins FOR SELECT TO authenticated
  USING (
    employee_id = auth.uid()
    OR EXISTS (SELECT 1 FROM goals WHERE goals.id = goal_checkins.goal_id AND goals.manager_id = auth.uid())
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
  );

CREATE POLICY "Employees create checkins for own goals"
  ON goal_checkins FOR INSERT TO authenticated
  WITH CHECK (employee_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin')));

CREATE POLICY "Update checkins"
  ON goal_checkins FOR UPDATE TO authenticated
  USING (
    employee_id = auth.uid()
    OR EXISTS (SELECT 1 FROM goals WHERE goals.id = goal_checkins.goal_id AND goals.manager_id = auth.uid())
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
  )
  WITH CHECK (
    employee_id = auth.uid()
    OR EXISTS (SELECT 1 FROM goals WHERE goals.id = goal_checkins.goal_id AND goals.manager_id = auth.uid())
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
  );

-- CHECKIN COMMENTS
CREATE POLICY "View checkin comments"
  ON checkin_comments FOR SELECT TO authenticated USING (true);

CREATE POLICY "Create checkin comments"
  ON checkin_comments FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid());

-- AUDIT LOGS
CREATE POLICY "Admins and managers view audit logs"
  ON audit_logs FOR SELECT TO authenticated
  USING (
    actor_id = auth.uid()
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
  );

CREATE POLICY "System inserts audit logs"
  ON audit_logs FOR INSERT TO authenticated
  WITH CHECK (true);

-- NOTIFICATIONS
CREATE POLICY "Users view own notifications"
  ON notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Insert notifications"
  ON notifications FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users update own notifications"
  ON notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ESCALATION RULES
CREATE POLICY "View escalation rules"
  ON escalation_rules FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins manage escalation rules"
  ON escalation_rules FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins update escalation rules"
  ON escalation_rules FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- ESCALATION LOGS
CREATE POLICY "View escalation logs"
  ON escalation_logs FOR SELECT TO authenticated
  USING (
    employee_id = auth.uid()
    OR manager_id = auth.uid()
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Insert escalation logs"
  ON escalation_logs FOR INSERT TO authenticated
  WITH CHECK (true);

-- ==============================
-- INDEXES
-- ==============================
CREATE INDEX IF NOT EXISTS idx_goals_employee ON goals(employee_id);
CREATE INDEX IF NOT EXISTS idx_goals_manager ON goals(manager_id);
CREATE INDEX IF NOT EXISTS idx_goals_cycle ON goals(cycle_id);
CREATE INDEX IF NOT EXISTS idx_goals_status ON goals(status);
CREATE INDEX IF NOT EXISTS idx_checkins_goal ON goal_checkins(goal_id);
CREATE INDEX IF NOT EXISTS idx_checkins_employee ON goal_checkins(employee_id);
CREATE INDEX IF NOT EXISTS idx_checkins_period ON goal_checkins(period);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);

-- ==============================
-- SEED DATA
-- ==============================

-- Insert default departments
INSERT INTO departments (name, code) VALUES
  ('Engineering', 'ENG'),
  ('Sales', 'SAL'),
  ('Operations', 'OPS'),
  ('Human Resources', 'HR'),
  ('Finance', 'FIN'),
  ('Marketing', 'MKT')
ON CONFLICT (code) DO NOTHING;

-- Insert default thrust areas
INSERT INTO thrust_areas (name, description, color) VALUES
  ('Revenue Growth', 'Goals related to revenue, sales, and business growth', '#10B981'),
  ('Operational Excellence', 'Process improvement, efficiency, and quality goals', '#3B82F6'),
  ('Customer Experience', 'Customer satisfaction, NPS, and service quality', '#F59E0B'),
  ('Innovation & Technology', 'Digital transformation, R&D, and tech adoption', '#8B5CF6'),
  ('People & Culture', 'Employee engagement, talent development, and culture', '#EC4899'),
  ('Risk & Compliance', 'Regulatory compliance, risk management, and safety', '#EF4444'),
  ('Cost Optimization', 'Cost reduction, budgeting, and financial efficiency', '#6366F1'),
  ('Strategic Initiatives', 'Cross-functional strategic projects and OKRs', '#14B8A6')
ON CONFLICT DO NOTHING;

-- Insert active goal cycle
INSERT INTO goal_cycles (name, year, phase1_start, phase1_end, q1_start, q1_end, q2_start, q2_end, q3_start, q3_end, q4_start, q4_end, is_active)
VALUES (
  'FY 2025-26', 2025,
  '2025-05-01', '2025-06-30',
  '2025-07-01', '2025-09-30',
  '2025-10-01', '2025-12-31',
  '2026-01-01', '2026-03-31',
  '2026-03-01', '2026-04-30',
  true
)
ON CONFLICT DO NOTHING;

-- Insert default escalation rules
INSERT INTO escalation_rules (name, trigger_type, trigger_days, escalate_to, is_active) VALUES
  ('Goal Submission Overdue', 'goal_not_submitted', 7, 'manager', true),
  ('Manager Approval Delayed', 'approval_pending', 5, 'admin', true),
  ('Q1 Check-in Overdue', 'checkin_not_submitted', 10, 'manager', true),
  ('Q2 Check-in Overdue', 'checkin_not_submitted', 10, 'manager', true)
ON CONFLICT DO NOTHING;
