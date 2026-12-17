-- The 1924 collection becomes Batch 04 (owner decision, December 2026).
--
-- Migration 0007 took the 1924 collection (BV-010 … BV-013) out of the release sequence and held it in the
-- evidence reserve. It now returns as Batch 04, after the supplemental investigation (Batch 02) and private
-- affairs (Batch 03), and releases with Restoration IV like any other batch. The reserve itself stays: a Game
-- Master can still hold any document back by choosing "Reserve" as its batch in Admin → Evidence.
--
-- New databases are seeded with the collection in Batch 04 directly (src/lib/db/seed.ts), and these statements
-- then match nothing. A document is moved only while it is still in the reserve, so a document a Game Master has
-- already placed in a batch is left where it is. Documents keep their BV codes, content and files.
update evidence_items
   set batch_id = (select id from evidence_batches where number = 4), updated_at = now()
 where code in ('BV-010', 'BV-011', 'BV-012', 'BV-013')
   and batch_id is null;

-- Game-Master-only collection name, where none has been given yet.
update evidence_batches set internal_title = 'The 1924 Black Veil', updated_at = now()
 where number = 4 and internal_title is null;
