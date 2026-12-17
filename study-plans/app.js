// app.js - Study Notes Hub Application Logic
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Bucket Configuration
const BUCKET_NAME = 'user-files';
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB limit for shared study notes
const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'webm', 'ogg', 'mov', 'mp3', 'wav', 'pdf', 'docx'];

// Study Planner Configuration
const MAX_PLANNER_FILE_BYTES = 50 * 1024 * 1024; // 50MB per file
const MAX_PLANNER_FILES = 8;
const PLANNER_ALLOWED_EXTENSIONS = ['pdf', 'docx', 'txt', 'md', 'csv', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'mp3', 'wav', 'm4a', 'ogg', 'mp4', 'webm', 'mov'];
const PLANNER_PROGRESS_STORAGE_KEY = 'study-hub-plan-progress-v1';

// Application State Variables
let isSignUpMode = false;
let currentUser = null;
let currentRole = 'user';
let noteToDeleteId = null;
let noteToDeleteFilePath = null;
let reportTargetType = null;
let reportTargetId = null;
let signedOutNotice = null;
let isDeletingData = false;
let plannerSelectedFiles = [];
let currentGeneratedPlan = null;
let completedSessionIds = new Set();

// DOM Element References
const authScreen = document.getElementById("auth-screen");
const usernameScreen = document.getElementById("username-screen");
const dashboardScreen = document.getElementById("dashboard-screen");
const settingsScreen = document.getElementById("settings-screen");
const adminScreen = document.getElementById("admin-screen");
const privacyScreen = document.getElementById("privacy-screen");
const privacyLink = document.getElementById("privacy-link");
const privacyBackBtn = document.getElementById("privacy-back-btn");
let screenBeforePrivacy = null;

const navActions = document.getElementById("nav-actions");
const userDisplay = document.getElementById("user-display");
const roleBadge = document.getElementById("role-badge");
const navDashboardBtn = document.getElementById("nav-dashboard-btn");
const navSettingsBtn = document.getElementById("nav-settings-btn");
const navAdminBtn = document.getElementById("nav-admin-btn");
const signoutBtn = document.getElementById("signout-btn");

const authForm = document.getElementById("auth-form");
const authTitle = document.getElementById("auth-title");
const authEmail = document.getElementById("auth-email");
const authPassword = document.getElementById("auth-password");
const authSubmitBtn = document.getElementById("auth-submit-btn");
const authToggleText = document.getElementById("auth-toggle-text");
const authToggleLink = document.getElementById("auth-toggle-link");
const passwordHint = document.getElementById("password-hint");
const githubSigninBtn = document.getElementById("github-signin-btn");
const authMsg = document.getElementById("auth-msg");

const usernameForm = document.getElementById("username-form");
const usernameField = document.getElementById("username-input");

const uploadForm = document.getElementById("upload-form");
const uploadBtn = document.getElementById("upload-btn");
const progressContainer = document.getElementById("progress-container");
const uploadProgressBar = document.getElementById("upload-progress-bar");
const uploadProgressText = document.getElementById("upload-progress-text");

const studyPlannerForm = document.getElementById("study-planner-form");
const studyPlannerBtn = document.getElementById("study-planner-btn");
const studyPlannerStatus = document.getElementById("study-planner-status");
const studyPlannerResult = document.getElementById("study-planner-result");
const plannerExamDateInput = document.getElementById("planner-exam-date");
const plannerFilesInput = document.getElementById("planner-files");
const plannerFilesList = document.getElementById("planner-files-list");

const tabPublic = document.getElementById("tab-public");
const tabPrivate = document.getElementById("tab-private");
const publicNotesSection = document.getElementById("public-notes-section");
const privateNotesSection = document.getElementById("private-notes-section");
const publicNotesList = document.getElementById("public-notes-list");
const privateNotesList = document.getElementById("private-notes-list");

const changePasswordForm = document.getElementById("change-password-form");
const changePasswordBox = document.getElementById("change-password-box");

const addModeratorForm = document.getElementById("add-moderator-form");
const moderatorUsernameField = document.getElementById("moderator-username");
const usersTableBody = document.getElementById("users-table-body");
const moderatorTools = document.getElementById("moderator-tools");
const reportsList = document.getElementById("reports-list");

const reportModal = document.getElementById("report-modal");
const reportModalTitle = document.getElementById("report-modal-title");
const reportReasonField = document.getElementById("report-reason");
const reportCharCount = document.getElementById("report-char-count");
const reportModalMsg = document.getElementById("report-modal-msg");
const cancelReportBtn = document.getElementById("cancel-report-btn");
const submitReportBtn = document.getElementById("submit-report-btn");

const deleteDataBtn = document.getElementById("delete-data-btn");
const deleteDataModal = document.getElementById("delete-data-modal");
const deleteDataConfirmField = document.getElementById("delete-data-confirm");
const deleteDataMsg = document.getElementById("delete-data-msg");
const cancelDeleteDataBtn = document.getElementById("cancel-delete-data-btn");
const confirmDeleteDataBtn = document.getElementById("confirm-delete-data-btn");

const deleteModal = document.getElementById("delete-modal");
const cancelDeleteBtn = document.getElementById("cancel-delete-btn");
const confirmDeleteBtn = document.getElementById("confirm-delete-btn");
const deleteModalText = document.getElementById("delete-modal-text");

const removeModModal = document.getElementById("remove-mod-modal");
const removeModText = document.getElementById("remove-mod-text");
const cancelRemoveModBtn = document.getElementById("cancel-remove-mod-btn");
const confirmRemoveModBtn = document.getElementById("confirm-remove-mod-btn");
let moderatorToRemove = null;

function validatePassword(password) {
  return (
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password)
  );
}

function formatBytes(bytes, decimals = 2) {
  if (!bytes || bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

function showMsg(text, isError = true) {
  if (!authMsg) return;
  authMsg.innerText = text;
  authMsg.className = `message ${isError ? 'error' : 'success'}`;
}

function clearMsg() {
  if (!authMsg) return;
  authMsg.innerText = "";
  authMsg.className = "message";
}

function showScreen(screen) {
  if (!screen) return;
  [authScreen, usernameScreen, dashboardScreen, settingsScreen, adminScreen, privacyScreen].forEach((s) => {
    if (s) s.classList.remove("active");
  });
  screen.classList.add("active");
}

function isAdmin() {
  return currentRole === 'admin';
}

function isModeratorOrAdmin() {
  return currentRole === 'moderator' || currentRole === 'admin';
}

function formatUsernameWithBadge(username, role) {
  if (!username) return "";
  if (role === "admin") return `@${username} 🌺🌺`;
  if (role === "moderator") return `@${username} 🌺`;
  return `@${username}`;
}

function updateRoleUI() {
  if (roleBadge) {
    if (currentRole === 'admin' || currentRole === 'moderator') {
      roleBadge.innerText = currentRole;
      roleBadge.style.display = "inline-block";
    } else {
      roleBadge.innerText = "";
      roleBadge.style.display = "none";
    }
  }
  if (navAdminBtn) navAdminBtn.style.display = isModeratorOrAdmin() ? "inline-block" : "none";
  if (moderatorTools) moderatorTools.style.display = isAdmin() ? "block" : "none";
}

// ============================================================
// Light / dark mode
// ============================================================
const THEME_STORAGE_KEY = "study-notes-theme";
const themeToggleBtn = document.getElementById("theme-toggle-btn");

function getCurrentTheme() {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function renderThemeButton() {
  if (!themeToggleBtn) return;
  const isDark = getCurrentTheme() === "dark";
  themeToggleBtn.innerText = isDark ? "☀️ Light" : "🌙 Dark";
  themeToggleBtn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
}

function applyTheme(theme) {
  const chosen = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", chosen);
  try { localStorage.setItem(THEME_STORAGE_KEY, chosen); } catch (e) {}
  renderThemeButton();
}

async function loadSavedTheme() {
  if (!currentUser) return;
  try {
    const { data, error } = await supabaseClient
      .from("profiles")
      .select("theme")
      .eq("id", currentUser.id)
      .maybeSingle();
    if (error || !data) return;
    if (data.theme === "light" || data.theme === "dark") applyTheme(data.theme);
  } catch (err) {
    console.warn("Could not load saved theme:", err);
  }
}

async function saveThemeToProfile(theme) {
  if (!currentUser) return;
  try {
    const { error } = await supabaseClient
      .from("profiles")
      .update({ theme: theme })
      .eq("id", currentUser.id);
    if (error) console.warn("Could not save theme to your profile:", error.message);
  } catch (err) {
    console.warn("Could not save theme to your profile:", err);
  }
}

renderThemeButton();

if (themeToggleBtn) {
  themeToggleBtn.addEventListener("click", () => {
    const next = getCurrentTheme() === "dark" ? "light" : "dark";
    applyTheme(next);
    saveThemeToProfile(next);
  });
}

// ============================================================
// Auth & Navigation
// ============================================================
function initApp() {
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    setTimeout(() => {
      handleAuthState(session).catch((err) => {
        showMsg(err.message || "Failed to initialize authentication.");
      });
    }, 0);
  });
}

async function handleAuthState(session) {
  clearMsg();

  if (!session) {
    currentUser = null;
    currentRole = 'user';
    updateRoleUI();
    if (navActions) navActions.style.display = "none";
    showScreen(authScreen);
    if (signedOutNotice) {
      showMsg(signedOutNotice, false);
      signedOutNotice = null;
    }
    return;
  }

  currentUser = session.user;
  if (navActions) navActions.style.display = "flex";

  const { data: profile, error } = await supabaseClient
    .from('profiles')
    .select('username, role')
    .eq('id', currentUser.id)
    .maybeSingle();

  if (error) {
    showMsg(`Error loading profile: ${error.message}`);
    showScreen(usernameScreen);
    return;
  }

  await loadSavedTheme();

  if (!profile || !profile.username) {
    currentRole = (profile && profile.role) || 'user';
    updateRoleUI();
    showScreen(usernameScreen);
    return;
  }

  currentRole = profile.role || 'user';
  updateRoleUI();
  if (userDisplay) userDisplay.innerText = formatUsernameWithBadge(profile.username, currentRole);

  if (currentUser.app_metadata && currentUser.app_metadata.provider === "github") {
    if (changePasswordBox) changePasswordBox.style.display = "none";
  } else {
    if (changePasswordBox) changePasswordBox.style.display = "block";
  }

  const onSettings = settingsScreen && settingsScreen.classList.contains("active");
  const onAdmin = adminScreen && adminScreen.classList.contains("active");
  const onPrivacy = privacyScreen && privacyScreen.classList.contains("active");
  if (!onSettings && !onPrivacy && !(onAdmin && isModeratorOrAdmin())) {
    showScreen(dashboardScreen);
    loadDashboardNotes();
  }
}

if (authToggleLink) {
  authToggleLink.addEventListener("click", (e) => {
    e.preventDefault();
    isSignUpMode = !isSignUpMode;
    clearMsg();
    if (isSignUpMode) {
      if (authTitle) authTitle.innerText = "Sign Up";
      if (authSubmitBtn) authSubmitBtn.innerText = "Create Account";
      if (authToggleText) authToggleText.innerText = "Already have an account?";
      authToggleLink.innerText = "Sign In";
      if (passwordHint) passwordHint.style.display = "block";
    } else {
      if (authTitle) authTitle.innerText = "Sign In";
      if (authSubmitBtn) authSubmitBtn.innerText = "Sign In";
      if (authToggleText) authToggleText.innerText = "Don't have an account?";
      authToggleLink.innerText = "Sign Up";
      if (passwordHint) passwordHint.style.display = "none";
    }
  });
}

if (authForm) {
  authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMsg();
    const email = authEmail.value.trim();
    const password = authPassword.value;

    if (isSignUpMode) {
      if (!validatePassword(password)) {
        showMsg("Password must be at least 8 characters long and contain at least 1 uppercase letter, 1 lowercase letter, and 1 number.");
        return;
      }
      const { error } = await supabaseClient.auth.signUp({ email, password });
      if (error) {
        showMsg(error.message);
      } else {
        authToggleLink.click();
        showMsg("Account created successfully! You can now sign in.", false);
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) showMsg(error.message);
    }
  });
}

if (githubSigninBtn) {
  githubSigninBtn.addEventListener("click", async () => {
    clearMsg();
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: window.location.origin + window.location.pathname }
    });
    if (error) showMsg(error.message);
  });
}

if (usernameForm) {
  usernameForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMsg();
    const username = usernameField.value.trim();
    if (!username) return;

    const { data: existingUser, error: checkError } = await supabaseClient
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    if (checkError) {
      showMsg(`Error checking username: ${checkError.message}`);
      return;
    }

    if (existingUser && existingUser.id !== currentUser.id) {
      showMsg("This username is already taken. Please choose another one.");
      return;
    }

    const { data: savedRows, error } = await supabaseClient
      .from("profiles")
      .upsert({ id: currentUser.id, username: username })
      .select("username, role");

    if (error) {
      showMsg(error.message.includes("unique") ? "Username is already taken. Please try another." : error.message);
      return;
    }

    if (!savedRows || savedRows.length === 0) {
      showMsg("The username was sent, but the profiles table did not return it. Run the Supabase setup script again.");
      return;
    }

    currentRole = savedRows[0].role || 'user';
    updateRoleUI();
    if (userDisplay) userDisplay.innerText = formatUsernameWithBadge(username, currentRole);
    showMsg("Username saved successfully!", false);
    showScreen(dashboardScreen);
    loadDashboardNotes();
  });
}

if (navDashboardBtn) {
  navDashboardBtn.addEventListener("click", () => {
    clearMsg();
    showScreen(dashboardScreen);
    loadDashboardNotes();
  });
}

if (navSettingsBtn) {
  navSettingsBtn.addEventListener("click", () => {
    clearMsg();
    showScreen(settingsScreen);
  });
}

if (navAdminBtn) {
  navAdminBtn.addEventListener("click", () => {
    if (!isModeratorOrAdmin()) return;
    clearMsg();
    showScreen(adminScreen);
    if (isAdmin()) loadAdminUsers();
    loadReports();
  });
}

if (privacyLink) {
  privacyLink.addEventListener("click", (e) => {
    e.preventDefault();
    if (!privacyScreen || privacyScreen.classList.contains("active")) return;
    const screens = [authScreen, usernameScreen, dashboardScreen, settingsScreen, adminScreen];
    screenBeforePrivacy = screens.find((s) => s && s.classList.contains("active")) || authScreen;
    clearMsg();
    showScreen(privacyScreen);
    window.scrollTo(0, 0);
  });
}

if (privacyBackBtn) {
  privacyBackBtn.addEventListener("click", () => {
    showScreen(screenBeforePrivacy || authScreen);
    window.scrollTo(0, 0);
  });
}

if (signoutBtn) {
  signoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
  });
}

if (changePasswordForm) {
  changePasswordForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMsg();
    const newPasswordField = document.getElementById("new-password");
    const newPassword = newPasswordField.value;
    if (!validatePassword(newPassword)) {
      showMsg("Password must be at least 8 characters long and contain at least 1 uppercase letter, 1 lowercase letter, and 1 number.");
      return;
    }
    const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
    if (error) showMsg(error.message);
    else {
      showMsg("Password updated successfully!", false);
      newPasswordField.value = "";
    }
  });
}

// ============================================================
// Delete my data
// ============================================================
function showDeleteDataMsg(text) {
  if (!deleteDataMsg) return;
  deleteDataMsg.innerText = text;
  deleteDataMsg.classList.toggle("active", !!text);
}

function openDeleteDataModal() {
  if (!currentUser) return;
  if (deleteDataConfirmField) deleteDataConfirmField.value = "";
  if (confirmDeleteDataBtn) {
    confirmDeleteDataBtn.disabled = true;
    confirmDeleteDataBtn.innerText = "Delete everything";
  }
  if (cancelDeleteDataBtn) cancelDeleteDataBtn.disabled = false;
  showDeleteDataMsg("");
  if (deleteDataModal) deleteDataModal.classList.add("active");
  if (deleteDataConfirmField) deleteDataConfirmField.focus();
}

function closeDeleteDataModal() {
  if (isDeletingData) return;
  if (deleteDataModal) deleteDataModal.classList.remove("active");
}

async function collectUserFilePaths(userId) {
  const paths = new Set();
  const { data: notes, error: notesError } = await supabaseClient
    .from("study_notes")
    .select("file_url")
    .eq("user_id", userId);
  if (notesError) throw new Error(`Could not read your notes: ${notesError.message}`);
  (notes || []).forEach((n) => { if (n.file_url) paths.add(n.file_url); });

  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data: files, error: listError } = await supabaseClient.storage
      .from(BUCKET_NAME)
      .list(userId, { limit: pageSize, offset: offset });
    if (listError) throw new Error(`Could not list your files: ${listError.message}`);
    if (!files || files.length === 0) break;
    files.forEach((f) => { if (f.id) paths.add(`${userId}/${f.name}`); });
    if (files.length < pageSize) break;
  }
  return Array.from(paths);
}

async function deleteAllMyData() {
  const userId = currentUser.id;
  const paths = await collectUserFilePaths(userId);
  const chunkSize = 100;
  for (let i = 0; i < paths.length; i += chunkSize) {
    const chunk = paths.slice(i, i + chunkSize);
    const { error: removeError } = await supabaseClient.storage.from(BUCKET_NAME).remove(chunk);
    if (removeError) throw new Error(`Could not delete your files: ${removeError.message}`);
  }
  const { error: rpcError } = await supabaseClient.rpc("delete_my_data");
  if (rpcError) throw new Error(`Could not delete your data: ${rpcError.message}`);
}

if (deleteDataBtn) deleteDataBtn.addEventListener("click", openDeleteDataModal);
if (cancelDeleteDataBtn) cancelDeleteDataBtn.addEventListener("click", closeDeleteDataModal);

if (deleteDataConfirmField) {
  deleteDataConfirmField.addEventListener("input", () => {
    if (confirmDeleteDataBtn) {
      confirmDeleteDataBtn.disabled = deleteDataConfirmField.value.trim() !== "DELETE";
    }
  });
}

if (confirmDeleteDataBtn) {
  confirmDeleteDataBtn.addEventListener("click", async () => {
    if (!currentUser || isDeletingData) return;
    if (deleteDataConfirmField.value.trim() !== "DELETE") return;

    isDeletingData = true;
    confirmDeleteDataBtn.disabled = true;
    confirmDeleteDataBtn.innerText = "Deleting...";
    if (cancelDeleteDataBtn) cancelDeleteDataBtn.disabled = true;
    showDeleteDataMsg("");

    try {
      await deleteAllMyData();
    } catch (err) {
      isDeletingData = false;
      confirmDeleteDataBtn.innerText = "Delete everything";
      confirmDeleteDataBtn.disabled = false;
      if (cancelDeleteDataBtn) cancelDeleteDataBtn.disabled = false;
      showDeleteDataMsg(`${err.message || err} You can try again.`);
      return;
    }

    isDeletingData = false;
    if (deleteDataModal) deleteDataModal.classList.remove("active");
    signedOutNotice = "Your data has been deleted.";
    await supabaseClient.auth.signOut({ scope: "local" });
  });
}

// ============================================================
// Admin Screen
// ============================================================
async function loadAdminUsers() {
  if (!usersTableBody) return;
  const { data: users, error } = await supabaseClient
    .from("profiles")
    .select("id, username, role")
    .order("username", { ascending: true });

  if (error) {
    showMsg(`Error loading users: ${error.message}`);
    return;
  }
  if (!users || users.length === 0) {
    usersTableBody.innerHTML = `<tr><td colspan="3">No users yet.</td></tr>`;
    return;
  }

  usersTableBody.innerHTML = users.map((u) => {
    let actionHtml = "";
    if (u.role === "moderator") {
      actionHtml = `<button type="button" class="secondary small-btn" data-action="remove-moderator" data-username="${escapeHtml(u.username)}">Remove moderator</button>`;
    } else if (u.role === "user" && u.username) {
      actionHtml = `<button type="button" class="small-btn" data-action="make-moderator" data-username="${escapeHtml(u.username)}">Make moderator</button>`;
    }
    return `
      <tr>
        <td>${u.username ? escapeHtml(formatUsernameWithBadge(u.username, u.role)) : '<em>no username yet</em>'}</td>
        <td><span class="role-pill role-${escapeHtml(u.role)}">${escapeHtml(u.role)}</span></td>
        <td>${actionHtml}</td>
      </tr>`;
  }).join("");
}

async function setUserRole(username, newRole) {
  clearMsg();
  const { error } = await supabaseClient.rpc("set_user_role", {
    target_username: username,
    new_role: newRole
  });
  if (error) {
    showMsg(`Could not change role: ${error.message}`);
    return;
  }
  showMsg(newRole === "moderator" ? `@${username} is now a moderator.` : `@${username} is no longer a moderator.`, false);
  loadAdminUsers();
}

if (addModeratorForm) {
  addModeratorForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = moderatorUsernameField.value.trim().replace(/^@/, "");
    if (!username) return;
    await setUserRole(username, "moderator");
    moderatorUsernameField.value = "";
  });
}

if (usersTableBody) {
  usersTableBody.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const username = btn.dataset.username;
    if (btn.dataset.action === "make-moderator") setUserRole(username, "moderator");
    if (btn.dataset.action === "remove-moderator") openRemoveModModal(username);
  });
}

function openRemoveModModal(username) {
  moderatorToRemove = username;
  if (removeModText) {
    removeModText.innerText = `@${username} will no longer be able to remove other students' public notes or files. You can make them a moderator again at any time.`;
  }
  if (confirmRemoveModBtn) {
    confirmRemoveModBtn.disabled = false;
    confirmRemoveModBtn.innerText = "Remove moderator";
  }
  if (removeModModal) removeModModal.classList.add("active");
  if (cancelRemoveModBtn) cancelRemoveModBtn.focus();
}

function closeRemoveModModal() {
  moderatorToRemove = null;
  if (removeModModal) removeModModal.classList.remove("active");
}

if (cancelRemoveModBtn) cancelRemoveModBtn.addEventListener("click", closeRemoveModModal);

if (confirmRemoveModBtn) {
  confirmRemoveModBtn.addEventListener("click", async () => {
    if (!moderatorToRemove) return;
    const username = moderatorToRemove;
    confirmRemoveModBtn.disabled = true;
    confirmRemoveModBtn.innerText = "Removing...";
    await setUserRole(username, "user");
    closeRemoveModModal();
  });
}

// ============================================================
// Dashboard Tabs
// ============================================================
if (tabPublic && tabPrivate) {
  tabPublic.addEventListener("click", () => {
    tabPublic.classList.add("active");
    tabPrivate.classList.remove("active");
    publicNotesSection.style.display = "block";
    privateNotesSection.style.display = "none";
  });

  tabPrivate.addEventListener("click", () => {
    tabPrivate.classList.add("active");
    tabPublic.classList.remove("active");
    privateNotesSection.style.display = "block";
    publicNotesSection.style.display = "none";
  });
}

// ============================================================
// Personalized AI Study Plan Builder (calls Supabase Edge Function)
// ============================================================
function setPlannerStatus(type, text) {
  if (!studyPlannerStatus) return;
  studyPlannerStatus.className = type ? `message ${type}` : "message";
  studyPlannerStatus.textContent = text || "";
}

function isAllowedPlannerFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();
  if (PLANNER_ALLOWED_EXTENSIONS.includes(ext)) return true;
  return (
    mime.startsWith("image/") ||
    mime.startsWith("audio/") ||
    mime.startsWith("video/") ||
    mime === "application/pdf" ||
    mime === "text/plain" ||
    mime === "text/markdown" ||
    mime === "text/csv" ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  );
}

function renderPlannerFiles() {
  if (!plannerFilesList) return;
  if (plannerSelectedFiles.length === 0) {
    plannerFilesList.innerHTML = "";
    return;
  }

  plannerFilesList.innerHTML = plannerSelectedFiles
    .map((item, idx) => `
      <div class="planner-file-item">
        <div class="planner-file-head">
          <div>
            <span class="planner-file-name">${escapeHtml(item.file.name)}</span>
            <span class="planner-file-meta">(${escapeHtml(formatBytes(item.file.size))})</span>
          </div>
          <button type="button" class="secondary small-btn" data-remove-planner-file="${idx}">Remove</button>
        </div>
        <input
          type="text"
          maxlength="300"
          data-planner-file-note="${idx}"
          value="${escapeHtml(item.note || '')}"
          placeholder="Optional note for this file (e.g. Focus on chapters 3–5)"
        >
      </div>
    `)
    .join("");
}

function getPlanProgressKey(plan) {
  if (!plan) return "";
  return `${(plan.subject || "").toLowerCase()}::${plan.examDate || ""}`;
}

function loadCompletedSessions(plan) {
  try {
    const raw = localStorage.getItem(PLANNER_PROGRESS_STORAGE_KEY);
    if (!raw) return new Set();
    const map = JSON.parse(raw);
    const list = map[getPlanProgressKey(plan)];
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();
  }
}

function saveCompletedSessions(plan) {
  try {
    const raw = localStorage.getItem(PLANNER_PROGRESS_STORAGE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[getPlanProgressKey(plan)] = Array.from(completedSessionIds);
    localStorage.setItem(PLANNER_PROGRESS_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

function formatPlanForClipboard(plan) {
  const lines = [
    `STUDY PLAN: ${plan.subject}`,
    `Exam Date: ${plan.examDate} (${plan.daysUntilExam} days left)`,
    "",
    `Pacing: ${plan.pacingSummary}`,
    `Strategy: ${plan.strategyOverview}`,
    ""
  ];
  if (Array.isArray(plan.sessions) && plan.sessions.length > 0) {
    lines.push("SCHEDULE:");
    plan.sessions.forEach((s, idx) => {
      const done = completedSessionIds.has(s.id) ? "[x]" : "[ ]";
      lines.push(`${done} ${idx + 1}. ${s.date} — ${s.topic} (${s.phase}, ${s.durationMinutes} min)`);
      if (Array.isArray(s.assignedSources) && s.assignedSources.length > 0) {
        lines.push(`    Sources: ${s.assignedSources.join(", ")}`);
      }
      if (Array.isArray(s.activities) && s.activities.length > 0) {
        lines.push(`    Activities: ${s.activities.join("; ")}`);
      }
    });
  }
  return lines.join("\n");
}

function renderGeneratedPlan(plan) {
  if (!studyPlannerResult) return;

  const sessions = Array.isArray(plan.sessions) ? plan.sessions : [];
  const totalCount = sessions.length;
  const doneCount = sessions.filter((s) => completedSessionIds.has(s.id)).length;

  const priorityHtml = Array.isArray(plan.priorityTopics) && plan.priorityTopics.length > 0
    ? `
      <div style="margin-bottom: 1rem;">
        <strong>Priority Topics:</strong>
        <div class="plan-tags">
          ${plan.priorityTopics.map((topic) => `<span class="plan-tag">${escapeHtml(topic)}</span>`).join("")}
        </div>
      </div>`
    : "";

  const sourceMapHtml = Array.isArray(plan.sourceMapping) && plan.sourceMapping.length > 0
    ? `
      <div class="plan-summary-box">
        <strong>How to Use Your Uploaded Sources:</strong>
        <ul style="margin-left: 1.2rem; margin-top: 0.4rem;">
          ${plan.sourceMapping.map((m) => `<li><strong>${escapeHtml(m.sourceLabel)}:</strong> ${escapeHtml(m.howToUse)}</li>`).join("")}
        </ul>
      </div>`
    : "";

  const sessionsHtml = sessions.length > 0
    ? sessions.map((s) => {
        const isDone = completedSessionIds.has(s.id);
        const objectives = Array.isArray(s.objectives) ? s.objectives : [];
        const activities = Array.isArray(s.activities) ? s.activities : [];
        const assignedSources = Array.isArray(s.assignedSources) ? s.assignedSources : [];

        return `
          <div class="plan-session-card ${isDone ? "completed" : ""}">
            <div class="plan-session-top">
              <label class="plan-session-check">
                <input type="checkbox" data-session-toggle="${escapeHtml(s.id)}" ${isDone ? "checked" : ""}>
                <div>
                  <div style="font-weight: 700; font-size: 0.98rem;">${escapeHtml(s.topic)}</div>
                  <div class="plan-session-meta">${escapeHtml(s.date)} &middot; ${escapeHtml(s.phase)} &middot; ${escapeHtml(String(s.durationMinutes))} min</div>
                </div>
              </label>
            </div>
            ${assignedSources.length > 0 ? `<div style="font-size: 0.84rem; margin-bottom: 0.4rem;"><strong>Sources:</strong> ${assignedSources.map((src) => escapeHtml(src)).join(", ")}</div>` : ""}
            <div class="plan-session-lists">
              <div>
                <strong>Objectives</strong>
                <ul>${objectives.map((o) => `<li>${escapeHtml(o)}</li>`).join("")}</ul>
              </div>
              <div>
                <strong>Activities</strong>
                <ul>${activities.map((a) => `<li>${escapeHtml(a)}</li>`).join("")}</ul>
              </div>
            </div>
          </div>`;
      }).join("")
    : `<p style="color: var(--text-muted); font-size: 0.9rem;">No dated sessions returned.</p>`;

  const checklistHtml = Array.isArray(plan.examReadinessChecklist) && plan.examReadinessChecklist.length > 0
    ? `
      <div class="plan-summary-box" style="margin-top: 1rem; margin-bottom: 0;">
        <strong>Pre-Exam Readiness Checklist:</strong>
        <ul style="margin-left: 1.2rem; margin-top: 0.4rem;">
          ${plan.examReadinessChecklist.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
        </ul>
      </div>`
    : "";

  studyPlannerResult.innerHTML = `
    <div class="plan-header">
      <div>
        <h4 style="font-size: 1.15rem; margin-bottom: 0.2rem;">${escapeHtml(plan.subject)}</h4>
        <div class="plan-session-meta">
          Exam Date: ${escapeHtml(plan.examDate)} (${escapeHtml(String(plan.daysUntilExam))} day${plan.daysUntilExam === 1 ? "" : "s"} left) &middot; ${doneCount}/${totalCount} sessions completed
        </div>
      </div>
      <button type="button" class="secondary small-btn" id="copy-study-plan-btn">Copy Plan</button>
    </div>

    <div class="plan-summary-box">
      <p><strong>Pacing:</strong> ${escapeHtml(plan.pacingSummary)}</p>
      <p><strong>Strategy:</strong> ${escapeHtml(plan.strategyOverview)}</p>
    </div>

    ${priorityHtml}
    ${sourceMapHtml}

    <h4 style="margin: 1rem 0 0.5rem;">Dated Study Schedule</h4>
    <div class="plan-sessions-list">${sessionsHtml}</div>

    ${checklistHtml}
  `;

  studyPlannerResult.hidden = false;
}

if (plannerExamDateInput) {
  const today = new Date();
  plannerExamDateInput.min = today.toISOString().slice(0, 10);
  if (!plannerExamDateInput.value) {
    const defaultExam = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
    plannerExamDateInput.value = defaultExam.toISOString().slice(0, 10);
  }
}

if (plannerFilesInput) {
  plannerFilesInput.addEventListener("change", () => {
    setPlannerStatus("", "");
    const files = Array.from(plannerFilesInput.files || []);
    for (const file of files) {
      if (plannerSelectedFiles.length >= MAX_PLANNER_FILES) {
        setPlannerStatus("error", `You can attach up to ${MAX_PLANNER_FILES} source files at once.`);
        break;
      }
      if (!isAllowedPlannerFile(file)) {
        setPlannerStatus("error", `Unsupported file type: "${file.name}". Allowed: PDF, DOCX, TXT, MD, CSV, images, audio, and video.`);
        continue;
      }
      if (file.size > MAX_PLANNER_FILE_BYTES) {
        setPlannerStatus("error", `"${file.name}" (${formatBytes(file.size)}) exceeds the 50 MB limit.`);
        continue;
      }
      plannerSelectedFiles.push({ file, note: "" });
    }
    plannerFilesInput.value = "";
    renderPlannerFiles();
  });
}

if (plannerFilesList) {
  plannerFilesList.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-remove-planner-file]");
    if (!btn) return;
    const idx = Number(btn.dataset.removePlannerFile);
    if (!Number.isNaN(idx)) {
      plannerSelectedFiles.splice(idx, 1);
      renderPlannerFiles();
    }
  });

  plannerFilesList.addEventListener("input", (e) => {
    const input = e.target.closest("input[data-planner-file-note]");
    if (!input) return;
    const idx = Number(input.dataset.plannerFileNote);
    if (!Number.isNaN(idx) && plannerSelectedFiles[idx]) {
      plannerSelectedFiles[idx].note = input.value;
    }
  });
}

if (studyPlannerResult) {
  studyPlannerResult.addEventListener("change", (e) => {
    const cb = e.target.closest("input[data-session-toggle]");
    if (!cb || !currentGeneratedPlan) return;
    const id = cb.dataset.sessionToggle;
    if (cb.checked) completedSessionIds.add(id);
    else completedSessionIds.delete(id);
    saveCompletedSessions(currentGeneratedPlan);
    renderGeneratedPlan(currentGeneratedPlan);
  });

  studyPlannerResult.addEventListener("click", async (e) => {
    const copyBtn = e.target.closest("#copy-study-plan-btn");
    if (!copyBtn || !currentGeneratedPlan) return;
    try {
      await navigator.clipboard.writeText(formatPlanForClipboard(currentGeneratedPlan));
      copyBtn.textContent = "Copied!";
      setTimeout(() => {
        if (document.body.contains(copyBtn)) copyBtn.textContent = "Copy Plan";
      }, 2000);
    } catch {
      setPlannerStatus("error", "Could not copy to clipboard.");
    }
  });
}

if (studyPlannerForm) {
  studyPlannerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (studyPlannerResult) studyPlannerResult.hidden = true;
    setPlannerStatus("", "");

    if (!currentUser) {
      setPlannerStatus("error", "Please sign in before generating a study plan.");
      return;
    }

    const subject = document.getElementById("planner-subject").value.trim();
    const examDate = document.getElementById("planner-exam-date").value;
    const hoursPerDay = document.getElementById("planner-hours-per-day").value;
    const studyDaysPerWeek = document.getElementById("planner-days-per-week").value;
    const studyStyle = document.getElementById("planner-style").value;
    const contentNotes = document.getElementById("planner-content-notes").value.trim();
    const weakAreas = document.getElementById("planner-weak-areas").value.trim();

    if (!subject || !examDate) {
      setPlannerStatus("error", "Please enter your subject and exam date.");
      return;
    }

    if (!contentNotes && plannerSelectedFiles.length === 0) {
      setPlannerStatus("error", "Please upload at least one source file (up to 50 MB) or paste your study content.");
      return;
    }

    const { data: sessionData, error: sessionErr } = await supabaseClient.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    if (sessionErr || !accessToken) {
      setPlannerStatus("error", "Please sign in again before generating a study plan.");
      return;
    }

    if (studyPlannerBtn) studyPlannerBtn.disabled = true;
    setPlannerStatus("info", "Reading your files and building a dated study plan with AI...");

    try {
      const formData = new FormData();
      formData.append("subject", subject);
      formData.append("examDate", examDate);
      formData.append("hoursPerDay", String(hoursPerDay || "2"));
      formData.append("studyDaysPerWeek", String(studyDaysPerWeek || "5"));
      formData.append("studyStyle", studyStyle || "Balanced Review");
      formData.append("contentNotes", contentNotes);
      formData.append("weakAreas", weakAreas);
      formData.append(
        "fileNotesJson",
        JSON.stringify(plannerSelectedFiles.map((item) => item.note || ""))
      );
      for (const item of plannerSelectedFiles) {
        formData.append("sourceFiles", item.file);
      }

      const response = await fetch(`${SUPABASE_URL}/functions/v1/generate-study-plan`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${accessToken}`
        },
        body: formData
      });

      const rawText = await response.text();
      let data = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "The AI service took too long or returned an error. Please try again."
        );
      }

      if (!data || !Array.isArray(data.sessions)) {
        throw new Error("The AI returned an incomplete study plan. Please try again.");
      }

      currentGeneratedPlan = data;
      completedSessionIds = loadCompletedSessions(data);
      renderGeneratedPlan(data);
      setPlannerStatus("", "");
    } catch (err) {
      setPlannerStatus(
        "error",
        `Study plan generation failed: ${err.message || "Please try again."}`
      );
    } finally {
      if (studyPlannerBtn) studyPlannerBtn.disabled = false;
    }
  });
}

// ============================================================
// Study Notes Upload & Listing
// ============================================================
if (uploadForm) {
  uploadForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMsg();

    const classTitle = document.getElementById("class-title").value.trim();
    const topicUnit = document.getElementById("topic-unit").value.trim();
    const description = document.getElementById("note-description").value.trim();
    const fileInput = document.getElementById("note-file");
    const isPublic = document.getElementById("is-public").checked;

    const file = fileInput.files[0];
    if (!file) {
      showMsg("Please select a file to upload.");
      return;
    }

    const fileExt = file.name.split('.').pop().toLowerCase();
    const isMimeVideo = file.type.startsWith('video/');
    const isMimeAudio = file.type.startsWith('audio/');

    if (!ALLOWED_EXTENSIONS.includes(fileExt) && !isMimeVideo && !isMimeAudio) {
      showMsg("Invalid file type. Allowed formats: JPG, PNG, WEBP, GIF, video, audio, PDF, and Word (.docx).");
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      showMsg(`File size exceeds 10 MB limit. Your file is ${formatBytes(file.size)}.`);
      return;
    }

    const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const filePath = `${currentUser.id}/${Date.now()}-${cleanFileName}`;

    if (uploadBtn) uploadBtn.disabled = true;
    if (progressContainer) progressContainer.style.display = "block";
    if (uploadProgressBar) uploadProgressBar.removeAttribute("value");
    if (uploadProgressText) uploadProgressText.innerText = "Uploading...";

    try {
      const { error: uploadError } = await supabaseClient.storage
        .from(BUCKET_NAME)
        .upload(filePath, file, { cacheControl: '3600', upsert: false });

      if (uploadError) {
        showMsg(`Upload failed: ${uploadError.message}`);
        return;
      }

      const { error: dbError } = await supabaseClient
        .from("study_notes")
        .insert({
          user_id: currentUser.id,
          class_title: classTitle,
          topic_unit: topicUnit,
          description: description,
          file_url: filePath,
          file_name: file.name,
          file_size: file.size,
          is_public: isPublic
        });

      if (dbError) {
        showMsg(`Failed to save record: ${dbError.message}`);
        await supabaseClient.storage.from(BUCKET_NAME).remove([filePath]);
      } else {
        showMsg("File uploaded successfully!", false);
        uploadForm.reset();
        loadDashboardNotes();
      }
    } catch (err) {
      showMsg(`Upload failed: ${err.message || err}`);
    } finally {
      if (uploadBtn) uploadBtn.disabled = false;
      if (progressContainer) progressContainer.style.display = "none";
      if (uploadProgressBar) uploadProgressBar.value = 0;
    }
  });
}

async function getFileAccessUrl(filePath) {
  if (!filePath) return "";
  const { data, error } = await supabaseClient.storage
    .from(BUCKET_NAME)
    .createSignedUrl(filePath, 3600);
  if (error || !data?.signedUrl) return "";
  return data.signedUrl;
}

async function loadDashboardNotes() {
  if (!currentUser) return;

  const { data: profiles, error: profilesError } = await supabaseClient
    .from("profiles")
    .select("id, username, role");
  if (profilesError) showMsg(`Error loading profiles: ${profilesError.message}`);

  const profileMap = {};
  if (profiles) {
    profiles.forEach((p) => {
      profileMap[p.id] = { username: p.username, role: p.role };
    });
  }

  const { data: publicNotes, error: publicError } = await supabaseClient
    .from("study_notes")
    .select("*")
    .eq("is_public", true)
    .order("created_at", { ascending: false });
  if (publicError) showMsg(`Error loading public materials: ${publicError.message}`);

  const { data: privateNotes, error: privateError } = await supabaseClient
    .from("study_notes")
    .select("*")
    .eq("user_id", currentUser.id)
    .eq("is_public", false)
    .order("created_at", { ascending: false });
  if (privateError) showMsg(`Error loading private materials: ${privateError.message}`);

  if (publicNotesList) await renderNotes(publicNotes || [], publicNotesList, profileMap);
  if (privateNotesList) await renderNotes(privateNotes || [], privateNotesList, profileMap);
}

function buildMediaMarkup(fileUrl, fileName) {
  if (!fileUrl) return `<p class="file-size">File preview unavailable.</p>`;
  const ext = (fileName || '').split('.').pop().toLowerCase();

  if (['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)) {
    return `
      <div class="media-preview">
        <img src="${escapeHtml(fileUrl)}" alt="${escapeHtml(fileName)}" loading="lazy">
      </div>`;
  }
  if (['mp4', 'webm', 'ogg', 'mov'].includes(ext)) {
    return `
      <div class="media-preview">
        <video controls preload="metadata">
          <source src="${escapeHtml(fileUrl)}">
          Your browser does not support video playback.
        </video>
      </div>`;
  }
  if (['mp3', 'wav'].includes(ext)) {
    return `
      <div class="media-preview">
        <audio controls preload="metadata">
          <source src="${escapeHtml(fileUrl)}">
          Your browser does not support audio playback.
        </audio>
      </div>`;
  }

  return `
    <div style="margin-bottom: 0.75rem;">
      <a href="${escapeHtml(fileUrl)}" target="_blank" rel="noopener noreferrer" class="file-link">
        📄 View / Download ${escapeHtml(fileName || 'Document')}
      </a>
    </div>`;
}

async function renderNotes(notes, container, profileMap) {
  if (notes.length === 0) {
    container.innerHTML = `<p style="color: var(--text-muted); font-size: 0.9rem; grid-column: 1 / -1;">No materials found.</p>`;
    return;
  }

  const cardsHtml = await Promise.all(notes.map(async (note) => {
    const isOwner = note.user_id === currentUser.id;
    const canDelete = isOwner || (note.is_public && isModeratorOrAdmin());
    const deleteLabel = isOwner ? "Delete" : "Remove (moderator)";
    const authorProfile = profileMap[note.user_id];
    const author = authorProfile && authorProfile.username
      ? formatUsernameWithBadge(authorProfile.username, authorProfile.role)
      : "Unknown";
    const fileUrl = await getFileAccessUrl(note.file_url);
    const fileName = note.file_name || note.file_url.split('/').pop();
    const mediaMarkup = buildMediaMarkup(fileUrl, fileName);
    const formattedSize = note.file_size ? formatBytes(note.file_size) : '';
    const isLongTitle = (note.topic_unit || '').length > 120;
    const isLongDesc = (note.description || '').length > 180;

    return `
      <div class="note-card">
        <div>
          <span class="badge">${escapeHtml(note.class_title)}</span>
          <h3 class="${isLongTitle ? 'note-text-clamped' : ''}">${escapeHtml(note.topic_unit)}</h3>
          <p class="${isLongDesc ? 'note-text-clamped' : ''}">${escapeHtml(note.description || 'No description provided.')}</p>
          ${(isLongTitle || isLongDesc) ? `
            <button type="button" class="note-toggle-btn" data-action="toggle-text">Show more</button>
          ` : ''}
          ${mediaMarkup}
          <div style="margin-bottom: 0.75rem;">
            <div style="font-weight: 600; font-size: 0.85rem;">${escapeHtml(fileName)}</div>
            ${formattedSize ? `<div class="file-size">Size: ${formattedSize}</div>` : ''}
          </div>
        </div>
        <div>
          <div class="meta">Uploaded by <strong>${escapeHtml(author)}</strong></div>
          <div class="actions">
            ${fileUrl ? `
              <a href="${escapeHtml(fileUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
                <button type="button" class="secondary small-btn">Open File</button>
              </a>` : ''}
            ${!isOwner ? `
              <button type="button" class="secondary small-btn" data-action="report-post" data-target-id="${escapeHtml(note.id)}" data-target-label="${escapeHtml(note.topic_unit)}">Report Post</button>
              <button type="button" class="secondary small-btn" data-action="report-user" data-target-id="${escapeHtml(note.user_id)}" data-target-label="${escapeHtml(author)}">Report User</button>
            ` : ''}
            ${canDelete ? `
              <button type="button" class="danger small-btn" data-action="delete-note" data-note-id="${escapeHtml(note.id)}" data-file-path="${escapeHtml(note.file_url)}" data-note-title="${escapeHtml(note.topic_unit)}">${deleteLabel}</button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }));

  container.innerHTML = cardsHtml.join('');
}

[publicNotesList, privateNotesList].forEach((list) => {
  if (!list) return;
  list.addEventListener("click", (e) => {
    const toggleBtn = e.target.closest("button[data-action='toggle-text']");
    if (toggleBtn) {
      const card = toggleBtn.closest(".note-card");
      const titleEl = card.querySelector("h3");
      const descEl = card.querySelector("p");
      const isExpanded = toggleBtn.innerText === "Show less";

      if (isExpanded) {
        if (titleEl && titleEl.innerText.length > 120) titleEl.classList.add("note-text-clamped");
        if (descEl && descEl.innerText.length > 180) descEl.classList.add("note-text-clamped");
        toggleBtn.innerText = "Show more";
      } else {
        if (titleEl) titleEl.classList.remove("note-text-clamped");
        if (descEl) descEl.classList.remove("note-text-clamped");
        toggleBtn.innerText = "Show less";
      }
      return;
    }

    const reportBtn = e.target.closest("button[data-action='report-post'], button[data-action='report-user']");
    if (reportBtn) {
      const type = reportBtn.dataset.action === "report-post" ? "post" : "user";
      openReportModal(type, reportBtn.dataset.targetId, reportBtn.dataset.targetLabel);
      return;
    }
    const btn = e.target.closest("button[data-action='delete-note']");
    if (!btn) return;
    openDeleteModal(btn.dataset.noteId, btn.dataset.filePath, btn.dataset.noteTitle);
  });
});

function openDeleteModal(noteId, filePath, noteTitle) {
  noteToDeleteId = noteId;
  noteToDeleteFilePath = filePath;
  if (deleteModalText) {
    deleteModalText.innerText = noteTitle
      ? `You are about to permanently delete "${noteTitle}" and its file. This cannot be undone.`
      : "You are about to permanently delete this note and its file. This cannot be undone.";
  }
  if (deleteModal) deleteModal.classList.add("active");
  if (cancelDeleteBtn) cancelDeleteBtn.focus();
}

function closeDeleteModal() {
  noteToDeleteId = null;
  noteToDeleteFilePath = null;
  if (deleteModal) deleteModal.classList.remove("active");
}

if (cancelDeleteBtn) cancelDeleteBtn.addEventListener("click", closeDeleteModal);

if (confirmDeleteBtn) {
  confirmDeleteBtn.addEventListener("click", async () => {
    if (!noteToDeleteId) return;
    clearMsg();

    if (noteToDeleteFilePath) {
      const { error: storageError } = await supabaseClient.storage
        .from(BUCKET_NAME)
        .remove([noteToDeleteFilePath]);
      if (storageError) console.warn("File removal problem:", storageError.message);
    }

    const { data: deletedRows, error: dbError } = await supabaseClient
      .from("study_notes")
      .delete()
      .eq("id", noteToDeleteId)
      .select("id");

    if (dbError) {
      showMsg(`Failed to delete record: ${dbError.message}`);
    } else if (!deletedRows || deletedRows.length === 0) {
      showMsg("You do not have permission to delete this material.");
    } else {
      showMsg("Material deleted successfully.", false);
      loadDashboardNotes();
    }

    closeDeleteModal();
  });
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (m) => {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m];
  });
}

// ============================================================
// Reports
// ============================================================
function showReportModalMsg(text) {
  if (!reportModalMsg) return;
  reportModalMsg.innerText = text;
  reportModalMsg.classList.toggle("active", !!text);
}

function openReportModal(targetType, targetId, targetLabel) {
  if (!currentUser) return;
  reportTargetType = targetType;
  reportTargetId = targetId;
  if (reportModalTitle) {
    reportModalTitle.innerText = targetType === "post"
      ? `Report post: ${targetLabel || ""}`
      : `Report user: ${targetLabel || ""}`;
  }
  if (reportReasonField) reportReasonField.value = "";
  if (reportCharCount) reportCharCount.innerText = "0";
  showReportModalMsg("");
  if (submitReportBtn) submitReportBtn.disabled = false;
  if (reportModal) reportModal.classList.add("active");
  if (reportReasonField) reportReasonField.focus();
}

function closeReportModal() {
  reportTargetType = null;
  reportTargetId = null;
  if (reportModal) reportModal.classList.remove("active");
}

if (reportReasonField) {
  reportReasonField.addEventListener("input", () => {
    if (reportCharCount) reportCharCount.innerText = String(reportReasonField.value.length);
  });
}
if (cancelReportBtn) cancelReportBtn.addEventListener("click", closeReportModal);

if (submitReportBtn) {
  submitReportBtn.addEventListener("click", async () => {
    if (!currentUser || !reportTargetType || !reportTargetId) return;
    const reason = reportReasonField.value.trim();
    if (!reason) {
      showReportModalMsg("Please tell us why you are reporting this.");
      return;
    }

    submitReportBtn.disabled = true;
    showReportModalMsg("");

    const { error } = await supabaseClient
      .from("reports")
      .insert({
        reporter_id: currentUser.id,
        target_type: reportTargetType,
        target_id: reportTargetId,
        reason: reason
      });

    if (error) {
      submitReportBtn.disabled = false;
      if (error.code === "23505") showReportModalMsg("You have already reported this.");
      else showReportModalMsg(`Could not submit your report: ${error.message}`);
      return;
    }

    closeReportModal();
    showMsg("Report submitted. A moderator will review it.", false);
  });
}

async function loadReports() {
  if (!reportsList || !isModeratorOrAdmin()) return;
  reportsList.innerHTML = `<p style="color: var(--text-muted); font-size: 0.9rem; margin-top: 0.75rem;">Loading reports...</p>`;

  const { data: reports, error } = await supabaseClient
    .from("reports")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    reportsList.innerHTML = "";
    showMsg(`Error loading reports: ${error.message}`);
    return;
  }
  if (!reports || reports.length === 0) {
    reportsList.innerHTML = `<p style="color: var(--text-muted); font-size: 0.9rem; margin-top: 0.75rem;">No reports yet.</p>`;
    return;
  }

  const { data: profiles } = await supabaseClient.from("profiles").select("id, username, role");
  const nameMap = {};
  if (profiles) {
    profiles.forEach((p) => {
      nameMap[p.id] = { username: p.username, role: p.role };
    });
  }
  const nameOf = (id) => (nameMap[id] && nameMap[id].username ? formatUsernameWithBadge(nameMap[id].username, nameMap[id].role) : "Unknown user");

  const postIds = reports.filter((r) => r.target_type === "post").map((r) => r.target_id);
  const noteMap = {};
  if (postIds.length > 0) {
    const { data: notes } = await supabaseClient
      .from("study_notes")
      .select("id, user_id, class_title, topic_unit, file_url, file_name")
      .in("id", postIds);
    if (notes) notes.forEach((n) => { noteMap[n.id] = n; });
  }

  const itemsHtml = await Promise.all(reports.map(async (r) => {
    const when = new Date(r.created_at).toLocaleString();
    let targetHtml = "";
    if (r.target_type === "user") {
      targetHtml = `<div class="report-line">Reported user: <strong>${escapeHtml(nameOf(r.target_id))}</strong></div>`;
    } else {
      const note = noteMap[r.target_id];
      if (!note) {
        targetHtml = `<div class="report-line">Reported post: <em>no longer available (it may have been deleted)</em></div>`;
      } else {
        const fileUrl = await getFileAccessUrl(note.file_url);
        const fileName = note.file_name || note.file_url.split("/").pop();
        targetHtml = `
          <div class="report-line">Reported post: <strong>${escapeHtml(note.topic_unit)}</strong> (${escapeHtml(note.class_title)})</div>
          <div class="report-line">Uploaded by ${escapeHtml(nameOf(note.user_id))}</div>
          ${fileUrl ? `<div class="report-line"><a href="${escapeHtml(fileUrl)}" target="_blank" rel="noopener noreferrer" class="file-link">📄 Open ${escapeHtml(fileName)}</a></div>` : ""}`;
      }
    }

    return `
      <div class="report-item">
        <div class="report-head">
          <span class="report-type">${escapeHtml(r.target_type)} report</span>
          <span class="report-date">${escapeHtml(when)}</span>
        </div>
        <div class="report-line">Reported by <strong>${escapeHtml(nameOf(r.reporter_id))}</strong></div>
        <div class="report-reason">${escapeHtml(r.reason)}</div>
        ${targetHtml}
      </div>`;
  }));

  reportsList.innerHTML = itemsHtml.join("");
}

// ============================================================
// Offline Internet Connection Banner
// ============================================================
const offlineBanner = document.getElementById("offline-banner");

function updateOnlineStatus() {
  if (!offlineBanner) return;
  if (navigator.onLine) {
    offlineBanner.classList.remove("active");
  } else {
    offlineBanner.classList.add("active");
  }
}

window.addEventListener("online", updateOnlineStatus);
window.addEventListener("offline", updateOnlineStatus);
updateOnlineStatus();

initApp();