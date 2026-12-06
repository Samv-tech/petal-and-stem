const AUTH_API_URL = window.APP_CONFIG?.ADMIN_API_URL ?? "https://petal-admin-api.example.com";
const loginScreen = document.getElementById("adminLogin");
const loginForm = document.getElementById("adminLoginForm");
const loginStatus = document.getElementById("adminLoginStatus");
const adminApp = document.getElementById("adminApp");
let adminScriptLoaded = false;

window.addEventListener("admin:unauthorized", () => {
  showLogin("Your admin session has expired. Sign in again.");
});

function showLogin(message = "") {
  adminApp.hidden = true;
  loginScreen.hidden = false;
  loginStatus.textContent = message;
}

function showAdmin() {
  loginScreen.hidden = true;
  adminApp.hidden = false;
  if (adminScriptLoaded) return;
  adminScriptLoaded = true;
  const script = document.createElement("script");
  script.src = "app.js";
  script.onerror = () => {
    adminScriptLoaded = false;
    showLogin("The admin dashboard could not be loaded. Please reload and try again.");
  };
  document.body.appendChild(script);
}

async function checkSession() {
  showLogin();
  try {
    const response = await fetch(`${AUTH_API_URL}/api/auth/session`, {
      credentials: "include",
      cache: "no-store"
    });
    if (response.status === 401) return;
    if (!response.ok) throw new Error("Could not verify your admin session.");
    const session = await response.json();
    if (session.authenticated) showAdmin();
  } catch (error) {
    showLogin(`${error.message} Check the connection and try again.`);
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = loginForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = "Signing in...";
  loginStatus.textContent = "";

  try {
    const response = await fetch(`${AUTH_API_URL}/api/auth/login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: loginForm.elements.username.value,
        password: loginForm.elements.password.value
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not sign in.");
    loginForm.reset();
    if (adminScriptLoaded) {
      window.location.reload();
      return;
    }
    showAdmin();
  } catch (error) {
    loginForm.elements.password.value = "";
    loginStatus.textContent = error.message || "Could not sign in. Please try again.";
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Sign in";
  }
});

document.getElementById("adminLogout").addEventListener("click", async () => {
  const button = document.getElementById("adminLogout");
  button.disabled = true;
  try {
    const response = await fetch(`${AUTH_API_URL}/api/auth/logout`, {
      method: "POST",
      credentials: "include"
    });
    if (!response.ok) {
      const result = await response.json();
      throw new Error(result.error || "Could not sign out.");
    }
    showLogin("You have signed out.");
  } catch (error) {
    window.alert(error.message || "Could not sign out.");
  } finally {
    button.disabled = false;
  }
});

checkSession();
