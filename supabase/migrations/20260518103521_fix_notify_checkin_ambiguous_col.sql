/*
  # Fix notify_checkin_submission trigger function

  ## Overview
  Fixes ambiguous column reference in the notify_checkin_submission() function
  where "manager_id" could refer to either the goals table or profiles table.
  Now uses explicit table alias to disambiguate.
*/

CREATE OR REPLACE FUNCTION public.notify_checkin_submission()
RETURNS TRIGGER AS $$
DECLARE
  goal_title text;
  emp_name text;
  v_manager_id uuid;
  period_label text;
BEGIN
  IF (TG_OP = 'INSERT' AND NEW.is_submitted = true) OR (TG_OP = 'UPDATE' AND OLD.is_submitted = false AND NEW.is_submitted = true) THEN
    SELECT g.title, g.manager_id INTO goal_title, v_manager_id FROM goals g WHERE g.id = NEW.goal_id;
    SELECT p.full_name INTO emp_name FROM profiles p WHERE p.id = NEW.employee_id;

    period_label := CASE NEW.period
      WHEN 'q1' THEN 'Q1'
      WHEN 'q2' THEN 'Q2'
      WHEN 'q3' THEN 'Q3'
      WHEN 'q4_annual' THEN 'Q4/Annual'
    END;

    IF v_manager_id IS NOT NULL THEN
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (
        v_manager_id,
        'Check-in Submitted',
        emp_name || ' submitted a ' || period_label || ' check-in for "' || goal_title || '".',
        'info'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
