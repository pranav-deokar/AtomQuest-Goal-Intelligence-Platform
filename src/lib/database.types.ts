export type UserRole = 'employee' | 'manager' | 'admin';
export type GoalStatus = 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'rework';
export type UomType = 'numeric_min' | 'numeric_max' | 'timeline' | 'zero_based';
export type ProgressStatus = 'not_started' | 'on_track' | 'at_risk' | 'completed' | 'missed';
export type CheckinPeriod = 'q1' | 'q2' | 'q3' | 'q4_annual';
export type AuditAction = 'created' | 'updated' | 'deleted' | 'approved' | 'rejected' | 'locked' | 'unlocked' | 'submitted' | 'returned' | 'checkin_submitted' | 'checkin_approved';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  department_id: string | null;
  manager_id: string | null;
  employee_id: string | null;
  designation: string | null;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  department?: Department;
  manager?: Profile;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  head_user_id: string | null;
  created_at: string;
}

export interface ThrustArea {
  id: string;
  name: string;
  description: string;
  color: string;
  is_active: boolean;
  created_at: string;
}

export interface GoalCycle {
  id: string;
  name: string;
  year: number;
  phase1_start: string;
  phase1_end: string;
  q1_start: string | null;
  q1_end: string | null;
  q2_start: string | null;
  q2_end: string | null;
  q3_start: string | null;
  q3_end: string | null;
  q4_start: string | null;
  q4_end: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Goal {
  id: string;
  employee_id: string;
  manager_id: string | null;
  cycle_id: string;
  thrust_area_id: string | null;
  title: string;
  description: string;
  uom: UomType;
  target_value: number | null;
  target_date: string | null;
  weightage: number;
  status: GoalStatus;
  is_locked: boolean;
  is_shared: boolean;
  shared_by: string | null;
  parent_goal_id: string | null;
  manager_notes: string;
  rejection_reason: string;
  created_at: string;
  updated_at: string;
  employee?: Profile;
  manager?: Profile;
  thrust_area?: ThrustArea;
  cycle?: GoalCycle;
  checkins?: GoalCheckin[];
}

export interface GoalCheckin {
  id: string;
  goal_id: string;
  employee_id: string;
  period: CheckinPeriod;
  cycle_id: string;
  planned_value: number | null;
  actual_value: number | null;
  completion_date: string | null;
  progress_status: ProgressStatus;
  computed_progress: number | null;
  employee_notes: string;
  is_submitted: boolean;
  is_approved: boolean;
  submitted_at: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
  goal?: Goal;
  comments?: CheckinComment[];
}

export interface CheckinComment {
  id: string;
  checkin_id: string;
  author_id: string;
  comment: string;
  created_at: string;
  author?: Profile;
}

export interface AuditLog {
  id: string;
  entity_type: string;
  entity_id: string;
  action: AuditAction;
  actor_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  description: string;
  ip_address: string | null;
  created_at: string;
  actor?: Profile;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  link: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface EscalationRule {
  id: string;
  name: string;
  trigger_type: string;
  trigger_days: number;
  escalate_to: string;
  is_active: boolean;
  created_at: string;
}

export interface EscalationLog {
  id: string;
  rule_id: string | null;
  employee_id: string | null;
  manager_id: string | null;
  escalated_to: string | null;
  reason: string;
  status: string;
  resolved_at: string | null;
  created_at: string;
}

// Supabase Database type shape (simplified for use with createClient)
export interface Database {
  public: {
    Tables: {
      profiles: { Row: Profile; Insert: Partial<Profile>; Update: Partial<Profile> };
      departments: { Row: Department; Insert: Partial<Department>; Update: Partial<Department> };
      thrust_areas: { Row: ThrustArea; Insert: Partial<ThrustArea>; Update: Partial<ThrustArea> };
      goal_cycles: { Row: GoalCycle; Insert: Partial<GoalCycle>; Update: Partial<GoalCycle> };
      goals: { Row: Goal; Insert: Partial<Goal>; Update: Partial<Goal> };
      goal_checkins: { Row: GoalCheckin; Insert: Partial<GoalCheckin>; Update: Partial<GoalCheckin> };
      checkin_comments: { Row: CheckinComment; Insert: Partial<CheckinComment>; Update: Partial<CheckinComment> };
      audit_logs: { Row: AuditLog; Insert: Partial<AuditLog>; Update: Partial<AuditLog> };
      notifications: { Row: Notification; Insert: Partial<Notification>; Update: Partial<Notification> };
      escalation_rules: { Row: EscalationRule; Insert: Partial<EscalationRule>; Update: Partial<EscalationRule> };
      escalation_logs: { Row: EscalationLog; Insert: Partial<EscalationLog>; Update: Partial<EscalationLog> };
    };
    Functions: Record<string, unknown>;
    Enums: Record<string, unknown>;
  };
}
