/*
  # Add Shared Goal Sync Trigger

  ## Overview
  When a check-in is submitted for a shared goal that has linked goals
  (via shared_goal_links or parent_goal_id), the actual_value and
  computed_progress are automatically synced to all linked goals' check-ins.

  ## New Functions
  - `sync_shared_goal_checkin()` — After a check-in is inserted/updated for a
    shared goal, creates or updates matching check-ins for all linked goals.

  ## Security
  Runs as SECURITY DEFINER to allow cross-employee goal updates.
*/

CREATE OR REPLACE FUNCTION public.sync_shared_goal_checkin()
RETURNS TRIGGER AS $$
DECLARE
  linked_goal RECORD;
  linked_checkin RECORD;
  cycle_id uuid;
BEGIN
  -- Only sync for goals that are shared (have a parent_goal_id or are the source of shared_goal_links)
  -- Check if this goal is a linked copy (has parent_goal_id)
  IF EXISTS (SELECT 1 FROM goals WHERE id = NEW.goal_id AND parent_goal_id IS NOT NULL) THEN
    -- This is a linked goal - sync UP to the parent
    UPDATE goal_checkins
    SET actual_value = NEW.actual_value,
        planned_value = NEW.planned_value,
        completion_date = NEW.completion_date,
        progress_status = NEW.progress_status,
        computed_progress = NEW.computed_progress,
        employee_notes = NEW.employee_notes
    WHERE goal_id = (SELECT parent_goal_id FROM goals WHERE id = NEW.goal_id)
      AND period = NEW.period
      AND cycle_id = NEW.cycle_id;
    
    -- If parent doesn't have a check-in for this period, create one
    IF NOT FOUND THEN
      SELECT cycle_id INTO cycle_id FROM goals WHERE id = (SELECT parent_goal_id FROM goals WHERE id = NEW.goal_id);
      INSERT INTO goal_checkins (goal_id, employee_id, period, cycle_id, planned_value, actual_value, completion_date, progress_status, computed_progress, employee_notes, is_submitted, submitted_at)
      SELECT 
        g.id,
        g.employee_id,
        NEW.period,
        NEW.cycle_id,
        NEW.planned_value,
        NEW.actual_value,
        NEW.completion_date,
        NEW.progress_status,
        NEW.computed_progress,
        NEW.employee_notes,
        NEW.is_submitted,
        NEW.submitted_at
      FROM goals g
      WHERE g.id = (SELECT parent_goal_id FROM goals WHERE id = NEW.goal_id);
    END IF;
  END IF;

  -- Check if this goal is a source for shared_goal_links - sync DOWN to all linked goals
  FOR linked_goal IN
    SELECT g.id, g.employee_id
    FROM shared_goal_links sgl
    JOIN goals g ON g.id = sgl.target_goal_id
    WHERE sgl.source_goal_id = NEW.goal_id
  LOOP
    -- Update existing check-in or insert new one for linked goal
    UPDATE goal_checkins
    SET actual_value = NEW.actual_value,
        planned_value = NEW.planned_value,
        completion_date = NEW.completion_date,
        progress_status = NEW.progress_status,
        computed_progress = NEW.computed_progress,
        employee_notes = NEW.employee_notes
    WHERE goal_id = linked_goal.id
      AND period = NEW.period
      AND cycle_id = NEW.cycle_id;

    IF NOT FOUND THEN
      INSERT INTO goal_checkins (goal_id, employee_id, period, cycle_id, planned_value, actual_value, completion_date, progress_status, computed_progress, employee_notes, is_submitted, submitted_at)
      VALUES (
        linked_goal.id,
        linked_goal.employee_id,
        NEW.period,
        NEW.cycle_id,
        NEW.planned_value,
        NEW.actual_value,
        NEW.completion_date,
        NEW.progress_status,
        NEW.computed_progress,
        NEW.employee_notes,
        NEW.is_submitted,
        NEW.submitted_at
      );
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_checkin_sync_shared ON goal_checkins;
CREATE TRIGGER on_checkin_sync_shared
  AFTER INSERT OR UPDATE OF actual_value, planned_value, completion_date, progress_status ON goal_checkins
  FOR EACH ROW
  WHEN (NEW.is_submitted = true)
  EXECUTE FUNCTION public.sync_shared_goal_checkin();
