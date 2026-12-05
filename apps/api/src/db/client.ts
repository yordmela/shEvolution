
import { createClient } from "@supabase/supabase-js";
import { config } from "../config.js";

/**
 * One server-side Supabase client. The service role key is required for the
 * evidence API because it writes private Storage objects and calls the
 * custody RPC; ownership is always enforced from the verified JWT in routes.
 */
const serverKey =
  config.supabase.serviceRoleKey || config.supabase.anonKey;

export const supabase =
  config.supabase.url && serverKey
    ? createClient(config.supabase.url, serverKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      })
    : null;
