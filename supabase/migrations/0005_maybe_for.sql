-- Christmas Gift Manager: loose ideas
-- An idea with no slot lives in the Ideas inbox. "maybe_for" is a soft hint of who it
-- might suit (people ids), without committing it to a slot.

alter table items add column if not exists maybe_for uuid[] not null default '{}';
