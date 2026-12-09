CREATE TABLE "authorized_users" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "authorized_users_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"email" text NOT NULL,
	"real_name" text,
	"agency" text,
	"role" "user_role" NOT NULL,
	"password_hash" text,
	CONSTRAINT "authorized_users_email_lower_check" CHECK ("authorized_users"."email" = lower("authorized_users"."email")),
	CONSTRAINT "authorized_users_email_at_check" CHECK ("authorized_users"."email" LIKE '%@%')
);
--> statement-breakpoint
CREATE TABLE "password_setup_links" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" bigint NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "password_setup_links" ADD CONSTRAINT "password_setup_links_user_id_authorized_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."authorized_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "authorized_users_email_key" ON "authorized_users" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "password_setup_links_user_id_key" ON "password_setup_links" USING btree ("user_id");