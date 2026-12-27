-- Someone deleted is hidden and their links close, but they can be restored for 30 days.
-- Safe to run more than once, and on a database that already has people.
alter table friends add column if not exists deleted_at timestamptz;
