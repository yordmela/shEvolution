import { createHash } from "node:crypto";
import type { CustodyAction } from "@biruh-enat/shared";

/**
 * The delimiter and timestamp format mirror custody_entry_hash in the
 * Supabase migration. Keeping this pure helper small makes the chain rules
 * testable without loading credentials or evidence bytes.
 */
export function custodyEntryHash(
  prevHash: string,
  evidenceSha256: string,
  action: CustodyAction,
  timestamp: string,
): string {
  return createHash("sha256")
    .update(`${prevHash}|${evidenceSha256}|${action}|${timestamp}`, "utf8")
    .digest("hex");
}

export type CustodyVerificationEntry = {
  id: string;
  evidenceSha256: string;
  action: CustodyAction;
  timestamp: string;
  prevHash: string;
  entryHash: string;
};

export function verifyCustodyEntries(
  entries: CustodyVerificationEntry[],
): { valid: true } | { valid: false; brokenAt: string } {
  let previousHash = "";

  for (const entry of entries) {
    if (entry.prevHash !== previousHash) {
      return { valid: false, brokenAt: entry.id };
    }

    const expectedHash = custodyEntryHash(
      entry.prevHash,
      entry.evidenceSha256,
      entry.action,
      entry.timestamp,
    );
    if (entry.entryHash !== expectedHash) {
      return { valid: false, brokenAt: entry.id };
    }

    previousHash = entry.entryHash;
  }

  return { valid: true };
}

/** Defensive ownership filter used even though production queries are scoped. */
export function onlyOwnedRows<T extends { user_id: string }>(
  rows: T[],
  userId: string,
): T[] {
  return rows.filter((row) => row.user_id === userId);
}
