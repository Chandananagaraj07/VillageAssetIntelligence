
import {
    loginUser,
    logoutUser,
    getUserSession,
    getAccessToken,
    listenToAuthChanges
} from "./auth.js";

const loginScreen = document.getElementById("loginScreen");
const dashboard = document.querySelector(".app-container");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const loginButton = document.getElementById("loginButton");
const logoutButton = document.getElementById("logoutButton");

function showLogin(message = "") {
    loginScreen.style.display = "flex";
    dashboard.style.display = "none";
    loginMessage.textContent = message;
}

function showDashboard() {
    loginScreen.style.display = "none";
    dashboard.style.display = "flex";
}

function notifyAuthenticated() {
    window.dispatchEvent(new Event("vais:authenticated"));
}

// Make the token helper available to script.js.
window.VAISAuth = {
    getAccessToken
};

// Login form
loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    loginButton.disabled = true;
    loginButton.textContent = "Signing in...";
    loginMessage.textContent = "";

    try {
        await loginUser(email, password);

        showDashboard();
        notifyAuthenticated();

        loginForm.reset();
    } catch (error) {
        showLogin(error.message || "Login failed. Check your credentials.");
    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "Login";
    }
});

// Logout button
logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;

    try {
        await logoutUser();
        loginForm.reset();
        showLogin("You have logged out successfully.");
    } catch (error) {
        alert(error.message || "Unable to log out.");
    } finally {
        logoutButton.disabled = false;
    }
});

// If the backend rejects the access token, return to login.
window.addEventListener("vais:session-expired", async () => {
    try {
        await logoutUser();
    } catch (error) {
        console.error("Session cleanup failed:", error);
    }

    showLogin("Your session has expired. Please log in again.");
});

// Listen for Supabase sign-out from another tab or session.
listenToAuthChanges((event) => {
    if (event === "SIGNED_OUT") {
        showLogin("Please log in to continue.");
    }
});

// Restore existing session when the page is refreshed.
async function initializeLogin() {
    try {
        const session = await getUserSession();

        if (session) {
            showDashboard();
            notifyAuthenticated();
        } else {
            showLogin();
        }
    } catch (error) {
        console.error("Session check failed:", error);
        showLogin("Please log in to continue.");
    }
}

initializeLogin();
