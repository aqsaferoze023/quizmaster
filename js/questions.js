/* =============================================================
   QuizMaster — js/questions.js
   Question bank aggregation, category/difficulty metadata,
   shuffling, session building and the daily challenge.
   ============================================================= */

import marsImage from "../assets/mars.jpg";
import { generalKnowledgeQuestions } from "./data/general-knowledge.js";
import { scienceQuestions } from "./data/science.js";
import { technologyQuestions } from "./data/technology.js";
import { historyQuestions } from "./data/history.js";
import { geographyQuestions } from "./data/geography.js";
import { programmingQuestions } from "./data/programming.js";

/* ---------- static config (kept for backwards compatibility) ---------- */
export const TOTAL_QUESTIONS = 10;
export const TIME_LIMIT = 300; // 5 minutes for a 10 question round
export const SECONDS_PER_QUESTION = 30;
export const PASS_PERCENTAGE = 60;

/* ---------- categories & difficulty ---------- */
export const CATEGORIES = [
  { id: "all", label: "All Categories", icon: "sparkle", keywords: "everything mixed random" },
  { id: "general-knowledge", label: "General Knowledge", icon: "globe", keywords: "gk trivia general facts" },
  { id: "science", label: "Science", icon: "atom", keywords: "physics chemistry biology space" },
  { id: "technology", label: "Technology", icon: "cpu", keywords: "tech gadgets hardware internet" },
  { id: "history", label: "History", icon: "landmark", keywords: "past wars empires ancient" },
  { id: "geography", label: "Geography", icon: "map", keywords: "countries maps rivers cities" },
  { id: "programming", label: "Programming", icon: "code", keywords: "code dev javascript css sql" },
];

export const DIFFICULTIES = [
  { id: "all", label: "Mixed" },
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];

export const QUESTION_COUNTS = [5, 10, 15, 20];

const IMAGE_ASSETS = { mars: marsImage };

function resolveImage(image) {
  if (!image) return undefined;
  const src = IMAGE_ASSETS[image.src] || image.src;
  return { src, alt: image.alt || "" };
}

function tag(list, category, categoryLabel) {
  return list.map((q) => ({ ...q, category, categoryLabel, image: resolveImage(q.image) }));
}

/** Every question in the bank (60 questions across 6 categories). */
export const questions = [
  ...tag(generalKnowledgeQuestions, "general-knowledge", "General Knowledge"),
  ...tag(scienceQuestions, "science", "Science"),
  ...tag(technologyQuestions, "technology", "Technology"),
  ...tag(historyQuestions, "history", "History"),
  ...tag(geographyQuestions, "geography", "Geography"),
  ...tag(programmingQuestions, "programming", "Programming"),
];

export function categoryMeta(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
}

export function difficultyLabel(id) {
  const found = DIFFICULTIES.find((d) => d.id === id);
  return found ? found.label : "Mixed";
}

/* ---------- utilities ---------- */
export function shuffle(list, rng = Math.random) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Deterministic pseudo random generator (mulberry32) for the daily challenge. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* ---------- filtering ---------- */
export function filterQuestions({ category = "all", difficulty = "all" } = {}) {
  return questions.filter((q) => {
    const byCategory = category === "all" || q.category === category;
    const byDifficulty = difficulty === "all" || q.difficulty === difficulty;
    return byCategory && byDifficulty;
  });
}

export function availableCount({ category = "all", difficulty = "all" } = {}) {
  return filterQuestions({ category, difficulty }).length;
}

/** Counts that can actually be chosen for the current filter. */
export function availableCounts(filters) {
  const total = availableCount(filters);
  const list = QUESTION_COUNTS.filter((n) => n <= total);
  if (total > 0 && !list.includes(total)) list.push(total);
  return list.sort((a, b) => a - b);
}

/* ---------- session building ---------- */
function withShuffledOptions(question, rng) {
  const correctLabel = question.options[question.answer];
  const options = shuffle(question.options, rng);
  return { ...question, options, answer: options.indexOf(correctLabel) };
}

/**
 * Builds a playable round: randomised question order and randomised
 * answer options. Pass `ids` to replay a specific set (retry, daily).
 */
export function buildSession({
  category = "all",
  difficulty = "all",
  count = TOTAL_QUESTIONS,
  ids = null,
  rng = Math.random,
} = {}) {
  let pool = ids
    ? ids.map((id) => questions.find((q) => q.id === id)).filter(Boolean)
    : filterQuestions({ category, difficulty });

  if (pool.length === 0) pool = questions.slice();

  const picked = ids ? pool : shuffle(pool, rng).slice(0, Math.max(1, count));
  return picked.map((q) => withShuffledOptions(q, rng));
}

/* ---------- daily challenge ---------- */
export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Five questions that are the same for everyone on a given day. */
export function getDailyQuestions(date = new Date()) {
  const rng = seededRandom(hashString(todayKey(date)));
  const pool = shuffle(questions, rng).slice(0, 5);
  return pool.map((q) => withShuffledOptions(q, rng));
}

export const DAILY_SIZE = 5;

export function timeLimitFor(count) {
  return Math.max(60, count * SECONDS_PER_QUESTION);
}
