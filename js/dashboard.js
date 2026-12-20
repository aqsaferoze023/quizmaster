/* =============================================================
   QuizMaster — js/dashboard.js
   Personal performance dashboard: statistics, score chart,
   achievements, quiz history, leaderboard and bookmarks.
   ============================================================= */

import { questions, categoryMeta, difficultyLabel } from "./questions.js";
import { store, computeStats, leaderboard, ACHIEVEMENTS } from "./store.js";
import { onScreenEnter, toast, syncAchievements } from "./ui.js";
import { playSound } from "./audio.js";
import { startQuiz } from "./quiz.js";
import { formatTime } from "./result.js";

const byId = (id) => document.getElementById(id);

const ui = { query: "", clearArmed: false, clearTimer: null };

/* ---------- overview stats ---------- */
function renderStats() {
  const history = store.history();
  const stats = computeStats(history);

  const set = (id, value) => {
    const node = byId(id);
    if (node) node.textContent = String(value);
  };

  set("dash-total", stats.totalQuizzes);
  set("dash-average", stats.averageScore);
  set("dash-best", stats.bestScore);
  set("dash-accuracy", stats.accuracy);
  set("dash-streak", stats.streak);
}

/* ---------- score chart ---------- */
function renderChart() {
  const chart = byId("dash-chart");
  const empty = byId("chart-empty");
  const note = byId("chart-note");
  if (!chart) return;

  const recent = store.history().slice(0, 8).reverse();

  if (recent.length === 0) {
    chart.innerHTML = "";
    if (empty) empty.hidden = false;
    if (note) note.textContent = "No quizzes yet";
    return;
  }

  if (empty) empty.hidden = true;
  if (note) note.textContent = `${recent.length} round${recent.length === 1 ? "" : "s"}`;

  const best = Math.max(...recent.map((r) => r.percentage));

  chart.innerHTML = recent
    .map((entry) => {
      const label = new Date(entry.date).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      });
      return `
        <div class="chart-bar${entry.percentage === best ? " is-best" : ""}">
          <span class="chart-bar__value">${entry.percentage}%</span>
          <span class="chart-bar__track">
            <span class="chart-bar__fill" style="height:${Math.max(4, entry.percentage)}%"></span>
          </span>
          <span class="chart-bar__label">${label}</span>
        </div>`;
    })
    .join("");
}

/* ---------- achievements ---------- */
function renderAchievements() {
  const grid = byId("achievement-grid");
  const count = byId("achievement-count");
  if (!grid) return;

  const unlocked = store.achievements();

  grid.innerHTML = ACHIEVEMENTS.map((a) => {
    const isUnlocked = unlocked.includes(a.id);
    return `
      <li class="achievement ${isUnlocked ? "is-unlocked" : "is-locked"}">
        <span class="achievement__icon">
          <svg class="icon" aria-hidden="true"><use href="#icon-${a.icon}"></use></svg>
        </span>
        <span class="achievement__text">
          <strong>${a.title}</strong>
          <span>${a.desc}</span>
          <span class="achievement__state">${isUnlocked ? "Unlocked" : "Locked"}</span>
        </span>
      </li>`;
  }).join("");

  if (count) count.textContent = `${unlocked.length} / ${ACHIEVEMENTS.length} unlocked`;
}

/* ---------- history ---------- */
function renderHistory() {
  const list = byId("history-list");
  const empty = byId("history-empty");
  if (!list) return;

  const history = store.history();

  if (history.length === 0) {
    list.innerHTML = "";
    if (empty) empty.hidden = false;
    return;
  }
  if (empty) empty.hidden = true;

  list.innerHTML = history
    .map((entry) => {
      const date = new Date(entry.date);
      const when = `${date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })} · ${date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
      const pass = entry.percentage >= 60;
      const tag = entry.percentage === 100 ? "is-pass" : pass ? "is-pass" : "is-fail";
      const mode = entry.mode === "daily" ? " · Daily challenge" : "";
      const player = entry.player ? ` · ${entry.player}` : "";

      return `
        <li class="history-item">
          <div>
            <div class="history-item__top">
              <span class="history-item__title">${entry.category} · ${difficultyLabel(entry.difficulty)}</span>
              <span class="history-item__meta">${when}${mode}${player}</span>
            </div>
            <div class="history-item__meta">${entry.correct}/${entry.total} correct · ${formatTime(entry.timeUsed)} used</div>
          </div>
          <div class="history-item__score">
            <span class="score-tag ${tag}">${entry.percentage}%</span>
          </div>
          <div class="history-item__bar"><span style="width:${entry.percentage}%"></span></div>
        </li>`;
    })
    .join("");
}

/* ---------- leaderboard ---------- */
function renderLeaderboard() {
  const list = byId("leaderboard-list");
  const empty = byId("leaderboard-empty");
  if (!list) return;

  const rows = leaderboard(store.history(), 10);

  if (rows.length === 0) {
    list.innerHTML = "";
    if (empty) empty.hidden = false;
    return;
  }
  if (empty) empty.hidden = true;

  list.innerHTML = rows
    .map((entry, index) => {
      const date = new Date(entry.date).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
      return `
        <li class="leaderboard__item${index < 3 ? " is-top" : ""}">
          <span class="leaderboard__rank">${index + 1}</span>
          <span class="leaderboard__who">
            <strong>${entry.player || "Anonymous"}</strong>
            <span>${entry.category} · ${date} · ${entry.correct}/${entry.total}</span>
          </span>
          <span class="leaderboard__score">
            <strong>${entry.percentage}%</strong>
            <span>${formatTime(entry.timeUsed)}</span>
          </span>
        </li>`;
    })
    .join("");
}

/* ---------- bookmarks ---------- */
function renderBookmarks() {
  const list = byId("bookmark-list");
  const empty = byId("bookmark-empty");
  const count = byId("bookmark-count");
  if (!list) return;

  const ids = store.bookmarks();
  if (count) count.textContent = String(ids.length);

  const query = ui.query.trim().toLowerCase();
  const items = ids
    .map((id) => questions.find((q) => q.id === id))
    .filter(Boolean)
    .filter((q) => {
      if (!query) return true;
      return (
        q.question.toLowerCase().includes(query) ||
        q.categoryLabel.toLowerCase().includes(query)
      );
    });

  if (items.length === 0) {
    list.innerHTML = "";
    if (empty) {
      empty.hidden = false;
      empty.textContent =
        ids.length === 0
          ? "No bookmarks yet — tap the bookmark icon during a quiz to save a question here."
          : "No bookmarked question matches that search.";
    }
    return;
  }
  if (empty) empty.hidden = true;

  list.innerHTML = items
    .map((q) => {
      const cat = categoryMeta(q.category);
      return `
        <li class="bookmark-item">
          <div class="bookmark-item__top">
            <span class="chip">${cat.label}</span>
            <span class="difficulty-pill" data-level="${q.difficulty}">${difficultyLabel(q.difficulty)}</span>
          </div>
          <p class="bookmark-item__q">${q.question}</p>
          <p class="bookmark-item__a">Answer: ${q.options[q.answer]}</p>
          <div class="bookmark-item__actions">
            <button class="mini-btn" type="button" data-practice="${q.id}">Practise this</button>
            <button class="mini-btn" type="button" data-remove-bookmark="${q.id}">Remove</button>
          </div>
        </li>`;
    })
    .join("");
}

/* ---------- tabs ---------- */
function selectTab(name) {
  document.querySelectorAll(".tab").forEach((tab) => {
    const active = tab.dataset.tab === name;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
  });
  ["history", "leaderboard", "bookmarks"].forEach((key) => {
    const panel = byId(`tab-${key}`);
    if (panel) panel.hidden = key !== name;
  });
}

/* ---------- public API ---------- */
export function renderDashboard() {
  renderStats();
  renderChart();
  renderAchievements();
  renderHistory();
  renderLeaderboard();
  renderBookmarks();
}

export function initDashboard() {
  document.querySelectorAll(".tab").forEach((tab) =>
    tab.addEventListener("click", () => {
      playSound("click");
      selectTab(tab.dataset.tab);
    })
  );

  const playerForm = byId("player-form");
  const playerName = byId("player-name");
  if (playerForm && playerName) {
    playerName.value = store.settings().player || "";
    playerForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const value = playerName.value.trim().slice(0, 18);
      store.setSetting("player", value);
      toast("Name saved", value ? `Leaderboard will show “${value}”.` : "Leaderboard will show “Anonymous”.", "user");
      playSound("correct");
      renderLeaderboard();
    });
  }

  const clearBtn = byId("clear-history-btn");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      if (!ui.clearArmed) {
        ui.clearArmed = true;
        clearBtn.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#icon-trash"></use></svg> Press to confirm`;
        window.clearTimeout(ui.clearTimer);
        ui.clearTimer = window.setTimeout(() => {
          ui.clearArmed = false;
          clearBtn.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#icon-trash"></use></svg> Clear`;
        }, 3500);
        return;
      }
      window.clearTimeout(ui.clearTimer);
      ui.clearArmed = false;
      store.clearHistory();
      clearBtn.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#icon-trash"></use></svg> Clear`;
      toast("History cleared", "All stored quiz results were removed.", "trash");
      playSound("wrong");
      renderDashboard();
    });
  }

  const search = byId("bookmark-search");
  if (search) {
    search.addEventListener("input", () => {
      ui.query = search.value;
      renderBookmarks();
    });
  }

  const bookmarkList = byId("bookmark-list");
  if (bookmarkList) {
    bookmarkList.addEventListener("click", (event) => {
      const remove = event.target.closest("[data-remove-bookmark]");
      if (remove) {
        store.removeBookmark(remove.dataset.removeBookmark);
        syncAchievements();
        playSound("click");
        renderBookmarks();
        toast("Bookmark removed", "The question was removed from your list.", "bookmark");
        return;
      }

      const practice = event.target.closest("[data-practice]");
      if (practice) {
        startQuiz({ ids: [practice.dataset.practice] });
      }
    });
  }

  onScreenEnter("dashboard-screen", renderDashboard);
}
