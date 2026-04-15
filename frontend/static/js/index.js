// Landing page logic

document.addEventListener("DOMContentLoaded", function () {
  // If already logged in, change navbar buttons (optional nicety)
  const isLoggedIn = UserSession.isLoggedIn?.() && UserSession.getToken?.();
  if (isLoggedIn) {
    const navAuth = document.querySelector(".nav-auth");
    if (navAuth) {
      navAuth.innerHTML = `
        <a href="dashboard.html" class="btn btn-primary">Dashboard</a>
        <button class="btn btn-outline" id="logoutBtn">Log Out</button>
      `;
      const btn = document.getElementById("logoutBtn");
      if (btn) btn.addEventListener("click", logout);
    }
  }
});

