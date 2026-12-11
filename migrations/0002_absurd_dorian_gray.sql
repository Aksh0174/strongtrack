ALTER TABLE `users` ADD `bmi` real;--> statement-breakpoint
ALTER TABLE `workouts` ADD `sets` integer NOT NULL;--> statement-breakpoint
ALTER TABLE `workouts` DROP COLUMN `bmi`;