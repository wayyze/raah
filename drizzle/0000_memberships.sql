CREATE TABLE memberships (
 user_id TEXT PRIMARY KEY NOT NULL,
 trial_end INTEGER NOT NULL,
 customer TEXT UNIQUE
);
