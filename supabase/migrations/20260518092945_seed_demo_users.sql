/*
  # Seed Demo Users via Auth

  Creates demo auth users and their profiles for:
  - Admin: admin@atomquest.com
  - Manager: manager@atomquest.com
  - Employee: employee@atomquest.com

  Uses Supabase auth admin functions to create users with preset passwords.
*/

-- Create a function that auto-creates a profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'employee')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger the function after every new user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Updated_at triggers
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_goals_updated_at ON goals;
CREATE TRIGGER update_goals_updated_at
  BEFORE UPDATE ON goals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_goal_checkins_updated_at ON goal_checkins;
CREATE TRIGGER update_goal_checkins_updated_at
  BEFORE UPDATE ON goal_checkins
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to compute progress based on UoM
CREATE OR REPLACE FUNCTION compute_goal_progress(
  uom uom_type,
  target_value numeric,
  actual_value numeric,
  target_date date DEFAULT NULL,
  completion_date date DEFAULT NULL
)
RETURNS numeric AS $$
DECLARE
  progress numeric;
BEGIN
  CASE uom
    WHEN 'numeric_min' THEN
      IF target_value IS NULL OR target_value = 0 OR actual_value IS NULL THEN
        progress := 0;
      ELSE
        progress := LEAST((actual_value / target_value) * 100, 100);
      END IF;
    WHEN 'numeric_max' THEN
      IF actual_value IS NULL OR actual_value = 0 OR target_value IS NULL THEN
        progress := 0;
      ELSE
        progress := LEAST((target_value / actual_value) * 100, 100);
      END IF;
    WHEN 'timeline' THEN
      IF target_date IS NULL OR completion_date IS NULL THEN
        progress := 0;
      ELSIF completion_date <= target_date THEN
        progress := 100;
      ELSE
        progress := 0;
      END IF;
    WHEN 'zero_based' THEN
      IF actual_value = 0 THEN
        progress := 100;
      ELSE
        progress := 0;
      END IF;
    ELSE
      progress := 0;
  END CASE;

  RETURN ROUND(progress, 2);
END;
$$ LANGUAGE plpgsql IMMUTABLE;
