import assert from "node:assert/strict";
import test from "node:test";
import {
  custodyEntryHash,
  onlyOwnedRows,
  verifyCustodyEntries,
  type CustodyVerificationEntry,
} from "./custody-chain.js";

const evidenceA = "a".repeat(64);
const evidenceB = "b".repeat(64);
const timestampA = "2026-12-05T00:00:00.000000Z";
const timestampB = "2026-12-05T00:01:00.000000Z";
const timestampC = "2026-12-05T00:02:00.000000Z";
const timestampD = "2026-12-05T00:03:00.000000Z";

function entry(
  id: string,
  evidenceSha256: string,
  action: CustodyVerificationEntry["action"],
  timestamp: string,
  prevHash: string,
): CustodyVerificationEntry {
  return {
    id,
    evidenceSha256,
    action,
    timestamp,
    prevHash,
    entryHash: custodyEntryHash(prevHash, evidenceSha256, action, timestamp),
  };
}

test("verifies a normal custody chain", () => {
  const first = entry("1", evidenceA, "added", timestampA, "");
  const second = entry("2", evidenceA, "viewed", timestampB, first.entryHash);

  assert.deepEqual(verifyCustodyEntries([first, second]), { valid: true });
});

test("verifies entries across multiple evidence items", () => {
  const first = entry("1", evidenceA, "added", timestampA, "");
  const second = entry("2", evidenceB, "added", timestampB, first.entryHash);
  const third = entry("3", evidenceA, "viewed", timestampC, second.entryHash);

  assert.deepEqual(verifyCustodyEntries([first, second, third]), { valid: true });
});

test("includes export events in the custody chain", () => {
  const first = entry("1", evidenceA, "added", timestampA, "");
  const exported = entry("2", evidenceA, "exported", timestampD, first.entryHash);

  assert.deepEqual(verifyCustodyEntries([first, exported]), { valid: true });
});

test("detects a tampered entry hash and reports its row", () => {
  const first = entry("1", evidenceA, "added", timestampA, "");
  const second = entry("2", evidenceA, "viewed", timestampB, first.entryHash);
  const tampered = { ...second, entryHash: "f".repeat(64) };

  assert.deepEqual(verifyCustodyEntries([first, tampered]), {
    valid: false,
    brokenAt: "2",
  });
});

test("does not return rows owned by another user", () => {
  const rows = [
    { user_id: "user-a", evidence_id: "evidence-a" },
    { user_id: "user-b", evidence_id: "evidence-b" },
  ];

  assert.deepEqual(onlyOwnedRows(rows, "user-a"), [rows[0]]);
  assert.deepEqual(onlyOwnedRows(rows, "user-b"), [rows[1]]);
  assert.deepEqual(onlyOwnedRows(rows, "user-c"), []);
});
