-- Everyone gets their own number, shown as WL-001, and can only be saved once.
-- Numbers are never reused, even after someone is deleted. Safe to run on a database that already has people,
-- as long as no two share a name, phone number, Instagram ID or email.
alter table friends add column person_no integer generated always as identity;
create unique index friends_person_no on friends (person_no);
create unique index friends_name on friends (lower(trim(name)));
create unique index friends_phone on friends (phone_e164);
create unique index friends_instagram on friends (lower(instagram));
create unique index friends_email on friends (lower(email));
