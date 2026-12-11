PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_workouts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`exercise_name` text NOT NULL,
	`weight` real NOT NULL,
	`reps` integer NOT NULL,
	`sets` integer DEFAULT 1 NOT NULL,
	`user_body_weight` real NOT NULL,
	`duration_minutes` integer NOT NULL,
	`date` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_workouts`("id", "user_id", "exercise_name", "weight", "reps", "sets", "user_body_weight", "duration_minutes", "date") SELECT "id", "user_id", "exercise_name", "weight", "reps", "sets", "user_body_weight", "duration_minutes", "date" FROM `workouts`;--> statement-breakpoint
DROP TABLE `workouts`;--> statement-breakpoint
ALTER TABLE `__new_workouts` RENAME TO `workouts`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
ALTER TABLE `users` ADD `gender` text DEFAULT 'Not Specified';