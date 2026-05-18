/*
  # Seed Additional Demo Data

  Adds goals for Priya Sharma and David Kim, more goals for Sarah Mitchell,
  and sample notifications for all users.
*/

DO $$
DECLARE
  priya_id uuid := 'a0000000-0000-0000-0000-000000000004';
  david_id uuid := 'a0000000-0000-0000-0000-000000000005';
  sarah_id uuid := 'a0000000-0000-0000-0000-000000000002';
  alex_id uuid := 'a0000000-0000-0000-0000-000000000001';
  v_cycle_id uuid;
  ta_revenue uuid;
  ta_ops uuid;
  ta_customer uuid;
  ta_innovation uuid;
  ta_people uuid;
  ta_risk uuid;
  ta_strategic uuid;
  g_id uuid;
BEGIN
  SELECT id INTO v_cycle_id FROM goal_cycles WHERE is_active = true LIMIT 1;
  SELECT id INTO ta_revenue FROM thrust_areas WHERE name = 'Revenue Growth' LIMIT 1;
  SELECT id INTO ta_ops FROM thrust_areas WHERE name = 'Operational Excellence' LIMIT 1;
  SELECT id INTO ta_customer FROM thrust_areas WHERE name = 'Customer Experience' LIMIT 1;
  SELECT id INTO ta_innovation FROM thrust_areas WHERE name = 'Innovation & Technology' LIMIT 1;
  SELECT id INTO ta_people FROM thrust_areas WHERE name = 'People & Culture' LIMIT 1;
  SELECT id INTO ta_risk FROM thrust_areas WHERE name = 'Risk & Compliance' LIMIT 1;
  SELECT id INTO ta_strategic FROM thrust_areas WHERE name = 'Strategic Initiatives' LIMIT 1;

  -- Priya Sharma's Goals
  INSERT INTO goals (id, employee_id, manager_id, cycle_id, thrust_area_id, title, description, uom, target_value, weightage, status, is_locked)
  VALUES
    (gen_random_uuid(), priya_id, sarah_id, v_cycle_id, ta_revenue,
     'Increase Quarterly Sales Revenue by 15%', 'Drive revenue growth through new client acquisition and upselling.', 'numeric_min', 1500000, 30, 'approved', true),
    (gen_random_uuid(), priya_id, sarah_id, v_cycle_id, ta_customer,
     'Achieve NPS Score of 85+', 'Improve customer satisfaction through proactive support.', 'numeric_min', 85, 25, 'approved', true),
    (gen_random_uuid(), priya_id, sarah_id, v_cycle_id, ta_ops,
     'Reduce Customer Onboarding Time to Under 5 Days', 'Streamline onboarding to reduce time-to-value.', 'numeric_max', 5, 25, 'approved', true),
    (gen_random_uuid(), priya_id, sarah_id, v_cycle_id, ta_people,
     'Complete 3 Sales Training Certifications', 'Earn certifications in advanced selling, negotiation, and CRM analytics.', 'numeric_min', 3, 20, 'approved', true);

  -- Priya's Q1 check-ins
  SELECT id INTO g_id FROM goals WHERE employee_id = priya_id AND title LIKE '%Sales Revenue%';
  INSERT INTO goal_checkins (goal_id, employee_id, period, cycle_id, planned_value, actual_value, progress_status, computed_progress, employee_notes, is_submitted, submitted_at)
  VALUES (g_id, priya_id, 'q1', v_cycle_id, 375000, 320000, 'on_track', 21.33, 'Strong pipeline, some deals pushed to Q2.', true, now() - interval '2 days');

  SELECT id INTO g_id FROM goals WHERE employee_id = priya_id AND title LIKE '%NPS%';
  INSERT INTO goal_checkins (goal_id, employee_id, period, cycle_id, planned_value, actual_value, progress_status, computed_progress, employee_notes, is_submitted, submitted_at)
  VALUES (g_id, priya_id, 'q1', v_cycle_id, 80, 78, 'on_track', 91.76, 'NPS improving steadily.', true, now() - interval '2 days');

  SELECT id INTO g_id FROM goals WHERE employee_id = priya_id AND title LIKE '%Onboarding%';
  INSERT INTO goal_checkins (goal_id, employee_id, period, cycle_id, planned_value, actual_value, progress_status, computed_progress, employee_notes, is_submitted, submitted_at)
  VALUES (g_id, priya_id, 'q1', v_cycle_id, 7, 6, 'on_track', 83.33, 'Process improvements showing results.', true, now() - interval '2 days');

  SELECT id INTO g_id FROM goals WHERE employee_id = priya_id AND title LIKE '%Training%';
  INSERT INTO goal_checkins (goal_id, employee_id, period, cycle_id, planned_value, actual_value, progress_status, computed_progress, employee_notes, is_submitted, submitted_at)
  VALUES (g_id, priya_id, 'q1', v_cycle_id, 1, 1, 'on_track', 33.33, 'Completed advanced selling certification.', true, now() - interval '2 days');

  -- David Kim's Goals
  INSERT INTO goals (id, employee_id, manager_id, cycle_id, thrust_area_id, title, description, uom, target_value, weightage, status, is_locked)
  VALUES
    (gen_random_uuid(), david_id, sarah_id, v_cycle_id, ta_innovation,
     'Deploy 2 AI-Powered Product Features', 'Ship two AI/ML features: smart recommendations and automated tagging.', 'numeric_min', 2, 30, 'approved', true),
    (gen_random_uuid(), david_id, sarah_id, v_cycle_id, ta_ops,
     'Reduce API Latency to Under 200ms', 'Optimize API response times across all critical endpoints.', 'numeric_max', 200, 25, 'approved', true),
    (gen_random_uuid(), david_id, sarah_id, v_cycle_id, ta_risk,
     'Achieve Zero Data Breach Incidents', 'Maintain zero security incidents through proactive monitoring.', 'zero_based', NULL, 25, 'approved', true),
    (gen_random_uuid(), david_id, sarah_id, v_cycle_id, ta_strategic,
     'Complete Cloud Migration by Q3', 'Migrate remaining legacy services to cloud infrastructure.', 'timeline', NULL, 20, 'approved', true);

  -- David's Q1 check-ins
  SELECT id INTO g_id FROM goals WHERE employee_id = david_id AND title LIKE '%AI-Powered%';
  INSERT INTO goal_checkins (goal_id, employee_id, period, cycle_id, planned_value, actual_value, progress_status, computed_progress, employee_notes, is_submitted, submitted_at)
  VALUES (g_id, david_id, 'q1', v_cycle_id, 1, 1, 'on_track', 50, 'Smart recommendations feature shipped.', true, now() - interval '1 day');

  SELECT id INTO g_id FROM goals WHERE employee_id = david_id AND title LIKE '%Latency%';
  INSERT INTO goal_checkins (goal_id, employee_id, period, cycle_id, planned_value, actual_value, progress_status, computed_progress, employee_notes, is_submitted, submitted_at)
  VALUES (g_id, david_id, 'q1', v_cycle_id, 250, 220, 'on_track', 90.91, 'P95 latency down to 220ms.', true, now() - interval '1 day');

  SELECT id INTO g_id FROM goals WHERE employee_id = david_id AND title LIKE '%Zero Data%';
  INSERT INTO goal_checkins (goal_id, employee_id, period, cycle_id, planned_value, actual_value, progress_status, computed_progress, employee_notes, is_submitted, submitted_at)
  VALUES (g_id, david_id, 'q1', v_cycle_id, 0, 0, 'completed', 100, 'No security incidents in Q1.', true, now() - interval '1 day');

  SELECT id INTO g_id FROM goals WHERE employee_id = david_id AND title LIKE '%Cloud Migration%';
  INSERT INTO goal_checkins (goal_id, employee_id, period, cycle_id, planned_value, actual_value, progress_status, computed_progress, employee_notes, is_submitted, submitted_at)
  VALUES (g_id, david_id, 'q1', v_cycle_id, NULL, NULL, 'not_started', 0, 'Migration planning phase. Execution starts Q2.', true, now() - interval '1 day');

  -- Sarah Mitchell's Additional Goals
  INSERT INTO goals (id, employee_id, manager_id, cycle_id, thrust_area_id, title, description, uom, target_value, weightage, status, is_locked)
  VALUES
    (gen_random_uuid(), sarah_id, alex_id, v_cycle_id, ta_people,
     'Conduct 12 Team 1-on-1s Per Quarter', 'Ensure consistent coaching through quarterly 1-on-1 sessions.', 'numeric_min', 12, 30, 'approved', true),
    (gen_random_uuid(), sarah_id, alex_id, v_cycle_id, ta_ops,
     'Reduce Team Attrition to Under 10%', 'Improve retention through engagement initiatives.', 'numeric_max', 10, 30, 'approved', true),
    (gen_random_uuid(), sarah_id, alex_id, v_cycle_id, ta_strategic,
     'Launch 2 Cross-Team Strategic Initiatives', 'Drive collaboration between Engineering and Sales.', 'numeric_min', 2, 30, 'approved', true);

  -- Update Sarah's existing goal to approved
  UPDATE goals SET status = 'approved', is_locked = true WHERE employee_id = sarah_id AND status = 'submitted';

  -- Sample Notifications
  INSERT INTO notifications (user_id, title, message, type) VALUES
    (david_id, 'Welcome to AtomQuest', 'Your goals have been set up. Start by reviewing your goal sheet and submitting Q1 check-ins.', 'info'),
    (david_id, 'Q1 Check-in Period Open', 'The Q1 check-in window is now open. Submit your progress updates before the deadline.', 'info'),
    (priya_id, 'Welcome to AtomQuest', 'Your goals have been approved. You can now submit quarterly check-ins.', 'success'),
    (priya_id, 'Q1 Check-in Period Open', 'The Q1 check-in window is now open. Submit your progress updates before the deadline.', 'info'),
    (sarah_id, 'Team Goals Approved', 'All team member goals have been approved and locked for the current cycle.', 'success'),
    (alex_id, 'Organization Health Check', 'All departments are on track. 5 active employees with approved goals.', 'info');

END $$;
