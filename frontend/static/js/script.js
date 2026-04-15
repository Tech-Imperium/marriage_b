// Shared UI helpers for pages.
// (This file existed in HTML includes but was missing in repo.)

document.addEventListener("DOMContentLoaded", function () {
  // Basic mobile menu handler for landing page if present.
  const btn = document.getElementById("mobileMenuBtn");
  const menu = document.getElementById("mobileMenu");
  if (btn && menu) {
    btn.addEventListener("click", function () {
      menu.classList.toggle("open");
    });
  }
});

