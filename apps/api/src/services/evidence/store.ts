import { randomUUID } from "node:crypto";
import {
  CustodyEntrySchema,
  type CustodyAction,
  type CustodyEntry,
  type EvidenceMetadata,
  type EvidenceSource,
} from "@biruh-enat/shared";
import { config } from "../../config.js";
import { supabase } from "../../db/client.js";
import { onlyOwnedRows } from "./custody-chain.js";

const VAULT_BUCKET = "vault";
const SIGNED_URL_TTL_SECONDS = 60;

type EvidenceRow = {
  id: string;
  user_id: string;
  storage_path: string;
  file_name: string;
  sha256: string;
  mime: string;
  size_bytes: number;
  source: EvidenceSource;
  device_time: string | null;
  received_at: string;
  salt: string;
  iv: string;
};

type CustodyRow = {
  id: number | string;
  user_id: string;
  evidence_id: string;
  action: CustodyAction;
  actor: string;
  ts: string;
  prev_hash: string;
  entry_hash: string;
};

export type EvidenceRecord = EvidenceRow;

export class EvidenceStoreError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: unknown = null,
  ) {
    super(message);
    this.name = "EvidenceStoreError";
  }
}

function requireSupabase() {
  if (!supabase || !config.supabase.serviceRoleKey) {
    throw new EvidenceStoreError(
      503,
      "STORAGE_ERROR",
      "Evidence storage is not configured.",
    );
  }
  return supabase;
}

function toMetadata(row: EvidenceRow, chainHash?: string): EvidenceMetadata {
  return {
    id: row.id,
    fileName: row.file_name,
    mime: row.mime,
    sha256: row.sha256,
    ...(chainHash ? { chainHash } : {}),
    ...(row.device_time ? { deviceTime: row.device_time } : {}),
    receivedAt: row.received_at,
    sizeBytes: Number(row.size_bytes),
    source: row.source,
  };
}

function toCustodyEntry(row: CustodyRow): CustodyEntry {
  return CustodyEntrySchema.parse({
    id: String(row.id),
    userId: row.user_id,
    evidenceId: row.evidence_id,
    action: row.action,
    actor: row.actor,
    ts: row.ts,
    prevHash: row.prev_hash,
    entryHash: row.entry_hash,
  });
}

function rpcRow<T>(data: T | T[] | null): T | undefined {
  return Array.isArray(data) ? data[0] : data ?? undefined;
}

function throwDatabaseError(message = "Evidence database operation failed."): never {
  throw new EvidenceStoreError(500, "INTERNAL", message);
}

async function getCustodyRows(userId: string, evidenceId?: string) {
  const client = requireSupabase();
  let query = client
    .from("custody_log")
    .select("id,user_id,evidence_id,action,actor,ts,prev_hash,entry_hash")
    .eq("user_id", userId)
    .order("id", { ascending: true });

  if (evidenceId) query = query.eq("evidence_id", evidenceId);

  const { data, error } = await query;
  if (error) throwDatabaseError();
  return onlyOwnedRows((data ?? []) as CustodyRow[], userId);
}

async function appendCustody(
  userId: string,
  evidenceId: string,
  action: CustodyAction,
  actor = "user",
) {
  const client = requireSupabase();
  const { data, error } = await client.rpc("append_custody_entry", {
    p_user_id: userId,
    p_evidence_id: evidenceId,
    p_action: action,
    p_actor: actor,
  });

  if (error) throwDatabaseError();
  const row = rpcRow(data as CustodyRow | CustodyRow[] | null);
  if (!row) throwDatabaseError("Custody entry was not created.");
  return toCustodyEntry(row);
}

async function deleteStoredEvidence(userId: string, recordId: string, storagePath: string) {
  const client = requireSupabase();
  await client.from("evidence_items").delete().eq("id", recordId).eq("user_id", userId);
  await client.storage.from(VAULT_BUCKET).remove([storagePath]);
}

export async function addEvidenceItem(input: {
  userId: string;
  sha256: string;
  mime: string;
  sizeBytes: number;
  source: EvidenceSource;
  deviceTime: string;
  salt: string;
  iv: string;
  fileName: string;
  ciphertext: Buffer;
}): Promise<{ item: EvidenceMetadata; custody: CustodyEntry }> {
  const client = requireSupabase();
  const id = randomUUID();
  const storagePath = `${input.userId}/${id}.enc`;
  let stored = false;

  try {
    const { error: uploadError } = await client.storage
      .from(VAULT_BUCKET)
      .upload(storagePath, input.ciphertext, {
        contentType: "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      throw new EvidenceStoreError(
        502,
        "STORAGE_ERROR",
        "Encrypted evidence could not be stored.",
      );
    }
    stored = true;

    const { data: row, error: insertError } = await client
      .from("evidence_items")
      .insert({
        id,
        user_id: input.userId,
        storage_path: storagePath,
        file_name: input.fileName,
        sha256: input.sha256.toLowerCase(),
        mime: input.mime,
        size_bytes: input.sizeBytes,
        source: input.source,
        device_time: input.deviceTime,
        salt: input.salt,
        iv: input.iv,
      })
      .select(
        "id,user_id,storage_path,file_name,sha256,mime,size_bytes,source,device_time,received_at,salt,iv",
      )
      .single();

    if (insertError || !row) throwDatabaseError();

    const custody = await appendCustody(input.userId, id, "added");

    const record = row as EvidenceRow;
    return {
      item: toMetadata(record, custody.entryHash),
      custody,
    };
  } catch (error) {
    if (stored) await deleteStoredEvidence(input.userId, id, storagePath);
    throw error;
  } finally {
    // The request buffer contains ciphertext only; clear it after Storage use.
    input.ciphertext.fill(0);
  }
}

export async function listEvidence(userId: string): Promise<EvidenceMetadata[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("evidence_items")
    .select(
      "id,user_id,storage_path,file_name,sha256,mime,size_bytes,source,device_time,received_at,salt,iv",
    )
    .eq("user_id", userId)
    .order("received_at", { ascending: false })
    .order("id", { ascending: true });

  if (error) throwDatabaseError();

  const custodyRows = await getCustodyRows(userId);
  const latestByEvidence = new Map<string, string>();
  for (const entry of custodyRows) {
    latestByEvidence.set(entry.evidence_id, entry.entry_hash);
  }

  return onlyOwnedRows((data ?? []) as EvidenceRow[], userId).map((row) =>
    toMetadata(row, latestByEvidence.get(row.id)),
  );
}

export async function getEvidence(
  id: string,
  userId: string,
): Promise<EvidenceRecord | undefined> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("evidence_items")
    .select(
      "id,user_id,storage_path,file_name,sha256,mime,size_bytes,source,device_time,received_at,salt,iv",
    )
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throwDatabaseError();
  const row = data as EvidenceRow | null;
  return row && row.user_id === userId ? row : undefined;
}

export async function getEvidenceMetadataByIds(
  ids: string[],
  userId: string,
): Promise<EvidenceMetadata[]> {
  const uniqueIds = [...new Set(ids)];
  if (!uniqueIds.length) return [];

  const client = requireSupabase();
  const { data, error } = await client
    .from("evidence_items")
    .select(
      "id,user_id,storage_path,file_name,sha256,mime,size_bytes,source,device_time,received_at,salt,iv",
    )
    .eq("user_id", userId)
    .in("id", uniqueIds)
    .order("id", { ascending: true });

  if (error) throwDatabaseError();

  const custodyRows = await getCustodyRows(userId);
  const latestByEvidence = new Map<string, string>();
  for (const entry of custodyRows) {
    latestByEvidence.set(entry.evidence_id, entry.entry_hash);
  }

  return onlyOwnedRows((data ?? []) as EvidenceRow[], userId).map((row) =>
    toMetadata(row, latestByEvidence.get(row.id)),
  );
}

export async function createEvidenceBlobUrl(id: string, userId: string) {
  const client = requireSupabase();
  const item = await getEvidence(id, userId);
  if (!item) return undefined;

  const { data, error } = await client.storage
    .from(VAULT_BUCKET)
    .createSignedUrl(item.storage_path, SIGNED_URL_TTL_SECONDS);
  if (error || !data?.signedUrl) {
    throw new EvidenceStoreError(
      502,
      "STORAGE_ERROR",
      "Encrypted evidence could not be opened.",
    );
  }

  await appendCustody(userId, item.id, "viewed");
  return {
    id: item.id,
    sha256: item.sha256,
    mime: item.mime,
    fileName: item.file_name,
    sizeBytes: Number(item.size_bytes),
    ...(item.device_time ? { deviceTime: item.device_time } : {}),
    receivedAt: item.received_at,
    salt: item.salt,
    iv: item.iv,
    signedUrl: data.signedUrl,
    expiresAt: new Date(Date.now() + SIGNED_URL_TTL_SECONDS * 1000).toISOString(),
  };
}

export async function listCustody(userId: string, evidenceId?: string) {
  return (await getCustodyRows(userId, evidenceId)).map(toCustodyEntry);
}

export async function markExported(itemIds: string[], userId: string) {
  const metadata = await getEvidenceMetadataByIds(itemIds, userId);
  if (metadata.length !== new Set(itemIds).size) {
    throw new EvidenceStoreError(404, "NOT_FOUND", "One or more evidence items were not found.");
  }

  const entries: CustodyEntry[] = [];
  for (const item of metadata) {
    entries.push(await appendCustody(userId, item.id, "exported"));
  }
  return entries;
}

export async function verifyCustody(userId: string) {
  const client = requireSupabase();
  const { data, error } = await client.rpc("verify_custody_chain", {
    p_user_id: userId,
  });
  if (error) throwDatabaseError();

  const result = rpcRow(
    data as
      | { valid: boolean; broken_at?: string | null }
      | Array<{ valid: boolean; broken_at?: string | null }>
      | null,
  );
  if (!result) throwDatabaseError("Custody verification did not return a result.");
  return {
    valid: Boolean(result.valid),
    ...(result.broken_at ? { brokenAt: String(result.broken_at) } : {}),
  };
}
