CREATE TABLE `workouts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_name` text NOT NULL,
	`exercise_name` text NOT NULL,
	`weight` real NOT NULL,
	`reps` integer NOT NULL,
	`user_body_weight` real NOT NULL,
	`user_height` real NOT NULL,
	`bmi` real,
	`duration_minutes` integer NOT NULL,
	`date` text NOT NULL
);
