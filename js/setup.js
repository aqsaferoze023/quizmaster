/* =============================================================
   QuizMaster — js/setup.js
   Quiz setup page: category search & selection, difficulty,
   question count, instructions and the daily challenge.
   ============================================================= */

import {
  CATEGORIES,
  DIFFICULTIES,
  availableCount,
  availableCounts,
  timeLimitFor,
  todayKey,
  DAILY_SIZE,
} from "./questions.js";
import { store } from "./store.js";
import { toast, onScreenEnter } from "./ui.js";
import { playSound } from "./audio.js";
import { startQuiz } from "./quiz.js";
import { formatTime } from "./result.js";

const byId = (id) => document.getElementById(id);

const state = {
  category: "all",
  difficulty: "all",
  count: 10,
  query: "",
};

/* ---------- category cards ---------- */
function renderCategories() {
  const grid = byId("category-grid");
  const empty = byId("category-empty");
  if (!grid) return;

  const query = state.query.trim().toLowerCase();
  const visible = CATEGORIES.filter((cat) => {
    if (!query) return true;
    return (
      cat.label.toLowerCase().includes(query) ||
      (cat.keywords || "").toLowerCase().includes(query)
    );
  });

  grid.innerHTML = visible
    .map((cat) => {
      const total = availableCount({ category: cat.id, difficulty: "all" });
      const active = state.category === cat.id;
      return `
        <button class="category-card${active ? " is-active" : ""}" type="button"
                role="radio" aria-checked="${active}" data-category="${cat.id}">
          <span class="category-card__icon">
            <svg class="icon" aria-hidden="true"><use href="#icon-${cat.icon}"></use></svg>
          </span>
          <span class="category-card__text">
            <strong>${cat.label}</strong>
            <span>${cat.id === "all" ? "Shuffled mix" : `${total} questions`}</span>
          </span>
        </button>`;
    })
    .join("");

  if (empty) empty.hidden = visible.length > 0;
}

/* ---------- difficulty ---------- */
function renderDifficulty() {
  const group = byId("difficulty-group");
  if (!group) return;

  group.innerHTML = DIFFICULTIES.map((level) => {
    const active = state.difficulty === level.id;
    const total = availableCount({ category: state.category, difficulty: level.id });
    return `
      <button class="segmented__option${active ? " is-active" : ""}" type="button"
              role="radio" aria-checked="${active}" data-difficulty="${level.id}"
              ${total === 0 ? "disabled" : ""}>
        ${level.label}${level.id === "all" ? "" : ` · ${total}`}
      </button>`;
  }).join("");
}

/* ---------- question count ---------- */
function renderCounts() {
  const group = byId("count-group");
  const available = byId("setup-available");
  if (!group) return;

  const filters = { category: state.category, difficulty: state.difficulty };
  const total = availableCount(filters);
  const options = availableCounts(filters);

  if (!options.includes(state.count)) {
    state.count = options.length ? options[options.length - 1] : 1;
  }

  group.innerHTML = options
    .map((n) => {
      const active = state.count === n;
      return `
        <button class="chip-option${active ? " is-active" : ""}" type="button"
                role="radio" aria-checked="${active}" data-count="${n}">${n}</button>`;
    })
    .join("");

  if (available) {
    available.textContent = `${total} question${total === 1 ? "" : "s"} match your filters`;
  }
}

/* ---------- summary ---------- */
function renderSummary() {
  const cat = byId("setup-cat");
  const diff = byId("setup-diff");
  const count = byId("setup-count");
  const time = byId("setup-time");

  const category = CATEGORIES.find((c) => c.id === state.category) || CATEGORIES[0];
  const level = DIFFICULTIES.find((d) => d.id === state.difficulty) || DIFFICULTIES[0];

  if (cat) cat.textContent = category.label;
  if (diff) diff.textContent = level.label;
  if (count) count.textContent = String(state.count);
  if (time) time.textContent = formatTime(timeLimitFor(state.count));
}

/* ---------- daily challenge ---------- */
function dailyStatus() {
  const done = Boolean(store.dailyLog()[todayKey()]);
  return { done };
}

function renderDaily() {
  const date = new Date();
  const label = date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const homeDate = byId("daily-home-date");
  const homeStatus = byId("daily-home-status");
  const homeBtn = byId("daily-home-btn");
  const cardStatus = byId("daily-card-status");
  const cardBtn = byId("daily-card-btn");

  const { done } = dailyStatus();
  const doneText = "Completed today — come back tomorrow for a new set.";

  if (homeDate) homeDate.textContent = label;
  if (homeStatus) {
    homeStatus.textContent = done
      ? doneText
      : `${DAILY_SIZE} questions, the same for everyone today.`;
  }
  if (homeBtn) {
    homeBtn.innerHTML = done
      ? `Play again <svg class="icon" aria-hidden="true"><use href="#icon-restart"></use></svg>`
      : `Play Today’s Challenge <svg class="icon" aria-hidden="true"><use href="#icon-arrow"></use></svg>`;
  }
  if (cardStatus) {
    cardStatus.textContent = done ? doneText : `${DAILY_SIZE} questions, the same for everyone today.`;
  }
  if (cardBtn) cardBtn.textContent = done ? "Play again" : "Play daily challenge";
}

function startDaily() {
  const { done } = dailyStatus();
  startQuiz({ daily: true });
  if (done) toast("Daily challenge", "Replaying today's round — your best score still counts.", "calendar");
}

/* ---------- public API ---------- */
export function renderSetup() {
  renderCategories();
  renderDifficulty();
  renderCounts();
  renderSummary();
  renderDaily();
}

export function initSetup() {
  const search = byId("category-search");
  if (search) {
    search.addEventListener("input", () => {
      state.query = search.value;
      renderCategories();
    });
  }

  const grid = byId("category-grid");
  if (grid) {
    grid.addEventListener("click", (event) => {
      const card = event.target.closest("[data-category]");
      if (!card) return;
      state.category = card.dataset.category;
      playSound("select");
      renderCategories();
      renderDifficulty();
      renderCounts();
      renderSummary();
    });
  }

  const difficulty = byId("difficulty-group");
  if (difficulty) {
    difficulty.addEventListener("click", (event) => {
      const option = event.target.closest("[data-difficulty]");
      if (!option || option.disabled) return;
      state.difficulty = option.dataset.difficulty;
      playSound("select");
      renderDifficulty();
      renderCounts();
      renderSummary();
    });
  }

  const counts = byId("count-group");
  if (counts) {
    counts.addEventListener("click", (event) => {
      const option = event.target.closest("[data-count]");
      if (!option || option.disabled) return;
      state.count = Number(option.dataset.count);
      playSound("select");
      renderCounts();
      renderSummary();
    });
  }

  const start = byId("setup-start-btn");
  if (start) {
    start.addEventListener("click", () => {
      playSound("click");
      startQuiz({
        category: state.category,
        difficulty: state.difficulty,
        count: state.count,
      });
    });
  }

  const dailyHome = byId("daily-home-btn");
  if (dailyHome) dailyHome.addEventListener("click", startDaily);

  const dailyCard = byId("daily-card-btn");
  if (dailyCard) dailyCard.addEventListener("click", startDaily);

  onScreenEnter("setup-screen", renderSetup);
  onScreenEnter("home-screen", renderDaily);
}

export { state as setupState };
