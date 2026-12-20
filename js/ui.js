/* =============================================================
   QuizMaster — js/ui.js
   Screen switching, toasts, theme + sound controls, navigation,
   scroll spy and the contact form.
   ============================================================= */

import { store, ACHIEVEMENTS, evaluateAchievements } from "./store.js";
import { playSound, isSoundEnabled, setSoundEnabled } from "./audio.js";

const byId = (id) => document.getElementById(id);

const SCREENS = [
  "home-screen",
  "setup-screen",
  "quiz-screen",
  "result-screen",
  "dashboard-screen",
];

const enterHooks = {};

/** Modules register the work that must happen when a screen appears. */
export function onScreenEnter(screenId, handler) {
  enterHooks[screenId] = handler;
}

export function showScreen(screenId) {
  SCREENS.forEach((id) => {
    const node = byId(id);
    if (node) node.hidden = id !== screenId;
  });
  window.scrollTo(0, 0);
  const hook = enterHooks[screenId];
  if (typeof hook === "function") hook();
}

export function isScreenVisible(screenId) {
  const node = byId(screenId);
  return Boolean(node) && !node.hidden;
}

/* ---------------------------------------------------------
   Toasts
--------------------------------------------------------- */
export function toast(title, message = "", icon = "sparkle", duration = 4200) {
  const stack = byId("toast-stack");
  if (!stack) return null;

  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `
    <span class="toast__icon"><svg class="icon" aria-hidden="true"><use href="#icon-${icon}"></use></svg></span>
    <span class="toast__text"><strong></strong><span></span></span>`;
  el.querySelector("strong").textContent = title;
  el.querySelector(".toast__text span").textContent = message;
  stack.appendChild(el);

  window.setTimeout(() => {
    el.classList.add("is-leaving");
    window.setTimeout(() => el.remove(), 400);
  }, duration);
  return el;
}

/* ---------------------------------------------------------
   Achievements
--------------------------------------------------------- */
export function syncAchievements(timeLeftRatio = 0) {
  const fresh = store.unlockAchievements(
    evaluateAchievements({
      history: store.history(),
      bookmarks: store.bookmarks(),
      daily: store.dailyLog(),
      timeLeftRatio,
    })
  );

  fresh.forEach((id) => {
    const achievement = ACHIEVEMENTS.find((a) => a.id === id);
    if (!achievement) return;
    toast("Achievement unlocked", `${achievement.title} — ${achievement.desc}`, "award", 5200);
    playSound("achievement");
  });
  return fresh;
}

/* ---------------------------------------------------------
   Theme & sound
--------------------------------------------------------- */
export function applyTheme(theme) {
  const value = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", value);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", value === "dark" ? "#161022" : "#FCF9FF");

  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    btn.setAttribute(
      "aria-label",
      value === "dark" ? "Switch to light theme" : "Switch to dark theme"
    );
    btn.setAttribute("aria-pressed", value === "dark" ? "true" : "false");
  });
}

export function applySound() {
  const on = isSoundEnabled();
  document.querySelectorAll("[data-sound-toggle]").forEach((btn) => {
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", on ? "Mute sound effects" : "Unmute sound effects");
  });
}

function toggleTheme() {
  const next =
    document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  store.setSetting("theme", next);
  applyTheme(next);
  playSound("click");
}

function handleSoundToggle() {
  const next = setSoundEnabled(!isSoundEnabled());
  applySound();
  if (next) playSound("click");
  toast(next ? "Sound on" : "Sound muted", next ? "Effects enabled." : "Effects disabled.", "volume");
}

/* ---------------------------------------------------------
   Chrome: navigation, contact form, global buttons
--------------------------------------------------------- */
function closeNavMenu() {
  const toggle = byId("nav-toggle");
  const menu = byId("nav-menu");
  if (toggle) toggle.setAttribute("aria-expanded", "false");
  if (menu) menu.classList.remove("is-open");
}

function toggleNavMenu() {
  const toggle = byId("nav-toggle");
  const menu = byId("nav-menu");
  if (!toggle || !menu) return;
  const open = toggle.getAttribute("aria-expanded") === "true";
  toggle.setAttribute("aria-expanded", open ? "false" : "true");
  menu.classList.toggle("is-open", !open);
}

function setupScrollSpy() {
  const header = byId("site-header");
  const links = Array.from(document.querySelectorAll(".nav-link[href^='#']"));
  const sections = links
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  const onScroll = () => {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 10);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  if ("IntersectionObserver" in window && sections.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          links.forEach((link) =>
            link.classList.toggle(
              "is-active",
              link.getAttribute("href") === `#${entry.target.id}`
            )
          );
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );
    sections.forEach((section) => observer.observe(section));
  }
}

function setupContactForm() {
  const form = byId("contact-form");
  const status = byId("form-status");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const message = String(data.get("message") || "").trim();

    if (!name || !email || !message) {
      if (status) {
        status.textContent = "Please fill in your name, email and message.";
        status.classList.add("is-error");
      }
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (status) {
        status.textContent = "That email address doesn't look right.";
        status.classList.add("is-error");
      }
      return;
    }

    if (status) {
      status.classList.remove("is-error");
      status.textContent = `Thanks ${name} — your message is on its way!`;
    }
    form.reset();
    playSound("correct");
  });
}

export function initChrome() {
  const year = byId("year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* theme + sound */
  const settings = store.settings();
  applyTheme(settings.theme);
  applySound();

  document.querySelectorAll("[data-theme-toggle]").forEach((btn) =>
    btn.addEventListener("click", toggleTheme)
  );
  document.querySelectorAll("[data-sound-toggle]").forEach((btn) =>
    btn.addEventListener("click", handleSoundToggle)
  );

  /* navigation */
  const navToggle = byId("nav-toggle");
  if (navToggle) navToggle.addEventListener("click", toggleNavMenu);

  document.querySelectorAll(".nav-link").forEach((link) =>
    link.addEventListener("click", () => closeNavMenu())
  );

  document.addEventListener("click", (event) => {
    const menu = byId("nav-menu");
    const toggle = byId("nav-toggle");
    if (!menu || !toggle || !menu.classList.contains("is-open")) return;
    if (menu.contains(event.target) || toggle.contains(event.target)) return;
    closeNavMenu();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeNavMenu();
  });

  /* screen shortcuts */
  document.querySelectorAll("[data-go-setup]").forEach((el) =>
    el.addEventListener("click", (event) => {
      event.preventDefault();
      closeNavMenu();
      showScreen("setup-screen");
      playSound("click");
    })
  );

  document.querySelectorAll("[data-go-dashboard]").forEach((el) =>
    el.addEventListener("click", (event) => {
      event.preventDefault();
      closeNavMenu();
      showScreen("dashboard-screen");
      playSound("click");
    })
  );

  setupScrollSpy();
  setupContactForm();
}

export { closeNavMenu };
