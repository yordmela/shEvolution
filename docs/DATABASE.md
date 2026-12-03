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
`id` · `user_id` · `storage_path` · `sha256 char(64)` · `mime` · `size_bytes` · `source` (`upload`|`screenshot`|`recording`|`export`) · `device_time` · `received_at` · `salt` · `iv`

### custody_log
`id bigserial` · `user_id` · `evidence_id` · `action` (`added`|`viewed`|`exported`|`shared`|`scanned`) · `actor` · `ts` · `prev_hash` · `entry_hash`

`entry_hash = sha256(prev_hash ‖ evidence.sha256 ‖ action ‖ ts)`  
Insert in one transaction with `SELECT … FOR UPDATE` on latest row for that user/evidence chain scope.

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
- Objects: **client-encrypted ciphertext only**
- Server verifies `sha256` length/format; never holds passphrase

## Jobs / auto-delete

- Queue: pg-boss on the **direct/session** Postgres connection (not transaction pooler)
- Hourly cron: delete exposure batches/fragments and scan plaintext past `expires_at`
- Default retention: 24h (`profiles.auto_delete_hours`)
