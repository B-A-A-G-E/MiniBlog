CREATE TABLE `article_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`article_id` text NOT NULL,
	`article_ver` integer,
	`operator_id` text,
	`event` text NOT NULL,
	`happened_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "check_article_events_event" CHECK("article_events"."event" IN ('created', 'updated', 'submitted', 'rejected', 'published', 'trashed', 'restored', 'archived', 'hidden', 'shown'))
);
--> statement-breakpoint
CREATE INDEX `idx_article_events_article` ON `article_events` (`article_id`,`id`);--> statement-breakpoint
CREATE TABLE `article_tags` (
	`article_id` text NOT NULL,
	`tag` text NOT NULL,
	PRIMARY KEY(`article_id`, `tag`),
	FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "check_article_tags_tag" CHECK(LENGTH("article_tags"."tag") BETWEEN 1 AND 30)
);
--> statement-breakpoint
CREATE TABLE `article_vers` (
	`article_id` text NOT NULL,
	`ver` integer NOT NULL,
	`status` text NOT NULL,
	`title` text NOT NULL,
	`summary` text,
	`file_path` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`published_at` integer,
	`expires_at` integer,
	PRIMARY KEY(`article_id`, `ver`),
	FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "check_article_vers_status" CHECK("article_vers"."status" IN ('draft', 'submitted', 'rejected', 'published')),
	CONSTRAINT "check_article_vers_title" CHECK(LENGTH("article_vers"."title") BETWEEN 1 AND 200),
	CONSTRAINT "check_article_vers_summary" CHECK("article_vers"."summary" IS NULL OR LENGTH("article_vers"."summary") <= 200)
);
--> statement-breakpoint
CREATE INDEX `idx_article_vers_expires` ON `article_vers` (`expires_at`) WHERE "article_vers"."expires_at" IS NOT NULL;--> statement-breakpoint
CREATE TABLE `articles` (
	`id` text PRIMARY KEY NOT NULL,
	`author_id` text NOT NULL,
	`slug` text,
	`desired_slug` text,
	`cover_id` text,
	`status` text DEFAULT 'normal' NOT NULL,
	`current_ver` integer DEFAULT 0 NOT NULL,
	`view_count` integer DEFAULT 0 NOT NULL,
	`edit_count` integer DEFAULT 0 NOT NULL,
	`like_count` integer DEFAULT 0 NOT NULL,
	`dislike_count` integer DEFAULT 0 NOT NULL,
	`star_count` integer DEFAULT 0 NOT NULL,
	`comment_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`expires_at` integer,
	FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "check_articles_slug" CHECK("articles"."slug" IS NULL OR LENGTH("articles"."slug") BETWEEN 1 AND 100),
	CONSTRAINT "check_articles_desired_slug" CHECK("articles"."desired_slug" IS NULL OR LENGTH("articles"."desired_slug") BETWEEN 1 AND 100),
	CONSTRAINT "check_articles_status" CHECK("articles"."status" IN ('normal', 'trashed', 'archived', 'hidden'))
);
--> statement-breakpoint
CREATE INDEX `idx_articles_author` ON `articles` (`author_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_articles_updated` ON `articles` ("updated_at" DESC) WHERE "articles"."expires_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `idx_articles_slug_alive` ON `articles` (`slug`);--> statement-breakpoint
CREATE INDEX `idx_articles_expires` ON `articles` (`expires_at`) WHERE "articles"."expires_at" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_articles_desired_slug` ON `articles` (`desired_slug`);--> statement-breakpoint
CREATE TABLE `comments` (
	`id` text PRIMARY KEY NOT NULL,
	`article_id` text NOT NULL,
	`user_id` text NOT NULL,
	`parent_id` text,
	`content` text NOT NULL,
	`likes` integer DEFAULT 0 NOT NULL,
	`dislikes` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'visible' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`parent_id`) REFERENCES `comments`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "check_comments_status" CHECK("comments"."status" IN ('visible', 'hidden'))
);
--> statement-breakpoint
CREATE INDEX `idx_comments_article_time` ON `comments` (`article_id`,"created_at" DESC);--> statement-breakpoint
CREATE TABLE `files` (
	`id` text PRIMARY KEY NOT NULL,
	`uploader_id` text NOT NULL,
	`purpose` text NOT NULL,
	`article_id` text,
	`comment_id` text,
	`filename` text NOT NULL,
	`path` text NOT NULL,
	`size` integer NOT NULL,
	`mime` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`prvw_id` text,
	`is_prvw` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`expires_at` integer,
	FOREIGN KEY (`uploader_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`comment_id`) REFERENCES `comments`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`prvw_id`) REFERENCES `files`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "check_files_purpose" CHECK("files"."purpose" IN ('avatar', 'cover', 'article', 'comment')),
	CONSTRAINT "check_files_article_comment_only_one_not_null" CHECK("files"."article_id" IS NULL OR "files"."comment_id" IS NULL),
	CONSTRAINT "check_files_prvw_consistency" CHECK("files"."is_prvw" = false OR ("files"."is_prvw" = true AND "files"."prvw_id" IS NULL))
);
--> statement-breakpoint
CREATE INDEX `idx_files_uploader` ON `files` (`uploader_id`);--> statement-breakpoint
CREATE INDEX `idx_files_article` ON `files` (`article_id`);--> statement-breakpoint
CREATE INDEX `idx_files_expires` ON `files` (`expires_at`) WHERE "files"."expires_at" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_files_prvw` ON `files` (`prvw_id`) WHERE "files"."prvw_id" IS NOT NULL;--> statement-breakpoint
CREATE TABLE `refresh_tokens` (
	`jti` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`user_role` text DEFAULT 'user' NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "check_users_role" CHECK("refresh_tokens"."user_role" IN ('user', 'admin'))
);
--> statement-breakpoint
CREATE INDEX `idx_rt_user` ON `refresh_tokens` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_rt_expires` ON `refresh_tokens` (`expires_at`);--> statement-breakpoint
CREATE TABLE `user_article_assmts` (
	`user_id` text NOT NULL,
	`article_id` text NOT NULL,
	`like_status` integer DEFAULT 0 NOT NULL,
	`stared` integer DEFAULT false NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	PRIMARY KEY(`user_id`, `article_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "check_user_article_assmts_like_status" CHECK("user_article_assmts"."like_status" IN (0, 1, -1)),
	CONSTRAINT "check_user_article_assmts_stared" CHECK("user_article_assmts"."stared" IN (0, 1))
);
--> statement-breakpoint
CREATE TABLE `user_comment_assmts` (
	`user_id` text NOT NULL,
	`comment_id` text NOT NULL,
	`like_status` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	PRIMARY KEY(`user_id`, `comment_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`comment_id`) REFERENCES `comments`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "check_user_comment_assmts_like_status" CHECK("user_comment_assmts"."like_status" IN (0, 1, -1))
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`pwd_hash` text,
	`nickname` text NOT NULL,
	`signature` text,
	`role` text DEFAULT 'user' NOT NULL,
	`avatar_id` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`deleted_at` integer,
	CONSTRAINT "check_users_nickname" CHECK(LENGTH("users"."nickname") BETWEEN 1 AND 30),
	CONSTRAINT "check_users_signature" CHECK("users"."signature" IS NULL OR LENGTH("users"."signature") <= 100),
	CONSTRAINT "check_users_role" CHECK("users"."role" IN ('user', 'admin'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_users_email_alive` ON `users` (`email`) WHERE "users"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `idx_users_nickname_alive` ON `users` (`nickname`) WHERE "users"."deleted_at" IS NULL;--> statement-breakpoint
CREATE TABLE `verify_codes` (
	`email` text NOT NULL,
	`code` text NOT NULL,
	`purpose` text NOT NULL,
	`sent_at` integer DEFAULT (unixepoch()) NOT NULL,
	`expires_at` integer NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`email`, `purpose`),
	CONSTRAINT "check_verify_codes_purpose" CHECK("verify_codes"."purpose" IN ('register', 'login', 'retrieve', 'unregister'))
);
