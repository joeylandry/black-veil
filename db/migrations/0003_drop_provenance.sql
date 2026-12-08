-- Documents no longer carry provenance notes (owner decision). Column-level grants on it are dropped with it.
alter table evidence_items drop column if exists provenance;
