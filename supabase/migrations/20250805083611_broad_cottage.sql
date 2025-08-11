/*
  # Add username uniqueness validation

  1. Database Functions
    - `check_username_availability` - Check if username is available
    - `validate_username_format` - Validate username format rules

  2. Security
    - Functions are accessible to authenticated users
    - Proper input validation and sanitization

  3. Features
    - Real-time username availability checking
    - Format validation (3-30 chars, alphanumeric + underscore)
    - Case-insensitive uniqueness checking
*/

-- Function to check if a username is available
CREATE OR REPLACE FUNCTION check_username_availability(username_to_check text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  is_available boolean := false;
  current_user_id uuid;
  existing_user_id uuid;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  -- Validate input
  IF username_to_check IS NULL OR trim(username_to_check) = '' THEN
    RETURN json_build_object(
      'available', false,
      'error', 'Username cannot be empty'
    );
  END IF;
  
  -- Clean and validate username format
  username_to_check := lower(trim(username_to_check));
  
  -- Check length
  IF length(username_to_check) < 3 THEN
    RETURN json_build_object(
      'available', false,
      'error', 'Username must be at least 3 characters'
    );
  END IF;
  
  IF length(username_to_check) > 30 THEN
    RETURN json_build_object(
      'available', false,
      'error', 'Username must be 30 characters or less'
    );
  END IF;
  
  -- Check format (only letters, numbers, underscores)
  IF username_to_check !~ '^[a-z0-9_]+$' THEN
    RETURN json_build_object(
      'available', false,
      'error', 'Username can only contain letters, numbers, and underscores'
    );
  END IF;
  
  -- Check if username exists (case-insensitive)
  SELECT id INTO existing_user_id
  FROM profiles
  WHERE lower(username) = username_to_check
  LIMIT 1;
  
  -- If no existing user found, username is available
  IF existing_user_id IS NULL THEN
    is_available := true;
  -- If existing user is the current user, it's available for them
  ELSIF existing_user_id = current_user_id THEN
    is_available := true;
  ELSE
    is_available := false;
  END IF;
  
  RETURN json_build_object(
    'available', is_available,
    'username', username_to_check,
    'error', CASE 
      WHEN is_available THEN null 
      ELSE 'Username is already taken' 
    END
  );
END;
$$;

-- Function to validate username format only (without checking availability)
CREATE OR REPLACE FUNCTION validate_username_format(username_to_validate text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Validate input
  IF username_to_validate IS NULL OR trim(username_to_validate) = '' THEN
    RETURN json_build_object(
      'valid', false,
      'error', 'Username cannot be empty'
    );
  END IF;
  
  -- Clean username
  username_to_validate := lower(trim(username_to_validate));
  
  -- Check length
  IF length(username_to_validate) < 3 THEN
    RETURN json_build_object(
      'valid', false,
      'error', 'Username must be at least 3 characters'
    );
  END IF;
  
  IF length(username_to_validate) > 30 THEN
    RETURN json_build_object(
      'valid', false,
      'error', 'Username must be 30 characters or less'
    );
  END IF;
  
  -- Check format (only letters, numbers, underscores)
  IF username_to_validate !~ '^[a-z0-9_]+$' THEN
    RETURN json_build_object(
      'valid', false,
      'error', 'Username can only contain letters, numbers, and underscores'
    );
  END IF;
  
  RETURN json_build_object(
    'valid', true,
    'username', username_to_validate,
    'error', null
  );
END;
$$;

-- Grant execute permissions to authenticated users
GRANT EXECUTE ON FUNCTION check_username_availability(text) TO authenticated;
GRANT EXECUTE ON FUNCTION validate_username_format(text) TO authenticated;
GRANT EXECUTE ON FUNCTION check_username_availability(text) TO anon;
GRANT EXECUTE ON FUNCTION validate_username_format(text) TO anon;