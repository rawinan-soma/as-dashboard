-- Hand-written (Backend Schema §4, §8). The app creates a session on sign-in, moves its
-- last_seen_at on every request, and deletes it when it expires, when its user sets a password
-- through a link, or when its user is removed (FR-01 to FR-03, FR-07).
GRANT SELECT, INSERT, UPDATE, DELETE ON sessions TO as_dashboard_app;
