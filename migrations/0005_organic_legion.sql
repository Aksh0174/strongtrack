PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_workouts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`exercise_name` text NOT NULL,
	`weight` real NOT NULL,
	`reps` integer NOT NULL,
	`sets` integer NOT NULL,
	`user_body_weight` real,
	`duration_minutes` integer,
	`date` text NOT NULL,
	`set_data` text
);
--> statement-breakpoint
INSERT INTO `__new_workouts`("id", "user_id", "exercise_name", "weight", "reps", "sets", "user_body_weight", "duration_minutes", "date", "set_data") SELECT "id", "user_id", "exercise_name", "weight", "reps", "sets", "user_body_weight", "duration_minutes", "date", "set_data" FROM `workouts`;--> statement-breakpoint
DROP TABLE `workouts`;--> statement-breakpoint
ALTER TABLE `__new_workouts` RENAME TO `workouts`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`password` text NOT NULL,
	`first_name` text,
	`gender` text,
	`height` real,
	`bmi` real,
	`level` integer DEFAULT 1,
	`xp` integer DEFAULT 0
);
--> statement-breakpoint
INSERT INTO `__new_users`("id", "email", "password", "first_name", "gender", "height", "bmi", "level", "xp") SELECT "id", "email", "password", "first_name", "gender", "height", "bmi", "level", "xp" FROM `users`;--> statement-breakpoint
DROP TABLE `users`;--> statement-breakpoint
ALTER TABLE `__new_users` RENAME TO `users`;--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);