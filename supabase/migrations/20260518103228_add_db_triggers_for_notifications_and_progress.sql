/*
  # Add Database Triggers for Notifications and Progress Computation

  ## Overview
  Adds automatic database triggers that:
  1. Auto-create notifications when goal status changes (approved, rejected, rework)
  2. Auto-compute progress when check-ins are inserted or updated
  3. Auto-create notifications when check-ins are submitted
  4. Auto-create escalation logs when conditions are met

  ## New Functions
  - `notify_goal_status_change()` — Trigger on goals table for status changes
  - `compute_checkin_progress()` — Trigger on goal_checkins to auto-compute progress
  - `check_escalation_conditions()` — Trigger-based escalation checking

  ## Security
  All functions run as SECURITY DEFINER to allow system-level operations.
  Notifications are inserted regardless of the calling user's role.
*/

-- ========================================
-- 1. Auto-notify on goal status changes
-- ========================================
CREATE OR REPLACE FUNCTION public.notify_goal_status_change()
RETURNS TRIGGER AS $$
DECLARE
  status_msg text;
  notif_type text;
BEGIN
  -- Only fire when status actually changes
  IF OLD.status = NEW.status THEN RETURN NEW; END IF;

  status_msg := CASE NEW.status
    WHEN 'approved' THEN 'Your goal "' || NEW.title || '" has been approved and locked.'
    WHEN 'rejected' THEN 'Your goal "' || NEW.title || '" has been rejected.'
    WHEN 'rework' THEN 'Your goal "' || NEW.title || '" needs revision.'
    WHEN 'submitted' THEN 'A goal has been submitted for your review.'
    WHEN 'under_review' THEN 'Your goal "' || NEW.title || '" is now under review.'
    ELSE 'Goal status updated to ' || NEW.status
  END;

  notif_type := CASE NEW.status
    WHEN 'approved' THEN 'success'
    WHEN 'rejected' THEN 'error'
    WHEN 'rework' THEN 'warning'
    ELSE 'info'
  END;

  -- Notify the employee about their goal status change
  IF NEW.status IN ('approved', 'rejected', 'rework', 'under_review') THEN
    INSERT INTO notifications (user_id, title, message, type)
    VALUES (
      NEW.employee_id,
      'Goal ' || CASE NEW.status WHEN 'approved' THEN 'Approved' WHEN 'rejected' THEN 'Rejected' WHEN 'rework' THEN 'Returned for Rework' WHEN 'under_review' THEN 'Under Review' END,
      status_msg,
      notif_type
    );
  END IF;

  -- Notify the manager when a goal is submitted
  IF NEW.status IN ('submitted') AND NEW.manager_id IS NOT NULL THEN
    INSERT INTO notifications (user_id, title, message, type)
    VALUES (
      NEW.manager_id,
      'New Goal Submission',
      (SELECT full_name FROM profiles WHERE id = NEW.employee_id) || ' has submitted a goal for your review: "' || NEW.title || '"',
      'info'
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if any and create new
DROP TRIGGER IF EXISTS on_goal_status_change ON goals;
CREATE TRIGGER on_goal_status_change
  AFTER UPDATE OF status ON goals
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_goal_status_change();

-- ========================================
-- 2. Auto-compute progress on check-in insert/update
-- ========================================
CREATE OR REPLACE FUNCTION public.compute_checkin_progress()
RETURNS TRIGGER AS $$
DECLARE
  goal_uom uom_type;
  goal_target numeric;
  goal_target_date date;
BEGIN
  -- Fetch goal details for computation
  SELECT uom, target_value, target_date INTO goal_uom, goal_target, goal_target_date
  FROM goals WHERE id = NEW.goal_id;

  -- Compute progress
  NEW.computed_progress := compute_goal_progress(
    goal_uom,
    goal_target,
    NEW.actual_value,
    goal_target_date,
    NEW.completion_date
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_checkin_compute_progress ON goal_checkins;
CREATE TRIGGER on_checkin_compute_progress
  BEFORE INSERT OR UPDATE OF actual_value, completion_date ON goal_checkins
  FOR EACH ROW
  EXECUTE FUNCTION public.compute_checkin_progress();

-- ========================================
-- 3. Auto-notify manager on check-in submission
-- ========================================
CREATE OR REPLACE FUNCTION public.notify_checkin_submission()
RETURNS TRIGGER AS $$
DECLARE
  goal_title text;
  emp_name text;
  manager_id uuid;
  period_label text;
BEGIN
  -- Only notify when check-in is being submitted (is_submitted changes to true or is inserted as submitted)
  IF (TG_OP = 'INSERT' AND NEW.is_submitted = true) OR (TG_OP = 'UPDATE' AND OLD.is_submitted = false AND NEW.is_submitted = true) THEN
    SELECT title, manager_id INTO goal_title, manager_id FROM goals WHERE id = NEW.goal_id;
    SELECT full_name INTO emp_name FROM profiles WHERE id = NEW.employee_id;

    period_label := CASE NEW.period
      WHEN 'q1' THEN 'Q1'
      WHEN 'q2' THEN 'Q2'
      WHEN 'q3' THEN 'Q3'
      WHEN 'q4_annual' THEN 'Q4/Annual'
    END;

    IF manager_id IS NOT NULL THEN
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (
        manager_id,
        'Check-in Submitted',
        emp_name || ' submitted a ' || period_label || ' check-in for "' || goal_title || '".',
        'info'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_checkin_notify_manager ON goal_checkins;
CREATE TRIGGER on_checkin_notify_manager
  AFTER INSERT OR UPDATE OF is_submitted ON goal_checkins
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_checkin_submission();

-- ========================================
-- 4. Escalation checking function
-- ========================================
CREATE OR REPLACE FUNCTION public.check_escalation_conditions()
RETURNS void AS $$
DECLARE
  rule RECORD;
  emp RECORD;
  goal RECORD;
  escalate_to_id uuid;
  reason_text text;
BEGIN
  FOR rule IN SELECT * FROM escalation_rules WHERE is_active = true LOOP
    -- Goal Submission Overdue: employees who haven't submitted all goals
    IF rule.trigger_type = 'goal_not_submitted' THEN
      FOR emp IN
        SELECT p.id, p.full_name, p.manager_id
        FROM profiles p
        WHERE p.role = 'employee' AND p.is_active = true
        AND NOT EXISTS (
          SELECT 1 FROM goals g
          WHERE g.employee_id = p.id
          AND g.status IN ('submitted', 'under_review', 'approved')
          AND g.created_at < now() - (rule.trigger_days || ' days')::interval
        )
        AND EXISTS (
          SELECT 1 FROM goals g
          WHERE g.employee_id = p.id
          AND g.status = 'draft'
          AND g.created_at < now() - (rule.trigger_days || ' days')::interval
        )
        AND NOT EXISTS (
          SELECT 1 FROM escalation_logs el
          WHERE el.employee_id = p.id
          AND el.rule_id = rule.id
          AND el.status = 'open'
        )
      LOOP
        -- Determine escalation target
        IF rule.escalate_to = 'manager' AND emp.manager_id IS NOT NULL THEN
          escalate_to_id := emp.manager_id;
        ELSE
          -- Escalate to admin (first admin found)
          SELECT id INTO escalate_to_id FROM profiles WHERE role = 'admin' AND is_active = true LIMIT 1;
        END IF;

        reason_text := emp.full_name || ' has draft goals older than ' || rule.trigger_days || ' days without submission.';

        INSERT INTO escalation_logs (rule_id, employee_id, manager_id, escalated_to, reason, status)
        VALUES (rule.id, emp.id, emp.manager_id, escalate_to_id, reason_text, 'open');

        -- Notify the escalation target
        INSERT INTO notifications (user_id, title, message, type)
        VALUES (escalate_to_id, 'Escalation: Goal Submission Overdue', reason_text, 'warning');
      END LOOP;
    END IF;

    -- Approval Pending: goals stuck in submitted/under_review
    IF rule.trigger_type = 'approval_pending' THEN
      FOR goal IN
        SELECT g.id, g.title, g.employee_id, g.manager_id
        FROM goals g
        WHERE g.status IN ('submitted', 'under_review')
        AND g.updated_at < now() - (rule.trigger_days || ' days')::interval
        AND NOT EXISTS (
          SELECT 1 FROM escalation_logs el
          WHERE el.entity_id IS NOT NULL OR (el.employee_id = g.employee_id AND el.rule_id = rule.id AND el.status = 'open')
        )
      LOOP
        IF rule.escalate_to = 'admin' THEN
          SELECT id INTO escalate_to_id FROM profiles WHERE role = 'admin' AND is_active = true LIMIT 1;
        ELSIF goal.manager_id IS NOT NULL THEN
          escalate_to_id := goal.manager_id;
        END IF;

        reason_text := 'Goal "' || goal.title || '" has been pending approval for over ' || rule.trigger_days || ' days.';

        INSERT INTO escalation_logs (rule_id, employee_id, manager_id, escalated_to, reason, status)
        VALUES (rule.id, goal.employee_id, goal.manager_id, escalate_to_id, reason_text, 'open');

        IF escalate_to_id IS NOT NULL THEN
          INSERT INTO notifications (user_id, title, message, type)
          VALUES (escalate_to_id, 'Escalation: Approval Delayed', reason_text, 'warning');
        END IF;
      END LOOP;
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ========================================
-- 5. Backfill computed_progress for existing check-ins
-- ========================================
UPDATE goal_checkins gc
SET computed_progress = compute_goal_progress(
  g.uom,
  g.target_value,
  gc.actual_value,
  g.target_date,
  gc.completion_date
)
FROM goals g
WHERE g.id = gc.goal_id
AND gc.computed_progress IS NULL;
