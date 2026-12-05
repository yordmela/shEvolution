import { supabase } from "../../../lib/supabase";

export type UserProfile = {
  id: string;
  alias: string | null;
  lang: string;
  auto_delete_hours: number;
  auto_delete_enabled: boolean;
  require_export_consent: boolean;
};

const DEFAULT_RETENTION_HOURS = 24;
const DEFAULT_AUTO_DELETE_ENABLED = true;
const DEFAULT_EXPORT_CONSENT = true;

const ALLOWED_RETENTION_HOURS = [24, 48, 72, 168];

const PROFILE_FIELDS =
  "id, alias, lang, auto_delete_hours, auto_delete_enabled, require_export_consent";

export async function getMyProfile(): Promise<UserProfile> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!user) {
    throw new Error("You must be signed in to load your privacy settings.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_FIELDS)
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw error;

  if (data) return data;

  const { data: newProfile, error: insertError } = await supabase
    .from("profiles")
    .insert({
      id: user.id,
      alias:
        user.user_metadata?.full_name ?? user.user_metadata?.fullName ?? null,
      auto_delete_hours: DEFAULT_RETENTION_HOURS,
      auto_delete_enabled: DEFAULT_AUTO_DELETE_ENABLED,
      require_export_consent: DEFAULT_EXPORT_CONSENT,
    })
    .select(PROFILE_FIELDS)
    .single();

  if (insertError) throw insertError;

  return newProfile;
}

export async function updateMyRetentionHours(
  hours: number,
): Promise<UserProfile> {
  if (!ALLOWED_RETENTION_HOURS.includes(hours)) {
    throw new Error("Invalid retention period.");
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!user) {
    throw new Error("You must be signed in to update privacy settings.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ auto_delete_hours: hours })
    .eq("id", user.id)
    .select(PROFILE_FIELDS)
    .single();

  if (error) throw error;

  return data;
}

export async function updateMyAutoDeleteEnabled(
  enabled: boolean,
): Promise<UserProfile> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!user) {
    throw new Error("You must be signed in to update privacy settings.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ auto_delete_enabled: enabled })
    .eq("id", user.id)
    .select(PROFILE_FIELDS)
    .single();

  if (error) throw error;

  return data;
}

export async function updateMyExportConsent(
  required: boolean,
): Promise<UserProfile> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!user) {
    throw new Error("You must be signed in to update privacy settings.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ require_export_consent: required })
    .eq("id", user.id)
    .select(PROFILE_FIELDS)
    .single();

  if (error) throw error;

  return data;
}
