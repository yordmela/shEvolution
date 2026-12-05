# Database (Supabase Postgres)

All user tables: **RLS on**, policy `user_id = auth.uid()` (or equivalent join). Service role only inside the API with care.

Migrations live in `supabase/migrations/` as numbered SQL files. Never “fix” schema only in the dashboard for demo — add a migration.

## Tables

### profiles
`id uuid PK = auth.users.id` · `alias` · `lang` · `auto_delete_hours int default 24` · `created_at`

### trusted_contacts
`id` · `user_id` · `name_enc` · `phone_enc` · `channel` (`sms`|`ussd`) · max 5 per user (enforce in API)

### oauth_tokens
`user_id` · `provider` · `refresh_token_enc` · `scope` · `created_at`

### evidence_items
`id uuid` · `user_id uuid` · `storage_path` · `file_name` · `sha256` · `mime` · `size_bytes` · `source` (`upload`|`screenshot`|`recording`|`export`) · `device_time` · `received_at` · `salt` · `iv`

The table stores metadata and the private Storage object path only. It never stores a vault passphrase, decrypted evidence, or plaintext evidence. `salt` and `iv` are base64 metadata for the client-side PBKDF2/AES-GCM flow. SHA-256 is lowercase 64-character hexadecimal. Images are limited to 10 MiB; audio, video, and other supported evidence are limited to 100 MiB.

### custody_log
`id bigint identity` · `user_id` · `evidence_id` · `action` (`added`|`viewed`|`exported`|`shared`|`scanned`) · `actor` · `ts` · `prev_hash` · `entry_hash`

The custody chain is per user. `entry_hash` is the SHA-256 of the UTF-8 string `prev_hash|evidence.sha256|action|ts_iso`, where `ts_iso` is the UTC timestamp formatted as `YYYY-MM-DDTHH24:MI:SS.USZ`. The first entry uses an empty `prev_hash`.

Custody insertion uses the `append_custody_entry` Postgres function. It serializes concurrent inserts per user, then locks the latest custody row with `SELECT … FOR UPDATE` before calculating the next hash. `verify_custody_chain` recomputes the complete chain and returns the first broken row when invalid.

### exposure_batches
`id` · `user_id` · `source` · `status` · `expires_at`

### exposure_fragments
`id` · `batch_id` · `post_ref` · `clue_type` · `value_enc` · `method` · `confidence` · `posted_at`

### chains / inferences
`chains`: `id` · `batch_id` · `harm_type` · `risk` · `summary_enc`  
`inferences`: `id` · `chain_id` · `from_fragment_ids uuid[]` · `conclusion_enc` · `risk` · `fix_type` · `status`

### alerts
`id` · `user_id` · `location_label_enc` · `token_hash` · `expires_at`

### law_chunks
`id` · `instrument` · `article` · `lang` · `text` · `url` · `embedding vector(768|1536)` (pgvector)

## Storage

- Bucket: `vault` (private)
- Object path: `{user_id}/{evidence_id}.enc`
- Objects: **client-encrypted ciphertext only**
- Server verifies metadata and SHA-256 format; never holds a passphrase or decrypted evidence
- User ownership policies restrict Storage objects to the authenticated user's first path segment
- API downloads use short-lived signed URLs

## Jobs / auto-delete

- Queue: pg-boss on the **direct/session** Postgres connection (not transaction pooler)
- Hourly cron: delete exposure batches/fragments and scan plaintext past `expires_at`
- Default retention: 24h (`profiles.auto_delete_hours`)
