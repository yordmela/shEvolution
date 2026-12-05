import { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import { config } from "../config.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";

export const privacyRouter = Router();

privacyRouter.post(
  "/privacy/export",
  requireAuth,
  async (req: AuthedRequest, res, next) => {
    try {
      const { categories, confirmed } = req.body ?? {};

      if (!Array.isArray(categories) || !categories.includes("profile")) {
        return res.status(400).json({
          error: "Select the profile category to export.",
        });
      }

      // This first version supports profile data only.
      if (categories.some((category: unknown) => category !== "profile")) {
        return res.status(400).json({
          error:
            "One or more selected export categories are not available yet.",
        });
      }

      if (!config.supabase.url || !config.supabase.anonKey) {
        return res.status(503).json({
          error: "The export service is not configured.",
        });
      }

      const authorization = req.headers.authorization;

      if (!authorization || !req.user?.id) {
        return res.status(401).json({
          error: "Authentication is required.",
        });
      }

      // Use the signed-in user's token so Supabase RLS applies.
      const userClient = createClient(
        config.supabase.url,
        config.supabase.anonKey,
        {
          global: {
            headers: { Authorization: authorization },
          },
          auth: {
            autoRefreshToken: false,
            persistSession: false,
          },
        },
      );

      const { data: profile, error } = await userClient
        .from("profiles")
        .select(
          "id, alias, lang, auto_delete_hours, auto_delete_enabled, require_export_consent, created_at",
        )
        .eq("id", req.user.id)
        .maybeSingle();

      if (error) throw error;

      if (!profile) {
        return res.status(404).json({
          error: "Your profile could not be found.",
        });
      }

      if (profile.require_export_consent && confirmed !== true) {
        return res.status(403).json({
          error: "Please confirm your consent before exporting your data.",
        });
      }

      const exportData = {
        exportVersion: 1,
        exportedAt: new Date().toISOString(),
        categories: ["profile"],
        account: {
          id: req.user.id,
          email: req.user.email ?? null,
        },
        profile,
        unavailableCategories: ["evidence", "contacts", "chats"],
      };

      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="biruh-enat-data-export.json"',
      );

      return res.status(200).json(exportData);
    } catch (error) {
      return next(error);
    }
  },
);
