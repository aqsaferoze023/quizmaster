/* =============================================================
   QuizMaster — js/quiz.js
   Quiz flow: configurable rounds, answer selection, progress
   bar, countdown timer with pause/resume, bookmarks and the
   screen switching that drives the whole application.
   ============================================================= */

import {
  buildSession,
  getDailyQuestions,
  timeLimitFor,
  categoryMeta,
  difficultyLabel,
} from "./questions.js";
import { renderResults, resetResults, stopConfetti, formatTime, initResult } from "./result.js";
import { store } from "./store.js";
import { showScreen, toast, initChrome, isScreenVisible } from "./ui.js";
import { playSound } from "./audio.js";
import { initSetup } from "./setup.js";
import { initDashboard } from "./dashboard.js";

const byId = (id) => document.getElementById(id);
const LETTERS = ["A", "B", "C", "D"];

const DEFAULT_CONFIG = { category: "all", difficulty: "all", count: 10 };

const state = {
  current: 0,
  questions: [],
  answers: [],
  timeLimit: 300,
  timeLeft: 300,
  timerId: null,
  finished: false,
  paused: false,
  running: false,
  mode: { label: "All Categories · Mixed", daily: false },
  config: { ...DEFAULT_CONFIG },
};

/* ---------------------------------------------------------
   Question rendering
--------------------------------------------------------- */
function answeredCount() {
  return state.answers.filter((a) => a !== null && a !== undefined).length;
}

function updateBookmarkButton() {
  const button = byId("bookmark-btn");
  const label = byId("bookmark-label");
  const question = state.questions[state.current];
  if (!button || !question) return;

  const saved = store.bookmarks().includes(question.id);
  button.classList.toggle("is-active", saved);
  button.setAttribute("aria-pressed", saved ? "true" : "false");
  button.setAttribute(
    "aria-label",
    saved ? "Remove bookmark from this question" : "Bookmark this question"
  );
  if (label) label.textContent = saved ? "Bookmarked" : "Bookmark";
}

function renderQuestion({ animate = true } = {}) {
  const question = state.questions[state.current];
  if (!question) return;

  const index = state.current;
  const total = state.questions.length;
  const isLast = index === total - 1;
  const selected = state.answers[index];

  const numberEl = byId("question-number");
  if (numberEl) numberEl.textContent = `Question ${index + 1} of ${total}`;

  const chip = byId("answered-chip");
  if (chip) chip.textContent = `${answeredCount()} answered`;

  const bar = byId("progress-bar");
  if (bar) bar.style.width = `${((index + 1) / total) * 100}%`;

  const progressRole = byId("progress-role");
  if (progressRole) {
    progressRole.setAttribute("aria-valuemax", String(total));
    progressRole.setAttribute("aria-valuenow", String(index + 1));
    progressRole.setAttribute("aria-label", `Question ${index + 1} of ${total}`);
  }

  const categoryEl = byId("question-category");
  if (categoryEl) categoryEl.textContent = question.categoryLabel;

  const difficultyEl = byId("question-difficulty");
  if (difficultyEl) {
    difficultyEl.textContent = difficultyLabel(question.difficulty);
    difficultyEl.dataset.level = question.difficulty;
  }

  const textEl = byId("question-text");
  if (textEl) textEl.textContent = question.question;

  /* optional per-question image */
  const card = byId("quiz-card");
  const media = byId("question-media");
  const image = byId("question-image");
  if (card && media && image) {
    if (question.image) {
      image.src = question.image.src;
      image.alt = question.image.alt;
      media.hidden = false;
      card.classList.add("has-media");
    } else {
      media.hidden = true;
      image.removeAttribute("src");
      image.alt = "";
      card.classList.remove("has-media");
    }
  }

  /* options */
  const optionsEl = byId("options");
  if (optionsEl) {
    optionsEl.innerHTML = question.options
      .map((label, i) => {
        const isSelected = selected === i;
        return `
          <li>
            <button type="button" class="option${isSelected ? " is-selected" : ""}"
                    data-option="${i}" aria-pressed="${isSelected ? "true" : "false"}">
              <span class="option__key">${LETTERS[i]}</span>
              <span class="option__label">${label}</span>
              <span class="option__mark" aria-hidden="true">
                <svg class="icon"><use href="#icon-check"></use></svg>
              </span>
            </button>
          </li>`;
      })
      .join("");
  }

  /* buttons */
  const prevBtn = byId("prev-btn");
  if (prevBtn) prevBtn.disabled = index === 0;

  const nextBtn = byId("next-btn");
  if (nextBtn) {
    nextBtn.innerHTML = isLast
      ? `Finish Quiz <svg class="icon" aria-hidden="true"><use href="#icon-check"></use></svg>`
      : `Next Question <svg class="icon" aria-hidden="true"><use href="#icon-arrow"></use></svg>`;
  }

  const hint = byId("quiz-hint");
  if (hint) {
    hint.textContent =
      selected !== null && selected !== undefined
        ? "Answer saved — you can change it or move on"
        : "Select an option to lock in your answer";
  }

  updateBookmarkButton();

  if (animate && card) {
    card.classList.remove("is-swapping");
    void card.offsetWidth;
    card.classList.add("is-swapping");
  }
}

/* ---------------------------------------------------------
   Answering & navigation
--------------------------------------------------------- */
function selectAnswer(optionIndex) {
  if (state.finished || state.paused) return;
  const question = state.questions[state.current];
  if (!question) return;
  if (optionIndex < 0 || optionIndex >= question.options.length) return;

  state.answers[state.current] = optionIndex;

  const optionsEl = byId("options");
  if (optionsEl) {
    optionsEl.querySelectorAll(".option").forEach((btn, i) => {
      const active = i === optionIndex;
      btn.classList.toggle("is-selected", active);
      if (active) {
        btn.classList.add("is-picked");
      } else {
        btn.classList.remove("is-picked");
      }
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  const chip = byId("answered-chip");
  if (chip) chip.textContent = `${answeredCount()} answered`;

  const hint = byId("quiz-hint");
  if (hint) hint.textContent = "Answer saved — you can change it or move on";

  playSound("select");
}

function goTo(index) {
  if (state.finished || state.paused) return;
  const total = state.questions.length;
  const next = Math.min(total - 1, Math.max(0, index));
  if (next === state.current) return;
  state.current = next;
  renderQuestion();
  playSound("click");
}

function nextQuestion() {
  if (state.finished || state.paused) return;
  if (state.current >= state.questions.length - 1) {
    finishQuiz();
    return;
  }
  goTo(state.current + 1);
}

function previousQuestion() {
  if (state.finished || state.paused) return;
  goTo(state.current - 1);
}

/* ---------------------------------------------------------
   Countdown timer (single interval, always cleared first)
--------------------------------------------------------- */
function updateTimerDisplay() {
  const text = byId("timer-text");
  const timer = byId("timer");
  if (text) text.textContent = formatTime(state.timeLeft);
  if (timer) {
    timer.classList.toggle("is-warning", state.timeLeft <= 60 && state.timeLeft > 15);
    timer.classList.toggle("is-danger", state.timeLeft <= 15);
    timer.setAttribute("aria-label", `${formatTime(state.timeLeft)} remaining`);
  }
}

function clearTimer() {
  if (state.timerId !== null) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }
}

function startTimer() {
  clearTimer(); // never allow two intervals to run at once
  if (state.finished || state.paused || !state.running) return;

  state.timerId = window.setInterval(() => {
    if (state.finished || state.paused) {
      clearTimer();
      return;
    }
    state.timeLeft -= 1;

    if (state.timeLeft <= 10 && state.timeLeft > 0) playSound("tick");

    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateTimerDisplay();
      clearTimer();
      finishQuiz({ timeUp: true });
      return;
    }
    updateTimerDisplay();
  }, 1000);
}

/* ---------------------------------------------------------
   Pause / resume
--------------------------------------------------------- */
function showPause() {
  const overlay = byId("pause-overlay");
  const time = byId("pause-time");
  const label = byId("pause-btn-label");
  if (time) time.textContent = formatTime(state.timeLeft);
  if (overlay) overlay.hidden = false;
  if (label) label.textContent = "Paused";
  const resume = byId("resume-btn");
  if (resume) resume.focus();
}

function hidePause() {
  const overlay = byId("pause-overlay");
  const label = byId("pause-btn-label");
  if (overlay) overlay.hidden = true;
  if (label) label.textContent = "Pause";
}

function pauseQuiz() {
  if (state.finished || state.paused || !state.running) return;
  state.paused = true;
  clearTimer();
  showPause();
  playSound("pause");
}

function resumeQuiz() {
  if (!state.paused) return;
  state.paused = false;
  hidePause();
  updateTimerDisplay();
  startTimer();
  playSound("click");
}

function togglePause() {
  if (state.finished) return;
  if (state.paused) resumeQuiz();
  else pauseQuiz();
}

/* ---------------------------------------------------------
   Start / finish / restart
--------------------------------------------------------- */
function buildRound(config = {}) {
  if (config.daily) {
    const session = getDailyQuestions();
    return {
      session,
      timeLimit: timeLimitFor(session.length),
      mode: { label: "Daily Challenge", daily: true, category: "all", difficulty: "all" },
      config: { daily: true },
    };
  }

  if (Array.isArray(config.ids) && config.ids.length > 0) {
    const session = buildSession({ ids: config.ids });
    const first = session[0];
    return {
      session,
      timeLimit: timeLimitFor(session.length),
      mode: {
        label: `Practice · ${first.categoryLabel}`,
        daily: false,
        category: first.category,
        difficulty: first.difficulty,
      },
      config: { ids: config.ids.slice() },
    };
  }

  const category = config.category || DEFAULT_CONFIG.category;
  const difficulty = config.difficulty || DEFAULT_CONFIG.difficulty;
  const count = Number(config.count) || DEFAULT_CONFIG.count;

  const session = buildSession({ category, difficulty, count });
  return {
    session,
    timeLimit: timeLimitFor(session.length),
    mode: {
      label: `${categoryMeta(category).label} · ${difficultyLabel(difficulty)}`,
      daily: false,
      category,
      difficulty,
    },
    config: { category, difficulty, count: session.length },
  };
}

export function startQuiz(config = {}) {
  stopConfetti();
  resetResults();

  const round = buildRound(config);

  state.questions = round.session;
  state.answers = Array(round.session.length).fill(null);
  state.timeLimit = round.timeLimit;
  state.timeLeft = round.timeLimit;
  state.current = 0;
  state.finished = false;
  state.paused = false;
  state.running = true;
  state.mode = round.mode;
  state.config = round.config;

  hidePause();
  showScreen("quiz-screen");

  const modeLabel = byId("quiz-mode-label");
  if (modeLabel) modeLabel.textContent = state.mode.label;

  updateTimerDisplay();
  renderQuestion({ animate: false });
  startTimer();

  const firstOption = document.querySelector("#options .option");
  if (firstOption && window.matchMedia("(min-width: 861px)").matches) firstOption.focus();
}

function finishQuiz({ timeUp = false } = {}) {
  if (state.finished) return; // results are only ever submitted once
  state.finished = true;
  state.running = false;
  state.paused = false;
  clearTimer();
  hidePause();
  playSound("finish");

  const timeUsed = timeUp ? state.timeLimit : state.timeLimit - state.timeLeft;

  showScreen("result-screen");
  renderResults({
    answers: state.answers,
    questions: state.questions,
    timeUsed,
    timeLeft: state.timeLeft,
    timeLimit: state.timeLimit,
    mode: state.mode,
  });
}

export function restartQuiz() {
  startQuiz(state.config);
}

function goHome() {
  clearTimer();
  stopConfetti();
  hidePause();
  state.finished = false;
  state.running = false;
  state.paused = false;
  showScreen("home-screen");
}

/* ---------------------------------------------------------
   Bookmarks
--------------------------------------------------------- */
function toggleBookmark() {
  const question = state.questions[state.current];
  if (!question) return;

  const result = store.toggleBookmark(question.id);
  updateBookmarkButton();
  playSound("click");
  toast(
    result.bookmarked ? "Question bookmarked" : "Bookmark removed",
    result.bookmarked
      ? "Find it in your dashboard under Bookmarks."
      : "Removed from your bookmark list.",
    "bookmark",
    3000
  );
}

/* ---------------------------------------------------------
   Wiring
--------------------------------------------------------- */
function bindQuizEvents() {
  document.querySelectorAll("[data-start-quiz]").forEach((btn) =>
    btn.addEventListener("click", () => startQuiz())
  );

  document.querySelectorAll("[data-go-home]").forEach((el) =>
    el.addEventListener("click", (event) => {
      event.preventDefault();
      goHome();
    })
  );

  const optionsEl = byId("options");
  if (optionsEl) {
    optionsEl.addEventListener("click", (event) => {
      const button = event.target.closest(".option");
      if (!button) return;
      const index = Number(button.dataset.option);
      if (Number.isNaN(index)) return;
      selectAnswer(index);
    });
  }

  const prevBtn = byId("prev-btn");
  if (prevBtn) prevBtn.addEventListener("click", previousQuestion);

  const nextBtn = byId("next-btn");
  if (nextBtn) nextBtn.addEventListener("click", nextQuestion);

  const pauseBtn = byId("pause-btn");
  if (pauseBtn) pauseBtn.addEventListener("click", togglePause);

  const resumeBtn = byId("resume-btn");
  if (resumeBtn) resumeBtn.addEventListener("click", resumeQuiz);

  const pauseRestart = byId("pause-restart-btn");
  if (pauseRestart)
    pauseRestart.addEventListener("click", () => {
      restartQuiz();
      toast("Quiz restarted", "The clock is back to five minutes.", "restart", 3000);
    });

  const pauseExit = byId("pause-exit-btn");
  if (pauseExit) pauseExit.addEventListener("click", goHome);

  const bookmarkBtn = byId("bookmark-btn");
  if (bookmarkBtn) bookmarkBtn.addEventListener("click", toggleBookmark);

  document.addEventListener("keydown", handleKeydown);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && isScreenVisible("quiz-screen") && !state.paused && !state.finished) {
      pauseQuiz();
    }
  });
}

function handleKeydown(event) {
  if (event.key === "Escape") {
    if (state.paused) {
      event.preventDefault();
      resumeQuiz();
      return;
    }
  }

  if (!isScreenVisible("quiz-screen") || state.finished) return;

  if (state.paused) return;

  const key = event.key.toLowerCase();
  if (key === "p") {
    event.preventDefault();
    pauseQuiz();
    return;
  }

  const letterIndex = ["a", "b", "c", "d"].indexOf(key);
  const numberIndex = ["1", "2", "3", "4"].indexOf(key);

  if (letterIndex > -1 || numberIndex > -1) {
    event.preventDefault();
    selectAnswer(letterIndex > -1 ? letterIndex : numberIndex);
    return;
  }
  if (event.key === "ArrowRight") {
    event.preventDefault();
    nextQuestion();
  }
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    previousQuestion();
  }
}

export function initQuizApp() {
  if (typeof document === "undefined") return;
  if (window.__quizMasterReady) return;
  window.__quizMasterReady = true;

  initChrome();
  initSetup();
  initDashboard();
  initResult();
  bindQuizEvents();

  clearTimer();
  showScreen("home-screen");
}

/* internals exported for the test suite */
export const __internals = {
  getState: () => state,
  pauseQuiz,
  resumeQuiz,
  selectAnswer,
  nextQuestion,
  previousQuestion,
  startQuiz,
  finishQuiz,
};
