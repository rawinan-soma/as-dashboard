-- Hand-written (Backend Schema §4, §8; NFR-10, OQ-43). The app connects as its own role, which may
-- read and insert the audit log but never change it. The migration runner gives this role its
-- login and password from DATABASE_URL; no password is written here.
DO $$
BEGIN
	IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'as_dashboard_app') THEN
		CREATE ROLE as_dashboard_app NOLOGIN;
	END IF;
END
$$;--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO as_dashboard_app;--> statement-breakpoint
-- An import deletes and reloads whole kinds (FR-10); no row is ever updated.
GRANT SELECT, INSERT, DELETE ON villages, village_screenings, sampling_sites, environmental_samples TO as_dashboard_app;--> statement-breakpoint
-- A stored file is never changed or deleted by the app (FR-12).
GRANT SELECT, INSERT ON imports TO as_dashboard_app;--> statement-breakpoint
GRANT SELECT, INSERT ON audit_log TO as_dashboard_app;--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE ON audit_log FROM as_dashboard_app;--> statement-breakpoint
CREATE FUNCTION audit_log_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	RAISE EXCEPTION 'audit_log is append-only: % refused', TG_OP;
END
$$;--> statement-breakpoint
CREATE TRIGGER audit_log_no_update_or_delete BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();--> statement-breakpoint
CREATE TRIGGER audit_log_no_truncate BEFORE TRUNCATE ON audit_log FOR EACH STATEMENT EXECUTE FUNCTION audit_log_append_only();
