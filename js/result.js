/* =============================================================
   QuizMaster — js/result.js
   Score calculation, results dashboard, answer summary with
   explanations, quiz history, leaderboard entry, achievements,
   certificate and the confetti celebration.
   ============================================================= */

import {
  categoryMeta,
  difficultyLabel,
  todayKey,
} from "./questions.js";
import { store } from "./store.js";
import { toast, syncAchievements } from "./ui.js";
import { playSound } from "./audio.js";
import { downloadCertificate } from "./certificate.js";
import { startQuiz, restartQuiz } from "./quiz.js";

const byId = (id) => document.getElementById(id);

const RING_CIRCUMFERENCE = 2 * Math.PI * 68;
const GREEN_STATUS = { correct: "correct", wrong: "wrong", skipped: "skipped" };

let lastResult = null;
let summaryFilter = "all";

/* ---------- helpers ---------- */
export function formatTime(seconds) {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function animateCount(node, target, duration = 900) {
  if (!node) return;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    node.textContent = Math.round(target * eased);
    if (t < 1) requestAnimationFrame(step);
    else node.textContent = String(target);
  };
  requestAnimationFrame(step);
}

/* ---------- score calculation ---------- */
export function calculateScore(answers, questionList) {
  let correct = 0;
  let incorrect = 0;
  let unanswered = 0;

  questionList.forEach((question, index) => {
    const given = answers[index];
    if (given === null || given === undefined) unanswered += 1;
    else if (given === question.answer) correct += 1;
    else incorrect += 1;
  });

  const total = questionList.length;
  const percentage = total ? Math.round((correct / total) * 100) : 0;

  return { total, correct, incorrect, unanswered, percentage };
}

/* ---------- answer summary ---------- */
function buildSummary(answers, questionList) {
  const list = byId("summary-items");
  if (!list) return;

  list.innerHTML = questionList
    .map((question, index) => {
      const given = answers[index];
      const answered = given !== null && given !== undefined;
      const isCorrect = answered && given === question.answer;

      const status = !answered ? GREEN_STATUS.skipped : isCorrect ? GREEN_STATUS.correct : GREEN_STATUS.wrong;
      const label = !answered ? "Unanswered" : isCorrect ? "Correct" : "Incorrect";

      const yourAnswer = answered ? question.options[given] : "Not answered";
      const rightAnswer = question.options[question.answer];
      const explanation = question.explanation
        ? `<p class="summary-item__explain"><strong>Explanation</strong>${question.explanation}</p>`
        : "";

      return `
        <li class="summary-item" data-status="${status}">
          <div class="summary-item__head">
            <span class="summary-item__num">${String(index + 1).padStart(2, "0")}</span>
            <span class="summary-item__q">${question.question}</span>
            <span class="status-pill status-pill--${status}">${label}</span>
          </div>
          <div class="summary-item__meta">
            <span>Your answer: <b class="${isCorrect ? "is-correct-answer" : answered ? "" : "is-unanswered"}">${yourAnswer}</b></span>
            <span>Correct answer: <b class="is-correct-answer">${rightAnswer}</b></span>
            <span>${question.categoryLabel} · ${difficultyLabel(question.difficulty)}</span>
          </div>
          ${explanation}
        </li>`;
    })
    .join("");

  applySummaryFilter(summaryFilter);
}

function applySummaryFilter(filter) {
  summaryFilter = filter;
  const items = Array.from(document.querySelectorAll("#summary-items .summary-item"));
  let visible = 0;

  items.forEach((item) => {
    const show = filter === "all" || item.dataset.status === filter;
    item.classList.toggle("is-hidden", !show);
    if (show) visible += 1;
  });

  document.querySelectorAll("#summary-filters .filter-chip").forEach((chip) =>
    chip.classList.toggle("is-active", chip.dataset.filter === filter)
  );

  const empty = byId("summary-empty");
  if (empty) empty.hidden = visible > 0;
}

/* ---------- history ---------- */
function saveToHistory({ stats, timeUsed, mode }) {
  const categoryLabel = mode.daily
    ? "Daily Challenge"
    : categoryMeta(mode.category || "all").label;

  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date: Date.now(),
    player: (store.settings().player || "").trim() || "Anonymous",
    categoryId: mode.category || "all",
    category: categoryLabel,
    difficulty: mode.difficulty || "all",
    correct: stats.correct,
    total: stats.total,
    percentage: stats.percentage,
    timeUsed,
    mode: mode.daily ? "daily" : "standard",
  };

  store.addHistory(entry);
  if (mode.daily) store.markDaily(todayKey());
  return entry;
}

/* ---------- results dashboard ---------- */
export function renderResults(payload) {
  const { answers, questions: questionList, timeUsed, timeLeft, timeLimit, mode } = payload;
  const stats = calculateScore(answers, questionList);
  const daily = Boolean(mode && mode.daily);

  const eyebrow = byId("result-eyebrow");
  const title = byId("result-title");
  const sub = byId("result-sub");

  if (eyebrow) {
    eyebrow.textContent = daily
      ? "Daily challenge complete"
      : timeLeft === 0
        ? "Time's up — round complete"
        : "Quiz completed";
  }
  if (title) title.textContent = stats.percentage === 100 ? "Perfect score!" : "Congratulations!";
  if (sub) {
    if (stats.percentage === 100) sub.textContent = "Every single answer was right. Brilliant!";
    else if (stats.percentage >= 80) sub.textContent = "Outstanding — you really know your stuff!";
    else if (stats.percentage >= 60) sub.textContent = "Great job, you cleared the round with room to spare.";
    else if (stats.percentage >= 40) sub.textContent = "Solid effort — a little more practice and you'll ace it.";
    else sub.textContent = "Every round teaches you something new. Ready for another?";
  }

  const totalEl = byId("score-total");
  if (totalEl) totalEl.textContent = String(stats.total);

  animateCount(byId("score-value"), stats.correct, 1000);
  animateCount(byId("stat-correct"), stats.correct, 900);
  animateCount(byId("stat-incorrect"), stats.incorrect, 900);
  animateCount(byId("stat-unanswered"), stats.unanswered, 900);
  animateCount(byId("stat-percent"), stats.percentage, 1100);

  const circle = byId("score-circle");
  if (circle) {
    circle.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    circle.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        circle.style.strokeDashoffset = String(
          RING_CIRCUMFERENCE * (1 - stats.percentage / 100)
        );
      });
    });
  }

  const timeEl = byId("result-time");
  if (timeEl) timeEl.textContent = `Time used ${formatTime(timeUsed)}`;

  const accuracyEl = byId("result-accuracy");
  if (accuracyEl) accuracyEl.textContent = `Accuracy ${stats.percentage}%`;

  const roundEl = byId("result-round");
  if (roundEl) {
    const cat = daily ? "Daily Challenge" : categoryMeta(mode.category || "all").label;
    roundEl.textContent = `${cat} · ${difficultyLabel(mode.difficulty || "all")} · ${stats.total} questions`;
  }

  /* retry option only when there is something to retry */
  const retry = byId("retry-btn");
  const retryable = stats.incorrect + stats.unanswered;
  if (retry) retry.hidden = retryable === 0;

  buildSummary(answers, questionList);

  /* collapse the summary for a clean first impression */
  const toggle = byId("summary-toggle");
  const panel = byId("summary-list");
  if (toggle && panel) {
    toggle.setAttribute("aria-expanded", "false");
    panel.hidden = true;
  }

  /* persist */
  const entry = saveToHistory({ stats, timeUsed, mode });
  lastResult = {
    name: (store.settings().player || "").trim() || "Anonymous",
    correct: stats.correct,
    total: stats.total,
    percentage: stats.percentage,
    category: entry.category,
    difficulty: difficultyLabel(mode.difficulty || "all"),
    timeUsed,
    date: entry.date,
    answers: answers.slice(),
    questions: questionList,
  };

  const timeLeftRatio = timeLimit ? Math.max(0, timeLeft / timeLimit) : 0;
  syncAchievements(timeLeftRatio);
  startConfetti();
}

export function resetResults() {
  stopConfetti();
  ["score-value", "stat-correct", "stat-incorrect", "stat-unanswered", "stat-percent"].forEach((id) => {
    const node = byId(id);
    if (node) node.textContent = "0";
  });
  const circle = byId("score-circle");
  if (circle) circle.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
  const items = byId("summary-items");
  if (items) items.innerHTML = "";
  summaryFilter = "all";
  lastResult = null;
}

/* ---------- result screen controls ---------- */
function retryIncorrect() {
  if (!lastResult) return;
  const answers = lastResult.answers || [];
  const list = lastResult.questions || [];
  const wrong = list.filter((q, i) => answers[i] !== q.answer).map((q) => q.id);
  if (wrong.length === 0) return;
  startQuiz({ ids: wrong });
  toast("Retry round", `${wrong.length} question${wrong.length === 1 ? "" : "s"} to correct.`, "restart", 3200);
}

export function initResult() {
  const restartBtn = byId("restart-btn");
  if (restartBtn) restartBtn.addEventListener("click", () => restartQuiz());

  const restartTop = byId("restart-btn-top");
  if (restartTop) restartTop.addEventListener("click", () => restartQuiz());

  const summaryToggle = byId("summary-toggle");
  const summaryList = byId("summary-list");
  if (summaryToggle && summaryList) {
    summaryToggle.addEventListener("click", () => {
      const open = summaryToggle.getAttribute("aria-expanded") === "true";
      summaryToggle.setAttribute("aria-expanded", open ? "false" : "true");
      summaryList.hidden = open;
      playSound("click");
    });
  }

  const filters = byId("summary-filters");
  if (filters) {
    filters.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-filter]");
      if (!chip) return;
      applySummaryFilter(chip.dataset.filter);
      const panel = byId("summary-list");
      const toggle = byId("summary-toggle");
      if (panel && toggle) {
        panel.hidden = false;
        toggle.setAttribute("aria-expanded", "true");
      }
      playSound("click");
    });
  }

  const certificate = byId("certificate-btn");
  if (certificate) {
    certificate.addEventListener("click", () => {
      if (!lastResult) {
        toast("Nothing to certify", "Complete a quiz first.", "download");
        return;
      }
      const ok = downloadCertificate(lastResult);
      playSound(ok ? "correct" : "wrong");
      toast(
        ok ? "Certificate downloaded" : "Could not create certificate",
        ok ? "Check your downloads folder." : "Your browser blocked the file download.",
        "download",
        4200
      );
    });
  }

  const retry = byId("retry-btn");
  if (retry) retry.addEventListener("click", retryIncorrect);
}

/* =============================================================
   Confetti
   ============================================================= */
const CONFETTI_COLORS = [
  "#6C3BCE",
  "#4D249B",
  "#A077E8",
  "#E9D8FF",
  "#F8DDF0",
  "#E85D75",
  "#25A56A",
  "#FFFFFF",
];

let particles = [];
let frameId = null;
let confettiUntil = 0;

function resizeCanvas(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function launchParticles() {
  const burst = [];
  const count = window.innerWidth < 720 ? 90 : 170;
  for (let i = 0; i < count; i += 1) {
    const fromLeft = i % 2 === 0;
    burst.push({
      x: fromLeft ? window.innerWidth * 0.12 : window.innerWidth * 0.88,
      y: window.innerHeight * 0.34,
      w: 6 + Math.random() * 7,
      h: 9 + Math.random() * 9,
      vx: (fromLeft ? 1 : -1) * (2.4 + Math.random() * 5.4),
      vy: -(7 + Math.random() * 9),
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.34,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      gravity: 0.24 + Math.random() * 0.12,
      drag: 0.992,
      shape: Math.random() > 0.35 ? "rect" : "circle",
      alive: true,
    });
  }
  return burst;
}

function tickConfetti(now) {
  const canvas = byId("confetti");
  if (!canvas) return;
  const ctx = resizeCanvas(canvas);
  if (!ctx) return;

  const width = window.innerWidth;
  const height = window.innerHeight;
  ctx.clearRect(0, 0, width, height);

  let alive = 0;
  particles.forEach((p) => {
    if (!p.alive) return;
    p.vy += p.gravity;
    p.vx *= p.drag;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;

    if (p.y > height + 40 || p.x < -60 || p.x > width + 60) {
      p.alive = false;
      return;
    }
    alive += 1;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.shape === "rect") ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    else {
      ctx.beginPath();
      ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });

  if (alive > 0 && now < confettiUntil) {
    frameId = requestAnimationFrame(tickConfetti);
  } else {
    ctx.clearRect(0, 0, width, height);
    particles = [];
    frameId = null;
  }
}

export function startConfetti() {
  stopConfetti();
  const canvas = byId("confetti");
  if (!canvas) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  particles = launchParticles();
  confettiUntil = performance.now() + 4200;
  frameId = requestAnimationFrame(tickConfetti);
}

export function stopConfetti() {
  if (frameId !== null) {
    cancelAnimationFrame(frameId);
    frameId = null;
  }
  particles = [];
  const canvas = byId("confetti");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}
