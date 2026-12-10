-- Hand-written (Backend Schema §4, §7, §8). The app adds, edits and removes users and sets their
-- password hash (FR-05 to FR-08, FR-26, FR-02). A link is inserted or deleted, never updated: issuing
-- one deletes the earlier row (FR-06), using one deletes it (FR-02).
GRANT SELECT, INSERT, UPDATE, DELETE ON authorized_users TO as_dashboard_app;--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON password_setup_links TO as_dashboard_app;
