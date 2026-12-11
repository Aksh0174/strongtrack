import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    email: text('email').notNull().unique(),
    password: text('password').notNull(),
    firstName: text('first_name'),
    gender: text('gender'),
    height: real('height'),
    bmi: real('bmi'),
    // 🟢 The RPG stats:
    level: integer('level').default(1),
    xp: integer('xp').default(0),

    // 🟢 NEW: Stores their schedule as a JSON array string (0=Sun, 1=Mon, etc.)
    workoutDays: text('workoutDays').default('[1,2,3,4,5,6]'),

    // 🟢 NEW: Stores whether they gave us permission to log rests automatically (0 = false, 1 = true)
    autoRestEnabled: integer('autoRestEnabled', { mode: 'boolean' }).default(false),

    //for reseting password
    resetToken: text('resetToken'),
    resetExpiry: integer('resetExpiry')
});

export const workouts = sqliteTable('workouts', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull(),
    exerciseName: text('exercise_name').notNull(),
    subCategory: text('sub_category'), // 🟢 NEW: Biceps, Triceps
    equipment: text('equipment'),      // 🟢 NEW: Dumbbell, Barbell
    weight: real('weight').notNull(),
    reps: integer('reps').notNull(),
    sets: integer('sets').notNull(),
    userBodyWeight: real('user_body_weight'),
    date: text('date').notNull(),
    setData: text('set_data', { mode: 'json' })
});

export const exercises = sqliteTable('exercises', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id'),
    category: text('category').notNull(),
    subCategory: text('sub_category'), // 🟢 NEW: Stores Biceps/Triceps permanently
    name: text('name').notNull()
});