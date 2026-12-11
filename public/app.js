// 🟢 FIX 1: Changed to 'let' so it can actually capture the login layout!
let originalLoginHtml = '';

if (localStorage.getItem('strongtrack_theme') === 'light') {
    document.documentElement.classList.add('light-mode');
}

// GLOBAL STATE
let isLogin = false;
let editingWorkoutId = null;
let pendingDelete = null;
let workoutChart = null;
let bmiChartInstance = null;
let globalExercises = [];
let fullHistoryData = [];

// --- UTILITY FUNCTIONS ---
function toTitleCase(str) {
    if (!str) return '';
    return str.toLowerCase().split(' ').map(function (word) {
        return (word.charAt(0).toUpperCase() + word.slice(1));
    }).join(' ');
}

function toggleMenu() { document.body.classList.toggle('drawer-open'); }

function toggleTheme() {
    const isLight = document.documentElement.classList.toggle('light-mode');
    localStorage.setItem('strongtrack_theme', isLight ? 'light' : 'dark');

    if (window.navigator && window.navigator.vibrate) {
        window.navigator.vibrate([20, 30, 20]);
    }

    if (workoutChart || bmiChartInstance) {
        loadHistory();
    }
}

function addSetRow() {
    const container = document.getElementById('sets-container');
    const row = document.createElement('div');
    row.className = 'row-inputs set-row';
    row.style.cssText = 'margin-bottom: 10px; align-items: center;';
    row.innerHTML = '<div class="input-wrap" style="flex: 1;"><input type="number" class="set-weight" placeholder="kg" min="0"></div>' +
        '<span style="color: var(--muted); font-weight: bold; font-size: 1.2rem;">×</span>' +
        '<div class="input-wrap" style="flex: 1;"><input type="number" class="set-reps" placeholder="reps" min="1"></div>' +
        '<button class="btn-action btn-delete" onclick="this.parentElement.remove()" style="margin: 0; padding: 10px; border: none; background: transparent;">✖</button>';
    container.appendChild(row);
}

// --- PLATE MATH LOGIC ---
function togglePlateMath() {
    const eqSelect = document.getElementById('equipment');
    const mathContainer = document.getElementById('plate-math-container');

    if (eqSelect && eqSelect.value === 'Barbell') {
        mathContainer.style.display = 'block';
        if (window.navigator && window.navigator.vibrate) window.navigator.vibrate([20]);
    } else {
        mathContainer.style.display = 'none';
        document.getElementById('plates-input').value = '';
        document.getElementById('calc-total').innerText = 'Total: 20 kg';
    }
}

function calculatePlateMath() {
    const barWgt = parseFloat(document.getElementById('bar-weight').value) || 20;
    const platesStr = document.getElementById('plates-input').value;

    const exNameSelect = document.getElementById('exName');
    const exName = exNameSelect && exNameSelect.value ? exNameSelect.value.toLowerCase() : '';
    const isSingleSided = exName.indexOf('t-bar') !== -1 || exName.indexOf('landmine') !== -1;

    let platesTotal = 0;
    if (platesStr.trim() !== '') {
        const plates = platesStr.split(',').map(p => parseFloat(p.trim())).filter(n => !isNaN(n));
        const oneSideWgt = plates.reduce((sum, num) => sum + num, 0);
        platesTotal = isSingleSided ? oneSideWgt : oneSideWgt * 2;
    }

    const finalTotal = barWgt + platesTotal;
    document.getElementById('calc-total').innerText = 'Total: ' + finalTotal + ' kg';
    return finalTotal;
}

function applyPlateMath() {
    const totalWeight = calculatePlateMath();
    const setRows = document.querySelectorAll('.set-row');
    let appliedToEmpty = false;

    setRows.forEach(row => {
        const wInput = row.querySelector('.set-weight');
        if (wInput && (!wInput.value || wInput.value === '0')) {
            wInput.value = totalWeight;
            appliedToEmpty = true;
        }
    });

    if (!appliedToEmpty) {
        const container = document.getElementById('sets-container');
        const row = document.createElement('div');
        row.className = 'row-inputs set-row';
        row.style.cssText = 'margin-bottom: 10px; align-items: center;';

        row.innerHTML = '<div class="input-wrap" style="flex: 1;"><input type="number" class="set-weight" value="' + totalWeight + '" placeholder="kg" min="0"></div>' +
            '<span style="color: var(--muted); font-weight: bold; font-size: 1.2rem;">×</span>' +
            '<div class="input-wrap" style="flex: 1;"><input type="number" class="set-reps" placeholder="reps" min="1"></div>' +
            '<button class="btn-action btn-delete" onclick="this.parentElement.remove()" style="margin: 0; padding: 10px; border: none; background: transparent;">✖</button>';

        container.appendChild(row);
    }

    if (window.navigator && window.navigator.vibrate) {
        window.navigator.vibrate([30, 40, 30]);
    }
}

function togglePassword(inputId, btn) {
    const input = document.getElementById(inputId);
    const icon = btn.querySelector('svg');
    const isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';
    icon.innerHTML = isHidden
        ? '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>'
        : '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
    btn.style.color = isHidden ? 'var(--accent)' : '';
}

function toggleForm() {
    isLogin = !isLogin;
    document.getElementById('form-title').innerText = isLogin ? 'Welcome back' : 'Create your account';
    document.getElementById('signup-fields').style.display = isLogin ? 'none' : 'block';
    document.getElementById('main-btn').innerText = isLogin ? 'Log In' : 'Get Started';
    const toggle = document.getElementById('toggle');
    toggle.innerHTML = isLogin ? "Don't have an account? <span>Sign Up</span>" : "Already have an account? <span>Log In</span>";
    
    const currentButtonText = document.getElementById('main-btn').innerText;
    if (currentButtonText === 'Log In') {
        document.getElementById('forgot-pw-link').style.display = 'block';
    } else {
        document.getElementById('forgot-pw-link').style.display = 'none';
    }
}

async function handleSubmit() {
    let rawEmail = document.getElementById('email').value;
    const emailField = rawEmail.replace(/[^a-zA-Z0-9.@_+s-]/g, '').toLowerCase();
    const passwordField = document.getElementById('password').value.trim();

    if (!emailField || !passwordField) { alert("Please enter both email and password!"); return; }

    const endpoint = isLogin ? '/auth/login' : '/auth/signup';
    const payload = { email: emailField, password: passwordField };

    if (!isLogin) {
        payload.firstName = document.getElementById('firstName').value;
        payload.gender = document.getElementById('gender').value;
        payload.feet = Number(document.getElementById('feet').value);
        payload.inches = Number(document.getElementById('inches').value);
    }

    const btn = document.getElementById('main-btn');
    btn.innerText = 'Processing…';

    try {
        const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await res.json();

        if (res.ok) {
            const userId = isLogin ? data.user.id : data.userId;
            const levelDisplay = isLogin ? data.user.level : 1;
            const userHeight = isLogin ? data.user.height : data.height;
            const currentXp = isLogin ? data.user.xp : 0;
            const userNameStr = data.user ? data.user.name : "Athlete";

            localStorage.setItem('workout_user_id', userId);
            localStorage.setItem('workout_user_height', userHeight);

            let profiles = JSON.parse(localStorage.getItem('strongtrack_profiles') || '[]');
            profiles = profiles.filter(p => p.id != userId);
            profiles.push({
                id: userId,
                name: userNameStr,
                height: userHeight,
                level: levelDisplay,
                xp: currentXp
            });
            localStorage.setItem('strongtrack_profiles', JSON.stringify(profiles));
            localStorage.setItem('strongtrack_current_user_id', userId);

            localStorage.setItem('workout_user_name', userNameStr);
            localStorage.setItem('workout_user_level', levelDisplay);
            localStorage.setItem('workout_user_xp', currentXp);

            const themeToggle = document.getElementById('login-theme-toggle');
            if (themeToggle) themeToggle.style.display = 'none';

            if (isLogin) {
                const overlay = document.createElement('div');
                overlay.className = 'welcome-overlay';
                const firstName = userNameStr.split(' ')[0].toUpperCase();

                overlay.innerHTML = '<div class="welcome-text">WELCOME BACK, ' + firstName + '</div>' +
                    '<div class="welcome-sub">TIME TO LEVEL UP</div>';
                document.body.appendChild(overlay);

                if (window.navigator && window.navigator.vibrate) {
                    window.navigator.vibrate([30, 40, 30]);
                }

                renderDashboard(userNameStr, levelDisplay, currentXp);

                setTimeout(() => {
                    overlay.remove();
                }, 2500);

            } else {
                renderDashboard(userNameStr, levelDisplay, currentXp);
            }

        } else {
            if (isLogin) {
                btn.innerText = data.error || "Invalid password";
                btn.classList.add('btn-error');

                if (window.navigator && window.navigator.vibrate) {
                    window.navigator.vibrate([30, 40, 30, 40, 50]);
                }

                setTimeout(() => {
                    btn.classList.remove('btn-error');
                    btn.innerText = 'Log In';
                }, 1500);
            } else {
                alert("Error: " + data.error);
                btn.innerText = 'Get Started';
            }
        }
    } catch (err) {
        btn.innerText = 'System Error! Check Terminal.';
        btn.classList.add('btn-error');
        console.error("Crash details:", err);

        setTimeout(() => {
            btn.classList.remove('btn-error');
            btn.innerText = isLogin ? 'Log In' : 'Get Started';
        }, 3000);
    }
}

// 🟢 SUBMIT NEW PASSWORD FUNCTION
async function submitNewPassword() {
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');
    const newPassword = document.getElementById('newPasswordInput').value;
    const statusMsg = document.getElementById('resetStatusMsg');

    if (!newPassword || newPassword.length < 6) {
        statusMsg.style.color = "#ef4444"; // Red error color
        statusMsg.innerText = "Password must be at least 6 characters.";
        return;
    }

    statusMsg.style.color = "white";
    statusMsg.innerText = "Updating password...";

    try {
        const res = await fetch('/auth/reset-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: token, newPassword: newPassword })
        });

        // 🟢 FIX: Read the raw text first so we don't crash on HTML error pages
        const rawText = await res.text();
        let data;

        try {
            data = JSON.parse(rawText);
        } catch (parseError) {
            console.error("🚨 BACKEND CRASH LOG:", rawText);
            statusMsg.style.color = "#ef4444";
            statusMsg.innerText = "Server Error. Press F12 and check the Console!";
            return;
        }

        if (res.ok) {
            statusMsg.style.color = "#4ade80";
            statusMsg.innerText = "Success! Returning to login...";
            setTimeout(() => { window.location.href = '/'; }, 2000);
        } else {
            statusMsg.style.color = "#ef4444";
            statusMsg.innerText = data.error || "Failed to reset password.";
        }
    } catch (err) {
        statusMsg.style.color = "#ef4444";
        statusMsg.innerText = "Network error. Check connection.";
    }
}

function logout() {
    localStorage.removeItem('workout_user_id');
    localStorage.removeItem('workout_user_name');
    localStorage.removeItem('workout_user_level');
    localStorage.removeItem('workout_user_xp');
    window.location.reload();
}


function showForgotPasswordForm() {
    document.getElementById('main-container').style.display = 'none';

    const forgotCard = document.getElementById('forgot-request-container');
    forgotCard.style.display = 'flex';
    forgotCard.style.flexDirection = 'column'; // This forces the vertical stack!
}

function backToLogin() {
    document.getElementById('forgot-request-container').style.display = 'none';

    const mainCard = document.getElementById('main-container');
    mainCard.style.display = 'flex';
    mainCard.style.flexDirection = 'column'; // Ensures login screen also stays vertical
}

// 3. Send the email request to your backend
async function requestPasswordReset() {
    const email = document.getElementById('forgotEmail').value;
    const statusMsg = document.getElementById('forgotStatusMsg');

    if (!email) {
        statusMsg.style.color = "#f87171";
        statusMsg.innerText = "Please enter your email.";
        return;
    }

    statusMsg.style.color = "white";
    statusMsg.innerText = "Sending...";

    try {
        const res = await fetch('/auth/forgot-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
        const data = await res.json();

        if (res.ok) {
            statusMsg.style.color = "#4ade80";
            statusMsg.innerText = data.message || "Reset link sent! Check your inbox.";
        } else {
            statusMsg.style.color = "#f87171";
            statusMsg.innerText = data.error || "Something went wrong. Please try again.";
        }
    } catch (err) {
        statusMsg.style.color = "#f87171";
        statusMsg.innerText = "Network error. Try again.";
    }
}

function renderDashboard(userName, userLevel, currentXp = 0) {
    const xpForNextLevel = Math.pow(userLevel, 2) * 100;
    const xpForCurrentLevel = Math.pow(userLevel - 1, 2) * 100;
    const progressInCurrentLevel = currentXp - xpForCurrentLevel;
    const xpNeededForThisLevel = xpForNextLevel - xpForCurrentLevel;
    const progressPercent = Math.min(Math.max((progressInCurrentLevel / xpNeededForThisLevel) * 100, 0), 100);

    if (!document.getElementById('global-overlays')) {
        const overlays = document.createElement('div');
        overlays.id = 'global-overlays';
        overlays.innerHTML =
            '<div class="menu-overlay" onclick="toggleMenu()"></div>' +
            '<div class="side-drawer" id="sideMenu" style="display: flex; flex-direction: column;">' +
            '<div class="drawer-title">Settings</div>' +
            '<div class="menu-item" onclick="toggleTheme()">🌓 Switch Theme</div>' +
            '<div class="divider" style="margin: 10px 0;"></div>' +
            '<div class="menu-item" onclick="toggleMenu(); openRoutineModal()">📅 Weekly Routine</div>' +
            '<div class="menu-item" onclick="toggleMenu(); askAICoach()">🤖 Weekly AI Report</div>' +
            '<div class="menu-item" onclick="toggleMenu(); showFullHistoryModal()">📋 View Full History</div>' +
            '<div class="menu-item" onclick="toggleMenu(); addCustomExercisePrompt()">➕ Add Custom Exercise</div>' +
            '<div class="menu-item" onclick="toggleMenu(); showManageExercisesModal()">🗑️ Manage Exercises</div>' +
            '<div class="divider"></div>' +
            '<div class="menu-item" onclick="toggleMenu(); switchProfile()" style="color: var(--accent);">🔄 Switch Profile</div>' +
            '<div class="menu-item" onclick="toggleMenu(); removeAccount()" style="color: var(--accent3);">🚪 Remove Account from Device</div>' +
            '<div style="flex-grow: 1;"></div>' +
            '<div class="divider" style="margin-bottom: 10px;"></div>' +
            '<div class="menu-item danger" onclick="toggleMenu(); nukeDataPrompt()">⚠️ Erase Personal Data</div>' +
            '</div>' +

            '<div class="modal-overlay" id="routine-modal">' +
            '<div class="modal-content" style="max-width: 420px;">' +
            '<button class="modal-close" onclick="document.getElementById(\'routine-modal\').style.display=\'none\'">✖</button>' +
            '<div class="form-title" style="text-align: left; margin-bottom: 5px; font-size: 1.5rem;">Weekly Routine</div>' +
            '<p style="font-size: 0.85rem; color: var(--muted); margin-bottom: 25px;">Select the days you normally lift.</p>' +
            '<div class="day-selector" id="day-selector">' +
            '<button class="day-btn" data-day="1" onclick="toggleDay(this)">M</button>' +
            '<button class="day-btn" data-day="2" onclick="toggleDay(this)">T</button>' +
            '<button class="day-btn" data-day="3" onclick="toggleDay(this)">W</button>' +
            '<button class="day-btn" data-day="4" onclick="toggleDay(this)">T</button>' +
            '<button class="day-btn" data-day="5" onclick="toggleDay(this)">F</button>' +
            '<button class="day-btn" data-day="6" onclick="toggleDay(this)">S</button>' +
            '<button class="day-btn" data-day="0" onclick="toggleDay(this)">S</button>' +
            '</div>' +
            '<label style="display: flex; align-items: flex-start; gap: 15px; margin-top: 30px; cursor: pointer; background: rgba(99,210,255,0.05); padding: 15px; border-radius: var(--radius-sm); border: 1px solid rgba(99,210,255,0.1);">' +
            '<input type="checkbox" id="auto-rest-toggle" style="margin-top: 3px; width: 18px; height: 18px; accent-color: var(--accent);">' +
            '<div>' +
            '<div style="font-weight: bold; font-size: 0.9rem; color: var(--accent);">Auto-Log Rest Days</div>' +
            '<div style="font-size: 0.75rem; color: var(--text); margin-top: 4px;">StrongTrack will automatically log a Rest Day in the background on your days off to keep your streak alive.</div>' +
            '</div>' +
            '</label>' +
            '<button class="btn-save" id="save-routine-btn" onclick="saveRoutine()" style="margin-top: 25px;">Save Routine</button>' +
            '</div>' +
            '</div>' +

            '<div class="modal-overlay" id="history-modal">' +
            '<div class="modal-content" style="max-height: 90vh; display: flex; flex-direction: column;">' +
            '<button class="modal-close" onclick="closeModal()">✖</button>' +
            '<div class="form-title" style="text-align: left; margin-bottom: 15px; font-size: 1.5rem;">Full Workout Log</div>' +
            '<div style="display: flex; gap: 10px; margin-bottom: 15px; flex-wrap: wrap; background: var(--surface2); padding: 10px; border-radius: var(--radius-sm); border: 1px solid var(--border);">' +
            '<div class="input-wrap" style="flex: 1; min-width: 120px;">' +
            '<input type="text" id="hist-search" placeholder="Search exercise..." oninput="applyHistoryFilters()" style="padding: 8px; font-size: 0.85rem;">' +
            '</div>' +
            '<div class="input-wrap" style="flex: 1; min-width: 120px;">' +
            '<select id="hist-category" onchange="applyHistoryFilters()" style="padding: 8px; font-size: 0.85rem;">' +
            '<option value="ALL">All Areas</option>' +
            '</select>' +
            '</div>' +
            '<div class="input-wrap" style="flex: 1; min-width: 120px;">' +
            '<select id="hist-sort" onchange="applyHistoryFilters()" style="padding: 8px; font-size: 0.85rem;">' +
            '<option value="DATE_DESC">Newest First</option>' +
            '<option value="DATE_ASC">Oldest First</option>' +
            '<option value="VOL_DESC">Highest Volume</option>' +
            '</select>' +
            '</div>' +
            '</div>' +
            '<div id="full-history-list" class="history-container" style="flex: 1; overflow-y: auto;"></div>' +
            '</div>' +
            '</div>' +

            '<div class="modal-overlay" id="manage-exercises-modal">' +
            '<div class="modal-content">' +
            '<button class="modal-close" onclick="closeManageModal()">✖</button>' +
            '<div class="form-title" style="text-align: left; margin-bottom: 20px; font-size: 1.5rem;">Manage Exercises</div>' +
            '<p style="font-size: 0.85rem; color: var(--muted); margin-bottom: 15px;">Edit or delete exercises. Editing will automatically update your past workout history.</p>' +
            '<div id="exercise-list-container" class="history-container" style="max-height: 50vh; overflow-y: auto;"></div>' +
            '</div>' +
            '</div>' +

            '<div id="ai-toast" style="position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); background: var(--glass-bg); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); border: 1px solid rgba(99,210,255,0.4); color: var(--text); padding: 16px; border-radius: 12px; display: none; flex-direction: column; align-items: center; gap: 12px; box-shadow: 0 8px 32px rgba(0,0,0,0.5); z-index: 1000; font-size: 0.9rem; transition: transform 0.3s ease-out, opacity 0.3s ease-out; width: 90%; max-width: 340px; text-align: center;">' +
            '<div style="font-weight: 600; font-size: 1rem; color: var(--accent);">🤖 Weekly Report Ready!</div>' +
            '<div style="font-size: 0.8rem; color: var(--muted); line-height: 1.4;">Your AI Coach has crunched your numbers. Ready to see your progress?</div>' +
            '<div style="display: flex; gap: 10px; width: 100%; margin-top: 4px;">' +
            '<button onclick="dismissAIToast()" style="flex: 1; background: transparent; border: 1px solid var(--muted); color: var(--text); padding: 8px; border-radius: 6px; cursor: pointer; transition: all 0.2s;">Dismiss</button>' +
            '<button onclick="openAIReportFromToast()" style="flex: 1; background: var(--accent); color: #080b12; border: none; padding: 8px; border-radius: 6px; font-weight: bold; cursor: pointer; transition: all 0.2s;">View Report</button>' +
            '</div>' +
            '</div>';

        document.body.insertAdjacentElement('afterbegin', overlays);
        setupAIToastSwipe();
    }

    document.getElementById('main-container').style.maxWidth = '980px';
    document.getElementById('main-container').style.margin = '0 auto';
    document.getElementById('main-container').innerHTML =
        '<div class="dash-header">' +
        '<div style="display: flex; gap: 15px; align-items: flex-start;">' +
        '<button onclick="toggleMenu()" style="background:none; border:none; color:var(--text); font-size:1.8rem; cursor:pointer; padding: 0; outline: none; margin-top: 2px;">☰</button>' +
        '<div>' +
        '<div class="dash-username">' + userName.trim().split(' ')[0] + '\'s Dashboard</div>' +
        '<div class="dash-subtitle" style="display: flex; gap: 10px; align-items: center;">' +
        '<span>Performance Tracker</span>' +
        '<div id="user-level-badge" style="background: var(--accent); color: #080b12; padding: 2px 8px; border-radius: 8px; font-weight: 800; font-size: 0.75rem; box-shadow: 0 2px 8px rgba(99,210,255,0.25); letter-spacing: 0.5px;">Lv. ' + (userLevel || 1) + '</div>' +
        '</div>' +
        '</div>' +
        '</div>' +
        '</div>' +

        '<div id="weight-checkin-zone"></div>' +

        '<div style="margin-bottom: 25px; background: var(--surface2); padding: 15px; border-radius: var(--radius-sm); border: 1px solid var(--border);">' +
        '<div style="display: flex; justify-content: space-between; font-size: 0.75rem; font-weight: 700; color: var(--muted); margin-bottom: 8px; text-transform: uppercase;">' +
        '<span id="xp-text-total">Total XP: ' + currentXp + '</span>' +
        '<span id="xp-text-remaining">' + Math.floor(progressInCurrentLevel) + ' / ' + xpNeededForThisLevel + ' to Lv. ' + (userLevel + 1) + '</span>' +
        '</div>' +
        '<div style="width: 100%; height: 8px; background: rgba(255,255,255,0.05); border-radius: 10px; overflow: hidden; border: 1px solid var(--border);">' +
        '<div id="xp-progress-fill" style="width: ' + progressPercent + '%; height: 100%; background: linear-gradient(90deg, var(--accent), #a8edff); transition: width 1s ease-out;"></div>' +
        '</div>' +
        '</div>' +

        '<div class="dashboard-layout">' +
        '<div class="form-section">' +
        '<div class="section-label" id="form-header">Log Workout</div>' +
        '<div class="row-inputs">' +
        '<div class="field-group">' +
        '<label class="field-label">Target Area</label>' +
        '<div class="input-wrap">' +
        '<select id="exCategory" onchange="updateExDropdown()">' +
        '<option value="" disabled selected>Loading...</option>' +
        '</select>' +
        '</div>' +
        '</div>' +
        '<div class="field-group" id="subCategory-group" style="display: none;">' +
        '<label class="field-label">Muscle Type</label>' +
        '<div class="input-wrap">' +
        '<select id="subCategory" onchange="filterFinalExercises()">' +
        '<option value="" disabled selected>Select Muscle</option>' +
        '</select>' +
        '</div>' +
        '</div>' +
        '</div>' +

        '<div class="row-inputs" style="margin-bottom: 12px;">' +
        '<div class="field-group">' +
        '<label class="field-label">Exercise</label>' +
        '<div class="input-wrap">' +
        '<select id="exName">' +
        '<option value="" disabled selected>Select Area First</option>' +
        '</select>' +
        '</div>' +
        '</div>' +
        '<div class="field-group">' +
        '<label class="field-label">Equipment</label>' +
        '<div class="input-wrap">' +
        '<select id="equipment" onchange="togglePlateMath()">' +
        // 🟢 FIX: Alphabetized the static equipment list!
        '<option value="Barbell">Barbell</option>' +
        '<option value="Bodyweight">Bodyweight</option>' +
        '<option value="Cable">Cable</option>' +
        '<option value="Dumbbell" selected>Dumbbell</option>' +
        '<option value="Machine">Machine</option>' +
        '<option value="Plates">Plates</option>' +
        '</select>' +
        '</div>' +
        '</div>' +
        '</div>' +

        '<div id="plate-math-container" style="display: none; background: rgba(99,210,255,0.05); border: 1px solid var(--border-hover); border-radius: var(--radius-sm); padding: 15px; margin-bottom: 15px;">' +
        '<div style="font-size: 0.75rem; color: var(--accent); margin-bottom: 10px; text-transform: uppercase; font-weight: 700; letter-spacing: 1px; display: flex; justify-content: space-between;">' +
        '<span>Plate Math Calculator</span>' +
        '<span id="calc-total" style="color: var(--text);">Total: 20 kg</span>' +
        '</div>' +
        '<div class="row-inputs" style="align-items: flex-end;">' +
        '<div class="field-group" style="margin-bottom: 0;">' +
        '<label class="field-label" style="font-size: 0.65rem;">Bar Weight (kg)</label>' +
        '<div class="input-wrap">' +
        '<select id="bar-weight" onchange="calculatePlateMath()" style="padding: 8px; font-size: 0.85rem;">' +
        '<option value="20" selected>20 kg (Standard)</option>' +
        '<option value="15">15 kg (Women\'s/EZ)</option>' +
        '<option value="10">10 kg (Short Bar)</option>' +
        '</select>' +
        '</div>' +
        '</div>' +
        '<div class="field-group" style="margin-bottom: 0;">' +
        '<label class="field-label" style="font-size: 0.65rem;">Plates on ONE side</label>' +
        '<div class="input-wrap">' +
        // 🟢 FIX: 'inputmode' forces the phone's number dialpad without breaking the comma functionality!
        '<input type="text" inputmode="decimal" pattern="[0-9., ]*" id="plates-input" placeholder="e.g. 5, 2.5" oninput="calculatePlateMath()" style="padding: 8px; font-size: 0.85rem;">' +
        '</div>' +
        '</div>' +
        '<button class="btn-primary" onclick="applyPlateMath()" style="margin-top: 0; padding: 8px 12px; width: auto; font-size: 0.85rem;">Apply</button>' +
        '</div>' +
        '<div style="font-size: 0.65rem; color: var(--muted); margin-top: 8px;">Separate plates with commas. Applies total to all empty sets.</div>' +
        '</div>' +

        '<div class="section-label" style="margin-top: 15px;">Your Sets</div>' +
        '<div id="sets-container">' +
        '<div class="row-inputs set-row" style="margin-bottom: 10px; align-items: center;">' +
        '<div class="input-wrap" style="flex: 1;"><input type="number" class="set-weight" placeholder="kg" min="0"></div>' +
        '<span style="color: var(--muted); font-weight: bold; font-size: 1.2rem;">×</span>' +
        '<div class="input-wrap" style="flex: 1;"><input type="number" class="set-reps" placeholder="reps" min="1"></div>' +
        '</div>' +
        '</div>' +
        '<button type="button" class="btn-dashed" onclick="addSetRow()">+ Add Another Set</button>' +

        '<button class="btn-save" id="save-btn" onclick="logWorkout()">Save Workout</button>' +

        '<div style="margin-top:10px;">' +
        '<button class="btn-cancel" id="cancel-btn" onclick="cancelEdit()" style="display: none; width: 100%;">Cancel Edit</button>' +
        '</div>' +

        '<div class="status-msg" id="log-status" style="margin-top: 15px;"></div>' +

        '</div>' +

        '<div class="history-section">' +
        '<div class="progress-top">' +
        '<div class="section-label" style="margin-bottom:0; flex:1;">Progress</div>' +
        '<select class="filter-select" id="exercise-filter" onchange="loadHistory()">' +
        '<option value="ALL">All Target Areas</option>' +
        '</select>' +
        '</div>' +
        '<div class="chart-wrap">' +
        '<div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px; text-transform: uppercase; letter-spacing: 1px;">Volume Progress</div>' +
        '<canvas id="progressChart" style="max-height: 200px;"></canvas>' +
        '</div>' +
        '<div class="chart-wrap" style="margin-bottom: 30px;">' +
        '<div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px; text-transform: uppercase; letter-spacing: 1px;">BMI Tracker</div>' +
        '<canvas id="bmiChart" style="max-height: 180px;"></canvas>' +
        '</div>' +

        '<div class="section-label">Recent History (Last 5)</div>' +
        '<div id="history-list" class="history-container">' +
        '<p style="color: var(--muted); text-align: center; padding: 20px;">Loading…</p>' +
        '</div>' +
        '</div>' +
        '</div>';

    fetchExerciseDictionary();
    loadHistory();
    triggerDailyWeightCheck();

    setTimeout(() => {
        const userId = localStorage.getItem('workout_user_id');
        if (!userId) return;

        const lastReportTime = localStorage.getItem('last_ai_report_' + userId);
        const now = new Date().getTime();
        const sevenDaysInMillis = 7 * 24 * 60 * 60 * 1000;

        if (!lastReportTime || (now - parseInt(lastReportTime)) > sevenDaysInMillis) {
            const aiToast = document.getElementById('ai-toast');
            if (aiToast) {
                aiToast.style.display = 'flex';
                localStorage.setItem('last_ai_report_' + userId, now.toString());
            }
        }
    }, 1500);
}

async function fetchExerciseDictionary() {
    const userId = localStorage.getItem('workout_user_id');
    try {
        const res = await fetch('/exercises/' + userId);
        const rawExercises = await res.json();

        // 🟢 FIX 1: Sort the master list alphabetically by exercise name!
        globalExercises = rawExercises.sort((a, b) => a.name.localeCompare(b.name));

        // 🟢 FIX 2: Extract the target areas and alphabetize them too!
        const categories = [...new Set(globalExercises.map(e => e.category))].filter(Boolean).sort();

        let catHtml = '<option value="" disabled selected>Select Target Area</option>';
        categories.forEach(c => catHtml += '<option value="' + c + '">' + c + '</option>');
        document.getElementById('exCategory').innerHTML = catHtml;
    } catch (e) { console.error("Failed to load dictionary."); }
}

function updateExDropdown() {
    const selectedCat = document.getElementById('exCategory').value;
    const filtered = globalExercises.filter(e => e.category === selectedCat);

    let uniqueSubCats = [...new Set(filtered.map(e => e.subCategory))].filter(Boolean).sort();

    const subGroup = document.getElementById('subCategory-group');
    const subSelect = document.getElementById('subCategory');
    const exSelect = document.getElementById('exName');

    if (selectedCat.toLowerCase() === 'arms' || uniqueSubCats.length > 0) {
        if (uniqueSubCats.length === 0 && selectedCat.toLowerCase() === 'arms') {
            uniqueSubCats = ['Biceps', 'Triceps', 'Forearms'];
        }

        subGroup.style.display = 'block';
        let subHtml = '<option value="" disabled selected>Select Muscle</option>';
        uniqueSubCats.forEach(sub => subHtml += '<option value="' + sub + '">' + sub + '</option>');
        subSelect.innerHTML = subHtml;

        exSelect.innerHTML = '<option value="" disabled selected>Select Muscle First</option>';
    } else {
        subGroup.style.display = 'none';
        subSelect.value = "";

        let exHtml = '<option value="" disabled selected>Select Exercise</option>';
        filtered.forEach(e => exHtml += '<option value="' + e.name + '">' + e.name + '</option>');
        exSelect.innerHTML = exHtml;
    }
}

function filterFinalExercises() {
    const selectedCat = document.getElementById('exCategory').value;
    const selectedSubCat = document.getElementById('subCategory').value;

    const filtered = globalExercises.filter(e =>
        e.category === selectedCat &&
        e.subCategory === selectedSubCat
    );

    let exHtml = '<option value="" disabled selected>Select Exercise</option>';
    filtered.forEach(e => exHtml += '<option value="' + e.name + '">' + e.name + '</option>');
    document.getElementById('exName').innerHTML = exHtml;
}

async function addCustomExercisePrompt() {
    const rawCategory = prompt("Enter Target Area (e.g., Chest, Core, Arms):");
    if (!rawCategory) return;

    const category = toTitleCase(rawCategory.trim());

    let subCategory = null;
    if (category.toLowerCase() === 'arms') {
        const rawSub = prompt("Enter Muscle Type (e.g., Biceps, Triceps, Forearms):");
        if (!rawSub) return;
        subCategory = toTitleCase(rawSub.trim());
    }

    const rawName = prompt("Enter Custom Exercise Name:");
    if (!rawName) return;

    const name = toTitleCase(rawName.trim());

    const userId = localStorage.getItem('workout_user_id');
    try {
        const res = await fetch('/add-exercise', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: Number(userId),
                category: category,
                subCategory: subCategory,
                name: name
            })
        });
        if (res.ok) {
            alert("Custom exercise added successfully!");
            fetchExerciseDictionary();
        }
    } catch (e) { alert("Error adding exercise."); }
}

function showManageExercisesModal() {
    document.getElementById('manage-exercises-modal').style.display = 'flex';
    renderManageExercises();
}

function closeManageModal() {
    document.getElementById('manage-exercises-modal').style.display = 'none';
}

function renderManageExercises() {
    const container = document.getElementById('exercise-list-container');
    let html = '<table><tbody>';

    const sorted = [...globalExercises].sort((a, b) => a.name.localeCompare(b.name));

    sorted.forEach(ex => {
        const safeName = ex.name.replace(/"/g, '&quot;');
        const safeCat = ex.category.replace(/"/g, '&quot;');
        const safeSub = ex.subCategory ? ex.subCategory.replace(/"/g, '&quot;') : '';
        const subText = ex.subCategory ? ' (' + ex.subCategory + ')' : '';

        html += '<tr>' +
            '<td>' +
            '<span class="ex-name">' + ex.name + '</span>' +
            '<span class="ex-weight" style="color: var(--accent3);">' + ex.category + subText + '</span>' +
            '</td>' +
            '<td class="actions-cell">' +
            '<button class="btn-action btn-edit" onclick="promptEditExercise(&quot;' + safeName + '&quot;, &quot;' + safeCat + '&quot;, &quot;' + safeSub + '&quot;)">Edit</button>' +
            '<button class="btn-action btn-delete" onclick="deleteExerciseItem(&quot;' + safeName + '&quot;)">Del</button>' +
            '</td>' +
            '</tr>';
    });
    html += '</tbody></table>';
    container.innerHTML = html;
}

async function promptEditExercise(oldName, oldCat, oldSubCat) {
    const newCat = prompt("Edit Target Area:", oldCat);
    if (!newCat) return;

    let newSubCat = null;
    if (newCat.trim().toLowerCase() === 'arms') {
        const sub = prompt("Edit Muscle Type:", oldSubCat || "");
        if (!sub) return;
        newSubCat = sub.trim();
    }

    const newName = prompt("Edit Exercise Name:", oldName);
    if (!newName) return;

    const userId = localStorage.getItem('workout_user_id');
    try {
        const res = await fetch('/edit-exercise', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: Number(userId),
                oldName: oldName,
                newCategory: newCat.trim(),
                newSubCategory: newSubCat,
                newName: newName.trim()
            })
        });
        if (res.ok) {
            await fetchExerciseDictionary();
            renderManageExercises();
            if (document.getElementById('exCategory').value) {
                updateExDropdown();
            }
            loadHistory();
        } else {
            alert("Failed to edit exercise.");
        }
    } catch (e) { alert("Error editing exercise."); }
}

async function deleteExerciseItem(name) {
    if (!confirm('Are you sure you want to completely delete "' + name + '" from your dropdown lists?')) return;

    const userId = localStorage.getItem('workout_user_id');
    try {
        const res = await fetch('/exercise', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name, userId: Number(userId) })
        });
        if (res.ok) {
            await fetchExerciseDictionary();
            renderManageExercises();
            if (document.getElementById('exCategory').value) {
                updateExDropdown();
            }
        }
    } catch (e) { alert("Failed to delete exercise."); }
}

async function nukeDataPrompt() {
    const confirm1 = confirm("WARNING: This will permanently erase ALL your workouts and reset your Level to 1.");
    if (confirm1) {
        const confirm2 = prompt("Type 'DELETE' to confirm your data erasure.");
        if (confirm2 === "DELETE") {
            const userId = localStorage.getItem('workout_user_id');
            await fetch('/nuke-data/' + userId, { method: 'DELETE' });
            alert("Data erased. Fresh start!");
            window.location.reload();
        } else {
            alert("Erasure cancelled.");
        }
    }
}

function showFullHistoryModal() {
    document.getElementById('history-modal').style.display = 'flex';

    const catSelect = document.getElementById('hist-category');
    if (catSelect) {
        const uniqueCats = [...new Set(globalExercises.map(e => e.category))].filter(Boolean);
        let catOptions = '<option value="ALL">All Areas</option>';
        uniqueCats.forEach(c => {
            catOptions += '<option value="' + c + '">' + c + '</option>';
        });
        catSelect.innerHTML = catOptions;
    }

    const searchInput = document.getElementById('hist-search');
    if (searchInput) searchInput.value = '';

    const sortSelect = document.getElementById('hist-sort');
    if (sortSelect) sortSelect.value = 'DATE_DESC';

    applyHistoryFilters();
}

function applyHistoryFilters() {
    const searchInput = document.getElementById('hist-search');
    const catSelect = document.getElementById('hist-category');
    const sortSelect = document.getElementById('hist-sort');

    const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';
    const category = catSelect ? catSelect.value : 'ALL';
    const sortMode = sortSelect ? sortSelect.value : 'DATE_DESC';

    let filtered = [...fullHistoryData];

    if (searchTerm) {
        filtered = filtered.filter(w => w.exerciseName.toLowerCase().includes(searchTerm));
    }

    if (category !== 'ALL') {
        const validExercises = globalExercises.filter(e => e.category === category).map(e => e.name);
        filtered = filtered.filter(w => validExercises.includes(w.exerciseName));
    }

    filtered.forEach(w => {
        let vol = 0;
        if (w.setData && w.setData.length > 0) {
            w.setData.forEach(s => {
                const effectiveW = w.equipment === 'Bodyweight' ? (Number(w.userBodyWeight) || 20) + Number(s.w) : Number(s.w);
                vol += (effectiveW * Number(s.r));
            });
        } else {
            const baseW = w.equipment === 'Bodyweight' ? (Number(w.userBodyWeight) || 20) + Number(w.weight) : Number(w.weight);
            vol = baseW * Number(w.reps) * Number(w.sets || 1);
        }
        w._tempVolume = vol || 0;
    });

    filtered.sort((a, b) => {
        if (sortMode === 'DATE_DESC') {
            return new Date(a.date) - new Date(b.date);
        } else if (sortMode === 'DATE_ASC') {
            return new Date(b.date) - new Date(a.date);
        } else if (sortMode === 'VOL_DESC') {
            return a._tempVolume - b._tempVolume;
        }
        return 0;
    });

    renderHistoryTable(filtered, 'full-history-list');
}

function closeModal() {
    document.getElementById('history-modal').style.display = 'none';
    loadHistory();
}

async function logWorkout() {
    const exNameSelect = document.getElementById('exName');
    if (!exNameSelect || !exNameSelect.value) {
        alert("Please select an Area and an Exercise from the dropdown menus.");
        return;
    }
    const exNameRaw = exNameSelect.value;

    const subCatSelect = document.getElementById('subCategory');
    const subCatValue = subCatSelect && subCatSelect.value !== "" ? subCatSelect.value : null;

    const equipmentSelect = document.getElementById('equipment');
    let equipmentValue = equipmentSelect ? equipmentSelect.value : 'Dumbbell';

    if (equipmentValue === 'Barbell') {
        const barWgtInput = document.getElementById('bar-weight');
        const specificBarWgt = barWgtInput ? barWgtInput.value : '20';
        equipmentValue = 'Barbell (' + specificBarWgt + 'kg)';
    }

    const setRows = document.querySelectorAll('.set-row');
    const setArray = [];
    let maxWeight = 0;
    let totalReps = 0;

    setRows.forEach(row => {
        const w = Number(row.querySelector('.set-weight').value);
        const r = Number(row.querySelector('.set-reps').value);
        if (w >= 0 && r > 0) {
            setArray.push({ w: w, r: r });
            if (w > maxWeight) maxWeight = w;
            totalReps += r;
        }
    });

    if (setArray.length === 0) {
        alert("Hold up! Fill out at least one valid set.");
        return;
    }

    const userId = localStorage.getItem('workout_user_id');
    const btn = document.getElementById('save-btn');
    btn.innerText = 'Saving…';

    const today = new Date();
    const localDateStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');

    const dailyWeightKey = 'strongtrack_weight_' + userId + '_' + localDateStr;
    const storedTodayWeight = parseFloat(localStorage.getItem(dailyWeightKey)) || 0;

    const payload = {
        userId: Number(userId),
        exerciseName: exNameRaw.trim(),
        subCategory: subCatValue,
        equipment: equipmentValue,
        weight: maxWeight,
        reps: totalReps,
        sets: setArray.length,
        setData: setArray,
        userBodyWeight: storedTodayWeight,
        date: localDateStr
    };

    const method = editingWorkoutId ? 'PUT' : 'POST';
    const endpoint = editingWorkoutId ? '/workout/' + editingWorkoutId : '/add-workout';

    try {
        const res = await fetch(endpoint, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const textResponse = await res.text();

        if (res.ok) {
            const data = JSON.parse(textResponse);

            const currentLevelText = document.getElementById('user-level-badge').innerText;
            const oldLevel = parseInt(currentLevelText.replace(/\D/g, '')) || 1;

            if (data.newLevel > oldLevel) {
                if (window.navigator && window.navigator.vibrate) {
                    window.navigator.vibrate([150, 30, 150, 30, 50, 50, 50, 50, 500]);
                }

                const originalBadge = document.getElementById('user-level-badge');
                const ghost = originalBadge.cloneNode(true);
                const rect = originalBadge.getBoundingClientRect();

                ghost.style.position = 'fixed';
                ghost.style.top = rect.top + 'px';
                ghost.style.left = rect.left + 'px';
                ghost.style.width = rect.width + 'px';
                ghost.style.height = rect.height + 'px';
                ghost.style.zIndex = '1000';
                ghost.style.transition = 'all 0.8s cubic-bezier(0.68, -0.55, 0.265, 1.55)';
                document.body.appendChild(ghost);

                originalBadge.style.visibility = 'hidden';

                setTimeout(() => {
                    ghost.style.top = '50%';
                    ghost.style.left = '50%';
                    ghost.style.transform = 'translate(-50%, -50%) scale(2)';
                    ghost.style.boxShadow = '0 0 50px var(--accent)';
                }, 10);

                setTimeout(() => {
                    ghost.style.animation = 'level-explode 0.5s forwards';

                    const newBadge = originalBadge.cloneNode(true);
                    newBadge.innerText = 'Lv. ' + data.newLevel;
                    newBadge.style.position = 'fixed';
                    newBadge.style.top = '50%';
                    newBadge.style.left = '50%';
                    newBadge.style.transform = 'translate(-50%, -50%) scale(0)';
                    newBadge.style.zIndex = '1001';
                    newBadge.style.backgroundColor = 'var(--success)';
                    newBadge.style.boxShadow = '0 0 30px var(--success)';
                    document.body.appendChild(newBadge);

                    setTimeout(() => {
                        newBadge.style.transition = 'all 0.5s ease-out';
                        newBadge.style.transform = 'translate(-50%, -50%) scale(1.5)';

                        setTimeout(() => {
                            newBadge.style.top = rect.top + 'px';
                            newBadge.style.left = rect.left + 'px';
                            newBadge.style.transform = 'scale(1)';

                            setTimeout(() => {
                                originalBadge.innerText = 'Lv. ' + data.newLevel;
                                originalBadge.style.visibility = 'visible';
                                originalBadge.style.background = 'var(--accent)';
                                originalBadge.style.color = '#080b12';

                                ghost.remove();
                                newBadge.remove();
                            }, 500);
                        }, 1500);
                    }, 100);
                }, 1000);
            } else if (window.navigator && window.navigator.vibrate) {
                window.navigator.vibrate([60]);
            }

            if (!editingWorkoutId && data.newLevel !== undefined) {
                const currentBase = (data.newLevel - 1) ** 2 * 100;
                const nextReq = data.newLevel ** 2 * 100;
                const safeCurrentXp = data.newXp || 0;

                localStorage.setItem('workout_user_level', data.newLevel);
                localStorage.setItem('workout_user_xp', safeCurrentXp);

                const fillPercent = Math.max(0, Math.min(100, ((safeCurrentXp - currentBase) / (nextReq - currentBase)) * 100));

                const barElement = document.getElementById('xp-progress-fill');
                if (barElement) barElement.style.width = fillPercent + '%';

                const totalTextElement = document.getElementById('xp-text-total');
                if (totalTextElement) totalTextElement.innerText = 'Total XP: ' + safeCurrentXp.toLocaleString();

                const remainingTextElement = document.getElementById('xp-text-remaining');
                if (remainingTextElement) remainingTextElement.innerText = Math.floor(safeCurrentXp - currentBase).toLocaleString() + ' / ' + (nextReq - currentBase).toLocaleString() + ' to Lv. ' + (data.newLevel + 1);

                document.getElementById('user-level-badge').innerText = 'Lv. ' + data.newLevel;
                updateProfileStats(userId, data.newLevel, safeCurrentXp);
            }

            document.getElementById('log-status').innerText = editingWorkoutId ? "✓ Workout updated!" : "✓ Saved! BMI: " + data.updatedBmi;
            cancelEdit();
            loadHistory();
        } else {
            alert("Crash Details:\n\n" + textResponse);
            btn.innerText = 'Save Workout';
        }
    } catch (err) {
        console.error(err);
        alert("Frontend Error: " + err.message);
        btn.innerText = editingWorkoutId ? 'Update Workout' : 'Save Workout';
    }
}

function editWorkout(id, name, weight, reps, sets, encodedSetData, subCategory, equipment, userBodyWeight, workoutDate) {
    editingWorkoutId = id;
    document.getElementById('form-header').innerText = 'Update Workout';

    const exObj = globalExercises.find(e => e.name === name);
    if (exObj) {
        document.getElementById('exCategory').value = exObj.category;
        updateExDropdown();

        if (subCategory && subCategory !== 'null' && subCategory !== 'undefined') {
            document.getElementById('subCategory').value = subCategory;
            filterFinalExercises();
        }

        document.getElementById('exName').value = name;
    } else {
        document.getElementById('exName').innerHTML += '<option value="' + name + '">' + name + '</option>';
        document.getElementById('exName').value = name;
    }

    if (equipment && equipment !== 'null') {
        if (equipment.indexOf('Barbell') !== -1) {
            document.getElementById('equipment').value = 'Barbell';
            const match = equipment.match(/\((\d+)kg\)/);
            if (match && document.getElementById('bar-weight')) {
                document.getElementById('bar-weight').value = match[1];
            }
        } else {
            document.getElementById('equipment').value = equipment;
        }
    }

    if (typeof togglePlateMath === 'function') {
        togglePlateMath();
    }

    const bwInput = document.getElementById('bodyWgt');
    if (bwInput) {
        bwInput.value = userBodyWeight > 0 ? userBodyWeight : '';

        const today = new Date();
        const localDateStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');

        if (workoutDate && workoutDate !== localDateStr) {
            bwInput.disabled = true;
            bwInput.style.opacity = '0.5';
            bwInput.style.cursor = 'not-allowed';
        } else {
            bwInput.disabled = false;
            bwInput.style.opacity = '1';
            bwInput.style.cursor = 'text';
        }
    }

    let setsHtml = '';
    if (encodedSetData && encodedSetData !== 'null') {
        const setDataArray = JSON.parse(decodeURIComponent(encodedSetData));
        setDataArray.forEach(set => {
            setsHtml += '<div class="row-inputs set-row" style="margin-bottom: 10px; align-items: center;">' +
                '<div class="input-wrap" style="flex: 1;"><input type="number" class="set-weight" value="' + set.w + '" placeholder="kg" min="0"></div>' +
                '<span style="color: var(--muted); font-weight: bold; font-size: 1.2rem;">×</span>' +
                '<div class="input-wrap" style="flex: 1;"><input type="number" class="set-reps" value="' + set.r + '" placeholder="reps" min="1"></div>' +
                '<button class="btn-action btn-delete" onclick="this.parentElement.remove()" style="margin: 0; padding: 10px; border: none; background: transparent;">✖</button>' +
                '</div>';
        });
    } else {
        setsHtml = '<div class="row-inputs set-row" style="margin-bottom: 10px; align-items: center;">' +
            '<div class="input-wrap" style="flex: 1;"><input type="number" class="set-weight" value="' + weight + '" placeholder="kg" min="0"></div>' +
            '<span style="color: var(--muted); font-weight: bold; font-size: 1.2rem;">×</span>' +
            '<div class="input-wrap" style="flex: 1;"><input type="number" class="set-reps" value="' + reps + '" placeholder="reps" min="1"></div>' +
            '</div>';
    }

    document.getElementById('sets-container').innerHTML = setsHtml;

    const btn = document.getElementById('save-btn');
    btn.innerText = 'Update Workout';
    btn.className = 'btn-save editing';

    document.getElementById('cancel-btn').style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEdit() {
    editingWorkoutId = null;

    const btn = document.getElementById('save-btn');
    btn.innerText = 'Save Workout';
    btn.className = 'btn-save';

    document.getElementById('form-header').innerText = 'Log Workout';
    document.getElementById('cancel-btn').style.display = 'none';
    document.getElementById('log-status').innerText = '';

    document.getElementById('equipment').value = 'Dumbbell';
    if (typeof togglePlateMath === 'function') {
        togglePlateMath();
    }

    document.getElementById('sets-container').innerHTML = '<div class="row-inputs set-row" style="margin-bottom: 10px; align-items: center;">' +
        '<div class="input-wrap" style="flex: 1;"><input type="number" class="set-weight" placeholder="kg" min="0"></div>' +
        '<span style="color: var(--muted); font-weight: bold; font-size: 1.2rem;">×</span>' +
        '<div class="input-wrap" style="flex: 1;"><input type="number" class="set-reps" placeholder="reps" min="1"></div>' +
        '</div>';

    const bwInput = document.getElementById('bodyWgt');
    if (bwInput) {
        bwInput.disabled = false;
        bwInput.style.opacity = '1';
        bwInput.style.cursor = 'text';
    }
}

async function executeDelete(id, row) {
    try {
        const res = await fetch('/workout/' + id, { method: 'DELETE' });
        const data = await res.json();
        row.remove();

        if (data.newLevel !== undefined) {
            const currentBase = (data.newLevel - 1) ** 2 * 100;
            const nextReq = data.newLevel ** 2 * 100;
            const safeCurrentXp = data.newXp || 0;

            localStorage.setItem('workout_user_level', data.newLevel);
            localStorage.setItem('workout_user_xp', safeCurrentXp);

            const fillPercent = Math.max(0, Math.min(100, ((safeCurrentXp - currentBase) / (nextReq - currentBase)) * 100));

            const barElement = document.getElementById('xp-progress-fill');
            if (barElement) barElement.style.width = fillPercent + '%';

            const totalTextElement = document.getElementById('xp-text-total');
            if (totalTextElement) totalTextElement.innerText = 'Total XP: ' + safeCurrentXp.toLocaleString();

            const remainingTextElement = document.getElementById('xp-text-remaining');
            if (remainingTextElement) remainingTextElement.innerText = Math.floor(safeCurrentXp - currentBase).toLocaleString() + ' / ' + (nextReq - currentBase).toLocaleString() + ' to Lv. ' + (data.newLevel + 1);

            document.getElementById('user-level-badge').innerText = 'Lv. ' + data.newLevel;

            updateProfileStats(localStorage.getItem('workout_user_id'), data.newLevel, safeCurrentXp);
        }
        loadHistory();
    } catch (err) {
        console.error("Delete failed");
    }
}

function deleteWorkout(id, btnElement) {
    const row = btnElement.closest('tr');

    if (pendingDelete) {
        clearTimeout(pendingDelete.timer);
        executeDelete(pendingDelete.id, pendingDelete.row);
    }

    row.style.opacity = '0.3';
    row.style.pointerEvents = 'none';
    const toast = document.getElementById('undo-toast');
    toast.style.display = 'flex';

    const timer = setTimeout(() => {
        executeDelete(id, row);
        if (pendingDelete && pendingDelete.id === id) {
            pendingDelete = null;
            toast.style.display = 'none';
        }
    }, 5000);

    pendingDelete = { id, row, timer };

    document.getElementById('undo-btn').onclick = function () {
        if (pendingDelete) {
            clearTimeout(pendingDelete.timer);
            pendingDelete.row.style.opacity = '';
            pendingDelete.row.style.pointerEvents = '';
            pendingDelete = null;
        }
        toast.style.display = 'none';
    };
}

async function loadHistory() {
    const userId = localStorage.getItem('workout_user_id');
    if (!userId) return;

    if (globalExercises.length === 0) {
        await fetchExerciseDictionary();
    }

    try {
        const res = await fetch('/history/' + userId);
        const history = await res.json();
        fullHistoryData = history;

        const filterSelect = document.getElementById('exercise-filter');
        const currentFilter = filterSelect ? filterSelect.value : 'ALL';

        const uniqueCategories = [...new Set(globalExercises.map(e => e.category))].filter(Boolean);

        let optionsHtml = '<option value="ALL">All Target Areas</option>';
        uniqueCategories.forEach(cat => {
            optionsHtml += '<option value="' + cat + '" ' + (currentFilter === cat ? 'selected' : '') + '>' + cat + '</option>';

            if (cat.toLowerCase() === 'arms') {
                optionsHtml += '<option value="Arms-Biceps" ' + (currentFilter === 'Arms-Biceps' ? 'selected' : '') + '>↳ Arms (Biceps)</option>';
                optionsHtml += '<option value="Arms-Triceps" ' + (currentFilter === 'Arms-Triceps' ? 'selected' : '') + '>↳ Arms (Triceps)</option>';
            }
        });
        if (filterSelect) filterSelect.innerHTML = optionsHtml;

        let filteredData = history;
        if (currentFilter !== "ALL") {
            if (currentFilter === 'Arms-Biceps') {
                filteredData = history.filter(w => w.subCategory === 'Biceps');
            } else if (currentFilter === 'Arms-Triceps') {
                filteredData = history.filter(w => w.subCategory === 'Triceps');
            } else {
                const validExercises = globalExercises.filter(e => e.category === currentFilter).map(e => e.name);
                filteredData = history.filter(w => validExercises.includes(w.exerciseName));
            }
        }

        updateChart(filteredData);
        updateBmiChart(history);

        const dashboardData = filteredData.slice(-5);
        renderHistoryTable(dashboardData, 'history-list');

    } catch (err) {
        document.getElementById('history-list').innerHTML = '<p style="color: var(--accent2); text-align: center; padding: 20px;">Error loading history.</p>';
    }
}

function renderHistoryTable(dataArray, elementId) {
    const container = document.getElementById(elementId);
    if (dataArray.length === 0) {
        container.innerHTML = '<div class="empty-state"><span class="empty-icon">🏋️</span>No workouts here.</div>';
        return;
    }

    let html = '<table><thead><tr><th>Date</th><th>Exercise</th><th>Volume</th><th></th></tr></thead><tbody>';
    for (let i = dataArray.length - 1; i >= 0; i--) {
        const w = dataArray[i];
        const safeName = w.exerciseName.replace(/"/g, '&quot;');
        const encodedSetData = w.setData ? encodeURIComponent(JSON.stringify(w.setData)) : 'null';

        if (w.exerciseName === 'Rest Day') {
            html += '<tr>' +
                '<td class="date-cell">' + w.date.substring(5) + '</td>' +
                '<td colspan="2">' +
                '<span class="ex-name" style="color: var(--accent3);">🧘 Rest Day</span>' +
                '<span class="ex-weight">Recovery & Repair</span>' +
                '</td>' +
                '<td class="actions-cell">' +
                '<button class="btn-action btn-delete" onclick="deleteWorkout(' + w.id + ', this)">Del</button>' +
                '</td>' +
                '</tr>';
            continue;
        }

        let displayWeight = '';
        if (w.equipment === 'Bodyweight') {
            displayWeight = w.weight > 0 ? 'BW + ' + w.weight + ' kg MAX' : 'Bodyweight';
        } else if (w.equipment && w.equipment.indexOf('Barbell') !== -1) {
            const match = w.equipment.match(/\((\d+)kg\)/);
            const actualBarWeight = match ? parseInt(match[1]) : 20;

            const isSingleSided = w.exerciseName.toLowerCase().indexOf('t-bar') !== -1 || w.exerciseName.toLowerCase().indexOf('landmine') !== -1;
            const plateWeight = w.weight - actualBarWeight;

            if (plateWeight > 0) {
                if (isSingleSided) {
                    displayWeight = w.weight + ' kg TOTAL (' + plateWeight + ' kg loaded)';
                } else {
                    displayWeight = w.weight + ' kg TOTAL (' + (plateWeight / 2) + ' kg/side)';
                }
            } else if (plateWeight === 0) {
                displayWeight = actualBarWeight + ' kg (Bar Only)';
            } else {
                displayWeight = w.weight + ' kg MAX';
            }
        } else {
            displayWeight = w.weight + ' kg MAX';
        }

        html += '<tr>' +
            '<td class="date-cell">' + w.date.substring(5) + '</td>' +
            '<td>' +
            '<span class="ex-name">' + w.exerciseName + ' <span style="color: var(--accent); font-size: 0.75rem;">[' + (w.equipment || 'Dumbbell') + ']</span></span>' +
            '<span class="ex-weight">' + displayWeight + (w.subCategory ? ' • ' + w.subCategory : '') + '</span>' +
            '</td>' +
            '<td class="reps-cell">' + w.reps + ' total reps</td>' +
            '<td class="actions-cell">' +
            '<button class="btn-action btn-edit" onclick="editWorkout(' + w.id + ', &quot;' + safeName + '&quot;, ' + w.weight + ', ' + w.reps + ', ' + w.sets + ', &quot;' + encodedSetData + '&quot;, &quot;' + (w.subCategory || '') + '&quot;, &quot;' + (w.equipment || '') + '&quot;, ' + (w.userBodyWeight || 0) + ', &quot;' + w.date + '&quot;); closeModal();">Edit</button>' +
            '<button class="btn-action btn-delete" onclick="deleteWorkout(' + w.id + ', this)">Del</button>' +
            '</td>' +
            '</tr>';
    }
    html += '</tbody></table>';
    container.innerHTML = html;
}

function updateChart(history) {
    const ctx = document.getElementById('progressChart');
    if (!ctx) return;

    const sorted = [...history].sort((a, b) => new Date(a.date) - new Date(b.date));
    const volumeByDate = {};
    const categoriesByDate = {};

    sorted.forEach(w => {
        if (w.exerciseName === 'Rest Day') return;

        let volume = 0;
        if (w.setData && w.setData.length > 0) {
            w.setData.forEach(s => {
                const effectiveWgt = w.equipment === 'Bodyweight' ? (w.userBodyWeight || 20) + s.w : s.w;
                volume += (effectiveWgt * s.r);
            });
        } else {
            const baseWgt = w.equipment === 'Bodyweight' ? (w.userBodyWeight || 20) + w.weight : w.weight;
            volume = baseWgt * w.reps * (w.sets || 1);
        }

        const shortDate = w.date.substring(5);
        volumeByDate[shortDate] = (volumeByDate[shortDate] || 0) + volume;

        if (!categoriesByDate[shortDate]) categoriesByDate[shortDate] = new Set();
        const exDef = globalExercises.find(e => e.name === w.exerciseName);
        if (exDef && exDef.category) {
            categoriesByDate[shortDate].add(exDef.category);
        }
    });

    if (workoutChart) workoutChart.destroy();

    const isLight = document.documentElement.classList.contains('light-mode');
    const gridColor = isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)';

    workoutChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: Object.keys(volumeByDate),
            datasets: [{
                label: 'Volume', data: Object.values(volumeByDate), borderColor: '#63d2ff',
                backgroundColor: 'rgba(99,210,255,0.08)', borderWidth: 2.5, tension: 0.4, fill: true,
                pointBackgroundColor: '#080b12', pointBorderColor: '#63d2ff', pointRadius: 4,
                pointHoverRadius: 6, pointHoverBackgroundColor: '#63d2ff',
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(14, 19, 32, 0.95)',
                    titleColor: '#63d2ff',
                    bodyColor: '#f0f4ff',
                    borderColor: 'rgba(99,210,255,0.3)',
                    borderWidth: 1,
                    padding: 12,
                    callbacks: {
                        title: function (context) {
                            const dateLabel = context[0].label;
                            const cats = categoriesByDate[dateLabel];
                            if (cats && cats.size > 0) {
                                return Array.from(cats).join(' & ');
                            }
                            return 'Workout';
                        },
                        afterTitle: function (context) {
                            return 'Date: ' + context[0].label;
                        }
                    }
                }
            },
            scales: {
                y: { grid: { color: gridColor }, ticks: { color: '#5a6a85', font: { family: 'DM Sans', size: 11 } }, border: { display: false } },
                x: { grid: { display: false }, ticks: { color: '#5a6a85', font: { family: 'DM Sans', size: 11 } }, border: { display: false } }
            }
        }
    });
}

function updateBmiChart(history) {
    const ctx = document.getElementById('bmiChart');
    if (!ctx) return;

    const userHeight = parseFloat(localStorage.getItem('workout_user_height'));
    if (!userHeight || userHeight <= 0) return;

    const sorted = [...history].sort((a, b) => new Date(a.date) - new Date(b.date));
    const weightByDate = {};

    sorted.forEach(w => {
        const shortDate = w.date.substring(5);

        // 🟢 FIX: Only register a point on the chart if a NEW weight was actually entered!
        // We completely removed the "lastKnownWgt" carry-forward logic here.
        if (w.userBodyWeight > 0) {
            weightByDate[shortDate] = w.userBodyWeight;
        }
    });

    const dates = Object.keys(weightByDate);
    const bmis = dates.map(date => {
        const weight = weightByDate[date];
        return parseFloat((weight / (userHeight * userHeight)).toFixed(2));
    });

    if (dates.length === 0) return;

    if (bmiChartInstance) bmiChartInstance.destroy();

    const isLight = document.documentElement.classList.contains('light-mode');
    const gridColor = isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)';

    bmiChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [{
                label: 'BMI', data: bmis, borderColor: '#ffd166', backgroundColor: 'rgba(255, 209, 102, 0.08)',
                borderWidth: 2.5, tension: 0.4, fill: true, pointBackgroundColor: '#080b12',
                pointBorderColor: '#ffd166', pointRadius: 4, pointHoverRadius: 6, pointHoverBackgroundColor: '#ffd166',
            }]
        },
        options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { grid: { color: gridColor }, ticks: { color: '#5a6a85', font: { family: 'DM Sans', size: 11 } }, border: { display: false } }, x: { grid: { display: false }, ticks: { color: '#5a6a85', font: { family: 'DM Sans', size: 11 } }, border: { display: false } } } }
    });
}

// --- SWIPE TO DISMISS LOGIC FOR SNACKBAR ---
const toastElement = document.getElementById('undo-toast');
let touchStartX = 0;

if (toastElement) {
    toastElement.addEventListener('touchstart', e => {
        touchStartX = e.touches[0].clientX;
        toastElement.style.transition = 'none';
    }, { passive: true });

    toastElement.addEventListener('touchmove', e => {
        if (!touchStartX) return;
        const diffX = e.touches[0].clientX - touchStartX;
        toastElement.style.transform = 'translateX(calc(-50% + ' + diffX + 'px))';
    }, { passive: true });

    toastElement.addEventListener('touchend', e => {
        if (!touchStartX) return;
        const diffX = e.changedTouches[0].clientX - touchStartX;
        toastElement.style.transition = 'transform 0.3s ease-out, opacity 0.3s ease-out';

        if (Math.abs(diffX) > 75) {
            const moveDistance = diffX > 0 ? 100 : -100;
            toastElement.style.transform = 'translateX(calc(-50% + ' + moveDistance + 'vw))';
            toastElement.style.opacity = '0';

            setTimeout(() => {
                toastElement.style.display = 'none';
                toastElement.style.transform = 'translateX(-50%)';
                toastElement.style.opacity = '1';

                if (pendingDelete) {
                    clearTimeout(pendingDelete.timer);
                    executeDelete(pendingDelete.id, pendingDelete.row);
                    pendingDelete = null;
                }
            }, 300);
        } else {
            toastElement.style.transform = 'translateX(-50%)';
        }
        touchStartX = 0;
    });
}

async function askAICoach() {
    const userId = localStorage.getItem('workout_user_id');
    if (!userId) return;

    if (!document.getElementById('ai-coach-modal')) {
        const modalHtml = `
            <div class="modal-overlay" id="ai-coach-modal" style="display: flex; z-index: 9999;">
                <div class="modal-content" style="text-align: left; max-width: 550px; padding: 40px 30px; max-height: 80vh; overflow-y: auto; background: var(--surface2, #1a1f2e); border: 1px solid var(--border, rgba(255,255,255,0.1));">
                    <button class="modal-close" onclick="document.getElementById('ai-coach-modal').style.display='none'">✖</button>
                    <div class="form-title" style="margin-bottom: 20px; color: var(--accent); font-size: 1.5rem; text-align: center;">🤖 Performance Analyst</div>
                    <div id="ai-coach-text" style="line-height: 1.7; font-size: 0.95rem; color: var(--text); text-align: left;">
                        <div style="text-align: center;">Crunching the numbers... please wait.</div>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
    } else {
        document.getElementById('ai-coach-modal').style.display = 'flex';
        document.getElementById('ai-coach-text').innerHTML = '<div style="text-align: center;">Crunching the numbers... please wait.</div>';
    }

    try {
        const res = await fetch('/api/coach/' + userId);
        const data = await res.json();

        const targetElement = document.getElementById('ai-coach-text');
        targetElement.innerHTML = '';

        if (res.ok) {
            localStorage.setItem('last_ai_report_' + userId, new Date().getTime().toString());

            let cleanMsg = data.message;
            cleanMsg = cleanMsg.replace(/\n/g, '<br>');
            cleanMsg = cleanMsg.replace(/(<br>\s*){3,}/gi, '<br><br>');
            cleanMsg = cleanMsg.replace(/<ul>\s*(<br>\s*)+/gi, '<ul>');
            cleanMsg = cleanMsg.replace(/(<br>\s*)+\s*<\/ul>/gi, '</ul>');
            cleanMsg = cleanMsg.replace(/<li>\s*(<br>\s*)+/gi, '<li>');
            cleanMsg = cleanMsg.replace(/(<br>\s*)+\s*<\/li>/gi, '</li>');
            cleanMsg = cleanMsg.replace(/<\/li>\s*(<br>\s*)+\s*<li>/gi, '</li><li>');
            cleanMsg = cleanMsg.replace(/<\/ul>(?!<br>)/gi, '</ul><br><br>');
            cleanMsg = cleanMsg.replace(/<\/ul><br>(?!<br>)/gi, '</ul><br><br>');

            const safeHtmlString = cleanMsg;

            let i = 0;
            let isTag = false;
            let textBuffer = '';

            function typeWriter() {
                if (i < safeHtmlString.length) {
                    textBuffer += safeHtmlString.charAt(i);
                    targetElement.innerHTML = textBuffer;

                    if (safeHtmlString.charAt(i) === '<') isTag = true;
                    if (safeHtmlString.charAt(i) === '>') isTag = false;

                    i++;

                    if (isTag) {
                        typeWriter();
                    } else {
                        setTimeout(typeWriter, 12);
                    }
                }
            }
            typeWriter();

        } else {
            targetElement.innerHTML = `<div style="color: var(--accent2); text-align: center;">${data.error}</div>`;
        }
    } catch (e) {
        document.getElementById('ai-coach-text').innerHTML = '<div style="text-align: center;">Connection lost. The AI is doing cardio.</div>';
    }
}

// --- SMART ROUTINE LOGIC ---
function toggleDay(btn) {
    btn.classList.toggle('active');
}

async function openRoutineModal() {
    const userId = localStorage.getItem('workout_user_id');
    if (!userId) return;

    document.getElementById('routine-modal').style.display = 'flex';

    try {
        const res = await fetch('/api/settings/' + userId);
        const data = await res.json();

        document.querySelectorAll('.day-btn').forEach(btn => {
            const dayNum = parseInt(btn.getAttribute('data-day'));
            if (data.workoutDays.includes(dayNum)) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        document.getElementById('auto-rest-toggle').checked = data.autoRestEnabled;
    } catch (e) {
        console.error("Failed to load routine");
    }
}

async function saveRoutine() {
    const userId = localStorage.getItem('workout_user_id');
    if (!userId) return;

    const btn = document.getElementById('save-routine-btn');
    btn.innerText = 'Saving...';

    const activeDays = [];
    document.querySelectorAll('.day-btn.active').forEach(b => {
        activeDays.push(parseInt(b.getAttribute('data-day')));
    });

    const autoRest = document.getElementById('auto-rest-toggle').checked;

    try {
        await fetch('/api/settings/' + userId, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ workoutDays: activeDays, autoRestEnabled: autoRest })
        });

        btn.innerText = 'Saved Successfully!';
        setTimeout(() => {
            btn.innerText = 'Save Routine';
            document.getElementById('routine-modal').style.display = 'none';
        }, 1500);
    } catch (e) {
        btn.innerText = 'Error saving';
    }
}

// --- AI NOTIFICATION LOGIC ---
function dismissAIToast() {
    const toast = document.getElementById('ai-toast');
    if (toast) {
        toast.style.opacity = '0';
        setTimeout(() => {
            toast.style.display = 'none';
            toast.style.opacity = '1';
            toast.style.transform = 'translateX(-50%)';
        }, 300);
    }
}

function openAIReportFromToast() {
    const toast = document.getElementById('ai-toast');
    if (toast) toast.style.display = 'none';
    askAICoach();
}

function setupAIToastSwipe() {
    const toast = document.getElementById('ai-toast');
    if (!toast) return;
    let startX = 0;

    toast.addEventListener('touchstart', e => {
        startX = e.touches[0].clientX;
        toast.style.transition = 'none';
    }, { passive: true });

    toast.addEventListener('touchmove', e => {
        if (!startX) return;
        const diffX = e.touches[0].clientX - startX;
        toast.style.transform = 'translateX(calc(-50% + ' + diffX + 'px))';
    }, { passive: true });

    toast.addEventListener('touchend', e => {
        if (!startX) return;
        const diffX = e.changedTouches[0].clientX - startX;
        toast.style.transition = 'transform 0.3s ease-out, opacity 0.3s ease-out';

        if (Math.abs(diffX) > 75) {
            const moveDistance = diffX > 0 ? 100 : -100;
            toast.style.transform = 'translateX(calc(-50% + ' + moveDistance + 'vw))';
            toast.style.opacity = '0';

            setTimeout(() => {
                dismissAIToast();
            }, 300);
        } else {
            toast.style.transform = 'translateX(-50%)';
        }
        startX = 0;
    });
}

// --- BOOTLOADER DETECTOR ---
// 🟢 FIX 2: Safely capture the raw HTML *before* the dashboard or picker erases it!
// --- BOOTLOADER DETECTOR (SYNC-FIRST) ---
window.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');

    // 🟢 IF A TOKEN EXISTS, OVERRIDE EVERYTHING ELSE
    if (token) {
        // 1. Hide the normal login/signup card
        document.getElementById('main-container').style.display = 'none';

        // 2. Hide the "Who is lifting today?" profile selector 
        // NOTE: If your profile card has a different ID in your HTML, change 'profile-container' to match it!
        const profileCard = document.getElementById('profile-container');
        if (profileCard) profileCard.style.display = 'none';

        // 3. Show the Reset Password card
        const resetCard = document.getElementById('resetPasswordContainer');
        resetCard.style.display = 'flex';
        resetCard.style.flexDirection = 'column';

        // 4. CRITICAL: Stop the rest of the page from trying to auto-login or load profiles!
        return;
    }

    const currentButtonText = document.getElementById('main-btn').innerText;
    if (currentButtonText === 'Log In') {
        const forgotLink = document.getElementById('forgot-pw-link');
        if (forgotLink) forgotLink.style.display = 'block';
    }

});

// --- MULTI-PROFILE COMPONENT ENGINE ---
function updateProfileStats(userId, level, xp) {
    let profiles = JSON.parse(localStorage.getItem('strongtrack_profiles') || '[]');
    const idx = profiles.findIndex(p => p.id == userId);
    if (idx !== -1) {
        profiles[idx].level = level;
        profiles[idx].xp = xp;
        localStorage.setItem('strongtrack_profiles', JSON.stringify(profiles));
    }
}

function selectProfile(userId) {
    const profiles = JSON.parse(localStorage.getItem('strongtrack_profiles') || '[]');
    const profile = profiles.find(p => p.id == userId);
    if (profile) {
        localStorage.setItem('strongtrack_current_user_id', profile.id);
        localStorage.setItem('workout_user_id', profile.id);
        localStorage.setItem('workout_user_height', profile.height);

        const themeToggle = document.getElementById('login-theme-toggle');
        if (themeToggle) themeToggle.style.display = 'none';

        renderDashboard(profile.name, profile.level, profile.xp);
    }
}

function switchProfile() {
    localStorage.removeItem('strongtrack_current_user_id');
    localStorage.removeItem('workout_user_id');
    localStorage.removeItem('workout_user_height');
    window.location.reload();
}

function removeAccount() {
    const currentUserId = localStorage.getItem('strongtrack_current_user_id');
    if (!currentUserId) return;

    if (confirm("Remove this account from this device's quick login list?\n\n(Your workout history is safe on the server!)")) {
        let profiles = JSON.parse(localStorage.getItem('strongtrack_profiles') || '[]');
        profiles = profiles.filter(p => p.id != currentUserId);
        localStorage.setItem('strongtrack_profiles', JSON.stringify(profiles));

        localStorage.removeItem('strongtrack_current_user_id');
        localStorage.removeItem('workout_user_id');
        localStorage.removeItem('workout_user_height');
        window.location.reload();
    }
}

function showLoginFromPicker() {
    const mainContainer = document.getElementById('main-container');
    if (mainContainer) {
        mainContainer.innerHTML = originalLoginHtml;
        isLogin = false;

        // This is what threw the innerText error when the HTML was empty! It is now permanently fixed.
        document.getElementById('signup-fields').style.display = 'block';
        document.getElementById('form-title').innerText = 'Create your account';
        document.getElementById('main-btn').innerText = 'Get Started';

        const themeToggle = document.getElementById('login-theme-toggle');
        if (themeToggle) themeToggle.style.display = 'block';
    }
}

function renderProfilePicker() {
    const mainContainer = document.getElementById('main-container');
    if (!mainContainer) return;

    const profiles = JSON.parse(localStorage.getItem('strongtrack_profiles') || '[]');
    let profilesHtml = '';

    profiles.forEach(p => {
        const firstLetter = p.name.trim().charAt(0).toUpperCase();
        profilesHtml +=
            '<div class="profile-avatar-card" onclick="selectProfile(\'' + p.id + '\')" onmouseenter="this.style.transform=\'scale(1.05)\'" onmouseleave="this.style.transform=\'scale(1)\'" style="display: flex; flex-direction: column; align-items: center; cursor: pointer; transition: transform 0.2s; padding: 15px; border-radius: var(--radius-sm); background: var(--surface2); border: 1px solid rgba(255,255,255,0.02); min-width: 110px;">' +
            '<div style="width: 60px; height: 60px; border-radius: 50%; background: linear-gradient(135deg, var(--accent), #a8edff); color: #080b12; display: flex; align-items: center; justify-content: center; font-family: \'Bebas Neue\', sans-serif; font-size: 1.8rem; font-weight: bold; margin-bottom: 10px; box-shadow: 0 4px 12px rgba(99,210,255,0.2); text-shadow: none;">' + firstLetter + '</div>' +
            '<div style="font-weight: 600; font-size: 0.9rem; color: var(--text); max-width: 100px; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">' + p.name.split(' ')[0] + '</div>' +
            '<div style="background: rgba(255,209,102,0.1); color: var(--accent3); font-size: 0.7rem; padding: 2px 6px; border-radius: 4px; margin-top: 5px; font-weight: bold;">Lv. ' + p.level + '</div>' +
            '</div>';
    });

    mainContainer.style.maxWidth = '460px';
    mainContainer.style.margin = '0 auto';
    mainContainer.innerHTML =
        '<div class="brand" style="margin-bottom: 24px;">' +
        '<span class="brand-logo">StrongTrack</span>' +
        '<span class="brand-tagline">Performance Logger</span>' +
        '</div>' +
        '<div class="form-title" style="font-size: 1.2rem; margin-bottom: 24px; color: var(--accent);">Who is lifting today?</div>' +
        '<div style="display: flex; gap: 15px; justify-content: center; flex-wrap: wrap; margin-bottom: 30px;">' + profilesHtml + '</div>' +
        '<button class="btn-cancel" onclick="showLoginFromPicker()" style="width: 100%; border-color: rgba(99,210,255,0.3); color: var(--accent); background: rgba(99,210,255,0.02);">+ Add New Account</button>';
}

// --- CINEMATIC DAILY WEIGHT OVERLAY ENGINE ---
function triggerDailyWeightCheck() {
    const userId = localStorage.getItem('workout_user_id');
    if (!userId) return;

    const today = new Date();
    const localDateStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    const dailyWeightKey = 'strongtrack_weight_' + userId + '_' + localDateStr;

    if (localStorage.getItem(dailyWeightKey)) return;

    const overlay = document.createElement('div');
    overlay.id = 'weight-modal-overlay';
    overlay.style.cssText = `
        position: fixed;
        top: 0; left: 0; width: 100vw; height: 100vh;
        background: rgba(4, 6, 10, 0);
        backdrop-filter: blur(0px);
        -webkit-backdrop-filter: blur(0px);
        z-index: 20000;
        display: flex; align-items: center; justify-content: center;
        opacity: 0; pointer-events: none;
        transition: backdrop-filter 0.5s ease, background-color 0.5s ease, opacity 0.5s ease;
    `;

    // 🟢 FIX 3: Replaced the risky slide-up animation with a bulletproof fade-and-scale effect
    overlay.innerHTML = `
        <div id="weight-modal-card" style="background: var(--surface2, #1a1f2e); border: 1px solid var(--border, rgba(255,255,255,0.1)); border-radius: var(--radius-sm, 12px); padding: 35px 30px; width: 90%; max-width: 380px; box-shadow: 0 24px 64px rgba(0,0,0,0.8); text-align: center; opacity: 0; transform: scale(0.9); transition: opacity 0.4s ease, transform 0.4s ease;">
            <div style="width: 50px; height: 50px; border-radius: 50%; background: rgba(99,210,255,0.1); color: var(--accent, #63d2ff); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; margin: 0 auto 16px;">⚖️</div>
            <div style="font-weight: 700; font-size: 1.3rem; color: var(--text, #fff); margin-bottom: 8px;">Daily Weight Check-in</div>
            <div style="font-size: 0.82rem; color: var(--muted, #aaa); line-height: 1.5; margin-bottom: 24px;">Track your scaling metric today to keep your analytics flawlessly calibrated.</div>
            
            <div class="field-group" style="margin-bottom: 20px;">
                <div class="input-wrap" style="max-width: 140px; margin: 0 auto; position: relative;">
                    <input type="number" id="today-weight-input" placeholder="0.0" step="0.1" min="1" style="width: 100%; padding: 12px; text-align: center; font-size: 1.2rem; font-weight: bold; color: var(--accent, #63d2ff); background: transparent; border: 1px solid var(--border, rgba(99,210,255,0.2)); border-radius: 8px; outline: none;">
                    <span style="position: absolute; right: 15px; top: 50%; transform: translateY(-50%); font-weight: bold; color: var(--muted, #aaa); font-size: 0.9rem;">kg</span>
                </div>
            </div>

            <div style="display: flex; gap: 12px; margin-top: 28px;">
                <button onclick="dismissWeightModal()" style="flex: 1; background: transparent; border: 1px solid var(--border, rgba(255,255,255,0.2)); color: var(--muted, #aaa); padding: 12px; border-radius: var(--radius-sm, 8px); cursor: pointer; font-weight: 600;">Skip</button>
                <button onclick="saveDailyWeight('${dailyWeightKey}')" style="flex: 2; background: var(--accent, #63d2ff); color: #080b12; border: none; padding: 12px; border-radius: var(--radius-sm, 8px); font-weight: 700; cursor: pointer; box-shadow: 0 4px 16px rgba(99,210,255,0.25);">Confirm</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    setTimeout(() => {
        overlay.style.opacity = '1';
        overlay.style.pointerEvents = 'auto';
        overlay.style.backgroundColor = 'rgba(4, 6, 10, 0.7)';
        overlay.style.backdropFilter = 'blur(10px)';
        overlay.style.webkitBackdropFilter = 'blur(10px)';

        const card = document.getElementById('weight-modal-card');
        if (card) {
            card.style.opacity = '1';
            card.style.transform = 'scale(1)';
        }
    }, 50);
}

function dismissWeightModal() {
    const overlay = document.getElementById('weight-modal-overlay');
    const card = document.getElementById('weight-modal-card');
    if (!overlay || !card) return;

    overlay.style.background = 'rgba(4, 6, 10, 0)';
    overlay.style.backdropFilter = 'blur(0px)';
    overlay.style.webkitBackdropFilter = 'blur(0px)';
    overlay.style.opacity = '0';
    overlay.style.pointerEvents = 'none';

    card.style.transform = 'scale(0.9)';
    card.style.opacity = '0';

    setTimeout(() => overlay.remove(), 600);
}

function saveDailyWeight(storageKey) {
    const input = document.getElementById('today-weight-input');
    if (!input || !input.value || parseFloat(input.value) <= 0) {
        alert("Please enter a valid scale weight!");
        return;
    }

    localStorage.setItem(storageKey, input.value);
    dismissWeightModal();

    setTimeout(() => {
        loadHistory();
    }, 400);
}