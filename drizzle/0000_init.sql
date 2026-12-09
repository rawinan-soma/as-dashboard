CREATE TYPE "public"."aquatic_tissue" AS ENUM('เนื้อ', 'ทั้งตัว', 'อื่นๆ');--> statement-breakpoint
CREATE TYPE "public"."arsenic_form" AS ENUM('total', 'inorganic');--> statement-breakpoint
CREATE TYPE "public"."audit_action" AS ENUM('import', 'add_user', 'remove_user', 'issue_link', 'change_role');--> statement-breakpoint
CREATE TYPE "public"."data_kind" AS ENUM('village', 'water', 'aquatic_animal', 'sediment');--> statement-breakpoint
CREATE TYPE "public"."sample_medium" AS ENUM('water', 'aquatic_animal', 'sediment');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('viewer', 'admin');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "audit_log_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_email" text NOT NULL,
	"action" "audit_action" NOT NULL,
	"target_email" text,
	"role" "user_role",
	"import_id" bigint,
	CONSTRAINT "audit_log_import_id_check" CHECK (("audit_log"."import_id" IS NOT NULL) = ("audit_log"."action" = 'import')),
	CONSTRAINT "audit_log_target_email_check" CHECK (("audit_log"."target_email" IS NOT NULL) = ("audit_log"."action" IN ('add_user', 'remove_user', 'issue_link', 'change_role'))),
	CONSTRAINT "audit_log_role_check" CHECK (("audit_log"."role" IS NOT NULL) = ("audit_log"."action" IN ('add_user', 'change_role')))
);
--> statement-breakpoint
CREATE TABLE "environmental_samples" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "environmental_samples_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"medium" "sample_medium" NOT NULL,
	"site_code" text NOT NULL,
	"sample_date" date NOT NULL,
	"result" numeric,
	"below_detection" boolean NOT NULL,
	"species" text,
	"tissue" "aquatic_tissue",
	"arsenic_form" "arsenic_form",
	CONSTRAINT "environmental_samples_result_or_below_detection_check" CHECK ("environmental_samples"."below_detection" = ("environmental_samples"."result" IS NULL)),
	CONSTRAINT "environmental_samples_result_check" CHECK ("environmental_samples"."result" >= 0),
	CONSTRAINT "environmental_samples_aquatic_columns_check" CHECK (("environmental_samples"."medium" = 'aquatic_animal') = ("environmental_samples"."species" IS NOT NULL AND "environmental_samples"."tissue" IS NOT NULL AND "environmental_samples"."arsenic_form" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "imports" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "imports_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"file_name" text NOT NULL,
	"content" "bytea" NOT NULL,
	"data_kinds" "data_kind"[] NOT NULL,
	"imported_by_email" text NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "imports_data_kinds_check" CHECK (cardinality("imports"."data_kinds") >= 1)
);
--> statement-breakpoint
CREATE TABLE "sampling_sites" (
	"medium" "sample_medium" NOT NULL,
	"site_code" text NOT NULL,
	"site_name" text NOT NULL,
	"lat" numeric NOT NULL,
	"lon" numeric NOT NULL,
	CONSTRAINT "sampling_sites_medium_site_code_pk" PRIMARY KEY("medium","site_code")
);
--> statement-breakpoint
CREATE TABLE "village_screenings" (
	"village_code" text NOT NULL,
	"screening_date" date NOT NULL,
	"tested_count" integer NOT NULL,
	"high_count" integer NOT NULL,
	CONSTRAINT "village_screenings_village_code_screening_date_pk" PRIMARY KEY("village_code","screening_date"),
	CONSTRAINT "village_screenings_tested_count_check" CHECK ("village_screenings"."tested_count" >= 0),
	CONSTRAINT "village_screenings_high_count_check" CHECK ("village_screenings"."high_count" >= 0),
	CONSTRAINT "village_screenings_high_within_tested_check" CHECK ("village_screenings"."high_count" <= "village_screenings"."tested_count")
);
--> statement-breakpoint
CREATE TABLE "villages" (
	"village_code" text PRIMARY KEY NOT NULL,
	"village_name" text NOT NULL,
	"moo" integer,
	"subdistrict" text NOT NULL,
	"district" text NOT NULL,
	"province" text NOT NULL,
	"lat" numeric NOT NULL,
	"lon" numeric NOT NULL,
	CONSTRAINT "villages_village_code_check" CHECK ("villages"."village_code" ~ '^[0-9]{8}$')
);
--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_import_id_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."imports"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "environmental_samples" ADD CONSTRAINT "environmental_samples_site_fk" FOREIGN KEY ("medium","site_code") REFERENCES "public"."sampling_sites"("medium","site_code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "village_screenings" ADD CONSTRAINT "village_screenings_village_code_villages_village_code_fk" FOREIGN KEY ("village_code") REFERENCES "public"."villages"("village_code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "environmental_samples_site_date_idx" ON "environmental_samples" USING btree ("medium","site_code","sample_date");