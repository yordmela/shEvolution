import { ApiRoutes, type ApiErrorBody } from "@biruh-enat/shared";
import { supabase } from "./supabase";

const API_BASE = import.meta.env.VITE_API_BASE ?? "/api";

// Custom API error class.
export class ApiError extends Error {
  code: string;
  details: unknown;
  status: number;

  constructor(status: number, body: ApiErrorBody["error"]) {
    super(body.message);
    this.status = status;
    this.code = body.code;
    this.details = body.details;
  }
}

// Normalize API errors into a consistent format.
function normalizeError(
  _status: number,
  payload: unknown,
  fallback: string,
): ApiErrorBody["error"] {
  if (payload && typeof payload === "object" && "error" in payload) {
    const err = (payload as { error: unknown }).error;

    if (typeof err === "string") {
      return { code: "INTERNAL", message: err, details: null };
    }

    if (err && typeof err === "object" && "message" in err) {
      const e = err as ApiErrorBody["error"];

      return {
        code: e.code || "INTERNAL",
        message: e.message || fallback,
        details: e.details ?? null,
      };
    }
  }

  return { code: "INTERNAL", message: fallback, details: null };
}

// Central API request function.
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);

  // Set JSON content type when sending a JSON body.
  if (
    !headers.has("Content-Type") &&
    init.body &&
    !(init.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }

  // Get the current Supabase session.
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  // Attach the user's Supabase access token.
  if (session?.access_token) {
    headers.set("Authorization", `Bearer ${session.access_token}`);
  } else {
    headers.delete("Authorization");
  }

  // Send the request to the backend.
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  // Handle unsuccessful responses.
  if (!res.ok) {
    let payload: unknown = null;

    try {
      payload = await res.json();
    } catch {
      /* ignore */
    }

    throw new ApiError(
      res.status,
      normalizeError(res.status, payload, res.statusText),
    );
  }

  // Handle responses without a body.
  if (res.status === 204) return undefined as T;

  // Handle JSON responses.
  const contentType = res.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    return res.json() as Promise<T>;
  }

  return res as unknown as T;
}

// Chat types.
export type ChatCitation = {
  instrument?: string;
  article?: string;
  url?: string;
};

export type ChatResponse = {
  reply: string;
  citations?: ChatCitation[];
  assistant?: string;
};

export type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

// Send a chat message.
export function postChat(body: { lang: string; messages: ChatMessage[] }) {
  return apiFetch<ChatResponse>(ApiRoutes.chat, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

// Evidence types.
export type EvidenceMeta = {
  id: string;
  fileName: string;
  mime: string;
  sha256: string;
  deviceTime?: string;
  receivedAt: string;
  sizeBytes?: number;
  source?: string;
};

// Get all evidence.
export function listEvidence() {
  return apiFetch<{ items: EvidenceMeta[] }>(ApiRoutes.evidence);
}

// Upload evidence.
export function uploadEvidence(fd: FormData) {
  return apiFetch<{ id: string; sha256: string; receivedAt: string }>(
    ApiRoutes.evidence,
    { method: "POST", body: fd },
  );
}

// Get an evidence file.
export function getEvidenceBlob(id: string) {
  return apiFetch<{
    id: string;
    sha256: string;
    mime: string;
    fileName: string;
    deviceTime?: string;
    receivedAt: string;
    salt: string;
    iv: string;
    ciphertextB64: string;
  }>(ApiRoutes.evidenceBlob(id));
}

// Generate an evidence summary.
export function postEvidenceSummary(body: {
  itemIds: string[];
  userNotes?: string;
  metadata: Array<Record<string, unknown>>;
}) {
  return apiFetch<{
    incident_summary?: string;
    applicable_provisions?: Array<{ instrument?: string; article?: string }>;
    error?: string;
  }>(ApiRoutes.evidenceSummary, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

// Evidence custody types and functions.
export function listCustody() {
  return apiFetch<{
    entries: Array<{
      evidenceId: string;
      ts: string;
      action: string;
      prevHash: string;
      entryHash: string;
    }>;
  }>(ApiRoutes.custody);
}

// Mark evidence as exported.
export function markEvidenceExported(itemIds: string[]) {
  return apiFetch(ApiRoutes.evidence + "/exported", {
    method: "POST",
    body: JSON.stringify({ itemIds }),
  });
}

// Gmail OAuth types.
export type GmailOAuthStatus = {
  configured: boolean;
  connected: boolean;
  demo: boolean;
  mode: "demo" | "oauth" | null;
  email?: string | null;
  connectedAt?: string | null;
};

export type GmailAlert = {
  type:
    | "new_signin"
    | "password_change"
    | "recovery_change"
    | "breach_notice"
    | "2fa_change"
    | "other";
  date: string;
  sender: string;
  evidence_snippet?: string;
  action: string;
};

// Get Gmail OAuth status.
export function getGmailOAuthStatus() {
  return apiFetch<GmailOAuthStatus>(ApiRoutes.oauthGoogleStatus, {
    credentials: "include",
  } as RequestInit);
}

// Connect Gmail in demo mode.
export function connectGmailDemo() {
  return apiFetch<{ connected: boolean; mode: string; connectedAt?: string }>(
    ApiRoutes.oauthGoogleDemo,
    { method: "POST", body: "{}" },
  );
}

// Disconnect Gmail.
export function disconnectGmail() {
  return apiFetch<void>(ApiRoutes.oauthGoogle, { method: "DELETE" });
}

// Get Gmail security summary.
export function postGmailSummary() {
  return apiFetch<{
    alerts: GmailAlert[];
    source?: string;
    messageCount?: number;
  }>(ApiRoutes.gmailSummary, {
    method: "POST",
    body: "{}",
  });
}

/** Full browser navigation URL for Google OAuth start (not XHR). */
export function gmailOAuthStartUrl() {
  const base = import.meta.env.VITE_API_BASE ?? "/api";
  return `${base}${ApiRoutes.oauthGoogleStart}`;
}
