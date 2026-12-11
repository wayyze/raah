CREATE TABLE applications (
  user_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location TEXT NOT NULL,
  contact TEXT NOT NULL,
  applied TEXT NOT NULL,
  status TEXT NOT NULL,
  followup TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, job_id)
);
