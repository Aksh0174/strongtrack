import { Hono } from 'hono'
import { drizzle } from 'drizzle-orm/d1'
import { workouts, users, exercises } from './db/schema'
import { eq, isNull, and, or } from 'drizzle-orm'

type Bindings = {
    DB: D1Database
    AI: any
    RESEND_API_KEY: string;
}

const app = new Hono<{ Bindings: Bindings }>()

const defaultExercises = [
    // CHEST
    { category: 'Chest', subCategory: null, name: 'Bench Press' },
    { category: 'Chest', subCategory: null, name: 'Incline Bench Press' },
    { category: 'Chest', subCategory: null, name: 'Decline Bench Press' },
    { category: 'Chest', subCategory: null, name: 'Dumbbell Press' },
    { category: 'Chest', subCategory: null, name: 'Incline Dumbbell Press' },
    { category: 'Chest', subCategory: null, name: 'Decline Dumbbell Press' },
    { category: 'Chest', subCategory: null, name: 'Cable Crossover' },
    { category: 'Chest', subCategory: null, name: 'Cable Flies' },
    { category: 'Chest', subCategory: null, name: 'Chest Fly' },
    // BACK
    { category: 'Back', subCategory: null, name: 'Deadlift' },
    { category: 'Back', subCategory: null, name: 'Pull-Up' },
    { category: 'Back', subCategory: null, name: 'Barbell Row' },
    { category: 'Back', subCategory: null, name: 'Hyperextension' },
    { category: 'Back', subCategory: null, name: 'Lat Pull-Down' },
    { category: 'Back', subCategory: null, name: 'V-bar Lat Pull-Down' },
    { category: 'Back', subCategory: null, name: 'Close Grip Lat Pull-Down' },
    { category: 'Back', subCategory: null, name: 'Reverse Grip Lat Pull-Down' },
    { category: 'Back', subCategory: null, name: 'Rowing' },
    { category: 'Back', subCategory: null, name: 'Single Arm Row' },
    { category: 'Back', subCategory: null, name: 'T-Bar Rowing' },
    { category: 'Back', subCategory: null, name: 'Rear Delt' },
    // LEGS
    { category: 'Legs', subCategory: null, name: 'Squats' },
    { category: 'Legs', subCategory: null, name: 'Leg Press' },
    { category: 'Legs', subCategory: null, name: 'Romanian Deadlift' },
    { category: 'Legs', subCategory: null, name: 'Leg Extension' },
    { category: 'Legs', subCategory: null, name: 'Leg Curl' },
    { category: 'Legs', subCategory: null, name: 'Calf Raises' },
    //SHOULDERS
    { category: 'Shoulders', subCategory: null, name: 'Overhead Press' },
    { category: 'Shoulders', subCategory: null, name: 'Shoulder Press' },
    { category: 'Shoulders', subCategory: null, name: 'Lateral Raise' },
    { category: 'Shoulders', subCategory: null, name: 'Shrugs' },
    //ARMS
    { category: 'Arms', subCategory: 'Biceps', name: 'Hammer Curl' },
    { category: 'Arms', subCategory: 'Biceps', name: 'Incline Dumbbell Curl' },
    { category: 'Arms', subCategory: 'Biceps', name: 'Concentration Curl' },
    { category: 'Arms', subCategory: 'Biceps', name: 'Barbell Curl' },
    { category: 'Arms', subCategory: 'Biceps', name: 'Preacher Curl' },
    { category: 'Arms', subCategory: 'Triceps', name: 'Tricep Pushdown' },
    { category: 'Arms', subCategory: 'Triceps', name: 'Tricep Pushdown Rope' },
    { category: 'Arms', subCategory: 'Triceps', name: 'Tricep Pushdown Bar' },
    { category: 'Arms', subCategory: 'Triceps', name: 'Overhead Extension' },
    { category: 'Arms', subCategory: 'Triceps', name: 'Overhead Extension Rope' },
    { category: 'Arms', subCategory: 'Triceps', name: 'Overhead Extension Bar' },
    { category: 'Arms', subCategory: 'Forearms', name: 'Wrist Curl' },
    { category: 'Arms', subCategory: 'Forearms', name: 'Reverse Wrist Curl' }
];

// --- HELPER: PASSWORD HASHING ---
async function hashPassword(password: string) {
    const encoder = new TextEncoder()
    const data = encoder.encode(password)
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

// --- BACKEND ROUTES ---

app.post('/auth/signup', async (c) => {
    const db = drizzle(c.env.DB)
    const body = await c.req.json()

    if (body.email) body.email = body.email.replace(/[^a-zA-Z0-9.@_+s-]/g, '').toLowerCase();

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

    if (!body.email || !body.password) { return c.json({ error: "Required fields missing" }, 400); }
    if (!emailRegex.test(body.email)) { return c.json({ error: "Invalid email format" }, 400); }
    if (!passwordRegex.test(body.password)) { return c.json({ error: "Password does not meet security requirements" }, 400); }

    const heightInMeters = (body.feet * 0.3048) + ((body.inches || 0) * 0.0254)
    const hashedPassword = await hashPassword(body.password)

    try {
        const newUser = await db.insert(users).values({
            email: body.email, password: hashedPassword, firstName: body.firstName, gender: body.gender, height: parseFloat(heightInMeters.toFixed(2))
        }).returning()
        return c.json({ message: "User created!", userId: newUser[0].id, height: newUser[0].height })
    } catch (e) {
        return c.json({ error: "Email already exists" }, 400)
    }
})

app.post('/auth/login', async (c) => {
    const db = drizzle(c.env.DB)
    const body = await c.req.json()

    if (body.email) body.email = body.email.replace(/[^a-zA-Z0-9.@_+s-]/g, '').toLowerCase();

    const user = await db.select().from(users).where(eq(users.email, body.email)).get()
    if (!user) return c.json({ error: "User not found" }, 404)

    const typedHash = await hashPassword(body.password)
    if (typedHash === user.password) {
        return c.json({ message: "Login successful!", user: { id: user.id, name: user.firstName, level: user.level, xp: user.xp, height: user.height } })
    } else {
        return c.json({ error: "Invalid password" }, 401)
    }
})

app.get('/exercises/:userId', async (c) => {
    const db = drizzle(c.env.DB);
    const userId = Number(c.req.param('userId'));

    const userExercises = await db.select().from(exercises).where(eq(exercises.userId, userId)).all();
    const defaultExercises = await db.select().from(exercises).where(isNull(exercises.userId)).all();

    return c.json([...defaultExercises, ...userExercises]);
});

app.get('/auth/sync/:userId', async (c) => {
    const userId = c.req.param('userId');
    const user = await c.env.DB.prepare("SELECT level, xp FROM users WHERE id = ?").bind(userId).first();
    return c.json(user);
});

app.post('/add-exercise', async (c) => {
    const db = drizzle(c.env.DB);
    const data = await c.req.json();
    if (!data.name || !data.category) return c.json({ error: "Missing name or category" }, 400);

    const result = await db.insert(exercises).values({
        userId: data.userId,
        category: data.category,
        subCategory: data.subCategory || null,
        name: data.name
    }).returning();
    return c.json({ message: 'Custom exercise added!', exercise: result[0] });
});

app.put('/edit-exercise', async (c) => {
    const db = drizzle(c.env.DB);
    const data = await c.req.json();

    if (!data.oldName || !data.newName || !data.newCategory) {
        return c.json({ error: "Missing required fields" }, 400);
    }

    await db.update(exercises)
        .set({
            name: data.newName,
            category: data.newCategory,
            subCategory: data.newSubCategory || null
        })
        .where(
            and(
                eq(exercises.name, data.oldName),
                or(eq(exercises.userId, data.userId), isNull(exercises.userId))
            )
        );

    await db.update(workouts)
        .set({
            exerciseName: data.newName,
            subCategory: data.newSubCategory || null
        })
        .where(
            and(
                eq(workouts.userId, data.userId),
                eq(workouts.exerciseName, data.oldName)
            )
        );

    return c.json({ message: "Exercise updated successfully" });
});

app.delete('/exercise', async (c) => {
    const db = drizzle(c.env.DB);
    const data = await c.req.json();

    await db.delete(exercises).where(
        and(
            eq(exercises.name, data.name),
            or(eq(exercises.userId, data.userId), isNull(exercises.userId))
        )
    );
    return c.json({ message: "Exercise deleted successfully" });
});

app.delete('/nuke-data/:userId', async (c) => {
    const db = drizzle(c.env.DB);
    const userId = Number(c.req.param('userId'));

    await db.delete(workouts).where(eq(workouts.userId, userId));
    await db.delete(exercises).where(eq(exercises.userId, userId));
    await db.update(users).set({ xp: 0, level: 1 }).where(eq(users.id, userId));

    return c.json({ message: "Data completely wiped. Fresh start!" });
});

app.post('/add-workout', async (c) => {
    const db = drizzle(c.env.DB)
    const data = await c.req.json()

    if (!data.exerciseName) { return c.json({ error: "Invalid workout values." }, 400) }

    const user = await db.select().from(users).where(eq(users.id, data.userId)).get()
    if (!user) return c.json({ error: "User not found" }, 404)

    let totalVolume = 0;
    if (data.setData && data.setData.length > 0) {
        data.setData.forEach((set: any) => {
            const effectiveWeight = data.equipment === 'Bodyweight' ? (Number(data.userBodyWeight) || 20) + Number(set.w) : Number(set.w);
            totalVolume += (effectiveWeight * Number(set.r));
        });
    } else {
        const baseWgt = data.equipment === 'Bodyweight' ? (Number(data.userBodyWeight) || 20) + Number(data.weight) : Number(data.weight);
        totalVolume = baseWgt * Number(data.reps) * Number(data.sets || 1);
    }

    const xpGained = Math.floor(totalVolume / 10);
    const newTotalXp = (user.xp || 0) + xpGained;
    const newLevel = Math.floor(Math.sqrt(newTotalXp / 100)) + 1;

    let bmi = user.bmi;
    if (data.userBodyWeight && data.userBodyWeight > 0 && user.height) {
        bmi = parseFloat((data.userBodyWeight / (user.height * user.height)).toFixed(2));
    }

    await db.update(users).set({ bmi: bmi, xp: newTotalXp, level: newLevel }).where(eq(users.id, user.id));

    const result = await db.insert(workouts).values({
        userId: user.id,
        exerciseName: data.exerciseName,
        subCategory: data.subCategory || null,
        equipment: data.equipment || 'Dumbbell',
        weight: data.weight || 0,
        reps: data.reps || 0,
        sets: data.sets || 1,
        userBodyWeight: data.userBodyWeight || 0,
        date: data.date,
        setData: data.setData
    }).returning()

    return c.json({ message: 'Success!', data: result[0], updatedBmi: bmi, newLevel: Number(newLevel), newXp: Number(newTotalXp), xpGained: Number(xpGained) })
})

app.post('/auth/forgot-password', async (c) => {
    const { email } = await c.req.json();
    const db = drizzle(c.env.DB);

    // 1. Check if the user exists
    const user = await db.select().from(users).where(eq(users.email, email)).get();

    if (!user) {
        // Security best practice: Always return a generic success message so hackers can't use this route to guess which emails are registered.
        return c.json({ success: true, message: "If that email exists, a reset link has been sent." });
    }

    // 2. Generate a secure random token and an expiration time (15 minutes from now)
    const token = crypto.randomUUID();
    const expiry = Date.now() + (15 * 60 * 1000);

    // 3. Save the token to the user's database row
    await db.update(users)
        .set({ resetToken: token, resetExpiry: expiry })
        .where(eq(users.id, user.id));

    // 4. Send the Email via Resend
    // 🟢 CHANGE THIS URL to your actual live website URL!
    // 🟢 FIX: Remove "/reset.html" from the URL
    const resetLink = `https://workout-tracker.akshat-dev.workers.dev/?token=${token}`;

    try {
        const resendResponse = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${c.env.RESEND_API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                from: 'StrongTrack <onboarding@resend.dev>', // Resend's free testing email address
                to: email, // Since you are on the free tier, this must be the email you registered Resend with
                subject: 'StrongTrack - Password Reset Request',
                html: `
                    <h2>StrongTrack Password Reset</h2>
                    <p>Click the link below to securely reset your password. This link will expire in 15 minutes.</p>
                    <a href="${resetLink}" style="padding: 10px 15px; background: #007bff; color: white; text-decoration: none; border-radius: 5px;">Reset Password</a>
                `
            })
        });

        if (!resendResponse.ok) {
            return c.json({
                error: "Password reset is currently in beta and only enabled for verified test emails."
            }, 403);
        }

        return c.json({ success: true, message: "If that email exists, a reset link has been sent." });

    } catch (error) {
        return c.json({ error: "Server error while processing request." }, 500);
    }
});

// 🛡️ RESET PASSWORD: Verifies the token and saves the new password
// 🛡️ RESET PASSWORD: Verifies the token and saves the new password
app.post('/auth/reset-password', async (c) => {
    const { token, newPassword } = await c.req.json();
    const db = drizzle(c.env.DB);

    // 1. Find the user holding this exact token
    const user = await db.select().from(users).where(eq(users.resetToken, token)).get();

    // 2. Check if token exists and hasn't expired (15 min limit)
    if (!user || !user.resetExpiry || Date.now() > user.resetExpiry) {
        return c.json({ error: "Invalid or expired reset link. Please request a new one." }, 400);
    }

    // 🟢 SECURE: Hash the new password before saving it to the database
    const securedPassword = await hashPassword(newPassword);

    // 3. Update the password and wipe the token so it can't be reused
    await db.update(users)
        .set({
            password: securedPassword,
            resetToken: null,
            resetExpiry: null
        })
        .where(eq(users.id, user.id));

    return c.json({ success: true, message: "Password updated successfully!" });
});

app.put('/workout/:id', async (c) => {
    const db = drizzle(c.env.DB)
    const id = Number(c.req.param('id'))
    const data = await c.req.json()

    await db.update(workouts).set({
        exerciseName: data.exerciseName,
        subCategory: data.subCategory || null,
        equipment: data.equipment || 'Dumbbell',
        weight: data.weight,
        reps: data.reps,
        sets: data.sets,
        setData: data.setData,
        userBodyWeight: data.userBodyWeight
    }).where(eq(workouts.id, id))
    return c.json({ message: `Workout updated successfully` })
})

app.get('/history/:userId', async (c) => {
    const db = drizzle(c.env.DB)
    const userId = Number(c.req.param('userId'))
    const userHistory = await db.select().from(workouts).where(eq(workouts.userId, userId)).all()
    return c.json(userHistory)
})

app.delete('/workout/:id', async (c) => {
    const db = drizzle(c.env.DB)
    const id = Number(c.req.param('id'))

    const workout = await db.select().from(workouts).where(eq(workouts.id, id)).get();
    if (!workout) return c.json({ error: "Workout not found" }, 404);

    let parsedSetData = workout.setData;
    if (typeof parsedSetData === 'string') {
        try { parsedSetData = JSON.parse(parsedSetData); } catch (e) { }
    }

    let volumeLost = 0;
    if (parsedSetData && Array.isArray(parsedSetData) && parsedSetData.length > 0) {
        parsedSetData.forEach((set: any) => {
            const effectiveW = workout.equipment === 'Bodyweight' ? (Number(workout.userBodyWeight) || 20) + Number(set.w) : Number(set.w);
            volumeLost += (effectiveW * Number(set.r));
        });
    } else {
        const baseW = workout.equipment === 'Bodyweight' ? (Number(workout.userBodyWeight) || 20) + Number(workout.weight) : Number(workout.weight);
        volumeLost = baseW * Number(workout.reps) * Number(workout.sets || 1);
    }

    volumeLost = Number(volumeLost) || 0;
    const xpLost = Math.floor(volumeLost / 10);

    const user = await db.select().from(users).where(eq(users.id, workout.userId)).get();
    let newTotalXp = 0;
    let newLevel = 1;

    if (user) {
        newTotalXp = Math.max(0, (user.xp || 0) - xpLost);
        newLevel = Math.floor(Math.sqrt(newTotalXp / 100)) + 1;
        await db.update(users).set({ xp: newTotalXp, level: newLevel }).where(eq(users.id, user.id));
    }

    await db.delete(workouts).where(eq(workouts.id, id))
    return c.json({ message: `Workout ${id} deleted successfully`, newLevel: newLevel, newXp: newTotalXp })
})

app.get('/seed-defaults', async (c) => {
    const db = drizzle(c.env.DB);

    let addedCount = 0;
    let cleanedCount = 0;

    for (const ex of defaultExercises) {
        const existingGlobal = await db.select().from(exercises).where(
            and(eq(exercises.name, ex.name), isNull(exercises.userId))
        ).get();

        if (!existingGlobal) {
            await db.insert(exercises).values({
                userId: null,
                category: ex.category,
                subCategory: ex.subCategory,
                name: ex.name
            });
            addedCount++;
        }

        const potentialDuplicates = await db.select().from(exercises).where(eq(exercises.name, ex.name)).all();

        for (const dup of potentialDuplicates) {
            if (dup.userId !== null) {
                await db.delete(exercises).where(eq(exercises.id, dup.id));
                cleanedCount++;
            }
        }
    }

    return c.json({
        message: "Database upgraded and cleaned successfully!",
        newDefaultsAdded: addedCount,
        personalDuplicatesRemoved: cleanedCount
    });
});

// 🛠️ ONE-TIME FIX: Retroactively upgrade all old users!
app.get('/admin/upgrade-old-users', async (c) => {
    try {
        // 1. Find every single user that currently exists in your database
        const users = await c.env.DB.prepare("SELECT id FROM users").all();

        // 2. Prepare the injection cannon
        const insertStmt = c.env.DB.prepare(
            "INSERT INTO exercises (userId, category, subCategory, name) VALUES (?, ?, ?, ?)"
        );

        // 3. Loop through every old user and give them the massive starter pack
        for (const user of users.results) {
            // 🟢 FIX 1: Matching your exact camelCase variable name!
            const batchCommands = defaultExercises.map((ex: any) =>
                insertStmt.bind(user.id, ex.category, ex.subCategory, ex.name)
            );
            await c.env.DB.batch(batchCommands);
        }

        return c.text("✅ SUCCESS: All old accounts have been upgraded with the new dictionary!");
    } catch (error: any) {
        // 🟢 FIX 2: Added ': any' so TypeScript knows it's safe to read error.message
        return c.text("❌ ERROR: " + error.message);
    }
});

// --- SMART ROUTINE ROUTES ---
app.get('/api/settings/:userId', async (c) => {
    const db = drizzle(c.env.DB);
    const userId = Number(c.req.param('userId'));

    // Fetch the user's data
    const user = await db.select().from(users).where(eq(users.id, userId)).get();
    if (!user) return c.json({ error: "User not found" }, 404);

    // Safely return their schedule and auto-rest preference
    return c.json({
        workoutDays: JSON.parse(user.workoutDays || '[1,2,3,4,5,6]'),
        // 🟢 FIX: Drizzle already converted this to a boolean for us!
        autoRestEnabled: user.autoRestEnabled || false
    });
});

app.put('/api/settings/:userId', async (c) => {
    const db = drizzle(c.env.DB);
    const userId = Number(c.req.param('userId'));
    const body = await c.req.json();

    // Update the database with their new schedule
    await db.update(users)
        .set({
            workoutDays: JSON.stringify(body.workoutDays),
            // 🟢 FIX: Drizzle expects a boolean here, not a 1 or 0
            autoRestEnabled: !!body.autoRestEnabled
        })
        .where(eq(users.id, userId));

    return c.json({ success: true });
});

app.get('/api/coach/:userId', async (c) => {
    const db = drizzle(c.env.DB);
    const userId = Number(c.req.param('userId'));

    // 1. Grab all workouts
    const allWorkouts = await db.select().from(workouts).where(eq(workouts.userId, userId)).all();

    if (allWorkouts.length === 0) {
        return c.json({ message: "You haven't logged any workouts yet! Hit the gym and come back for analysis." });
    }

    // 2. Sort by newest first to find your most recent workout day
    const sortedDesc = allWorkouts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const latestDate = new Date(sortedDesc[0].date);

    // Calculate the cutoff date (6 days prior to the latest workout, creating a 7-day window)
    const cutoffDate = new Date(latestDate);
    cutoffDate.setDate(latestDate.getDate() - 6);
    const cutoffDateStr = cutoffDate.toISOString().split('T')[0];

    // Filter to only include workouts inside this window
    const recent = sortedDesc.filter(w => w.date >= cutoffDateStr);

    // 3. Format the data into a readable string for the AI safely
    let historyText = "This Week's Workouts:\n";
    recent.forEach(w => {
        if (w.exerciseName !== 'Rest Day') {
            historyText += "- " + w.date + ": " + w.exerciseName + " (" + w.sets + " sets of " + w.reps + " reps at " + w.weight + "kg)\n";
        }
    });

    // 4. Give the AI its personality and instructions
    const prompt = `You are an elite sports data analyst and personal trainer. Analyze the following 7-day workout history. 
    Format your response strictly using basic HTML.
    
    Structure your analysis exactly like this:
    <b>📊 Weekly Stats:</b><br>(Provide a brief 1-sentence summary of their total effort and consistency this week)<br><br>
    
    <b>⚠️ Where You Are Lacking:</b><br>(Identify exactly which muscle groups or movement patterns they neglected based on the data)<br><br>
    
    <b>🚀 Action Plan:</b><br>
    <ul>
    <li>(Specific exercise to add next session to fix the imbalance)</li>
    <li>(Specific advice on rep ranges or volume based on what they did this week)</li>
    </ul><br>
    
    <b>🔥 Coach's Note:</b><br>(A highly motivating, hyped-up closing sentence to get them pumped for their next workout!)
    
    Workout History:
    ${historyText}`;

    try {
        // 5. Run the Llama 3 Model
        const response = await c.env.AI.run('@cf/meta/llama-3-8b-instruct', {
            messages: [
                // 🟢 Pass your awesome prompt (with the data) as the unbreakable SYSTEM rule
                { role: 'system', content: prompt },

                // 🟢 Use the USER message just to pull the trigger without letting it chat
                { role: 'user', content: 'Generate the report exactly as formatted above. Do not include any conversational greetings like "Hello" or "Here is your report".' }
            ],
            max_tokens: 800
        });

        return c.json({ message: response.response });
    } catch (err) {
        return c.json({ error: "The AI Coach is currently resting between sets. Try again in a minute!" }, 500);
    }
});



// --- BACKGROUND CRON JOB (THE GHOST WORKER) ---
export default {
    // 1. Keep your standard web routes running
    fetch: app.fetch,

    // 2. Add the scheduled background task
    async scheduled(event: any, env: Bindings, ctx: any) {
        const db = drizzle(env.DB);

        // Offset the server clock by +5:30 to match IST
        const istOffset = 5.5 * 60 * 60 * 1000;
        const localDate = new Date(new Date().getTime() + istOffset);

        const currentDayNum = localDate.getDay(); // 0 = Sunday, 1 = Monday, etc.
        const localDateStr = localDate.toISOString().split('T')[0];

        // Grab every user who flipped the Auto-Rest switch to "ON"
        const activeUsers = await db.select().from(users).where(eq(users.autoRestEnabled, true)).all();

        for (const user of activeUsers) {
            const routine = JSON.parse(user.workoutDays || '[1,2,3,4,5,6]');

            // If today is NOT one of their scheduled workout days...
            if (!routine.includes(currentDayNum)) {

                // Check if they already hit the gym and manually logged something anyway
                const existingWorkout = await db.select().from(workouts)
                    .where(and(
                        eq(workouts.userId, user.id),
                        eq(workouts.date, localDateStr)
                    )).get();

                // If the day is completely empty, inject the Rest Day!
                if (!existingWorkout) {
                    await db.insert(workouts).values({
                        userId: user.id,
                        exerciseName: 'Rest Day',
                        equipment: 'Bodyweight',
                        weight: 0,
                        reps: 0,
                        sets: 1,
                        userBodyWeight: 0,
                        date: localDateStr
                    });
                }
            }
        }
    }
};

