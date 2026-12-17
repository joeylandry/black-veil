-- Evidence reserve, and the reordering of Batches 02 and 03 (owner decision, December 2026).
--
-- A document may now belong to no batch. Such a document is "held in reserve": it is kept intact with its
-- files, but it cannot be released to any office, because a release is always of a batch
-- (evidence_released_to_me() joins the document's batch to regional_evidence_releases, and a null batch joins
-- nothing). A Game Master returns it to the release sequence by assigning it a batch in Admin → Evidence.
alter table evidence_items alter column batch_id drop not null;

-- One-time reorganisation of databases seeded before this change. New databases are seeded in the new order
-- directly (src/lib/db/seed.ts), and these statements then match nothing.
--   1. The 1924 collection (BV-010 … BV-013), first released as Batch 02, is held in reserve.
--   2. The supplemental investigation (BV-014 … BV-020), first built as Batch 03, becomes Batch 02.
--   3. Batch 03 is left for the new evidence set (BV-021 … BV-028), which the seed adds.
-- Each step touches a document only where it still sits in its original batch, so a document a Game Master
-- has already moved elsewhere is left where it is. Documents keep their BV codes, content and files.
update evidence_items
   set batch_id = null, updated_at = now()
 where code in ('BV-010', 'BV-011', 'BV-012', 'BV-013')
   and batch_id = (select id from evidence_batches where number = 2);

update evidence_items
   set batch_id = (select id from evidence_batches where number = 2), updated_at = now()
 where code in ('BV-014', 'BV-015', 'BV-016', 'BV-017', 'BV-018', 'BV-019', 'BV-020')
   and batch_id = (select id from evidence_batches where number = 3);

-- Game-Master-only collection names, where they are still the seeded defaults.
update evidence_batches set internal_title = 'Supplemental Investigation', updated_at = now()
 where number = 2 and internal_title = 'The 1924 Black Veil';
update evidence_batches set internal_title = 'Private Affairs', updated_at = now()
 where number = 3 and internal_title = 'Supplemental Investigation';
