-- Batch 05, closing the house (BV-029 … BV-033), owner brief of December 2026.
--
-- The five documents themselves are added by the seed (src/lib/db/seed.ts), which inserts any built-in document
-- a database does not have yet, in Batch 05. Databases created before this batch existed have Batch 05 already,
-- but without a Game-Master-only collection name: give it one, where none has been given yet.
update evidence_batches set internal_title = 'Closing the House', updated_at = now()
 where number = 5 and internal_title is null;
