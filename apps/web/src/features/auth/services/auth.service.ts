import type { User } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase";

import type {
  AuthUser,
  LoginCredentials,
  RegisterCredentials,
} from "../types/auth.types";

// Convert a Supabase user into our application's AuthUser type.
function formatUser(user: User): AuthUser {
  return {
    id: user.id,
    email: user.email ?? "",
    fullName:
      user.user_metadata?.full_name ??
      user.user_metadata?.fullName ??
      undefined,
  };
}

// Register a new user.
export async function register(
  credentials: RegisterCredentials,
): Promise<boolean> {
  const { data, error } = await supabase.auth.signUp({
    email: credentials.email,
    password: credentials.password,
    options: {
      data: {
        full_name: credentials.fullName,
      },
      emailRedirectTo: `${window.location.origin}/login`,
    },
  });

  if (error) {
    throw error;
  }

  // Return true if the user is signed in immediately.
  // Return false if email confirmation is required.
  return Boolean(data.session);
}

// Log in an existing user.
export async function login(credentials: LoginCredentials): Promise<AuthUser> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: credentials.email,
    password: credentials.password,
  });

  if (error) {
    throw error;
  }

  if (!data.user) {
    throw new Error("Login failed. User information was not returned.");
  }

  return formatUser(data.user);
}

// Send a password recovery email.
export async function resetPassword(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });

  if (error) {
    throw error;
  }
}

// Update the password after the recovery link establishes a session.
export async function updatePassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({
    password,
  });

  if (error) {
    throw error;
  }
}

// Log out the current user.
export async function logout(): Promise<void> {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}

// Restore the current authenticated user.
export async function getCurrentUser(): Promise<AuthUser | null> {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  return data.session?.user ? formatUser(data.session.user) : null;
}

// Listen for login, logout, and session changes.
export function onAuthStateChange(callback: (user: AuthUser | null) => void) {
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ? formatUser(session.user) : null);
  });

  return () => subscription.unsubscribe();
}
